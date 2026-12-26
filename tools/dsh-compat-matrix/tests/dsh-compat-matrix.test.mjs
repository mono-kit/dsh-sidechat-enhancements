import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { pickPluginVersion, resolvePackagePlan, resolveTargets } from '../src/matrix.mjs'
import { renderReportHtml, renderSummaryMarkdown } from '../src/report.mjs'
import {
  buildComment, publishEvidence, rawEvidenceUrl, COMMENT_MARKER,
} from '../src/publish.mjs'

const support = {
  dsh: { baseline: '0.3.0-rc.2', supportedRange: '^0.3.0-rc.2' },
  requiredPlugins: {
    '@deepseek-ai/dsh-client-ui-sidechat': { minimumVersion: '0.3.0-rc.2' },
  },
}
const versions = [
  '0.2.3-alpha.4', '0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3',
  '0.3.0-rc.4', '0.3.0-rc.5', '0.4.0-alpha.1', '0.4.0-alpha.2',
]

describe('DSH compatibility matrix resolution', () => {
  it('keeps baseline and the newest supported version for PRs', () => {
    assert.deepEqual(resolveTargets({ support, versions, profile: 'pr' }), ['0.3.0-rc.2', '0.3.0-rc.5'])
  })

  it('runs every published version inside the supported range for the full profile', () => {
    assert.deepEqual(resolveTargets({ support, versions, profile: 'full' }), [
      '0.3.0-rc.2', '0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5',
    ])
  })

  it('accepts explicit targets for local investigations and rejects malformed versions', () => {
    assert.deepEqual(resolveTargets({ support, versions, explicit: ['0.4.0-alpha.2', '0.3.0-rc.3'] }), [
      '0.3.0-rc.3', '0.4.0-alpha.2',
    ])
    assert.throws(() => resolveTargets({ support, versions, explicit: ['not-a-version'] }), /invalid explicit DSH version/u)
  })

  it('pairs a companion plugin no newer than its DSH target', () => {
    assert.equal(pickPluginVersion({
      availableVersions: versions,
      minimumVersion: '0.3.0-rc.2',
      dshVersion: '0.3.0-rc.3',
    }), '0.3.0-rc.3')
    assert.equal(pickPluginVersion({
      availableVersions: ['0.3.0-rc.2', '0.4.0-alpha.1'],
      minimumVersion: '0.3.0-rc.2',
      dshVersion: '0.3.0-rc.5',
    }), '0.3.0-rc.2')
  })

  it('resolves required plugins per DSH target without a cross product', async () => {
    const fetchImpl = async () => ({
      ok: true,
      json: async () => ({ versions: Object.fromEntries(versions.map(version => [version, {}])) }),
    })
    const plan = await resolvePackagePlan({ packageInfo: { support }, versions, profile: 'pr', fetchImpl })
    assert.deepEqual(plan.targets.map(target => [target.dshVersion, target.requiredPlugins]), [
      ['0.3.0-rc.2', [{ name: '@deepseek-ai/dsh-client-ui-sidechat', version: '0.3.0-rc.2', minimumVersion: '0.3.0-rc.2' }]],
      ['0.3.0-rc.5', [{ name: '@deepseek-ai/dsh-client-ui-sidechat', version: '0.3.0-rc.5', minimumVersion: '0.3.0-rc.2' }]],
    ])
  })
})

describe('DSH compatibility reports', () => {
  const results = [{
    packageName: '@monozx/example',
    packageVersion: '1.0.0',
    dshVersion: '0.3.0-rc.3',
    scenarioId: 'demo',
    feature: 'demo',
    status: 'failed',
    durationMs: 1234,
    error: 'expected <hint>',
    notes: ['same note'],
    screenshots: [{ label: 'After reload', path: 'targets/demo/screenshots/after.png' }],
  }]

  it('renders a compact markdown table with escaped failure details', () => {
    const markdown = renderSummaryMarkdown(results)
    assert.match(markdown, /❌ failed/u)
    assert.match(markdown, /expected <hint>/u)
  })

  it('renders a PR-ready HTML overview with screenshots and failure state', () => {
    const html = renderReportHtml({ results, generatedAt: '2026-01-01T00:00:00.000Z' })
    assert.match(html, /DSH compatibility matrix/u)
    assert.match(html, /class="result failed"/u)
    assert.match(html, /same note/u)
    assert.match(html, /targets\/demo\/screenshots\/after\.png/u)
  })
})

