/** Compatible release lookup and installation through DSH's Plugin Manager. */
import { describe, expect, it, vi } from 'vitest'
import type { ClientContext } from '../src/client/context.ts'
import {
  SELF_PACKAGE,
  checkSelfUpdate,
  installSelfUpdate,
  releaseTagForDsh,
  selectSelfUpdate,
  type SelfUpdateVersion,
  type SelfUpdateVersionList,
} from '../src/client/notices/updater.ts'

const REGISTRY = 'https://registry.npmjs.org/'

function version(overrides: Partial<SelfUpdateVersion> = {}): SelfUpdateVersion {
  return {
    version: '0.4.0', tags: ['latest'], prerelease: false, bundle: true, ...overrides,
  }
}

function listed(versions: readonly SelfUpdateVersion[]): SelfUpdateVersionList {
  return { status: 'listed', installed: '0.3.1', registry: REGISTRY, versions }
}

function client(manager: unknown): Pick<ClientContext, 'get'> {
  return {
    get: (name: string) => name === 'remote.pluginManager' ? manager : undefined,
  } as unknown as Pick<ClientContext, 'get'>
}

describe('releaseTagForDsh', () => {
  it('maps a DSH release to its major.minor dist-tag', () => {
    expect(releaseTagForDsh('0.4.0-alpha.1')).toBe('dsh-0.4')
    expect(releaseTagForDsh('v1.2.3+build.4')).toBe('dsh-1.2')
    expect(releaseTagForDsh('not-a-version')).toBeUndefined()
  })
})

describe('selectSelfUpdate', () => {
  it('picks the newest stable non-deprecated bundle tagged for the running DSH line', () => {
    const list = listed([
      version({ version: '0.5.0', tags: ['dsh-0.5'] }),
      version({ version: '0.5.0-rc.1', tags: ['latest', 'dsh-0.4'], prerelease: true }),
      version({ version: '0.4.3', tags: ['dsh-0.4'], incompatible: { runtimeVersion: '0.4.0-alpha.1' } }),
      version({ version: '0.4.2', tags: ['dsh-0.4'], deprecated: 'broken release' }),
      version({ version: '0.4.1', tags: ['latest', 'dsh-0.4'] }),
      version({ version: '0.4.0', tags: ['dsh-0.4'] }),
    ])
    expect(selectSelfUpdate(list, '0.4.0-alpha.1')).toEqual({ version: '0.4.1', registry: REGISTRY })
  })

  it('returns nothing when no release carries the running DSH line tag', () => {
    expect(selectSelfUpdate(listed([version({ tags: ['latest', 'dsh-0.3'] })]), '0.4.0-alpha.1')).toBeUndefined()
    expect(selectSelfUpdate(listed([version({ bundle: false, tags: ['dsh-0.4'] })]), '0.4.0-alpha.1')).toBeUndefined()
    expect(selectSelfUpdate({
      status: 'refused', problem: 'not-updatable', reason: 'installed from a local link',
    }, '0.4.0-alpha.1')).toBeUndefined()
    expect(selectSelfUpdate(listed([version({ tags: ['dsh-0.4'] })]), 'invalid')).toBeUndefined()
  })
})

