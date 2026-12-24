window.__ModuleLoader__.load({
	id: "@monozx/dsh-sidechat-enhancements",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let _deepseek_ai_dsh_client_ui_primitives_client = require("@deepseek-ai/dsh-client-ui-primitives/client");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region src/client/locales.ts
		/** Localized copy for the official-plugin status and install UI. */
		/** Client locale namespace of this bundle. */
		const NS = "sideChatEnhancements";
		/** Chinese copy. */
		const zh = {
			installHint: "需要先安装官方 Side chat 插件",
			installAction: "查看安装引导",
			installInstalling: "正在安装…",
			installSuccess: "官方 Side chat 插件已安装",
			installRestart: "已安装/启用；如未生效请重启 DSH",
			installFailed: "安装官方 Side chat 插件失败",
			installUnavailable: "当前 profile 不支持自动安装，请到 Plugins 安装官方 Side chat 插件",
			installAlreadyEnabled: "已安装并启用；若未生效请重启 DSH",
			installActivationTimeout: "安装/启用已完成，但官方插件未激活；请重启 DSH 后重试",
			officialPanelTitle: "官方 Side chat 插件",
			officialPanelHint: "检测安装版本是否与当前 DSH 构建匹配，并安装 catalog 对应版本。",
			officialExpectedVersion: "DSH 对应版本",
			officialInstalledVersion: "已安装版本",
			officialStatus: "状态",
			officialStatusNotInstalled: "未安装",
			officialStatusDisabled: "已安装，未启用",
			officialStatusMismatch: "版本不匹配",
			officialStatusPending: "已启用，等待激活",
			officialStatusRunning: "运行中",
			officialActionInstall: "安装对应版本",
			officialActionUpdate: "更新到对应版本",
			officialActionEnable: "启用",
			officialActionActivate: "重新激活",
			officialActionRefresh: "重新检测",
			officialChecking: "正在检测…",
			officialManagerUnavailable: "Plugin Manager 当前不可用",
			officialManagerRequestFailed: "Plugin Manager 请求失败",
			officialMinimumVersion: "最低支持版本",
			officialStatusBelowMinimum: "已安装版本低于最低要求",
			officialStatusTargetBelowMinimum: "目标版本低于最低要求，已禁止安装",
			installBelowMinimum: "官方插件版本低于最低要求，已禁止安装",
			officialCheckedSuccess: "检测成功",
			officialCheckedFailed: "检测失败",
			officialCheckedUnknownError: "未知错误",
			installGuideOpen: "安装引导",
			installGuideTitle: "安装官方 Side chat 插件",
			installGuideIntro: "本增强依赖官方 Side chat 插件。按下面步骤安装、启用或更新到当前 DSH 对应的版本。",
			installGuideStepInstall: "安装、启用或更新官方插件",
			installGuideStepInstallDetail: "按当前状态点击本步骤右侧的按钮：安装对应版本、启用已安装插件，或更新旧版本。",
			installGuideStepActivate: "等待插件激活",
			installGuideStepActivateDetail: "安装完成后会自动检测官方插件；如仍未激活，请重启 DSH 后再点“重新检测”。",
			installGuideManual: "自动安装不可用？打开 Plugins，搜索官方 Side chat 插件（@deepseek-ai/dsh-client-ui-sidechat）并手动安装、启用。",
			installGuideOpenPlugins: "打开 Plugins",
			installGuideDone: "完成",
			installGuideClose: "关闭",
			renameSideChat: "重命名",
			renameSideChatField: "侧聊名称",
			saveSideChatRename: "保存名称",
			cancelSideChatRename: "取消重命名",
			renameSideChatFailed: "重命名失败，请重试。",
			archiveSideChat: "归档",
			installGuideEntryTitle: "Side chat 安装引导",
			installGuideEntryDescription: "打开引导，安装、启用或更新官方 Side chat 插件",
			installGuideEntryAction: "打开引导",
			installGuideReadyTitle: "Side chat 已就绪",
			installGuideReadyDescription: "官方 Side chat 插件正在运行。可以关闭此引导并开始使用。",
			installGuideManualToggle: "无法自动安装？",
			installPromptDisabled: "官方 Side chat 插件已安装但未启用，需要启用",
			installPromptOutdated: "官方 Side chat 插件版本不匹配，需要更新",
			installPromptPending: "官方 Side chat 插件已启用，但尚未激活",
			installGuideEnableTitle: "启用官方 Side chat 插件",
			installGuideUpdateTitle: "更新官方 Side chat 插件",
			installGuideActivateTitle: "激活官方 Side chat 插件"
		};
		/** English copy. */
		const en = {
			installHint: "The official Side chat plugin is required",
			installAction: "Open installation guide",
			installInstalling: "Installing…",
			installSuccess: "Official Side chat plugin installed",
			installRestart: "Installed/enabled; restart DSH if it does not appear",
			installFailed: "Could not install the official Side chat plugin",
			installUnavailable: "This profile cannot install it automatically; use Plugins to install the official Side chat plugin",
			installAlreadyEnabled: "Installed and enabled; restart DSH if it does not appear",
			installActivationTimeout: "Installed/enabled, but the official plugin did not activate; restart DSH and retry",
			officialPanelTitle: "Official Side chat plugin",
			officialPanelHint: "Check whether the installed version matches this DSH build, and install the paired catalog version.",
			officialExpectedVersion: "DSH-paired version",
			officialInstalledVersion: "Installed version",
			officialStatus: "Status",
			officialStatusNotInstalled: "Not installed",
			officialStatusDisabled: "Installed, disabled",
			officialStatusMismatch: "Version mismatch",
			officialStatusPending: "Enabled, waiting for activation",
			officialStatusRunning: "Running",
			officialActionInstall: "Install paired version",
			officialActionUpdate: "Update to paired version",
			officialActionEnable: "Enable",
			officialActionActivate: "Reactivate",
			officialActionRefresh: "Check again",
			officialChecking: "Checking…",
			officialManagerUnavailable: "Plugin Manager is unavailable",
			officialManagerRequestFailed: "Plugin Manager request failed",
			officialMinimumVersion: "Minimum supported version",
			officialStatusBelowMinimum: "Installed version is below the minimum",
			officialStatusTargetBelowMinimum: "Target version is below the minimum; installation blocked",
			installBelowMinimum: "The official plugin target is below the minimum version; installation blocked",
			officialCheckedSuccess: "Check succeeded",
			officialCheckedFailed: "Check failed",
			officialCheckedUnknownError: "unknown error",
			installGuideOpen: "Installation guide",
			installGuideTitle: "Install the official Side chat plugin",
			installGuideIntro: "This enhancement depends on the official Side chat plugin. Follow these steps to install, enable, or update it to the version paired with this DSH build.",
			installGuideStepInstall: "Install, enable, or update the official plugin",
			installGuideStepInstallDetail: "Use the button beside this step to install the paired version, enable an installed copy, or update an older version.",
			installGuideStepActivate: "Wait for the plugin to activate",
			installGuideStepActivateDetail: "The official plugin is detected automatically after installation. If it is still inactive, restart DSH and click “Check again”.",
			installGuideManual: "Automatic installation unavailable? Open Plugins, find the official Side chat plugin (@deepseek-ai/dsh-client-ui-sidechat), then install and enable it manually.",
			installGuideOpenPlugins: "Open Plugins",
			installGuideDone: "Done",
			installGuideClose: "Close",
			renameSideChat: "Rename",
			renameSideChatField: "Side conversation name",
			saveSideChatRename: "Save name",
			cancelSideChatRename: "Cancel rename",
			renameSideChatFailed: "Could not rename. Try again.",
			archiveSideChat: "Archive",
			installGuideEntryTitle: "Side chat setup guide",
			installGuideEntryDescription: "Open the guide to install, enable, or update the official Side chat plugin",
			installGuideEntryAction: "Open guide",
			installGuideReadyTitle: "Side chat is ready",
			installGuideReadyDescription: "The official Side chat plugin is running. You can close this guide and start using it.",
			installGuideManualToggle: "Can’t install automatically?",
			installPromptDisabled: "The official Side chat plugin is installed but disabled; it needs to be enabled",
			installPromptOutdated: "The official Side chat plugin version does not match; it needs an update",
			installPromptPending: "The official Side chat plugin is enabled but not active yet",
			installGuideEnableTitle: "Enable the official Side chat plugin",
			installGuideUpdateTitle: "Update the official Side chat plugin",
			installGuideActivateTitle: "Activate the official Side chat plugin"
		};
		/** Dictionaries registered for every built-in locale. */
		const dictionaries = {
			zh,
			en,
			ja: {
				installHint: "公式のサイド会話プラグインが必要です",
				installAction: "インストールガイドを開く",
				installInstalling: "インストール中…",
				installSuccess: "公式のサイド会話プラグインをインストールしました",
				installRestart: "インストール／有効化しました。表示されない場合は DSH を再起動してください",
				installFailed: "公式のサイド会話プラグインをインストールできませんでした",
				installUnavailable: "このプロファイルでは自動インストールできません。Plugins から公式のサイド会話プラグインをインストールしてください",
				installAlreadyEnabled: "インストール済みで有効です。表示されない場合は DSH を再起動してください",
				installActivationTimeout: "インストール／有効化は完了しましたが、公式プラグインが有効になりませんでした。DSH を再起動して再試行してください",
				officialPanelTitle: "公式のサイド会話プラグイン",
				officialPanelHint: "インストール済みのバージョンが現在の DSH ビルドと一致するかを確認し、カタログの対応バージョンをインストールします。",
				officialExpectedVersion: "DSH の対応バージョン",
				officialInstalledVersion: "インストール済みバージョン",
				officialStatus: "ステータス",
				officialStatusNotInstalled: "未インストール",
				officialStatusDisabled: "インストール済み、無効",
				officialStatusMismatch: "バージョン不一致",
				officialStatusPending: "有効、有効化を待機中",
				officialStatusRunning: "実行中",
				officialActionInstall: "対応バージョンをインストール",
				officialActionUpdate: "対応バージョンに更新",
				officialActionEnable: "有効にする",
				officialActionActivate: "再度有効化",
				officialActionRefresh: "再確認",
				officialChecking: "確認中…",
				officialManagerUnavailable: "Plugin Manager が利用できません",
				officialManagerRequestFailed: "Plugin Manager のリクエストに失敗しました",
				officialMinimumVersion: "最低サポートバージョン",
				officialStatusBelowMinimum: "インストール済みバージョンが最低要件を下回っています",
				officialStatusTargetBelowMinimum: "ターゲットバージョンが最低要件を下回っているため、インストールできません",
				installBelowMinimum: "公式プラグインのターゲットバージョンが最低要件を下回っているため、インストールできません",
				officialCheckedSuccess: "確認に成功しました",
				officialCheckedFailed: "確認に失敗しました",
				officialCheckedUnknownError: "不明なエラー",
				installGuideOpen: "インストールガイド",
				installGuideTitle: "公式 Side chat プラグインをインストール",
				installGuideIntro: "この拡張を使うには公式 Side chat プラグインが必要です。次の手順でインストール、有効化、またはこの DSH ビルド対応版への更新を行ってください。",
				installGuideStepInstall: "公式プラグインをインストール、有効化、または更新",
				installGuideStepInstallDetail: "この手順の右側にあるボタンで、対応バージョンのインストール、有効化、または更新を行えます。",
				installGuideStepActivate: "プラグインの有効化を待つ",
				installGuideStepActivateDetail: "インストール後、公式プラグインは自動的に検出されます。有効にならない場合は DSH を再起動してから「再確認」を押してください。",
				installGuideManual: "自動インストールを利用できない場合は、Plugins を開いて公式 Side chat プラグイン（@deepseek-ai/dsh-client-ui-sidechat）を検索し、手動でインストールして有効化してください。",
				installGuideOpenPlugins: "Plugins を開く",
				installGuideDone: "完了",
				installGuideClose: "閉じる",
				renameSideChat: "名前を変更",
				renameSideChatField: "サイド会話名",
				saveSideChatRename: "名前を保存",
				cancelSideChatRename: "名前の変更をキャンセル",
				renameSideChatFailed: "名前を変更できませんでした。もう一度お試しください。",
				archiveSideChat: "アーカイブ",
				installGuideEntryTitle: "Side chat セットアップガイド",
				installGuideEntryDescription: "ガイドを開いて公式 Side chat プラグインをインストール、有効化、または更新",
				installGuideEntryAction: "ガイドを開く",
				installGuideReadyTitle: "Side chat の準備ができました",
				installGuideReadyDescription: "公式 Side chat プラグインは実行中です。このガイドを閉じて使い始められます。",
				installGuideManualToggle: "自動インストールを使えない場合",
				installPromptDisabled: "公式 Side chat プラグインはインストールされていますが無効です。有効化してください",
				installPromptOutdated: "公式 Side chat プラグインのバージョンが一致しません。更新してください",
				installPromptPending: "公式 Side chat プラグインは有効ですが、まだアクティブではありません",
				installGuideEnableTitle: "公式 Side chat プラグインを有効化",
				installGuideUpdateTitle: "公式 Side chat プラグインを更新",
				installGuideActivateTitle: "公式 Side chat プラグインをアクティブ化"
			},
			es: {
				installHint: "Se requiere el plugin oficial de conversaciones laterales",
				installAction: "Abrir guía de instalación",
				installInstalling: "Instalando…",
				installSuccess: "Plugin oficial de conversaciones laterales instalado",
				installRestart: "Instalado/activado; reinicia DSH si no aparece",
				installFailed: "No se pudo instalar el plugin oficial de conversaciones laterales",
				installUnavailable: "Este perfil no puede instalarlo automáticamente; usa Plugins para instalar el plugin oficial de conversaciones laterales",
				installAlreadyEnabled: "Instalado y activado; reinicia DSH si no aparece",
				installActivationTimeout: "Instalado/activado, pero el plugin oficial no se activó; reinicia DSH e inténtalo de nuevo",
				officialPanelTitle: "Plugin oficial de conversaciones laterales",
				officialPanelHint: "Comprueba si la versión instalada coincide con esta compilación de DSH e instala la versión correspondiente del catálogo.",
				officialExpectedVersion: "Versión correspondiente de DSH",
				officialInstalledVersion: "Versión instalada",
				officialStatus: "Estado",
				officialStatusNotInstalled: "No instalado",
				officialStatusDisabled: "Instalado, desactivado",
				officialStatusMismatch: "Versión no coincidente",
				officialStatusPending: "Activado, esperando activación",
				officialStatusRunning: "En ejecución",
				officialActionInstall: "Instalar versión correspondiente",
				officialActionUpdate: "Actualizar a la versión correspondiente",
				officialActionEnable: "Activar",
				officialActionActivate: "Reactivar",
				officialActionRefresh: "Comprobar de nuevo",
				officialChecking: "Comprobando…",
				officialManagerUnavailable: "Plugin Manager no está disponible",
				officialManagerRequestFailed: "La solicitud a Plugin Manager falló",
				officialMinimumVersion: "Versión mínima admitida",
				officialStatusBelowMinimum: "La versión instalada es inferior al mínimo",
				officialStatusTargetBelowMinimum: "La versión de destino es inferior al mínimo; instalación bloqueada",
				installBelowMinimum: "La versión de destino del plugin oficial es inferior a la mínima; instalación bloqueada",
				officialCheckedSuccess: "Comprobación correcta",
				officialCheckedFailed: "Error en la comprobación",
				officialCheckedUnknownError: "error desconocido",
				installGuideOpen: "Guía de instalación",
				installGuideTitle: "Instalar el plugin oficial de conversaciones laterales",
				installGuideIntro: "Esta mejora necesita el plugin oficial de conversaciones laterales. Sigue estos pasos para instalarlo, activarlo o actualizarlo a la versión emparejada con esta compilación de DSH.",
				installGuideStepInstall: "Instala, activa o actualiza el plugin oficial",
				installGuideStepInstallDetail: "Usa el botón junto a este paso para instalar la versión correspondiente, activar una copia instalada o actualizar una versión anterior.",
				installGuideStepActivate: "Espera a que se active el plugin",
				installGuideStepActivateDetail: "El plugin oficial se detecta automáticamente tras la instalación. Si sigue inactivo, reinicia DSH y pulsa «Comprobar de nuevo».",
				installGuideManual: "¿La instalación automática no está disponible? Abre Plugins, busca el plugin oficial de conversaciones laterales (@deepseek-ai/dsh-client-ui-sidechat) e instálalo y actívalo manualmente.",
				installGuideOpenPlugins: "Abrir Plugins",
				installGuideDone: "Hecho",
				installGuideClose: "Cerrar",
				renameSideChat: "Cambiar nombre",
				renameSideChatField: "Nombre de la conversación lateral",
				saveSideChatRename: "Guardar nombre",
				cancelSideChatRename: "Cancelar cambio de nombre",
				renameSideChatFailed: "No se pudo cambiar el nombre. Inténtalo de nuevo.",
				archiveSideChat: "Archivar",
				installGuideEntryTitle: "Guía de configuración de Side chat",
				installGuideEntryDescription: "Abre la guía para instalar, activar o actualizar el plugin oficial de conversaciones laterales",
				installGuideEntryAction: "Abrir guía",
				installGuideReadyTitle: "Side chat está listo",
				installGuideReadyDescription: "El plugin oficial de conversaciones laterales está en ejecución. Puedes cerrar esta guía y empezar a usarlo.",
				installGuideManualToggle: "¿No se puede instalar automáticamente?",
				installPromptDisabled: "El plugin oficial de conversaciones laterales está instalado pero desactivado; hay que habilitarlo",
				installPromptOutdated: "La versión del plugin oficial de conversaciones laterales no coincide; hay que actualizarlo",
				installPromptPending: "El plugin oficial de conversaciones laterales está habilitado pero aún no está activo",
				installGuideEnableTitle: "Habilitar el plugin oficial de conversaciones laterales",
				installGuideUpdateTitle: "Actualizar el plugin oficial de conversaciones laterales",
				installGuideActivateTitle: "Activar el plugin oficial de conversaciones laterales"
			},
			fr: {
				installHint: "Le plugin officiel des conversations latérales est requis",
				installAction: "Ouvrir le guide d’installation",
				installInstalling: "Installation…",
				installSuccess: "Plugin officiel des conversations latérales installé",
				installRestart: "Installé/activé ; redémarrez DSH s’il n’apparaît pas",
				installFailed: "Impossible d’installer le plugin officiel des conversations latérales",
				installUnavailable: "Ce profil ne peut pas l’installer automatiquement ; utilisez Plugins pour installer le plugin officiel des conversations latérales",
				installAlreadyEnabled: "Installé et activé ; redémarrez DSH s’il n’apparaît pas",
				installActivationTimeout: "Installé/activé, mais le plugin officiel ne s’est pas activé ; redémarrez DSH et réessayez",
				officialPanelTitle: "Plugin officiel des conversations latérales",
				officialPanelHint: "Vérifiez si la version installée correspond à cette version de DSH et installez la version associée du catalogue.",
				officialExpectedVersion: "Version associée à DSH",
				officialInstalledVersion: "Version installée",
				officialStatus: "État",
				officialStatusNotInstalled: "Non installé",
				officialStatusDisabled: "Installé, désactivé",
				officialStatusMismatch: "Version incompatible",
				officialStatusPending: "Activé, en attente d’activation",
				officialStatusRunning: "En cours d’exécution",
				officialActionInstall: "Installer la version associée",
				officialActionUpdate: "Mettre à jour vers la version associée",
				officialActionEnable: "Activer",
				officialActionActivate: "Réactiver",
				officialActionRefresh: "Vérifier à nouveau",
				officialChecking: "Vérification…",
				officialManagerUnavailable: "Plugin Manager est indisponible",
				officialManagerRequestFailed: "La requête à Plugin Manager a échoué",
				officialMinimumVersion: "Version minimale prise en charge",
				officialStatusBelowMinimum: "La version installée est inférieure au minimum",
				officialStatusTargetBelowMinimum: "La version cible est inférieure au minimum ; installation bloquée",
				installBelowMinimum: "La version cible du plugin officiel est inférieure au minimum ; installation bloquée",
				officialCheckedSuccess: "Vérification réussie",
				officialCheckedFailed: "Échec de la vérification",
				officialCheckedUnknownError: "erreur inconnue",
				installGuideOpen: "Guide d’installation",
				installGuideTitle: "Installer le plugin officiel des conversations latérales",
				installGuideIntro: "Cette amélioration nécessite le plugin officiel des conversations latérales. Suivez ces étapes pour l’installer, l’activer ou le mettre à jour vers la version associée à cette version de DSH.",
				installGuideStepInstall: "Installer, activer ou mettre à jour le plugin officiel",
				installGuideStepInstallDetail: "Utilisez le bouton à côté de cette étape pour installer la version associée, activer une copie installée ou mettre à jour une version plus ancienne.",
				installGuideStepActivate: "Attendre l’activation du plugin",
				installGuideStepActivateDetail: "Le plugin officiel est détecté automatiquement après l’installation. S’il reste inactif, redémarrez DSH puis cliquez sur « Vérifier à nouveau ».",
				installGuideManual: "L’installation automatique n’est pas disponible ? Ouvrez Plugins, recherchez le plugin officiel des conversations latérales (@deepseek-ai/dsh-client-ui-sidechat), puis installez-le et activez-le manuellement.",
				installGuideOpenPlugins: "Ouvrir Plugins",
				installGuideDone: "Terminé",
				installGuideClose: "Fermer",
				renameSideChat: "Renommer",
				renameSideChatField: "Nom de la conversation latérale",
				saveSideChatRename: "Enregistrer le nom",
				cancelSideChatRename: "Annuler le renommage",
				renameSideChatFailed: "Impossible de renommer. Réessayez.",
				archiveSideChat: "Archiver",
				installGuideEntryTitle: "Guide de configuration de Side chat",
				installGuideEntryDescription: "Ouvrez le guide pour installer, activer ou mettre à jour le plugin officiel des conversations latérales",
				installGuideEntryAction: "Ouvrir le guide",
				installGuideReadyTitle: "Side chat est prêt",
				installGuideReadyDescription: "Le plugin officiel des conversations latérales fonctionne. Vous pouvez fermer ce guide et commencer à l’utiliser.",
				installGuideManualToggle: "L’installation automatique ne fonctionne pas ?",
				installPromptDisabled: "Le plugin officiel des conversations latérales est installé mais désactivé ; il faut l’activer",
				installPromptOutdated: "La version du plugin officiel des conversations latérales ne correspond pas ; il faut le mettre à jour",
				installPromptPending: "Le plugin officiel des conversations latérales est activé mais pas encore actif",
				installGuideEnableTitle: "Activer le plugin officiel des conversations latérales",
				installGuideUpdateTitle: "Mettre à jour le plugin officiel des conversations latérales",
				installGuideActivateTitle: "Réactiver le plugin officiel des conversations latérales"
			},
			de: {
				installHint: "Das offizielle Seitengespräche-Plugin ist erforderlich",
				installAction: "Installationsanleitung öffnen",
				installInstalling: "Wird installiert…",
				installSuccess: "Offizielles Seitengespräche-Plugin installiert",
				installRestart: "Installiert/aktiviert; starte DSH neu, falls es nicht erscheint",
				installFailed: "Das offizielle Seitengespräche-Plugin konnte nicht installiert werden",
				installUnavailable: "Dieses Profil kann es nicht automatisch installieren; installiere das offizielle Seitengespräche-Plugin über Plugins",
				installAlreadyEnabled: "Installiert und aktiviert; starte DSH neu, falls es nicht erscheint",
				installActivationTimeout: "Installiert/aktiviert, aber das offizielle Plugin wurde nicht aktiv; starte DSH neu und versuche es erneut",
				officialPanelTitle: "Offizielles Seitengespräche-Plugin",
				officialPanelHint: "Prüfe, ob die installierte Version zu diesem DSH-Build passt, und installiere die passende Katalogversion.",
				officialExpectedVersion: "Passende DSH-Version",
				officialInstalledVersion: "Installierte Version",
				officialStatus: "Status",
				officialStatusNotInstalled: "Nicht installiert",
				officialStatusDisabled: "Installiert, deaktiviert",
				officialStatusMismatch: "Versionskonflikt",
				officialStatusPending: "Aktiviert, wartet auf Aktivierung",
				officialStatusRunning: "Wird ausgeführt",
				officialActionInstall: "Passende Version installieren",
				officialActionUpdate: "Auf passende Version aktualisieren",
				officialActionEnable: "Aktivieren",
				officialActionActivate: "Erneut aktivieren",
				officialActionRefresh: "Erneut prüfen",
				officialChecking: "Wird geprüft…",
				officialManagerUnavailable: "Plugin Manager ist nicht verfügbar",
				officialManagerRequestFailed: "Plugin-Manager-Anfrage fehlgeschlagen",
				officialMinimumVersion: "Mindestversion",
				officialStatusBelowMinimum: "Die installierte Version liegt unter der Mindestversion",
				officialStatusTargetBelowMinimum: "Die Zielversion liegt unter der Mindestversion; Installation blockiert",
				installBelowMinimum: "Die Zielversion des offiziellen Plugins liegt unter der Mindestversion; Installation blockiert",
				officialCheckedSuccess: "Prüfung erfolgreich",
				officialCheckedFailed: "Prüfung fehlgeschlagen",
				officialCheckedUnknownError: "unbekannter Fehler",
				installGuideOpen: "Installationsanleitung",
				installGuideTitle: "Offizielles Seitengespräche-Plugin installieren",
				installGuideIntro: "Diese Erweiterung benötigt das offizielle Seitengespräche-Plugin. Befolge diese Schritte, um es zu installieren, zu aktivieren oder auf die Version zu aktualisieren, die zu diesem DSH-Build gehört.",
				installGuideStepInstall: "Offizielles Plugin installieren, aktivieren oder aktualisieren",
				installGuideStepInstallDetail: "Nutze die Schaltfläche neben diesem Schritt, um die passende Version zu installieren, eine installierte Kopie zu aktivieren oder eine ältere Version zu aktualisieren.",
				installGuideStepActivate: "Auf die Aktivierung des Plugins warten",
				installGuideStepActivateDetail: "Das offizielle Plugin wird nach der Installation automatisch erkannt. Wenn es immer noch inaktiv ist, starte DSH neu und klicke auf „Erneut prüfen“.",
				installGuideManual: "Automatische Installation nicht verfügbar? Öffne Plugins, suche das offizielle Seitengespräche-Plugin (@deepseek-ai/dsh-client-ui-sidechat) und installiere und aktiviere es manuell.",
				installGuideOpenPlugins: "Plugins öffnen",
				installGuideDone: "Fertig",
				installGuideClose: "Schließen",
				renameSideChat: "Umbenennen",
				renameSideChatField: "Name des Seitengesprächs",
				saveSideChatRename: "Namen speichern",
				cancelSideChatRename: "Umbenennen abbrechen",
				renameSideChatFailed: "Umbenennen fehlgeschlagen. Versuche es erneut.",
				archiveSideChat: "Archivieren",
				installGuideEntryTitle: "Side-chat-Einrichtungsanleitung",
				installGuideEntryDescription: "Öffne die Anleitung, um das offizielle Seitengespräche-Plugin zu installieren, zu aktivieren oder zu aktualisieren",
				installGuideEntryAction: "Anleitung öffnen",
				installGuideReadyTitle: "Side chat ist bereit",
				installGuideReadyDescription: "Das offizielle Seitengespräche-Plugin läuft. Du kannst diese Anleitung schließen und es verwenden.",
				installGuideManualToggle: "Automatische Installation nicht möglich?",
				installPromptDisabled: "Das offizielle Seitengespräche-Plugin ist installiert, aber deaktiviert; es muss aktiviert werden",
				installPromptOutdated: "Die Version des offiziellen Seitengespräche-Plugins stimmt nicht überein; es muss aktualisiert werden",
				installPromptPending: "Das offizielle Seitengespräche-Plugin ist aktiviert, aber noch nicht aktiv",
				installGuideEnableTitle: "Offizielles Seitengespräche-Plugin aktivieren",
				installGuideUpdateTitle: "Offizielles Seitengespräche-Plugin aktualisieren",
				installGuideActivateTitle: "Offizielles Seitengespräche-Plugin erneut aktivieren"
			},
			ru: {
				installHint: "Требуется официальный плагин боковых разговоров",
				installAction: "Открыть руководство по установке",
				installInstalling: "Установка…",
				installSuccess: "Официальный плагин боковых разговоров установлен",
				installRestart: "Установлен/включён; перезапустите DSH, если он не появился",
				installFailed: "Не удалось установить официальный плагин боковых разговоров",
				installUnavailable: "Этот профиль не может установить его автоматически; установите официальный плагин боковых разговоров через Plugins",
				installAlreadyEnabled: "Установлен и включён; перезапустите DSH, если он не появился",
				installActivationTimeout: "Установлен/включён, но официальный плагин не активировался; перезапустите DSH и повторите попытку",
				officialPanelTitle: "Официальный плагин боковых разговоров",
				officialPanelHint: "Проверьте, соответствует ли установленная версия этой сборке DSH, и установите соответствующую версию из каталога.",
				officialExpectedVersion: "Версия, соответствующая DSH",
				officialInstalledVersion: "Установленная версия",
				officialStatus: "Состояние",
				officialStatusNotInstalled: "Не установлен",
				officialStatusDisabled: "Установлен, отключён",
				officialStatusMismatch: "Несовпадение версий",
				officialStatusPending: "Включён, ожидает активации",
				officialStatusRunning: "Работает",
				officialActionInstall: "Установить соответствующую версию",
				officialActionUpdate: "Обновить до соответствующей версии",
				officialActionEnable: "Включить",
				officialActionActivate: "Активировать снова",
				officialActionRefresh: "Проверить снова",
				officialChecking: "Проверка…",
				officialManagerUnavailable: "Plugin Manager недоступен",
				officialManagerRequestFailed: "Запрос к Plugin Manager завершился ошибкой",
				officialMinimumVersion: "Минимальная поддерживаемая версия",
				officialStatusBelowMinimum: "Установленная версия ниже минимальной",
				officialStatusTargetBelowMinimum: "Целевая версия ниже минимальной; установка заблокирована",
				installBelowMinimum: "Целевая версия официального плагина ниже минимальной; установка заблокирована",
				officialCheckedSuccess: "Проверка выполнена",
				officialCheckedFailed: "Ошибка проверки",
				officialCheckedUnknownError: "неизвестная ошибка",
				installGuideOpen: "Руководство по установке",
				installGuideTitle: "Установить официальный плагин боковых разговоров",
				installGuideIntro: "Для этого улучшения нужен официальный плагин боковых разговоров. Выполните следующие шаги, чтобы установить, включить или обновить его до версии, соответствующей этой сборке DSH.",
				installGuideStepInstall: "Установите, включите или обновите официальный плагин",
				installGuideStepInstallDetail: "Кнопка справа от этого шага устанавливает соответствующую версию, включает установленную копию или обновляет старую версию.",
				installGuideStepActivate: "Дождитесь активации плагина",
				installGuideStepActivateDetail: "Официальный плагин обнаруживается автоматически после установки. Если он всё ещё неактивен, перезапустите DSH и нажмите «Проверить снова».",
				installGuideManual: "Автоматическая установка недоступна? Откройте Plugins, найдите официальный плагин боковых разговоров (@deepseek-ai/dsh-client-ui-sidechat) и установите и включите его вручную.",
				installGuideOpenPlugins: "Открыть Plugins",
				installGuideDone: "Готово",
				installGuideClose: "Закрыть",
				renameSideChat: "Переименовать",
				renameSideChatField: "Название бокового разговора",
				saveSideChatRename: "Сохранить название",
				cancelSideChatRename: "Отменить переименование",
				renameSideChatFailed: "Не удалось переименовать. Повторите попытку.",
				archiveSideChat: "Архивировать",
				installGuideEntryTitle: "Настройка Side chat",
				installGuideEntryDescription: "Откройте руководство, чтобы установить, включить или обновить официальный плагин боковых разговоров",
				installGuideEntryAction: "Открыть руководство",
				installGuideReadyTitle: "Side chat готов",
				installGuideReadyDescription: "Официальный плагин боковых разговоров работает. Закройте это руководство и начинайте использовать его.",
				installGuideManualToggle: "Не удаётся установить автоматически?",
				installPromptDisabled: "Официальный плагин боковых разговоров установлен, но отключён; его нужно включить",
				installPromptOutdated: "Версия официального плагина боковых разговоров не совпадает; его нужно обновить",
				installPromptPending: "Официальный плагин боковых разговоров включён, но ещё не активен",
				installGuideEnableTitle: "Включить официальный плагин боковых разговоров",
				installGuideUpdateTitle: "Обновить официальный плагин боковых разговоров",
				installGuideActivateTitle: "Активировать официальный плагин боковых разговоров"
			},
			pt: {
				installHint: "O plugin oficial de conversas laterais é necessário",
				installAction: "Abrir guia de instalação",
				installInstalling: "Instalando…",
				installSuccess: "Plugin oficial de conversas laterais instalado",
				installRestart: "Instalado/ativado; reinicie o DSH se não aparecer",
				installFailed: "Não foi possível instalar o plugin oficial de conversas laterais",
				installUnavailable: "Este perfil não pode instalá-lo automaticamente; use Plugins para instalar o plugin oficial de conversas laterais",
				installAlreadyEnabled: "Instalado e ativado; reinicie o DSH se não aparecer",
				installActivationTimeout: "Instalado/ativado, mas o plugin oficial não foi ativado; reinicie o DSH e tente novamente",
				officialPanelTitle: "Plugin oficial de conversas laterais",
				officialPanelHint: "Verifique se a versão instalada corresponde a esta compilação do DSH e instale a versão correspondente do catálogo.",
				officialExpectedVersion: "Versão correspondente do DSH",
				officialInstalledVersion: "Versão instalada",
				officialStatus: "Status",
				officialStatusNotInstalled: "Não instalado",
				officialStatusDisabled: "Instalado, desativado",
				officialStatusMismatch: "Versão incompatível",
				officialStatusPending: "Ativado, aguardando ativação",
				officialStatusRunning: "Em execução",
				officialActionInstall: "Instalar versão correspondente",
				officialActionUpdate: "Atualizar para a versão correspondente",
				officialActionEnable: "Ativar",
				officialActionActivate: "Reativar",
				officialActionRefresh: "Verificar novamente",
				officialChecking: "Verificando…",
				officialManagerUnavailable: "Plugin Manager indisponível",
				officialManagerRequestFailed: "A solicitação ao Plugin Manager falhou",
				officialMinimumVersion: "Versão mínima suportada",
				officialStatusBelowMinimum: "A versão instalada está abaixo do mínimo",
				officialStatusTargetBelowMinimum: "A versão de destino está abaixo do mínimo; instalação bloqueada",
				installBelowMinimum: "A versão de destino do plugin oficial está abaixo da versão mínima; instalação bloqueada",
				officialCheckedSuccess: "Verificação bem-sucedida",
				officialCheckedFailed: "Falha na verificação",
				officialCheckedUnknownError: "erro desconhecido",
				installGuideOpen: "Guia de instalação",
				installGuideTitle: "Instalar o plugin oficial de conversas laterais",
				installGuideIntro: "Esta melhoria precisa do plugin oficial de conversas laterais. Siga estes passos para instalá-lo, ativá-lo ou atualizá-lo para a versão pareada com esta compilação do DSH.",
				installGuideStepInstall: "Instale, ative ou atualize o plugin oficial",
				installGuideStepInstallDetail: "Use o botão ao lado desta etapa para instalar a versão pareada, ativar uma cópia instalada ou atualizar uma versão antiga.",
				installGuideStepActivate: "Aguarde a ativação do plugin",
				installGuideStepActivateDetail: "O plugin oficial é detectado automaticamente após a instalação. Se continuar inativo, reinicie o DSH e clique em “Verificar novamente”.",
				installGuideManual: "Instalação automática indisponível? Abra Plugins, procure o plugin oficial de conversas laterais (@deepseek-ai/dsh-client-ui-sidechat) e instale-o e ative-o manualmente.",
				installGuideOpenPlugins: "Abrir Plugins",
				installGuideDone: "Concluído",
				installGuideClose: "Fechar",
				renameSideChat: "Renomear",
				renameSideChatField: "Nome da conversa lateral",
				saveSideChatRename: "Salvar nome",
				cancelSideChatRename: "Cancelar renomeação",
				renameSideChatFailed: "Não foi possível renomear. Tente novamente.",
				archiveSideChat: "Arquivar",
				installGuideEntryTitle: "Guia de configuração do Side chat",
				installGuideEntryDescription: "Abra o guia para instalar, ativar ou atualizar o plugin oficial de conversas laterais",
				installGuideEntryAction: "Abrir guia",
				installGuideReadyTitle: "O Side chat está pronto",
				installGuideReadyDescription: "O plugin oficial de conversas laterais está em execução. Você pode fechar este guia e começar a usá-lo.",
				installGuideManualToggle: "Não foi possível instalar automaticamente?",
				installPromptDisabled: "O plugin oficial de conversas laterais está instalado, mas desativado; é preciso ativá-lo",
				installPromptOutdated: "A versão do plugin oficial de conversas laterais não corresponde; é preciso atualizá-lo",
				installPromptPending: "O plugin oficial de conversas laterais está ativado, mas ainda não está ativo",
				installGuideEnableTitle: "Ativar o plugin oficial de conversas laterais",
				installGuideUpdateTitle: "Atualizar o plugin oficial de conversas laterais",
				installGuideActivateTitle: "Ativar o plugin oficial de conversas laterais"
			}
		};
		//#endregion
		//#region \0dsh-css-module:/Users/mono/code/dsh-side-chat/packages/sidechat-enhancements/src/client/popup-menu/popup-menu-list.module.css.mjs
		var popup_menu_list_module_css_default = {
			"editActions": "pYUqLG_editActions",
			"editLine": "pYUqLG_editLine",
			"editRow": "pYUqLG_editRow",
			"label": "pYUqLG_label",
			"listViewport": "pYUqLG_listViewport",
			"menuContent": "pYUqLG_menuContent",
			"renameError": "pYUqLG_renameError",
			"renameField": "pYUqLG_renameField",
			"renameInput": "pYUqLG_renameInput",
			"row": "pYUqLG_row",
			"rowAction": "pYUqLG_rowAction",
			"rowActions": "pYUqLG_rowActions",
			"rowIcon": "pYUqLG_rowIcon"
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
						return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: popup_menu_list_module_css_default.row,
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
									children: displayedLabel
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: popup_menu_list_module_css_default.rowActions,
								children: [row.rename !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									role: "menuitem",
									className: popup_menu_list_module_css_default.rowAction,
									"data-popup-menu-action": "rename",
									"aria-label": row.rename.label,
									title: row.rename.label,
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
									title: action.label,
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
		//#region src/client/sidechat/add-tab-menu.tsx
		/**
		* Closed side-conversation rows for the right-sidebar add-tab menu.
		*
		* @upstream-gap sidechat-closed-history-menu — see upstream-ledger/sidechat-enhancements/sidechat-closed-history-menu.yaml.
		*/
		/** Address prefix used by the official sidechat resource provider. */
		const SIDECHAT_ADDRESS = "dsh-resource://sidechat/session/";
		/** Interactions the sidebar rows and tab titles surface as a warning dot. */
		const WAITING_KINDS = /* @__PURE__ */ new Set([
			"approval",
			"plan-review",
			"question"
		]);
		/**
		* Canonical resource address for one side-conversation child.
		* @param childId - sidechat Session identity.
		* @returns its `dsh-resource://` address.
		*/
		function sideChatAddress(childId) {
			return `${SIDECHAT_ADDRESS}${encodeURIComponent(childId)}`;
		}
		const NO_SIDECHATS = [];
		const NO_ICON_STATES = [];
		function sameSidechatSummaries(left, right) {
			if (left === right) return true;
			if (left.length !== right.length) return false;
			return left.every((entry, index) => {
				const other = right[index];
				return other !== void 0 && entry.id === other.id && entry.title === other.title && entry.persistedTitle === other.persistedTitle && entry.updatedAt === other.updatedAt && entry.running === other.running;
			});
		}
		function sameIconStates(left, right) {
			return left === right || left.length === right.length && left.every((state, index) => state === right[index]);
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
		* @returns warning for a pending interaction, ongoing while running, else idle.
		*/
		function sideChatIconState(status, running) {
			if (status?.pendingInteraction !== void 0 && WAITING_KINDS.has(status.pendingInteraction.kind)) return "warning";
			return status?.running ?? running ? "ongoing" : "idle";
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
			const ids = useSessions((list) => list.projectionsBySession[sessionId]?.values.sideConversations ?? NO_SIDECHATS);
			const summaries = useSessions((list) => ids.flatMap((id) => {
				const summary = list.byId[id];
				if (summary === void 0) return [];
				return [{
					id,
					title: summary.displayTitle,
					persistedTitle: summary.title ?? "",
					updatedAt: summary.updatedAt,
					running: summary.running
				}];
			}), sameSidechatSummaries);
			const archivedSessionIds = useWorkspaces((state) => state.archivedSessionIds);
			const sidebar = ctx.sidebarRight;
			const openTabs = (0, react.useSyncExternalStore)(sidebar.openTabs.subscribe, sidebar.openTabs.getSnapshot);
			const openContents = new Set(openTabs.filter((tab) => tab.sessionId === sessionId && tab.kind === "sidechat").map((tab) => tab.contentId));
			const closed = summaries.filter((entry) => !archivedSessionIds.includes(entry.id) && !openContents.has(sideChatAddress(entry.id))).sort((left, right) => right.updatedAt - left.updatedAt);
			const iconStates = useSessionStatus((snapshot) => closed.length === 0 ? NO_ICON_STATES : closed.map((entry) => sideChatIconState(snapshot.get(entry.id), entry.running)), sameIconStates);
			if (closed.length === 0) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PopupMenuList, { rows: closed.map((entry, index) => {
				const target = sideChatMenuTarget(entry);
				return {
					id: entry.id,
					label: entry.title,
					icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SideChatGlyph, { state: iconStates[index] ?? "idle" }),
					onSelect: () => {
						dismiss();
						ctx.sidebarRight.openResourceIn(sessionId, sideChatAddress(entry.id), { kind: "sidechat" });
					},
					actions: [{
						id: "archive",
						label: `${t("archiveSideChat")}: ${entry.title}`,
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
		//#region src/client/mount.ts
		/**
		* Register the remaining side-chat enhancements: the closed-sidechat add-menu
		* rows and the wider right-sidebar tab chips. The official-plugin install
		* guide is mounted separately by its own feature module.
		* @param ctx - Client root carrying slots and the right sidebar.
		*/
		function mountSideChatEnhancements(ctx, t) {
			ctx.effect(() => ctx.slots.inject("sidebar.right.tab.add.actions", () => ctx.slots.register({
				name: "sidebar.right.tab.add.actions",
				id: "sidechat.closed-history",
				order: 10,
				inject: () => ({
					ctx,
					t
				})
			}, SideChatAddTabMenu)), "side-chat: closed sidechat menu rows");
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
						ctx.logger.warn(`sidechat-enhancements: could not change the Side conversation shortcut (${result.status})`);
					}).catch((error) => {
						applying = false;
						if (!disposed) ctx.logger.warn(`sidechat-enhancements: shortcut edit failed (${String(error)})`);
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
		//#region src/types.ts
		/** Stable identity of this bundle: Client module id and Plugins-page bundle config key. */
		const PLUGIN_ID = "@monozx/dsh-sidechat-enhancements";
		//#endregion
		//#region src/client/install-guide/notices.ts
		/** Tiny observable store for install and official-plugin feedback. */
		var SideChatNoticeStore = class {
			current = null;
			serial = 0;
			listeners = /* @__PURE__ */ new Set();
			/** Current notice. */
			getSnapshot = () => this.current;
			/**
			* Subscribe to notice changes.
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
			* Show a failure notice.
			* @param text - localized message.
			* @param action - optional inline action.
			* @param tone - optional visual tone.
			* @returns nothing.
			*/
			show(text, action, tone = "neutral") {
				this.current = {
					serial: ++this.serial,
					text,
					...action === void 0 ? {} : { action },
					tone
				};
				for (const listener of [...this.listeners]) listener();
			}
			/** Dismiss the current notice. */
			dismiss() {
				if (this.current === null) return;
				this.current = null;
				for (const listener of [...this.listeners]) listener();
			}
		};
		/** Process-wide notice store for this bundle. */
		const sideChatNotices = new SideChatNoticeStore();
		//#endregion
		//#region \0dsh-css-module:/Users/mono/code/dsh-side-chat/packages/sidechat-enhancements/src/client/install-guide/panel.module.css.mjs
		var panel_module_css_default = {
			"officialCard": "QqsXea_officialCard",
			"officialCheckArea": "QqsXea_officialCheckArea",
			"officialCheckError": "QqsXea_officialCheckError",
			"officialCheckSuccess": "QqsXea_officialCheckSuccess",
			"officialError": "QqsXea_officialError",
			"officialHeader": "QqsXea_officialHeader",
			"officialLabel": "QqsXea_officialLabel",
			"officialPackage": "QqsXea_officialPackage",
			"officialPanel": "QqsXea_officialPanel",
			"officialRow": "QqsXea_officialRow",
			"officialRowMain": "QqsXea_officialRowMain",
			"officialState": "QqsXea_officialState",
			"officialStateOn": "QqsXea_officialStateOn",
			"officialValue": "QqsXea_officialValue"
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
		//#region official-sidechat.version.json
		var _package = "@deepseek-ai/dsh-client-ui-sidechat";
		var minimumVersion = "0.3.0-rc.2";
		//#endregion
		//#region src/client/install-guide/state.ts
		/** Availability and in-flight state of the official side-chat plugin. */
		/** Official package that provides the side-chat Remote and tab. */
		const OFFICIAL_PACKAGE = _package;
		/** Lowest official version this bundle supports; update the root JSON file. */
		const OFFICIAL_MIN_VERSION = minimumVersion;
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
		//#region src/client/install-guide/status-copy.ts
		/**
		* Status text for one official-plugin state.
		* @param status - inspected official-plugin state.
		* @param t - bundle translator.
		* @returns localized status copy.
		*/
		function officialStatusText(status, t) {
			if (!status.installed) return t("officialStatusNotInstalled");
			if (status.version !== void 0 && !officialVersionAtLeast(status.version)) return t("officialStatusBelowMinimum");
			if (!status.inSync) return t("officialStatusMismatch");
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
			if (!status.inSync) return t("officialActionUpdate");
			if (!status.enabled) return t("officialActionEnable");
			if (!status.active) return t("officialActionActivate");
			return t("officialStatusRunning");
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
		* Whether the official plugin is enabled, active, in sync and supported.
		* @param status - inspected official-plugin state.
		* @returns true only for a healthy, supported plugin.
		*/
		function officialSideChatReady(status) {
			return status.installed && status.active && status.enabled && status.inSync && status.version !== void 0 && officialVersionAtLeast(status.version) && officialVersionAtLeast(status.expected);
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
			const raw = bundle?.installTarget?.spec ?? OFFICIAL_PACKAGE;
			if (raw === OFFICIAL_PACKAGE) return `${OFFICIAL_PACKAGE}@${version}`;
			if (raw.startsWith(`${OFFICIAL_PACKAGE}@`)) return raw;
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
			const active = read("remote.sidechat") !== void 0;
			const manager = read("remote.pluginManager");
			if (manager === void 0) return {
				manager: false,
				installed: false,
				enabled: false,
				active,
				expected: OFFICIAL_VERSION,
				minimum: OFFICIAL_MIN_VERSION,
				inSync: false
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
					inSync: false,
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
					minimum: OFFICIAL_MIN_VERSION,
					inSync: installed && version === expected
				};
			} catch (error) {
				return {
					manager: true,
					installed: false,
					enabled: false,
					active,
					expected: OFFICIAL_VERSION,
					minimum: OFFICIAL_MIN_VERSION,
					inSync: false,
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
			if (!options.force && read("remote.sidechat") !== void 0) {
				officialSideChat.markAvailable();
				return;
			}
			const manager = read("remote.pluginManager");
			if (manager === void 0) {
				officialSideChat.markFailed(t("installUnavailable"));
				sideChatNotices.show(t("installUnavailable"), void 0, "error");
				return;
			}
			sideChatNotices.dismiss();
			clearActivationTimer();
			const attempt = ++installAttempt;
			officialSideChat.beginInstall();
			try {
				const listed = await manager.listBundles({ names: [OFFICIAL_PACKAGE] });
				if (!listed.ok) throw new Error(managementErrorText(t, listed.error));
				const bundle = listed.value.find((entry) => entry.name === OFFICIAL_PACKAGE);
				const expected = bundle?.installTarget?.version ?? OFFICIAL_VERSION;
				if (!officialVersionAtLeast(expected)) {
					const message = `${t("installBelowMinimum")} (>= ${OFFICIAL_MIN_VERSION})`;
					officialSideChat.markFailed(message);
					sideChatNotices.show(message, void 0, "error");
					return;
				}
				const versionMismatch = bundle?.installed === true && bundle.version !== void 0 && bundle.version !== expected;
				let message;
				let restart = false;
				if (bundle?.installed !== true || versionMismatch) {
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
				sideChatNotices.show(message, void 0, restart ? "neutral" : "success");
				if (restart) return;
				activationTimer = globalThis.setTimeout(() => {
					activationTimer = void 0;
					if (attempt !== installAttempt) return;
					if (officialSideChat.getSnapshot().status !== "installed") return;
					officialSideChat.markFailed(t("installActivationTimeout"));
					sideChatNotices.show(t("installActivationTimeout"), void 0, "error");
				}, ACTIVATION_WAIT_MS);
				return;
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				officialSideChat.markFailed(message);
				sideChatNotices.show(t("installFailed"), void 0, "error");
				ctx.logger?.warn(`side-chat: official plugin installation failed (${message})`);
			}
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
			return {
				status,
				error,
				busy,
				checking,
				checkResult,
				unavailable,
				settled,
				targetSupported,
				actionLabel: busy ? t("installInstalling") : status === null ? t("officialChecking") : unavailable ? t("officialManagerUnavailable") : targetSupported ? officialActionText(status, t) : t("officialStatusTargetBelowMinimum"),
				canAct: !busy && status !== null && !unavailable && targetSupported && !settled,
				canCheck: !checking && !busy && status !== null && status.installed && status.enabled && status.inSync,
				refresh,
				runCheck,
				runAction
			};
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
				if (result.ok && result.status !== void 0) sideChatNotices.show(`${t("officialCheckedSuccess")}: ${officialStatusText(result.status, t)}`, void 0, "success");
				else sideChatNotices.show(`${t("officialCheckedFailed")}: ${result.error ?? t("officialCheckedUnknownError")}`, void 0, "error");
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: panel_module_css_default.officialPanel,
				"aria-label": t("officialPanelTitle"),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: panel_module_css_default.officialHeader,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("h3", { children: [t("officialPanelTitle"), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
						className: panel_module_css_default.officialPackage,
						children: OFFICIAL_PACKAGE
					})] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", { children: t("officialPanelHint") })] }), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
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
			});
		}
		//#endregion
		//#region \0dsh-css-module:/Users/mono/code/dsh-side-chat/packages/sidechat-enhancements/src/client/install-guide/guide.module.css.mjs
		var guide_module_css_default = {
			"checkError": "_GpeHa_checkError",
			"checkSuccess": "_GpeHa_checkSuccess",
			"guideDialog": "_GpeHa_guideDialog",
			"guideError": "_GpeHa_guideError",
			"guideStatus": "_GpeHa_guideStatus",
			"guideStatusIcon": "_GpeHa_guideStatusIcon",
			"guideStatusLabel": "_GpeHa_guideStatusLabel",
			"guideStatusReady": "_GpeHa_guideStatusReady",
			"guideStatusText": "_GpeHa_guideStatusText",
			"guideVersion": "_GpeHa_guideVersion",
			"manual": "_GpeHa_manual",
			"manualBody": "_GpeHa_manualBody",
			"manualSummary": "_GpeHa_manualSummary",
			"manualText": "_GpeHa_manualText",
			"readyActions": "_GpeHa_readyActions",
			"step": "_GpeHa_step",
			"stepBody": "_GpeHa_stepBody",
			"stepDetail": "_GpeHa_stepDetail",
			"stepHead": "_GpeHa_stepHead",
			"stepNumber": "_GpeHa_stepNumber",
			"stepTitle": "_GpeHa_stepTitle",
			"steps": "_GpeHa_steps"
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
			if (status.version !== void 0 && !officialVersionAtLeast(status.version) || !status.inSync) return t("installGuideUpdateTitle");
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
			const { status, error, busy, checking, checkResult, unavailable, settled, targetSupported, actionLabel, canAct, canCheck, runCheck, runAction } = useOfficialSideChatStatus(ctx, t, open);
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
								t("officialExpectedVersion"),
								": ",
								status.expected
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
						open: unavailable || !targetSupported,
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
		//#region \0dsh-css-module:/Users/mono/code/dsh-side-chat/packages/sidechat-enhancements/src/client/install-guide/guide-entry.module.css.mjs
		var guide_entry_module_css_default = {
			"guideAction": "q9WBTG_guideAction",
			"guideDescription": "q9WBTG_guideDescription",
			"guideEntry": "q9WBTG_guideEntry",
			"guideIcon": "q9WBTG_guideIcon",
			"guideText": "q9WBTG_guideText",
			"guideTitle": "q9WBTG_guideTitle"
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
		//#region \0dsh-css-module:/Users/mono/code/dsh-side-chat/packages/sidechat-enhancements/src/client/install-guide/toast.module.css.mjs
		var toast_module_css_default = {
			"side-chat-toast-in": "kMDIeW_side-chat-toast-in",
			"sideChatToast": "kMDIeW_sideChatToast",
			"sideChatToastAction": "kMDIeW_sideChatToastAction",
			"sideChatToastError": "kMDIeW_sideChatToastError",
			"sideChatToastIcon": "kMDIeW_sideChatToastIcon",
			"sideChatToastIconError": "kMDIeW_sideChatToastIconError",
			"sideChatToastIconSuccess": "kMDIeW_sideChatToastIconSuccess",
			"sideChatToastSuccess": "kMDIeW_sideChatToastSuccess",
			"sideChatToastText": "kMDIeW_sideChatToastText"
		};
		//#endregion
		//#region src/client/install-guide/Toast.tsx
		/** Toast for official-plugin installation and status feedback. */
		/**
		* Render the latest notice and dismiss it after a short timeout.
		* @returns the toast, or null when there is no notice.
		*/
		function SideChatToast() {
			const notice = (0, react.useSyncExternalStore)(sideChatNotices.subscribe, sideChatNotices.getSnapshot);
			(0, react.useEffect)(() => {
				if (notice === null) return;
				const timer = window.setTimeout(() => {
					sideChatNotices.dismiss();
				}, notice.action === void 0 ? 4200 : 9e3);
				return () => {
					window.clearTimeout(timer);
				};
			}, [notice]);
			if (notice === null) return null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: `${toast_module_css_default.sideChatToast} ${notice.tone === "success" ? toast_module_css_default.sideChatToastSuccess : notice.tone === "error" ? toast_module_css_default.sideChatToastError : ""}`,
				role: notice.tone === "error" ? "alert" : "status",
				"aria-live": "polite",
				children: [
					notice.tone === "success" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: `${toast_module_css_default.sideChatToastIcon} ${toast_module_css_default.sideChatToastIconSuccess}`,
						"aria-hidden": true,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconCheckCircleOutlineRegular, { size: 16 })
					}),
					notice.tone === "error" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: `${toast_module_css_default.sideChatToastIcon} ${toast_module_css_default.sideChatToastIconError}`,
						"aria-hidden": true,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives_client.IconWarningOutlineRegular, { size: 16 })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: toast_module_css_default.sideChatToastText,
						children: notice.text
					}),
					notice.action === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: toast_module_css_default.sideChatToastAction,
						onClick: () => {
							notice.action?.onClick();
						},
						children: notice.action.label
					})
				]
			}, notice.serial);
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
			if (status.version !== void 0 && !officialVersionAtLeast(status.version) || !status.inSync) return "outdated";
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
		/** Stable overlay id for the install and official-plugin feedback toast. */
		const TOAST_ID = "monozx-sidechat-enhancements.toast";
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
			sideChatNotices.show(t(officialSideChatIssueMessageKey(issue)), {
				label: t("installAction"),
				onClick: () => {
					sideChatNotices.dismiss();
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
				id: TOAST_ID
			}, SideChatToast)), "side-chat: feedback toast");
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
			const read = ctx.get.bind(ctx);
			const syncAvailability = () => {
				if (disposed) return;
				if (read("remote.sidechat") !== void 0) {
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
				if (read("remote.sidechat") === void 0) officialSideChat.markMissing();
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
		//#region src/client/index.ts
		/** Services required before this bundle's UI can mount. */
		const inject = [
			"remote",
			"remote.session",
			"slots",
			"locale",
			"sidebarRight",
			"sidebarRightTabs",
			"shortcuts",
			"contextMenus"
		];
		/**
		* Register the bundle's copy, the install guide feature and the remaining
		* side-chat enhancements.
		* @param ctx - Client root.
		* @returns the disposer for the guide feature's timers.
		*/
		async function apply(ctx) {
			for (const [locale, dictionary] of Object.entries(dictionaries)) ctx.effect(() => ctx.locale.register(NS, locale, dictionary), `side-chat: ${locale} copy`);
			const t = ctx.locale.bind(NS);
			const disposeGuide = startInstallGuideFeature(ctx, t);
			mountSideChatEnhancements(ctx, t);
			installSidechatShortcutSetting(ctx);
			return disposeGuide;
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
	meta: () => ({ stylesheets: {
		"src/client/popup-menu/popup-menu-list.module.css": { text: () => ".pYUqLG_menuContent{flex-direction:column;min-width:0;display:flex}.pYUqLG_listViewport{max-height:calc(5 * var(--dsh-menu-row-height,34px));overscroll-behavior:contain;scrollbar-gutter:stable;overflow-y:auto}.pYUqLG_listViewport[data-fade-top]:not([data-fade-bottom]){-webkit-mask-image:linear-gradient(#0000,#000 14px);mask-image:linear-gradient(#0000,#000 14px)}.pYUqLG_listViewport[data-fade-bottom]:not([data-fade-top]){-webkit-mask-image:linear-gradient(#000 calc(100% - 14px),#0000);mask-image:linear-gradient(#000 calc(100% - 14px),#0000)}.pYUqLG_listViewport[data-fade-top][data-fade-bottom]{-webkit-mask-image:linear-gradient(#0000,#000 14px calc(100% - 14px),#0000);mask-image:linear-gradient(#0000,#000 14px calc(100% - 14px),#0000)}.pYUqLG_row{position:relative}.pYUqLG_rowIcon{flex:none;justify-content:center;align-items:center;width:14px;height:14px;display:inline-flex}.pYUqLG_rowActions{z-index:1;opacity:0;pointer-events:none;background:var(--dsw-alias-interactive-bg-hover-solid);border-radius:var(--dsw-radius-md);gap:2px;padding:0 2px 0 14px;transition:opacity .1s;display:flex;position:absolute;top:50%;right:4px;transform:translateY(-50%);-webkit-mask-image:linear-gradient(90deg,#0000,#000 14px);mask-image:linear-gradient(90deg,#0000,#000 14px)}.pYUqLG_row:hover .pYUqLG_rowActions,.pYUqLG_row:focus-within:not(:has([data-dsh-automatic-focus])) .pYUqLG_rowActions{opacity:1;pointer-events:auto}.pYUqLG_row:has(.pYUqLG_rowActions:hover),.pYUqLG_row:has(.pYUqLG_rowActions:focus-within){background:var(--dsw-alias-interactive-bg-hover-solid);border-radius:var(--dsw-radius-md)}.pYUqLG_row[data-hover-suppressed] .pYUqLG_rowActions{opacity:0;pointer-events:none}.pYUqLG_row[data-hover-suppressed] button[role=menuitem]:not([data-popup-menu-action]):hover{background:0 0}.pYUqLG_row button[role=menuitem][data-dsh-automatic-focus]:focus-visible:not(:hover){background:0 0}.pYUqLG_rowAction{width:26px;height:26px;color:var(--dsw-alias-label-secondary);border-radius:var(--dsw-radius-sm);cursor:pointer;background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.pYUqLG_rowAction>svg{pointer-events:none}.pYUqLG_rowAction:hover,.pYUqLG_rowAction:focus-visible{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}.pYUqLG_rowAction:disabled{opacity:.4;cursor:default}.pYUqLG_label{text-overflow:ellipsis;white-space:nowrap;min-width:0;display:block;overflow:hidden}.pYUqLG_editRow{background:var(--dsw-alias-interactive-bg-hover-solid);border-radius:var(--dsw-radius-md)}.pYUqLG_editLine{box-sizing:border-box;min-height:var(--dsh-menu-row-height,34px);align-items:center;gap:6px;padding:4px 4px 4px 8px;display:flex}.pYUqLG_renameField{flex:auto;align-items:center;min-width:0;height:20px;display:flex;position:relative}.pYUqLG_renameField:before{z-index:0;content:\"\";background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-sm);pointer-events:none;position:absolute;inset:-3px -4px}.pYUqLG_renameField:focus-within:before{border-color:var(--dsw-alias-border-l4)}.pYUqLG_renameField[data-invalid]:before{border-color:var(--dsw-alias-state-error-primary)}.pYUqLG_renameInput{cursor:text;z-index:1;box-sizing:border-box;width:100%;min-width:0;height:20px;color:var(--dsw-alias-label-primary);font:inherit;background:0 0;border:0;outline:none;flex:auto;padding:0;font-size:13px;line-height:20px;position:relative}.pYUqLG_editActions{flex:none;gap:2px;display:flex}.pYUqLG_renameError{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;padding:0 8px 5px 30px;font-size:12px;line-height:17px}" },
		"src/client/sidechat/add-tab-menu.module.css": { text: () => "body [role=menu]:has([data-slot=\"sidebar.right.tab.add.actions\"]){width:min(236px,100vw - 24px);max-width:min(236px,100vw - 24px)}" },
		"src/client/sidechat/tabs.module.css": { text: () => "[data-sidebar-right-session] [data-dockkit-tab],[data-dockkit-strip-tabs] [data-dockkit-tab]{min-width:136px}" },
		"src/client/install-guide/panel.module.css": { text: () => ".QqsXea_officialPanel{gap:12px;min-width:0;font-size:13px;display:grid}.QqsXea_officialHeader{justify-content:space-between;align-items:flex-start;gap:16px;display:flex}.QqsXea_officialPanel h3{margin:0;font-size:14px;font-weight:500}.QqsXea_officialPanel p{color:var(--dsw-alias-label-secondary);margin:4px 0 0;line-height:1.6}.QqsXea_officialPackage{color:var(--dsw-alias-label-tertiary);margin-left:8px;font-size:11px;font-weight:400}.QqsXea_officialCheckArea{flex-direction:column;flex:none;align-items:flex-end;gap:6px;display:flex}.QqsXea_officialCheckSuccess,.QqsXea_officialCheckError{align-items:center;gap:4px;font-size:12px;line-height:18px;display:inline-flex}.QqsXea_officialCheckSuccess{color:var(--dsw-alias-state-success-primary)}.QqsXea_officialCheckError{color:var(--dsw-alias-state-error-primary)}.QqsXea_officialCard{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);min-width:0}.QqsXea_officialCard>*+*{border-top:.5px solid var(--dsw-alias-border-l3)}.QqsXea_officialRow{box-sizing:border-box;flex-wrap:wrap;align-items:center;gap:12px;min-height:64px;padding:16px;display:flex}.QqsXea_officialRowMain{flex:1;gap:2px;min-width:140px;display:grid}.QqsXea_officialLabel{color:var(--dsw-alias-label-primary);font-weight:500}.QqsXea_officialValue{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}.QqsXea_officialState,.QqsXea_officialStateOn{color:var(--dsw-alias-label-secondary)}.QqsXea_officialStateOn{color:var(--dsw-alias-state-success-primary)}.QqsXea_officialError{padding:12px 16px;color:var(--dsw-alias-state-error-primary)!important;margin:0!important}@media (width<=560px){.QqsXea_officialHeader{flex-direction:column}}" },
		"src/client/install-guide/guide.module.css": { text: () => "._GpeHa_guideDialog._GpeHa_guideDialog{width:min(500px,100%)}._GpeHa_guideStatus{background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);align-items:flex-start;gap:10px;padding:12px;font-size:12px;line-height:18px;display:flex}._GpeHa_guideStatusReady{background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, var(--dsw-alias-border-l3))}._GpeHa_guideStatusIcon{width:22px;height:22px;color:var(--dsw-alias-state-warn-primary);flex:none;justify-content:center;align-items:center;display:inline-flex}._GpeHa_guideStatusReady ._GpeHa_guideStatusIcon{color:var(--dsw-alias-state-success-primary)}._GpeHa_guideStatusText{flex-direction:column;gap:3px;min-width:0;display:flex}._GpeHa_guideStatusText strong{font-size:13px;font-weight:500}._GpeHa_guideStatusReady ._GpeHa_guideStatusText strong{color:var(--dsw-alias-state-success-primary)}._GpeHa_guideStatusLabel{color:var(--dsw-alias-label-tertiary)}._GpeHa_guideVersion{color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}._GpeHa_guideError{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;margin:8px 0 0;font-size:12px;line-height:18px}._GpeHa_steps{gap:12px;margin:16px 0 0;padding:0;list-style:none;display:grid}._GpeHa_step{border:.5px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);align-items:flex-start;gap:10px;padding:12px;display:flex}._GpeHa_stepNumber{background:var(--dsw-alias-bg-layer-1);width:22px;height:22px;color:var(--dsw-alias-label-secondary);border-radius:50%;flex:none;justify-content:center;align-items:center;font-size:11px;line-height:22px;display:inline-flex}._GpeHa_stepBody{flex:1;min-width:0}._GpeHa_stepHead{flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;display:flex}._GpeHa_stepTitle{flex:160px;font-size:13px;font-weight:500;line-height:22px;display:block}._GpeHa_stepDetail{font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)!important;margin:3px 0 0!important}._GpeHa_checkSuccess,._GpeHa_checkError{align-items:center;gap:4px;margin-top:6px;font-size:12px;line-height:18px;display:inline-flex}._GpeHa_checkSuccess{color:var(--dsw-alias-state-success-primary)}._GpeHa_checkError{color:var(--dsw-alias-state-error-primary)}._GpeHa_readyActions{justify-content:flex-end;margin-top:16px;display:flex}._GpeHa_manual{border-top:.5px solid var(--dsw-alias-border-l3);margin-top:14px;padding-top:10px;font-size:12px;line-height:1.55}._GpeHa_manualSummary{color:var(--dsw-alias-label-secondary);cursor:pointer}._GpeHa_manualBody{flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:10px;margin-top:8px;display:flex}._GpeHa_manualText{flex:260px;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-tertiary)!important;margin:0!important}" },
		"src/client/install-guide/guide-entry.module.css": { text: () => ".q9WBTG_guideEntry{box-sizing:border-box;width:100%;min-height:56px;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 6%, var(--dsw-alias-bg-layer-1));border:.5px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, var(--dsw-alias-border-l3));border-radius:var(--dsl-guide-entry-radius,var(--dsw-radius-xl));cursor:pointer;align-items:center;gap:14px;padding:14px 20px;display:flex}.q9WBTG_guideEntry:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}.q9WBTG_guideAction{border:.5px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-primary);white-space:nowrap;background:var(--dsw-alias-bg-base);border-radius:999px;flex:none;align-items:center;gap:1px;padding:3px 7px 3px 10px;font-size:11px;line-height:18px;display:inline-flex}@media (hover:hover){.q9WBTG_guideEntry:hover{background:var(--dsw-alias-interactive-bg-hover)}}.q9WBTG_guideIcon{width:26px;height:26px;color:var(--dsw-alias-state-warn-primary);flex:none;justify-content:center;align-items:center;display:flex}.q9WBTG_guideText{flex-direction:column;flex:1;gap:3px;min-width:0;display:flex}.q9WBTG_guideTitle{white-space:nowrap;text-overflow:ellipsis;font-size:14px;font-weight:500;line-height:1.4;overflow:hidden}.q9WBTG_guideDescription{color:var(--dsw-alias-label-tertiary);white-space:nowrap;text-overflow:ellipsis;font-size:11px;line-height:1.4;overflow:hidden}" },
		"src/client/install-guide/toast.module.css": { text: () => ".kMDIeW_sideChatToast{z-index:1100;pointer-events:none;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-toast-bg);width:max-content;max-width:min(640px,100vw - 48px);color:var(--dsw-alias-toast-label);box-shadow:var(--dsw-shadow-lv3);align-items:center;gap:10px;padding:12px 16px;font-size:14px;line-height:22px;animation:.16s ease-out kMDIeW_side-chat-toast-in;display:flex;position:fixed;top:40px;left:50%;transform:translate(-50%)}.kMDIeW_sideChatToastText{min-width:0}.kMDIeW_sideChatToastAction{color:var(--dsw-alias-toast-action);font:inherit;cursor:pointer;pointer-events:auto;background:0 0;border:0;flex:none;margin-inline-start:3px;padding:0}.kMDIeW_sideChatToastAction:hover{opacity:.8}.kMDIeW_sideChatToastIcon{flex:none;place-items:center;display:grid}.kMDIeW_sideChatToastIconSuccess{color:var(--dsw-alias-state-success-primary)}.kMDIeW_sideChatToastIconError{color:var(--dsw-alias-state-error-primary)}.kMDIeW_sideChatToastSuccess{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent)}.kMDIeW_sideChatToastError{box-shadow:var(--dsw-shadow-lv3), inset 0 0 0 .5px color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent)}@keyframes kMDIeW_side-chat-toast-in{0%{opacity:0;transform:translate(-50%,-6px)}to{opacity:1;transform:translate(-50%)}}@media (prefers-reduced-motion:reduce){.kMDIeW_sideChatToast{animation:none}}" }
	} })
});
