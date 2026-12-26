import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button, IconCheckCircleOutlineRegular, IconWarningOutlineRegular } from "@deepseek-ai/dsh-client-ui-primitives/client";
import { jsx, jsxs } from "react/jsx-runtime";
import { collectCompatIssues, formatCompatIssues } from "@monozx/dsh-compat";
import { checkSelfUpdate, installSelfUpdate, isDshVersionSupported, readDshVersion } from "@monozx/dsh-release";
//#region \0dsh-notices-css:src/ui/notices.module.css.mjs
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
//#endregion
//#region src/ui/NoticeHost.tsx
/** Generic React overlay host for one notice center. */
function ToneIcon({ tone }) {
	if (tone === "neutral") return null;
	if (tone === "success") return /* @__PURE__ */ jsx("span", {
		className: `${notices_module_css_default.noticeIcon} ${notices_module_css_default.noticeIconSuccess}`,
		"aria-hidden": true,
		children: /* @__PURE__ */ jsx(IconCheckCircleOutlineRegular, { size: 16 })
	});
	return /* @__PURE__ */ jsx("span", {
		className: `${notices_module_css_default.noticeIcon} ${tone === "warning" ? notices_module_css_default.noticeIconWarning : notices_module_css_default.noticeIconError}`,
		"aria-hidden": true,
		children: /* @__PURE__ */ jsx(IconWarningOutlineRegular, { size: 16 })
	});
}
/**
* Render the current notice stack ordered by the center.
* @param props - notice center, translator and optional plugin badge hooks.
* @returns the visible notice stack, or null while empty.
*/
function NoticeHost({ center, t, pluginOf, onPluginClick, onDismiss }) {
	const notices = useSyncExternalStore(center.subscribe, center.getSnapshot);
	if (notices.length === 0) return null;
	const dismiss = (notice) => {
		center.dismiss(notice.id);
		onDismiss?.(notice);
	};
	return /* @__PURE__ */ jsx("div", {
		className: notices_module_css_default.noticeStack,
		children: notices.map((notice) => {
			const plugin = pluginOf?.(notice);
			return /* @__PURE__ */ jsxs("div", {
				className: `${notices_module_css_default.notice} ${notice.tone === "success" ? notices_module_css_default.noticeSuccess : notice.tone === "warning" ? notices_module_css_default.noticeWarning : notice.tone === "error" ? notices_module_css_default.noticeError : ""}`,
				role: notice.tone === "error" ? "alert" : "status",
				"aria-live": "polite",
				title: notice.title,
				children: [
					/* @__PURE__ */ jsx(ToneIcon, { tone: notice.tone }),
					/* @__PURE__ */ jsxs("span", {
						className: notices_module_css_default.noticeBody,
						children: [
							plugin === void 0 ? null : onPluginClick === void 0 ? /* @__PURE__ */ jsx("span", {
								className: notices_module_css_default.noticePlugin,
								children: plugin
							}) : /* @__PURE__ */ jsx("button", {
								type: "button",
								className: notices_module_css_default.noticePlugin,
								onClick: () => {
									onPluginClick(notice, plugin);
									dismiss(notice);
								},
								children: plugin
							}),
							notice.title === void 0 || notice.title.trim() === "" ? null : /* @__PURE__ */ jsx("span", {
								className: notices_module_css_default.noticeDetail,
								children: notice.title
							}),
							/* @__PURE__ */ jsx("span", {
								className: notices_module_css_default.noticeText,
								children: notice.message
							})
						]
					}),
					notice.action === void 0 ? null : /* @__PURE__ */ jsx("button", {
						type: "button",
						className: notices_module_css_default.noticeAction,
						onClick: () => {
							notice.action?.onClick();
						},
						children: notice.action.label
					}),
					notice.dismissible ? /* @__PURE__ */ jsx("button", {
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
//#endregion
//#region \0dsh-notices-css:src/ui/compat.module.css.mjs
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
//#endregion
//#region src/ui/CompatibilityUpdatePanel.tsx
/** DSH compatibility and compatible-release update section for a plugin page. */
/**
* Show the running DSH compatibility state, unavailable features, and the
* newest npm release whose support.json accepts this DSH version.
* @param props - plugin identity, support policy, compat store and translator.
* @returns the compatibility/update section.
*/
function CompatibilityUpdatePanel({ ctx, t, packageName, installedVersion, support, compatStatus, receipts, compatExcludeFeatures }) {
	const currentDshVersion = useMemo(() => readDshVersion(ctx), [ctx]);
	const compatSnapshot = useSyncExternalStore(compatStatus.subscribe, compatStatus.getSnapshot);
	const issues = useMemo(() => collectCompatIssues(compatSnapshot, { excludeFeatures: compatExcludeFeatures ?? [] }), [compatSnapshot, compatExcludeFeatures]);
	const issueText = useMemo(() => formatCompatIssues(issues, t), [issues, t]);
	const [update, setUpdate] = useState({ kind: "checking" });
	const checkSequence = useRef(0);
	const checkForUpdate = useCallback(async () => {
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
	useEffect(() => {
		checkForUpdate();
		return () => {
			checkSequence.current += 1;
		};
	}, [checkForUpdate]);
	const runUpdate = useCallback(async (candidate) => {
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
	const compatibilityIcon = supported ? /* @__PURE__ */ jsx(IconCheckCircleOutlineRegular, {
		size: 14,
		"aria-hidden": true
	}) : /* @__PURE__ */ jsx(IconWarningOutlineRegular, {
		size: 14,
		"aria-hidden": true
	});
	const compatibilityClass = supported ? compat_module_css_default.compatStatusSuccess : compat_module_css_default.compatStatusWarning;
	const busy = update.kind === "checking" || update.kind === "installing";
	const candidate = update.kind === "available" || update.kind === "installing" || update.kind === "installed" || update.kind === "failed" ? update.candidate : void 0;
	const updateText = update.kind === "checking" ? t("compatUpdateChecking") : update.kind === "available" ? t("compatUpdateAvailable").replace("{version}", update.candidate.version) : update.kind === "none" ? t("compatUpdateNone") : update.kind === "unavailable" ? t("compatUpdateUnavailable") : update.kind === "installing" ? t("compatUpdateInstalling").replace("{version}", update.candidate.version) : update.kind === "installed" ? update.restartRequired ? t("compatUpdateRestart").replace("{version}", update.candidate.version) : t("compatUpdateInstalled").replace("{version}", update.candidate.version) : t("compatUpdateFailed");
	const updateNote = update.kind === "unavailable" || update.kind === "failed" ? update.kind === "unavailable" ? update.reason : update.error : void 0;
	const updateTone = update.kind === "installed" && !update.restartRequired ? compat_module_css_default.compatStatusSuccess : update.kind === "failed" || update.kind === "unavailable" ? compat_module_css_default.compatStatusWarning : compat_module_css_default.compatStatusInfo;
	return /* @__PURE__ */ jsxs("section", {
		className: compat_module_css_default.compatPanel,
		"aria-label": t("compatPanelTitle"),
		children: [/* @__PURE__ */ jsxs("div", {
			className: compat_module_css_default.compatHeader,
			children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h3", { children: t("compatPanelTitle") }), /* @__PURE__ */ jsx("p", { children: t("compatPanelHint") })] }), /* @__PURE__ */ jsx("span", {
				className: compat_module_css_default.compatHeaderAction,
				children: /* @__PURE__ */ jsx(Button, {
					size: "sm",
					variant: "outline",
					disabled: busy,
					onClick: () => {
						checkForUpdate();
					},
					children: update.kind === "checking" ? t("compatUpdateChecking") : t("compatUpdateCheck")
				})
			})]
		}), /* @__PURE__ */ jsxs("div", {
			className: compat_module_css_default.compatCard,
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: compat_module_css_default.compatRow,
					children: [/* @__PURE__ */ jsxs("div", {
						className: compat_module_css_default.compatRowMain,
						children: [/* @__PURE__ */ jsx("strong", {
							className: compat_module_css_default.compatLabel,
							children: t("compatDshVersion")
						}), /* @__PURE__ */ jsx("code", {
							className: compat_module_css_default.compatValue,
							children: currentDshVersion ?? t("compatUnknown")
						})]
					}), /* @__PURE__ */ jsxs("div", {
						className: compat_module_css_default.compatRowMain,
						children: [
							/* @__PURE__ */ jsx("strong", {
								className: compat_module_css_default.compatLabel,
								children: t("compatDeclaredSupport")
							}),
							/* @__PURE__ */ jsx("code", {
								className: compat_module_css_default.compatValue,
								children: support.supportedRange
							}),
							/* @__PURE__ */ jsx("span", {
								className: compat_module_css_default.compatNote,
								children: t("compatBaseline").replace("{baseline}", support.baseline)
							})
						]
					})]
				}),
				/* @__PURE__ */ jsx("div", {
					className: compat_module_css_default.compatRow,
					children: /* @__PURE__ */ jsxs("div", {
						className: compat_module_css_default.compatRowMain,
						children: [
							/* @__PURE__ */ jsx("strong", {
								className: compat_module_css_default.compatLabel,
								children: t("compatCompatibility")
							}),
							/* @__PURE__ */ jsxs("span", {
								className: `${compat_module_css_default.compatStatus} ${compatibilityClass}`,
								role: "status",
								children: [compatibilityIcon, compatibilityText]
							}),
							hasIssues ? /* @__PURE__ */ jsx("pre", {
								className: compat_module_css_default.compatIssueList,
								"aria-label": t("compatIssues"),
								children: issueText
							}) : null
						]
					})
				}),
				/* @__PURE__ */ jsxs("div", {
					className: compat_module_css_default.compatRow,
					children: [/* @__PURE__ */ jsxs("div", {
						className: compat_module_css_default.compatRowMain,
						children: [
							/* @__PURE__ */ jsx("strong", {
								className: compat_module_css_default.compatLabel,
								children: t("compatUpdateTitle")
							}),
							/* @__PURE__ */ jsx("span", {
								className: `${compat_module_css_default.compatStatus} ${updateTone}`,
								role: "status",
								"aria-live": "polite",
								children: updateText
							}),
							updateNote === void 0 ? null : /* @__PURE__ */ jsx("span", {
								className: compat_module_css_default.compatNote,
								children: updateNote
							})
						]
					}), candidate === void 0 || update.kind === "installed" ? null : /* @__PURE__ */ jsx(Button, {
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
//#endregion
export { CompatibilityUpdatePanel, NoticeHost };
if (typeof document !== "undefined" && !document.getElementById("dsh-notices-ui")) {
	const style = document.createElement("style");
	style.id = "dsh-notices-ui";
	style.textContent = ".-LgFmW_noticeStack{z-index:1100;pointer-events:none;flex-direction:column;align-items:center;gap:8px;width:max-content;max-width:min(640px,100vw - 48px);display:flex;position:fixed;top:40px;left:50%;transform:translate(-50%)}.-LgFmW_notice{box-sizing:border-box;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-toast-bg);width:fit-content;max-width:100%;color:var(--dsw-alias-toast-label);box-shadow:var(--dsw-shadow-lv3);align-items:center;gap:10px;padding:12px 16px;font-size:14px;line-height:22px;animation:.16s ease-out -LgFmW_notices-in;display:flex}.-LgFmW_noticeBody{flex-direction:column;gap:2px;min-width:0;display:flex}.-LgFmW_noticeText{min-width:0}.-LgFmW_noticePlugin{background:color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent);max-width:100%;color:var(--dsw-alias-state-business-primary);white-space:nowrap;text-overflow:ellipsis;border-radius:999px;align-self:flex-start;align-items:center;padding:1px 8px;font-size:12px;font-weight:500;line-height:18px;display:inline-flex;overflow:hidden}button.-LgFmW_noticePlugin{cursor:pointer;pointer-events:auto;border:0;font-family:inherit;transition:background .12s}button.-LgFmW_noticePlugin:hover{background:color-mix(in srgb, var(--dsw-alias-state-business-primary) 24%, transparent)}button.-LgFmW_noticePlugin:focus-visible{outline:var(--dsw-focus-ring-width,2px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}.-LgFmW_noticeDetail{min-width:0;color:color-mix(in srgb, var(--dsw-alias-toast-label) 76%, transparent);white-space:pre-line;overflow-wrap:anywhere;font-size:12px;line-height:18px}.-LgFmW_noticeAction{color:var(--dsw-alias-toast-action);font:inherit;cursor:pointer;pointer-events:auto;background:0 0;border:0;flex:none;margin-inline-start:3px;padding:0}.-LgFmW_noticeAction:hover{opacity:.8}.-LgFmW_noticeIcon{flex:none;place-items:center;display:grid}.-LgFmW_noticeIconSuccess{color:var(--dsw-alias-state-success-primary)}.-LgFmW_noticeIconError{color:var(--dsw-alias-state-error-primary)}.-LgFmW_noticeIconWarning{color:var(--dsw-alias-state-warning-primary,#d97706)}.-LgFmW_noticeSuccess{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent)}.-LgFmW_noticeError{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent)}.-LgFmW_noticeWarning{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-warning-primary,#d97706) 35%, transparent)}@keyframes -LgFmW_notices-in{0%{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}@media (prefers-reduced-motion:reduce){.-LgFmW_notice{animation:none}}\n._7umsVG_configPage{gap:28px;min-width:0;display:grid}._7umsVG_officialPanel{gap:12px;min-width:0;font-size:13px;display:grid}._7umsVG_officialHeader{grid-template-columns:minmax(0,1fr) auto;align-items:flex-start;gap:16px;display:grid}._7umsVG_officialTitleGroup{gap:2px;min-width:0;display:grid}._7umsVG_officialPanel h3{margin:0;font-size:14px;font-weight:600}._7umsVG_officialPanel p{color:var(--dsw-alias-label-secondary);margin:4px 0 0;line-height:1.6}._7umsVG_officialPackage{color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:11px;font-weight:400;line-height:18px}._7umsVG_officialCheckArea{flex-wrap:wrap;flex:none;justify-content:flex-end;align-items:center;gap:8px 12px;display:flex}._7umsVG_officialCheckSuccess,._7umsVG_officialCheckError{align-items:center;gap:4px;font-size:12px;line-height:18px;display:inline-flex}._7umsVG_officialCheckSuccess{color:var(--dsw-alias-state-success-primary)}._7umsVG_officialCheckError{color:var(--dsw-alias-state-error-primary)}._7umsVG_officialCard{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);min-width:0}._7umsVG_officialCard>*+*{border-top:.5px solid var(--dsw-alias-border-l3)}._7umsVG_officialRow{box-sizing:border-box;flex-wrap:wrap;align-items:center;gap:12px;min-height:64px;padding:16px;display:flex}._7umsVG_officialRowMain{flex:1;gap:2px;min-width:140px;display:grid}._7umsVG_officialLabel{color:var(--dsw-alias-label-primary);font-weight:500}._7umsVG_officialValue{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}._7umsVG_officialState,._7umsVG_officialStateOn{color:var(--dsw-alias-label-secondary)}._7umsVG_officialStateOn{color:var(--dsw-alias-state-success-primary)}._7umsVG_officialError{padding:12px 16px;color:var(--dsw-alias-state-error-primary)!important;margin:0!important}._7umsVG_compatPanel{gap:12px;min-width:0;font-size:13px;display:grid}._7umsVG_compatHeader{grid-template-columns:minmax(0,1fr) auto;align-items:flex-start;gap:16px;display:grid}._7umsVG_compatHeaderAction{white-space:nowrap;flex:none}._7umsVG_compatPanel h3{margin:0;font-size:14px;font-weight:600}._7umsVG_compatPanel p{color:var(--dsw-alias-label-secondary);margin:4px 0 0;line-height:1.6}._7umsVG_compatCard{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);min-width:0}._7umsVG_compatCard>*+*{border-top:.5px solid var(--dsw-alias-border-l3)}._7umsVG_compatRow{box-sizing:border-box;flex-wrap:wrap;align-items:center;gap:12px;min-height:64px;padding:16px;display:flex}._7umsVG_compatRowMain{flex:1;gap:4px;min-width:180px;display:grid}._7umsVG_compatLabel{color:var(--dsw-alias-label-primary);font-weight:500}._7umsVG_compatValue{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}._7umsVG_compatNote{color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere;font-size:12px;line-height:1.6}._7umsVG_compatStatus{align-items:center;gap:5px;line-height:1.6;display:inline-flex}._7umsVG_compatStatusSuccess{color:var(--dsw-alias-state-success-primary)}._7umsVG_compatStatusWarning{color:var(--dsw-alias-state-warning-primary,#d97706)}._7umsVG_compatStatusInfo{color:var(--dsw-alias-label-secondary)}._7umsVG_compatIssueList{border-radius:var(--dsw-radius-sm);background:color-mix(in srgb, var(--dsw-alias-state-warning-primary,#d97706) 10%, transparent);color:var(--dsw-alias-state-warning-primary,#d97706);white-space:pre-line;overflow-wrap:anywhere;margin:4px 0 0;padding:8px 10px;font-family:inherit;font-size:12px;line-height:1.7}@media (width<=560px){._7umsVG_officialHeader,._7umsVG_compatHeader{grid-template-columns:minmax(0,1fr)}}";
	document.head.appendChild(style);
}