describe('PR evidence publishing helpers', () => {
  it('builds immutable public raw URLs for evidence images', () => {
    assert.equal(rawEvidenceUrl({
      repo: 'mono-kit/dsh-enhancements', pr: 42, runId: 9001,
    }), 'https://raw.githubusercontent.com/mono-kit/dsh-enhancements/ci-artifacts/pr-42/9001/summary.png')
  })

  it('embeds the summary image and details in one marked bot comment', () => {
    const body = buildComment({
      repo: 'mono-kit/dsh-enhancements',
      pr: 42,
      runId: 9001,
      headSha: 'abc123',
      evidenceUrl: 'https://raw.githubusercontent.com/mono-kit/dsh-enhancements/ci-artifacts/pr-42/9001/summary.png',
      runUrl: 'https://github.com/mono-kit/dsh-enhancements/actions/runs/9001',
      failed: false,
      summary: '| demo | passed |',
    })
    assert.ok(body.startsWith(COMMENT_MARKER))
    assert.match(body, /!\[DSH compatibility matrix summary\]\(https:\/\/raw\.githubusercontent\.com/u)
    assert.match(body, /Workflow run: \[9001\]/u)
    assert.match(body, /Detailed results/u)
    assert.match(body, /DSH compatibility matrix passed/u)
  })

  it('posts a failure comment when the evidence artifact is missing', () => {
    const body = buildComment({
      repo: 'mono-kit/dsh-enhancements',
      pr: 42,
      runId: 9001,
      headSha: 'abc123',
      runUrl: 'https://github.com/mono-kit/dsh-enhancements/actions/runs/9001',
      failed: true,
    })
    assert.match(body, /artifact was not produced/u)
    assert.match(body, /reported failures/u)
  })

  it('publishes evidence files to the ci-artifacts branch without touching source branches', async () => {
    const root = mkdtempSync(join(tmpdir(), 'dsh-compat-publish-test-'))
    try {
      const remote = join(root, 'remote.git')
      const artifacts = join(root, 'artifacts')
      mkdirSync(artifacts, { recursive: true })
      execFileSync('git', ['init', '--bare', '-q', remote])
      writeFileSync(join(artifacts, 'summary.png'), 'png-bytes')
      writeFileSync(join(artifacts, 'summary.md'), '| demo | passed |\n')
      writeFileSync(join(artifacts, 'report.json'), JSON.stringify({ results: [{ status: 'passed' }] }))
      await publishEvidence({
        token: 'local-test-token',
        repo: 'mono-kit/dsh-enhancements',
        pr: 42,
        runId: 9001,
        artifactsDir: artifacts,
        remoteUrl: remote,
      })
      const branchFiles = execFileSync('git', [
        '--git-dir', remote, 'ls-tree', '-r', '--name-only', 'ci-artifacts',
      ], { encoding: 'utf8' }).trim().split('\n')
      assert.deepEqual(branchFiles.sort(), [
        'pr-42/9001/report.json',
        'pr-42/9001/summary.md',
        'pr-42/9001/summary.png',
      ])
      await publishEvidence({
        token: 'local-test-token',
        repo: 'mono-kit/dsh-enhancements',
        pr: 43,
        runId: 9002,
        artifactsDir: artifacts,
        remoteUrl: remote,
      })
      const secondFiles = execFileSync('git', [
        '--git-dir', remote, 'ls-tree', '-r', '--name-only', 'ci-artifacts',
      ], { encoding: 'utf8' }).trim().split('\n')
      assert.equal(secondFiles.length, 6)
      assert.ok(secondFiles.includes('pr-42/9001/summary.png'))
      assert.ok(secondFiles.includes('pr-43/9002/summary.png'))
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
