/** Localized copy for the official-plugin status and install UI. */
import zhLocale from '../../locale/zh.json'
import enLocale from '../../locale/en.json'
import jaLocale from '../../locale/ja.json'
import esLocale from '../../locale/es.json'
import frLocale from '../../locale/fr.json'
import deLocale from '../../locale/de.json'
import ruLocale from '../../locale/ru.json'
import ptLocale from '../../locale/pt.json'

/** Client locale namespace of this bundle. */
export const NS = 'sideChatEnhancements'

/** One language's copy; the index signature is what the locale registry stores. */
export interface Dictionary extends Readonly<Record<string, string>> {
  readonly installHint: string
  readonly installAction: string
  readonly installInstalling: string
  readonly installSuccess: string
  readonly installRestart: string
  readonly installFailed: string
  readonly installUnavailable: string
  readonly installAlreadyEnabled: string
  readonly installActivationTimeout: string
  readonly officialPanelTitle: string
  readonly officialPanelHint: string
  readonly officialExpectedVersion: string
  readonly officialInstalledVersion: string
  readonly officialStatus: string
  readonly officialStatusNotInstalled: string
  readonly officialStatusDisabled: string
  readonly officialStatusPending: string
  readonly officialStatusRunning: string
  readonly officialActionInstall: string
  readonly officialActionUpdate: string
  readonly officialActionEnable: string
  readonly officialActionActivate: string
  readonly officialActionRefresh: string
  readonly officialChecking: string
  readonly officialManagerUnavailable: string
  readonly officialManagerRequestFailed: string
  readonly officialMinimumVersion: string
  readonly officialStatusBelowMinimum: string
  readonly officialStatusTargetBelowMinimum: string
  readonly installBelowMinimum: string
  readonly officialCheckedSuccess: string
  readonly officialCheckedFailed: string
  readonly officialCheckedUnknownError: string
  readonly installGuideOpen: string
  readonly installGuideTitle: string
  readonly installGuideIntro: string
  readonly installGuideStepInstall: string
  readonly installGuideStepInstallDetail: string
  readonly installGuideStepActivate: string
  readonly installGuideStepActivateDetail: string
  readonly installGuideManual: string
  readonly installGuideOpenPlugins: string
  readonly installGuideDone: string
  readonly installGuideClose: string
  readonly installGuideEntryTitle: string
  readonly installGuideEntryDescription: string
  readonly installGuideEntryAction: string
  readonly installGuideReadyTitle: string
  readonly installGuideReadyDescription: string
  readonly installGuideManualToggle: string
  readonly renameSideChat: string
  readonly renameSideChatField: string
  readonly saveSideChatRename: string
  readonly cancelSideChatRename: string
  readonly renameSideChatFailed: string
  readonly archiveSideChat: string
  readonly startPageAction: string
  readonly newTabAction: string
  readonly openSideChatAction: string
  readonly installPromptDisabled: string
  readonly installPromptOutdated: string
  readonly installPromptPending: string
  readonly installGuideEnableTitle: string
  readonly installGuideUpdateTitle: string
  readonly installGuideActivateTitle: string
}

/** One language's copy for bundle notices and self-update feedback. */
export type NoticeDictionary = Readonly<Record<string, string>>

export const zh: Dictionary = zhLocale.messages
export const en: Dictionary = enLocale.messages
export const ja: Dictionary = jaLocale.messages
export const es: Dictionary = esLocale.messages
export const fr: Dictionary = frLocale.messages
export const de: Dictionary = deLocale.messages
export const ru: Dictionary = ruLocale.messages
export const pt: Dictionary = ptLocale.messages

/** Dictionaries registered for every built-in locale. */
export const dictionaries: Readonly<Record<string, Dictionary>> = {
  zh,
  en,
  ja,
  es,
  fr,
  de,
  ru,
  pt,
}

/** Notice dictionaries registered for every built-in locale. */
export const noticeDictionaries: Readonly<Record<string, NoticeDictionary>> = {
  zh: zhLocale.notices,
  en: enLocale.notices,
  ja: jaLocale.notices,
  es: esLocale.notices,
  fr: frLocale.notices,
  de: deLocale.notices,
  ru: ruLocale.notices,
  pt: ptLocale.notices,
}
