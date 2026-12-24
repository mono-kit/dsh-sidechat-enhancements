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
	}, "sidechat-enhancements: restore title providers");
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
			ctx.logger.warn(`sidechat-enhancements: automatic title refresh skipped: ${new SessionTitleProviderStructureError(lookup.reason).message}`);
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
				ctx.logger.warn(`sidechat-enhancements: automatic title refresh skipped: ${error.message}`);
				return;
			}
			const retry = attempt < 3 ? "; retrying on the next text message" : "; giving up";
			ctx.logger.warn(`sidechat-enhancements: automatic title refresh failed (attempt ${attempt}/3${retry}): ${String(error)}`);
		});
	}), "sidechat-enhancements: side chat auto title");
}
//#endregion
//#region src/index.ts
/** Services required before the Host half runs. */
const inject = ["sessionTitle"];
/**
* Mount the Host's side-chat enhancements.
* @param ctx - Host context carrying the title service and event bus.
*/
function apply(ctx) {
	applySideChatAutoTitle(ctx);
}
//#endregion
export { apply, inject };
