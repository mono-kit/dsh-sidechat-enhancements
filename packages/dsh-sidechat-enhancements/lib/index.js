//#region ../../libs/capability-kit/lib/index.js
/**
* Generic runtime capability checks and guarded calls.
*
* Nothing here knows about a concrete feature, framework or release: a caller
* describes the API surface it needs as named checks, and decides what to do
* with the report. Unsupported surfaces become skipped features, not version
* comparisons.
*/
/** The default reason used when a check returns false without details. */
const CAPABILITY_UNSUPPORTED = "required API is unavailable";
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
* Run named capability checks without letting a throwing probe escape.
* @param checks - capability name → check function; true/undefined means supported.
* @returns a report listing every failed capability in declaration order.
*/
function evaluateCapabilities(checks) {
	const failures = [];
	for (const [capability, check] of Object.entries(checks)) try {
		const outcome = check();
		if (outcome === true || outcome === void 0) continue;
		failures.push({
			capability,
			reason: typeof outcome === "string" && outcome.length > 0 ? outcome : CAPABILITY_UNSUPPORTED
		});
	} catch (error) {
		failures.push({
			capability,
			reason: errorMessage(error)
		});
	}
	return failures.length === 0 ? {
		supported: true,
		failures: []
	} : {
		supported: false,
		failures
	};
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
/**
* Format capability failures into one log/status line.
* @param report - an unsupported capability report.
* @param subject - optional plugin or feature name.
* @returns a readable summary.
*/
function formatCapabilityFailures(report, subject) {
	if (report.supported) return "";
	return `${subject === void 0 ? "" : `${subject}: `}${report.failures.map((failure) => `${failure.capability} (${failure.reason})`).join("; ")}`;
}
/**
* Run a synchronous action and turn any throw into a reportable failure.
* @param action - code to run.
* @returns the value or the error message.
*/
function guardSync(action) {
	try {
		return {
			ok: true,
			value: action()
		};
	} catch (error) {
		return {
			ok: false,
			error: errorMessage(error)
		};
	}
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
const checks = /* @__PURE__ */ new Map([
	["sessionTitle", (value) => methodsCheck("sessionTitle", value, [
		"get",
		"refresh",
		"rename"
	])()],
	["slots", (value) => methodsCheck("slots", value, ["inject", "register"])()],
	["locale", (value) => methodsCheck("locale", value, ["register", "bind"])()],
	["shortcuts", (value) => methodsCheck("shortcuts", value, ["edit", "describeBinding"])()],
	["sidebarRightTabs", (value) => methodsCheck("sidebarRightTabs", value, ["register"])()],
	["remote", (value) => methodsCheck("remote", value, ["$on"])()],
	["remote:pluginManager", (value) => methodsCheck("pluginManager", value, [
		"listBundles",
		"installBundle",
		"setBundleEnabled",
		"removeBundle"
	])()],
	["remote:sidechat", (value) => value === void 0 || value === null ? "service is missing" : true]
]);
const wrappers = /* @__PURE__ */ new WeakMap();
const wrapped = /* @__PURE__ */ new WeakSet();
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
	return proxy;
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
//#region src/index.ts
/**
* Mount each Host-side feature independently.
* @param ctx - Host root; this function itself requires no optional service.
*/
function apply$1(ctx) {
	ctx.inject(["sessionTitle"], (featureCtx) => {
		const c = featureCtx;
		const report = evaluateCapabilities({
			sessionTitle: methodsCheck("sessionTitle", c.sessionTitle, [
				"get",
				"refresh",
				"rename"
			]),
			providerShape: () => {
				const lookup = lookupSessionTitleProvider(c.sessionTitle);
				return lookup.kind === "unrecognized" ? lookup.reason : true;
			}
		});
		if (!report.supported) {
			c.logger.warn(`dsh-sidechat-enhancements: auto-title skipped: ${formatCapabilityFailures(report)}`);
			return;
		}
		const mounted = guardSync(() => applySideChatAutoTitle(c));
		if (!mounted.ok) c.logger.warn(`dsh-sidechat-enhancements: auto-title skipped: mount failed: ${mounted.error}`);
	});
}
//#endregion
//#region .cache/dsh-compat-entry/host/index.ts
function apply(ctx, config) {
	if (typeof apply$1 !== "function") throw new TypeError("dsh-compat: plugin entry has no named apply export");
	return apply$1(wrapDshContext(ctx), config);
}
//#endregion
export { apply };
