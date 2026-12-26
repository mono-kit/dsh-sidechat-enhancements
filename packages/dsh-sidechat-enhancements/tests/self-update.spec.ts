/** Independent npm release detection and installation through DSH Plugin Manager. */
import { describe, expect, it, vi } from 'vitest'
import type { ReleaseFetch, ReleaseResponse } from '@monozx/dsh-release-check'
import type { ClientContext } from '../src/client/context.ts'
import {
  SELF_PACKAGE,
  SELF_VERSION,
  checkSelfUpdate,
  installSelfUpdate,
} from '../src/client/notices/updater.ts'

const REGISTRY = 'https://registry.npmjs.org/'
const PACKUMENT_URL = `${REGISTRY}@monozx%2fdsh-sidechat-enhancements`

function response(body: unknown, status = 200): ReleaseResponse {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function candidateTransport(version = '0.4.1', supportedRange = '^0.4.0-alpha.1'): ReleaseFetch {
  const metadata = {
    name: SELF_PACKAGE,
    'dist-tags': { latest: version },
    versions: {
      [version]: {
        name: SELF_PACKAGE,
        version,
        dsh: { bundle: { patch: './cordis.patch.yml' } },
      },
    },
  }
  return async (url: string) => {
    if (url === PACKUMENT_URL) return response(metadata)
    if (url.includes(`@${version}/support.json`)) {
      return response({ dsh: { supportedRange, baseline: '0.4.0-alpha.1' } })
    }
    return response({ error: 'Not found' }, 404)
  }
}

function client(manager: unknown): Pick<ClientContext, 'get'> {
  return {
    get: (name: string) => name === 'remote.pluginManager' ? manager : undefined,
  } as unknown as Pick<ClientContext, 'get'>
}

function registryManager(updateBundle?: unknown): Record<string, unknown> {
  return {
    listBundles: vi.fn(async () => ({
      ok: true as const,
      value: [{ name: SELF_PACKAGE, update: 'registry' }],
    })),
    ...(updateBundle === undefined ? {} : { updateBundle }),
  }
}

describe('checkSelfUpdate', () => {
  it('detects a compatible update directly from npm and confirms DSH can install it', async () => {
    const manager = registryManager()
    const fetch = vi.fn(candidateTransport())

    const result = await checkSelfUpdate(client(manager), '0.4.0-alpha.1', { fetch })

    expect(result).toEqual({
      status: 'available',
      installed: SELF_VERSION,
      candidate: { version: '0.4.1', registry: REGISTRY },
    })
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
      PACKUMENT_URL,
      'https://cdn.jsdelivr.net/npm/@monozx/dsh-sidechat-enhancements@0.4.1/support.json',
    ])
    expect(manager.listBundles).toHaveBeenCalledOnce()
  })

  it('returns none when no release supports the running DSH version and does not consult DSH', async () => {
    const manager = registryManager()
    const fetch = vi.fn(candidateTransport('0.3.9', '^0.3.0-rc.2'))

    const result = await checkSelfUpdate(client(manager), '0.4.0-alpha.1', { fetch })

    expect(result).toEqual({ status: 'none', latestVersion: '0.3.9' })
    expect(manager.listBundles).not.toHaveBeenCalled()
  })

  it('turns npm transport and metadata failures into an error without consulting DSH', async () => {
    const manager = registryManager()
    const fetch: ReleaseFetch = async () => { throw new Error('network down') }

    const result = await checkSelfUpdate(client(manager), '0.4.0-alpha.1', { fetch })

    expect(result).toEqual({ status: 'error', reason: expect.stringContaining('network down') })
    expect(manager.listBundles).not.toHaveBeenCalled()
  })

  it('does not offer automatic update for a local or non-registry installation', async () => {
    const manager = {
      listBundles: vi.fn(async () => ({
        ok: true as const,
        value: [{ name: SELF_PACKAGE, source: 'file:/tmp/sidechat.tgz' }],
      })),
    }

    const result = await checkSelfUpdate(client(manager), '0.4.0-alpha.1', { fetch: candidateTransport() })

    expect(result).toEqual({
      status: 'unavailable',
      reason: 'this installation is not updatable from the npm registry',
    })
    expect(manager.listBundles).toHaveBeenCalledOnce()
  })

  it('reports unavailable when Plugin Manager cannot confirm updatability', async () => {
    const missing = await checkSelfUpdate(client(undefined), '0.4.0-alpha.1', { fetch: candidateTransport() })
    expect(missing).toEqual({ status: 'unavailable', reason: 'Plugin Manager is unavailable' })

    const refused = await checkSelfUpdate(client({
      listBundles: async () => ({ ok: false as const, error: { code: 'gateway/internal', message: 'offline' } }),
    }), '0.4.0-alpha.1', { fetch: candidateTransport() })
    expect(refused).toEqual({ status: 'unavailable', reason: 'offline' })
  })

  it('reports invalid DSH versions as detection errors', async () => {
    const result = await checkSelfUpdate(client(registryManager()), 'not-a-version', { fetch: candidateTransport() })
    expect(result).toEqual({ status: 'error', reason: expect.stringContaining('invalid DSH version') })
  })
})

describe('installSelfUpdate', () => {
  it('updates from the registry that supplied the compatible release', async () => {
    const updateBundle = vi.fn(async () => ({
      ok: true as const,
      value: {
        from: SELF_VERSION, to: '0.4.1', step: 'install' as const,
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
          from: SELF_VERSION, to: '0.4.1', step: 'install' as const,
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
          from: SELF_VERSION, to: '0.4.1', step: 'install' as const,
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
