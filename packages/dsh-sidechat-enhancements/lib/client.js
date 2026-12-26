window.__ModuleLoader__.load({
	id: "@monozx/dsh-sidechat-enhancements",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let _deepseek_ai_dsh_client_ui_primitives_client = require("@deepseek-ai/dsh-client-ui-primitives/client");
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region ../../libs/dsh-compat/lib/runtime-checks.js
		/**
		* Convert an unknown thrown value to a concise message.
		* @param error - the thrown value.
		* @returns its message, or a stringified fallback.
		*/
		function errorMessage$1(error) {
			if (error instanceof Error) return error.message || error.name;
			const text = String(error);
			return text.length > 0 ? text : "unknown error";
		}
		/**
		* Return the method names missing from an API object.
		* @param target - value expected to carry functions.
		* @param methods - required method names.
		* @returns the names that are absent or are not functions.
		*/
		function missingMethods(target, methods) {
			if (target === null || typeof target !== "object" && typeof target !== "function") return [...methods];
			return methods.filter((name) => typeof target[name] !== "function");
		}
		/**
		* Build a check that verifies a set of required methods on one object.
		* @param label - object name used in the failure reason.
		* @param target - value expected to carry the methods.
		* @param methods - required method names.
		* @returns a check returning true or a reason naming the missing methods.
		*/
		function methodsCheck(label, target, methods) {
			return () => {
				const missing = missingMethods(target, methods);
				return missing.length === 0 ? true : `${label} is missing methods: ${missing.join(", ")}`;
			};
		}
		//#endregion
		//#region ../../libs/dsh-compat/lib/status.js
		/**
		* Render-free status records for compatible feature mounts.
		*
		* The store is a plain observable data container: it has no React, DOM, locale
		* or DSH runtime dependency. A plugin owns one instance, passes it to
		* {@link runCompat}, and renders the snapshot with its own UI.
		*/
		function sameStrings(left, right) {
			if (left === right) return true;
			if (left === void 0 || right === void 0 || left.length !== right.length) return false;
			for (let index = 0; index < left.length; index += 1) if (left[index] !== right[index]) return false;
			return true;
		}
		function sameStatus(left, right) {
			return left !== void 0 && left.phase === right.phase && left.policy === right.policy && left.reason === right.reason && sameStrings(left.requires, right.requires) && sameStrings(left.missing, right.missing);
		}
		/**
		* Create one plugin-owned compatibility status store.
		*
		* The store is intentionally instance-based. Bundling it into separate plugin
		* artifacts creates separate instances, not a cross-plugin singleton.
		* @returns an empty observable store.
		*/
		function createCompatStatusStore() {
			let snapshot = [];
			const listeners = /* @__PURE__ */ new Set();
			const notify = () => {
				for (const listener of [...listeners]) try {
					listener();
				} catch {}
			};
			return {
				getSnapshot: () => snapshot,
				subscribe(listener) {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				update(feature, update) {
					const index = snapshot.findIndex((entry) => entry.feature === feature);
					const previous = index === -1 ? void 0 : snapshot[index];
					const merged = {
						...previous ?? {},
						...update,
						feature,
						phase: update.phase ?? previous?.phase ?? "pending",
						policy: update.policy ?? previous?.policy ?? "optional",
						requires: update.requires ?? previous?.requires ?? [],
						missing: update.missing ?? previous?.missing ?? []
					};
					const next = {
						feature,
						phase: merged.phase,
						policy: merged.policy,
						requires: [...merged.requires],
						missing: [...merged.missing],
						...merged.reason === void 0 ? {} : { reason: merged.reason }
					};
					if (sameStatus(previous, next)) return;
					snapshot = index === -1 ? [...snapshot, next] : snapshot.map((entry, at) => at === index ? next : entry);
					notify();
				},
				reset() {
					if (snapshot.length === 0) return;
					snapshot = [];
					notify();
				}
			};
		}
		//#endregion
		//#region ../../libs/dsh-compat/lib/issues.js
		/** Locale keys for the user-facing names of supported optional features. */
		const COMPAT_FEATURE_KEYS = {
			"auto-title": "featureAutoTitle",
			"install-guide": "featureInstallGuide",
			"shortcut": "featureShortcut",
			"closed-history": "featureClosedHistory",
			"activity": "featureActivity",
			"notices": "featureNotices"
		};
		/** Locale keys for the phases a feature can be in when it deserves a notice. */
		const COMPAT_PHASE_KEYS = {
			pending: "phasePending",
			disabled: "phaseDisabled",
			fallback: "phaseFallback"
		};
		/**
		* Project statuses into the states a user can act on: a missing required
		* service, an unavailable contract, or a feature that runs through a fallback.
		* @param snapshot - current compat status entries.
		* @param options - feature exclusions.
		* @returns issues in declaration order.
		*/
		function collectCompatIssues(snapshot, options = {}) {
			const excluded = new Set(options.excludeFeatures ?? []);
			const issues = [];
			for (const entry of snapshot) {
				if (excluded.has(entry.feature)) continue;
				if (entry.phase === "pending" && entry.missing.length > 0) issues.push({
					feature: entry.feature,
					phase: "pending",
					detail: `missing: ${entry.missing.join(", ")}`
				});
				else if (entry.phase === "disabled" || entry.phase === "fallback") issues.push({
					feature: entry.feature,
					phase: entry.phase,
					detail: entry.reason ?? entry.phase
				});
			}
			return issues;
		}
		/**
		* Format compat issues as visible, localized detail lines for notice bodies.
		* @param issues - issues collected from the compat status store.
		* @param t - notice translator.
		* @returns one line per affected feature, with its phase and technical reason.
		*/
		function formatCompatIssues(issues, t) {
			return issues.map((issue) => {
				const featureKey = COMPAT_FEATURE_KEYS[issue.feature];
				const feature = featureKey === void 0 ? issue.feature : t(featureKey);
				const phase = t(COMPAT_PHASE_KEYS[issue.phase]);
				return issue.detail.trim() === "" ? `${feature} — ${phase}` : `${feature} — ${phase} (${issue.detail})`;
			}).join("\n");
		}
		//#endregion
		//#region ../../libs/dsh-compat/lib/index.js
		/**
		* Transparent DSH API compatibility wrappers.
		*
		* A wrapped Context keeps the DSH API shape: feature code still reads
		* `ctx.sessionTitle`, calls `ctx.shortcuts.edit(...)`, and uses `ctx.get()`
		* exactly as it would with the real Context. The wrapper only validates the
		* runtime surfaces it knows about before a `ctx.inject(...)` callback runs and
		* filters optional Remote namespaces that no longer satisfy their contract.
		*/
		/**
		* Runtime surfaces this wrapper knows how to validate. The check mirrors the
		* methods the current plugins actually call; it never compares DSH versions.
		*/
		function sessionTitleCheck(value) {
			const methods = methodsCheck("sessionTitle", value, [
				"get",
				"refresh",
				"rename"
			])();
			if (methods !== true) return methods;
			if (value === null || typeof value !== "object") return "service is missing";
			if (!("registration" in value)) return "SessionTitleService provider registration is not recognized: the registration field is absent";
			const registration = value.registration;
			if (registration === void 0) return true;
			if (registration === null || typeof registration !== "object") return "SessionTitleService provider registration is not recognized: registration is neither undefined nor an object";
			const record = registration;
			if (record.closing === true) return true;
			if (record.closing !== void 0 && record.closing !== false) return "SessionTitleService provider registration is not recognized: registration.closing has an unexpected type";
			const provider = record.provider;
			if (provider === null || typeof provider !== "object") return "SessionTitleService provider registration is not recognized: registration.provider has an unexpected shape";
			const candidate = provider;
			if (typeof candidate.id !== "string" || candidate.id.length === 0 || candidate.automatic !== "first-prompt" && candidate.automatic !== "all-prompts" || typeof candidate.generate !== "function") return "SessionTitleService provider registration is not recognized: registration.provider has an unexpected shape";
			return true;
		}
		function snapshotListCheck(label, value) {
			if (value === null || typeof value !== "object" && typeof value !== "function") return "service is missing";
			return methodsCheck(`${label}.list`, value.list, ["getSnapshot", "subscribe"])();
		}
		function sidebarRightCheck(value) {
			if (value === null || typeof value !== "object" && typeof value !== "function") return "service is missing";
			return methodsCheck("sidebarRight.openTabs", value.openTabs, ["getSnapshot", "subscribe"])();
		}
		function resolveCapability(ctx, path) {
			const parts = path.split(".");
			if (parts.some((part) => part.length === 0)) return {
				found: false,
				value: void 0
			};
			for (let count = parts.length; count >= 1; count -= 1) {
				let current = readServiceSafely(ctx, parts.slice(0, count).join("."));
				if (current === null || current === void 0) continue;
				let complete = true;
				for (const part of parts.slice(count)) {
					if (typeof current !== "object" && typeof current !== "function") {
						complete = false;
						break;
					}
					try {
						current = current[part];
					} catch {
						complete = false;
						break;
					}
					if (current === null || current === void 0) {
						complete = false;
						break;
					}
				}
				if (complete) return {
					found: true,
					value: current
				};
			}
			return {
				found: false,
				value: void 0
			};
		}
		function checkCapabilityGroup(ctx, shapes, optional) {
			if (shapes === void 0) return true;
			for (const [path, methods] of Object.entries(shapes)) {
				const resolved = resolveCapability(ctx, path);
				if (!resolved.found) {
					if (optional) continue;
					return `${path}: required capability is missing`;
				}
				const value = resolved.value;
				if (value === null || typeof value !== "object" && typeof value !== "function") return `${path}: ${optional ? "optional" : "required"} capability has an unexpected shape`;
				for (const method of methods) {
					const member = value[method];
					if (member === void 0) {
						if (optional) continue;
						return `${path}.${method}: required method is missing`;
					}
					if (typeof member !== "function") return `${path}.${method}: ${optional ? "optional" : "required"} method is not a function`;
				}
			}
			return true;
		}
		function checkCapabilities(ctx, capabilities) {
			if (capabilities === void 0) return true;
			const required = checkCapabilityGroup(ctx, capabilities.required, false);
			if (required !== true) return required;
			return checkCapabilityGroup(ctx, capabilities.optional, true);
		}
		function modulesCheck(value) {
			if (value === null || typeof value !== "object") return "service is missing";
			const manifest = value.manifest;
			return manifest !== null && typeof manifest === "object" ? true : "manifest is missing";
		}
		const checks = /* @__PURE__ */ new Map([
			["sessionTitle", sessionTitleCheck],
			["slots", (value) => methodsCheck("slots", value, ["inject", "register"])()],
			["locale", (value) => methodsCheck("locale", value, ["register", "bind"])()],
			["shortcuts", (value) => methodsCheck("shortcuts", value, ["edit", "describeBinding"])()],
			["sidebarRightTabs", (value) => methodsCheck("sidebarRightTabs", value, ["register"])()],
			["remote", (value) => methodsCheck("remote", value, ["$on"])()],
			["remote:session", (value) => methodsCheck("session", value, ["rename"])()],
			["sessions", (value) => snapshotListCheck("sessions", value)],
			["workspaces", (value) => snapshotListCheck("workspaces", value)],
			["sidebarRight", sidebarRightCheck],
			["contextMenus", (value) => methodsCheck("contextMenus", value, ["resolve"])()],
			["remote:pluginManager", (value) => methodsCheck("pluginManager", value, [
				"listBundles",
				"installBundle",
				"updateBundle",
				"setBundleEnabled",
				"removeBundle"
			])()],
			["remote:sidechat", (value) => methodsCheck("sidechat", value, ["archiveUnused", "fork"])()],
			["pluginNavigation", (value) => methodsCheck("pluginNavigation", value, ["openBundle"])()],
			["modules", modulesCheck]
		]);
		for (const [name, check] of [...checks]) if (name.startsWith("remote:")) checks.set(name.replace(":", "."), check);
		const wrappers = /* @__PURE__ */ new WeakMap();
		const wrapped = /* @__PURE__ */ new WeakSet();
		const raws = /* @__PURE__ */ new WeakMap();
		/** Validate one adapted service value. */
		function checkSurface(name, value) {
			const check = checks.get(name);
			if (check === void 0) return true;
			try {
				const result = check(value);
				if (result === true) return true;
				return typeof result === "string" && result.trim().length > 0 ? result : "required API is unavailable";
			} catch (error) {
				return errorMessage$1(error);
			}
		}
		/** Log a skip once per Cordis injection attempt without letting logging break the plugin. */
		function logSkipped(ctx, name, reason) {
			try {
				(ctx?.logger)?.warn?.(`dsh-compat: feature skipped because ${name} is unavailable: ${reason}`);
			} catch {}
		}
		/**
		* Wrap a DSH Context without changing its API shape.
		*
		* The wrapper intercepts only the pieces needed for compatibility:
		* - `ctx.inject(deps, callback)` validates adapted services before invoking the
		*   callback, so a feature does not mount when its required shape changed. The
		*   callback receives a wrapped Context, including contexts created below it.
		* - `ctx.get(name)` returns `undefined` for an adapted Remote namespace that is
		*   missing required methods, letting optional features degrade as if absent.
		* - Every other property/method is delegated to the original Context, with
		*   functions bound to the original so Cordis internals keep working.
		*
		* @param ctx - original DSH Context (or a test stand-in with the same shape).
		* @returns a wrapped Context with the same type.
		*/
		function wrapDshContext(ctx) {
			if (ctx === null || typeof ctx !== "object" && typeof ctx !== "function") return ctx;
			if (wrapped.has(ctx)) return ctx;
			const existing = wrappers.get(ctx);
			if (existing !== void 0) return existing;
			const raw = ctx;
			const rawGet = typeof raw.get === "function" ? raw.get.bind(ctx) : void 0;
			const rawInject = typeof raw.inject === "function" ? raw.inject.bind(ctx) : void 0;
			const get = (name) => {
				if (rawGet === void 0) return void 0;
				const value = rawGet(name);
				if (typeof name === "string" && checks.has(name) && checkSurface(name, value) !== true) return void 0;
				return value;
			};
			const inject = (deps, callback) => {
				if (rawInject === void 0) throw new TypeError("dsh-compat: the wrapped context has no inject()");
				return rawInject(deps, (child, ...args) => {
					const names = Array.isArray(deps) ? deps : Object.keys(deps ?? {});
					for (const name of names) {
						if (typeof name !== "string" || !checks.has(name)) continue;
						const result = checkSurface(name, (child !== null && typeof child === "object" && typeof child.get === "function" ? child.get.bind(child) : (service) => Reflect.get(child, service, child))(name));
						if (result !== true) {
							logSkipped(child, name, result);
							return;
						}
					}
					return callback(wrapDshContext(child), ...args);
				});
			};
			const proxy = new Proxy(ctx, {
				get(target, property) {
					if (property === "get" && rawGet !== void 0) return get;
					if (property === "inject" && rawInject !== void 0) return inject;
					const value = Reflect.get(target, property, target);
					return typeof value === "function" ? value.bind(target) : value;
				},
				set(target, property, value) {
					return Reflect.set(target, property, value, target);
				}
			});
			wrapped.add(proxy);
			wrappers.set(ctx, proxy);
			raws.set(proxy, ctx);
			return proxy;
		}
		/**
		* Declare one feature per independently degradable behavior.
		*
		* The object is read by {@link runCompat}; business modules stay unaware of it.
		*/
		function defineCompat(definition) {
			return definition;
		}
		function rawOf(value) {
			if (value !== null && (typeof value === "object" || typeof value === "function")) return raws.get(value) ?? value;
			return value;
		}
		function readService(ctx, name) {
			const get = ctx.get;
			if (typeof get === "function") return get.call(ctx, name);
			return ctx[name];
		}
		/** Read a service or a service-key prefix without letting a virtual-property access throw. */
		function readServiceSafely(ctx, name) {
			try {
				return readService(ctx, name);
			} catch {
				return;
			}
		}
		function featureRequirements(feature) {
			return feature.requires ?? [];
		}
		function checkRequirements(ctx, requires, capabilities) {
			for (const name of requires) {
				const value = readService(ctx, name);
				if (value === void 0 || value === null) return `${name}: service is missing`;
				const result = checkSurface(name, value);
				if (result !== true) return `${name}: ${result}`;
			}
			const capability = checkCapabilities(ctx, capabilities);
			if (capability !== true) return capability;
		}
		function logCompat(ctx, message) {
			try {
				ctx.logger?.warn?.(message);
			} catch {}
		}
		function invokeHook(hook, event) {
			if (hook === void 0) return;
			try {
				hook(event);
			} catch (error) {}
		}
		/**
		* Mount each declared feature in its own Cordis child Fiber, preflight its
		* required DSH API shape, and run per-feature fallback/hooks on failure.
		*
		* The gate keeps a reference to each feature Fiber; this is what allows a
		* later compatibility failure (or plugin disposal) to remove that feature's
		* slots, listeners and timers without any feature-specific cleanup code.
		*
		* @param ctx - DSH plugin Context (wrapped or raw).
		* @param compat - declaration returned by {@link defineCompat}.
		* @returns a disposer for all feature scopes; Cordis also owns them as children.
		*/
		function runCompat(ctx, compat, options = {}) {
			const rawCtx = rawOf(ctx);
			const injectRaw = rawCtx.inject;
			if (typeof injectRaw !== "function") throw new TypeError("dsh-compat: the context does not expose inject()");
			const inject = injectRaw.bind(rawCtx);
			const fibers = [];
			const entries = Object.entries(compat.features);
			const status = options.status;
			const missingOf = (requires) => requires.filter((name) => {
				try {
					const value = readService(rawCtx, name);
					return value === void 0 || value === null;
				} catch {
					return true;
				}
			});
			if (status !== void 0) for (const [id, feature] of entries) {
				const requires = featureRequirements(feature);
				status.update(id, {
					phase: "pending",
					policy: feature.policy ?? "optional",
					requires: [...requires],
					missing: [...missingOf(requires)],
					reason: void 0
				});
			}
			const sameNames = (left, right) => left.length === right.length && left.every((name, index) => name === right[index]);
			const refreshMissing = () => {
				if (status === void 0) return;
				for (const entry of [...status.getSnapshot()]) {
					if (entry.phase !== "pending" && entry.phase !== "active") continue;
					const missing = missingOf(entry.requires);
					const phase = entry.phase === "active" && missing.length > 0 ? "pending" : entry.phase;
					if (phase === entry.phase && sameNames(entry.missing, missing)) continue;
					status.update(entry.feature, {
						phase,
						missing: [...missing]
					});
				}
			};
			let offService;
			if (status !== void 0 && typeof rawCtx.on === "function") try {
				const off = rawCtx.on("internal/service", () => {
					refreshMissing();
				});
				if (typeof off === "function") offService = off;
			} catch {}
			const reportDisabled = (id, feature, reason, rawChild) => {
				status?.update(id, {
					phase: "disabled",
					missing: [],
					reason
				});
				const event = {
					feature: id,
					reason
				};
				if (feature.onDisabled !== void 0) invokeHook(feature.onDisabled, event);
				else logCompat(rawChild, `dsh-compat: ${id} disabled: ${reason}`);
			};
			const tryFallback = (id, feature, reason, child, rawChild) => {
				if (feature.fallback === void 0) return false;
				try {
					feature.fallback(child);
				} catch (error) {
					reportDisabled(id, feature, `${reason}; fallback failed: ${errorMessage$1(error)}`, rawChild);
					return false;
				}
				const event = {
					feature: id,
					reason: `primary unavailable: ${reason}; fallback active`
				};
				status?.update(id, {
					phase: "fallback",
					missing: [],
					reason: event.reason
				});
				if (feature.onWarning !== void 0) invokeHook(feature.onWarning, event);
				else logCompat(rawChild, `dsh-compat: ${id} using fallback: ${reason}`);
				return true;
			};
			const mountFeatures = () => {
				for (const [id, feature] of entries) {
					const requires = featureRequirements(feature);
					let fiber;
					const disposeFiber = () => {
						queueMicrotask(() => {
							try {
								fiber?.dispose?.();
							} catch {}
						});
					};
					fiber = inject(requires, (rawChild) => {
						const childRaw = rawOf(rawChild);
						const reason = checkRequirements(childRaw, requires, feature.capabilities);
						const child = wrapDshContext(rawChild);
						if (reason !== void 0) {
							if (tryFallback(id, feature, reason, child, childRaw)) return void 0;
							reportDisabled(id, feature, reason, childRaw);
							return;
						}
						try {
							const result = feature.mount(child);
							if (result !== null && (typeof result === "object" || typeof result === "function") && "then" in result) Promise.resolve(result).then(() => {
								status?.update(id, {
									phase: "active",
									missing: [],
									reason: void 0
								});
							}, (error) => {
								reportDisabled(id, feature, `mount failed: ${errorMessage$1(error)}`, childRaw);
								disposeFiber();
							});
							else status?.update(id, {
								phase: "active",
								missing: [],
								reason: void 0
							});
							return result;
						} catch (error) {
							reportDisabled(id, feature, `mount failed: ${errorMessage$1(error)}`, childRaw);
							disposeFiber();
							return;
						}
					});
					if (fiber !== void 0) fibers.push(fiber);
				}
			};
			const cores = entries.filter(([, feature]) => feature.policy === "core");
			if (cores.length === 0) mountFeatures();
			else {
				const coreFiber = inject([...new Set(cores.flatMap(([, feature]) => featureRequirements(feature)))], (rawCoreCtx) => {
					const coreRaw = rawOf(rawCoreCtx);
					for (const [id, feature] of cores) {
						const reason = checkRequirements(coreRaw, featureRequirements(feature), feature.capabilities);
						if (reason !== void 0) {
							status?.update(id, {
								phase: "disabled",
								missing: [],
								reason
							});
							const event = {
								feature: id,
								reason
							};
							if (compat.onBlocked !== void 0) invokeHook(compat.onBlocked, event);
							else logCompat(coreRaw, `dsh-compat: plugin blocked by core feature ${id}: ${reason}`);
							return;
						}
					}
					mountFeatures();
				});
				if (coreFiber !== void 0) fibers.push(coreFiber);
			}
			return () => {
				try {
					offService?.();
				} catch {}
				for (const fiber of fibers.splice(0)) try {
					fiber.dispose?.();
				} catch {}
			};
		}
		//#endregion
		//#region locale/zh.json
		var messages$7 = {
			"installHint": "需要先安装官方 Side chat 插件",
			"installAction": "查看安装引导",
			"installInstalling": "正在安装…",
			"installSuccess": "官方 Side chat 插件已安装",
			"installRestart": "已安装/启用；如未生效请重启 DSH",
			"installFailed": "安装官方 Side chat 插件失败",
			"installUnavailable": "当前 profile 不支持自动安装，请到 Plugins 安装官方 Side chat 插件",
			"installAlreadyEnabled": "已安装并启用；若未生效请重启 DSH",
			"installActivationTimeout": "安装/启用已完成，但官方插件未激活；请重启 DSH 后重试",
			"officialPanelTitle": "官方 Side chat 插件",
			"officialPanelHint": "检测已安装版本是否满足最低要求，并在需要时安装或启用官方插件。",
			"officialExpectedVersion": "Catalog 目标版本",
			"officialInstalledVersion": "已安装版本",
			"officialStatus": "状态",
			"officialStatusNotInstalled": "未安装",
			"officialStatusDisabled": "已安装，未启用",
			"officialStatusPending": "已启用，等待激活",
			"officialStatusRunning": "运行中",
			"officialActionInstall": "安装 Catalog 目标版本",
			"officialActionUpdate": "更新到 Catalog 目标版本",
			"officialActionEnable": "启用",
			"officialActionActivate": "重新激活",
			"officialActionRefresh": "重新检测",
			"officialChecking": "正在检测…",
			"officialManagerUnavailable": "Plugin Manager 当前不可用",
			"officialManagerRequestFailed": "Plugin Manager 请求失败",
			"officialMinimumVersion": "最低支持版本",
			"officialStatusBelowMinimum": "已安装版本低于最低要求",
			"officialStatusTargetBelowMinimum": "目标版本低于最低要求，已禁止安装",
			"installBelowMinimum": "官方插件版本低于最低要求，已禁止安装",
			"officialCheckedSuccess": "检测成功",
			"officialCheckedFailed": "检测失败",
			"officialCheckedUnknownError": "未知错误",
			"installGuideOpen": "安装引导",
			"installGuideTitle": "安装官方 Side chat 插件",
			"installGuideIntro": "本增强依赖官方 Side chat 插件。按下面步骤安装、启用或更新到受支持的版本。",
			"installGuideStepInstall": "安装、启用或更新官方插件",
			"installGuideStepInstallDetail": "按当前状态点击本步骤右侧的按钮：安装 Catalog 目标版本、启用已安装插件，或将低于最低要求的版本更新到目标版本。",
			"installGuideStepActivate": "等待插件激活",
			"installGuideStepActivateDetail": "安装完成后会自动检测官方插件；如仍未激活，请重启 DSH 后再点“重新检测”。",
			"installGuideManual": "自动安装不可用？打开 Plugins，搜索官方 Side chat 插件（@deepseek-ai/dsh-client-ui-sidechat）并手动安装、启用。",
			"installGuideOpenPlugins": "打开 Plugins",
			"installGuideDone": "完成",
			"installGuideClose": "关闭",
			"installGuideEntryTitle": "Side chat 安装引导",
			"installGuideEntryDescription": "打开引导，安装、启用或更新官方 Side chat 插件",
			"installGuideEntryAction": "打开引导",
			"installGuideReadyTitle": "Side chat 已就绪",
			"installGuideReadyDescription": "官方 Side chat 插件正在运行。可以关闭此引导并开始使用。",
			"installGuideManualToggle": "无法自动安装？",
			"renameSideChat": "重命名",
			"renameSideChatField": "侧聊名称",
			"saveSideChatRename": "保存名称",
			"cancelSideChatRename": "取消重命名",
			"renameSideChatFailed": "重命名失败，请重试。",
			"archiveSideChat": "归档",
			"startPageAction": "开始",
			"newTabAction": "新标签页",
			"openSideChatAction": "打开侧聊",
			"installPromptDisabled": "官方 Side chat 插件已安装但未启用，需要启用",
			"installPromptOutdated": "官方 Side chat 插件版本低于最低要求，需要更新",
			"installPromptPending": "官方 Side chat 插件已启用，但尚未激活",
			"installGuideEnableTitle": "启用官方 Side chat 插件",
			"installGuideUpdateTitle": "更新官方 Side chat 插件",
			"installGuideActivateTitle": "激活官方 Side chat 插件",
			"activityWaiting": "需要处理",
			"activityRunning": "运行中",
			"activityFailed": "回复失败，尚未查看",
			"activityUnread": "有未读回复",
			"activityTabFailed": "回复失败，尚未查看",
			"activityTabUnread": "有新回复，尚未查看",
			"sidechatFallbackTitle": "侧边对话",
			"activityApproval": "等待审批",
			"activityPlanReview": "计划待审",
			"activityAnswer": "等待回答",
			"featureAutoTitle": "自动标题",
			"featureInstallGuide": "插件安装引导",
			"featureShortcut": "快捷键迁移",
			"featureClosedHistory": "已关闭侧聊菜单",
			"featureActivity": "会话活动指示器",
			"featureNotices": "通知",
			"phasePending": "等待依赖",
			"phaseDisabled": "已停用",
			"phaseFallback": "降级运行",
			"compatPanelTitle": "DSH 兼容性与更新",
			"compatPanelHint": "检查当前构建与所运行 DSH 版本的兼容性，并查找 support.json 声明支持该版本的最新 npm 发布。",
			"compatDshVersion": "当前 DSH",
			"compatDeclaredSupport": "声明支持范围",
			"compatBaseline": "验证基线：{baseline}",
			"compatCompatibility": "兼容性",
			"compatSupported": "当前构建支持此 DSH 版本",
			"compatUnknown": "未提供 DSH 版本信息",
			"compatUnsupportedNoIssues": "超出声明支持范围；启动检查未发现已知不兼容项。此构建可能仍可使用，但不受支持。",
			"compatUnsupportedWithIssues": "超出声明支持范围；以下功能不可用。",
			"compatIssues": "不可用功能",
			"compatUpdateTitle": "兼容更新",
			"compatUpdateCheck": "检查更新",
			"compatUpdateChecking": "正在检测…",
			"compatUpdateAvailable": "检测到兼容的最新版本：{version}",
			"compatUpdateNone": "没有发现更新的兼容版本",
			"compatUpdateInstall": "更新到 {version}",
			"compatUpdateInstalling": "正在更新到 {version}…",
			"compatUpdateInstalled": "已更新到 {version}",
			"compatUpdateRestart": "已更新到 {version}，请重启 DSH 使其生效",
			"compatUpdateFailed": "更新失败",
			"compatUpdateUnavailable": "无法检测兼容更新"
		};
		var notices$7 = {
			"unavailable": "当前 DSH 版本不支持部分侧聊增强功能，已跳过不兼容的功能。",
			"dshVersionUnsupported": "当前 DSH 版本不在声明支持范围内。本次启动检查未发现已知不兼容项，这个构建可能仍可使用，但不受支持。建议尽快更新到支持当前 DSH 的版本。",
			"dshUpdateAction": "更新到 {version}",
			"dshUpdateBusy": "正在将侧聊增强更新到 {version}…",
			"dshUpdateComplete": "已更新到 {version}。如未自动生效，请重启 DSH。",
			"dshUpdateFailed": "无法将侧聊增强更新到 {version}。可重试，或到 Plugins 手动更新。",
			"dismiss": "关闭",
			"dshVersionDetail": "当前 DSH：{current}\n声明支持范围：{supported}（验证基线：{baseline}）",
			"dshUpdateAvailable": "有可用更新：{version}",
			"featureAutoTitle": "自动标题",
			"featureInstallGuide": "插件安装引导",
			"featureShortcut": "快捷键迁移",
			"featureClosedHistory": "已关闭侧聊菜单",
			"featureActivity": "会话活动指示器",
			"featureNotices": "通知",
			"phasePending": "等待依赖",
			"phaseDisabled": "已停用",
			"phaseFallback": "降级运行",
			"dshVersionUnsupportedIncompatible": "当前 DSH 版本不在声明支持范围内，且启动检查发现以下功能不可用。请查看下方明细，并更新到支持当前 DSH 的版本。"
		};
		//#endregion
		//#region locale/en.json
		var messages$6 = {
			"installHint": "The official Side chat plugin is required",
			"installAction": "Open installation guide",
			"installInstalling": "Installing…",
			"installSuccess": "Official Side chat plugin installed",
			"installRestart": "Installed/enabled; restart DSH if it does not appear",
			"installFailed": "Could not install the official Side chat plugin",
			"installUnavailable": "This profile cannot install it automatically; use Plugins to install the official Side chat plugin",
			"installAlreadyEnabled": "Installed and enabled; restart DSH if it does not appear",
			"installActivationTimeout": "Installed/enabled, but the official plugin did not activate; restart DSH and retry",
			"officialPanelTitle": "Official Side chat plugin",
			"officialPanelHint": "Check whether the installed version meets the minimum requirement, and install or enable the official plugin when needed.",
			"officialExpectedVersion": "Catalog target version",
			"officialInstalledVersion": "Installed version",
			"officialStatus": "Status",
			"officialStatusNotInstalled": "Not installed",
			"officialStatusDisabled": "Installed, disabled",
			"officialStatusPending": "Enabled, waiting for activation",
			"officialStatusRunning": "Running",
			"officialActionInstall": "Install catalog target",
			"officialActionUpdate": "Update to catalog target",
			"officialActionEnable": "Enable",
			"officialActionActivate": "Reactivate",
			"officialActionRefresh": "Check again",
			"officialChecking": "Checking…",
			"officialManagerUnavailable": "Plugin Manager is unavailable",
			"officialManagerRequestFailed": "Plugin Manager request failed",
			"officialMinimumVersion": "Minimum supported version",
			"officialStatusBelowMinimum": "Installed version is below the minimum",
			"officialStatusTargetBelowMinimum": "Target version is below the minimum; installation blocked",
			"installBelowMinimum": "The official plugin target is below the minimum version; installation blocked",
			"officialCheckedSuccess": "Check succeeded",
			"officialCheckedFailed": "Check failed",
			"officialCheckedUnknownError": "unknown error",
			"installGuideOpen": "Installation guide",
			"installGuideTitle": "Install the official Side chat plugin",
			"installGuideIntro": "This enhancement depends on the official Side chat plugin. Follow these steps to install, enable, or update it to a supported version.",
			"installGuideStepInstall": "Install, enable, or update the official plugin",
			"installGuideStepInstallDetail": "Use the button beside this step to install the catalog target, enable an installed copy, or update a version below the minimum requirement.",
			"installGuideStepActivate": "Wait for the plugin to activate",
			"installGuideStepActivateDetail": "The official plugin is detected automatically after installation. If it is still inactive, restart DSH and click “Check again”.",
			"installGuideManual": "Automatic installation unavailable? Open Plugins, find the official Side chat plugin (@deepseek-ai/dsh-client-ui-sidechat), then install and enable it manually.",
			"installGuideOpenPlugins": "Open Plugins",
			"installGuideDone": "Done",
			"installGuideClose": "Close",
			"installGuideEntryTitle": "Side chat setup guide",
			"installGuideEntryDescription": "Open the guide to install, enable, or update the official Side chat plugin",
			"installGuideEntryAction": "Open guide",
			"installGuideReadyTitle": "Side chat is ready",
			"installGuideReadyDescription": "The official Side chat plugin is running. You can close this guide and start using it.",
			"installGuideManualToggle": "Can’t install automatically?",
			"renameSideChat": "Rename",
			"renameSideChatField": "Side conversation name",
			"saveSideChatRename": "Save name",
			"cancelSideChatRename": "Cancel rename",
			"renameSideChatFailed": "Could not rename. Try again.",
			"archiveSideChat": "Archive",
			"startPageAction": "Start",
			"newTabAction": "New tab",
			"openSideChatAction": "Open side conversation",
			"installPromptDisabled": "The official Side chat plugin is installed but disabled; it needs to be enabled",
			"installPromptOutdated": "The official Side chat plugin is below the minimum supported version; it needs an update",
			"installPromptPending": "The official Side chat plugin is enabled but not active yet",
			"installGuideEnableTitle": "Enable the official Side chat plugin",
			"installGuideUpdateTitle": "Update the official Side chat plugin",
			"installGuideActivateTitle": "Activate the official Side chat plugin",
			"activityWaiting": "Needs input",
			"activityRunning": "Running",
			"activityFailed": "Reply failed, unread",
			"activityUnread": "Unread reply",
			"activityTabFailed": "Reply failed, unread",
			"activityTabUnread": "New reply, unread",
			"sidechatFallbackTitle": "Side conversation",
			"activityApproval": "Awaiting approval",
			"activityPlanReview": "Plan review",
			"activityAnswer": "Waiting for answer",
			"featureAutoTitle": "Automatic titles",
			"featureInstallGuide": "Plugin install guide",
			"featureShortcut": "Shortcut migration",
			"featureClosedHistory": "Closed side-chat history",
			"featureActivity": "Session activity indicators",
			"featureNotices": "Notices",
			"phasePending": "Waiting for dependencies",
			"phaseDisabled": "Disabled",
			"phaseFallback": "Running in fallback mode",
			"compatPanelTitle": "DSH compatibility and updates",
			"compatPanelHint": "Checks this build against the running DSH version and finds the newest npm release whose support.json accepts it.",
			"compatDshVersion": "Running DSH",
			"compatDeclaredSupport": "Declared support",
			"compatBaseline": "Validated baseline: {baseline}",
			"compatCompatibility": "Compatibility",
			"compatSupported": "Supported by this build",
			"compatUnknown": "DSH version is not advertised",
			"compatUnsupportedNoIssues": "Outside the declared range; startup checks found no known incompatibilities. This build may still work but is not supported.",
			"compatUnsupportedWithIssues": "Outside the declared range; some features are unavailable below.",
			"compatIssues": "Unavailable features",
			"compatUpdateTitle": "Compatible update",
			"compatUpdateCheck": "Check for updates",
			"compatUpdateChecking": "Checking…",
			"compatUpdateAvailable": "Latest compatible release: {version}",
			"compatUpdateNone": "No newer compatible release found",
			"compatUpdateInstall": "Update to {version}",
			"compatUpdateInstalling": "Updating to {version}…",
			"compatUpdateInstalled": "Updated to {version}",
			"compatUpdateRestart": "Updated to {version}; restart DSH to load it",
			"compatUpdateFailed": "Update failed",
			"compatUpdateUnavailable": "Could not check for a compatible update"
		};
		var notices$6 = {
			"unavailable": "Some side-chat enhancements are unavailable in this DSH version.",
			"dshVersionUnsupported": "This DSH version is outside the declared support range. This startup check found no known incompatibilities, so this build may still work, but it is not supported. Please update to a release that supports this DSH version when one is available.",
			"dshUpdateAction": "Update to {version}",
			"dshUpdateBusy": "Updating Side chat enhancements to {version}…",
			"dshUpdateComplete": "Updated to {version}. Restart DSH if it does not reload.",
			"dshUpdateFailed": "Could not update Side chat enhancements to {version}. Retry, or update from Plugins.",
			"dismiss": "Dismiss",
			"dshVersionDetail": "Running DSH: {current}\nDeclared support: {supported} (validated baseline: {baseline})",
			"dshUpdateAvailable": "Update available: {version}",
			"featureAutoTitle": "Automatic titles",
			"featureInstallGuide": "Plugin install guide",
			"featureShortcut": "Shortcut migration",
			"featureClosedHistory": "Closed side-chat history",
			"featureActivity": "Session activity indicators",
			"featureNotices": "Notices",
			"phasePending": "Waiting for dependencies",
			"phaseDisabled": "Disabled",
			"phaseFallback": "Running in fallback mode",
			"dshVersionUnsupportedIncompatible": "This DSH version is outside the declared support range, and the startup check found unavailable features. See the details below and update to a release that supports this DSH version."
		};
		//#endregion
		//#region locale/ja.json
		var messages$5 = {
			"installHint": "公式のサイド会話プラグインが必要です",
			"installAction": "インストールガイドを開く",
			"installInstalling": "インストール中…",
			"installSuccess": "公式のサイド会話プラグインをインストールしました",
			"installRestart": "インストール／有効化しました。表示されない場合は DSH を再起動してください",
			"installFailed": "公式のサイド会話プラグインをインストールできませんでした",
			"installUnavailable": "このプロファイルでは自動インストールできません。Plugins から公式のサイド会話プラグインをインストールしてください",
			"installAlreadyEnabled": "インストール済みで有効です。表示されない場合は DSH を再起動してください",
			"installActivationTimeout": "インストール／有効化は完了しましたが、公式プラグインが有効になりませんでした。DSH を再起動して再試行してください",
			"officialPanelTitle": "公式のサイド会話プラグイン",
			"officialPanelHint": "インストール済みのバージョンが最低要件を満たしているかを確認し、必要に応じて公式プラグインをインストールまたは有効化します。",
			"officialExpectedVersion": "カタログの対象バージョン",
			"officialInstalledVersion": "インストール済みバージョン",
			"officialStatus": "ステータス",
			"officialStatusNotInstalled": "未インストール",
			"officialStatusDisabled": "インストール済み、無効",
			"officialStatusPending": "有効、有効化を待機中",
			"officialStatusRunning": "実行中",
			"officialActionInstall": "カタログの対象バージョンをインストール",
			"officialActionUpdate": "カタログの対象バージョンに更新",
			"officialActionEnable": "有効にする",
			"officialActionActivate": "再度有効化",
			"officialActionRefresh": "再確認",
			"officialChecking": "確認中…",
			"officialManagerUnavailable": "Plugin Manager が利用できません",
			"officialManagerRequestFailed": "Plugin Manager のリクエストに失敗しました",
			"officialMinimumVersion": "最低サポートバージョン",
			"officialStatusBelowMinimum": "インストール済みバージョンが最低要件を下回っています",
			"officialStatusTargetBelowMinimum": "ターゲットバージョンが最低要件を下回っているため、インストールできません",
			"installBelowMinimum": "公式プラグインのターゲットバージョンが最低要件を下回っているため、インストールできません",
			"officialCheckedSuccess": "確認に成功しました",
			"officialCheckedFailed": "確認に失敗しました",
			"officialCheckedUnknownError": "不明なエラー",
			"installGuideOpen": "インストールガイド",
			"installGuideTitle": "公式 Side chat プラグインをインストール",
			"installGuideIntro": "この拡張を使うには公式 Side chat プラグインが必要です。次の手順でインストール、有効化、または対応バージョンへの更新を行ってください。",
			"installGuideStepInstall": "公式プラグインをインストール、有効化、または更新",
			"installGuideStepInstallDetail": "この手順の右側にあるボタンで、カタログの対象バージョンのインストール、有効化、または最低要件を下回るバージョンの更新を行えます。",
			"installGuideStepActivate": "プラグインの有効化を待つ",
			"installGuideStepActivateDetail": "インストール後、公式プラグインは自動的に検出されます。有効にならない場合は DSH を再起動してから「再確認」を押してください。",
			"installGuideManual": "自動インストールを利用できない場合は、Plugins を開いて公式 Side chat プラグイン（@deepseek-ai/dsh-client-ui-sidechat）を検索し、手動でインストールして有効化してください。",
			"installGuideOpenPlugins": "Plugins を開く",
			"installGuideDone": "完了",
			"installGuideClose": "閉じる",
			"installGuideEntryTitle": "Side chat セットアップガイド",
			"installGuideEntryDescription": "ガイドを開いて公式 Side chat プラグインをインストール、有効化、または更新",
			"installGuideEntryAction": "ガイドを開く",
			"installGuideReadyTitle": "Side chat の準備ができました",
			"installGuideReadyDescription": "公式 Side chat プラグインは実行中です。このガイドを閉じて使い始められます。",
			"installGuideManualToggle": "自動インストールを使えない場合",
			"renameSideChat": "名前を変更",
			"renameSideChatField": "サイド会話名",
			"saveSideChatRename": "名前を保存",
			"cancelSideChatRename": "名前の変更をキャンセル",
			"renameSideChatFailed": "名前を変更できませんでした。もう一度お試しください。",
			"archiveSideChat": "アーカイブ",
			"startPageAction": "開始",
			"newTabAction": "新しいタブ",
			"openSideChatAction": "サイド会話を開く",
			"installPromptDisabled": "公式 Side chat プラグインはインストールされていますが無効です。有効化してください",
			"installPromptOutdated": "公式 Side chat プラグインのバージョンが最低要件を下回っています。更新してください",
			"installPromptPending": "公式 Side chat プラグインは有効ですが、まだアクティブではありません",
			"installGuideEnableTitle": "公式 Side chat プラグインを有効化",
			"installGuideUpdateTitle": "公式 Side chat プラグインを更新",
			"installGuideActivateTitle": "公式 Side chat プラグインをアクティブ化",
			"activityWaiting": "要対応",
			"activityRunning": "実行中",
			"activityFailed": "返信に失敗（未読）",
			"activityUnread": "未読の返信あり",
			"activityTabFailed": "返信に失敗しました（未読）",
			"activityTabUnread": "新しい返信があります（未読）",
			"sidechatFallbackTitle": "サイド会話",
			"activityApproval": "承認待ち",
			"activityPlanReview": "計画レビュー待ち",
			"activityAnswer": "回答待ち",
			"featureAutoTitle": "自動タイトル",
			"featureInstallGuide": "プラグインインストールガイド",
			"featureShortcut": "ショートカットの移行",
			"featureClosedHistory": "閉じたサイド会話の履歴",
			"featureActivity": "セッションのアクティビティ表示",
			"featureNotices": "通知",
			"phasePending": "依存関係を待機中",
			"phaseDisabled": "無効",
			"phaseFallback": "フォールバックで実行中",
			"compatPanelTitle": "DSH の互換性と更新",
			"compatPanelHint": "このビルドと実行中の DSH バージョンの互換性を確認し、support.json がそのバージョンに対応する最新の npm リリースを探します。",
			"compatDshVersion": "実行中の DSH",
			"compatDeclaredSupport": "宣言されている対応範囲",
			"compatBaseline": "検証済みベースライン：{baseline}",
			"compatCompatibility": "互換性",
			"compatSupported": "このビルドはこの DSH バージョンに対応しています",
			"compatUnknown": "DSH バージョンが提供されていません",
			"compatUnsupportedNoIssues": "宣言された範囲外です。起動チェックでは既知の非互換は見つかりませんでした。このビルドは引き続き動作する可能性がありますが、サポート対象外です。",
			"compatUnsupportedWithIssues": "宣言された範囲外です。以下の機能が利用できません。",
			"compatIssues": "利用できない機能",
			"compatUpdateTitle": "互換性のある更新",
			"compatUpdateCheck": "更新を確認",
			"compatUpdateChecking": "チェック中…",
			"compatUpdateAvailable": "見つかった互換性のある最新リリース：{version}",
			"compatUpdateNone": "新しい互換リリースは見つかりませんでした",
			"compatUpdateInstall": "{version} に更新",
			"compatUpdateInstalling": "{version} に更新中…",
			"compatUpdateInstalled": "{version} に更新しました",
			"compatUpdateRestart": "{version} に更新しました。DSH を再起動して読み込んでください",
			"compatUpdateFailed": "更新に失敗しました",
			"compatUpdateUnavailable": "互換更新をチェックできませんでした"
		};
		var notices$5 = {
			"unavailable": "この DSH バージョンでは一部のサイド会話拡張機能を利用できません。",
			"dshVersionUnsupported": "この DSH バージョンは宣言された対応範囲外です。今回の起動チェックでは既知の非互換は見つかりませんでした。このビルドは引き続き動作する可能性がありますが、サポート対象外です。この DSH バージョンに対応するリリースへ早めに更新してください。",
			"dshUpdateAction": "バージョン {version} に更新",
			"dshUpdateBusy": "サイド会話拡張を {version} に更新しています…",
			"dshUpdateComplete": "{version} に更新しました。自動で反映されない場合は DSH を再起動してください。",
			"dshUpdateFailed": "サイド会話拡張を {version} に更新できませんでした。再試行するか、Plugins から更新してください。",
			"dismiss": "閉じる",
			"dshVersionDetail": "実行中の DSH：{current}\n宣言されている対応範囲：{supported}（検証済みベースライン：{baseline}）",
			"dshUpdateAvailable": "利用可能な更新：{version}",
			"featureAutoTitle": "自動タイトル",
			"featureInstallGuide": "プラグインインストールガイド",
			"featureShortcut": "ショートカットの移行",
			"featureClosedHistory": "閉じたサイド会話の履歴",
			"featureActivity": "セッションのアクティビティ表示",
			"featureNotices": "通知",
			"phasePending": "依存関係を待機中",
			"phaseDisabled": "無効",
			"phaseFallback": "フォールバックで実行中",
			"dshVersionUnsupportedIncompatible": "この DSH バージョンは宣言された対応範囲外で、起動チェックにより利用できない機能が見つかりました。下の詳細を確認し、この DSH バージョンに対応するリリースへ更新してください。"
		};
		//#endregion
		//#region locale/es.json
		var messages$4 = {
			"installHint": "Se requiere el plugin oficial de conversaciones laterales",
			"installAction": "Abrir guía de instalación",
			"installInstalling": "Instalando…",
			"installSuccess": "Plugin oficial de conversaciones laterales instalado",
			"installRestart": "Instalado/activado; reinicia DSH si no aparece",
			"installFailed": "No se pudo instalar el plugin oficial de conversaciones laterales",
			"installUnavailable": "Este perfil no puede instalarlo automáticamente; usa Plugins para instalar el plugin oficial de conversaciones laterales",
			"installAlreadyEnabled": "Instalado y activado; reinicia DSH si no aparece",
			"installActivationTimeout": "Instalado/activado, pero el plugin oficial no se activó; reinicia DSH e inténtalo de nuevo",
			"officialPanelTitle": "Plugin oficial de conversaciones laterales",
			"officialPanelHint": "Comprueba si la versión instalada cumple el requisito mínimo e instala o activa el plugin oficial cuando sea necesario.",
			"officialExpectedVersion": "Versión de destino del catálogo",
			"officialInstalledVersion": "Versión instalada",
			"officialStatus": "Estado",
			"officialStatusNotInstalled": "No instalado",
			"officialStatusDisabled": "Instalado, desactivado",
			"officialStatusPending": "Activado, esperando activación",
			"officialStatusRunning": "En ejecución",
			"officialActionInstall": "Instalar versión del catálogo",
			"officialActionUpdate": "Actualizar a la versión del catálogo",
			"officialActionEnable": "Activar",
			"officialActionActivate": "Reactivar",
			"officialActionRefresh": "Comprobar de nuevo",
			"officialChecking": "Comprobando…",
			"officialManagerUnavailable": "Plugin Manager no está disponible",
			"officialManagerRequestFailed": "La solicitud a Plugin Manager falló",
			"officialMinimumVersion": "Versión mínima admitida",
			"officialStatusBelowMinimum": "La versión instalada es inferior al mínimo",
			"officialStatusTargetBelowMinimum": "La versión de destino es inferior al mínimo; instalación bloqueada",
			"installBelowMinimum": "La versión de destino del plugin oficial es inferior a la mínima; instalación bloqueada",
			"officialCheckedSuccess": "Comprobación correcta",
			"officialCheckedFailed": "Error en la comprobación",
			"officialCheckedUnknownError": "error desconocido",
			"installGuideOpen": "Guía de instalación",
			"installGuideTitle": "Instalar el plugin oficial de conversaciones laterales",
			"installGuideIntro": "Esta mejora necesita el plugin oficial de conversaciones laterales. Sigue estos pasos para instalarlo, activarlo o actualizarlo a una versión compatible.",
			"installGuideStepInstall": "Instala, activa o actualiza el plugin oficial",
			"installGuideStepInstallDetail": "Usa el botón junto a este paso para instalar la versión de destino del catálogo, activar una copia instalada o actualizar una versión por debajo del requisito mínimo.",
			"installGuideStepActivate": "Espera a que se active el plugin",
			"installGuideStepActivateDetail": "El plugin oficial se detecta automáticamente tras la instalación. Si sigue inactivo, reinicia DSH y pulsa «Comprobar de nuevo».",
			"installGuideManual": "¿La instalación automática no está disponible? Abre Plugins, busca el plugin oficial de conversaciones laterales (@deepseek-ai/dsh-client-ui-sidechat) e instálalo y actívalo manualmente.",
			"installGuideOpenPlugins": "Abrir Plugins",
			"installGuideDone": "Hecho",
			"installGuideClose": "Cerrar",
			"installGuideEntryTitle": "Guía de configuración de Side chat",
			"installGuideEntryDescription": "Abre la guía para instalar, activar o actualizar el plugin oficial de conversaciones laterales",
			"installGuideEntryAction": "Abrir guía",
			"installGuideReadyTitle": "Side chat está listo",
			"installGuideReadyDescription": "El plugin oficial de conversaciones laterales está en ejecución. Puedes cerrar esta guía y empezar a usarlo.",
			"installGuideManualToggle": "¿No se puede instalar automáticamente?",
			"renameSideChat": "Cambiar nombre",
			"renameSideChatField": "Nombre de la conversación lateral",
			"saveSideChatRename": "Guardar nombre",
			"cancelSideChatRename": "Cancelar cambio de nombre",
			"renameSideChatFailed": "No se pudo cambiar el nombre. Inténtalo de nuevo.",
			"archiveSideChat": "Archivar",
			"startPageAction": "Empezar",
			"newTabAction": "Nueva pestaña",
			"openSideChatAction": "Abrir conversación lateral",
			"installPromptDisabled": "El plugin oficial de conversaciones laterales está instalado pero desactivado; hay que habilitarlo",
			"installPromptOutdated": "La versión del plugin oficial de conversaciones laterales está por debajo del mínimo admitido; es necesario actualizarlo",
			"installPromptPending": "El plugin oficial de conversaciones laterales está habilitado pero aún no está activo",
			"installGuideEnableTitle": "Habilitar el plugin oficial de conversaciones laterales",
			"installGuideUpdateTitle": "Actualizar el plugin oficial de conversaciones laterales",
			"installGuideActivateTitle": "Activar el plugin oficial de conversaciones laterales",
			"activityWaiting": "Requiere atención",
			"activityRunning": "En ejecución",
			"activityFailed": "La respuesta falló; sin leer",
			"activityUnread": "Respuesta sin leer",
			"activityTabFailed": "La respuesta falló; sin leer",
			"activityTabUnread": "Respuesta nueva; sin leer",
			"sidechatFallbackTitle": "Conversación lateral",
			"activityApproval": "Esperando aprobación",
			"activityPlanReview": "Plan pendiente de revisión",
			"activityAnswer": "Esperando respuesta",
			"featureAutoTitle": "Títulos automáticos",
			"featureInstallGuide": "Guía de instalación de plugins",
			"featureShortcut": "Migración de atajos",
			"featureClosedHistory": "Historial de chats laterales cerrados",
			"featureActivity": "Indicadores de actividad de sesiones",
			"featureNotices": "Avisos",
			"phasePending": "Esperando dependencias",
			"phaseDisabled": "Desactivado",
			"phaseFallback": "Ejecución en modo alternativo",
			"compatPanelTitle": "Compatibilidad y actualizaciones de DSH",
			"compatPanelHint": "Comprueba la compatibilidad de esta compilación con la versión de DSH en ejecución y busca la última versión de npm cuyo support.json la admita.",
			"compatDshVersion": "DSH en ejecución",
			"compatDeclaredSupport": "Soporte declarado",
			"compatBaseline": "Base validada: {baseline}",
			"compatCompatibility": "Compatibilidad",
			"compatSupported": "Esta compilación admite esta versión de DSH",
			"compatUnknown": "La versión de DSH no está anunciada",
			"compatUnsupportedNoIssues": "Fuera del rango declarado; las comprobaciones de inicio no encontraron incompatibilidades conocidas. Esta compilación podría seguir funcionando, pero no está soportada.",
			"compatUnsupportedWithIssues": "Fuera del rango declarado; algunas funciones no están disponibles (abajo).",
			"compatIssues": "Funciones no disponibles",
			"compatUpdateTitle": "Actualización compatible",
			"compatUpdateCheck": "Buscar actualizaciones",
			"compatUpdateChecking": "Comprobando…",
			"compatUpdateAvailable": "Última versión compatible encontrada: {version}",
			"compatUpdateNone": "No se encontró una versión compatible más reciente",
			"compatUpdateInstall": "Actualizar a {version}",
			"compatUpdateInstalling": "Actualizando a {version}…",
			"compatUpdateInstalled": "Actualizado a {version}",
			"compatUpdateRestart": "Actualizado a {version}; reinicia DSH para cargarla",
			"compatUpdateFailed": "Error en la actualización",
			"compatUpdateUnavailable": "No se pudo comprobar si hay una actualización compatible"
		};
		var notices$4 = {
			"unavailable": "Algunas mejoras de las conversaciones laterales no están disponibles en esta versión de DSH.",
			"dshVersionUnsupported": "Esta versión de DSH está fuera del rango de compatibilidad declarado. Esta comprobación de inicio no encontró incompatibilidades conocidas, por lo que esta compilación podría seguir funcionando, pero no está soportada. Actualiza a una versión que admita esta versión de DSH cuando esté disponible.",
			"dshUpdateAction": "Actualizar a {version}",
			"dshUpdateBusy": "Actualizando las mejoras de conversaciones laterales a {version}…",
			"dshUpdateComplete": "Actualizado a {version}. Reinicia DSH si no se recarga.",
			"dshUpdateFailed": "No se pudieron actualizar las mejoras de conversaciones laterales a {version}. Reintenta o actualiza desde Plugins.",
			"dismiss": "Cerrar",
			"dshVersionDetail": "DSH en ejecución: {current}\nRango de compatibilidad declarado: {supported} (base validada: {baseline})",
			"dshUpdateAvailable": "Actualización disponible: {version}",
			"featureAutoTitle": "Títulos automáticos",
			"featureInstallGuide": "Guía de instalación de plugins",
			"featureShortcut": "Migración de atajos",
			"featureClosedHistory": "Historial de chats laterales cerrados",
			"featureActivity": "Indicadores de actividad de sesiones",
			"featureNotices": "Avisos",
			"phasePending": "Esperando dependencias",
			"phaseDisabled": "Desactivado",
			"phaseFallback": "Ejecución en modo alternativo",
			"dshVersionUnsupportedIncompatible": "Esta versión de DSH está fuera del rango de compatibilidad declarado y la comprobación de inicio encontró funciones no disponibles. Revisa los detalles debajo y actualiza a una versión que admita esta versión de DSH."
		};
		//#endregion
		//#region locale/fr.json
		var messages$3 = {
			"installHint": "Le plugin officiel des conversations latérales est requis",
			"installAction": "Ouvrir le guide d’installation",
			"installInstalling": "Installation…",
			"installSuccess": "Plugin officiel des conversations latérales installé",
			"installRestart": "Installé/activé ; redémarrez DSH s’il n’apparaît pas",
			"installFailed": "Impossible d’installer le plugin officiel des conversations latérales",
			"installUnavailable": "Ce profil ne peut pas l’installer automatiquement ; utilisez Plugins pour installer le plugin officiel des conversations latérales",
			"installAlreadyEnabled": "Installé et activé ; redémarrez DSH s’il n’apparaît pas",
			"installActivationTimeout": "Installé/activé, mais le plugin officiel ne s’est pas activé ; redémarrez DSH et réessayez",
			"officialPanelTitle": "Plugin officiel des conversations latérales",
			"officialPanelHint": "Vérifiez si la version installée respecte le minimum requis, puis installez ou activez le plugin officiel si nécessaire.",
			"officialExpectedVersion": "Version cible du catalogue",
			"officialInstalledVersion": "Version installée",
			"officialStatus": "État",
			"officialStatusNotInstalled": "Non installé",
			"officialStatusDisabled": "Installé, désactivé",
			"officialStatusPending": "Activé, en attente d’activation",
			"officialStatusRunning": "En cours d’exécution",
			"officialActionInstall": "Installer la version cible du catalogue",
			"officialActionUpdate": "Mettre à jour vers la version cible du catalogue",
			"officialActionEnable": "Activer",
			"officialActionActivate": "Réactiver",
			"officialActionRefresh": "Vérifier à nouveau",
			"officialChecking": "Vérification…",
			"officialManagerUnavailable": "Plugin Manager est indisponible",
			"officialManagerRequestFailed": "La requête à Plugin Manager a échoué",
			"officialMinimumVersion": "Version minimale prise en charge",
			"officialStatusBelowMinimum": "La version installée est inférieure au minimum",
			"officialStatusTargetBelowMinimum": "La version cible est inférieure au minimum ; installation bloquée",
			"installBelowMinimum": "La version cible du plugin officiel est inférieure au minimum ; installation bloquée",
			"officialCheckedSuccess": "Vérification réussie",
			"officialCheckedFailed": "Échec de la vérification",
			"officialCheckedUnknownError": "erreur inconnue",
			"installGuideOpen": "Guide d’installation",
			"installGuideTitle": "Installer le plugin officiel des conversations latérales",
			"installGuideIntro": "Cette amélioration nécessite le plugin officiel des conversations latérales. Suivez ces étapes pour l’installer, l’activer ou le mettre à jour vers une version prise en charge.",
			"installGuideStepInstall": "Installer, activer ou mettre à jour le plugin officiel",
			"installGuideStepInstallDetail": "Utilisez le bouton à côté de cette étape pour installer la version cible du catalogue, activer une copie installée ou mettre à jour une version inférieure au minimum requis.",
			"installGuideStepActivate": "Attendre l’activation du plugin",
			"installGuideStepActivateDetail": "Le plugin officiel est détecté automatiquement après l’installation. S’il reste inactif, redémarrez DSH puis cliquez sur « Vérifier à nouveau ».",
			"installGuideManual": "L’installation automatique n’est pas disponible ? Ouvrez Plugins, recherchez le plugin officiel des conversations latérales (@deepseek-ai/dsh-client-ui-sidechat), puis installez-le et activez-le manuellement.",
			"installGuideOpenPlugins": "Ouvrir Plugins",
			"installGuideDone": "Terminé",
			"installGuideClose": "Fermer",
			"installGuideEntryTitle": "Guide de configuration de Side chat",
			"installGuideEntryDescription": "Ouvrez le guide pour installer, activer ou mettre à jour le plugin officiel des conversations latérales",
			"installGuideEntryAction": "Ouvrir le guide",
			"installGuideReadyTitle": "Side chat est prêt",
			"installGuideReadyDescription": "Le plugin officiel des conversations latérales fonctionne. Vous pouvez fermer ce guide et commencer à l’utiliser.",
			"installGuideManualToggle": "L’installation automatique ne fonctionne pas ?",
			"renameSideChat": "Renommer",
			"renameSideChatField": "Nom de la conversation latérale",
			"saveSideChatRename": "Enregistrer le nom",
			"cancelSideChatRename": "Annuler le renommage",
			"renameSideChatFailed": "Impossible de renommer. Réessayez.",
			"archiveSideChat": "Archiver",
			"startPageAction": "Commencer",
			"newTabAction": "Nouvel onglet",
			"openSideChatAction": "Ouvrir la conversation latérale",
			"installPromptDisabled": "Le plugin officiel des conversations latérales est installé mais désactivé ; il faut l’activer",
			"installPromptOutdated": "La version du plugin officiel des conversations latérales est inférieure au minimum requis ; il faut le mettre à jour",
			"installPromptPending": "Le plugin officiel des conversations latérales est activé mais pas encore actif",
			"installGuideEnableTitle": "Activer le plugin officiel des conversations latérales",
			"installGuideUpdateTitle": "Mettre à jour le plugin officiel des conversations latérales",
			"installGuideActivateTitle": "Réactiver le plugin officiel des conversations latérales",
			"activityWaiting": "Action requise",
			"activityRunning": "En cours",
			"activityFailed": "La réponse a échoué ; non lue",
			"activityUnread": "Réponse non lue",
			"activityTabFailed": "Échec de la réponse ; non lue",
			"activityTabUnread": "Nouvelle réponse ; non lue",
			"sidechatFallbackTitle": "Conversation latérale",
			"activityApproval": "En attente d'approbation",
			"activityPlanReview": "Plan en attente d'examen",
			"activityAnswer": "En attente de réponse",
			"featureAutoTitle": "Titres automatiques",
			"featureInstallGuide": "Guide d'installation des plugins",
			"featureShortcut": "Migration des raccourcis",
			"featureClosedHistory": "Historique des conversations latérales fermées",
			"featureActivity": "Indicateurs d'activité des sessions",
			"featureNotices": "Notifications",
			"phasePending": "En attente des dépendances",
			"phaseDisabled": "Désactivé",
			"phaseFallback": "Exécution en mode de secours",
			"compatPanelTitle": "Compatibilité et mises à jour DSH",
			"compatPanelHint": "Vérifie la compatibilité de cette version avec la version de DSH en cours et recherche la dernière version npm dont le support.json l’accepte.",
			"compatDshVersion": "DSH en cours",
			"compatDeclaredSupport": "Prise en charge déclarée",
			"compatBaseline": "Référence validée : {baseline}",
			"compatCompatibility": "Compatibilité",
			"compatSupported": "Cette version prend en charge cette version de DSH",
			"compatUnknown": "La version de DSH n’est pas annoncée",
			"compatUnsupportedNoIssues": "Hors de la plage déclarée ; les contrôles de démarrage n’ont trouvé aucune incompatibilité connue. Cette version pourrait encore fonctionner, mais elle n’est pas prise en charge.",
			"compatUnsupportedWithIssues": "Hors de la plage déclarée ; certaines fonctions sont indisponibles (ci-dessous).",
			"compatIssues": "Fonctions indisponibles",
			"compatUpdateTitle": "Mise à jour compatible",
			"compatUpdateCheck": "Rechercher des mises à jour",
			"compatUpdateChecking": "Vérification…",
			"compatUpdateAvailable": "Dernière version compatible trouvée : {version}",
			"compatUpdateNone": "Aucune version compatible plus récente trouvée",
			"compatUpdateInstall": "Mettre à jour vers {version}",
			"compatUpdateInstalling": "Mise à jour vers {version}…",
			"compatUpdateInstalled": "Mis à jour vers {version}",
			"compatUpdateRestart": "Mis à jour vers {version} ; redémarre DSH pour la charger",
			"compatUpdateFailed": "Échec de la mise à jour",
			"compatUpdateUnavailable": "Impossible de vérifier une mise à jour compatible"
		};
		var notices$3 = {
			"unavailable": "Certaines améliorations des conversations latérales ne sont pas disponibles dans cette version de DSH.",
			"dshVersionUnsupported": "Cette version de DSH est en dehors de la plage de prise en charge déclarée. Ce contrôle au démarrage n’a trouvé aucune incompatibilité connue ; cette version pourrait donc encore fonctionner, mais elle n’est pas prise en charge. Mettez-la à jour vers une version compatible avec cette version de DSH dès que possible.",
			"dshUpdateAction": "Mettre à jour vers {version}",
			"dshUpdateBusy": "Mise à jour des améliorations des conversations latérales vers {version}…",
			"dshUpdateComplete": "Mis à jour vers {version}. Redémarrez DSH si le rechargement ne se fait pas.",
			"dshUpdateFailed": "Impossible de mettre à jour les améliorations des conversations latérales vers {version}. Réessayez ou mettez-les à jour depuis Plugins.",
			"dismiss": "Fermer",
			"dshVersionDetail": "DSH en cours : {current}\nPlage de prise en charge déclarée : {supported} (référence validée : {baseline})",
			"dshUpdateAvailable": "Mise à jour disponible : {version}",
			"featureAutoTitle": "Titres automatiques",
			"featureInstallGuide": "Guide d'installation des plugins",
			"featureShortcut": "Migration des raccourcis",
			"featureClosedHistory": "Historique des conversations latérales fermées",
			"featureActivity": "Indicateurs d'activité des sessions",
			"featureNotices": "Notifications",
			"phasePending": "En attente des dépendances",
			"phaseDisabled": "Désactivé",
			"phaseFallback": "Exécution en mode de secours",
			"dshVersionUnsupportedIncompatible": "Cette version de DSH est en dehors de la plage de prise en charge déclarée et le contrôle au démarrage a trouvé des fonctionnalités indisponibles. Consultez les détails ci-dessous et mettez à jour vers une version compatible avec cette version de DSH."
		};
		//#endregion
		//#region locale/de.json
		var messages$2 = {
			"installHint": "Das offizielle Seitengespräche-Plugin ist erforderlich",
			"installAction": "Installationsanleitung öffnen",
			"installInstalling": "Wird installiert…",
			"installSuccess": "Offizielles Seitengespräche-Plugin installiert",
			"installRestart": "Installiert/aktiviert; starte DSH neu, falls es nicht erscheint",
			"installFailed": "Das offizielle Seitengespräche-Plugin konnte nicht installiert werden",
			"installUnavailable": "Dieses Profil kann es nicht automatisch installieren; installiere das offizielle Seitengespräche-Plugin über Plugins",
			"installAlreadyEnabled": "Installiert und aktiviert; starte DSH neu, falls es nicht erscheint",
			"installActivationTimeout": "Installiert/aktiviert, aber das offizielle Plugin wurde nicht aktiv; starte DSH neu und versuche es erneut",
			"officialPanelTitle": "Offizielles Seitengespräche-Plugin",
			"officialPanelHint": "Prüfe, ob die installierte Version die Mindestanforderung erfüllt, und installiere oder aktiviere das offizielle Plugin bei Bedarf.",
			"officialExpectedVersion": "Katalogzielversion",
			"officialInstalledVersion": "Installierte Version",
			"officialStatus": "Status",
			"officialStatusNotInstalled": "Nicht installiert",
			"officialStatusDisabled": "Installiert, deaktiviert",
			"officialStatusPending": "Aktiviert, wartet auf Aktivierung",
			"officialStatusRunning": "Wird ausgeführt",
			"officialActionInstall": "Katalogzielversion installieren",
			"officialActionUpdate": "Auf Katalogzielversion aktualisieren",
			"officialActionEnable": "Aktivieren",
			"officialActionActivate": "Erneut aktivieren",
			"officialActionRefresh": "Erneut prüfen",
			"officialChecking": "Wird geprüft…",
			"officialManagerUnavailable": "Plugin Manager ist nicht verfügbar",
			"officialManagerRequestFailed": "Plugin-Manager-Anfrage fehlgeschlagen",
			"officialMinimumVersion": "Mindestversion",
			"officialStatusBelowMinimum": "Die installierte Version liegt unter der Mindestversion",
			"officialStatusTargetBelowMinimum": "Die Zielversion liegt unter der Mindestversion; Installation blockiert",
			"installBelowMinimum": "Die Zielversion des offiziellen Plugins liegt unter der Mindestversion; Installation blockiert",
			"officialCheckedSuccess": "Prüfung erfolgreich",
			"officialCheckedFailed": "Prüfung fehlgeschlagen",
			"officialCheckedUnknownError": "unbekannter Fehler",
			"installGuideOpen": "Installationsanleitung",
			"installGuideTitle": "Offizielles Seitengespräche-Plugin installieren",
			"installGuideIntro": "Diese Erweiterung benötigt das offizielle Seitengespräche-Plugin. Befolge diese Schritte, um es zu installieren, zu aktivieren oder auf eine unterstützte Version zu aktualisieren.",
			"installGuideStepInstall": "Offizielles Plugin installieren, aktivieren oder aktualisieren",
			"installGuideStepInstallDetail": "Nutze die Schaltfläche neben diesem Schritt, um die Katalogzielversion zu installieren, eine installierte Kopie zu aktivieren oder eine Version unter der Mindestanforderung zu aktualisieren.",
			"installGuideStepActivate": "Auf die Aktivierung des Plugins warten",
			"installGuideStepActivateDetail": "Das offizielle Plugin wird nach der Installation automatisch erkannt. Wenn es immer noch inaktiv ist, starte DSH neu und klicke auf „Erneut prüfen“.",
			"installGuideManual": "Automatische Installation nicht verfügbar? Öffne Plugins, suche das offizielle Seitengespräche-Plugin (@deepseek-ai/dsh-client-ui-sidechat) und installiere und aktiviere es manuell.",
			"installGuideOpenPlugins": "Plugins öffnen",
			"installGuideDone": "Fertig",
			"installGuideClose": "Schließen",
			"installGuideEntryTitle": "Side-chat-Einrichtungsanleitung",
			"installGuideEntryDescription": "Öffne die Anleitung, um das offizielle Seitengespräche-Plugin zu installieren, zu aktivieren oder zu aktualisieren",
			"installGuideEntryAction": "Anleitung öffnen",
			"installGuideReadyTitle": "Side chat ist bereit",
			"installGuideReadyDescription": "Das offizielle Seitengespräche-Plugin läuft. Du kannst diese Anleitung schließen und es verwenden.",
			"installGuideManualToggle": "Automatische Installation nicht möglich?",
			"renameSideChat": "Umbenennen",
			"renameSideChatField": "Name des Seitengesprächs",
			"saveSideChatRename": "Namen speichern",
			"cancelSideChatRename": "Umbenennen abbrechen",
			"renameSideChatFailed": "Umbenennen fehlgeschlagen. Versuche es erneut.",
			"archiveSideChat": "Archivieren",
			"startPageAction": "Starten",
			"newTabAction": "Neuer Tab",
			"openSideChatAction": "Seitengespräch öffnen",
			"installPromptDisabled": "Das offizielle Seitengespräche-Plugin ist installiert, aber deaktiviert; es muss aktiviert werden",
			"installPromptOutdated": "Die Version des offiziellen Seitengespräche-Plugins liegt unter der mindestens unterstützten Version; sie muss aktualisiert werden",
			"installPromptPending": "Das offizielle Seitengespräche-Plugin ist aktiviert, aber noch nicht aktiv",
			"installGuideEnableTitle": "Offizielles Seitengespräche-Plugin aktivieren",
			"installGuideUpdateTitle": "Offizielles Seitengespräche-Plugin aktualisieren",
			"installGuideActivateTitle": "Offizielles Seitengespräche-Plugin erneut aktivieren",
			"activityWaiting": "Aktion erforderlich",
			"activityRunning": "Läuft",
			"activityFailed": "Antwort fehlgeschlagen; ungelesen",
			"activityUnread": "Ungelesene Antwort",
			"activityTabFailed": "Antwort fehlgeschlagen; ungelesen",
			"activityTabUnread": "Neue Antwort; ungelesen",
			"sidechatFallbackTitle": "Seitengespräch",
			"activityApproval": "Wartet auf Genehmigung",
			"activityPlanReview": "Plan wartet auf Überprüfung",
			"activityAnswer": "Wartet auf Antwort",
			"featureAutoTitle": "Automatische Titel",
			"featureInstallGuide": "Plugin-Installationshilfe",
			"featureShortcut": "Tastenkürzel-Migration",
			"featureClosedHistory": "Verlauf geschlossener Seitengespräche",
			"featureActivity": "Sitzungsaktivitätsanzeigen",
			"featureNotices": "Hinweise",
			"phasePending": "Wartet auf Abhängigkeiten",
			"phaseDisabled": "Deaktiviert",
			"phaseFallback": "Eingeschränkter Modus",
			"compatPanelTitle": "DSH-Kompatibilität und Updates",
			"compatPanelHint": "Prüft die Kompatibilität dieses Builds mit der laufenden DSH-Version und sucht die neueste npm-Version, deren support.json sie unterstützt.",
			"compatDshVersion": "Laufendes DSH",
			"compatDeclaredSupport": "Deklarierter Support",
			"compatBaseline": "Geprüfte Basis: {baseline}",
			"compatCompatibility": "Kompatibilität",
			"compatSupported": "Dieser Build unterstützt diese DSH-Version",
			"compatUnknown": "DSH-Version wird nicht angegeben",
			"compatUnsupportedNoIssues": "Außerhalb des deklarierten Bereichs; die Startprüfungen fanden keine bekannten Inkompatibilitäten. Dieser Build funktioniert eventuell weiterhin, wird aber nicht unterstützt.",
			"compatUnsupportedWithIssues": "Außerhalb des deklarierten Bereichs; einige Funktionen sind nicht verfügbar (siehe unten).",
			"compatIssues": "Nicht verfügbare Funktionen",
			"compatUpdateTitle": "Kompatibles Update",
			"compatUpdateCheck": "Nach Updates suchen",
			"compatUpdateChecking": "Wird geprüft…",
			"compatUpdateAvailable": "Neueste kompatible Version gefunden: {version}",
			"compatUpdateNone": "Keine neuere kompatible Version gefunden",
			"compatUpdateInstall": "Auf {version} aktualisieren",
			"compatUpdateInstalling": "Wird auf {version} aktualisiert…",
			"compatUpdateInstalled": "Auf {version} aktualisiert",
			"compatUpdateRestart": "Auf {version} aktualisiert; starte DSH neu, um sie zu laden",
			"compatUpdateFailed": "Update fehlgeschlagen",
			"compatUpdateUnavailable": "Kompatibles Update konnte nicht geprüft werden"
		};
		var notices$2 = {
			"unavailable": "Einige Seitenchat-Erweiterungen sind in dieser DSH-Version nicht verfügbar.",
			"dshVersionUnsupported": "Diese DSH-Version liegt außerhalb des deklarierten Unterstützungsbereichs. Diese Startprüfung hat keine bekannten Inkompatibilitäten gefunden; dieser Build könnte daher noch funktionieren, wird aber nicht unterstützt. Bitte aktualisiere auf eine Version, die diese DSH-Version unterstützt, sobald sie verfügbar ist.",
			"dshUpdateAction": "Auf {version} aktualisieren",
			"dshUpdateBusy": "Seitenchat-Erweiterungen werden auf {version} aktualisiert…",
			"dshUpdateComplete": "Auf {version} aktualisiert. Starte DSH neu, falls es nicht automatisch neu lädt.",
			"dshUpdateFailed": "Die Seitenchat-Erweiterungen konnten nicht auf {version} aktualisiert werden. Versuche es erneut oder aktualisiere über Plugins.",
			"dismiss": "Schließen",
			"dshVersionDetail": "Ausgeführtes DSH: {current}\nDeklarierter Unterstützungsbereich: {supported} (geprüfte Basis: {baseline})",
			"dshUpdateAvailable": "Verfügbares Update: {version}",
			"featureAutoTitle": "Automatische Titel",
			"featureInstallGuide": "Plugin-Installationshilfe",
			"featureShortcut": "Tastenkürzel-Migration",
			"featureClosedHistory": "Verlauf geschlossener Seitengespräche",
			"featureActivity": "Sitzungsaktivitätsanzeigen",
			"featureNotices": "Hinweise",
			"phasePending": "Wartet auf Abhängigkeiten",
			"phaseDisabled": "Deaktiviert",
			"phaseFallback": "Eingeschränkter Modus",
			"dshVersionUnsupportedIncompatible": "Diese DSH-Version liegt außerhalb des deklarierten Unterstützungsbereichs und die Startprüfung hat nicht verfügbare Funktionen gefunden. Sieh dir die Details unten an und aktualisiere auf eine Version, die diese DSH-Version unterstützt."
		};
		//#endregion
		//#region locale/ru.json
		var messages$1 = {
			"installHint": "Требуется официальный плагин боковых разговоров",
			"installAction": "Открыть руководство по установке",
			"installInstalling": "Установка…",
			"installSuccess": "Официальный плагин боковых разговоров установлен",
			"installRestart": "Установлен/включён; перезапустите DSH, если он не появился",
			"installFailed": "Не удалось установить официальный плагин боковых разговоров",
			"installUnavailable": "Этот профиль не может установить его автоматически; установите официальный плагин боковых разговоров через Plugins",
			"installAlreadyEnabled": "Установлен и включён; перезапустите DSH, если он не появился",
			"installActivationTimeout": "Установлен/включён, но официальный плагин не активировался; перезапустите DSH и повторите попытку",
			"officialPanelTitle": "Официальный плагин боковых разговоров",
			"officialPanelHint": "Проверьте, соответствует ли установленная версия минимальным требованиям, и при необходимости установите или включите официальный плагин.",
			"officialExpectedVersion": "Целевая версия из каталога",
			"officialInstalledVersion": "Установленная версия",
			"officialStatus": "Состояние",
			"officialStatusNotInstalled": "Не установлен",
			"officialStatusDisabled": "Установлен, отключён",
			"officialStatusPending": "Включён, ожидает активации",
			"officialStatusRunning": "Работает",
			"officialActionInstall": "Установить версию из каталога",
			"officialActionUpdate": "Обновить до версии из каталога",
			"officialActionEnable": "Включить",
			"officialActionActivate": "Активировать снова",
			"officialActionRefresh": "Проверить снова",
			"officialChecking": "Проверка…",
			"officialManagerUnavailable": "Plugin Manager недоступен",
			"officialManagerRequestFailed": "Запрос к Plugin Manager завершился ошибкой",
			"officialMinimumVersion": "Минимальная поддерживаемая версия",
			"officialStatusBelowMinimum": "Установленная версия ниже минимальной",
			"officialStatusTargetBelowMinimum": "Целевая версия ниже минимальной; установка заблокирована",
			"installBelowMinimum": "Целевая версия официального плагина ниже минимальной; установка заблокирована",
			"officialCheckedSuccess": "Проверка выполнена",
			"officialCheckedFailed": "Ошибка проверки",
			"officialCheckedUnknownError": "неизвестная ошибка",
			"installGuideOpen": "Руководство по установке",
			"installGuideTitle": "Установить официальный плагин боковых разговоров",
			"installGuideIntro": "Для этого улучшения нужен официальный плагин боковых разговоров. Выполните следующие шаги, чтобы установить, включить или обновить его до поддерживаемой версии.",
			"installGuideStepInstall": "Установите, включите или обновите официальный плагин",
			"installGuideStepInstallDetail": "Кнопка справа от этого шага устанавливает целевую версию из каталога, включает установленную копию или обновляет версию ниже минимальных требований.",
			"installGuideStepActivate": "Дождитесь активации плагина",
			"installGuideStepActivateDetail": "Официальный плагин обнаруживается автоматически после установки. Если он всё ещё неактивен, перезапустите DSH и нажмите «Проверить снова».",
			"installGuideManual": "Автоматическая установка недоступна? Откройте Plugins, найдите официальный плагин боковых разговоров (@deepseek-ai/dsh-client-ui-sidechat) и установите и включите его вручную.",
			"installGuideOpenPlugins": "Открыть Plugins",
			"installGuideDone": "Готово",
			"installGuideClose": "Закрыть",
			"installGuideEntryTitle": "Настройка Side chat",
			"installGuideEntryDescription": "Откройте руководство, чтобы установить, включить или обновить официальный плагин боковых разговоров",
			"installGuideEntryAction": "Открыть руководство",
			"installGuideReadyTitle": "Side chat готов",
			"installGuideReadyDescription": "Официальный плагин боковых разговоров работает. Закройте это руководство и начинайте использовать его.",
			"installGuideManualToggle": "Не удаётся установить автоматически?",
			"renameSideChat": "Переименовать",
			"renameSideChatField": "Название бокового разговора",
			"saveSideChatRename": "Сохранить название",
			"cancelSideChatRename": "Отменить переименование",
			"renameSideChatFailed": "Не удалось переименовать. Повторите попытку.",
			"archiveSideChat": "Архивировать",
			"startPageAction": "Старт",
			"newTabAction": "Новая вкладка",
			"openSideChatAction": "Открыть боковой разговор",
			"installPromptDisabled": "Официальный плагин боковых разговоров установлен, но отключён; его нужно включить",
			"installPromptOutdated": "Версия официального плагина боковых разговоров ниже минимально поддерживаемой; его нужно обновить",
			"installPromptPending": "Официальный плагин боковых разговоров включён, но ещё не активен",
			"installGuideEnableTitle": "Включить официальный плагин боковых разговоров",
			"installGuideUpdateTitle": "Обновить официальный плагин боковых разговоров",
			"installGuideActivateTitle": "Активировать официальный плагин боковых разговоров",
			"activityWaiting": "Требуется внимание",
			"activityRunning": "Выполняется",
			"activityFailed": "Ответ не удался, не прочитан",
			"activityUnread": "Непрочитанный ответ",
			"activityTabFailed": "Ошибка ответа; не прочитано",
			"activityTabUnread": "Новый ответ; не прочитано",
			"sidechatFallbackTitle": "Боковой разговор",
			"activityApproval": "Ожидает одобрения",
			"activityPlanReview": "План ждёт проверки",
			"activityAnswer": "Ожидает ответа",
			"featureAutoTitle": "Автоматические заголовки",
			"featureInstallGuide": "Мастер установки плагина",
			"featureShortcut": "Миграция горячих клавиш",
			"featureClosedHistory": "История закрытых боковых диалогов",
			"featureActivity": "Индикаторы активности сессий",
			"featureNotices": "Уведомления",
			"phasePending": "Ожидание зависимостей",
			"phaseDisabled": "Отключено",
			"phaseFallback": "Работа в резервном режиме",
			"compatPanelTitle": "Совместимость и обновления DSH",
			"compatPanelHint": "Проверяет совместимость этой сборки с запущенной версией DSH и ищет новейшую версию npm, support.json которой её поддерживает.",
			"compatDshVersion": "Запущенный DSH",
			"compatDeclaredSupport": "Заявленная поддержка",
			"compatBaseline": "Проверенная база: {baseline}",
			"compatCompatibility": "Совместимость",
			"compatSupported": "Эта сборка поддерживает данную версию DSH",
			"compatUnknown": "Версия DSH не указана",
			"compatUnsupportedNoIssues": "Вне заявленного диапазона; проверки при запуске не нашли известных несовместимостей. Сборка может продолжать работать, но не поддерживается.",
			"compatUnsupportedWithIssues": "Вне заявленного диапазона; некоторые функции недоступны (см. ниже).",
			"compatIssues": "Недоступные функции",
			"compatUpdateTitle": "Совместимое обновление",
			"compatUpdateCheck": "Проверить обновления",
			"compatUpdateChecking": "Проверка…",
			"compatUpdateAvailable": "Найдена новейшая совместимая версия: {version}",
			"compatUpdateNone": "Более новая совместимая версия не найдена",
			"compatUpdateInstall": "Обновить до {version}",
			"compatUpdateInstalling": "Обновление до {version}…",
			"compatUpdateInstalled": "Обновлено до {version}",
			"compatUpdateRestart": "Обновлено до {version}; перезапустите DSH, чтобы загрузить её",
			"compatUpdateFailed": "Ошибка обновления",
			"compatUpdateUnavailable": "Не удалось проверить наличие совместимого обновления"
		};
		var notices$1 = {
			"unavailable": "Некоторые улучшения боковых разговоров недоступны в этой версии DSH.",
			"dshVersionUnsupported": "Эта версия DSH выходит за пределы заявленного диапазона поддержки. Проверка при запуске не обнаружила известных несовместимостей, поэтому сборка может продолжать работать, но она не поддерживается. Обновитесь до версии, поддерживающей эту версию DSH, когда она станет доступна.",
			"dshUpdateAction": "Обновить до версии {version}",
			"dshUpdateBusy": "Обновление улучшений боковых разговоров до версии {version}…",
			"dshUpdateComplete": "Обновлено до версии {version}. Перезапустите DSH, если обновление не применилось автоматически.",
			"dshUpdateFailed": "Не удалось обновить улучшения боковых разговоров до версии {version}. Повторите попытку или обновитесь через Plugins.",
			"dismiss": "Закрыть",
			"dshVersionDetail": "Запущенная версия DSH: {current}\nЗаявленный диапазон поддержки: {supported} (проверенная база: {baseline})",
			"dshUpdateAvailable": "Доступно обновление: {version}",
			"featureAutoTitle": "Автоматические заголовки",
			"featureInstallGuide": "Мастер установки плагина",
			"featureShortcut": "Миграция горячих клавиш",
			"featureClosedHistory": "История закрытых боковых диалогов",
			"featureActivity": "Индикаторы активности сессий",
			"featureNotices": "Уведомления",
			"phasePending": "Ожидание зависимостей",
			"phaseDisabled": "Отключено",
			"phaseFallback": "Работа в резервном режиме",
			"dshVersionUnsupportedIncompatible": "Эта версия DSH выходит за пределы заявленного диапазона поддержки, а проверка при запуске обнаружила недоступные функции. См. подробности ниже и обновитесь до версии, поддерживающей эту версию DSH."
		};
		//#endregion
		//#region locale/pt.json
		var messages = {
			"installHint": "O plugin oficial de conversas laterais é necessário",
			"installAction": "Abrir guia de instalação",
			"installInstalling": "Instalando…",
			"installSuccess": "Plugin oficial de conversas laterais instalado",
			"installRestart": "Instalado/ativado; reinicie o DSH se não aparecer",
			"installFailed": "Não foi possível instalar o plugin oficial de conversas laterais",
			"installUnavailable": "Este perfil não pode instalá-lo automaticamente; use Plugins para instalar o plugin oficial de conversas laterais",
			"installAlreadyEnabled": "Instalado e ativado; reinicie o DSH se não aparecer",
			"installActivationTimeout": "Instalado/ativado, mas o plugin oficial não foi ativado; reinicie o DSH e tente novamente",
			"officialPanelTitle": "Plugin oficial de conversas laterais",
			"officialPanelHint": "Verifique se a versão instalada atende ao requisito mínimo e instale ou ative o plugin oficial quando necessário.",
			"officialExpectedVersion": "Versão alvo do catálogo",
			"officialInstalledVersion": "Versão instalada",
			"officialStatus": "Status",
			"officialStatusNotInstalled": "Não instalado",
			"officialStatusDisabled": "Instalado, desativado",
			"officialStatusPending": "Ativado, aguardando ativação",
			"officialStatusRunning": "Em execução",
			"officialActionInstall": "Instalar versão do catálogo",
			"officialActionUpdate": "Atualizar para a versão do catálogo",
			"officialActionEnable": "Ativar",
			"officialActionActivate": "Reativar",
			"officialActionRefresh": "Verificar novamente",
			"officialChecking": "Verificando…",
			"officialManagerUnavailable": "Plugin Manager indisponível",
			"officialManagerRequestFailed": "A solicitação ao Plugin Manager falhou",
			"officialMinimumVersion": "Versão mínima suportada",
			"officialStatusBelowMinimum": "A versão instalada está abaixo do mínimo",
			"officialStatusTargetBelowMinimum": "A versão de destino está abaixo do mínimo; instalação bloqueada",
			"installBelowMinimum": "A versão de destino do plugin oficial está abaixo da versão mínima; instalação bloqueada",
			"officialCheckedSuccess": "Verificação bem-sucedida",
			"officialCheckedFailed": "Falha na verificação",
			"officialCheckedUnknownError": "erro desconhecido",
			"installGuideOpen": "Guia de instalação",
			"installGuideTitle": "Instalar o plugin oficial de conversas laterais",
			"installGuideIntro": "Esta melhoria precisa do plugin oficial de conversas laterais. Siga estes passos para instalá-lo, ativá-lo ou atualizá-lo para uma versão suportada.",
			"installGuideStepInstall": "Instale, ative ou atualize o plugin oficial",
			"installGuideStepInstallDetail": "Use o botão ao lado desta etapa para instalar a versão alvo do catálogo, ativar uma cópia instalada ou atualizar uma versão abaixo do requisito mínimo.",
			"installGuideStepActivate": "Aguarde a ativação do plugin",
			"installGuideStepActivateDetail": "O plugin oficial é detectado automaticamente após a instalação. Se continuar inativo, reinicie o DSH e clique em “Verificar novamente”.",
			"installGuideManual": "Instalação automática indisponível? Abra Plugins, procure o plugin oficial de conversas laterais (@deepseek-ai/dsh-client-ui-sidechat) e instale-o e ative-o manualmente.",
			"installGuideOpenPlugins": "Abrir Plugins",
			"installGuideDone": "Concluído",
			"installGuideClose": "Fechar",
			"installGuideEntryTitle": "Guia de configuração do Side chat",
			"installGuideEntryDescription": "Abra o guia para instalar, ativar ou atualizar o plugin oficial de conversas laterais",
			"installGuideEntryAction": "Abrir guia",
			"installGuideReadyTitle": "O Side chat está pronto",
			"installGuideReadyDescription": "O plugin oficial de conversas laterais está em execução. Você pode fechar este guia e começar a usá-lo.",
			"installGuideManualToggle": "Não foi possível instalar automaticamente?",
			"renameSideChat": "Renomear",
			"renameSideChatField": "Nome da conversa lateral",
			"saveSideChatRename": "Salvar nome",
			"cancelSideChatRename": "Cancelar renomeação",
			"renameSideChatFailed": "Não foi possível renomear. Tente novamente.",
			"archiveSideChat": "Arquivar",
			"startPageAction": "Começar",
			"newTabAction": "Nova guia",
			"openSideChatAction": "Abrir conversa lateral",
			"installPromptDisabled": "O plugin oficial de conversas laterais está instalado, mas desativado; é preciso ativá-lo",
			"installPromptOutdated": "A versão do plugin oficial de conversas laterais está abaixo do mínimo suportado; é preciso atualizá-lo",
			"installPromptPending": "O plugin oficial de conversas laterais está ativado, mas ainda não está ativo",
			"installGuideEnableTitle": "Ativar o plugin oficial de conversas laterais",
			"installGuideUpdateTitle": "Atualizar o plugin oficial de conversas laterais",
			"installGuideActivateTitle": "Ativar o plugin oficial de conversas laterais",
			"activityWaiting": "Precisa de atenção",
			"activityRunning": "Em execução",
			"activityFailed": "Resposta falhou; não lida",
			"activityUnread": "Resposta não lida",
			"activityTabFailed": "Resposta falhou; não lida",
			"activityTabUnread": "Nova resposta; não lida",
			"sidechatFallbackTitle": "Conversa lateral",
			"activityApproval": "Aguardando aprovação",
			"activityPlanReview": "Plano aguardando revisão",
			"activityAnswer": "Aguardando resposta",
			"featureAutoTitle": "Títulos automáticos",
			"featureInstallGuide": "Guia de instalação de plugins",
			"featureShortcut": "Migração de atalhos",
			"featureClosedHistory": "Histórico de conversas laterais fechadas",
			"featureActivity": "Indicadores de atividade das sessões",
			"featureNotices": "Avisos",
			"phasePending": "Aguardando dependências",
			"phaseDisabled": "Desativado",
			"phaseFallback": "Executando em modo alternativo",
			"compatPanelTitle": "Compatibilidade e atualizações do DSH",
			"compatPanelHint": "Verifica a compatibilidade desta compilação com a versão do DSH em execução e procura a versão mais recente no npm cujo support.json a aceite.",
			"compatDshVersion": "DSH em execução",
			"compatDeclaredSupport": "Suporte declarado",
			"compatBaseline": "Base validada: {baseline}",
			"compatCompatibility": "Compatibilidade",
			"compatSupported": "Esta compilação é compatível com esta versão do DSH",
			"compatUnknown": "A versão do DSH não foi informada",
			"compatUnsupportedNoIssues": "Fora do intervalo declarado; as verificações de inicialização não encontraram incompatibilidades conhecidas. Esta compilação ainda pode funcionar, mas não é suportada.",
			"compatUnsupportedWithIssues": "Fora do intervalo declarado; alguns recursos estão indisponíveis (abaixo).",
			"compatIssues": "Recursos indisponíveis",
			"compatUpdateTitle": "Atualização compatível",
			"compatUpdateCheck": "Verificar atualizações",
			"compatUpdateChecking": "Verificando…",
			"compatUpdateAvailable": "Versão compatível mais recente encontrada: {version}",
			"compatUpdateNone": "Nenhuma versão compatível mais recente encontrada",
			"compatUpdateInstall": "Atualizar para {version}",
			"compatUpdateInstalling": "Atualizando para {version}…",
			"compatUpdateInstalled": "Atualizado para {version}",
			"compatUpdateRestart": "Atualizado para {version}; reinicie o DSH para carregá-la",
			"compatUpdateFailed": "Falha na atualização",
			"compatUpdateUnavailable": "Não foi possível verificar uma atualização compatível"
		};
		var notices = {
			"unavailable": "Algumas melhorias das conversas laterais não estão disponíveis nesta versão do DSH.",
			"dshVersionUnsupported": "Esta versão do DSH está fora da faixa de suporte declarada. Esta verificação de inicialização não encontrou incompatibilidades conhecidas, portanto esta compilação ainda pode funcionar, mas não é suportada. Atualize para uma versão compatível com esta versão do DSH quando disponível.",
			"dshUpdateAction": "Atualizar para {version}",
			"dshUpdateBusy": "Atualizando as melhorias de conversas laterais para {version}…",
			"dshUpdateComplete": "Atualizado para {version}. Reinicie o DSH se não recarregar.",
			"dshUpdateFailed": "Não foi possível atualizar as melhorias de conversas laterais para {version}. Tente novamente ou atualize em Plugins.",
			"dismiss": "Fechar",
			"dshVersionDetail": "DSH em execução: {current}\nFaixa de suporte declarada: {supported} (base validada: {baseline})",
			"dshUpdateAvailable": "Atualização disponível: {version}",
			"featureAutoTitle": "Títulos automáticos",
			"featureInstallGuide": "Guia de instalação de plugins",
			"featureShortcut": "Migração de atalhos",
			"featureClosedHistory": "Histórico de conversas laterais fechadas",
			"featureActivity": "Indicadores de atividade das sessões",
			"featureNotices": "Avisos",
			"phasePending": "Aguardando dependências",
			"phaseDisabled": "Desativado",
			"phaseFallback": "Executando em modo alternativo",
			"dshVersionUnsupportedIncompatible": "Esta versão do DSH está fora da faixa de suporte declarada e a verificação de inicialização encontrou recursos indisponíveis. Consulte os detalhes abaixo e atualize para uma versão compatível com esta versão do DSH."
		};
		//#endregion
		//#region src/client/locales.ts
		/** Localized copy for the official-plugin status and install UI. */
		/** Client locale namespace of this bundle. */
		const NS = "sideChatEnhancements";
		const zh = messages$7;
		const en = messages$6;
		/** Dictionaries registered for every built-in locale. */
		const dictionaries = {
			zh,
			en,
			ja: messages$5,
			es: messages$4,
			fr: messages$3,
			de: messages$2,
			ru: messages$1,
			pt: messages
		};
		/** Notice dictionaries registered for every built-in locale. */
		const noticeDictionaries = {
			zh: notices$7,
			en: notices$6,
			ja: notices$5,
			es: notices$4,
			fr: notices$3,
			de: notices$2,
			ru: notices$1,
			pt: notices
		};
		//#endregion
		//#region src/types.ts
		/** Stable identity of this bundle: Client module id and Plugins-page bundle config key. */
		const PLUGIN_ID = "@monozx/dsh-sidechat-enhancements";
		//#endregion
		//#region ../../libs/dsh-notices/lib/warning-dismissal.js
		/** Browser-local dismissal state for DSH compatibility warnings. */
		const DISMISSAL_SCHEMA = 1;
		/** Prefix of sticky notice ids for unsupported DSH releases. */
		const DSH_VERSION_NOTICE_PREFIX = "dsh-version:";
		function defaultStorage() {
			try {
				return typeof localStorage === "undefined" ? void 0 : localStorage;
			} catch {
				return;
			}
		}
		function isDismissal(value) {
			if (value === null || typeof value !== "object") return false;
			const candidate = value;
			return candidate.schema === DISMISSAL_SCHEMA && typeof candidate.dshVersion === "string" && candidate.dshVersion.length > 0 && typeof candidate.pluginVersion === "string" && candidate.pluginVersion.length > 0 && typeof candidate.dismissedAt === "number" && Number.isFinite(candidate.dismissedAt);
		}
		/** Build the sticky notice id for an unsupported DSH release. */
		function dshVersionNoticeId(dshVersion) {
			return `${DSH_VERSION_NOTICE_PREFIX}${dshVersion}`;
		}
		/** Extract the warned DSH release from a version-warning notice id. */
		function dshVersionFromNoticeId(id) {
			if (!id.startsWith("dsh-version:")) return void 0;
			const version = id.slice(12);
			return version.length > 0 ? version : void 0;
		}
		/**
		* Create per-plugin warning dismissal storage. Each plugin owns a distinct
		* storage key so multiple bundles can keep independent acknowledgements.
		* @param options - plugin-scoped storage key and optional fixed storage.
		* @returns read/isDismissed/dismiss/clear operations.
		*/
		function createWarningDismissalStore(options) {
			const resolveStorage = (storage) => storage ?? options.storage ?? defaultStorage();
			return {
				read(storage) {
					try {
						const raw = resolveStorage(storage)?.getItem(options.storageKey);
						if (raw === null || raw === void 0) return void 0;
						const parsed = JSON.parse(raw);
						return isDismissal(parsed) ? parsed : void 0;
					} catch {
						return;
					}
				},
				isDismissed(identity, storage) {
					const record = this.read(storage);
					return record !== void 0 && record.dshVersion === identity.dshVersion && record.pluginVersion === identity.pluginVersion;
				},
				dismiss(identity, dismissedAt = Date.now(), storage) {
					const record = {
						schema: DISMISSAL_SCHEMA,
						dshVersion: identity.dshVersion,
						pluginVersion: identity.pluginVersion,
						dismissedAt
					};
					try {
						resolveStorage(storage)?.setItem(options.storageKey, JSON.stringify(record));
					} catch {}
				},
				clear(storage) {
					try {
						resolveStorage(storage)?.removeItem(options.storageKey);
					} catch {}
				}
			};
		}
		//#endregion
		//#region ../../libs/dsh-release/lib/semver.js
		/** Minimal semantic-version support for release selection and DSH support ranges. */
		const VERSION_PATTERN = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
		function parseVersion$1(version) {
			const match = VERSION_PATTERN.exec(version.trim());
			if (match === null) return void 0;
			const prerelease = match[4] === void 0 ? [] : match[4].split(".").map((part) => /^\d+$/.test(part) ? Number(part) : part);
			if (prerelease.some((part) => part === "")) return void 0;
			return {
				major: Number(match[1]),
				minor: Number(match[2]),
				patch: Number(match[3]),
				prerelease
			};
		}
		function comparePrerelease$1(left, right) {
			if (left.length === 0 && right.length === 0) return 0;
			if (left.length === 0) return 1;
			if (right.length === 0) return -1;
			const length = Math.max(left.length, right.length);
			for (let index = 0; index < length; index += 1) {
				const a = left[index];
				const b = right[index];
				if (a === void 0) return -1;
				if (b === void 0) return 1;
				if (a === b) continue;
				if (typeof a === "number" && typeof b === "number") return a > b ? 1 : -1;
				if (typeof a === "number") return -1;
				if (typeof b === "number") return 1;
				return a > b ? 1 : -1;
			}
			return 0;
		}
		/**
		* Compare two semantic versions, including prerelease precedence.
		* @param left - a version such as `0.3.0-rc.2`.
		* @param right - a version such as `0.3.0`.
		* @returns negative when left is older, zero when equal, positive when newer.
		*/
		function compareVersions(left, right) {
			const a = parseVersion$1(left);
			const b = parseVersion$1(right);
			if (a === void 0 || b === void 0) throw new TypeError(`invalid semantic version: ${a === void 0 ? left : right}`);
			if (a.major !== b.major) return a.major > b.major ? 1 : -1;
			if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
			if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
			return comparePrerelease$1(a.prerelease, b.prerelease);
		}
		/** Whether a string is a semantic version understood by this package. */
		function isValidVersion(version) {
			return parseVersion$1(version) !== void 0;
		}
		/**
		* Test one DSH version against an exact or caret range such as `^0.3.0-rc.2`.
		* The caret upper bound follows npm's 0.x rules: `^0.3.x` stops before 0.4.0
		* and `^0.x.y` stops before 0.(x+1).0. Prereleases are compared by semver
		* precedence, so a caret range may include prereleases of its line.
		* @param version - running DSH version.
		* @param range - exact version or caret range from a release's support.json.
		* @returns true when the version falls within the range.
		*/
		function isDshVersionSupported(version, range) {
			const candidate = version.trim();
			const wanted = range.trim();
			if (!isValidVersion(candidate) || wanted.length === 0) return false;
			if (!wanted.startsWith("^")) return candidate.replace(/^v/, "") === wanted.replace(/^v/, "");
			const base = wanted.slice(1).trim();
			const parsed = parseVersion$1(base);
			if (parsed === void 0 || compareVersions(candidate, base) < 0) return false;
			return compareVersions(candidate, parsed.major > 0 ? `${parsed.major + 1}.0.0-0` : parsed.minor > 0 ? `0.${parsed.minor + 1}.0-0` : `0.0.${parsed.patch + 1}-0`) < 0;
		}
		/** Default immutable-ish file origins used to read a release's support.json. */
		const DEFAULT_SUPPORT_BASE_URLS = ["https://cdn.jsdelivr.net/npm/", "https://unpkg.com/"];
		const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
		const DEFAULT_TIMEOUT_MS = 1e4;
		function isRecord(value) {
			return value !== null && typeof value === "object" && !Array.isArray(value);
		}
		function errorMessage(error) {
			if (error instanceof Error && error.message.trim().length > 0) return error.message;
			const text = String(error).trim();
			return text.length > 0 ? text : "unknown error";
		}
		function normalizeBaseUrl(value) {
			try {
				const url = new URL(value);
				if (url.protocol !== "https:" && url.protocol !== "http:") return void 0;
				url.search = "";
				url.hash = "";
				return `${url.href.replace(/\/+$/u, "")}/`;
			} catch {
				return;
			}
		}
		function supportPath(value) {
			const segments = value.split("/");
			if (segments.length === 0 || segments.some((segment) => segment.length === 0 || segment === "." || segment === "..")) return;
			return segments.map((segment) => encodeURIComponent(segment)).join("/");
		}
		function encodedPackageName(packageName) {
			return packageName.startsWith("@") ? `@${encodeURIComponent(packageName.slice(1)).replaceAll("%2F", "%2f")}` : encodeURIComponent(packageName);
		}
		function isBundleVersion(metadata) {
			if (!isRecord(metadata.dsh) || !isRecord(metadata.dsh.bundle)) return false;
			return typeof metadata.dsh.bundle.patch === "string" && metadata.dsh.bundle.patch.trim().length > 0;
		}
		function readPackument(value) {
			if (!isRecord(value) || !isRecord(value.versions)) return void 0;
			const versions = /* @__PURE__ */ new Map();
			for (const [version, metadata] of Object.entries(value.versions)) {
				if (!isValidVersion(version) || !isRecord(metadata)) continue;
				if (metadata.deprecated !== void 0) continue;
				if (typeof metadata.version === "string" && metadata.version !== version) continue;
				if (!isBundleVersion(metadata)) continue;
				versions.set(version, metadata);
			}
			const distTags = value["dist-tags"];
			const latestVersion = isRecord(distTags) && typeof distTags.latest === "string" ? distTags.latest : void 0;
			return {
				...latestVersion === void 0 ? {} : { latestVersion },
				versions
			};
		}
		function readSupportPolicy(value) {
			if (!isRecord(value) || !isRecord(value.dsh)) return void 0;
			const supportedRange = value.dsh.supportedRange;
			if (typeof supportedRange !== "string" || supportedRange.trim().length === 0) return void 0;
			const baseline = typeof value.dsh.baseline === "string" && value.dsh.baseline.trim().length > 0 ? value.dsh.baseline.trim() : void 0;
			let requiredPlugins;
			if (value.requiredPlugins !== void 0) {
				if (!isRecord(value.requiredPlugins)) return void 0;
				const entries = [];
				for (const [name, requirement] of Object.entries(value.requiredPlugins)) {
					if (!isRecord(requirement) || typeof requirement.minimumVersion !== "string") return void 0;
					entries.push([name, { minimumVersion: requirement.minimumVersion }]);
				}
				requiredPlugins = Object.fromEntries(entries);
			}
			return {
				supportedRange: supportedRange.trim(),
				...baseline === void 0 ? {} : { baseline },
				...requiredPlugins === void 0 ? {} : { requiredPlugins }
			};
		}
		/**
		* Find the newest npm release of a DSH plugin whose own support.json accepts
		* the running DSH version. npm `dist-tags` are not used for compatibility:
		* every candidate is checked against its release's published range.
		* @param options - package, running DSH version, optional installed version and transport.
		* @returns a compatible release, none when no candidate accepts the version, or an error.
		*/
		async function findCompatibleRelease(options) {
			const packageName = options.packageName.trim();
			if (!PACKAGE_NAME.test(packageName)) return {
				status: "error",
				reason: `invalid npm package name: ${options.packageName}`
			};
			const dshVersion = options.dshVersion.trim();
			if (!isValidVersion(dshVersion)) return {
				status: "error",
				reason: `invalid DSH version: ${options.dshVersion}`
			};
			const installedVersion = options.installedVersion?.trim();
			if (installedVersion !== void 0 && !isValidVersion(installedVersion)) return {
				status: "error",
				reason: `invalid installed plugin version: ${options.installedVersion}`
			};
			const registry = normalizeBaseUrl(options.registry ?? "https://registry.npmjs.org/");
			if (registry === void 0) return {
				status: "error",
				reason: `invalid npm registry: ${String(options.registry)}`
			};
			const supportFile = supportPath(options.supportFile ?? "support.json");
			if (supportFile === void 0) return {
				status: "error",
				reason: `invalid support file path: ${String(options.supportFile)}`
			};
			const bases = [];
			for (const rawBase of options.supportBaseUrls ?? DEFAULT_SUPPORT_BASE_URLS) {
				const base = normalizeBaseUrl(rawBase);
				if (base === void 0) return {
					status: "error",
					reason: `invalid support metadata origin: ${rawBase}`
				};
				bases.push(base);
			}
			if (bases.length === 0) return {
				status: "error",
				reason: "no support metadata origin configured"
			};
			const fetchImpl = options.fetch ?? globalThis.fetch;
			if (typeof fetchImpl !== "function") return {
				status: "error",
				reason: "fetch is unavailable"
			};
			const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
			if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return {
				status: "error",
				reason: `invalid timeout: ${String(options.timeoutMs)}`
			};
			const callerSignal = options.signal;
			const controller = new AbortController();
			let timedOut = false;
			const onAbort = () => {
				controller.abort();
			};
			if (callerSignal !== void 0) if (callerSignal.aborted) controller.abort();
			else callerSignal.addEventListener("abort", onAbort, { once: true });
			const timer = setTimeout(() => {
				timedOut = true;
				controller.abort();
			}, timeoutMs);
			const cleanup = () => {
				clearTimeout(timer);
				callerSignal?.removeEventListener("abort", onAbort);
			};
			const abortedReason = () => {
				if (callerSignal?.aborted === true) return "request cancelled";
				if (timedOut) return `request timed out after ${timeoutMs} ms`;
			};
			const requestJson = async (url) => {
				const cancelled = abortedReason();
				if (cancelled !== void 0) return {
					ok: false,
					reason: cancelled
				};
				try {
					const response = await fetchImpl(url, {
						headers: { accept: "application/json" },
						signal: controller.signal
					});
					if (!response.ok) return {
						ok: false,
						reason: `HTTP ${response.status}`,
						status: response.status
					};
					try {
						return {
							ok: true,
							value: await response.json()
						};
					} catch (error) {
						return {
							ok: false,
							reason: `invalid JSON response: ${errorMessage(error)}`
						};
					}
				} catch (error) {
					return {
						ok: false,
						reason: abortedReason() ?? errorMessage(error)
					};
				}
			};
			try {
				const fetched = await requestJson(`${registry}${encodedPackageName(packageName)}`);
				if (!fetched.ok) return {
					status: "error",
					reason: `could not read ${packageName} from ${registry}: ${abortedReason() ?? fetched.reason}`
				};
				const packument = readPackument(fetched.value);
				if (packument === void 0) return {
					status: "error",
					reason: `invalid npm metadata for ${packageName}`
				};
				const candidates = [...packument.versions.keys()].filter((version) => installedVersion === void 0 || compareVersions(version, installedVersion) > 0).sort((left, right) => compareVersions(right, left));
				const latestVersion = packument.latestVersion === void 0 ? {} : { latestVersion: packument.latestVersion };
				let lastSupportProblem;
				for (const version of candidates) {
					const cancelled = abortedReason();
					if (cancelled !== void 0) return {
						status: "error",
						reason: cancelled
					};
					let support;
					let problem;
					for (const base of bases) {
						const url = `${base}${packageName}@${encodeURIComponent(version)}/${supportFile}`;
						const candidate = await requestJson(url);
						if (candidate.ok) {
							support = readSupportPolicy(candidate.value);
							if (support !== void 0) break;
							problem = `invalid support metadata at ${url}`;
						} else if (candidate.status !== 404) problem = candidate.reason;
						if (abortedReason() !== void 0) break;
					}
					if (support === void 0) {
						const cancelled = abortedReason();
						if (cancelled !== void 0) return {
							status: "error",
							reason: cancelled
						};
						if (problem !== void 0) lastSupportProblem = `${packageName}@${version}: ${problem}`;
						continue;
					}
					if (isDshVersionSupported(dshVersion, support.supportedRange)) return {
						status: "found",
						release: {
							name: packageName,
							version,
							registry,
							support
						},
						...latestVersion
					};
				}
				if (lastSupportProblem !== void 0) return {
					status: "error",
					reason: lastSupportProblem
				};
				return {
					status: "none",
					...latestVersion
				};
			} finally {
				cleanup();
			}
		}
		//#endregion
		//#region ../../libs/dsh-release/lib/dsh-version.js
		/** Read the running DSH release advertised to a Client plugin. */
		/**
		* Read the Host release version advertised to the Client module system.
		* Older or custom Hosts may omit the release field; absence is not a mismatch.
		* @param ctx - context exposing the modules service through `get`.
		* @returns the release version, or undefined when the Host does not advertise one.
		*/
		function readDshVersion(ctx) {
			try {
				const version = ctx.get.bind(ctx)("modules")?.manifest?.release?.version;
				return typeof version === "string" && version.trim().length > 0 ? version.trim() : void 0;
			} catch {
				return;
			}
		}
		//#endregion
		//#region ../../libs/dsh-release/lib/self-update.js
		/** Generic self-update discovery and installation for DSH plugin bundles. */
		function managerOf(ctx) {
			try {
				return ctx.get.bind(ctx)("remote.pluginManager");
			} catch {
				return;
			}
		}
		function problemText(problem) {
			const text = problem?.diagnostic?.trim() || problem?.message?.trim() || problem?.code?.trim();
			return text === void 0 || text.length === 0 ? void 0 : text;
		}
		function errorText(error) {
			return error instanceof Error && error.message.trim().length > 0 ? error.message : String(error);
		}
		/**
		* Detect a newer compatible release directly from npm metadata and each
		* release's support.json. DSH's Plugin Manager is consulted only afterwards,
		* to confirm that this installation can be updated from the registry.
		* @param ctx - context carrying `remote.pluginManager`.
		* @param dshVersion - running DSH release version.
		* @param identity - package name and installed version.
		* @param options - optional transport overrides for tests or a custom lookup.
		* @returns classified lookup result; failures never throw.
		*/
		async function checkSelfUpdate(ctx, dshVersion, identity, options = {}) {
			const detection = await findCompatibleRelease({
				packageName: identity.packageName,
				dshVersion,
				installedVersion: identity.installedVersion,
				...options.fetch === void 0 ? {} : { fetch: options.fetch },
				...options.registry === void 0 ? {} : { registry: options.registry },
				...options.signal === void 0 ? {} : { signal: options.signal },
				...options.timeoutMs === void 0 ? {} : { timeoutMs: options.timeoutMs }
			});
			if (detection.status === "error") return {
				status: "error",
				reason: detection.reason
			};
			if (detection.status === "none") return {
				status: "none",
				...detection.latestVersion === void 0 ? {} : { latestVersion: detection.latestVersion }
			};
			const candidate = {
				version: detection.release.version,
				registry: detection.release.registry
			};
			const manager = managerOf(ctx);
			if (manager === void 0 || typeof manager.listBundles !== "function") return {
				status: "unavailable",
				reason: "Plugin Manager is unavailable"
			};
			try {
				const answer = await manager.listBundles();
				if (!answer.ok) return {
					status: "unavailable",
					reason: problemText(answer.error) ?? "Plugin Manager request failed"
				};
				if (answer.value.find((item) => item.name === identity.packageName)?.update !== "registry") return {
					status: "unavailable",
					reason: "this installation is not updatable from the npm registry"
				};
				return {
					status: "available",
					installed: identity.installedVersion,
					candidate
				};
			} catch (error) {
				return {
					status: "unavailable",
					reason: errorText(error)
				};
			}
		}
		/**
		* Install the chosen release through the Plugin Manager from the registry that
		* supplied the compatible release. DSH replaces the installed bundle and rolls
		* back its own removal if the target installation fails.
		* @param ctx - context carrying `remote.pluginManager`.
		* @param identity - package name and installed version.
		* @param candidate - version and registry returned by {@link checkSelfUpdate}.
		* @returns whether the update was applied and whether it needs a restart.
		*/
		async function installSelfUpdate(ctx, identity, candidate) {
			const failed = (error) => ({
				ok: false,
				restartRequired: false,
				error
			});
			const manager = managerOf(ctx);
			if (manager === void 0) return failed("Plugin Manager is unavailable");
			try {
				const answer = await manager.updateBundle(identity.packageName, candidate.version, { registry: candidate.registry });
				if (!answer.ok) return failed(problemText(answer.error) ?? "Plugin Manager request failed");
				const { step, result } = answer.value;
				if (step !== "install") return failed(problemText(result.error) ?? `Update stopped at ${step}`);
				if (result.application === "failed" || result.application === "cancelled" || result.application === "overridden") return failed(problemText(result.error) ?? `Update ${result.application}`);
				return {
					ok: true,
					restartRequired: result.application === "restart-required"
				};
			} catch (error) {
				return failed(errorText(error));
			}
		}
		//#endregion
		//#region ../../libs/dsh-release/lib/update-receipt.js
		/**
		* One-time receipt for an in-flight self-update. DSH replaces a plugin via
		* HMR before updateBundle settles; the new version reads this receipt on
		* startup to confirm the update it completed, and a restored old version
		* reads it to report a rolled-back update.
		*/
		/** Default lifetime of a pending update receipt. */
		const DEFAULT_UPDATE_RECEIPT_TTL_MS = 300 * 1e3;
		function sessionStore() {
			try {
				return typeof sessionStorage === "undefined" ? void 0 : sessionStorage;
			} catch {
				return;
			}
		}
		function isReceipt(value) {
			if (value === null || typeof value !== "object") return false;
			const candidate = value;
			return typeof candidate.from === "string" && candidate.from.length > 0 && typeof candidate.to === "string" && candidate.to.length > 0 && typeof candidate.startedAt === "number" && Number.isFinite(candidate.startedAt);
		}
		/**
		* Create receipt persistence for one plugin identity. The caller owns the
		* storage and memory keys so multiple plugins can coexist in one page.
		* @param options - plugin-scoped storage keys and TTL.
		* @returns write/consume/clear operations for that plugin.
		*/
		function createUpdateReceiptStore(options) {
			const ttlMs = options.ttlMs ?? 3e5;
			const carrier = globalThis;
			const fresh = (receipt, now) => {
				const age = now - receipt.startedAt;
				return age >= 0 && age <= ttlMs;
			};
			return {
				write(from, to, now = Date.now()) {
					const receipt = {
						from,
						to,
						startedAt: now
					};
					carrier[options.memoryKey] = receipt;
					try {
						sessionStore()?.setItem(options.storageKey, JSON.stringify(receipt));
					} catch {}
					return receipt;
				},
				consume(now = Date.now()) {
					const memory = carrier[options.memoryKey];
					delete carrier[options.memoryKey];
					let stored;
					try {
						const storage = sessionStore();
						const raw = storage?.getItem(options.storageKey);
						if (raw !== null && raw !== void 0) {
							storage?.removeItem(options.storageKey);
							try {
								stored = JSON.parse(raw);
							} catch {}
						}
					} catch {}
					for (const candidate of [memory, stored]) if (isReceipt(candidate) && fresh(candidate, now)) return candidate;
				},
				clear() {
					delete carrier[options.memoryKey];
					try {
						sessionStore()?.removeItem(options.storageKey);
					} catch {}
				}
			};
		}
		/**
		* Keep one plugin's notice center in sync with its compat status and DSH
		* release check. Returns a disposer that removes timers, listeners and notices.
		* @param options - plugin identity, support policy and storage bindings.
		* @returns disposer for subscriptions, timers and emitted notices.
		*/
		function startPluginUpdateNotices(options) {
			const { ctx, center, t, packageName, installedVersion, support, compatStatus, dismissal, receipts } = options;
			const versionPriority = options.versionPriority ?? 60;
			const compatPriority = options.compatPriority ?? 50;
			const settleDelayMs = options.settleDelayMs ?? 1500;
			let disposed = false;
			let compatTimer;
			let compatId;
			let compatSignature = "";
			let compatDetail = "";
			let versionTimer;
			let versionId;
			let updating = false;
			let updatePhase = "idle";
			let availableUpdate;
			let versionEmitted = false;
			const currentVersion = readDshVersion(ctx);
			const versionDismissed = currentVersion !== void 0 && dismissal.isDismissed({
				dshVersion: currentVersion,
				pluginVersion: installedVersion
			});
			const versionOutOfRange = currentVersion !== void 0 && !isDshVersionSupported(currentVersion, support.supportedRange);
			const withVersion = (key, version) => t(key).replaceAll("{version}", version);
			const versionDetail = currentVersion === void 0 ? "" : t("dshVersionDetail").replaceAll("{current}", currentVersion).replaceAll("{supported}", support.supportedRange).replaceAll("{baseline}", support.baseline);
			function publishVersionWarning() {
				if (disposed || currentVersion === void 0 || !versionOutOfRange || updatePhase !== "idle") return;
				if (versionDismissed && availableUpdate === void 0) return;
				const id = dshVersionNoticeId(currentVersion);
				const title = [
					versionDetail,
					compatDetail,
					availableUpdate === void 0 ? "" : withVersion("dshUpdateAvailable", availableUpdate.version)
				].filter((line) => line !== "").join("\n");
				center.upsert({
					id,
					message: t(compatDetail === "" ? "dshVersionUnsupported" : "dshVersionUnsupportedIncompatible"),
					tone: "warning",
					priority: versionPriority,
					title,
					...availableUpdate === void 0 ? {} : { action: {
						label: withVersion("dshUpdateAction", availableUpdate.version),
						onClick: () => {
							runSelfUpdate(id, availableUpdate);
						}
					} }
				});
				versionId = id;
			}
			function checkForCompatibleUpdate() {
				if (disposed || currentVersion === void 0 || !versionOutOfRange || updatePhase !== "idle") return;
				checkSelfUpdate(ctx, currentVersion, {
					packageName,
					installedVersion
				}).then((check) => {
					if (disposed || updating || updatePhase !== "idle" || check.status !== "available") return;
					const firstCandidate = availableUpdate === void 0;
					availableUpdate = check.candidate;
					versionEmitted = true;
					if (firstCandidate) center.remove(dshVersionNoticeId(currentVersion));
					publishVersionWarning();
				}).catch(() => {});
			}
			const clearCompat = () => {
				if (compatTimer !== void 0) {
					clearTimeout(compatTimer);
					compatTimer = void 0;
				}
				if (compatId !== void 0) {
					center.remove(compatId);
					compatId = void 0;
				}
				compatSignature = "";
				compatDetail = "";
			};
			const syncCompat = () => {
				if (disposed) return;
				const issues = collectCompatIssues(compatStatus.getSnapshot(), { excludeFeatures: options.compatExcludeFeatures ?? [] });
				const signature = issues.map((issue) => `${issue.feature}:${issue.phase}:${issue.detail}`).join("|");
				if (signature === "") {
					const hadDetail = compatDetail !== "";
					clearCompat();
					if (hadDetail && versionEmitted && updatePhase === "idle") publishVersionWarning();
					return;
				}
				if (signature === compatSignature) return;
				if (compatTimer !== void 0) {
					clearTimeout(compatTimer);
					compatTimer = void 0;
				}
				if (compatId !== void 0) {
					center.remove(compatId);
					compatId = void 0;
				}
				compatSignature = signature;
				compatDetail = formatCompatIssues(issues, t);
				if (versionOutOfRange) {
					if (versionEmitted && updatePhase === "idle") publishVersionWarning();
					return;
				}
				compatTimer = setTimeout(() => {
					compatTimer = void 0;
					if (disposed || compatSignature !== signature) return;
					center.upsert({
						id: `compat:${signature}`,
						message: t("unavailable"),
						tone: "warning",
						priority: compatPriority,
						title: compatDetail
					});
					compatId = `compat:${signature}`;
				}, settleDelayMs);
			};
			const unsubscribe = compatStatus.subscribe(syncCompat);
			syncCompat();
			let pageUnloading = false;
			const onPageHide = () => {
				pageUnloading = true;
			};
			const onPageShow = () => {
				pageUnloading = false;
			};
			if (typeof window !== "undefined") {
				window.addEventListener("pagehide", onPageHide);
				window.addEventListener("pageshow", onPageShow);
			}
			const receipt = receipts.consume();
			if (receipt !== void 0) if (installedVersion === receipt.to) center.upsert({
				id: `self-update:${receipt.to}`,
				message: withVersion("dshUpdateComplete", receipt.to),
				tone: "success",
				priority: versionPriority,
				title: `Updated ${packageName} from ${receipt.from} to ${receipt.to}`
			});
			else center.upsert({
				id: `self-update-failed:${receipt.to}`,
				message: withVersion("dshUpdateFailed", receipt.to),
				tone: "error",
				priority: versionPriority,
				title: `Update to ${packageName}@${receipt.to} did not complete; running ${installedVersion}`
			});
			async function runSelfUpdate(id, candidate) {
				if (disposed || updating) return;
				updating = true;
				updatePhase = "busy";
				receipts.write(installedVersion, candidate.version);
				center.upsert({
					id,
					message: withVersion("dshUpdateBusy", candidate.version),
					tone: "warning",
					priority: versionPriority,
					title: `Installing ${packageName}@${candidate.version}`,
					dismissible: false
				});
				const outcome = await installSelfUpdate(ctx, {
					packageName,
					installedVersion
				}, candidate);
				updating = false;
				if (disposed) return;
				if (outcome.ok) {
					updatePhase = "done";
					center.upsert({
						id,
						message: withVersion("dshUpdateComplete", candidate.version),
						tone: "success",
						priority: versionPriority,
						title: `Updated ${packageName} to ${candidate.version}` + (outcome.restartRequired ? "; restart DSH to load it" : "; reloading")
					});
					return;
				}
				updatePhase = "done";
				receipts.clear();
				center.upsert({
					id,
					message: withVersion("dshUpdateFailed", candidate.version),
					tone: "error",
					priority: versionPriority,
					title: outcome.error ?? "update failed",
					action: {
						label: withVersion("dshUpdateAction", candidate.version),
						onClick: () => {
							runSelfUpdate(id, candidate);
						}
					}
				});
			}
			if (currentVersion !== void 0 && versionOutOfRange) versionTimer = setTimeout(() => {
				versionTimer = void 0;
				if (disposed) return;
				if (!versionDismissed) {
					versionEmitted = true;
					publishVersionWarning();
				}
				checkForCompatibleUpdate();
			}, settleDelayMs);
			return () => {
				disposed = true;
				if (typeof window !== "undefined") {
					window.removeEventListener("pagehide", onPageHide);
					window.removeEventListener("pageshow", onPageShow);
				}
				if (!pageUnloading) dismissal.clear();
				if (compatTimer !== void 0) clearTimeout(compatTimer);
				if (versionTimer !== void 0) clearTimeout(versionTimer);
				if (compatId !== void 0) center.remove(compatId);
				if (versionId !== void 0) center.remove(versionId);
				unsubscribe();
			};
		}
		function sameNotice(left, right) {
			return left !== void 0 && left.policy === right.policy && left.message === right.message && left.tone === right.tone && left.priority === right.priority && left.dismissible === right.dismissible && left.title === right.title && left.action?.label === right.action?.label && left.action?.onClick === right.action?.onClick;
		}
		function sameSnapshot(left, right) {
			if (left.length !== right.length) return false;
			return left.every((notice, index) => notice.id === right[index]?.id && sameNotice(notice, right[index]));
		}
		function toPublic(stored) {
			return {
				id: stored.id,
				policy: stored.policy,
				message: stored.message,
				tone: stored.tone,
				priority: stored.priority,
				dismissible: stored.dismissible,
				...stored.title === void 0 ? {} : { title: stored.title },
				...stored.action === void 0 ? {} : { action: stored.action }
			};
		}
		/**
		* Create one independent notice center.
		* @returns an empty observable notice manager.
		*/
		function createNoticeCenter() {
			const notices = /* @__PURE__ */ new Map();
			const timers = /* @__PURE__ */ new Map();
			const dismissed = /* @__PURE__ */ new Set();
			const listeners = /* @__PURE__ */ new Set();
			let snapshot = [];
			let nextOrder = 0;
			let nextToastId = 0;
			const notifyListeners = () => {
				for (const listener of [...listeners]) try {
					listener();
				} catch {}
			};
			const refresh = () => {
				const next = [...notices.values()].filter((notice) => !dismissed.has(notice.id)).sort((left, right) => right.priority - left.priority || left.order - right.order).map(toPublic);
				if (sameSnapshot(snapshot, next)) return;
				snapshot = next;
				notifyListeners();
			};
			const clearTimer = (id) => {
				const timer = timers.get(id);
				if (timer === void 0) return;
				clearTimeout(timer);
				timers.delete(id);
			};
			const notify = (input) => {
				const id = input.id ?? `notice:${++nextToastId}`;
				const previous = notices.get(id);
				clearTimer(id);
				const stored = {
					id,
					policy: "toast",
					order: previous?.order ?? nextOrder++,
					message: input.message,
					tone: input.tone ?? "neutral",
					priority: input.priority ?? 0,
					dismissible: input.dismissible ?? false,
					...input.title === void 0 ? {} : { title: input.title },
					...input.action === void 0 ? {} : { action: input.action }
				};
				notices.set(id, stored);
				dismissed.delete(id);
				const ttlMs = input.ttlMs ?? (input.action === void 0 ? 4200 : 9e3);
				if (ttlMs > 0) {
					const timer = setTimeout(() => {
						timers.delete(id);
						if (notices.get(id)?.policy !== "toast") return;
						notices.delete(id);
						refresh();
					}, ttlMs);
					timers.set(id, timer);
				}
				refresh();
				return id;
			};
			const upsert = (input) => {
				const previous = notices.get(input.id);
				if (previous?.policy === "toast") clearTimer(input.id);
				const stored = {
					id: input.id,
					policy: "sticky",
					order: previous?.order ?? nextOrder++,
					message: input.message,
					tone: input.tone ?? "neutral",
					priority: input.priority ?? 0,
					dismissible: input.dismissible ?? true,
					...input.title === void 0 ? {} : { title: input.title },
					...input.action === void 0 ? {} : { action: input.action }
				};
				notices.set(input.id, stored);
				refresh();
			};
			const remove = (id) => {
				clearTimer(id);
				const removedNotice = notices.delete(id);
				const removedDismissal = dismissed.delete(id);
				if (removedNotice || removedDismissal) refresh();
			};
			const dismiss = (id) => {
				const current = notices.get(id);
				if (current === void 0) return;
				clearTimer(id);
				if (current.policy === "toast") {
					notices.delete(id);
					refresh();
					return;
				}
				if (dismissed.has(id)) return;
				dismissed.add(id);
				refresh();
			};
			const clear = () => {
				for (const timer of timers.values()) clearTimeout(timer);
				timers.clear();
				notices.clear();
				dismissed.clear();
				refresh();
			};
			return {
				getSnapshot: () => snapshot,
				subscribe(listener) {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				notify,
				upsert,
				remove,
				dismiss,
				clear
			};
		}
		//#endregion
		//#region src/client/notices/center.ts
		/** The bundle-owned notice center and the install-guide feedback adapter. */
		/** One notice center per plugin bundle; separate artifacts get separate instances. */
		const noticeCenter = createNoticeCenter();
		/** Stable id of the install/status feedback toast. */
		const INSTALL_FEEDBACK_ID = "sidechat.install-feedback";
		/** Priority order: immediate feedback, then release and compatibility warnings. */
		const NOTICE_PRIORITY = {
			installFeedback: 100,
			version: 60,
			compat: 50
		};
		/**
		* Replace the install/status feedback toast. The center applies the existing
		* action-aware lifetimes (4200 ms normally, 9000 ms with an action).
		* @param message - localized notice text.
		* @param action - optional inline action.
		* @param tone - visual tone.
		*/
		function showInstallFeedback(message, action, tone = "neutral") {
			noticeCenter.notify({
				id: INSTALL_FEEDBACK_ID,
				message,
				tone,
				priority: NOTICE_PRIORITY.installFeedback,
				...action === void 0 ? {} : { action }
			});
		}
		/** Dismiss only the install/status feedback toast. */
		function dismissInstallFeedback() {
			noticeCenter.dismiss(INSTALL_FEEDBACK_ID);
		}
		//#endregion
		//#region \0dsh-css-module:src/client/install-guide/panel.module.css.mjs
		var panel_module_css_default = {
			"configPage": "r2hSOW_configPage",
			"officialCard": "r2hSOW_officialCard",
			"officialCheckArea": "r2hSOW_officialCheckArea",
			"officialCheckError": "r2hSOW_officialCheckError",
			"officialCheckSuccess": "r2hSOW_officialCheckSuccess",
			"officialError": "r2hSOW_officialError",
			"officialHeader": "r2hSOW_officialHeader",
			"officialLabel": "r2hSOW_officialLabel",
			"officialPackage": "r2hSOW_officialPackage",
			"officialPanel": "r2hSOW_officialPanel",
			"officialRow": "r2hSOW_officialRow",
			"officialRowMain": "r2hSOW_officialRowMain",
			"officialState": "r2hSOW_officialState",
			"officialStateOn": "r2hSOW_officialStateOn",
			"officialTitleGroup": "r2hSOW_officialTitleGroup",
			"officialValue": "r2hSOW_officialValue"
		};
		//#endregion
		//#region src/client/install-guide/guide-state.ts
		/** Open state for the official-plugin installation guide overlay. */
		var OfficialSideChatGuideStore = class {
			shown = false;
			listeners = /* @__PURE__ */ new Set();
			/** Whether the guide overlay is open. */
			getSnapshot = () => this.shown;
			/**
			* Subscribe to open/close changes.
			* @param listener - change callback.
			* @returns unsubscribe.
			*/
			subscribe = (listener) => {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			};
			/** Open the guide. */
			open() {
				if (this.shown) return;
				this.shown = true;
				this.notify();
			}
			/** Close the guide. */
			close() {
				if (!this.shown) return;
				this.shown = false;
				this.notify();
			}
			/** Reset for tests. */
			reset() {
				this.shown = false;
				this.notify();
			}
			notify() {
				for (const listener of [...this.listeners]) listener();
			}
		};
		/** Process-wide install-guide store for this bundle. */
		const officialSideChatGuide = new OfficialSideChatGuideStore();
		//#endregion
		//#region support.json
		var dsh = {
			"baseline": "0.3.0-rc.2",
			"supportedRange": "^0.3.0-rc.2"
		};
		var requiredPlugins = { "@deepseek-ai/dsh-client-ui-sidechat": { "minimumVersion": "0.3.0-rc.2" } };
		//#endregion
		//#region src/client/install-guide/state.ts
		/** Availability and in-flight state of the official side-chat plugin. */
		/** Official package that provides the side-chat Remote and tab. */
		const OFFICIAL_PACKAGE = "@deepseek-ai/dsh-client-ui-sidechat";
		/** Lowest official version this bundle supports; update support.json. */
		const OFFICIAL_MIN_VERSION = requiredPlugins[OFFICIAL_PACKAGE].minimumVersion;
		/** Catalog-less fallback: never lower than the supported minimum. */
		const OFFICIAL_VERSION = OFFICIAL_MIN_VERSION;
		/** Parse the strict `major.minor.patch[-prerelease][+build]` versions the catalog uses. */
		function parseVersion(value) {
			const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value.trim());
			if (match === null) return null;
			return {
				main: [
					Number(match[1]),
					Number(match[2]),
					Number(match[3])
				],
				prerelease: match[4]?.split(".") ?? []
			};
		}
		/** Compare one SemVer prerelease identifier set; `null` means invalid input. */
		function comparePrerelease(left, right) {
			if (left.length === 0 && right.length === 0) return 0;
			if (left.length === 0) return 1;
			if (right.length === 0) return -1;
			for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
				const a = left[index];
				const b = right[index];
				if (a === void 0) return -1;
				if (b === void 0) return 1;
				const numericA = /^\d+$/.test(a);
				const numericB = /^\d+$/.test(b);
				if (numericA && numericB) {
					const difference = Number(a) - Number(b);
					if (difference !== 0) return difference < 0 ? -1 : 1;
				} else if (numericA !== numericB) return numericA ? -1 : 1;
				else if (a !== b) return a < b ? -1 : 1;
			}
			return 0;
		}
		/**
		* Whether an official version meets the root-file minimum. Invalid versions
		* are unsupported rather than silently accepted.
		* @param version - installed or catalog target version.
		* @param minimum - minimum to compare against, defaults to the root JSON file.
		* @returns true when `version >= minimum` by SemVer precedence.
		*/
		function officialVersionAtLeast(version, minimum = OFFICIAL_MIN_VERSION) {
			const left = parseVersion(version);
			const right = parseVersion(minimum);
			if (left === null || right === null) return false;
			for (let index = 0; index < 3; index += 1) {
				const difference = (left.main[index] ?? 0) - (right.main[index] ?? 0);
				if (difference !== 0) return difference > 0;
			}
			const compared = comparePrerelease(left.prerelease, right.prerelease);
			return compared !== null && compared >= 0;
		}
		/** Tiny observable store for the official plugin's availability. */
		var OfficialSideChatStore = class {
			snapshot = {
				status: "unknown",
				error: null
			};
			listeners = /* @__PURE__ */ new Set();
			/** Current snapshot. */
			getSnapshot = () => this.snapshot;
			/**
			* Subscribe to availability changes.
			* @param listener - change callback.
			* @returns unsubscribe.
			*/
			subscribe = (listener) => {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			};
			/** Reset for tests or a fresh connection. */
			reset() {
				this.set({
					status: "unknown",
					error: null
				});
			}
			/** Mark the official Remote available. */
			markAvailable() {
				this.set({
					status: "available",
					error: null
				});
			}
			/** Mark the official plugin absent after the startup wait. */
			markMissing() {
				const status = this.snapshot.status;
				if (status !== "unknown" && status !== "available") return;
				this.set({
					status: "missing",
					error: null
				});
			}
			/** Mark an explicit installation in flight. */
			beginInstall() {
				this.set({
					status: "installing",
					error: null
				});
			}
			/** Mark installation accepted; activation may still be pending. */
			markInstalled() {
				this.set({
					status: "installed",
					error: null
				});
			}
			/** Mark an installation or activation failure. */
			markFailed(error) {
				this.set({
					status: "failed",
					error
				});
			}
			/** Replace the snapshot and notify. */
			set(snapshot) {
				this.snapshot = snapshot;
				for (const listener of [...this.listeners]) listener();
			}
		};
		/** Process-wide official-plugin availability store. */
		const officialSideChat = new OfficialSideChatStore();
		//#endregion
		//#region src/client/official-sidechat-remote.ts
		/**
		* Whether the official Side chat Remote is available on this context.
		* @param ctx - Client context, normally wrapped by the compat gate.
		* @returns true when the namespace exists and passed the compat shape check.
		*/
		function hasOfficialSideChatRemote(ctx) {
			return ctx.get("remote.sidechat") !== void 0;
		}
		//#endregion
		//#region src/client/install-guide/install.ts
		/** Wait this long for the official client Remote after a successful change. */
		const ACTIVATION_WAIT_MS = 4500;
		/** The one installation currently running, shared by every installer entry point. */
		let activeInstall = null;
		/** Identity of the current installation attempt; stale timers compare against it. */
		let installAttempt = 0;
		/** Pending activation timeout, cleared by a later attempt or feature teardown. */
		let activationTimer;
		/** Drop the pending activation timeout so it cannot report on a later attempt. */
		function clearActivationTimer() {
			if (activationTimer === void 0) return;
			clearTimeout(activationTimer);
			activationTimer = void 0;
		}
		/** Invalidate the pending activation watch, for example when the guide feature unloads. */
		function cancelOfficialSideChatActivationWatch() {
			installAttempt += 1;
			clearActivationTimer();
		}
		/**
		* Whether the installed official plugin satisfies this enhancement's minimum
		* contract. Newer versions are supported even when the catalog target is older;
		* matching the catalog is only an installation concern.
		* @param status - inspected official-plugin state.
		* @returns true when the installed version is known and at least the minimum.
		*/
		function officialSideChatMeetsMinimum(status) {
			return status.version !== void 0 && officialVersionAtLeast(status.version, status.minimum);
		}
		/**
		* Whether the official plugin is enabled, active, in sync and supported.
		* @param status - inspected official-plugin state.
		* @returns true only for a healthy, supported plugin.
		*/
		function officialSideChatReady(status) {
			return status.installed && status.active && status.enabled && officialSideChatMeetsMinimum(status);
		}
		/** Render the human-readable part of a plugin-manager or Remote failure. */
		function managementErrorText(t, error) {
			return error.diagnostic?.trim() || error.message?.trim() || error.code || t("officialManagerRequestFailed");
		}
		/** Throw when a change was accepted as a request but failed to apply. */
		function assertApplied(change, fallback, t) {
			const { application } = change;
			if (application === "failed" || application === "overridden" || application === "cancelled") throw new Error(change.error === void 0 ? fallback : managementErrorText(t, change.error));
			return application === "restart-required";
		}
		/** Build a registry spec pinned to the catalog version; preseve local/git specs. */
		function installSpecOf(bundle, version) {
			const raw = bundle?.installTarget?.spec ?? "@deepseek-ai/dsh-client-ui-sidechat";
			if (raw === "@deepseek-ai/dsh-client-ui-sidechat") return `${OFFICIAL_PACKAGE}@${version}`;
			if (raw.startsWith(`@deepseek-ai/dsh-client-ui-sidechat@`)) return raw;
			return raw;
		}
		/**
		* Read the official bundle's install/enable/version state without changing it.
		* @param ctx - Client context carrying the plugin-manager Remote.
		* @param t - bundle translator for the fallback error text.
		* @returns the current status, including a missing-manager or list error.
		*/
		async function inspectOfficialSideChat(ctx, t = (key) => en[key]) {
			const read = ctx.get.bind(ctx);
			const active = hasOfficialSideChatRemote(ctx);
			const manager = read("remote.pluginManager");
			if (manager === void 0) return {
				manager: false,
				installed: false,
				enabled: false,
				active,
				expected: OFFICIAL_VERSION,
				minimum: OFFICIAL_MIN_VERSION
			};
			try {
				const listed = await manager.listBundles({ names: [OFFICIAL_PACKAGE] });
				if (!listed.ok) return {
					manager: true,
					installed: false,
					enabled: false,
					active,
					expected: OFFICIAL_VERSION,
					minimum: OFFICIAL_MIN_VERSION,
					error: managementErrorText(t, listed.error)
				};
				const bundle = listed.value.find((entry) => entry.name === OFFICIAL_PACKAGE);
				const expected = bundle?.installTarget?.version ?? OFFICIAL_VERSION;
				const installed = bundle?.installed === true;
				const version = bundle?.version;
				return {
					manager: true,
					installed,
					enabled: bundle?.enabled === true,
					active,
					...version === void 0 ? {} : { version },
					expected,
					minimum: OFFICIAL_MIN_VERSION
				};
			} catch (error) {
				return {
					manager: true,
					installed: false,
					enabled: false,
					active,
					expected: OFFICIAL_VERSION,
					minimum: OFFICIAL_MIN_VERSION,
					error: error instanceof Error ? error.message : String(error)
				};
			}
		}
		/**
		* Install or enable the official side-chat bundle after the user clicks the
		* fallback card. Never runs during activation.
		* @param ctx - Client context carrying the plugin-manager Remote.
		* @param t - bundle translator for user-visible copy.
		* @param options - `force` also installs when a namespace is already active.
		* @returns completion of the installation/activation attempt.
		*/
		function installOfficialSideChat(ctx, t, options = {}) {
			if (activeInstall !== null) return activeInstall;
			const run = installOnce(ctx, t, options).finally(() => {
				if (activeInstall === run) activeInstall = null;
			});
			activeInstall = run;
			return run;
		}
		/** Run one installation attempt; callers share it through `installOfficialSideChat`. */
		async function installOnce(ctx, t, options = {}) {
			const read = ctx.get.bind(ctx);
			if (!options.force && hasOfficialSideChatRemote(ctx)) {
				officialSideChat.markAvailable();
				return;
			}
			const manager = read("remote.pluginManager");
			if (manager === void 0) {
				officialSideChat.markFailed(t("installUnavailable"));
				showInstallFeedback(t("installUnavailable"), void 0, "error");
				return;
			}
			dismissInstallFeedback();
			clearActivationTimer();
			const attempt = ++installAttempt;
			officialSideChat.beginInstall();
			try {
				const listed = await manager.listBundles({ names: [OFFICIAL_PACKAGE] });
				if (!listed.ok) throw new Error(managementErrorText(t, listed.error));
				const bundle = listed.value.find((entry) => entry.name === OFFICIAL_PACKAGE);
				const expected = bundle?.installTarget?.version ?? OFFICIAL_VERSION;
				const installed = bundle?.installed === true;
				const installedSupported = installed && bundle.version !== void 0 && officialVersionAtLeast(bundle.version);
				if ((!installed || !installedSupported) && !officialVersionAtLeast(expected)) {
					const message = `${t("installBelowMinimum")} (>= ${OFFICIAL_MIN_VERSION})`;
					officialSideChat.markFailed(message);
					showInstallFeedback(message, void 0, "error");
					return;
				}
				let message;
				let restart = false;
				if (installed && !installedSupported) {
					const updated = await manager.updateBundle(OFFICIAL_PACKAGE, expected, void 0);
					if (!updated.ok) throw new Error(managementErrorText(t, updated.error));
					if (updated.value.step !== "install") {
						const failure = updated.value.result.error;
						throw new Error(failure === void 0 ? t("installFailed") : managementErrorText(t, failure));
					}
					restart = assertApplied(updated.value.result, t("installFailed"), t);
					message = restart ? t("installRestart") : t("installSuccess");
				} else if (!installed) {
					const spec = installSpecOf(bundle, expected);
					const result = await manager.installBundle(spec, {
						expected: {
							name: OFFICIAL_PACKAGE,
							version: expected
						},
						enabled: true
					});
					if (!result.ok) throw new Error(managementErrorText(t, result.error));
					restart = assertApplied(result.value, t("installFailed"), t);
					message = restart ? t("installRestart") : t("installSuccess");
				} else {
					const enabled = await manager.setBundleEnabled(OFFICIAL_PACKAGE, true);
					if (!enabled.ok) throw new Error(managementErrorText(t, enabled.error));
					restart = assertApplied(enabled.value, t("installFailed"), t);
					message = bundle.enabled ? t("installAlreadyEnabled") : restart ? t("installRestart") : t("installSuccess");
				}
				officialSideChat.markInstalled();
				showInstallFeedback(message, void 0, restart ? "neutral" : "success");
				if (restart) return;
				activationTimer = globalThis.setTimeout(() => {
					activationTimer = void 0;
					if (attempt !== installAttempt) return;
					if (officialSideChat.getSnapshot().status !== "installed") return;
					officialSideChat.markFailed(t("installActivationTimeout"));
					showInstallFeedback(t("installActivationTimeout"), void 0, "error");
				}, ACTIVATION_WAIT_MS);
				return;
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				officialSideChat.markFailed(message);
				showInstallFeedback(t("installFailed"), void 0, "error");
				ctx.logger?.warn(`side-chat: official plugin installation failed (${message})`);
			}
		}
		//#endregion
		//#region src/client/install-guide/status-copy.ts
		/**
		* Status text for one official-plugin state.
		* @param status - inspected official-plugin state.
		* @param t - bundle translator.
		* @returns localized status copy.
		*/
		function officialStatusText(status, t) {
			if (!status.installed) return t("officialStatusNotInstalled");
			if (!officialSideChatMeetsMinimum(status)) return t("officialStatusBelowMinimum");
			if (!status.enabled) return t("officialStatusDisabled");
			if (!status.active) return t("officialStatusPending");
			return t("officialStatusRunning");
		}
		/**
		* Action label for the one stateful change the panel can perform.
		* @param status - inspected official-plugin state.
		* @param t - bundle translator.
		* @returns localized action copy.
		*/
		function officialActionText(status, t) {
			if (!status.installed) return t("officialActionInstall");
			if (!officialSideChatMeetsMinimum(status)) return t("officialActionUpdate");
			if (!status.enabled) return t("officialActionEnable");
			if (!status.active) return t("officialActionActivate");
			return t("officialStatusRunning");
		}
		//#endregion
		//#region src/client/install-guide/use-official-side-chat-status.ts
		/**
		* Shared state and operations for the Plugins-page status panel and the
		* installation guide. Both entry points inspect the same plugin-manager state,
		* follow the same events, and start the same single-flight install action.
		*/
		/**
		* Inspect the official plugin, keep the latest status fresh, and expose its
		* install/check operations.
		* @param ctx - Client root carrying the Remote and event surfaces.
		* @param t - bundle translator.
		* @param active - whether this view is visible and should keep itself fresh.
		* @returns the controller rendered by the guide and panel.
		*/
		function useOfficialSideChatStatus(ctx, t, active = true) {
			const [status, setStatus] = (0, react.useState)(null);
			const [busy, setBusy] = (0, react.useState)(false);
			const [checking, setChecking] = (0, react.useState)(false);
			const [checkResult, setCheckResult] = (0, react.useState)(null);
			const [error, setError] = (0, react.useState)(null);
			const refresh = (0, react.useCallback)(async () => {
				try {
					const next = await inspectOfficialSideChat(ctx, t);
					setStatus(next);
					setError(null);
					if (!next.manager) return {
						ok: false,
						error: t("officialManagerUnavailable")
					};
					if (next.error !== void 0) return {
						ok: false,
						error: next.error
					};
					return {
						ok: true,
						status: next
					};
				} catch (cause) {
					const message = cause instanceof Error ? cause.message : String(cause);
					setError(message);
					return {
						ok: false,
						error: message
					};
				}
			}, [ctx, t]);
			(0, react.useEffect)(() => {
				if (!active) return;
				let disposed = false;
				const run = () => {
					if (!disposed) refresh();
				};
				run();
				const offChanged = ctx.remote.$on("plugin-manager/changed", run);
				const offReset = ctx.on("connection/reset", run);
				return () => {
					disposed = true;
					offChanged();
					offReset();
				};
			}, [
				active,
				ctx,
				refresh
			]);
			const availability = (0, react.useSyncExternalStore)(officialSideChat.subscribe, officialSideChat.getSnapshot);
			(0, react.useEffect)(() => {
				if (active && availability.status === "available") refresh();
			}, [
				active,
				availability.status,
				refresh
			]);
			const runCheck = (0, react.useCallback)(async () => {
				setChecking(true);
				setCheckResult(null);
				try {
					const result = await refresh();
					setCheckResult(result.ok ? "success" : "error");
					return result;
				} finally {
					setChecking(false);
				}
			}, [refresh]);
			const runAction = (0, react.useCallback)(async () => {
				setBusy(true);
				setError(null);
				setCheckResult(null);
				try {
					await installOfficialSideChat(ctx, t, { force: true });
					await refresh();
				} catch (cause) {
					setError(cause instanceof Error ? cause.message : String(cause));
				} finally {
					setBusy(false);
				}
			}, [
				ctx,
				refresh,
				t
			]);
			const unavailable = status?.manager === false || status?.error !== void 0 || error !== null;
			const settled = status !== null && officialSideChatReady(status);
			const targetSupported = status === null || officialVersionAtLeast(status.expected);
			const targetBlocked = status !== null && (!status.installed || !officialSideChatMeetsMinimum(status)) && !targetSupported;
			return {
				status,
				error,
				busy,
				checking,
				checkResult,
				unavailable,
				settled,
				targetBlocked,
				actionLabel: busy ? t("installInstalling") : status === null ? t("officialChecking") : unavailable ? t("officialManagerUnavailable") : !targetBlocked ? officialActionText(status, t) : t("officialStatusTargetBelowMinimum"),
				canAct: !busy && status !== null && !unavailable && !targetBlocked && !settled,
				canCheck: !checking && !busy && status !== null && status.installed && status.enabled && officialSideChatMeetsMinimum(status),
				refresh,
				runCheck,
				runAction
			};
		}
		//#endregion
		//#region ../../libs/dsh-notices/lib/ui/index.js
		var notices_module_css_default = {
			"notice": "-LgFmW_notice",
			"noticeAction": "-LgFmW_noticeAction",
			"noticeBody": "-LgFmW_noticeBody",
			"noticeDetail": "-LgFmW_noticeDetail",
			"noticeError": "-LgFmW_noticeError",
			"noticeIcon": "-LgFmW_noticeIcon",
			"noticeIconError": "-LgFmW_noticeIconError",
			"noticeIconSuccess": "-LgFmW_noticeIconSuccess",
			"noticeIconWarning": "-LgFmW_noticeIconWarning",
			"noticePlugin": "-LgFmW_noticePlugin",
			"noticeStack": "-LgFmW_noticeStack",
			"noticeSuccess": "-LgFmW_noticeSuccess",
			"noticeText": "-LgFmW_noticeText",
			"noticeWarning": "-LgFmW_noticeWarning",
			"notices-in": "-LgFmW_notices-in"
		};
		/** Generic React overlay host for one notice center. */
		function ToneIcon({ tone }) {
			if (tone === "neutral") return null;
			if (tone === "success") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: `${notices_module_css_default.noticeIcon} ${notices_module_css_default.noticeIconSuccess}`,
				"aria-hidden": true,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCheckCircleOutlineRegular, { size: 16 })
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: `${notices_module_css_default.noticeIcon} ${tone === "warning" ? notices_module_css_default.noticeIconWarning : notices_module_css_default.noticeIconError}`,
				"aria-hidden": true,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconWarningOutlineRegular, { size: 16 })
			});
		}
		/**
		* Render the current notice stack ordered by the center.
		* @param props - notice center, translator and optional plugin badge hooks.
		* @returns the visible notice stack, or null while empty.
		*/
		function NoticeHost$1({ center, t, pluginOf, onPluginClick, onDismiss }) {
			const notices = (0, react.useSyncExternalStore)(center.subscribe, center.getSnapshot);
			if (notices.length === 0) return null;
			const dismiss = (notice) => {
				center.dismiss(notice.id);
				onDismiss?.(notice);
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: notices_module_css_default.noticeStack,
				children: notices.map((notice) => {
					const plugin = pluginOf?.(notice);
					return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: `${notices_module_css_default.notice} ${notice.tone === "success" ? notices_module_css_default.noticeSuccess : notice.tone === "warning" ? notices_module_css_default.noticeWarning : notice.tone === "error" ? notices_module_css_default.noticeError : ""}`,
						role: notice.tone === "error" ? "alert" : "status",
						"aria-live": "polite",
						title: notice.title,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ToneIcon, { tone: notice.tone }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: notices_module_css_default.noticeBody,
								children: [
									plugin === void 0 ? null : onPluginClick === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: notices_module_css_default.noticePlugin,
										children: plugin
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: notices_module_css_default.noticePlugin,
										onClick: () => {
											onPluginClick(notice, plugin);
											dismiss(notice);
										},
										children: plugin
									}),
									notice.title === void 0 || notice.title.trim() === "" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: notices_module_css_default.noticeDetail,
										children: notice.title
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: notices_module_css_default.noticeText,
										children: notice.message
									})
								]
							}),
							notice.action === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: notices_module_css_default.noticeAction,
								onClick: () => {
									notice.action?.onClick();
								},
								children: notice.action.label
							}),
							notice.dismissible ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: notices_module_css_default.noticeAction,
								onClick: () => {
									dismiss(notice);
								},
								children: t("dismiss")
							}) : null
						]
					}, notice.id);
				})
			});
		}
		var compat_module_css_default = {
			"compatCard": "_7umsVG_compatCard",
			"compatHeader": "_7umsVG_compatHeader",
			"compatHeaderAction": "_7umsVG_compatHeaderAction",
			"compatIssueList": "_7umsVG_compatIssueList",
			"compatLabel": "_7umsVG_compatLabel",
			"compatNote": "_7umsVG_compatNote",
			"compatPanel": "_7umsVG_compatPanel",
			"compatRow": "_7umsVG_compatRow",
			"compatRowMain": "_7umsVG_compatRowMain",
			"compatStatus": "_7umsVG_compatStatus",
			"compatStatusInfo": "_7umsVG_compatStatusInfo",
			"compatStatusSuccess": "_7umsVG_compatStatusSuccess",
			"compatStatusWarning": "_7umsVG_compatStatusWarning",
			"compatValue": "_7umsVG_compatValue",
			"configPage": "_7umsVG_configPage",
			"officialCard": "_7umsVG_officialCard",
			"officialCheckArea": "_7umsVG_officialCheckArea",
			"officialCheckError": "_7umsVG_officialCheckError",
			"officialCheckSuccess": "_7umsVG_officialCheckSuccess",
			"officialError": "_7umsVG_officialError",
			"officialHeader": "_7umsVG_officialHeader",
			"officialLabel": "_7umsVG_officialLabel",
			"officialPackage": "_7umsVG_officialPackage",
			"officialPanel": "_7umsVG_officialPanel",
			"officialRow": "_7umsVG_officialRow",
			"officialRowMain": "_7umsVG_officialRowMain",
			"officialState": "_7umsVG_officialState",
			"officialStateOn": "_7umsVG_officialStateOn",
			"officialTitleGroup": "_7umsVG_officialTitleGroup",
			"officialValue": "_7umsVG_officialValue"
		};
		/** DSH compatibility and compatible-release update section for a plugin page. */
		/**
		* Show the running DSH compatibility state, unavailable features, and the
		* newest npm release whose support.json accepts this DSH version.
		* @param props - plugin identity, support policy, compat store and translator.
		* @returns the compatibility/update section.
		*/
		function CompatibilityUpdatePanel$1({ ctx, t, packageName, installedVersion, support, compatStatus, receipts, compatExcludeFeatures }) {
			const currentDshVersion = (0, react.useMemo)(() => readDshVersion(ctx), [ctx]);
			const compatSnapshot = (0, react.useSyncExternalStore)(compatStatus.subscribe, compatStatus.getSnapshot);
			const issues = (0, react.useMemo)(() => collectCompatIssues(compatSnapshot, { excludeFeatures: compatExcludeFeatures ?? [] }), [compatSnapshot, compatExcludeFeatures]);
			const issueText = (0, react.useMemo)(() => formatCompatIssues(issues, t), [issues, t]);
			const [update, setUpdate] = (0, react.useState)({ kind: "checking" });
			const checkSequence = (0, react.useRef)(0);
			const checkForUpdate = (0, react.useCallback)(async () => {
				const sequence = ++checkSequence.current;
				if (currentDshVersion === void 0) {
					setUpdate({
						kind: "unavailable",
						reason: t("compatUnknown")
					});
					return;
				}
				setUpdate({ kind: "checking" });
				try {
					const result = await checkSelfUpdate(ctx, currentDshVersion, {
						packageName,
						installedVersion
					});
					if (sequence !== checkSequence.current) return;
					if (result.status === "available") setUpdate({
						kind: "available",
						candidate: result.candidate
					});
					else if (result.status === "none") setUpdate({ kind: "none" });
					else setUpdate({
						kind: "unavailable",
						reason: result.reason
					});
				} catch (error) {
					if (sequence !== checkSequence.current) return;
					setUpdate({
						kind: "unavailable",
						reason: error instanceof Error ? error.message : String(error)
					});
				}
			}, [
				ctx,
				currentDshVersion,
				packageName,
				installedVersion,
				t
			]);
			(0, react.useEffect)(() => {
				checkForUpdate();
				return () => {
					checkSequence.current += 1;
				};
			}, [checkForUpdate]);
			const runUpdate = (0, react.useCallback)(async (candidate) => {
				const sequence = ++checkSequence.current;
				setUpdate({
					kind: "installing",
					candidate
				});
				receipts.write(installedVersion, candidate.version);
				try {
					const outcome = await installSelfUpdate(ctx, {
						packageName,
						installedVersion
					}, candidate);
					if (sequence !== checkSequence.current) return;
					if (outcome.ok) setUpdate({
						kind: "installed",
						candidate,
						restartRequired: outcome.restartRequired
					});
					else {
						receipts.clear();
						setUpdate({
							kind: "failed",
							candidate,
							error: outcome.error ?? t("compatUpdateFailed")
						});
					}
				} catch (error) {
					receipts.clear();
					setUpdate({
						kind: "failed",
						candidate,
						error: error instanceof Error ? error.message : String(error)
					});
				}
			}, [
				ctx,
				installedVersion,
				packageName,
				receipts,
				t
			]);
			const supported = currentDshVersion !== void 0 && isDshVersionSupported(currentDshVersion, support.supportedRange);
			const unknownVersion = currentDshVersion === void 0;
			const hasIssues = issues.length > 0;
			const compatibilityText = unknownVersion ? t("compatUnknown") : supported ? t("compatSupported") : hasIssues ? t("compatUnsupportedWithIssues") : t("compatUnsupportedNoIssues");
			const compatibilityIcon = supported ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCheckCircleOutlineRegular, {
				size: 14,
				"aria-hidden": true
			}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconWarningOutlineRegular, {
				size: 14,
				"aria-hidden": true
			});
			const compatibilityClass = supported ? compat_module_css_default.compatStatusSuccess : compat_module_css_default.compatStatusWarning;
			const busy = update.kind === "checking" || update.kind === "installing";
			const candidate = update.kind === "available" || update.kind === "installing" || update.kind === "installed" || update.kind === "failed" ? update.candidate : void 0;
			const updateText = update.kind === "checking" ? t("compatUpdateChecking") : update.kind === "available" ? t("compatUpdateAvailable").replace("{version}", update.candidate.version) : update.kind === "none" ? t("compatUpdateNone") : update.kind === "unavailable" ? t("compatUpdateUnavailable") : update.kind === "installing" ? t("compatUpdateInstalling").replace("{version}", update.candidate.version) : update.kind === "installed" ? update.restartRequired ? t("compatUpdateRestart").replace("{version}", update.candidate.version) : t("compatUpdateInstalled").replace("{version}", update.candidate.version) : t("compatUpdateFailed");
			const updateNote = update.kind === "unavailable" || update.kind === "failed" ? update.kind === "unavailable" ? update.reason : update.error : void 0;
			const updateTone = update.kind === "installed" && !update.restartRequired ? compat_module_css_default.compatStatusSuccess : update.kind === "failed" || update.kind === "unavailable" ? compat_module_css_default.compatStatusWarning : compat_module_css_default.compatStatusInfo;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: compat_module_css_default.compatPanel,
				"aria-label": t("compatPanelTitle"),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: compat_module_css_default.compatHeader,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("compatPanelTitle") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("compatPanelHint") })] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: compat_module_css_default.compatHeaderAction,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
							size: "sm",
							variant: "outline",
							disabled: busy,
							onClick: () => {
								checkForUpdate();
							},
							children: update.kind === "checking" ? t("compatUpdateChecking") : t("compatUpdateCheck")
						})
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: compat_module_css_default.compatCard,
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: compat_module_css_default.compatRow,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: compat_module_css_default.compatRowMain,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
									className: compat_module_css_default.compatLabel,
									children: t("compatDshVersion")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
									className: compat_module_css_default.compatValue,
									children: currentDshVersion ?? t("compatUnknown")
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: compat_module_css_default.compatRowMain,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: compat_module_css_default.compatLabel,
										children: t("compatDeclaredSupport")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
										className: compat_module_css_default.compatValue,
										children: support.supportedRange
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: compat_module_css_default.compatNote,
										children: t("compatBaseline").replace("{baseline}", support.baseline)
									})
								]
							})]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: compat_module_css_default.compatRow,
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: compat_module_css_default.compatRowMain,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: compat_module_css_default.compatLabel,
										children: t("compatCompatibility")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: `${compat_module_css_default.compatStatus} ${compatibilityClass}`,
										role: "status",
										children: [compatibilityIcon, compatibilityText]
									}),
									hasIssues ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
										className: compat_module_css_default.compatIssueList,
										"aria-label": t("compatIssues"),
										children: issueText
									}) : null
								]
							})
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: compat_module_css_default.compatRow,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: compat_module_css_default.compatRowMain,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: compat_module_css_default.compatLabel,
										children: t("compatUpdateTitle")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: `${compat_module_css_default.compatStatus} ${updateTone}`,
										role: "status",
										"aria-live": "polite",
										children: updateText
									}),
									updateNote === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: compat_module_css_default.compatNote,
										children: updateNote
									})
								]
							}), candidate === void 0 || update.kind === "installed" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
								size: "sm",
								variant: "primary",
								disabled: busy,
								onClick: () => {
									runUpdate(candidate);
								},
								children: update.kind === "installing" ? t("compatUpdateInstalling").replace("{version}", candidate.version) : t("compatUpdateInstall").replace("{version}", candidate.version)
							})]
						})
					]
				})]
			});
		}
		if (typeof document !== "undefined" && !document.getElementById("dsh-notices-ui")) {
			const style = document.createElement("style");
			style.id = "dsh-notices-ui";
			style.textContent = ".-LgFmW_noticeStack{z-index:1100;pointer-events:none;flex-direction:column;align-items:center;gap:8px;width:max-content;max-width:min(640px,100vw - 48px);display:flex;position:fixed;top:40px;left:50%;transform:translate(-50%)}.-LgFmW_notice{box-sizing:border-box;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-toast-bg);width:fit-content;max-width:100%;color:var(--dsw-alias-toast-label);box-shadow:var(--dsw-shadow-lv3);align-items:center;gap:10px;padding:12px 16px;font-size:14px;line-height:22px;animation:.16s ease-out -LgFmW_notices-in;display:flex}.-LgFmW_noticeBody{flex-direction:column;gap:2px;min-width:0;display:flex}.-LgFmW_noticeText{min-width:0}.-LgFmW_noticePlugin{background:color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent);max-width:100%;color:var(--dsw-alias-state-business-primary);white-space:nowrap;text-overflow:ellipsis;border-radius:999px;align-self:flex-start;align-items:center;padding:1px 8px;font-size:12px;font-weight:500;line-height:18px;display:inline-flex;overflow:hidden}button.-LgFmW_noticePlugin{cursor:pointer;pointer-events:auto;border:0;font-family:inherit;transition:background .12s}button.-LgFmW_noticePlugin:hover{background:color-mix(in srgb, var(--dsw-alias-state-business-primary) 24%, transparent)}button.-LgFmW_noticePlugin:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}.-LgFmW_noticeDetail{min-width:0;color:color-mix(in srgb, var(--dsw-alias-toast-label) 76%, transparent);white-space:pre-line;overflow-wrap:anywhere;font-size:12px;line-height:18px}.-LgFmW_noticeAction{color:var(--dsw-alias-toast-action);font:inherit;cursor:pointer;pointer-events:auto;background:0 0;border:0;flex:none;margin-inline-start:3px;padding:0}.-LgFmW_noticeAction:hover{opacity:.8}.-LgFmW_noticeIcon{flex:none;place-items:center;display:grid}.-LgFmW_noticeIconSuccess{color:var(--dsw-alias-state-success-primary)}.-LgFmW_noticeIconError{color:var(--dsw-alias-state-error-primary)}.-LgFmW_noticeIconWarning{color:var(--dsw-alias-state-warning-primary,#d97706)}.-LgFmW_noticeSuccess{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent)}.-LgFmW_noticeError{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent)}.-LgFmW_noticeWarning{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-warning-primary,#d97706) 35%, transparent)}@keyframes -LgFmW_notices-in{0%{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}@media (prefers-reduced-motion:reduce){.-LgFmW_notice{animation:none}}\n._7umsVG_configPage{gap:28px;min-width:0;display:grid}._7umsVG_officialPanel{gap:12px;min-width:0;font-size:13px;display:grid}._7umsVG_officialHeader{grid-template-columns:minmax(0,1fr) auto;align-items:flex-start;gap:16px;display:grid}._7umsVG_officialTitleGroup{gap:2px;min-width:0;display:grid}._7umsVG_officialPanel h3{margin:0;font-size:14px;font-weight:600}._7umsVG_officialPanel p{color:var(--dsw-alias-label-secondary);margin:4px 0 0;line-height:1.6}._7umsVG_officialPackage{color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:11px;font-weight:400;line-height:18px}._7umsVG_officialCheckArea{flex-wrap:wrap;flex:none;justify-content:flex-end;align-items:center;gap:8px 12px;display:flex}._7umsVG_officialCheckSuccess,._7umsVG_officialCheckError{align-items:center;gap:4px;font-size:12px;line-height:18px;display:inline-flex}._7umsVG_officialCheckSuccess{color:var(--dsw-alias-state-success-primary)}._7umsVG_officialCheckError{color:var(--dsw-alias-state-error-primary)}._7umsVG_officialCard{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);min-width:0}._7umsVG_officialCard>*+*{border-top:.5px solid var(--dsw-alias-border-l3)}._7umsVG_officialRow{box-sizing:border-box;flex-wrap:wrap;align-items:center;gap:12px;min-height:64px;padding:16px;display:flex}._7umsVG_officialRowMain{flex:1;gap:2px;min-width:140px;display:grid}._7umsVG_officialLabel{color:var(--dsw-alias-label-primary);font-weight:500}._7umsVG_officialValue{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}._7umsVG_officialState,._7umsVG_officialStateOn{color:var(--dsw-alias-label-secondary)}._7umsVG_officialStateOn{color:var(--dsw-alias-state-success-primary)}._7umsVG_officialError{padding:12px 16px;color:var(--dsw-alias-state-error-primary)!important;margin:0!important}._7umsVG_compatPanel{gap:12px;min-width:0;font-size:13px;display:grid}._7umsVG_compatHeader{grid-template-columns:minmax(0,1fr) auto;align-items:flex-start;gap:16px;display:grid}._7umsVG_compatHeaderAction{white-space:nowrap;flex:none}._7umsVG_compatPanel h3{margin:0;font-size:14px;font-weight:600}._7umsVG_compatPanel p{color:var(--dsw-alias-label-secondary);margin:4px 0 0;line-height:1.6}._7umsVG_compatCard{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);min-width:0}._7umsVG_compatCard>*+*{border-top:.5px solid var(--dsw-alias-border-l3)}._7umsVG_compatRow{box-sizing:border-box;flex-wrap:wrap;align-items:center;gap:12px;min-height:64px;padding:16px;display:flex}._7umsVG_compatRowMain{flex:1;gap:4px;min-width:180px;display:grid}._7umsVG_compatLabel{color:var(--dsw-alias-label-primary);font-weight:500}._7umsVG_compatValue{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}._7umsVG_compatNote{color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:12px;line-height:1.6}._7umsVG_compatStatus{align-items:center;gap:5px;line-height:1.6;display:inline-flex}._7umsVG_compatStatusSuccess{color:var(--dsw-alias-state-success-primary)}._7umsVG_compatStatusWarning{color:var(--dsw-alias-state-warning-primary,#d97706)}._7umsVG_compatStatusInfo{color:var(--dsw-alias-label-secondary)}._7umsVG_compatIssueList{border-radius:var(--dsw-radius-sm);background:color-mix(in srgb, var(--dsw-alias-state-warning-primary,#d97706) 10%, transparent);color:var(--dsw-alias-state-warning-primary,#d97706);white-space:pre-line;overflow-wrap:anywhere;margin:4px 0 0;padding:8px 10px;font-family:inherit;font-size:12px;line-height:1.7}@media (width<=560px){._7umsVG_officialHeader,._7umsVG_compatHeader{grid-template-columns:minmax(0,1fr)}}";
			document.head.appendChild(style);
		}
		//#endregion
		//#region src/client/compat-status.ts
		/** Sidechat-bound view of the shared compat issue projection. */
		/** The bundle-wide compat status store; a separate artifact gets its own instance. */
		const compatStatus = createCompatStatusStore();
		//#endregion
		//#region src/client/dsh-version.ts
		/** Advisory range from support.json; it warns but never blocks loading. */
		const SUPPORTED_DSH_RANGE = dsh.supportedRange;
		/** Exact DSH release this build was validated against. */
		const DSH_BASELINE = dsh.baseline;
		/** Sidechat-bound store shared with the notice controller and update panel. */
		const updateReceiptStore = createUpdateReceiptStore({
			storageKey: "sidechat-enhancements:self-update-receipt",
			memoryKey: "__monozxSidechatUpdateReceipt",
			ttlMs: DEFAULT_UPDATE_RECEIPT_TTL_MS
		});
		//#endregion
		//#region package.json
		var name = "@monozx/dsh-sidechat-enhancements";
		var version = "0.3.2";
		//#endregion
		//#region src/client/notices/updater.ts
		/** Package whose compatible release is offered by the DSH version warning. */
		const SELF_PACKAGE = name;
		/** Version of the currently running sidechat bundle. */
		const SELF_VERSION = version;
		//#endregion
		//#region src/client/install-guide/CompatibilityUpdatePanel.tsx
		/**
		* Bind sidechat's package identity, support policy, compat store and receipt
		* store to the shared Plugins-page compatibility/update component.
		* @param props - root context and bundle translator.
		* @returns the compatibility/update section.
		*/
		function CompatibilityUpdatePanel({ ctx, t }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CompatibilityUpdatePanel$1, {
				ctx,
				t,
				packageName: SELF_PACKAGE,
				installedVersion: SELF_VERSION,
				support: {
					supportedRange: SUPPORTED_DSH_RANGE,
					baseline: DSH_BASELINE
				},
				compatStatus,
				receipts: updateReceiptStore,
				compatExcludeFeatures: ["notices"]
			});
		}
		//#endregion
		//#region src/client/install-guide/Panel.tsx
		/**
		* Render the official plugin's version/install state on the bundle page.
		* @param props - requested view, root context and translator.
		* @returns the panel, or null for the unused summary view.
		*/
		function OfficialSideChatPanel({ view, ctx, t }) {
			const { status, error, checking, checkResult, unavailable, settled, actionLabel, canAct, runCheck, runAction } = useOfficialSideChatStatus(ctx, t);
			if (view === "summary") return null;
			const checkStatus = async () => {
				const result = await runCheck();
				if (result.ok && result.status !== void 0) showInstallFeedback(`${t("officialCheckedSuccess")}: ${officialStatusText(result.status, t)}`, void 0, "success");
				else showInstallFeedback(`${t("officialCheckedFailed")}: ${result.error ?? t("officialCheckedUnknownError")}`, void 0, "error");
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: panel_module_css_default.configPage,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CompatibilityUpdatePanel, {
					ctx,
					t
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
					className: panel_module_css_default.officialPanel,
					"aria-label": t("officialPanelTitle"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: panel_module_css_default.officialHeader,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: panel_module_css_default.officialTitleGroup,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("officialPanelTitle") }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
									className: panel_module_css_default.officialPackage,
									children: OFFICIAL_PACKAGE
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("officialPanelHint") })
							]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: panel_module_css_default.officialCheckArea,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
									size: "sm",
									variant: "outline",
									onClick: () => {
										officialSideChatGuide.open();
									},
									children: t("installGuideOpen")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
									size: "sm",
									variant: "outline",
									disabled: checking,
									onClick: () => {
										checkStatus();
									},
									children: checking ? t("officialChecking") : t("officialActionRefresh")
								}),
								checkResult === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: checkResult === "success" ? panel_module_css_default.officialCheckSuccess : panel_module_css_default.officialCheckError,
									role: "status",
									"aria-live": "polite",
									children: [checkResult === "success" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCheckCircleOutlineRegular, {
										size: 13,
										"aria-hidden": true
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconWarningOutlineRegular, {
										size: 13,
										"aria-hidden": true
									}), checkResult === "success" ? t("officialCheckedSuccess") : t("officialCheckedFailed")]
								})
							]
						})]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: panel_module_css_default.officialCard,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.officialRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: panel_module_css_default.officialRowMain,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: panel_module_css_default.officialLabel,
										children: t("officialExpectedVersion")
									})
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
									className: panel_module_css_default.officialValue,
									children: status?.expected ?? "…"
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.officialRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: panel_module_css_default.officialRowMain,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: panel_module_css_default.officialLabel,
										children: t("officialMinimumVersion")
									})
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
									className: panel_module_css_default.officialValue,
									children: OFFICIAL_MIN_VERSION
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.officialRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: panel_module_css_default.officialRowMain,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: panel_module_css_default.officialLabel,
										children: t("officialInstalledVersion")
									})
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
									className: panel_module_css_default.officialValue,
									children: status?.version ?? (status?.installed === false ? t("officialStatusNotInstalled") : "…")
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: panel_module_css_default.officialRow,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: panel_module_css_default.officialRowMain,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: panel_module_css_default.officialLabel,
										children: t("officialStatus")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: settled ? panel_module_css_default.officialStateOn : panel_module_css_default.officialState,
										children: status === null ? t("officialChecking") : officialStatusText(status, t)
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
									size: "sm",
									variant: settled || unavailable ? "outline" : "primary",
									disabled: !canAct,
									onClick: () => {
										runAction();
									},
									children: actionLabel
								})]
							}),
							error === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: panel_module_css_default.officialError,
								role: "alert",
								children: error
							}),
							status?.error === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: panel_module_css_default.officialError,
								role: "alert",
								children: status.error
							})
						]
					})]
				})]
			});
		}
		//#endregion
		//#region \0dsh-css-module:src/client/install-guide/guide.module.css.mjs
		var guide_module_css_default = {
			"checkError": "e-cn3q_checkError",
			"checkSuccess": "e-cn3q_checkSuccess",
			"guideDialog": "e-cn3q_guideDialog",
			"guideError": "e-cn3q_guideError",
			"guideStatus": "e-cn3q_guideStatus",
			"guideStatusIcon": "e-cn3q_guideStatusIcon",
			"guideStatusLabel": "e-cn3q_guideStatusLabel",
			"guideStatusReady": "e-cn3q_guideStatusReady",
			"guideStatusText": "e-cn3q_guideStatusText",
			"guideVersion": "e-cn3q_guideVersion",
			"manual": "e-cn3q_manual",
			"manualBody": "e-cn3q_manualBody",
			"manualSummary": "e-cn3q_manualSummary",
			"manualText": "e-cn3q_manualText",
			"readyActions": "e-cn3q_readyActions",
			"step": "e-cn3q_step",
			"stepBody": "e-cn3q_stepBody",
			"stepDetail": "e-cn3q_stepDetail",
			"stepHead": "e-cn3q_stepHead",
			"stepNumber": "e-cn3q_stepNumber",
			"stepTitle": "e-cn3q_stepTitle",
			"steps": "e-cn3q_steps"
		};
		//#endregion
		//#region src/client/install-guide/Guide.tsx
		/** Step-by-step installation guide for the missing official Side chat plugin. */
		/** Get the optional Plugins navigation service without making it a hard dependency. */
		function pluginNavigationOf(ctx) {
			const value = ctx.get.bind(ctx)("pluginNavigation");
			return value === void 0 ? void 0 : value;
		}
		/**
		* Pick a heading that names the action the current plugin state needs.
		* @param status - current inspected status, or null while loading.
		* @param t - localized copy helper.
		* @returns the guide heading.
		*/
		function guideHeading(status, t) {
			if (status === null || !status.installed) return t("installGuideTitle");
			if (!officialSideChatMeetsMinimum(status)) return t("installGuideUpdateTitle");
			if (!status.enabled) return t("installGuideEnableTitle");
			if (!status.active) return t("installGuideActivateTitle");
			return t("installGuideReadyTitle");
		}
		/**
		* Render the official-plugin installation guide and keep it in step with
		* plugin-manager changes. The guide is only an overlay; it is opened by the
		* missing-plugin notice, the Plugins page panel, or both.
		* @param props - root context and localized copy helper.
		* @returns the modal while the guide is open, otherwise null.
		*/
		function OfficialSideChatGuide({ ctx, t }) {
			const open = (0, react.useSyncExternalStore)(officialSideChatGuide.subscribe, officialSideChatGuide.getSnapshot);
			const { status, error, busy, checking, checkResult, unavailable, settled, targetBlocked, actionLabel, canAct, canCheck, runCheck, runAction } = useOfficialSideChatStatus(ctx, t, open);
			const close = (0, react.useCallback)(() => {
				officialSideChatGuide.close();
			}, []);
			if (!open) return null;
			const navigation = pluginNavigationOf(ctx);
			if (settled && status !== null) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives_client.Modal, {
				open: true,
				title: t("installGuideReadyTitle"),
				closeLabel: t("installGuideClose"),
				onClose: close,
				description: t("installGuideReadyDescription"),
				className: guide_module_css_default.guideDialog,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: `${guide_module_css_default.guideStatus} ${guide_module_css_default.guideStatusReady}`,
					role: "status",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: guide_module_css_default.guideStatusIcon,
						"aria-hidden": "true",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCheckCircleOutlineRegular, { size: 20 })
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: guide_module_css_default.guideStatusText,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: t("officialStatusRunning") }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: guide_module_css_default.guideVersion,
							children: [
								t("officialInstalledVersion"),
								": ",
								status.version ?? t("officialStatusNotInstalled"),
								" · ",
								t("officialMinimumVersion"),
								": ",
								status.minimum
							]
						})]
					})]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: guide_module_css_default.readyActions,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
						size: "sm",
						variant: "primary",
						onClick: close,
						children: t("installGuideDone")
					})
				})]
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives_client.Modal, {
				open: true,
				title: guideHeading(status, t),
				closeLabel: t("installGuideClose"),
				onClose: close,
				description: t("installGuideIntro"),
				className: guide_module_css_default.guideDialog,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: guide_module_css_default.guideStatus,
						role: "status",
						"aria-live": "polite",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: guide_module_css_default.guideStatusIcon,
							"aria-hidden": "true",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconWarningOutlineRegular, { size: 18 })
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: guide_module_css_default.guideStatusText,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: guide_module_css_default.guideStatusLabel,
									children: t("officialStatus")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", { children: status === null ? t("officialChecking") : officialStatusText(status, t) }),
								status !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									className: guide_module_css_default.guideVersion,
									children: [
										t("officialInstalledVersion"),
										": ",
										status.version ?? t("officialStatusNotInstalled"),
										" · ",
										t("officialExpectedVersion"),
										": ",
										status.expected
									]
								})
							]
						})]
					}),
					error === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: guide_module_css_default.guideError,
						role: "alert",
						children: error
					}),
					status?.error === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: guide_module_css_default.guideError,
						role: "alert",
						children: status.error
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("ol", {
						className: guide_module_css_default.steps,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
							className: guide_module_css_default.step,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: guide_module_css_default.stepNumber,
								"aria-hidden": "true",
								children: "1"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: guide_module_css_default.stepBody,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: guide_module_css_default.stepHead,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
										className: guide_module_css_default.stepTitle,
										children: t("installGuideStepInstall")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
										size: "sm",
										variant: "primary",
										disabled: !canAct,
										onClick: () => {
											runAction();
										},
										children: actionLabel
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: guide_module_css_default.stepDetail,
									children: t("installGuideStepInstallDetail")
								})]
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
							className: guide_module_css_default.step,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: guide_module_css_default.stepNumber,
								"aria-hidden": "true",
								children: "2"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: guide_module_css_default.stepBody,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: guide_module_css_default.stepHead,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("strong", {
											className: guide_module_css_default.stepTitle,
											children: t("installGuideStepActivate")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
											size: "sm",
											variant: "outline",
											disabled: !canCheck,
											onClick: () => {
												runCheck();
											},
											children: checking ? t("officialChecking") : t("officialActionRefresh")
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: guide_module_css_default.stepDetail,
										children: t("installGuideStepActivateDetail")
									}),
									checkResult === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: checkResult === "success" ? guide_module_css_default.checkSuccess : guide_module_css_default.checkError,
										role: "status",
										"aria-live": "polite",
										children: [checkResult === "success" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCheckCircleOutlineRegular, {
											size: 14,
											"aria-hidden": "true"
										}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconWarningOutlineRegular, {
											size: 14,
											"aria-hidden": "true"
										}), checkResult === "success" ? t("officialCheckedSuccess") : t("officialCheckedFailed")]
									})
								]
							})]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("details", {
						className: guide_module_css_default.manual,
						open: unavailable || targetBlocked,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("summary", {
							className: guide_module_css_default.manualSummary,
							children: t("installGuideManualToggle")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: guide_module_css_default.manualBody,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: guide_module_css_default.manualText,
								children: t("installGuideManual")
							}), navigation === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Button, {
								size: "sm",
								variant: "outline",
								onClick: () => {
									close();
									navigation.openBundle(OFFICIAL_PACKAGE);
								},
								children: t("installGuideOpenPlugins")
							})]
						})]
					})
				]
			});
		}
		//#endregion
		//#region \0dsh-css-module:src/client/install-guide/guide-entry.module.css.mjs
		var guide_entry_module_css_default = {
			"guideAction": "EgLPPq_guideAction",
			"guideDescription": "EgLPPq_guideDescription",
			"guideEntry": "EgLPPq_guideEntry",
			"guideIcon": "EgLPPq_guideIcon",
			"guideText": "EgLPPq_guideText",
			"guideTitle": "EgLPPq_guideTitle"
		};
		//#endregion
		//#region src/client/install-guide/GuideEntry.tsx
		/**
		* The installation guide card shown on the right-sidebar Start page while the
		* official plugin needs attention. It stays reachable after an earlier prompt
		* was dismissed and opens the guide dialog on click.
		* @param props - guide metadata supplied by the tab registry, plus the translator.
		* @returns the clickable guide callout.
		*/
		function InstallGuideEntry({ kind, title, description, t }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: guide_entry_module_css_default.guideEntry,
				"data-sidebar-right-guide-entry": kind,
				"aria-haspopup": "dialog",
				onClick: () => {
					officialSideChatGuide.open();
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: guide_entry_module_css_default.guideIcon,
						"aria-hidden": "true",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconQuestionOutlineRegular, { size: 20 })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: guide_entry_module_css_default.guideText,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: guide_entry_module_css_default.guideTitle,
							children: title
						}), description === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: guide_entry_module_css_default.guideDescription,
							children: description
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: guide_entry_module_css_default.guideAction,
						children: [t("installGuideEntryAction"), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconChevronRightOutlineRegular, {
							size: 14,
							"aria-hidden": "true"
						})]
					})
				]
			});
		}
		//#endregion
		//#region src/client/install-guide/health.ts
		/**
		* Classify an inspected official-plugin status.
		* @param status - result of inspecting the plugin-manager bundle and official Remote.
		* @returns the issue to prompt for, or null when no prompt is actionable.
		*/
		function officialSideChatIssue(status) {
			if (!status.manager) return status.active ? null : "manager-unavailable";
			if (status.error !== void 0) return null;
			if (!status.installed) return "missing";
			if (!officialSideChatMeetsMinimum(status)) return "outdated";
			if (!status.enabled) return "disabled";
			if (!status.active) return "pending";
			return null;
		}
		/**
		* Localized message key for prompt raised for one issue.
		* @param issue - classified official-plugin issue.
		* @returns dictionary key.
		*/
		function officialSideChatIssueMessageKey(issue) {
			switch (issue) {
				case "missing": return "installHint";
				case "outdated": return "installPromptOutdated";
				case "disabled": return "installPromptDisabled";
				case "pending": return "installPromptPending";
				case "manager-unavailable": return "installUnavailable";
			}
		}
		/** Observable classification of the latest official-plugin health check (undefined before one). */
		var OfficialSideChatHealthStore = class {
			snapshot = void 0;
			listeners = /* @__PURE__ */ new Set();
			/** Latest issue, null when the inspected state is usable, undefined before a result. */
			getSnapshot = () => this.snapshot;
			/**
			* Subscribe to health changes.
			* @param listener - change callback.
			* @returns unsubscribe.
			*/
			subscribe = (listener) => {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			};
			/**
			* Publish the latest classification.
			* @param issue - classified issue, null when usable, undefined before a result.
			*/
			set(issue) {
				if (this.snapshot === issue) return;
				this.snapshot = issue;
				for (const listener of [...this.listeners]) listener();
			}
			/** Reset for a fresh Client apply and for tests. */
			reset() {
				this.set(void 0);
			}
		};
		/** Process-wide health snapshot used by the Start-page guide-entry visibility. */
		const officialSideChatHealth = new OfficialSideChatHealthStore();
		//#endregion
		//#region src/client/install-guide/index.ts
		/** Stable overlay id for the guided official-plugin installer. */
		const GUIDE_ID = "monozx-sidechat-enhancements.install-guide";
		/** Start-page guide-card provider identity and its tab kind. */
		const GUIDE_TYPE_ID = `${PLUGIN_ID}/install-guide`;
		const GUIDE_KIND = "monozx.sidechat-install-guide";
		/** Per-issue session marker so the proactive prompt shows at most once per browser session. */
		const INSTALL_PROMPT_KEY = "sidechat-enhancements:official-install-prompt:";
		/**
		* Show a one-time top banner with the install-guide action for a detected
		* official-plugin problem. The Plugins-page status panel remains the persistent
		* entry, so an issue dismissed in this browser session stays reachable there.
		* @param t - bundle translator.
		* @param issue - detected official-plugin problem.
		* @returns nothing.
		*/
		function showInstallPrompt(t, issue) {
			const key = `${INSTALL_PROMPT_KEY}${issue}`;
			try {
				if (typeof sessionStorage !== "undefined" && sessionStorage.getItem(key) === "1") return;
				sessionStorage?.setItem(key, "1");
			} catch {}
			showInstallFeedback(t(officialSideChatIssueMessageKey(issue)), {
				label: t("installAction"),
				onClick: () => {
					dismissInstallFeedback();
					officialSideChatGuide.open();
				}
			});
		}
		/**
		* Mount the complete official-plugin installation guide feature and start
		* watching the official plugin's health. This owns every registration and
		* timer used by the guide; callers only supply the root context and translator.
		* @param ctx - Client root.
		* @param t - bundle translator.
		* @returns the disposer for the feature's timers and listeners.
		*/
		function startInstallGuideFeature(ctx, t) {
			officialSideChatHealth.reset();
			let disposed = false;
			const timers = /* @__PURE__ */ new Set();
			const schedule = (delay, run) => {
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (!disposed) run();
				}, delay);
				timers.add(timer);
			};
			ctx.effect(() => ctx.slots.inject("plugins.bundle.config", () => ctx.slots.register({
				name: "plugins.bundle.config",
				key: PLUGIN_ID,
				inject: () => ({
					ctx,
					t
				})
			}, OfficialSideChatPanel)), "side-chat: official plugin status panel");
			ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: GUIDE_ID,
				inject: () => ({
					ctx,
					t
				})
			}, OfficialSideChatGuide)), "side-chat: install guide");
			ctx.effect(() => {
				let disposeType;
				const syncGuideEntry = () => {
					const issue = officialSideChatHealth.getSnapshot();
					if (issue === null || issue === void 0) {
						disposeType?.();
						disposeType = void 0;
						return;
					}
					if (disposeType === void 0) disposeType = ctx.sidebarRightTabs.register({
						id: GUIDE_TYPE_ID,
						kind: GUIDE_KIND,
						title: () => t("installGuideOpen"),
						guide: [{
							id: "open",
							order: 45,
							title: () => t("installGuideEntryTitle"),
							description: () => t("installGuideEntryDescription")
						}]
					});
				};
				const off = officialSideChatHealth.subscribe(syncGuideEntry);
				syncGuideEntry();
				return () => {
					off();
					disposeType?.();
					disposeType = void 0;
				};
			}, "side-chat: install guide Start-page entry");
			ctx.effect(() => ctx.slots.inject("sidebar.right.tab.guide.entry", () => ctx.slots.register({
				name: "sidebar.right.tab.guide.entry",
				key: GUIDE_TYPE_ID,
				inject: () => ({ t })
			}, InstallGuideEntry)), "side-chat: install guide Start-page card");
			const syncAvailability = () => {
				if (disposed) return;
				if (hasOfficialSideChatRemote(ctx)) {
					if (officialSideChat.getSnapshot().status !== "available") officialSideChat.markAvailable();
					return;
				}
				if (officialSideChat.getSnapshot().status === "available") officialSideChat.markMissing();
			};
			let detection = 0;
			const detectOfficialIssue = async () => {
				const ticket = ++detection;
				try {
					const status = await inspectOfficialSideChat(ctx, t);
					if (disposed || ticket !== detection) return;
					const issue = officialSideChatIssue(status);
					officialSideChatHealth.set(issue);
					if (issue !== null) showInstallPrompt(t, issue);
				} catch (error) {
					ctx.logger?.warn(`side-chat: official plugin health check failed (${String(error)})`);
				}
			};
			const syncAvailabilitySoon = () => {
				syncAvailability();
				detectOfficialIssue();
				schedule(250, () => {
					syncAvailability();
					detectOfficialIssue();
				});
				schedule(1500, () => {
					syncAvailability();
					detectOfficialIssue();
				});
			};
			syncAvailability();
			ctx.effect(() => {
				const offChanged = ctx.remote.$on("plugin-manager/changed", syncAvailabilitySoon);
				const offReset = ctx.on("connection/reset", syncAvailabilitySoon);
				return () => {
					offChanged();
					offReset();
				};
			}, "side-chat: plugin manager availability events");
			schedule(1500, () => {
				syncAvailability();
				if (!hasOfficialSideChatRemote(ctx)) officialSideChat.markMissing();
				detectOfficialIssue();
			});
			return () => {
				disposed = true;
				detection += 1;
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
				cancelOfficialSideChatActivationWatch();
			};
		}
		//#endregion
		//#region \0dsh-css-module:src/client/popup-menu/popup-menu-list.module.css.mjs
		var popup_menu_list_module_css_default = {
			"editActions": "TuelXa_editActions",
			"editLine": "TuelXa_editLine",
			"editRow": "TuelXa_editRow",
			"label": "TuelXa_label",
			"listViewport": "TuelXa_listViewport",
			"menuContent": "TuelXa_menuContent",
			"renameError": "TuelXa_renameError",
			"renameField": "TuelXa_renameField",
			"renameInput": "TuelXa_renameInput",
			"row": "TuelXa_row",
			"rowAction": "TuelXa_rowAction",
			"rowActions": "TuelXa_rowActions",
			"rowIcon": "TuelXa_rowIcon",
			"rowWithActions": "TuelXa_rowWithActions"
		};
		//#endregion
		//#region src/client/popup-menu/popup-menu-list.tsx
		/** Generic inline-editable rows for a popup menu. */
		const ARROW_KEYS = /* @__PURE__ */ new Set([
			"ArrowDown",
			"ArrowUp",
			"Home",
			"End"
		]);
		function primaryMenuButtons(root) {
			return Array.from(root.querySelectorAll("button[role=\"menuitem\"]:not([data-popup-menu-action]):not(:disabled)"));
		}
		function focusableMenuItems(menu) {
			return Array.from(menu.querySelectorAll("button:not(:disabled), input:not(:disabled)")).filter((item) => item.getAttribute("aria-disabled") !== "true");
		}
		function moveMenuFocus(menu, offset) {
			const items = focusableMenuItems(menu);
			if (items.length === 0) return;
			const active = document.activeElement;
			const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
			(index < 0 ? items[offset > 0 ? 0 : items.length - 1] : items[(index + offset + items.length) % items.length])?.focus();
		}
		function RowIcon({ children }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: popup_menu_list_module_css_default.rowIcon,
				"aria-hidden": "true",
				children
			});
		}
		/**
		* Render an independently controlled list of menu rows. The host menu owns
		* opening/closing; this module supplies its scrolling window, edge fades,
		* hover/focus actions, inline editing and keyboard model.
		* @param props.rows - rows and row actions to render.
		* @returns popup-menu content, or nothing while there are no rows.
		*/
		function PopupMenuList({ rows }) {
			const [renaming, setRenaming] = (0, react.useState)(null);
			const [optimisticTitle, setOptimisticTitle] = (0, react.useState)(null);
			const [scrollEdges, setScrollEdges] = (0, react.useState)({
				top: false,
				bottom: false
			});
			const [focusRowId, setFocusRowId] = (0, react.useState)(null);
			const [hoverSuppressedRowId, setHoverSuppressedRowId] = (0, react.useState)(null);
			const contentRef = (0, react.useRef)(null);
			const listRef = (0, react.useRef)(null);
			const inputRef = (0, react.useRef)(null);
			const renamingRef = (0, react.useRef)(null);
			const savingRef = (0, react.useRef)(false);
			const syncScrollEdges = (0, react.useCallback)(() => {
				const list = listRef.current;
				if (list === null) return;
				const top = list.scrollTop > 1;
				const bottom = list.scrollTop + list.clientHeight < list.scrollHeight - 1;
				setScrollEdges((previous) => previous.top === top && previous.bottom === bottom ? previous : {
					top,
					bottom
				});
			}, []);
			(0, react.useEffect)(() => {
				syncScrollEdges();
			}, [
				renaming,
				rows,
				syncScrollEdges
			]);
			const renamingRowId = renaming?.rowId;
			(0, react.useEffect)(() => {
				if (renamingRowId === void 0) return;
				const input = inputRef.current;
				if (input === null) return;
				input.focus({ preventScroll: true });
				input.select();
			}, [renamingRowId]);
			const returnFocusToRow = (0, react.useCallback)((id) => {
				setFocusRowId(id);
			}, []);
			(0, react.useEffect)(() => {
				if (focusRowId === null) return;
				const root = contentRef.current;
				if (root !== null) {
					const primary = Array.from(root.querySelectorAll("[data-popup-menu-row]")).find((candidate) => candidate.dataset.popupMenuRow === focusRowId)?.querySelector("button[role=\"menuitem\"]:not([data-popup-menu-action])");
					if (primary !== null && primary !== void 0) (0, _deepseek_ai_dsh_client_ui_primitives_client.focusWithoutRing)(primary, { preventScroll: true });
				}
				setFocusRowId(null);
			}, [focusRowId]);
			(0, react.useEffect)(() => {
				const current = renamingRef.current;
				if (current !== null && !rows.some((row) => row.id === current.rowId)) {
					renamingRef.current = null;
					setRenaming(null);
				}
			}, [rows]);
			(0, react.useEffect)(() => {
				if (optimisticTitle === null) return;
				const row = rows.find((candidate) => candidate.id === optimisticTitle.rowId);
				if (row === void 0 || row.label !== optimisticTitle.previousLabel) setOptimisticTitle(null);
			}, [optimisticTitle, rows]);
			const cancelRenaming = (0, react.useCallback)((restoreFocus) => {
				const current = renamingRef.current;
				if (current === null) return;
				renamingRef.current = null;
				setRenaming(null);
				if (restoreFocus) returnFocusToRow(current.rowId);
			}, [returnFocusToRow]);
			const commitRenaming = (0, react.useCallback)((restoreFocus) => {
				const current = renamingRef.current;
				if (current === null || savingRef.current) return;
				const title = current.draft.trim();
				if (title === "") {
					inputRef.current?.focus();
					return;
				}
				if (title === current.initial) {
					cancelRenaming(restoreFocus);
					return;
				}
				setHoverSuppressedRowId(current.rowId);
				renamingRef.current = null;
				setRenaming(null);
				setOptimisticTitle({
					rowId: current.rowId,
					title,
					previousLabel: current.sourceLabel
				});
				if (restoreFocus) returnFocusToRow(current.rowId);
				savingRef.current = true;
				current.rename.onSave(title).then((accepted) => {
					savingRef.current = false;
					if (typeof accepted !== "string" || accepted.length === 0) return;
					setOptimisticTitle((previous) => previous !== null && previous.rowId === current.rowId && previous.title === title ? {
						...previous,
						title: accepted
					} : previous);
				}, (reason) => {
					savingRef.current = false;
					setOptimisticTitle((previous) => previous !== null && previous.rowId === current.rowId && previous.title === title ? null : previous);
					if (renamingRef.current !== null) return;
					const message = reason instanceof Error && reason.message !== "" ? reason.message : current.rename.failureMessage;
					const failed = {
						...current,
						draft: title,
						error: message
					};
					renamingRef.current = failed;
					setRenaming(failed);
				});
			}, [cancelRenaming, returnFocusToRow]);
			const beginRenaming = (row) => {
				if (row.rename === void 0 || savingRef.current) return;
				setHoverSuppressedRowId((current) => current === row.id ? null : current);
				const displayed = optimisticTitle?.rowId === row.id ? optimisticTitle.title : row.rename.initialValue;
				const next = {
					rowId: row.id,
					rename: row.rename,
					initial: displayed,
					draft: displayed,
					sourceLabel: row.label,
					error: null
				};
				renamingRef.current = next;
				setRenaming(next);
			};
			(0, react.useEffect)(() => {
				if (typeof window === "undefined") return;
				const onKeyDown = (event) => {
					if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
					const root = contentRef.current;
					if (root === null || !root.isConnected) return;
					const menu = root.closest("[role=\"menu\"]");
					if (menu === null || !(event.target instanceof Node) || !menu.contains(event.target)) return;
					if (renamingRef.current !== null) {
						if (event.key === "Escape") {
							event.preventDefault();
							event.stopImmediatePropagation();
							cancelRenaming(true);
							return;
						}
						if (event.key === "Enter" && event.target === inputRef.current) {
							event.preventDefault();
							event.stopImmediatePropagation();
							commitRenaming(true);
							return;
						}
						if (event.key === "Tab") {
							event.preventDefault();
							event.stopImmediatePropagation();
							moveMenuFocus(menu, event.shiftKey ? -1 : 1);
							return;
						}
						if (ARROW_KEYS.has(event.key)) {
							event.stopImmediatePropagation();
							if (event.target !== inputRef.current) event.preventDefault();
							return;
						}
						return;
					}
					if (event.key === "Tab") {
						event.preventDefault();
						event.stopImmediatePropagation();
						moveMenuFocus(menu, event.shiftKey ? -1 : 1);
						return;
					}
					if (!ARROW_KEYS.has(event.key)) return;
					const primary = primaryMenuButtons(root);
					if (primary.length === 0) return;
					const targetElement = event.target instanceof Element ? event.target : null;
					let index = -1;
					if (targetElement !== null) {
						index = primary.indexOf(targetElement);
						if (index < 0) {
							const row = targetElement.closest("[data-popup-menu-row]");
							if (row !== null) {
								const primaryInRow = row.querySelector("button[role=\"menuitem\"]:not([data-popup-menu-action])");
								index = primaryInRow === null ? -1 : primary.indexOf(primaryInRow);
							} else if (!root.contains(targetElement) && menu.contains(targetElement)) index = primary.length;
						}
					}
					let next;
					if (event.key === "Home") next = primary[0];
					else if (event.key === "End") next = primary[primary.length - 1];
					else {
						const step = event.key === "ArrowDown" ? 1 : -1;
						next = primary[((index < 0 ? step > 0 ? -1 : primary.length : index) + step + primary.length) % primary.length];
					}
					if (next === void 0) return;
					event.preventDefault();
					event.stopImmediatePropagation();
					next.focus();
				};
				window.addEventListener("keydown", onKeyDown, true);
				return () => window.removeEventListener("keydown", onKeyDown, true);
			}, [cancelRenaming, commitRenaming]);
			if (rows.length === 0) return null;
			const editor = renaming !== null && rows.some((row) => row.id === renaming.rowId) ? renaming : null;
			const releaseHoverSuppression = (rowId) => {
				setHoverSuppressedRowId((current) => current === rowId ? null : current);
			};
			const onEditorBlur = (event, rowId) => {
				const current = renamingRef.current;
				if (current === null || current.rowId !== rowId) return;
				const next = event.relatedTarget;
				const row = event.currentTarget.closest("[data-popup-menu-row]");
				if (next !== null && row !== null && next instanceof Node && row.contains(next)) return;
				if (current.draft.trim() === "" || current.draft.trim() === current.initial) {
					cancelRenaming(false);
					return;
				}
				commitRenaming(false);
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				ref: contentRef,
				className: popup_menu_list_module_css_default.menuContent,
				"data-popup-menu-content": true,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					ref: listRef,
					className: popup_menu_list_module_css_default.listViewport,
					"data-fade-top": scrollEdges.top ? "" : void 0,
					"data-fade-bottom": scrollEdges.bottom ? "" : void 0,
					onScroll: syncScrollEdges,
					children: rows.map((row) => {
						if (editor !== null && editor.rowId === row.id) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: `${popup_menu_list_module_css_default.row} ${popup_menu_list_module_css_default.editRow}`,
							"data-popup-menu-row": row.id,
							"data-hover-suppressed": hoverSuppressedRowId === row.id ? "" : void 0,
							onPointerEnter: () => {
								releaseHoverSuppression(row.id);
							},
							onPointerMove: () => {
								releaseHoverSuppression(row.id);
							},
							onPointerLeave: () => {
								releaseHoverSuppression(row.id);
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: popup_menu_list_module_css_default.editLine,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RowIcon, { children: row.icon }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: popup_menu_list_module_css_default.renameField,
										"data-invalid": editor.error !== null || void 0,
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											ref: inputRef,
											className: popup_menu_list_module_css_default.renameInput,
											value: editor.draft,
											"aria-label": editor.rename.fieldLabel,
											"aria-invalid": editor.error !== null || void 0,
											onChange: (event) => {
												const draft = event.currentTarget.value;
												const next = {
													...editor,
													draft,
													error: null
												};
												renamingRef.current = next;
												setRenaming(next);
											},
											onBlur: (event) => {
												onEditorBlur(event, row.id);
											}
										})
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
										className: popup_menu_list_module_css_default.editActions,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											role: "menuitem",
											className: popup_menu_list_module_css_default.rowAction,
											"aria-label": editor.rename.saveLabel,
											title: editor.rename.saveLabel,
											disabled: editor.draft.trim() === "",
											onClick: (event) => {
												event.stopPropagation();
												commitRenaming(true);
											},
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCheckOutlineRegular, {
												size: 14,
												"aria-hidden": "true"
											})
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											role: "menuitem",
											className: popup_menu_list_module_css_default.rowAction,
											"aria-label": editor.rename.cancelLabel,
											title: editor.rename.cancelLabel,
											onClick: (event) => {
												event.stopPropagation();
												cancelRenaming(true);
											},
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCloseOutlineRegular, {
												size: 14,
												"aria-hidden": "true"
											})
										})]
									})
								]
							}), editor.error !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: popup_menu_list_module_css_default.renameError,
								role: "alert",
								children: editor.error
							})]
						}, row.id);
						const displayedLabel = optimisticTitle?.rowId === row.id ? optimisticTitle.title : row.label;
						const hasActions = row.rename !== void 0 || row.actions.length > 0;
						return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: `${popup_menu_list_module_css_default.row}${hasActions ? ` ${popup_menu_list_module_css_default.rowWithActions}` : ""}`,
							"data-popup-menu-row": row.id,
							"data-hover-suppressed": hoverSuppressedRowId === row.id ? "" : void 0,
							onPointerEnter: () => {
								releaseHoverSuppression(row.id);
							},
							onPointerMove: () => {
								releaseHoverSuppression(row.id);
							},
							onPointerLeave: () => {
								releaseHoverSuppression(row.id);
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.MenuItemButton, {
								icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RowIcon, { children: row.icon }),
								onSelect: row.onSelect,
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: popup_menu_list_module_css_default.label,
									title: displayedLabel,
									"data-popup-menu-label": displayedLabel,
									children: displayedLabel
								})
							}), hasActions && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: popup_menu_list_module_css_default.rowActions,
								children: [row.rename !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									role: "menuitem",
									className: popup_menu_list_module_css_default.rowAction,
									"data-popup-menu-action": "rename",
									"aria-label": row.rename.label,
									title: row.rename.tooltip ?? row.rename.label,
									onClick: (event) => {
										event.stopPropagation();
										beginRenaming(row);
									},
									children: row.rename.icon
								}), row.actions.map((action) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									role: "menuitem",
									className: popup_menu_list_module_css_default.rowAction,
									"data-popup-menu-action": action.id,
									"aria-label": action.label,
									title: action.tooltip ?? action.label,
									onClick: (event) => {
										event.stopPropagation();
										action.onSelect();
									},
									children: action.icon
								}, action.id))]
							})]
						}, row.id);
					})
				})
			});
		}
		//#endregion
		//#region src/client/sidechat/menu-actions.ts
		/** Resolved id for the official sidechat Archive action. */
		const ARCHIVE_ACTION_ID = "sidechat.archive/archive";
		/**
		* Select the official sidechat Archive action. The official action owns its
		* running-work confirmation, tab closing and undo feedback.
		* @param ctx - Client root carrying the context-menu service.
		* @param target - captured sidechat row.
		* @returns whether the action was available and selected.
		*/
		async function archiveSideChatFromMenu(ctx, target) {
			const menus = ctx.contextMenus;
			if (menus === void 0) return false;
			const resolution = menus.resolve(target);
			try {
				await resolution.ready;
				const view = resolution.source.getSnapshot().find((candidate) => candidate.id === ARCHIVE_ACTION_ID && candidate.disabled !== true);
				if (view === void 0) {
					resolution.dispose();
					return false;
				}
				resolution.select(view.id);
				return true;
			} catch (error) {
				resolution.dispose();
				throw error;
			}
		}
		//#endregion
		//#region src/client/sidechat/activity-model.ts
		/** Interactive request kinds DSH presents as attention-needed on a Session row. */
		const SIDECHAT_WAITING_KINDS = /* @__PURE__ */ new Set([
			"approval",
			"plan-review",
			"question"
		]);
		const EMPTY_ACTIVITY_SNAPSHOT = {
			sessionStates: /* @__PURE__ */ new Map(),
			rows: /* @__PURE__ */ new Map(),
			addTab: /* @__PURE__ */ new Map(),
			visible: /* @__PURE__ */ new Set()
		};
		const ACTIVITY_RANK = {
			idle: 0,
			done: 1,
			error: 2,
			ongoing: 3,
			warning: 4
		};
		const DOT_RANK = {
			idle: 0,
			done: 1,
			error: 2,
			ongoing: 3
		};
		const WAITING_RANK = {
			question: 1,
			"plan-review": 2,
			approval: 3
		};
		const SIDECHAT_ADDRESS$1 = "dsh-resource://sidechat/session/";
		/**
		* Stable key for one sidebar tab selection.
		* @param sessionId - owning On-screen Session.
		* @param tabId - tab identity within that Session.
		* @returns a map key.
		*/
		function activityTabKey(sessionId, tabId) {
			return `${sessionId}\u0000${tabId}`;
		}
		/**
		* Extract the child Session identity from a side-chat resource address.
		* @param contentId - sidebar tab resource address.
		* @returns the child Session id, or undefined for a foreign/malformed address.
		*/
		function activitySideChatId(contentId) {
			if (!contentId.startsWith(SIDECHAT_ADDRESS$1)) return void 0;
			const encoded = contentId.slice(32);
			if (encoded === "" || /[/?#]/u.test(encoded)) return void 0;
			try {
				return decodeURIComponent(encoded);
			} catch {
				return;
			}
		}
		/** Resolve the pending-interaction kind this UI presents as attention-needed. */
		function activityWaitingKindOf(status) {
			const kind = status?.pendingInteraction?.kind;
			return typeof kind === "string" && SIDECHAT_WAITING_KINDS.has(kind) ? kind : void 0;
		}
		function pickWaitingKind(current, candidate) {
			if (candidate === void 0) return current;
			if (current === void 0) return candidate;
			return WAITING_RANK[candidate] > WAITING_RANK[current] ? candidate : current;
		}
		function dotStateOf(status, fallbackRunning, hideUnread) {
			if (activityWaitingKindOf(status) !== void 0) return "idle";
			if ((status?.running ?? fallbackRunning) === true) return "ongoing";
			if (status?.completionUnread === true && !hideUnread) return status.completionFailed === true ? "error" : "done";
			return "idle";
		}
		/** Combine dot states with loading higher priority than either unread dot. */
		function combineActivityDotStates(states) {
			let result = "idle";
			for (const state of states) if (DOT_RANK[state] > DOT_RANK[result]) result = state;
			return result;
		}
		/**
		* Resolve one Session's displayed state with the same precedence as the
		* official workspace row: interaction, live activity, failure, unread success.
		* @param status - official Session status, when the service has an entry.
		* @param fallbackRunning - Session-list running flag used before status arrives.
		* @param hideUnread - suppress a reminder for a message already visible to the user.
		* @returns the state that should be rendered.
		*/
		function activityStateOf(status, fallbackRunning, hideUnread = false) {
			if (activityWaitingKindOf(status) !== void 0) return "warning";
			return dotStateOf(status, fallbackRunning, hideUnread);
		}
		/**
		* Combine several displayed states using the official row precedence.
		* @param states - states of a Session's side chats.
		* @returns the highest-precedence state, or idle when there are none.
		*/
		function combineActivityStates(states) {
			let result = "idle";
			for (const state of states) if (ACTIVITY_RANK[state] > ACTIVITY_RANK[result]) result = state;
			return result;
		}
		/**
		* Identify side chats selected in a visible right-sidebar tab of the on-screen Session.
		* @param openTabs - right-sidebar tab inventory.
		* @param visibleTabs - keys of tabs selected in a visible pane.
		* @param mountedSessionId - Session currently shown in the main column.
		* @returns the visible side-chat Session ids.
		*/
		function visibleActivitySideChats(openTabs, visibleTabs, mountedSessionId) {
			const visible = /* @__PURE__ */ new Set();
			if (mountedSessionId === void 0) return visible;
			for (const tab of openTabs) {
				if (tab.kind !== "sidechat" || tab.sessionId !== mountedSessionId) continue;
				if (!visibleTabs.has(activityTabKey(tab.sessionId, tab.tabId))) continue;
				const child = activitySideChatId(tab.contentId);
				if (child !== void 0) visible.add(child);
			}
			return visible;
		}
		/**
		* Build all indicator maps from one set of service snapshots.
		* @param input - Session, reading, archive, open-tab and visibility snapshots.
		* @returns the aggregated state used by all three surfaces.
		*/
		function buildActivitySnapshot(input) {
			const archived = new Set(input.archived);
			const suppressed = input.suppressedUnread ?? /* @__PURE__ */ new Set();
			const openSideChats = /* @__PURE__ */ new Set();
			for (const tab of input.openTabs) {
				if (tab.kind !== "sidechat") continue;
				const child = activitySideChatId(tab.contentId);
				if (child !== void 0) openSideChats.add(child);
			}
			const visible = visibleActivitySideChats(input.openTabs, input.visibleTabs, input.mountedSessionId);
			const hiddenUnread = (id) => {
				const status = input.statuses.get(id);
				return suppressed.has(id) && status?.completionUnread === true && status.running !== true;
			};
			const effectiveStatuses = /* @__PURE__ */ new Map();
			for (const id of /* @__PURE__ */ new Set([...input.statuses.keys(), ...Object.keys(input.sessions.byId)])) {
				const status = input.statuses.get(id);
				effectiveStatuses.set(id, hiddenUnread(id) ? {
					...status,
					completionUnread: false,
					completionFailed: false
				} : status);
			}
			const sessionIds = /* @__PURE__ */ new Set([
				...Object.keys(input.sessions.byId),
				...input.statuses.keys(),
				...Object.keys(input.sessions.projectionsBySession)
			]);
			const sessionStates = /* @__PURE__ */ new Map();
			for (const id of sessionIds) sessionStates.set(id, activityStateOf(effectiveStatuses.get(id), input.sessions.byId[id]?.running === true, visible.has(id)));
			const rows = /* @__PURE__ */ new Map();
			const addTab = /* @__PURE__ */ new Map();
			for (const id of sessionIds) {
				const status = effectiveStatuses.get(id);
				const own = sessionStates.get(id) ?? "idle";
				const ownDot = dotStateOf(status, input.sessions.byId[id]?.running === true, false);
				let hint = activityWaitingKindOf(status);
				const ids = input.sessions.projectionsBySession[id]?.values?.sideConversations ?? [];
				const all = [];
				const childDots = [];
				const closed = [];
				for (const child of ids) {
					if (archived.has(child)) continue;
					const childStatus = effectiveStatuses.get(child);
					const childRunning = input.sessions.byId[child]?.running === true;
					const state = sessionStates.get(child) ?? activityStateOf(childStatus, childRunning, visible.has(child));
					all.push(state);
					childDots.push(dotStateOf(childStatus, childRunning, visible.has(child)));
					hint = pickWaitingKind(hint, activityWaitingKindOf(childStatus));
					if (!openSideChats.has(child)) closed.push(state);
				}
				if (own !== "idle" || ids.length > 0) rows.set(id, {
					own,
					sidechats: combineActivityStates(all),
					dot: combineActivityDotStates([ownDot, ...childDots]),
					hint
				});
				if (ids.length > 0) addTab.set(id, combineActivityStates(closed));
			}
			return {
				sessionStates,
				rows,
				addTab,
				visible
			};
		}
		/** Whether two activity snapshots would render identically. */
		function sameActivitySnapshot(left, right) {
			if (left === right) return true;
			if (left.visible.size !== right.visible.size) return false;
			for (const id of left.visible) if (!right.visible.has(id)) return false;
			if (!sameMap(left.sessionStates, right.sessionStates)) return false;
			if (left.rows.size !== right.rows.size) return false;
			for (const [id, row] of left.rows) {
				const other = right.rows.get(id);
				if (other === void 0 || other.own !== row.own || other.sidechats !== row.sidechats || other.dot !== row.dot || other.hint !== row.hint) return false;
			}
			return sameMap(left.addTab, right.addTab);
		}
		function sameMap(left, right) {
			if (left.size !== right.size) return false;
			for (const [key, value] of left) if (right.get(key) !== value) return false;
			return true;
		}
		//#endregion
		//#region src/client/sidechat/rename.ts
		/**
		* Rename one side conversation through the official `session/rename` Remote.
		* @param ctx - Client root carrying the Remote.
		* @param sessionId - side conversation to rename.
		* @param title - trimmed title text; the Host normalizes the accepted title.
		* @returns the accepted title.
		*/
		async function renameSideChat(ctx, sessionId, title) {
			const result = await ctx.remote.session.rename({
				sessionId,
				title
			});
			if (!result.ok) throw result.error;
			return result.value.title;
		}
		//#endregion
		//#region \0dsh-css-module:src/client/sidechat/add-tab-menu.module.css.mjs
		var add_tab_menu_module_css_default = {
			"injectedAddTab": "mseE9a_injectedAddTab",
			"menuList": "mseE9a_menuList"
		};
		//#endregion
		//#region src/client/sidechat/add-tab-menu.tsx
		/**
		* Closed side-conversation rows for the right-sidebar add-tab menu.
		*
		* @upstream-gap sidechat-closed-history-menu — see upstream-ledger/sidechat-closed-history-menu.yaml.
		*/
		/** Address prefix used by the official sidechat resource provider. */
		const SIDECHAT_ADDRESS = "dsh-resource://sidechat/session/";
		/**
		* Canonical resource address for one side-conversation child.
		* @param childId - sidechat Session identity.
		* @returns its `dsh-resource://` address.
		*/
		function sideChatAddress(childId) {
			return `${SIDECHAT_ADDRESS}${encodeURIComponent(childId)}`;
		}
		const NO_SIDECHATS = [];
		/**
		* Select the closed, unarchived side conversations of one source Session,
		* newest first. Shared by the renderer and by the plus-button trigger so both
		* decide from the same live snapshots.
		* @param sessionId - source Session that owns the side conversations.
		* @param sessions - Session list snapshot with projections and summaries.
		* @param archivedSessionIds - Globally archived Session identities.
		* @param openTabs - Open sidebar tab inventory.
		* @returns rows eligible for the add-tab popup, newest first.
		*/
		function closedSideChatSummaries(sessionId, sessions, archivedSessionIds, openTabs) {
			const ids = sessions.projectionsBySession[sessionId]?.values.sideConversations ?? NO_SIDECHATS;
			const openContents = new Set(openTabs.filter((tab) => tab.sessionId === sessionId && tab.kind === "sidechat").map((tab) => tab.contentId));
			return ids.flatMap((id) => {
				const summary = sessions.byId[id];
				if (summary === void 0) return [];
				return [{
					id,
					title: summary.displayTitle,
					persistedTitle: summary.title ?? "",
					updatedAt: summary.updatedAt,
					running: summary.running
				}];
			}).filter((entry) => !archivedSessionIds.includes(entry.id) && !openContents.has(sideChatAddress(entry.id))).sort((left, right) => right.updatedAt - left.updatedAt);
		}
		function sideChatMenuTarget(entry) {
			return {
				kind: "sidechat",
				value: {
					sessionId: entry.id,
					title: entry.persistedTitle,
					displayTitle: entry.title
				}
			};
		}
		/**
		* Resolve the leading icon state used by a sidechat tab title, for a menu row.
		* @param status - the Session's live status, when loaded.
		* @param running - the Session list's running flag, as a fallback.
		* @returns warning for a pending interaction, ongoing while running, done/error
		* for an unread completion, else idle.
		*/
		function sideChatIconState(status, running) {
			if (status?.pendingInteraction !== void 0 && SIDECHAT_WAITING_KINDS.has(status.pendingInteraction.kind)) return "warning";
			if (status?.running ?? running) return "ongoing";
			if (status?.completionUnread === true) return status.completionFailed === true ? "error" : "done";
			return "idle";
		}
		function SideChatGlyph({ state }) {
			return state === "idle" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconQueueOutlineRegular, { size: 14 }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.StateDot, { state });
		}
		/**
		* List closed, unarchived side conversations of the current main conversation
		* as editable popup-menu rows. The popup chrome and inline editing live in the
		* reusable popup-menu module; this adapter supplies sidechat data and actions.
		* @param props - session identity, owner callbacks and the root context.
		* @returns menu rows, or nothing when every side conversation is open or archived.
		*/
		function SideChatAddTabMenu({ ctx, sessionId, dismiss, useSessions, useWorkspaces, useSessionStatus, t }) {
			const sessions = useSessions((list) => list);
			const archivedSessionIds = useWorkspaces((state) => state.archivedSessionIds);
			const statuses = useSessionStatus((snapshot) => snapshot);
			const sidebar = ctx.sidebarRight;
			const closed = closedSideChatSummaries(sessionId, sessions, archivedSessionIds, (0, react.useSyncExternalStore)(sidebar.openTabs.subscribe, sidebar.openTabs.getSnapshot));
			(0, react.useEffect)(() => {
				if (closed.length === 0) dismiss();
			}, [closed.length, dismiss]);
			if (closed.length === 0) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PopupMenuList, { rows: closed.map((entry) => {
				const target = sideChatMenuTarget(entry);
				const iconState = sideChatIconState(statuses.get(entry.id), entry.running);
				return {
					id: entry.id,
					label: entry.title,
					icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SideChatGlyph, { state: iconState }),
					onSelect: () => {
						dismiss();
						ctx.sidebarRight.openResourceIn(sessionId, sideChatAddress(entry.id), { kind: "sidechat" });
					},
					actions: [{
						id: "archive",
						label: `${t("archiveSideChat")}: ${entry.title}`,
						tooltip: t("archiveSideChat"),
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconArchiveOutlineRegular, {
							size: 14,
							"aria-hidden": "true"
						}),
						onSelect: () => {
							archiveSideChatFromMenu(ctx, target).then((selected) => {
								if (!selected) ctx.logger?.warn("sidechat-enhancements: sidechat Archive action unavailable");
							}, (error) => {
								ctx.logger?.warn(`sidechat-enhancements: sidechat Archive action failed (${String(error)})`);
							});
						}
					}],
					rename: {
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconEditOutlineRegular, {
							size: 14,
							"aria-hidden": "true"
						}),
						label: `${t("renameSideChat")}: ${entry.title}`,
						tooltip: t("renameSideChat"),
						fieldLabel: t("renameSideChatField"),
						saveLabel: t("saveSideChatRename"),
						cancelLabel: t("cancelSideChatRename"),
						failureMessage: t("renameSideChatFailed"),
						initialValue: entry.title,
						onSave: (title) => renameSideChat(ctx, entry.id, title)
					}
				};
			}) });
		}
		//#endregion
		//#region src/client/sidechat/closed-history-menu.tsx
		/**
		* Overlay replacement for the side-chat add-tab actions slot (absent in
		* DSH 0.3.0-rc.2).
		*
		* The 0.3.0-rc2 right sidebar renders the plus control (`data-dockkit-add-tab`)
		* and opens the guide tab directly. This feature intercepts that control in the
		* capture phase and opens an anchored popup with the closed side conversations
		* of the surrounding right-sidebar Session. With no closed side conversations
		* the click is left alone, so the shipped guide still opens normally.
		*/
		/** Locale namespace owned by this feature so its copy registers independently. */
		const CLOSED_HISTORY_NS = "sideChatClosedHistory";
		/** Compass glyph matching the Start-page tab mark. */
		function StartGlyph() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "14",
				height: "14",
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14Z",
					stroke: "currentColor"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M10.6101 5.39014L8.99014 8.99014L5.39014 10.6101L7.01014 7.01014L10.6101 5.39014Z",
					fill: "currentColor"
				})]
			});
		}
		const INJECTED_ADD_TAB_ATTRIBUTE = "data-monozx-injected-add-tab";
		const STRIP_SELECTOR = "[data-dockkit-strip]";
		const SESSION_OWNER_SELECTOR = "[data-sidebar-right-session]";
		const ADD_TAB_ATTRIBUTE = "data-dockkit-add-tab";
		const STRIP_FILL_ATTRIBUTE = "data-dockkit-strip-fill";
		/** Tiny observable store shared by the click capture and the overlay entry. */
		var ClosedHistoryMenuStore = class {
			snapshot;
			serial = 0;
			listeners = /* @__PURE__ */ new Set();
			getSnapshot = () => this.snapshot;
			subscribe = (listener) => {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			};
			open(sessionId, paneId, anchor, showStart = true) {
				this.serial += 1;
				this.snapshot = {
					serial: this.serial,
					sessionId,
					paneId,
					anchor,
					showStart
				};
				this.emit();
			}
			close() {
				if (this.snapshot === void 0) return;
				this.snapshot = void 0;
				this.emit();
			}
			emit() {
				for (const listener of [...this.listeners]) listener();
			}
		};
		/** Process-wide popup state; one sidebar can show one menu at a time. */
		const closedHistoryMenu = new ClosedHistoryMenuStore();
		function closedHistoryAddTarget(ctx, add) {
			const sessionId = add.closest(SESSION_OWNER_SELECTOR)?.getAttribute("data-sidebar-right-session");
			if (sessionId === null || sessionId === void 0 || sessionId === "") return void 0;
			const services = ctx;
			const sessions = services.sessions;
			const workspaces = services.workspaces;
			const sidebar = services.sidebarRight;
			if (sessions === void 0 || workspaces === void 0 || sidebar === void 0) return void 0;
			const closed = closedSideChatSummaries(sessionId, sessions.list.getSnapshot(), workspaces.list.getSnapshot().archivedSessionIds, sidebar.openTabs.getSnapshot());
			if (closed.length === 0) return void 0;
			return {
				add,
				sessionId,
				paneId: add.getAttribute(ADD_TAB_ATTRIBUTE) ?? "",
				showStart: !add.hasAttribute(INJECTED_ADD_TAB_ATTRIBUTE),
				closed
			};
		}
		function consumeEvent(event) {
			event.preventDefault();
			event.stopPropagation();
			event.stopImmediatePropagation?.();
		}
		/**
		* Decide whether an event targets a right-sidebar add control with closed
		* sidechats. When it does, prevent the shipped guide open and open our popup
		* instead. With exactly one closed sidechat and no Start footer to offer, a
		* plain click reopens that sidechat directly; Shift+click still opens the
		* management menu. Exported separately so it is testable without a browser.
		* @param ctx - feature context carrying the sidebar/session services.
		* @param event - click event captured on the document.
		* @returns true when the event was consumed by the closed-history menu.
		*/
		function interceptClosedHistoryAddClick(ctx, event) {
			if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey) return false;
			const target = event.target;
			if (target === null || typeof target !== "object" || typeof target.closest !== "function") return false;
			const add = target.closest("[data-dockkit-add-tab]");
			if (add === null) return false;
			if (closedHistoryMenu.getSnapshot()?.anchor === add) {
				consumeEvent(event);
				closedHistoryMenu.close();
				return true;
			}
			const targetInfo = closedHistoryAddTarget(ctx, add);
			if (targetInfo === void 0) return false;
			consumeEvent(event);
			if (!event.shiftKey && !targetInfo.showStart && targetInfo.closed.length === 1) {
				ctx.sidebarRight.openResourceIn(targetInfo.sessionId, sideChatAddress(targetInfo.closed[0].id), { kind: "sidechat" });
				return true;
			}
			closedHistoryMenu.open(targetInfo.sessionId, targetInfo.paneId, add, targetInfo.showStart);
			return true;
		}
		/**
		* Right-click on an add control opens the management menu even when a plain
		* click would directly reopen the single closed sidechat.
		* @param ctx - feature context carrying the sidebar/session services.
		* @param event - contextmenu event captured on the document.
		* @returns true when the event opened our management menu.
		*/
		function interceptClosedHistoryAddContextMenu(ctx, event) {
			if (event.defaultPrevented) return false;
			const target = event.target;
			if (target === null || typeof target !== "object" || typeof target.closest !== "function") return false;
			const add = target.closest("[data-dockkit-add-tab]");
			if (add === null) return false;
			const targetInfo = closedHistoryAddTarget(ctx, add);
			if (targetInfo === void 0) return false;
			consumeEvent(event);
			closedHistoryMenu.open(targetInfo.sessionId, targetInfo.paneId, add, targetInfo.showStart);
			return true;
		}
		/**
		* Ensure every pane with closed, unarchived sidechats has an add control.
		* DSH hides its own control when the pane already holds the Start guide; in
		* that case insert our matching plus button just before the strip filler.
		* When the host control is present (pane without Start) ours is removed, and
		* when no closed sidechat remains every injected control is removed.
		*/
		function syncInjectedAddButtons(ctx, t) {
			if (typeof document === "undefined") return;
			const services = ctx;
			const sessions = services.sessions;
			const workspaces = services.workspaces;
			const sidebar = services.sidebarRight;
			const strips = [...document.querySelectorAll(STRIP_SELECTOR)];
			if (sessions === void 0 || workspaces === void 0 || sidebar === void 0) {
				for (const strip of strips) strip.querySelector(`:scope > [${INJECTED_ADD_TAB_ATTRIBUTE}]`)?.remove();
				return;
			}
			const sessionSnapshot = sessions.list.getSnapshot();
			const archived = workspaces.list.getSnapshot().archivedSessionIds;
			const openTabs = sidebar.openTabs.getSnapshot();
			const closedCache = /* @__PURE__ */ new Map();
			for (const strip of strips) {
				const sessionId = strip.closest(SESSION_OWNER_SELECTOR)?.getAttribute("data-sidebar-right-session");
				const children = [...strip.children];
				const hostAdd = children.find((child) => child.hasAttribute(ADD_TAB_ATTRIBUTE) && !child.hasAttribute(INJECTED_ADD_TAB_ATTRIBUTE));
				const injected = children.find((child) => child.hasAttribute(INJECTED_ADD_TAB_ATTRIBUTE));
				let closed = [];
				if (sessionId !== null && sessionId !== void 0 && sessionId !== "" && hostAdd === void 0) {
					let cached = closedCache.get(sessionId);
					if (cached === void 0) {
						cached = closedSideChatSummaries(sessionId, sessionSnapshot, archived, openTabs);
						closedCache.set(sessionId, cached);
					}
					closed = cached;
				}
				if (hostAdd !== void 0 || closed.length === 0) {
					injected?.remove();
					continue;
				}
				const label = closed.length === 1 ? `${t("openSideChatAction")}: ${closed[0].title}` : t("newTabAction");
				if (injected !== void 0) {
					if (injected.getAttribute("aria-label") !== label) {
						injected.setAttribute("aria-label", label);
						injected.setAttribute("title", label);
					}
					continue;
				}
				const fill = children.find((child) => child.hasAttribute(STRIP_FILL_ATTRIBUTE));
				if (fill === void 0) continue;
				const button = document.createElement("button");
				button.type = "button";
				button.className = add_tab_menu_module_css_default.injectedAddTab;
				button.setAttribute("aria-label", label);
				button.setAttribute("title", label);
				button.setAttribute(INJECTED_ADD_TAB_ATTRIBUTE, "");
				button.setAttribute(ADD_TAB_ATTRIBUTE, strip.getAttribute("data-dockkit-strip") ?? "");
				button.innerHTML = "<svg width=\"14\" height=\"14\" viewBox=\"0 0 16 16\" fill=\"none\" aria-hidden=\"true\"><path d=\"M8 3.25V12.75M3.25 8H12.75\" stroke=\"currentColor\" stroke-width=\"1.35\" stroke-linecap=\"round\"/></svg>";
				fill.parentNode?.insertBefore(button, fill);
			}
		}
		/**
		* Render the anchored closed-history popup when the plus trigger opened it.
		* `Menu` owns outside-click/Escape dismissal, focus restoration and portal
		* positioning; the actual row list is the shared inline-editable component.
		* @param props - overlay runtime hooks and the injected feature context.
		* @returns the menu while open, otherwise null.
		*/
		function ClosedHistoryMenuOverlay(props) {
			const open = (0, react.useSyncExternalStore)(closedHistoryMenu.subscribe, closedHistoryMenu.getSnapshot);
			const anchorRef = (0, react.useRef)(null);
			anchorRef.current = open?.anchor ?? null;
			const close = (0, react.useCallback)(() => {
				closedHistoryMenu.close();
			}, []);
			if (open === void 0) return null;
			const openStart = () => {
				close();
				props.ctx.sidebarRight.openTabIn(open.sessionId, "guide", {
					paneId: open.paneId,
					revealIfOpened: false
				});
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.Menu, {
				open: true,
				anchor: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { "aria-hidden": "true" }),
				anchorRef,
				portal: true,
				align: "end",
				side: "bottom",
				autoFocus: true,
				listClassName: add_tab_menu_module_css_default.menuList,
				footer: open.showStart ? [{
					id: "start",
					label: props.t("startPageAction"),
					icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(StartGlyph, {})
				}] : void 0,
				onSelect: (id) => {
					if (id === "start") openStart();
				},
				onClose: close,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SideChatAddTabMenu, {
					...props,
					ctx: props.ctx,
					t: props.t,
					sessionId: open.sessionId,
					dismiss: close
				})
			}, open.serial);
		}
		/**
		* Register the overlay component and the capture-phase plus-button trigger.
		* @param ctx - client root with sidebarRight, sessions, workspaces and slots.
		* @param t - closed-history translator.
		*/
		function installClosedHistoryMenu(ctx, t) {
			ctx.effect(() => {
				if (typeof document === "undefined") return () => {};
				let active = true;
				let scheduled = false;
				const scheduleSync = () => {
					if (scheduled || !active) return;
					scheduled = true;
					queueMicrotask(() => {
						scheduled = false;
						if (!active) return;
						try {
							syncInjectedAddButtons(ctx, t);
						} catch (error) {
							ctx.logger?.warn(`sidechat-enhancements: closed-history add control failed (${String(error)})`);
						}
					});
				};
				const onClick = (event) => {
					try {
						interceptClosedHistoryAddClick(ctx, event);
					} catch (error) {
						ctx.logger?.warn(`sidechat-enhancements: closed-history menu trigger failed (${String(error)})`);
					}
				};
				const onContextMenu = (event) => {
					try {
						interceptClosedHistoryAddContextMenu(ctx, event);
					} catch (error) {
						ctx.logger?.warn(`sidechat-enhancements: closed-history context menu failed (${String(error)})`);
					}
				};
				document.addEventListener("click", onClick, true);
				document.addEventListener("contextmenu", onContextMenu, true);
				const services = ctx;
				const unsubscribes = [
					services.sessions?.list.subscribe(scheduleSync),
					services.workspaces?.list.subscribe(scheduleSync),
					services.sidebarRight?.openTabs.subscribe(scheduleSync)
				].filter((dispose) => dispose !== void 0);
				const observer = typeof MutationObserver === "undefined" || document.body === null ? void 0 : new MutationObserver(scheduleSync);
				observer?.observe(document.body, {
					subtree: true,
					childList: true,
					attributes: true,
					attributeFilter: [
						ADD_TAB_ATTRIBUTE,
						"data-dockkit-strip",
						"data-sidebar-right-session"
					]
				});
				syncInjectedAddButtons(ctx, t);
				return () => {
					active = false;
					document.removeEventListener("click", onClick, true);
					document.removeEventListener("contextmenu", onContextMenu, true);
					observer?.disconnect();
					for (const unsubscribe of unsubscribes) unsubscribe();
					for (const button of document.querySelectorAll(`[${INJECTED_ADD_TAB_ATTRIBUTE}]`)) button.remove();
					closedHistoryMenu.close();
				};
			}, "side-chat: closed sidechat plus menu trigger");
			ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: "monozx-sidechat-enhancements.closed-history-menu",
				inject: () => ({
					ctx,
					t
				})
			}, ClosedHistoryMenuOverlay)), "side-chat: closed sidechat plus menu overlay");
		}
		//#endregion
		//#region \0dsh-css-module:src/client/sidechat/activity.module.css.mjs
		var activity_module_css_default = {
			"leadingMark": "e60zPW_leadingMark",
			"rowHint": "e60zPW_rowHint",
			"sidechat-activity-spin": "e60zPW_sidechat-activity-spin",
			"sidechat-row-spin": "e60zPW_sidechat-row-spin",
			"titleIcon": "e60zPW_titleIcon",
			"visuallyHidden": "e60zPW_visuallyHidden"
		};
		//#endregion
		//#region src/client/sidechat/activity.ts
		/** Locale keys for the aggregate marks on a Session row and the add-tab trigger. */
		const ACTIVITY_LABEL_KEYS = {
			warning: "activityWaiting",
			ongoing: "activityRunning",
			error: "activityFailed",
			done: "activityUnread"
		};
		/** Locale keys for the single leading dot of a left-sidebar Session row. */
		const ACTIVITY_ROW_LABEL_KEYS = {
			ongoing: "activityRunning",
			error: "activityFailed",
			done: "activityUnread"
		};
		/** Locale keys for the compact attention hint to the right of a row title. */
		const ACTIVITY_HINT_KEYS = {
			approval: "activityApproval",
			"plan-review": "activityPlanReview",
			question: "activityAnswer"
		};
		/** Locale keys for the title of one side-chat tab. */
		const ACTIVITY_TAB_LABEL_KEYS = {
			warning: "activityWaiting",
			ongoing: "activityRunning",
			error: "activityTabFailed",
			done: "activityTabUnread"
		};
		/** Observable snapshot source consumed by the row and tab-title React entries. */
		var SidechatActivityStore = class {
			snapshot = EMPTY_ACTIVITY_SNAPSHOT;
			listeners = /* @__PURE__ */ new Set();
			getSnapshot = () => this.snapshot;
			subscribe = (listener) => {
				this.listeners.add(listener);
				return () => {
					this.listeners.delete(listener);
				};
			};
			/** Replace the snapshot only when the rendered facts changed. */
			setSnapshot(next) {
				if (sameActivitySnapshot(this.snapshot, next)) return;
				this.snapshot = next;
				for (const listener of [...this.listeners]) listener();
			}
		};
		const HINT_ATTRIBUTE = "data-sidechat-row-hint";
		const OVERRIDE_ATTRIBUTE = "data-sidechat-row-override";
		const MAX_MARK_ATTEMPTS = 5;
		/**
		* Install the shared status store and return it for slot entries.
		* @param ctx - Client root with the DSH status and right-sidebar services.
		* @param t - translator for the bundle's UI dictionary.
		* @returns the store used by the row, tab-title and add-tab indicators.
		*/
		function installSidechatActivity(ctx, t) {
			const store = new SidechatActivityStore();
			const services = ctx;
			ctx.effect(() => {
				const sessions = services.sessions?.list;
				const workspaces = services.workspaces?.list;
				const sidebar = services.sidebarRight;
				const statusService = services.uiSession?.sessionStatus;
				if (sessions === void 0 || workspaces === void 0 || sidebar === void 0 || statusService === void 0 || typeof document === "undefined") return () => {};
				let active = true;
				let scheduled = false;
				let timer;
				let retryTimer;
				const marking = /* @__PURE__ */ new Set();
				const markFailures = /* @__PURE__ */ new Map();
				const suppressedUnread = /* @__PURE__ */ new Set();
				let baselineCaptured = false;
				const originalDescriptions = /* @__PURE__ */ new WeakMap();
				const leadingOriginals = /* @__PURE__ */ new WeakMap();
				const syncAddTabMarkers = (snapshot) => {
					for (const control of document.querySelectorAll("[data-dockkit-add-tab]")) {
						const source = control.closest("[data-sidebar-right-session]")?.getAttribute("data-sidebar-right-session");
						const state = source === null || source === void 0 ? "idle" : snapshot.addTab.get(source) ?? "idle";
						if (state === "idle") {
							control.removeAttribute("data-sidechat-activity");
							const original = originalDescriptions.get(control);
							if (original !== void 0) {
								if (original === null) control.removeAttribute("aria-description");
								else control.setAttribute("aria-description", original);
								originalDescriptions.delete(control);
							}
							continue;
						}
						control.setAttribute("data-sidechat-activity", state);
						if (!originalDescriptions.has(control)) originalDescriptions.set(control, control.getAttribute("aria-description"));
						control.setAttribute("aria-description", t(ACTIVITY_LABEL_KEYS[state]));
					}
				};
				const restoreLeading = (span) => {
					const original = leadingOriginals.get(span);
					if (original === void 0) return;
					for (const [name, value] of [
						["role", original.role],
						["aria-label", original.ariaLabel],
						["title", original.title]
					]) if (value === null) span.removeAttribute(name);
					else span.setAttribute(name, value);
					span.removeAttribute(OVERRIDE_ATTRIBUTE);
					leadingOriginals.delete(span);
				};
				const applyLeading = (row, state, archived) => {
					const leading = row.firstElementChild;
					if (!(leading instanceof HTMLElement)) return;
					if (!(!archived && state !== void 0 && state.own !== "idle" && state.own !== state.dot)) {
						restoreLeading(leading);
						return;
					}
					if (!leadingOriginals.has(leading)) leadingOriginals.set(leading, {
						role: leading.getAttribute("role"),
						ariaLabel: leading.getAttribute("aria-label"),
						title: leading.getAttribute("title")
					});
					leading.setAttribute(OVERRIDE_ATTRIBUTE, state.dot);
					if (state.dot === "idle") {
						leading.removeAttribute("role");
						leading.removeAttribute("aria-label");
						leading.removeAttribute("title");
					} else {
						const label = t(ACTIVITY_ROW_LABEL_KEYS[state.dot]);
						leading.setAttribute("role", "img");
						leading.setAttribute("aria-label", label);
						leading.setAttribute("title", label);
					}
				};
				const syncRowIndicators = (snapshot, archived) => {
					for (const row of document.querySelectorAll("[data-row-key^=\"session:\"]")) {
						const id = (row.getAttribute("data-row-key") ?? "").slice(8);
						const state = snapshot.rows.get(id);
						const rowArchived = archived.has(id);
						applyLeading(row, state, rowArchived);
						let hint;
						for (const child of Array.from(row.children)) if (child instanceof HTMLElement && child.hasAttribute(HINT_ATTRIBUTE)) {
							hint = child;
							break;
						}
						const kind = rowArchived ? void 0 : state?.hint;
						if (kind === void 0) {
							hint?.remove();
							continue;
						}
						if (hint === void 0) {
							const title = row.firstElementChild?.nextElementSibling;
							if (!(title instanceof HTMLElement)) continue;
							hint = row.ownerDocument.createElement("span");
							hint.className = activity_module_css_default.rowHint;
							hint.setAttribute(HINT_ATTRIBUTE, "");
							row.insertBefore(hint, title.nextSibling);
						}
						const text = t(ACTIVITY_HINT_KEYS[kind]);
						if (hint.textContent !== text) hint.textContent = text;
						hint.setAttribute("data-sidechat-waiting", kind);
						hint.setAttribute("title", text);
					}
				};
				const scheduleRetry = (failures) => {
					if (retryTimer !== void 0) return;
					const delay = Math.min(250 * 2 ** Math.max(0, failures - 1), 8e3);
					retryTimer = setTimeout(() => {
						retryTimer = void 0;
						if (active) schedule();
					}, delay);
				};
				const acknowledgeVisible = (snapshot) => {
					const mark = statusService.mark;
					if (mark === void 0) return;
					const statuses = statusService.getSnapshot();
					for (const [id] of markFailures) if (!snapshot.visible.has(id) || statuses.get(id)?.completionUnread !== true) markFailures.delete(id);
					if (snapshot.visible.size === 0) return;
					for (const id of snapshot.visible) {
						if (statuses.get(id)?.completionUnread !== true || marking.has(id)) continue;
						marking.add(id);
						Promise.resolve().then(() => mark.call(statusService, id, false)).then(() => {
							markFailures.delete(id);
						}).catch((error) => {
							if (!active) return;
							const failures = (markFailures.get(id) ?? 0) + 1;
							markFailures.set(id, failures);
							if (failures === 1 || failures === MAX_MARK_ATTEMPTS) ctx.logger.warn(`dsh-sidechat-enhancements: sidechat read acknowledgement failed: ${String(error)}`);
							if (failures < MAX_MARK_ATTEMPTS) scheduleRetry(failures);
						}).finally(() => {
							marking.delete(id);
						});
					}
				};
				const sync = () => {
					if (!active) return;
					const sessionsSnapshot = sessions.getSnapshot();
					const archived = workspaces.getSnapshot().archivedSessionIds;
					const statuses = statusService.getSnapshot();
					const openTabs = sidebar.openTabs?.getSnapshot() ?? [];
					const mounted = sidebar.mounted?.getSnapshot();
					const visibleTabs = visibleActivityTabKeys(openTabs, mounted, mounted !== void 0 && sidebar.isExpanded?.() === true ? sidebar.active?.() : void 0);
					const ready = statusService.readingReady?.getSnapshot?.() ?? true;
					for (const id of [...suppressedUnread]) {
						const status = statuses.get(id);
						if (status === void 0 || status.completionUnread !== true || status.running === true) suppressedUnread.delete(id);
					}
					const listReady = sessionsSnapshot.phase === void 0 || sessionsSnapshot.phase === "ready";
					if (!baselineCaptured && ready && listReady) {
						baselineCaptured = true;
						const children = /* @__PURE__ */ new Set();
						for (const [id, row] of Object.entries(sessionsSnapshot.byId)) if (row?.origin === "side") children.add(id);
						for (const projection of Object.values(sessionsSnapshot.projectionsBySession)) for (const child of projection?.values?.sideConversations ?? []) children.add(child);
						for (const child of children) {
							const status = statuses.get(child);
							if (status?.completionUnread === true && status.running !== true) suppressedUnread.add(child);
						}
					}
					const next = buildActivitySnapshot({
						sessions: sessionsSnapshot,
						archived,
						statuses,
						openTabs,
						visibleTabs,
						mountedSessionId: mounted,
						suppressedUnread
					});
					store.setSnapshot(next);
					syncRowIndicators(next, new Set(archived));
					syncAddTabMarkers(next);
					acknowledgeVisible(next);
				};
				const schedule = () => {
					if (!active || scheduled) return;
					scheduled = true;
					const run = () => {
						scheduled = false;
						timer = void 0;
						if (active) sync();
					};
					if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
					else timer = setTimeout(run, 0);
				};
				const pointerListener = () => {
					schedule();
				};
				const offSessions = sessions.subscribe(schedule);
				const offWorkspaces = workspaces.subscribe(schedule);
				const offTabs = sidebar.openTabs?.subscribe(schedule) ?? (() => {});
				const offMounted = sidebar.mounted?.subscribe(schedule) ?? (() => {});
				const offStatus = statusService.subscribe(schedule);
				const offReady = statusService.readingReady?.subscribe?.(schedule) ?? (() => {});
				document.addEventListener("click", pointerListener, true);
				document.addEventListener("keydown", pointerListener, true);
				document.addEventListener("focusin", pointerListener, true);
				window.addEventListener("focus", pointerListener);
				window.addEventListener("blur", pointerListener);
				document.addEventListener("visibilitychange", pointerListener);
				const observer = typeof MutationObserver === "undefined" || document.body === null ? void 0 : new MutationObserver(schedule);
				observer?.observe(document.body, {
					subtree: true,
					childList: true,
					attributes: true,
					attributeFilter: [
						"aria-selected",
						"data-dockkit-pane-active",
						"data-dockkit-float-active",
						"data-dockkit-tab",
						"hidden"
					]
				});
				sync();
				return () => {
					active = false;
					if (timer !== void 0) clearTimeout(timer);
					if (retryTimer !== void 0) clearTimeout(retryTimer);
					offSessions();
					offWorkspaces();
					offTabs();
					offMounted();
					offStatus();
					offReady();
					document.removeEventListener("click", pointerListener, true);
					document.removeEventListener("keydown", pointerListener, true);
					document.removeEventListener("focusin", pointerListener, true);
					window.removeEventListener("focus", pointerListener);
					window.removeEventListener("blur", pointerListener);
					document.removeEventListener("visibilitychange", pointerListener);
					observer?.disconnect();
					for (const control of document.querySelectorAll("[data-dockkit-add-tab]")) {
						control.removeAttribute("data-sidechat-activity");
						const original = originalDescriptions.get(control);
						if (original === void 0) continue;
						if (original === null) control.removeAttribute("aria-description");
						else control.setAttribute("aria-description", original);
					}
					for (const hint of document.querySelectorAll(`[${HINT_ATTRIBUTE}]`)) hint.remove();
					for (const leading of document.querySelectorAll(`[${OVERRIDE_ATTRIBUTE}]`)) restoreLeading(leading);
					store.setSnapshot(EMPTY_ACTIVITY_SNAPSHOT);
				};
			}, "sidechat activity: status aggregation");
			return store;
		}
		function cssEscape(value) {
			if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
			return value.replace(/["\\]/gu, "\\$&");
		}
		/**
		* Read which side-chat tabs are selected in a visible right-sidebar pane.
		* The pinned DSH 0.3.0-rc.2 dock keeps its selected tab on `aria-selected` and
		* exposes both the Session owner and the tab identity as data attributes.
		* When the structural service is available, its active tab is used as a
		* fallback for runtimes whose dock DOM differs.
		* @param openTabs - inventory of tabs open in the right sidebar.
		* @param mountedSessionId - main-column Session currently on screen.
		* @param activeTab - active right-sidebar tab from `sidebarRight.active()`, when exposed.
		* @returns keys accepted by {@link buildActivitySnapshot}.
		*/
		function visibleActivityTabKeys(openTabs, mountedSessionId, activeTab) {
			const visible = /* @__PURE__ */ new Set();
			if (typeof document === "undefined" || typeof window === "undefined" || mountedSessionId === void 0) return visible;
			if (document.visibilityState !== void 0 && document.visibilityState !== "visible") return visible;
			if (typeof document.hasFocus === "function" && !document.hasFocus()) return visible;
			const owners = document.querySelectorAll(`[data-sidebar-right-session="${cssEscape(mountedSessionId)}"]`);
			if (owners.length > 0) for (const tab of openTabs) {
				if (tab.kind !== "sidechat" || tab.sessionId !== mountedSessionId) continue;
				let selectedVisible = false;
				for (const owner of owners) {
					for (const chip of owner.querySelectorAll(`[data-dockkit-tab="${cssEscape(tab.tabId)}"]`)) {
						if (chip.getAttribute("aria-selected") !== "true") continue;
						const rect = chip.getBoundingClientRect();
						if (rect.width <= 0 || rect.height <= 0) continue;
						if (rect.bottom <= 0 || rect.right <= 0) continue;
						if (rect.top >= window.innerHeight || rect.left >= window.innerWidth) continue;
						selectedVisible = true;
						break;
					}
					if (selectedVisible) break;
				}
				if (selectedVisible) visible.add(activityTabKey(tab.sessionId, tab.tabId));
			}
			if (activeTab?.kind === "sidechat" && typeof activeTab.contentId === "string") {
				const child = activitySideChatId(activeTab.contentId);
				if (child !== void 0) {
					for (const tab of openTabs) if (tab.kind === "sidechat" && tab.sessionId === mountedSessionId && activitySideChatId(tab.contentId) === child) visible.add(activityTabKey(tab.sessionId, tab.tabId));
				}
			}
			return visible;
		}
		//#endregion
		//#region src/client/sidechat/activity-ui.tsx
		/** Left-sidebar row marks and the side-chat tab title with unread state. */
		/** Locale namespace owned by the activity indicators. */
		const ACTIVITY_NS = "sideChatActivity";
		function stateLabel(state, keys, t) {
			return state === "idle" ? void 0 : t(keys[state]);
		}
		function StatusMark({ state, label, className }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className,
				role: "img",
				"aria-label": label,
				title: label,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.StateDot, { state })
			});
		}
		/**
		* Side-chat aggregate mark in the leading status cell of a main Session row.
		* The official row only mounts this seat while its own state is idle.
		* @param props - Session id, shared status store and translator.
		* @returns a state mark, or null when no side chat has something to show.
		*/
		function SidechatRowLeadingMark({ sessionId, store, t }) {
			const state = (0, react.useSyncExternalStore)(store.subscribe, store.getSnapshot).rows.get(sessionId)?.dot ?? "idle";
			const label = stateLabel(state, ACTIVITY_ROW_LABEL_KEYS, t);
			if (state === "idle" || label === void 0) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(StatusMark, {
				state,
				label,
				className: activity_module_css_default.leadingMark
			});
		}
		/**
		* Replacement title for official side-chat tabs: warning, ongoing, unread
		* success and unread failure are all visible in the tab's leading 16px box.
		* It shadows the rc.2 keyed title slot for the `sidechat` tab kind only.
		* @param props - tab info, Session list selector, shared status store and translator.
		* @returns tab mark, title and screen-reader status.
		*/
		function SidechatTabTitleWithActivity({ useTabInfo, useSessions, store, t }) {
			const { tab } = useTabInfo();
			const id = activitySideChatId(tab.contentId);
			const title = useSessions((value) => id === void 0 ? void 0 : value.byId[id]?.displayTitle) ?? t("sidechatFallbackTitle");
			const snapshot = (0, react.useSyncExternalStore)(store.subscribe, store.getSnapshot);
			const state = id === void 0 ? "idle" : snapshot.sessionStates.get(id) ?? "idle";
			const label = stateLabel(state, ACTIVITY_TAB_LABEL_KEYS, t);
			const icon = state === "idle" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconQueueOutlineRegular, { size: 16 }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.StateDot, { state });
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: activity_module_css_default.titleIcon,
					"aria-hidden": "true",
					children: icon
				}),
				title,
				label === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: activity_module_css_default.visuallyHidden,
					children: label
				})
			] });
		}
		/**
		* Register the shared activity store and all three indicator surfaces.
		* @param ctx - Client root with the rc.2 sidebar, Session, status and slot services.
		* @param t - translator bound to the activity dictionary.
		*/
		function startSidechatActivity(ctx, t) {
			let started = false;
			const start = (scope) => {
				if (started) return;
				const status = scope.uiSession?.sessionStatus;
				if (status === void 0 || typeof status.getSnapshot !== "function" || typeof status.subscribe !== "function") return;
				started = true;
				const store = installSidechatActivity(scope, t);
				scope.effect(() => scope.slots.inject("sidebar.session.row.leading", () => scope.slots.register({
					name: "sidebar.session.row.leading",
					id: "monozx-sidechat-enhancements.activity-leading",
					order: 20,
					inject: () => ({
						store,
						t
					})
				}, SidechatRowLeadingMark)), "sidechat activity: sidebar row leading mark");
				for (const key of ["@deepseek-ai/dsh-client-ui-sidechat", "sidechat"]) scope.effect(() => scope.slots.inject("sidebar.right.pane.tab.title", () => scope.slots.register({
					name: "sidebar.right.pane.tab.title",
					key,
					priority: -1,
					inject: () => ({
						store,
						t
					})
				}, SidechatTabTitleWithActivity)), `sidechat activity: ${key} tab title`);
			};
			const inject = ctx.inject;
			if (typeof inject === "function") {
				inject(["uiSession", "uiSession.sessionStatus"], start);
				inject(["uiSession", "uiSession:sessionStatus"], start);
			} else start(ctx);
		}
		//#endregion
		//#region src/client/mounts.ts
		/**
		* Mount the install guide panel with its own localized copy scope.
		* @compat-feature install-guide
		*/
		function mountInstallGuide(ctx) {
			for (const [locale, dictionary] of Object.entries(dictionaries)) ctx.effect(() => ctx.locale.register(NS, locale, dictionary), `dsh-sidechat-enhancements: ${locale} copy`);
			const disposeGuide = startInstallGuideFeature(ctx, ctx.locale.bind(NS));
			ctx.effect(() => disposeGuide, "dsh-sidechat-enhancements: install guide lifecycle");
		}
		/**
		* Mount the right-sidebar plus-button closed-history popup with its own copy
		* scope, so it works even when the install-guide feature is unavailable.
		* @compat-feature closed-history
		*/
		function mountClosedHistory(ctx) {
			for (const [locale, dictionary] of Object.entries(dictionaries)) ctx.effect(() => ctx.locale.register(CLOSED_HISTORY_NS, locale, dictionary), `dsh-sidechat-enhancements: closed-history ${locale} copy`);
			installClosedHistoryMenu(ctx, ctx.locale.bind(CLOSED_HISTORY_NS));
		}
		/**
		* Mount side-chat status on the left Session rows, side-chat tabs and the
		* right-sidebar add-tab trigger, with its own copy scope.
		* @compat-feature activity
		*/
		function mountSidechatActivity(ctx) {
			for (const [locale, dictionary] of Object.entries(dictionaries)) ctx.effect(() => ctx.locale.register(ACTIVITY_NS, locale, dictionary), `dsh-sidechat-enhancements: activity ${locale} copy`);
			startSidechatActivity(ctx, ctx.locale.bind(ACTIVITY_NS));
		}
		/** The store shared by the notice controller and the notice host. */
		const dshWarningDismissalStore = createWarningDismissalStore({ storageKey: "sidechat-enhancements:dsh-warning-dismissal" });
		/** Read the current dismissal record. */
		function readDshWarningDismissal(storage) {
			return dshWarningDismissalStore.read(storage);
		}
		/** Persist the user's dismissal. */
		function dismissDshWarning(identity, dismissedAt = Date.now(), storage) {
			dshWarningDismissalStore.dismiss(identity, dismissedAt, storage);
		}
		/** Remove the persisted dismissal record. */
		function clearDshWarningDismissal(storage) {
			dshWarningDismissalStore.clear(storage);
		}
		//#endregion
		//#region src/client/notices/dev-tools.ts
		/** Development-only console helpers for inspecting and resetting the warning dismissal. */
		/** globalThis property installed by development builds of this bundle. */
		const SIDECHAT_DEV_TOOLS_GLOBAL = "__dshSidechatDev";
		/** Whether this build includes the manual testing helpers. */
		function isSidechatDevToolsEnabled() {
			return false;
		}
		/**
		* Install the console helpers for the lifetime of the bundle. A production
		* build is a no-op; an in-page replacement restores any previous owner.
		* @returns disposer that removes exactly the helpers this call installed.
		*/
		function installSidechatDevTools() {
			if (!isSidechatDevToolsEnabled()) return () => {};
			const carrier = globalThis;
			const previous = carrier[SIDECHAT_DEV_TOOLS_GLOBAL];
			const tools = {
				getWarningDismissal: () => readDshWarningDismissal(),
				clearWarningDismissal: () => {
					clearDshWarningDismissal();
				}
			};
			carrier[SIDECHAT_DEV_TOOLS_GLOBAL] = tools;
			return () => {
				if (carrier["__dshSidechatDev"] !== tools) return;
				if (previous === void 0) delete carrier[SIDECHAT_DEV_TOOLS_GLOBAL];
				else carrier[SIDECHAT_DEV_TOOLS_GLOBAL] = previous;
			};
		}
		//#endregion
		//#region src/client/notices/NoticeHost.tsx
		/** Package badge for notices that describe this bundle or its updates. */
		function noticePlugin(notice) {
			return notice.id.startsWith("dsh-version:") || notice.id.startsWith("compat:") || notice.id.startsWith("self-update:") || notice.id.startsWith("self-update-failed:") ? SELF_PACKAGE : void 0;
		}
		/**
		* Render sidechat's notice stack through the shared generic host.
		* @param props - translator and Plugins-page navigation callback.
		* @returns the notice overlay while notices are present.
		*/
		function NoticeHost({ t, openPlugin }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(NoticeHost$1, {
				center: noticeCenter,
				t,
				pluginOf: noticePlugin,
				onPluginClick: openPlugin === void 0 ? void 0 : () => {
					openPlugin();
				},
				onDismiss: (notice) => {
					const dshVersion = dshVersionFromNoticeId(notice.id);
					if (dshVersion !== void 0) dismissDshWarning({
						dshVersion,
						pluginVersion: SELF_VERSION
					});
				}
			});
		}
		//#endregion
		//#region src/client/notices/index.tsx
		/** Locale namespace owned by the bundle notices. */
		const NOTICES_NS = "sideChatNotices";
		/** Copy for every bundle notice. */
		const NOTICE_COPY = noticeDictionaries;
		/**
		* Bind the shared update/compat notice policy to sidechat's package identity,
		* support policy, compat store and storage keys.
		* @param ctx - Client context carrying the modules service.
		* @param t - notice translator.
		* @returns disposer for subscriptions, timers and emitted notices.
		*/
		function startNoticeSources(ctx, t) {
			return startPluginUpdateNotices({
				ctx,
				center: noticeCenter,
				t,
				packageName: SELF_PACKAGE,
				installedVersion: SELF_VERSION,
				support: {
					supportedRange: SUPPORTED_DSH_RANGE,
					baseline: DSH_BASELINE
				},
				compatStatus,
				dismissal: dshWarningDismissalStore,
				receipts: updateReceiptStore,
				versionPriority: NOTICE_PRIORITY.version,
				compatPriority: NOTICE_PRIORITY.compat,
				compatExcludeFeatures: ["notices"]
			});
		}
		/**
		* Register the localized copy, the single notice overlay host and the notice
		* sources for the bundle.
		* @compat-feature notices
		*/
		function mountNotices(ctx) {
			for (const [locale, dictionary] of Object.entries(NOTICE_COPY)) ctx.effect(() => ctx.locale.register(NOTICES_NS, locale, dictionary), `dsh-sidechat-enhancements: notice copy ${locale}`);
			const t = ctx.locale.bind(NOTICES_NS);
			ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: "monozx-sidechat-enhancements.notices",
				inject: () => ({
					t,
					openPlugin: () => {
						ctx.get("pluginNavigation")?.openBundle?.(SELF_PACKAGE);
					}
				})
			}, NoticeHost)), "dsh-sidechat-enhancements: notice host");
			ctx.effect(() => installSidechatDevTools(), "dsh-sidechat-enhancements: development tools");
			ctx.effect(() => startNoticeSources(ctx, t), "dsh-sidechat-enhancements: notice sources");
			ctx.effect(() => () => {
				noticeCenter.clear();
			}, "dsh-sidechat-enhancements: notice center cleanup");
		}
		//#endregion
		//#region src/client/sidechat-shortcut-setting.ts
		const SIDECHAT_COMMAND_ID = "sidechat.new";
		const REPLACEMENT_BINDING = {
			code: "Semicolon",
			modifiers: ["primary", "shift"]
		};
		/**
		* Whether a normalized binding is the official Option+Command+S default.
		* @param binding - current catalog binding.
		* @returns true for KeyS with Alt+Meta and no other modifier.
		*/
		function isBrokenDefault(binding) {
			return binding.code === "KeyS" && binding.secondCode === void 0 && binding.modifiers.length === 2 && binding.modifiers.includes("alt") && binding.modifiers.includes("meta");
		}
		/**
		* Install the shortcut migration for DSH Web on macOS.
		* @compat-feature shortcut
		* @param ctx - Client root carrying the shortcut service.
		*/
		function installSidechatShortcutSetting(ctx) {
			const shortcuts = ctx.shortcuts;
			if (shortcuts === void 0 || shortcuts.runtime !== "web" || shortcuts.platform !== "macos") return;
			let applying = false;
			let disposed = false;
			ctx.effect(() => {
				const sync = () => {
					if (disposed || applying) return;
					const config = shortcuts.config.getSnapshot();
					if (config.status !== "ready") return;
					const entry = shortcuts.catalog.getSnapshot().find((candidate) => candidate.id === SIDECHAT_COMMAND_ID);
					if (entry === void 0 || entry.modified || entry.issue !== null || entry.conflicts.length > 0) return;
					const binding = entry.binding;
					if (binding === null || binding === void 0 || !isBrokenDefault(binding)) return;
					const desired = shortcuts.describeBinding(REPLACEMENT_BINDING);
					if (desired.binding === null || desired.issue !== null || desired.conflicts.length > 0) return;
					applying = true;
					shortcuts.edit({
						type: "set",
						id: SIDECHAT_COMMAND_ID,
						binding: REPLACEMENT_BINDING
					}, config.revision).then((result) => {
						applying = false;
						if (disposed) return;
						if (result.status === "saved") return;
						if (result.status === "stale") {
							sync();
							return;
						}
						ctx.logger.warn(`dsh-sidechat-enhancements: could not change the Side conversation shortcut (${result.status})`);
					}).catch((error) => {
						applying = false;
						if (!disposed) ctx.logger.warn(`dsh-sidechat-enhancements: shortcut edit failed (${String(error)})`);
					});
				};
				const offCatalog = shortcuts.catalog.subscribe(sync);
				const offConfig = shortcuts.config.subscribe(sync);
				sync();
				return () => {
					disposed = true;
					offCatalog();
					offConfig();
				};
			}, "side-chat: Command+Shift+; side conversation shortcut");
		}
		//#endregion
		//#region src/client/compat.client.ts
		const compat = defineCompat({ features: {
			"install-guide": {
				policy: "optional",
				mount: mountInstallGuide,
				requires: [
					"remote",
					"slots",
					"locale",
					"sidebarRightTabs"
				]
			},
			"shortcut": {
				policy: "optional",
				mount: installSidechatShortcutSetting,
				requires: ["shortcuts"],
				capabilities: { "required": {
					"shortcuts.config": ["getSnapshot", "subscribe"],
					"shortcuts.catalog": ["getSnapshot", "subscribe"]
				} }
			},
			"closed-history": {
				policy: "optional",
				mount: mountClosedHistory,
				requires: [
					"remote",
					"remote.session",
					"slots",
					"locale",
					"sidebarRight",
					"sessions",
					"workspaces",
					"contextMenus"
				],
				capabilities: { "required": { "sidebarRight": ["openResourceIn", "openTabIn"] } }
			},
			"activity": {
				policy: "optional",
				mount: mountSidechatActivity,
				requires: [
					"slots",
					"locale",
					"sidebarRight",
					"sessions",
					"workspaces",
					"uiSession"
				],
				capabilities: {
					"required": {
						"sidebarRight.mounted": ["getSnapshot", "subscribe"],
						"uiSession.sessionStatus": ["getSnapshot", "subscribe"]
					},
					"optional": {
						"uiSession.sessionStatus": ["mark"],
						"uiSession.sessionStatus.readingReady": ["getSnapshot", "subscribe"],
						"sidebarRight": ["isExpanded", "active"]
					}
				}
			},
			"notices": {
				policy: "optional",
				mount: mountNotices,
				requires: ["slots", "locale"]
			}
		} });
		//#endregion
		//#region src/client/index.ts
		/** No optional service is required for this bundle to start. */
		const inject = [];
		/**
		* Mount each Client-side feature through the compatibility gate.
		* @param ctx - Client root.
		* @returns a disposer for the feature scopes.
		*/
		function apply$1(ctx) {
			return runCompat(ctx, compat, { status: compatStatus });
		}
		//#endregion
		//#region .cache/dsh-compat-entry/client/index.ts
		function apply(ctx, config) {
			if (typeof apply$1 !== "function") throw new TypeError("dsh-compat: plugin entry has no named apply export");
			return apply$1(wrapDshContext(ctx), config);
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
	meta: () => ({ stylesheets: {
		"src/client/install-guide/panel.module.css": { text: () => ".r2hSOW_configPage{gap:28px;min-width:0;display:grid}.r2hSOW_officialPanel{gap:12px;min-width:0;font-size:13px;display:grid}.r2hSOW_officialHeader{grid-template-columns:minmax(0,1fr) auto;align-items:flex-start;gap:16px;display:grid}.r2hSOW_officialTitleGroup{gap:2px;min-width:0;display:grid}.r2hSOW_officialPanel h3{margin:0;font-size:14px;font-weight:600}.r2hSOW_officialPanel p{color:var(--dsw-alias-label-secondary);margin:4px 0 0;line-height:1.6}.r2hSOW_officialPackage{color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:11px;font-weight:400;line-height:18px}.r2hSOW_officialCheckArea{flex-wrap:wrap;flex:none;justify-content:flex-end;align-items:center;gap:8px 12px;display:flex}.r2hSOW_officialCheckSuccess,.r2hSOW_officialCheckError{align-items:center;gap:4px;font-size:12px;line-height:18px;display:inline-flex}.r2hSOW_officialCheckSuccess{color:var(--dsw-alias-state-success-primary)}.r2hSOW_officialCheckError{color:var(--dsw-alias-state-error-primary)}.r2hSOW_officialCard{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);min-width:0}.r2hSOW_officialCard>*+*{border-top:.5px solid var(--dsw-alias-border-l3)}.r2hSOW_officialRow{box-sizing:border-box;flex-wrap:wrap;align-items:center;gap:12px;min-height:64px;padding:16px;display:flex}.r2hSOW_officialRowMain{flex:1;gap:2px;min-width:140px;display:grid}.r2hSOW_officialLabel{color:var(--dsw-alias-label-primary);font-weight:500}.r2hSOW_officialValue{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.r2hSOW_officialState,.r2hSOW_officialStateOn{color:var(--dsw-alias-label-secondary)}.r2hSOW_officialStateOn{color:var(--dsw-alias-state-success-primary)}.r2hSOW_officialError{padding:12px 16px;color:var(--dsw-alias-state-error-primary)!important;margin:0!important}@media (width<=560px){.r2hSOW_officialHeader{grid-template-columns:minmax(0,1fr)}}" },
		"src/client/install-guide/guide.module.css": { text: () => ".e-cn3q_guideDialog.e-cn3q_guideDialog{width:min(500px,100%)}.e-cn3q_guideStatus{background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);align-items:flex-start;gap:10px;padding:12px;font-size:12px;line-height:18px;display:flex}.e-cn3q_guideStatusReady{background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, var(--dsw-alias-border-l3))}.e-cn3q_guideStatusIcon{width:22px;height:22px;color:var(--dsw-alias-state-warn-primary);flex:none;justify-content:center;align-items:center;display:inline-flex}.e-cn3q_guideStatusReady .e-cn3q_guideStatusIcon{color:var(--dsw-alias-state-success-primary)}.e-cn3q_guideStatusText{flex-direction:column;gap:3px;min-width:0;display:flex}.e-cn3q_guideStatusText strong{font-size:13px;font-weight:500}.e-cn3q_guideStatusReady .e-cn3q_guideStatusText strong{color:var(--dsw-alias-state-success-primary)}.e-cn3q_guideStatusLabel{color:var(--dsw-alias-label-tertiary)}.e-cn3q_guideVersion{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.e-cn3q_guideError{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;margin:8px 0 0;font-size:12px;line-height:18px}.e-cn3q_steps{gap:12px;margin:16px 0 0;padding:0;list-style:none;display:grid}.e-cn3q_step{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);align-items:flex-start;gap:10px;padding:12px;display:flex}.e-cn3q_stepNumber{background:var(--dsw-alias-bg-layer-1);width:22px;height:22px;color:var(--dsw-alias-label-secondary);border-radius:50%;flex:none;justify-content:center;align-items:center;font-size:11px;line-height:22px;display:inline-flex}.e-cn3q_stepBody{flex:1;min-width:0}.e-cn3q_stepHead{flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;display:flex}.e-cn3q_stepTitle{flex:160px;font-size:13px;font-weight:500;line-height:22px;display:block}.e-cn3q_stepDetail{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)!important;margin:3px 0 0!important}.e-cn3q_checkSuccess,.e-cn3q_checkError{align-items:center;gap:4px;margin-top:6px;font-size:12px;line-height:18px;display:inline-flex}.e-cn3q_checkSuccess{color:var(--dsw-alias-state-success-primary)}.e-cn3q_checkError{color:var(--dsw-alias-state-error-primary)}.e-cn3q_readyActions{justify-content:flex-end;margin-top:16px;display:flex}.e-cn3q_manual{border-top:.5px solid var(--dsw-alias-border-l3);margin-top:14px;padding-top:10px;font-size:12px;line-height:1.55}.e-cn3q_manualSummary{color:var(--dsw-alias-label-secondary);cursor:pointer}.e-cn3q_manualBody{flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:10px;margin-top:8px;display:flex}.e-cn3q_manualText{flex:260px;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-tertiary)!important;margin:0!important}" },
		"src/client/install-guide/guide-entry.module.css": { text: () => ".EgLPPq_guideEntry{box-sizing:border-box;width:100%;min-height:56px;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, var(--dsw-alias-bg-layer-1));border:.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, var(--dsw-alias-border-l3));border-radius:var(--dsl-guide-entry-radius,var(--dsw-radius-xl));cursor:pointer;align-items:center;gap:14px;padding:14px 20px;display:flex}.EgLPPq_guideEntry:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}.EgLPPq_guideAction{border:.5px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-primary);white-space:nowrap;background:var(--dsw-alias-bg-base);border-radius:999px;flex:none;align-items:center;gap:1px;padding:3px 7px 3px 10px;font-size:11px;line-height:18px;display:inline-flex}@media (hover:hover){.EgLPPq_guideEntry:hover{background:var(--dsw-alias-interactive-bg-hover)}}.EgLPPq_guideIcon{width:26px;height:26px;color:var(--dsw-alias-state-warn-primary);flex:none;justify-content:center;align-items:center;display:flex}.EgLPPq_guideText{flex-direction:column;flex:1;gap:3px;min-width:0;display:flex}.EgLPPq_guideTitle{white-space:nowrap;text-overflow:ellipsis;font-size:14px;font-weight:500;line-height:1.4;overflow:hidden}.EgLPPq_guideDescription{color:var(--dsw-alias-label-tertiary);white-space:nowrap;text-overflow:ellipsis;font-size:11px;line-height:1.4;overflow:hidden}" },
		"src/client/popup-menu/popup-menu-list.module.css": { text: () => ".TuelXa_menuContent{flex-direction:column;min-width:0;display:flex}.TuelXa_listViewport{max-height:calc(5 * var(--dsh-menu-row-height,34px));overscroll-behavior:contain;scrollbar-gutter:stable;--dsh-scrollbar-width:4px;--dsh-scrollbar-track-margin:4px;overflow-y:auto}.TuelXa_listViewport[data-fade-top]:not([data-fade-bottom]){-webkit-mask-image:linear-gradient(#0000,#000 14px);mask-image:linear-gradient(#0000,#000 14px)}.TuelXa_listViewport[data-fade-bottom]:not([data-fade-top]){-webkit-mask-image:linear-gradient(#000 calc(100% - 14px),#0000);mask-image:linear-gradient(#000 calc(100% - 14px),#0000)}.TuelXa_listViewport[data-fade-top][data-fade-bottom]{-webkit-mask-image:linear-gradient(#0000,#000 14px calc(100% - 14px),#0000);mask-image:linear-gradient(#0000,#000 14px calc(100% - 14px),#0000)}.TuelXa_row{position:relative}.TuelXa_rowWithActions{padding-right:64px}.TuelXa_rowIcon{flex:none;justify-content:center;align-items:center;width:14px;height:14px;display:inline-flex}.TuelXa_rowActions{z-index:1;opacity:0;pointer-events:none;gap:2px;padding:0 2px;transition:opacity .1s;display:flex;position:absolute;top:50%;right:4px;transform:translateY(-50%)}.TuelXa_rowActions:hover,.TuelXa_rowActions:focus-within{opacity:1;pointer-events:auto}.TuelXa_row:hover,.TuelXa_row:has(.TuelXa_rowActions:focus-within){background:var(--dsw-alias-interactive-bg-hover-solid);border-radius:var(--dsw-radius-md)}.TuelXa_row:hover button[role=menuitem]:not([data-popup-menu-action]):hover{background:0 0}.TuelXa_row[data-hover-suppressed]:hover{background:0 0}.TuelXa_row[data-hover-suppressed] .TuelXa_rowActions{opacity:0;pointer-events:none}.TuelXa_row button[role=menuitem][data-dsh-automatic-focus]:focus-visible:not(:hover){background:0 0}.TuelXa_rowAction{width:26px;height:26px;color:var(--dsw-alias-label-secondary);border-radius:var(--dsw-radius-sm);cursor:pointer;background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.TuelXa_rowAction>svg{pointer-events:none}.TuelXa_rowAction:hover,.TuelXa_rowAction:focus-visible{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}.TuelXa_rowAction:disabled{opacity:.4;cursor:default}@media (hover:hover){.TuelXa_rowActions{pointer-events:auto}}@media (hover:none){.TuelXa_rowActions{opacity:1;pointer-events:auto}}.TuelXa_label{text-overflow:ellipsis;white-space:nowrap;min-width:0;max-width:100%;display:block;overflow:hidden}.TuelXa_editRow{background:var(--dsw-alias-interactive-bg-hover-solid);border-radius:var(--dsw-radius-md)}.TuelXa_editLine{box-sizing:border-box;min-height:var(--dsh-menu-row-height,34px);align-items:center;gap:6px;padding:4px 4px 4px 8px;display:flex}.TuelXa_renameField{flex:auto;align-items:center;min-width:0;height:20px;display:flex;position:relative}.TuelXa_renameField:before{z-index:0;content:\"\";background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);pointer-events:none;position:absolute;inset:-3px -4px}.TuelXa_renameField:focus-within:before{border-color:var(--dsw-alias-border-l4)}.TuelXa_renameField[data-invalid]:before{border-color:var(--dsw-alias-state-error-primary)}.TuelXa_renameInput{cursor:text;z-index:1;box-sizing:border-box;width:100%;min-width:0;height:20px;color:var(--dsw-alias-label-primary);font:inherit;background:0 0;border:0;outline:none;flex:auto;padding:0;font-size:13px;line-height:20px;position:relative}.TuelXa_editActions{flex:none;gap:2px;display:flex}.TuelXa_renameError{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;padding:0 8px 5px 30px;font-size:12px;line-height:17px}" },
		"src/client/sidechat/add-tab-menu.module.css": { text: () => ".mseE9a_menuList{width:min(236px,100vw - 24px);max-width:min(236px,100vw - 24px)}.mseE9a_injectedAddTab{width:28px;height:28px;color:var(--dsw-alias-label-secondary);border-radius:var(--dsw-radius-sm);cursor:pointer;background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;line-height:1;display:flex}.mseE9a_injectedAddTab>svg{pointer-events:none}@media (hover:hover){.mseE9a_injectedAddTab:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}}.mseE9a_injectedAddTab:focus-visible{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover);outline:none}" },
		"src/client/sidechat/activity.module.css": { text: () => ".e60zPW_titleIcon{flex-shrink:0;justify-content:center;align-items:center;width:16px;height:16px;display:inline-flex}.e60zPW_visuallyHidden{clip:rect(0, 0, 0, 0);white-space:nowrap;border:0;width:1px;height:1px;margin:-1px;padding:0;position:absolute;overflow:hidden}.e60zPW_leadingMark{flex:none;justify-content:center;align-items:center;width:16px;height:20px;display:inline-flex}[data-sidechat-row-override]>*{display:none!important}[data-sidechat-row-override=done]:before,[data-sidechat-row-override=error]:before{content:\"\";background:var(--dsw-alias-state-success-primary);border-radius:50%;width:6px;height:6px;display:block}[data-sidechat-row-override=error]:before{background:var(--dsw-alias-state-error-primary)}[data-sidechat-row-override=ongoing]:before{content:\"\";box-sizing:border-box;border:1.5px solid var(--dsw-alias-label-tertiary);border-top-color:var(--dsw-alias-label-primary);border-radius:50%;width:12px;height:12px;animation:1.2s linear infinite e60zPW_sidechat-row-spin;display:block}@keyframes e60zPW_sidechat-row-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){[data-sidechat-row-override=ongoing]:before{animation:none}}.e60zPW_rowHint{background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);height:18px;color:var(--dsw-alias-state-warn-primary);white-space:nowrap;pointer-events:none;border-radius:999px;flex:none;align-items:center;margin:0 6px 0 -6px;padding:0 6px;font-size:11px;font-weight:500;line-height:16px;display:inline-flex}[data-dockkit-add-tab][data-sidechat-activity]{position:relative}[data-dockkit-add-tab][data-sidechat-activity]:after{content:\"\";box-sizing:border-box;pointer-events:none;background:var(--dsw-alias-state-success-primary,#22c55e);width:7px;height:7px;box-shadow:0 0 0 1.5px var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base,#fff));border-radius:50%;position:absolute;top:3px;right:3px}[data-dockkit-add-tab][data-sidechat-activity=warning]:after{background:var(--dsw-alias-state-warn-primary,#f59e0b)}[data-dockkit-add-tab][data-sidechat-activity=error]:after{background:var(--dsw-alias-state-error-primary,#ef4444)}[data-dockkit-add-tab][data-sidechat-activity=ongoing]:after{border:1.5px solid var(--dsw-alias-label-tertiary,#9ca3af);border-top-color:var(--dsw-alias-label-primary,#6b7280);width:9px;height:9px;box-shadow:none;background:0 0;animation:1.2s linear infinite e60zPW_sidechat-activity-spin;top:2px;right:2px}@keyframes e60zPW_sidechat-activity-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){[data-dockkit-add-tab][data-sidechat-activity=ongoing]:after{animation:none}}" },
		"src/client/sidechat/tabs.module.css": { text: () => "[data-sidebar-right-session] [data-dockkit-tab],[data-dockkit-strip-tabs] [data-dockkit-tab]{min-width:136px}" }
	} })
});
