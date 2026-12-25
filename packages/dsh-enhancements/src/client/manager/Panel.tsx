/** Plugins-page manager for this repository's enhancement bundles. */
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import type { BundleInfo, ChangeResult, PropsRuntime, TypertRemoteNamespaceMap } from '../../../types'
import type { ClientContext } from '../context.ts'
import { CATALOG, type CatalogEntry } from './catalog.ts'
import { bundleState, failureText, fill } from './model.ts'
import css from './manager.module.css'

/** The generated Remote namespace shape for the plugin manager. */
type PluginManagerRemote = TypertRemoteNamespaceMap['pluginManager']

/** Context and translator injected into the panel registration. */
export interface ManagerPanelInjected {
  readonly ctx: ClientContext
  readonly t: (key: string) => string
}

/** Owner props plus the injected panel face. */
export type ManagerPanelProps = PropsRuntime<'plugins.bundle.settings'> & ManagerPanelInjected

interface ActionState {
  readonly packageName: string
  readonly kind: 'install' | 'enable' | 'disable' | 'uninstall'
}

/** Read the Plugin Manager Remote without making it a hard plugin dependency. */
function pluginManagerOf(ctx: ClientContext): PluginManagerRemote | undefined {
  const manager = (ctx.get.bind(ctx) as (name: string) => unknown)('remote:pluginManager')
  if (manager === undefined || manager === null || typeof manager !== 'object') return undefined
  const candidate = manager as Partial<PluginManagerRemote>
  return typeof candidate.listBundles === 'function' ? candidate as PluginManagerRemote : undefined
}

/**
 * Read a manager row's DSH state and render its controls.
 * @param props - bundle-page owner props and injected context/translator.
 * @returns the manager panel for this bundle, or null on unrelated pages.
 */
export function EnhancementManagerPanel(props: ManagerPanelProps): ReactElement | null {
  const { subject, ctx, t } = props
  if (subject.kind !== 'bundle' || subject.pkg.name !== '@monozx/dsh-enhancements') return null
  return <ManagerPanel ctx={ctx} t={t} />
}

/**
 * Render the catalog and its install/enable/remove controls.
 * @param props - injected context and translator.
 * @returns the manager card.
 */
