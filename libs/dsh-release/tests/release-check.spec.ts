import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_REGISTRY,
  findCompatibleRelease,
  type ReleaseFetch,
  type ReleaseResponse,
} from '../src/index.ts'

const PACKAGE_NAME = '@monozx/dsh-sidechat-enhancements'
const PACKUMENT_URL = `${DEFAULT_REGISTRY}@monozx%2fdsh-sidechat-enhancements`
const DSH_03 = { dsh: { baseline: '0.3.0-rc.2', supportedRange: '^0.3.0-rc.2' } }
const DSH_04 = { dsh: { baseline: '0.4.0-alpha.1', supportedRange: '^0.4.0-alpha.1' } }

interface ReleaseFixture {
  readonly version: string
  readonly support?: unknown
  readonly metadataVersion?: string
  readonly bundle?: boolean
  readonly deprecated?: string
}

function response(body: unknown, status = 200): ReleaseResponse {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function packument(releases: readonly ReleaseFixture[], latest?: string): unknown {
  const versions: Record<string, unknown> = {}
  for (const release of releases) {
    versions[release.version] = {
      name: PACKAGE_NAME,
      version: release.metadataVersion ?? release.version,
      ...(release.deprecated === undefined ? {} : { deprecated: release.deprecated }),
      ...(release.bundle === false ? {} : { dsh: { bundle: { patch: './cordis.patch.yml' } } }),
    }
  }
  return { name: PACKAGE_NAME, 'dist-tags': latest === undefined ? {} : { latest }, versions }
}

function transport(
  metadata: unknown,
  supportByVersion: Readonly<Record<string, unknown>>,
): ReleaseFetch {
  return vi.fn(async (url: string) => {
    if (url === PACKUMENT_URL) return response(metadata)
    const match = /@([^/@]+)\/support\.json$/u.exec(url)
    if (match !== null) {
      const support = supportByVersion[match[1] as string]
      if (support !== undefined) return response(support)
    }
    return response({ error: 'Not found' }, 404)
  })
}

describe('findCompatibleRelease', () => {
  it('returns the newest release whose own support.json accepts the running DSH version', async () => {
    const metadata = packument([
      { version: '0.3.2', support: DSH_03 },
      { version: '0.4.0-alpha.1', support: DSH_04 },
      { version: '0.4.0-alpha.2', support: DSH_04 },
    ], '0.3.2')
    const fetch = transport(metadata, {
      '0.3.2': DSH_03,
      '0.4.0-alpha.1': DSH_04,
      '0.4.0-alpha.2': { ...DSH_04, requiredPlugins: { '@deepseek-ai/dsh-client-ui-sidechat': { minimumVersion: '0.4.0-alpha.1' } } },
    })

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      installedVersion: '0.3.1',
      fetch,
    })

    expect(result).toEqual({
      status: 'found',
      latestVersion: '0.3.2',
      release: {
        name: PACKAGE_NAME,
        version: '0.4.0-alpha.2',
        registry: DEFAULT_REGISTRY,
        support: {
          supportedRange: '^0.4.0-alpha.1',
          baseline: '0.4.0-alpha.1',
          requiredPlugins: { '@deepseek-ai/dsh-client-ui-sidechat': { minimumVersion: '0.4.0-alpha.1' } },
        },
      },
    })
    expect(fetch).toHaveBeenCalledWith(PACKUMENT_URL, expect.objectContaining({ signal: expect.any(AbortSignal) }))
  })

  it('returns none when the newest published line does not support the running DSH version', async () => {
    const metadata = packument([
      { version: '0.3.2', support: DSH_03 },
      { version: '0.3.1', support: DSH_03 },
    ], '0.3.2')
    const fetch = transport(metadata, { '0.3.2': DSH_03, '0.3.1': DSH_03 })

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      installedVersion: '0.3.1',
      fetch,
    })

    expect(result).toEqual({ status: 'none', latestVersion: '0.3.2' })
    const requested = vi.mocked(fetch).mock.calls.map(([url]) => url)
    expect(requested.some(url => url.includes('@0.3.1/support.json'))).toBe(false)
  })

  it('finds a compatible update without any matching npm dist-tag', async () => {
    const metadata = packument([
      { version: '0.3.2', support: DSH_03 },
      { version: '0.3.1', support: DSH_03 },
    ], '0.3.2')
    const fetch = transport(metadata, { '0.3.2': DSH_03, '0.3.1': DSH_03 })

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.3.0-rc.2',
      installedVersion: '0.3.1',
      fetch,
    })

    expect(result.status).toBe('found')
    if (result.status === 'found') expect(result.release.version).toBe('0.3.2')
  })

  it('accepts a prerelease whose support range includes the running DSH prerelease', async () => {
    const metadata = packument([
      { version: '0.4.0-alpha.1', support: DSH_04 },
      { version: '0.3.2', support: DSH_03 },
    ], '0.3.2')
    const fetch = transport(metadata, { '0.4.0-alpha.1': DSH_04, '0.3.2': DSH_03 })

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      installedVersion: '0.3.2',
      fetch,
    })

    expect(result.status).toBe('found')
    if (result.status === 'found') expect(result.release.version).toBe('0.4.0-alpha.1')
  })

  it('returns the newest compatible release when no installed version is supplied', async () => {
    const metadata = packument([
      { version: '0.4.0-alpha.1', support: DSH_04 },
      { version: '0.3.2', support: DSH_03 },
    ])
    const fetch = transport(metadata, { '0.4.0-alpha.1': DSH_04, '0.3.2': DSH_03 })

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch,
    })

    expect(result.status).toBe('found')
    if (result.status === 'found') expect(result.release.version).toBe('0.4.0-alpha.1')
  })

  it('ignores older, deprecated, non-bundle and mismatched releases', async () => {
    const metadata = packument([
      { version: '0.4.4', support: DSH_04, deprecated: 'broken build' },
      { version: '0.4.3', support: DSH_04, bundle: false },
      { version: '0.4.2', support: DSH_04, metadataVersion: '0.4.1' },
      { version: '0.4.1', support: DSH_04 },
      { version: '0.4.0', support: DSH_04 },
      { version: '0.3.2', support: DSH_03 },
    ])
    const fetch = transport(metadata, {
      '0.4.4': DSH_04,
      '0.4.3': DSH_04,
      '0.4.2': DSH_04,
      '0.4.1': DSH_04,
      '0.4.0': DSH_04,
      '0.3.2': DSH_03,
    })

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      installedVersion: '0.4.0',
      fetch,
    })

    expect(result.status).toBe('found')
    if (result.status === 'found') expect(result.release.version).toBe('0.4.1')
    const requested = vi.mocked(fetch).mock.calls.map(([url]) => url)
    expect(requested.some(url => url.includes('@0.4.4/'))).toBe(false)
    expect(requested.some(url => url.includes('@0.4.3/'))).toBe(false)
    expect(requested.some(url => url.includes('@0.4.2/'))).toBe(false)
  })

  it('falls back to the next support metadata origin after a failure', async () => {
    const metadata = packument([{ version: '0.4.0-alpha.1', support: DSH_04 }])
    const fetch = vi.fn(async (url: string) => {
      if (url === PACKUMENT_URL) return response(metadata)
      if (url.startsWith('https://cdn.jsdelivr.net/npm/')) return response({ error: 'unavailable' }, 503)
      if (url.startsWith('https://unpkg.com/')) return response(DSH_04)
      return response({}, 404)
    }) satisfies ReleaseFetch

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch,
    })

    expect(result.status).toBe('found')
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual([
      PACKUMENT_URL,
      'https://cdn.jsdelivr.net/npm/@monozx/dsh-sidechat-enhancements@0.4.0-alpha.1/support.json',
      'https://unpkg.com/@monozx/dsh-sidechat-enhancements@0.4.0-alpha.1/support.json',
    ])
  })

  it('skips a release whose support.json is absent and tries an older one', async () => {
    const metadata = packument([
      { version: '0.4.1' },
      { version: '0.4.0', support: DSH_04 },
    ])
    const fetch = transport(metadata, { '0.4.0': DSH_04 })

    const result = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch,
    })

    expect(result.status).toBe('found')
    if (result.status === 'found') expect(result.release.version).toBe('0.4.0')
  })

  it('reports transport, metadata and support-document failures as errors', async () => {
    const offline = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch: async () => { throw new Error('network down') },
    })
    expect(offline).toEqual({ status: 'error', reason: expect.stringContaining('network down') })

    const serverError = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch: async () => response({}, 502),
    })
    expect(serverError).toEqual({ status: 'error', reason: expect.stringContaining('HTTP 502') })

    const badMetadata = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch: async () => response({ versions: 'not-an-object' }),
    })
    expect(badMetadata).toEqual({ status: 'error', reason: expect.stringContaining('invalid npm metadata') })

    const badSupport = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch: async (url: string) => url === PACKUMENT_URL
        ? response(packument([{ version: '0.4.0-alpha.1', support: {} }]))
        : response({ dsh: { supportedRange: '' } }),
    })
    expect(badSupport).toEqual({ status: 'error', reason: expect.stringContaining('invalid support metadata') })
  })

  it('times out and cancels without throwing', async () => {
    const hanging: ReleaseFetch = (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => { reject(new Error('aborted')) }, { once: true })
    })
    const timedOut = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch: hanging,
      timeoutMs: 5,
    })
    expect(timedOut).toEqual({ status: 'error', reason: expect.stringContaining('timed out') })

    const controller = new AbortController()
    controller.abort()
    const cancelled = await findCompatibleRelease({
      packageName: PACKAGE_NAME,
      dshVersion: '0.4.0-alpha.1',
      fetch: hanging,
      signal: controller.signal,
    })
    expect(cancelled).toEqual({ status: 'error', reason: expect.stringContaining('cancelled') })
  })

  it('rejects invalid options before requesting the network', async () => {
    const fetch = vi.fn()
    const base = { packageName: PACKAGE_NAME, dshVersion: '0.4.0-alpha.1', fetch }
    const invalid = [
      await findCompatibleRelease({ ...base, packageName: 'Not A Package' }),
      await findCompatibleRelease({ ...base, dshVersion: 'current' }),
      await findCompatibleRelease({ ...base, installedVersion: '0.4' }),
      await findCompatibleRelease({ ...base, registry: 'ftp://registry' }),
      await findCompatibleRelease({ ...base, supportFile: '../support.json' }),
      await findCompatibleRelease({ ...base, supportBaseUrls: ['not a url'] }),
      await findCompatibleRelease({ ...base, timeoutMs: 0 }),
    ]
    for (const result of invalid) expect(result.status).toBe('error')
    expect(fetch).not.toHaveBeenCalled()
  })
})
