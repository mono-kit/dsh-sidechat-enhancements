#!/usr/bin/env node
/**
 * Publish compatibility evidence to a public `ci-artifacts` branch and update
 * one bot-managed PR comment. Runs from the trusted default branch via
 * workflow_run; it never executes PR code or secrets from the test job.
 */
import { spawnSync } from 'node:child_process'
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const COMMENT_MARKER = '<!-- dsh-compat-matrix -->'

export function rawEvidenceUrl({ repo, branch = 'ci-artifacts', pr, runId, file = 'summary.png' }) {
  return `https://raw.githubusercontent.com/${repo}/${branch}/pr-${pr}/${runId}/${file}`
}

export function buildComment({ repo, pr, runId, headSha, evidenceUrl, runUrl, failed = false, summary = '' }) {
  const headline = failed ? '❌ DSH compatibility matrix reported failures' : '✅ DSH compatibility matrix passed'
  const details = summary.trim() === ''
    ? ''
    : `\n<details>\n<summary>Detailed results</summary>\n\n${summary.trim()}\n\n</details>\n`
  return [
    COMMENT_MARKER,
    '## DSH compatibility matrix',
    '',
    evidenceUrl === undefined
      ? 'The compatibility evidence artifact was not produced for this run.'
      : `![DSH compatibility matrix summary](${evidenceUrl})`,
    '',
    `**Result:** ${headline}`,
    '',
    `- Workflow run: [${runId}](${runUrl})`,
    `- Commit: \`${headSha}\``,
    details,
  ].join('\n')
}

function findFile(directory, name) {
  if (!existsSync(directory)) return undefined
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isFile() && entry.name === name) return path
    if (entry.isDirectory()) {
      const nested = findFile(path, name)
      if (nested !== undefined) return nested
    }
  }
  return undefined
}

function git(args, cwd, token, allowFailure = false) {
  const header = `http.extraheader=AUTHORIZATION: bearer ${token}`
  const result = spawnSync('git', ['-c', header, ...args], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'github-actions[bot]',
      GIT_AUTHOR_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
      GIT_COMMITTER_NAME: 'github-actions[bot]',
      GIT_COMMITTER_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com',
    },
  })
  if (result.status !== 0 && !allowFailure) {
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr || result.stdout}`)
  }
  return result
}

async function githubRequest(token, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'dsh-compat-evidence',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers ?? {}),
    },
  })
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${await response.text()}`)
  return response.status === 204 ? undefined : await response.json()
}

async function resolvePr({ token, repo, explicitPr, headSha }) {
  if (explicitPr !== undefined && explicitPr !== '') return Number(explicitPr)
  if (!headSha) throw new Error('PR number and head SHA are both unavailable')
  const pulls = await githubRequest(token, `https://api.github.com/repos/${repo}/commits/${headSha}/pulls`)
  const open = pulls.find(pull => pull.state === 'open') ?? pulls[0]
  if (open === undefined) throw new Error(`no pull request found for commit ${headSha}`)
  return open.number
}

export async function publishEvidence({
  token, repo, pr, runId, artifactsDir, branch = 'ci-artifacts',
  remoteUrl = `https://github.com/${repo}.git`,
}) {
  const summaryFile = findFile(artifactsDir, 'summary.png')
  const reportFile = findFile(artifactsDir, 'report.json')
  const summaryMdFile = findFile(artifactsDir, 'summary.md')
  if (summaryFile === undefined) throw new Error(`no summary.png found under ${artifactsDir}`)
  const work = mkdtempSync(join(tmpdir(), 'dsh-compat-evidence-'))
  try {
    git(['init', '-q'], work, token)
    git(['remote', 'add', 'origin', remoteUrl], work, token)
    const fetched = git([
      'fetch', '--depth=1', 'origin', `refs/heads/${branch}:refs/remotes/origin/${branch}`,
    ], work, token, true)
    if (fetched.status === 0) {
      git(['checkout', '-q', '-B', branch, `refs/remotes/origin/${branch}`], work, token)
    } else {
      git(['checkout', '-q', '--orphan', branch], work, token)
    }
    const destination = join(work, `pr-${pr}`, String(runId))
    mkdirSync(destination, { recursive: true })
    for (const file of [summaryFile, reportFile, summaryMdFile]) {
      if (file !== undefined) copyFileSync(file, join(destination, basename(file)))
    }
    git(['add', '--', `pr-${pr}/${runId}`], work, token)
    const staged = git(['diff', '--cached', '--quiet'], work, token, true)
    if (staged.status !== 0) {
      git(['commit', '-q', '-m', `ci: record DSH compatibility evidence for PR #${pr} (${runId})`], work, token)
      git(['push', '-q', 'origin', `HEAD:refs/heads/${branch}`], work, token)
    }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

async function upsertComment({ token, repo, pr, body }) {
  const issueUrl = `https://api.github.com/repos/${repo}/issues/${pr}/comments`
  const comments = await githubRequest(token, `${issueUrl}?per_page=100`)
  const existing = comments.find(comment => typeof comment.body === 'string' && comment.body.includes(COMMENT_MARKER))
  if (existing !== undefined) {
    await githubRequest(token, `https://api.github.com/repos/${repo}/issues/comments/${existing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ body }),
    })
    return existing.html_url
  }
  const created = await githubRequest(token, issueUrl, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
  return created.html_url
}

async function main() {
  const args = process.argv.slice(2)
  const option = name => {
    const index = args.indexOf(name)
    return index >= 0 ? args[index + 1] : undefined
  }
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN
  const repo = process.env.GITHUB_REPOSITORY
  if (!token || !repo) throw new Error('GH_TOKEN/GITHUB_TOKEN and GITHUB_REPOSITORY are required')
  const artifactsDir = option('--artifacts') ?? 'compat-evidence'
  const runId = option('--run-id') ?? process.env.RUN_ID
  const headSha = option('--sha') ?? process.env.HEAD_SHA ?? ''
  if (!runId) throw new Error('--run-id or RUN_ID is required')
  const pr = await resolvePr({
    token, repo, explicitPr: option('--pr') ?? process.env.PR_NUMBER, headSha,
  })
  const runUrl = `https://github.com/${repo}/actions/runs/${runId}`
  const reportPath = findFile(artifactsDir, 'report.json')
  let failed = false
  let summary = ''
  let evidenceUrl
  let body
  if (existsSync(artifactsDir) && reportPath !== undefined) {
    const report = JSON.parse(readFileSync(reportPath, 'utf8'))
    failed = report.results?.some(result => result.status !== 'passed') === true
    const summaryFile = findFile(artifactsDir, 'summary.md')
    if (summaryFile !== undefined) summary = readFileSync(summaryFile, 'utf8')
    await publishEvidence({ token, repo, pr, runId, artifactsDir })
    evidenceUrl = rawEvidenceUrl({ repo, pr, runId })
    body = buildComment({ repo, pr, runId, headSha, evidenceUrl, runUrl, failed, summary })
  } else {
    failed = true
    body = buildComment({ repo, pr, runId, headSha, runUrl, failed })
  }
  const commentUrl = await upsertComment({ token, repo, pr, body })
  process.stdout.write(`[dsh-compat] PR #${pr} comment updated: ${commentUrl}\n`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await main()
}