function ManagerPanel({ ctx, t }: ManagerPanelInjected): ReactElement {
  const [bundles, setBundles] = useState<ReadonlyMap<string, BundleInfo>>(() => new Map())
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<ActionState | null>(null)
  const live = useRef(true)

  const refresh = useCallback(async (): Promise<void> => {
    const manager = pluginManagerOf(ctx)
    if (manager === undefined) {
      if (live.current) {
        setUnavailable(true)
        setLoading(false)
      }
      return
    }
    try {
      const listed = await manager.listBundles({})
      if (!live.current) return
      setUnavailable(false)
      if (!listed.ok) {
        setListError(failureText(listed.error, t('listFailed')))
        return
      }
      const next = new Map<string, BundleInfo>()
      for (const bundle of listed.value) {
        if (CATALOG.some(entry => entry.packageName === bundle.name)) next.set(bundle.name, bundle)
      }
      setBundles(next)
      setListError(null)
    } catch (error) {
      if (live.current) setListError(failureText(error, t('listFailed')))
    } finally {
      if (live.current) setLoading(false)
    }
  }, [ctx, t])

  useEffect(() => {
    live.current = true
    const remote = ctx.get('remote') as { $on?: (event: string, listener: () => void) => () => void } | undefined
    const off = typeof remote?.$on === 'function' ? remote.$on('plugin-manager/changed', () => { void refresh() }) : undefined
    void refresh()
    return () => {
      live.current = false
      off?.()
    }
  }, [ctx, refresh])

  const run = useCallback(async (entry: CatalogEntry, kind: ActionState['kind']): Promise<void> => {
    const manager = pluginManagerOf(ctx)
    if (manager === undefined) {
      setUnavailable(true)
      return
    }
    if (kind === 'uninstall') {
      const message = fill(t('confirmUninstall'), entry.packageName)
      if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(message)) return
    }
    setBusy({ packageName: entry.packageName, kind })
    setActionError(null)
    setNotice(null)
    try {
      let result
      if (kind === 'install') result = await manager.installBundle(entry.packageName)
      else if (kind === 'uninstall') result = await manager.removeBundle(entry.packageName)
      else result = await manager.setBundleEnabled(entry.packageName, kind === 'enable')
      if (!result.ok) {
        setActionError(fill(t('actionFailed'), failureText(result.error, t('listFailed'))))
        return
      }
      const change: ChangeResult = result.value
      if (change.application === 'restart-required') setNotice(t('actionRestart'))
      else if (change.application === 'cancelled') setNotice(t('actionCancelled'))
      else if (change.application === 'overridden') setNotice(t('actionOverridden'))
      else if (change.application === 'failed') setActionError(fill(t('actionFailed'), failureText(change.error, t('listFailed'))))
      else setNotice(t('actionApplied'))
      await refresh()
    } catch (error) {
      if (live.current) setActionError(fill(t('actionFailed'), failureText(error, t('listFailed'))))
    } finally {
      if (live.current) setBusy(null)
    }
  }, [ctx, refresh, t])

  return (
    <section className={css.panel} aria-label={t('heading')}>
      <div className={css.header}>
        <div>
          <h3>{t('heading')}</h3>
          <p>{t('intro')}</p>
        </div>
        <button type='button' className={css.refresh} disabled={busy !== null || loading} onClick={() => { void refresh() }}>
          {loading ? t('loading') : t('refresh')}
        </button>
      </div>
      {unavailable ? <p className={css.error} role='alert'>{t('moduleUnavailable')}</p> : null}
      {listError === null ? null : <p className={css.error} role='alert'>{listError}</p>}
      <div className={css.card}>
        {CATALOG.map((entry) => {
          const bundle = bundles.get(entry.packageName)
          const state = bundleState(bundle)
          const isBusy = busy?.packageName === entry.packageName
          const busyKind = isBusy ? busy.kind : undefined
          const stateLabel = state === 'enabled' ? t('enabled')
            : state === 'disabled' ? t('disabled')
              : state === 'error' ? t('error') : t('notInstalled')
          return (
            <div className={css.row} key={entry.packageName}>
              <div className={css.main}>
                <span className={css.name}>{t(entry.titleKey)}</span>
                <span className={css.package}>{entry.packageName}</span>
                <p className={css.description}>{t(entry.descriptionKey)}</p>
              </div>
              <div className={css.meta}>
                <span className={state === 'enabled' ? css.stateEnabled : undefined}>{stateLabel}</span>
                {bundle?.version === undefined ? null : <span className={css.version}>{bundle.version}</span>}
              </div>
              <div className={css.actions}>
                {state === 'missing' ? (
                  <button type='button' className={`${css.action} ${css.primary}`} disabled={busy !== null}
                    onClick={() => { void run(entry, 'install') }}>
                    {busyKind === 'install' ? t('installing') : t('install')}
                  </button>
                ) : (
                  <>
                    <button type='button' className={css.action} disabled={busy !== null}
                      onClick={() => { void run(entry, state === 'enabled' ? 'disable' : 'enable') }}>
                      {isBusy && (busyKind === 'enable' || busyKind === 'disable') ? t('working') : state === 'enabled' ? t('disable') : t('enable')}
                    </button>
                    <button type='button' className={css.action} disabled={busy !== null}
                      onClick={() => { void run(entry, 'uninstall') }}>
                      {busyKind === 'uninstall' ? t('working') : t('uninstall')}
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {actionError === null ? null : <p className={css.error} role='alert'>{actionError}</p>}
      {notice === null ? null : <p className={css.notice} role='status'>{notice}</p>}
      <p className={css.note}>{t('probeNote')}</p>
    </section>
  )
}