describe('checkSelfUpdate', () => {
  it('reports the compatible candidate and registry returned by DSH', async () => {
    const listVersions = vi.fn(async () => ({
      ok: true as const, value: listed([version({ version: '0.4.1', tags: ['latest', 'dsh-0.4'] })]),
    }))
    const result = await checkSelfUpdate(client({ listVersions }), '0.4.0-alpha.1')
    expect(listVersions).toHaveBeenCalledExactlyOnceWith(SELF_PACKAGE, {})
    expect(result).toEqual({
      status: 'available', installed: '0.3.1', candidate: { version: '0.4.1', registry: REGISTRY },
    })
  })

  it('distinguishes no matching release from an unavailable updater', async () => {
    const none = await checkSelfUpdate(client({
      listVersions: async () => ({ ok: true as const, value: listed([version({ tags: ['latest'] })]) }),
    }), '0.4.0-alpha.1')
    expect(none).toEqual({ status: 'none' })

    const local = await checkSelfUpdate(client({
      listVersions: async () => ({
        ok: true as const,
        value: { status: 'refused', problem: 'not-updatable', reason: 'installed from a local link' },
      }),
    }), '0.4.0-alpha.1')
    expect(local).toEqual({ status: 'unavailable', reason: 'installed from a local link' })

    const missing = await checkSelfUpdate(client(undefined), '0.4.0-alpha.1')
    expect(missing.status).toBe('unavailable')
  })

  it('turns registry errors and rejections into an unavailable update action', async () => {
    const refused = await checkSelfUpdate(client({
      listVersions: async () => ({
        ok: false as const,
        error: { code: 'gateway/internal', message: 'offline' },
      }),
    }), '0.4.0-alpha.1')
    expect(refused).toEqual({ status: 'error', reason: 'offline' })

    const thrown = await checkSelfUpdate(client({
      listVersions: async () => { throw new Error('transport down') },
    }), '0.4.0-alpha.1')
    expect(thrown).toEqual({ status: 'error', reason: 'transport down' })
  })
})

describe('installSelfUpdate', () => {
  it('updates from the registry that supplied the compatible release', async () => {
    const updateBundle = vi.fn(async () => ({
      ok: true as const,
      value: {
        from: '0.3.1', to: '0.4.1', step: 'install' as const,
        result: { changed: true, application: 'applied' as const, stage: 'install' as const, target: SELF_PACKAGE },
      },
    }))
    const outcome = await installSelfUpdate(client({ updateBundle }), { version: '0.4.1', registry: REGISTRY })
    expect(updateBundle).toHaveBeenCalledExactlyOnceWith(SELF_PACKAGE, '0.4.1', { registry: REGISTRY })
    expect(outcome).toEqual({ ok: true, restartRequired: false })
  })

  it('reports when the applied update needs a DSH restart', async () => {
    const outcome = await installSelfUpdate(client({
      updateBundle: async () => ({
        ok: true as const,
        value: {
          from: '0.3.1', to: '0.4.1', step: 'install' as const,
          result: {
            changed: true, application: 'restart-required' as const, stage: 'install' as const,
            target: SELF_PACKAGE, restartReason: 'no-hmr' as const,
          },
        },
      }),
    }), { version: '0.4.1', registry: REGISTRY })
    expect(outcome).toEqual({ ok: true, restartRequired: true })
  })

  it('reports a failed or refused update without claiming success', async () => {
    const failed = await installSelfUpdate(client({
      updateBundle: async () => ({
        ok: true as const,
        value: {
          from: '0.3.1', to: '0.4.1', step: 'install' as const,
          result: {
            changed: false, application: 'failed' as const, stage: 'install' as const,
            target: SELF_PACKAGE, error: { code: 'incompatible-version', diagnostic: 'registry rejected 0.4.1' },
          },
        },
      }),
    }), { version: '0.4.1', registry: REGISTRY })
    expect(failed).toEqual({ ok: false, restartRequired: false, error: 'registry rejected 0.4.1' })

    const refused = await installSelfUpdate(client({
      updateBundle: async () => ({ ok: false as const, error: { code: 'gateway/internal', message: 'offline' } }),
    }), { version: '0.4.1', registry: REGISTRY })
    expect(refused).toEqual({ ok: false, restartRequired: false, error: 'offline' })

    const thrown = await installSelfUpdate(client({
      updateBundle: async () => { throw new Error('transport down') },
    }), { version: '0.4.1', registry: REGISTRY })
    expect(thrown).toEqual({ ok: false, restartRequired: false, error: 'transport down' })

    const missing = await installSelfUpdate(client(undefined), { version: '0.4.1', registry: REGISTRY })
    expect(missing.ok).toBe(false)
  })
})
