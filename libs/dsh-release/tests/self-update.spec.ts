import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_REGISTRY, checkSelfUpdate, installSelfUpdate } from '../src/index.ts'

const identity = { packageName: '@monozx/example-plugin', installedVersion: '1.0.0' }
const fetchPack = () => vi.fn(async (url: string) => {
  if (url.includes('registry.npmjs.org')) {
    return {
      ok: true, status: 200, json: async () => ({
        name: identity.packageName,
        'dist-tags': { latest: '1.2.0' },
        versions: { '1.2.0': { name: identity.packageName, version: '1.2.0', dsh: { bundle: { patch: './cordis.patch.yml' } } } },
      }),
    }
  }
  return { ok: true, status: 200, json: async () => ({ dsh: { supportedRange: '^0.4.0-alpha.1' } }) }
})

function ctx(manager: unknown) {
  return { get: (name: string) => name === 'remote.pluginManager' ? manager : undefined }
}

describe('shared self-update helpers', () => {
  it('checks a package identity against npm and plugin manager updatability', async () => {
    const fetch = fetchPack()
    const manager = { listBundles: vi.fn(async () => ({ ok: true, value: [{ name: identity.packageName, update: 'registry' }] })) }
    const result = await checkSelfUpdate(ctx(manager), '0.4.0-alpha.1', identity, { fetch })
    expect(result).toEqual({
      status: 'available', installed: '1.0.0',
      candidate: { version: '1.2.0', registry: DEFAULT_REGISTRY },
    })
    expect(manager.listBundles).toHaveBeenCalledOnce()
  })

  it('installs through the manager using the caller identity', async () => {
    const updateBundle = vi.fn(async () => ({
      ok: true, value: { step: 'install', to: '1.2.0', result: { application: 'applied' } },
    }))
    await expect(installSelfUpdate(ctx({ updateBundle }), identity, {
      version: '1.2.0', registry: DEFAULT_REGISTRY,
    })).resolves.toEqual({ ok: true, restartRequired: false })
    expect(updateBundle).toHaveBeenCalledWith(identity.packageName, '1.2.0', { registry: DEFAULT_REGISTRY })
  })
})
