/** JSON, Markdown, HTML and PR-ready overview image for compatibility matrix runs. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function statusLabel(status) {
  return status === 'passed' ? 'PASS' : 'FAIL'
}

function escapeMarkdownCell(value) {
  return String(value).replaceAll('|', '\\|').replaceAll('\n', '<br>')
}

export function renderSummaryMarkdown(results) {
  const lines = [
    '| Package | DSH | Scenario | Result | Time | Failure |',
    '| --- | --- | --- | --- | ---: | --- |',
  ]
  for (const result of results) {
    lines.push(`| ${escapeMarkdownCell(result.packageName)} | ${escapeMarkdownCell(result.dshVersion)} | ${escapeMarkdownCell(result.scenarioId)} | ${result.status === 'passed' ? '✅ passed' : '❌ failed'} | ${(result.durationMs / 1000).toFixed(1)}s | ${escapeMarkdownCell(result.error ?? '')} |`)
  }
  return `${lines.join('\n')}\n`
}

export function renderReportHtml({ results, generatedAt }) {
  const cards = results.map(result => {
    const shots = (result.screenshots ?? []).map(shot => `
        <figure>
          <img src="./${escapeHtml(shot.path)}" alt="${escapeHtml(shot.label ?? shot.id ?? 'screenshot')}">
          <figcaption>${escapeHtml(shot.label ?? shot.id ?? '')}</figcaption>
        </figure>`).join('')
    return `
      <section class="result ${result.status}">
        <header>
          <div>
            <h2>${escapeHtml(result.packageName)} · DSH ${escapeHtml(result.dshVersion)} · ${escapeHtml(result.scenarioId)}</h2>
            <p class="meta">${escapeHtml(result.packageVersion ?? '')} · ${escapeHtml(result.feature ?? '')} · ${(result.durationMs / 1000).toFixed(1)}s</p>
          </div>
          <span class="badge">${statusLabel(result.status)}</span>
        </header>
        ${result.error === undefined ? '' : `<pre class="error">${escapeHtml(result.error)}</pre>`}
        ${result.notes?.length ? `<ul class="notes">${result.notes.map(note => `<li>${escapeHtml(note)}</li>`).join('')}</ul>` : ''}
        <div class="shots">${shots}</div>
      </section>`
  }).join('\n')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DSH compatibility matrix</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; width: 1280px; background: #0d1117; color: #e6edf3; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  h1 { margin: 0 0 4px; font-size: 24px; font-weight: 650; }
  .lead { margin: 0 0 20px; color: #8b949e; font-size: 13px; }
  .result { margin: 0 0 18px; padding: 16px; border: 1px solid #30363d; border-radius: 12px; background: #161b22; }
  .result.failed { border-color: #f85149; }
  header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
  h2 { margin: 0; font-size: 16px; font-weight: 600; }
  .meta { margin: 4px 0 12px; color: #8b949e; font-size: 12px; }
  .badge { flex: none; padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; letter-spacing: .04em; background: #238636; color: white; }
  .result.failed .badge { background: #da3633; }
  .error { margin: 0 0 12px; padding: 10px 12px; border-radius: 8px; background: #2d1517; color: #ffb4af; font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap; }
  .notes { margin: 0 0 10px; padding-left: 18px; color: #8b949e; font-size: 12px; }
  .shots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  figure { margin: 0; min-width: 0; }
  img { display: block; width: 100%; height: auto; border-radius: 6px; border: 1px solid #30363d; }
  figcaption { margin-top: 5px; color: #8b949e; font-size: 11px; line-height: 1.35; }
</style>
</head>
<body>
  <h1>DSH compatibility matrix</h1>
  <p class="lead">Real DSH Web clients with isolated profiles and a deterministic local mock model · generated ${escapeHtml(generatedAt)}</p>
  ${cards}
</body>
</html>
`
}

export function writeReports({ outDir, results, metadata = {} }) {
  mkdirSync(outDir, { recursive: true })
  const generatedAt = new Date().toISOString()
  const report = { generatedAt, ...metadata, results }
  writeFileSync(join(outDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
  writeFileSync(join(outDir, 'summary.md'), renderSummaryMarkdown(results))
  writeFileSync(join(outDir, 'report.html'), renderReportHtml({ results, generatedAt }))
  return report
}

/**
 * Screenshot the generated HTML report into a compact image suitable for a PR comment.
 * @param outDir directory containing report.html.
 */
export async function captureReportImage(outDir) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    ...(process.env.DSH_MATRIX_CHROME_PATH
      ? { executablePath: process.env.DSH_MATRIX_CHROME_PATH }
      : { channel: process.env.DSH_MATRIX_BROWSER_CHANNEL || 'chrome' }),
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.goto(pathToFileURL(join(outDir, 'report.html')).href, { waitUntil: 'load' })
    await page.evaluate(async () => {
      await Promise.all([...document.images].map(image => image.complete
        ? Promise.resolve()
        : new Promise(resolve => { image.onload = resolve; image.onerror = resolve })))
    })
    const path = join(outDir, 'summary.png')
    await page.screenshot({ path, fullPage: true })
    return path
  } finally {
    await browser.close()
  }
}
