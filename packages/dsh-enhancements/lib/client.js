window.__ModuleLoader__.load({
	id: "@monozx/dsh-enhancements",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region ../../libs/dsh-compat/lib/runtime-checks.js
		/**
		* Convert an unknown thrown value to a concise message.
		* @param error - the thrown value.
		* @returns its message, or a stringified fallback.
		*/
		function errorMessage(error) {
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
				return errorMessage(error);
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
					reportDisabled(id, feature, `${reason}; fallback failed: ${errorMessage(error)}`, rawChild);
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
								reportDisabled(id, feature, `mount failed: ${errorMessage(error)}`, childRaw);
								disposeFiber();
							});
							else status?.update(id, {
								phase: "active",
								missing: [],
								reason: void 0
							});
							return result;
						} catch (error) {
							reportDisabled(id, feature, `mount failed: ${errorMessage(error)}`, childRaw);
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
		//#region src/client/locales.ts
		/** Localized copy for the enhancement-bundle manager panel. */
		/** Client locale namespace of this bundle. */
		const NS = "dshEnhancementsManager";
		const en = {
			heading: "Enhancement bundles",
			intro: "Optional bundles from this repository. Each one is installed and enabled separately.",
			refresh: "Refresh",
			loading: "Checking installed bundles…",
			moduleUnavailable: "Plugin Manager is unavailable in this DSH version. Bundle details cannot be read or changed here.",
			listFailed: "Could not read installed bundles.",
			notInstalled: "Not installed",
			disabled: "Disabled",
			enabled: "Enabled",
			error: "Error",
			install: "Install",
			installing: "Installing…",
			enable: "Enable",
			disable: "Disable",
			uninstall: "Uninstall",
			working: "Working…",
			confirmUninstall: "Remove {name} and its package from this profile?",
			actionApplied: "Change applied.",
			actionRestart: "Change saved; restart DSH to apply it.",
			actionCancelled: "Action cancelled.",
			actionOverridden: "Change was overridden by a higher-priority configuration.",
			actionFailed: "Action failed: {reason}",
			probeNote: "Compatibility is checked by each bundle itself at startup. A bundle that skips an unsupported API keeps running without adding that feature.",
			sidechatEnhancementsTitle: "Side chat enhancements",
			sidechatEnhancementsDescription: "Side-chat titles, official Side chat install guidance, wider sidebar tabs and a Web macOS shortcut migration, all in one DSH plugin bundle."
		};
		/** Dictionaries for every locale DSH registers; untranslated locales fall back to English copy. */
		const dictionaries = {
			zh: {
				heading: "增强插件",
				intro: "本仓库提供的可选插件。每个插件都可以单独安装和启用。",
				refresh: "刷新",
				loading: "正在检查已安装插件…",
				moduleUnavailable: "当前 DSH 版本无法使用 Plugin Manager，这里不能读取或修改插件状态。",
				listFailed: "读取已安装插件失败。",
				notInstalled: "未安装",
				disabled: "未启用",
				enabled: "已启用",
				error: "错误",
				install: "安装",
				installing: "安装中…",
				enable: "启用",
				disable: "停用",
				uninstall: "卸载",
				working: "处理中…",
				confirmUninstall: "从当前 profile 中移除 {name} 及其软件包？",
				actionApplied: "更改已生效。",
				actionRestart: "更改已保存，重启 DSH 后生效。",
				actionCancelled: "操作已取消。",
				actionOverridden: "更改被更高优先级的配置覆盖。",
				actionFailed: "操作失败：{reason}",
				probeNote: "兼容性由每个插件启动时自行检查。跳过不支持 API 的插件仍会运行，只是不添加对应功能。",
				sidechatEnhancementsTitle: "侧聊增强",
				sidechatEnhancementsDescription: "侧聊自动标题、官方 Side chat 安装引导、更宽的侧栏标签和 Web macOS 快捷键迁移，合在一个 DSH 插件 bundle 中。"
			},
			en,
			ja: en,
			es: en,
			fr: en,
			de: en,
			ru: en,
			pt: en
		};
		//#endregion
		//#region src/client/manager/catalog.ts
		/** Packages listed in the manager, in display order: one entry per real DSH plugin bundle. */
		const CATALOG = [{
			packageName: "@monozx/dsh-sidechat-enhancements",
			titleKey: "sidechatEnhancementsTitle",
			descriptionKey: "sidechatEnhancementsDescription"
		}];
		CATALOG.map((entry) => entry.packageName);
		//#endregion
		//#region src/client/manager/model.ts
		/**
		* Derive the visible state of a catalog bundle from DSH's bundle inventory.
		* @param bundle - the inventory entry, or undefined when DSH did not list the package.
		* @returns the state shown in the manager row.
		*/
		function bundleState(bundle) {
			if (bundle === void 0) return "missing";
			if (bundle.error !== void 0) return "error";
			if (!bundle.installed) return "missing";
			return bundle.enabled ? "enabled" : "disabled";
		}
		/**
		* Read a useful message from a DSH remote failure or management error.
		* @param error - error value returned by the plugin manager.
		* @param fallback - message used when the value carries no readable detail.
		* @returns the most specific message available.
		*/
		function failureText(error, fallback) {
			if (error === null || typeof error !== "object") return fallback;
			const value = error;
			for (const candidate of [
				value.diagnostic,
				value.message,
				value.code
			]) if (typeof candidate === "string" && candidate.trim().length > 0) return candidate.trim();
			return fallback;
		}
		/**
		* Substitute the single `{name}` or `{reason}` placeholder used by the copy.
		* @param template - localized copy containing at most one placeholder.
		* @param value - replacement text.
		* @returns the filled copy.
		*/
		function fill(template, value) {
			return template.replace("{name}", value).replace("{reason}", value);
		}
		//#endregion
		//#region \0dsh-css-module:src/client/manager/manager.module.css.mjs
		var manager_module_css_default = {
			"action": "khFD6a_action",
			"actions": "khFD6a_actions",
			"card": "khFD6a_card",
			"description": "khFD6a_description",
			"error": "khFD6a_error",
			"header": "khFD6a_header",
			"main": "khFD6a_main",
			"meta": "khFD6a_meta",
			"name": "khFD6a_name",
			"note": "khFD6a_note",
			"notice": "khFD6a_notice",
			"package": "khFD6a_package",
			"panel": "khFD6a_panel",
			"primary": "khFD6a_primary",
			"refresh": "khFD6a_refresh",
			"row": "khFD6a_row",
			"stateEnabled": "khFD6a_stateEnabled",
			"version": "khFD6a_version"
		};
		//#endregion
		//#region src/client/manager/Panel.tsx
		/** Plugins-page manager for this repository's enhancement bundles. */
		/** Read the Plugin Manager Remote without making it a hard plugin dependency. */
		function pluginManagerOf(ctx) {
			const manager = ctx.get.bind(ctx)("remote:pluginManager");
			if (manager === void 0 || manager === null || typeof manager !== "object") return void 0;
			const candidate = manager;
			return typeof candidate.listBundles === "function" ? candidate : void 0;
		}
		/**
		* Read a manager row's DSH state and render its controls.
		* @param props - bundle-page owner props and injected context/translator.
		* @returns the manager panel for this bundle, or null on unrelated pages.
		*/
		function EnhancementManagerPanel(props) {
			const { subject, ctx, t } = props;
			if (subject.kind !== "bundle" || subject.pkg.name !== "@monozx/dsh-enhancements") return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ManagerPanel, {
				ctx,
				t
			});
		}
		/**
		* Render the catalog and its install/enable/remove controls.
		* @param props - injected context and translator.
		* @returns the manager card.
		*/
		function ManagerPanel({ ctx, t }) {
			const [bundles, setBundles] = (0, react.useState)(() => /* @__PURE__ */ new Map());
			const [loading, setLoading] = (0, react.useState)(true);
			const [unavailable, setUnavailable] = (0, react.useState)(false);
			const [listError, setListError] = (0, react.useState)(null);
			const [actionError, setActionError] = (0, react.useState)(null);
			const [notice, setNotice] = (0, react.useState)(null);
			const [busy, setBusy] = (0, react.useState)(null);
			const live = (0, react.useRef)(true);
			const refresh = (0, react.useCallback)(async () => {
				const manager = pluginManagerOf(ctx);
				if (manager === void 0) {
					if (live.current) {
						setUnavailable(true);
						setLoading(false);
					}
					return;
				}
				try {
					const listed = await manager.listBundles({});
					if (!live.current) return;
					setUnavailable(false);
					if (!listed.ok) {
						setListError(failureText(listed.error, t("listFailed")));
						return;
					}
					const next = /* @__PURE__ */ new Map();
					for (const bundle of listed.value) if (CATALOG.some((entry) => entry.packageName === bundle.name)) next.set(bundle.name, bundle);
					setBundles(next);
					setListError(null);
				} catch (error) {
					if (live.current) setListError(failureText(error, t("listFailed")));
				} finally {
					if (live.current) setLoading(false);
				}
			}, [ctx, t]);
			(0, react.useEffect)(() => {
				live.current = true;
				const remote = ctx.get("remote");
				const off = typeof remote?.$on === "function" ? remote.$on("plugin-manager/changed", () => {
					refresh();
				}) : void 0;
				refresh();
				return () => {
					live.current = false;
					off?.();
				};
			}, [ctx, refresh]);
			const run = (0, react.useCallback)(async (entry, kind) => {
				const manager = pluginManagerOf(ctx);
				if (manager === void 0) {
					setUnavailable(true);
					return;
				}
				if (kind === "uninstall") {
					const message = fill(t("confirmUninstall"), entry.packageName);
					if (typeof window !== "undefined" && typeof window.confirm === "function" && !window.confirm(message)) return;
				}
				setBusy({
					packageName: entry.packageName,
					kind
				});
				setActionError(null);
				setNotice(null);
				try {
					let result;
					if (kind === "install") result = await manager.installBundle(entry.packageName);
					else if (kind === "uninstall") result = await manager.removeBundle(entry.packageName);
					else result = await manager.setBundleEnabled(entry.packageName, kind === "enable");
					if (!result.ok) {
						setActionError(fill(t("actionFailed"), failureText(result.error, t("listFailed"))));
						return;
					}
					const change = result.value;
					if (change.application === "restart-required") setNotice(t("actionRestart"));
					else if (change.application === "cancelled") setNotice(t("actionCancelled"));
					else if (change.application === "overridden") setNotice(t("actionOverridden"));
					else if (change.application === "failed") setActionError(fill(t("actionFailed"), failureText(change.error, t("listFailed"))));
					else setNotice(t("actionApplied"));
					await refresh();
				} catch (error) {
					if (live.current) setActionError(fill(t("actionFailed"), failureText(error, t("listFailed"))));
				} finally {
					if (live.current) setBusy(null);
				}
			}, [
				ctx,
				refresh,
				t
			]);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: manager_module_css_default.panel,
				"aria-label": t("heading"),
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: manager_module_css_default.header,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", { children: t("heading") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("intro") })] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: manager_module_css_default.refresh,
							disabled: busy !== null || loading,
							onClick: () => {
								refresh();
							},
							children: loading ? t("loading") : t("refresh")
						})]
					}),
					unavailable ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: manager_module_css_default.error,
						role: "alert",
						children: t("moduleUnavailable")
					}) : null,
					listError === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: manager_module_css_default.error,
						role: "alert",
						children: listError
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: manager_module_css_default.card,
						children: CATALOG.map((entry) => {
							const bundle = bundles.get(entry.packageName);
							const state = bundleState(bundle);
							const isBusy = busy?.packageName === entry.packageName;
							const busyKind = isBusy ? busy.kind : void 0;
							const stateLabel = state === "enabled" ? t("enabled") : state === "disabled" ? t("disabled") : state === "error" ? t("error") : t("notInstalled");
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: manager_module_css_default.row,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: manager_module_css_default.main,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: manager_module_css_default.name,
												children: t(entry.titleKey)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: manager_module_css_default.package,
												children: entry.packageName
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: manager_module_css_default.description,
												children: t(entry.descriptionKey)
											})
										]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: manager_module_css_default.meta,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: state === "enabled" ? manager_module_css_default.stateEnabled : void 0,
											children: stateLabel
										}), bundle?.version === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: manager_module_css_default.version,
											children: bundle.version
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: manager_module_css_default.actions,
										children: state === "missing" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: `${manager_module_css_default.action} ${manager_module_css_default.primary}`,
											disabled: busy !== null,
											onClick: () => {
												run(entry, "install");
											},
											children: busyKind === "install" ? t("installing") : t("install")
										}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: manager_module_css_default.action,
											disabled: busy !== null,
											onClick: () => {
												run(entry, state === "enabled" ? "disable" : "enable");
											},
											children: isBusy && (busyKind === "enable" || busyKind === "disable") ? t("working") : state === "enabled" ? t("disable") : t("enable")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: manager_module_css_default.action,
											disabled: busy !== null,
											onClick: () => {
												run(entry, "uninstall");
											},
											children: busyKind === "uninstall" ? t("working") : t("uninstall")
										})] })
									})
								]
							}, entry.packageName);
						})
					}),
					actionError === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: manager_module_css_default.error,
						role: "alert",
						children: actionError
					}),
					notice === null ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: manager_module_css_default.notice,
						role: "status",
						children: notice
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: manager_module_css_default.note,
						children: t("probeNote")
					})
				]
			});
		}
		//#endregion
		//#region src/client/mounts.ts
		/**
		* Register the manager's localized copy and its Plugins-page settings panel.
		* @compat-feature manager-panel
		*/
		function mountManager(ctx) {
			for (const [locale, dictionary] of Object.entries(dictionaries)) ctx.effect(() => ctx.locale.register(NS, locale, dictionary), `dsh-enhancements: ${locale} copy`);
			const t = ctx.locale.bind(NS);
			ctx.effect(() => ctx.slots.inject("plugins.bundle.settings", () => ctx.slots.register({
				name: "plugins.bundle.settings",
				id: "monozx-enhancements-manager",
				order: 100,
				label: () => t("heading"),
				inject: () => ({
					ctx,
					t
				})
			}, EnhancementManagerPanel)), "dsh-enhancements: manager panel");
		}
		//#endregion
		//#region src/client/compat.client.ts
		const compat = defineCompat({ features: { "manager-panel": {
			policy: "optional",
			mount: mountManager,
			requires: ["slots", "locale"]
		} } });
		/** Package name used as the Plugins-page settings key. */
		const MANAGER_PACKAGE = "@monozx/dsh-enhancements";
		//#endregion
		//#region src/client/index.ts
		/** No optional service is required for this bundle to start; the gate handles them. */
		const inject = [];
		/**
		* Mount the manager panel through the compatibility gate.
		* @param ctx - Client root.
		* @returns a disposer for the feature scopes.
		*/
		function apply$1(ctx) {
			return runCompat(ctx, compat);
		}
		//#endregion
		//#region .cache/dsh-compat-entry/client/index.ts
		function apply(ctx, config) {
			if (typeof apply$1 !== "function") throw new TypeError("dsh-compat: plugin entry has no named apply export");
			return apply$1(wrapDshContext(ctx), config);
		}
		//#endregion
		exports.MANAGER_PACKAGE = MANAGER_PACKAGE;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
	meta: () => ({ stylesheets: { "src/client/manager/manager.module.css": { text: () => ".khFD6a_panel{gap:12px;min-width:0;font-size:13px;display:grid}.khFD6a_header{justify-content:space-between;align-items:flex-start;gap:16px;display:flex}.khFD6a_header h3{margin:0;font-size:14px;font-weight:500}.khFD6a_header p{color:var(--dsw-alias-label-secondary);margin:4px 0 0;line-height:1.6}.khFD6a_refresh{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer;background:0 0;flex:none;padding:5px 10px}.khFD6a_refresh:disabled,.khFD6a_action:disabled{cursor:default;opacity:.55}.khFD6a_card{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);min-width:0}.khFD6a_row{box-sizing:border-box;flex-wrap:wrap;align-items:center;gap:12px;min-height:64px;padding:14px 16px;display:flex}.khFD6a_row+.khFD6a_row{border-top:.5px solid var(--dsw-alias-border-l3)}.khFD6a_main{flex:1;gap:2px;min-width:180px;display:grid}.khFD6a_name{color:var(--dsw-alias-label-primary);font-weight:500}.khFD6a_package{color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:11px}.khFD6a_description{color:var(--dsw-alias-label-secondary);margin:2px 0 0;line-height:1.5}.khFD6a_meta{min-width:86px;color:var(--dsw-alias-label-secondary);text-align:right;flex-direction:column;flex:none;align-items:flex-end;gap:2px;display:flex}.khFD6a_stateEnabled{color:var(--dsw-alias-state-success-primary)}.khFD6a_version{color:var(--dsw-alias-label-tertiary);font-size:11px}.khFD6a_actions{flex-wrap:wrap;flex:none;justify-content:flex-end;gap:6px;display:flex}.khFD6a_action{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-primary);font:inherit;cursor:pointer;white-space:nowrap;background:0 0;padding:5px 10px}.khFD6a_primary{background:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-label-primary);color:var(--dsw-alias-background-primary,var(--dsw-alias-bg-primary,#fff))}.khFD6a_error,.khFD6a_notice{margin:0;line-height:1.5}.khFD6a_error{color:var(--dsw-alias-state-error-primary)}.khFD6a_notice{color:var(--dsw-alias-label-secondary)}.khFD6a_note{color:var(--dsw-alias-label-tertiary);margin:0;font-size:12px;line-height:1.5}@media (width<=560px){.khFD6a_header{flex-direction:column}.khFD6a_meta,.khFD6a_actions{text-align:left;justify-content:flex-start;align-items:flex-start}}" } } })
});
