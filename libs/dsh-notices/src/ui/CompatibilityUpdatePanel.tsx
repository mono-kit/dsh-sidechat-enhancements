/** DSH compatibility and compatible-release update section for a plugin page. */
import {
  useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore,
  type ReactElement,
} from 'react'
import {
  Button, IconCheckCircleOutlineRegular, IconWarningOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import {
  collectCompatIssues,
  formatCompatIssues,
  type CompatStatusStore,
} from '@monozx/dsh-compat'
import {
  checkSelfUpdate,
  installSelfUpdate,
  isDshVersionSupported,
  readDshVersion,
  type SelfUpdateCandidate,
  type UpdateReceiptStore,
} from '@monozx/dsh-release'
import type { DshContextLike } from '@monozx/dsh-release'
import css from './compat.module.css'

type UpdateState =
  | { readonly kind: 'checking' }
  | { readonly kind: 'available'; readonly candidate: SelfUpdateCandidate }
  | { readonly kind: 'none' }
  | { readonly kind: 'unavailable'; readonly reason: string }
  | { readonly kind: 'installing'; readonly candidate: SelfUpdateCandidate }
  | { readonly kind: 'installed'; readonly candidate: SelfUpdateCandidate; readonly restartRequired: boolean }
  | { readonly kind: 'failed'; readonly candidate: SelfUpdateCandidate | undefined; readonly error: string }

/** Inputs for the Plugins-page compatibility/update section. */
export interface CompatibilityUpdatePanelProps {
  readonly ctx: Pick<DshContextLike, 'get'>
  readonly t: (key: string) => string
  readonly packageName: string
  readonly installedVersion: string
  readonly support: { readonly supportedRange: string; readonly baseline: string }
  readonly compatStatus: CompatStatusStore
  readonly receipts: UpdateReceiptStore
  readonly compatExcludeFeatures?: readonly string[]
}

/**
 * Show the running DSH compatibility state, unavailable features, and the
 * newest npm release whose support.json accepts this DSH version.
 * @param props - plugin identity, support policy, compat store and translator.
 * @returns the compatibility/update section.
 */
export function CompatibilityUpdatePanel({
  ctx, t, packageName, installedVersion, support, compatStatus, receipts,
  compatExcludeFeatures,
}: CompatibilityUpdatePanelProps): ReactElement {
  const currentDshVersion = useMemo(() => readDshVersion(ctx), [ctx])
  const compatSnapshot = useSyncExternalStore(compatStatus.subscribe, compatStatus.getSnapshot)
  const issues = useMemo(
    () => collectCompatIssues(compatSnapshot, { excludeFeatures: compatExcludeFeatures ?? [] }),
    [compatSnapshot, compatExcludeFeatures],
  )
  const issueText = useMemo(() => formatCompatIssues(issues, t), [issues, t])
  const [update, setUpdate] = useState<UpdateState>({ kind: 'checking' })
  const checkSequence = useRef(0)

  const checkForUpdate = useCallback(async (): Promise<void> => {
    const sequence = ++checkSequence.current
    if (currentDshVersion === undefined) {
      setUpdate({ kind: 'unavailable', reason: t('compatUnknown') })
      return
    }
    setUpdate({ kind: 'checking' })
    try {
      const result = await checkSelfUpdate(ctx, currentDshVersion, { packageName, installedVersion })
      if (sequence !== checkSequence.current) return
      if (result.status === 'available') {
        setUpdate({ kind: 'available', candidate: result.candidate })
      } else if (result.status === 'none') {
        setUpdate({ kind: 'none' })
      } else {
        setUpdate({ kind: 'unavailable', reason: result.reason })
      }
    } catch (error) {
      if (sequence !== checkSequence.current) return
      setUpdate({ kind: 'unavailable', reason: error instanceof Error ? error.message : String(error) })
    }
  }, [ctx, currentDshVersion, packageName, installedVersion, t])

  useEffect(() => {
    void checkForUpdate()
    return () => { checkSequence.current += 1 }
  }, [checkForUpdate])

  const runUpdate = useCallback(async (candidate: SelfUpdateCandidate): Promise<void> => {
    const sequence = ++checkSequence.current
    setUpdate({ kind: 'installing', candidate })
    receipts.write(installedVersion, candidate.version)
    try {
      const outcome = await installSelfUpdate(ctx, { packageName, installedVersion }, candidate)
      if (sequence !== checkSequence.current) return
      if (outcome.ok) {
        setUpdate({ kind: 'installed', candidate, restartRequired: outcome.restartRequired })
      } else {
        receipts.clear()
        setUpdate({ kind: 'failed', candidate, error: outcome.error ?? t('compatUpdateFailed') })
      }
    } catch (error) {
      receipts.clear()
      setUpdate({
        kind: 'failed',
        candidate,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }, [ctx, installedVersion, packageName, receipts, t])

  const supported = currentDshVersion !== undefined && isDshVersionSupported(currentDshVersion, support.supportedRange)
  const unknownVersion = currentDshVersion === undefined
  const hasIssues = issues.length > 0
  const compatibilityText = unknownVersion
    ? t('compatUnknown')
    : supported
      ? t('compatSupported')
      : hasIssues ? t('compatUnsupportedWithIssues') : t('compatUnsupportedNoIssues')
  const compatibilityIcon = supported
    ? <IconCheckCircleOutlineRegular size={14} aria-hidden />
    : <IconWarningOutlineRegular size={14} aria-hidden />
  const compatibilityClass = supported ? css.compatStatusSuccess : css.compatStatusWarning
  const busy = update.kind === 'checking' || update.kind === 'installing'
  const candidate = update.kind === 'available' || update.kind === 'installing'
    || update.kind === 'installed' || update.kind === 'failed' ? update.candidate : undefined
  const updateText = update.kind === 'checking'
    ? t('compatUpdateChecking')
    : update.kind === 'available'
      ? t('compatUpdateAvailable').replace('{version}', update.candidate.version)
      : update.kind === 'none'
        ? t('compatUpdateNone')
        : update.kind === 'unavailable'
          ? t('compatUpdateUnavailable')
          : update.kind === 'installing'
            ? t('compatUpdateInstalling').replace('{version}', update.candidate.version)
            : update.kind === 'installed'
              ? (update.restartRequired
                  ? t('compatUpdateRestart').replace('{version}', update.candidate.version)
                  : t('compatUpdateInstalled').replace('{version}', update.candidate.version))
              : t('compatUpdateFailed')
  const updateNote = update.kind === 'unavailable' || update.kind === 'failed'
    ? update.kind === 'unavailable' ? update.reason : update.error
    : undefined
  const updateTone = update.kind === 'installed' && !update.restartRequired
    ? css.compatStatusSuccess
    : update.kind === 'failed' || update.kind === 'unavailable'
      ? css.compatStatusWarning
      : css.compatStatusInfo

  return (
    <section className={css.compatPanel} aria-label={t('compatPanelTitle')}>
      <div className={css.compatHeader}>
        <div>
          <h3>{t('compatPanelTitle')}</h3>
          <p>{t('compatPanelHint')}</p>
        </div>
        <span className={css.compatHeaderAction}>
          <Button size='sm' variant='outline' disabled={busy} onClick={() => { void checkForUpdate() }}>
            {update.kind === 'checking' ? t('compatUpdateChecking') : t('compatUpdateCheck')}
          </Button>
        </span>
      </div>
      <div className={css.compatCard}>
        <div className={css.compatRow}>
          <div className={css.compatRowMain}>
            <strong className={css.compatLabel}>{t('compatDshVersion')}</strong>
            <code className={css.compatValue}>{currentDshVersion ?? t('compatUnknown')}</code>
          </div>
          <div className={css.compatRowMain}>
            <strong className={css.compatLabel}>{t('compatDeclaredSupport')}</strong>
            <code className={css.compatValue}>{support.supportedRange}</code>
            <span className={css.compatNote}>{t('compatBaseline').replace('{baseline}', support.baseline)}</span>
          </div>
        </div>
        <div className={css.compatRow}>
          <div className={css.compatRowMain}>
            <strong className={css.compatLabel}>{t('compatCompatibility')}</strong>
            <span className={`${css.compatStatus} ${compatibilityClass}`} role='status'>
              {compatibilityIcon}
              {compatibilityText}
            </span>
            {hasIssues ? (
              <pre className={css.compatIssueList} aria-label={t('compatIssues')}>{issueText}</pre>
            ) : null}
          </div>
        </div>
        <div className={css.compatRow}>
          <div className={css.compatRowMain}>
            <strong className={css.compatLabel}>{t('compatUpdateTitle')}</strong>
            <span className={`${css.compatStatus} ${updateTone}`} role='status' aria-live='polite'>
              {updateText}
            </span>
            {updateNote === undefined ? null : <span className={css.compatNote}>{updateNote}</span>}
          </div>
          {candidate === undefined || update.kind === 'installed' ? null : (
            <Button size='sm' variant='primary' disabled={busy} onClick={() => { void runUpdate(candidate) }}>
              {update.kind === 'installing'
                ? t('compatUpdateInstalling').replace('{version}', candidate.version)
                : t('compatUpdateInstall').replace('{version}', candidate.version)}
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
