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
const SIDE_CHAT_TITLE_PREFIXES_PATTERN = [
	"Side conversation",
	"Side chat",
	"侧边对话",
	"サイド会話",
	"Conversación lateral",
	"Conversation latérale",
	"Seitengespräch",
	"Боковой разговор",
	"Боковой диалог",
	"Conversa lateral"
].filter((prefix) => prefix !== "Side chat").map((prefix) => prefix.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")).join("|");
/**
* Match an official localized default initial title: the bare label for the
* first local side conversation or ` (n)` for the following ones. The legacy
* English label also has its old unparenthesized `Side chat N` form.
*/
const SIDE_CHAT_TITLE_PATTERN = new RegExp(`^(?:(?:${SIDE_CHAT_TITLE_PREFIXES_PATTERN})(?: \\(\\d+\\))?|Side chat(?: \\(\\d+\\)| \\d+)?)$`, "u");
//#endregion
//#region src/auto-title/provider.ts
/** The private provider structure this build depends on is missing or changed. */
var SessionTitleProviderStructureError = class extends Error {
	reason;
	name = "SessionTitleProviderStructureError";
	/**
	* @param reason - what was expected but not found.
	*/
	constructor(reason) {
		super(`SessionTitleService provider registration is not recognized: ${reason}`);
		this.reason = reason;
	}
};
/** Whether a value has the provider face this bundle relies on. */
function isTitleProvider(value) {
	if (value === null || typeof value !== "object") return false;
	const provider = value;
	return typeof provider.id === "string" && provider.id.length > 0 && (provider.automatic === "first-prompt" || provider.automatic === "all-prompts") && typeof provider.generate === "function";
}
/**
* Classify the Session title provider registration.
* @param service - the Host SessionTitleService instance.
* @returns the active provider, a positive "no provider" result, or an unsupported-shape result.
*/
function lookupSessionTitleProvider(service) {
	try {
		if (!("registration" in service)) return {
			kind: "unrecognized",
			reason: "the registration field is absent"
		};
		const registration = service.registration;
		if (registration === void 0) return { kind: "none" };
		if (registration === null || typeof registration !== "object") return {
			kind: "unrecognized",
			reason: "registration is neither undefined nor an object"
		};
		const record = registration;
		if (record.closing === true) return { kind: "none" };
		if (record.closing !== void 0 && record.closing !== false) return {
			kind: "unrecognized",
			reason: "registration.closing has an unexpected type"
		};
		if (!isTitleProvider(record.provider)) return {
			kind: "unrecognized",
			reason: "registration.provider has an unexpected shape"
		};
		return {
			kind: "provider",
			provider: record.provider
		};
	} catch (error) {
		return {
			kind: "unrecognized",
			reason: error instanceof Error ? error.message : String(error)
		};
	}
}
//#endregion
//#region src/auto-title/refresh.ts
/**
* Create a title refresher that hides fork-inherited messages from the
* registered title provider while refreshing a sidechat.
* @param ctx - Host context carrying the Session title service.
* @returns a refresher with its own cleanup function.
*/
function createSideChatTitleRefresher(ctx) {
	const boundaries = /* @__PURE__ */ new WeakMap();
	const wrappers = /* @__PURE__ */ new Map();
	const currentProvider = () => {
		const lookup = lookupSessionTitleProvider(ctx.sessionTitle);
		if (lookup.kind === "unrecognized") throw new SessionTitleProviderStructureError(lookup.reason);
		return lookup.kind === "provider" ? lookup.provider : void 0;
	};
	const wrapCurrentProvider = () => {
		const provider = currentProvider();
		if (provider === void 0 || wrappers.has(provider)) return provider;
		const original = provider.generate;
		const wrapped = (request) => {
			const boundary = boundaries.get(request.session);
			if (boundary === void 0) return original.call(provider, request);
			return original.call(provider, {
				...request,
				messages: request.messages.filter((message) => message.seq >= boundary)
			});
		};
		provider.generate = wrapped;
		wrappers.set(provider, {
			original,
			wrapped
		});
		return provider;
	};
	return {
		async refresh(session) {
			const provider = wrapCurrentProvider();
			if (provider === void 0) return;
			boundaries.set(session, session.inheritedEventCount);
			try {
				const result = await ctx.sessionTitle.refresh(session);
				if (provider.automatic === "all-prompts" && result !== void 0) ctx.sessionTitle.rename(session, result.title);
				return result;
			} finally {
				boundaries.delete(session);
			}
		},
		dispose() {
			for (const [provider, entry] of wrappers) if (provider.generate === entry.wrapped) provider.generate = entry.original;
			wrappers.clear();
		}
	};
}
/** Whether the Session still carries the official default, pinned as a user title. */
function hasOfficialDefaultTitle(ctx, session) {
	const title = ctx.sessionTitle.get(session);
	return title !== void 0 && title.source.kind === "user" && SIDE_CHAT_TITLE_PATTERN.test(title.title);
}
/**
* Register the Host's sidechat auto-title feature.
* @compat-feature auto-title
* @param ctx - Host context carrying the Session title service and event bus.
*/
function applySideChatAutoTitle(ctx) {
	const titleRefresher = createSideChatTitleRefresher(ctx);
	const states = /* @__PURE__ */ new WeakMap();
	let disposed = false;
	ctx.effect(() => () => {
		disposed = true;
		titleRefresher.dispose();
	}, "dsh-sidechat-enhancements: restore title providers");
	ctx.effect(() => ctx.on("session/event", (session, event) => {
		if (disposed) return;
		if (session.header.origin !== "side") return;
		if (event.type === "user/message") {
			if (event.data.source.kind !== "user") return;
			if (!event.data.content.some((block) => block.type === "text" && block.text.trim().length > 0)) return;
			if (!hasOfficialDefaultTitle(ctx, session)) return;
			let state = states.get(session);
			if (state === void 0) {
				state = {
					attempts: 0,
					armed: false,
					inFlight: false,
					done: false
				};
				states.set(session, state);
			}
			if (state.done || state.inFlight || state.attempts >= 3) return;
			state.armed = true;
			return;
		}
		if (event.type !== "request/header") return;
		const state = states.get(session);
		if (state === void 0 || !state.armed || state.done || state.inFlight) return;
		if (!hasOfficialDefaultTitle(ctx, session)) {
			state.armed = false;
			return;
		}
		const lookup = lookupSessionTitleProvider(ctx.sessionTitle);
		if (lookup.kind === "none") return;
		state.armed = false;
		if (lookup.kind === "unrecognized") {
			state.done = true;
			ctx.logger.warn(`dsh-sidechat-enhancements: automatic title refresh skipped: ${new SessionTitleProviderStructureError(lookup.reason).message}`);
			return;
		}
		if (state.attempts >= 3) return;
		state.attempts += 1;
		state.inFlight = true;
		const attempt = state.attempts;
		titleRefresher.refresh(session).then((result) => {
			state.inFlight = false;
			state.done = result !== void 0 && (result.source.kind !== "user" || !SIDE_CHAT_TITLE_PATTERN.test(result.title));
		}, (error) => {
			state.inFlight = false;
			if (disposed) return;
			if (error instanceof SessionTitleProviderStructureError) {
				state.done = true;
				ctx.logger.warn(`dsh-sidechat-enhancements: automatic title refresh skipped: ${error.message}`);
				return;
			}
			const retry = attempt < 3 ? "; retrying on the next text message" : "; giving up";
			ctx.logger.warn(`dsh-sidechat-enhancements: automatic title refresh failed (attempt ${attempt}/3${retry}): ${String(error)}`);
		});
	}), "dsh-sidechat-enhancements: side chat auto title");
}
//#endregion
//#region src/compat.host.ts
const compat = defineCompat({ features: { "auto-title": {
	policy: "optional",
	mount: applySideChatAutoTitle,
	requires: ["sessionTitle"]
} } });
//#endregion
//#region src/index.ts
/**
* Mount each Host-side feature independently through the compatibility gate.
* @param ctx - Host root.
* @returns a disposer for the feature scopes.
*/
function apply$1(ctx) {
	return runCompat(ctx, compat);
}
//#endregion
//#region .cache/dsh-compat-entry/host/index.ts
function apply(ctx, config) {
	if (typeof apply$1 !== "function") throw new TypeError("dsh-compat: plugin entry has no named apply export");
	return apply$1(wrapDshContext(ctx), config);
}
//#endregion
export { apply };
