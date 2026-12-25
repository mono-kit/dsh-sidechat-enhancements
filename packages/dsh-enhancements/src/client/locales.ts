/** Localized copy for the enhancement-bundle manager panel. */

/** Client locale namespace of this bundle. */
export const NS = 'dshEnhancementsManager'

/** One language's copy; the manager is shown in English for languages it does not translate yet. */
export type Dictionary = Readonly<Record<string, string>>

const en: Dictionary = {
  heading: 'Enhancement bundles',
  intro: 'Optional bundles from this repository. Each one is installed and enabled separately.',
  refresh: 'Refresh',
  loading: 'Checking installed bundles…',
  moduleUnavailable: 'Plugin Manager is unavailable in this DSH version. Bundle details cannot be read or changed here.',
  listFailed: 'Could not read installed bundles.',
  notInstalled: 'Not installed',
  disabled: 'Disabled',
  enabled: 'Enabled',
  error: 'Error',
  install: 'Install',
  installing: 'Installing…',
  enable: 'Enable',
  disable: 'Disable',
  uninstall: 'Uninstall',
  working: 'Working…',
  confirmUninstall: 'Remove {name} and its package from this profile?',
  actionApplied: 'Change applied.',
  actionRestart: 'Change saved; restart DSH to apply it.',
  actionCancelled: 'Action cancelled.',
  actionOverridden: 'Change was overridden by a higher-priority configuration.',
  actionFailed: 'Action failed: {reason}',
  probeNote: 'Compatibility is checked by each bundle itself at startup. A bundle that skips an unsupported API keeps running without adding that feature.',
  sidechatEnhancementsTitle: 'Side chat enhancements',
  sidechatEnhancementsDescription: 'Side-chat titles, official Side chat install guidance, wider sidebar tabs and a Web macOS shortcut migration, all in one DSH plugin bundle.',
}

const zh: Dictionary = {
  heading: '增强插件',
  intro: '本仓库提供的可选插件。每个插件都可以单独安装和启用。',
  refresh: '刷新',
  loading: '正在检查已安装插件…',
  moduleUnavailable: '当前 DSH 版本无法使用 Plugin Manager，这里不能读取或修改插件状态。',
  listFailed: '读取已安装插件失败。',
  notInstalled: '未安装',
  disabled: '未启用',
  enabled: '已启用',
  error: '错误',
  install: '安装',
  installing: '安装中…',
  enable: '启用',
  disable: '停用',
  uninstall: '卸载',
  working: '处理中…',
  confirmUninstall: '从当前 profile 中移除 {name} 及其软件包？',
  actionApplied: '更改已生效。',
  actionRestart: '更改已保存，重启 DSH 后生效。',
  actionCancelled: '操作已取消。',
  actionOverridden: '更改被更高优先级的配置覆盖。',
  actionFailed: '操作失败：{reason}',
  probeNote: '兼容性由每个插件启动时自行检查。跳过不支持 API 的插件仍会运行，只是不添加对应功能。',
  sidechatEnhancementsTitle: '侧聊增强',
  sidechatEnhancementsDescription: '侧聊自动标题、官方 Side chat 安装引导、更宽的侧栏标签和 Web macOS 快捷键迁移，合在一个 DSH 插件 bundle 中。',
}

/** Dictionaries for every locale DSH registers; untranslated locales fall back to English copy. */
export const dictionaries: Readonly<Record<string, Dictionary>> = {
  zh,
  en,
  ja: en,
  es: en,
  fr: en,
  de: en,
  ru: en,
  pt: en,
}
