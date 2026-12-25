//#region ../../libs/dsh-runtime-checks/lib/index.js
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
	const methods = methodsCheck("sidebarRight", value, ["openResourceIn", "openTabIn"])();
	if (methods !== true) return methods;
	return methodsCheck("sidebarRight.openTabs", value.openTabs, ["getSnapshot", "subscribe"])();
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
//#endregion
//#region src/index.ts
/**
* Host half of the dsh-enhancements manager bundle.
*
* Management happens through the existing Plugin Manager Remote from the
* Client half. This Host row only makes the package a normal independent DSH
* bundle; it intentionally provides no service other plugins must depend on.
*/
function apply$1() {}
//#endregion
//#region .cache/dsh-compat-entry/host/index.ts
function apply(ctx, config) {
	if (typeof apply$1 !== "function") throw new TypeError("dsh-compat: plugin entry has no named apply export");
	wrapDshContext(ctx);
}
//#endregion
export { apply };
