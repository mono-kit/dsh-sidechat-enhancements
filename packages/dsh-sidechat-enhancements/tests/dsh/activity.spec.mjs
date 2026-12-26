/** Real DSH client scenario for the sidechat activity indicators. */
import assert from 'node:assert/strict'

function mainComposer(page) {
  return page.getByRole('textbox', {
    name: /Describe what you want to build|Message or run a task/,
  }).and(page.locator('[data-composer-input="true"]:not([data-sidebar-right-session] *)')).first()
}

function sidechatComposer(page) {
  return page.locator('[data-sidebar-right-session]:visible [data-composer-input="true"]').last()
}

function sessionRow(page) {
  return page.locator('[data-row-key^="session:"]').first()
}

async function waitForRowTitle(page, title, timeout = 25000) {
  await page.waitForFunction(expected => {
    const row = document.querySelector('[data-row-key^="session:"]')
    return row?.textContent?.includes(expected) === true
  }, title, { timeout })
}

async function dismissNoticeIfPresent(page) {
  const button = page.getByRole('button', { name: /^(Continue|继续)$/ })
  try {
    await button.first().waitFor({ state: 'visible', timeout: 1500 })
    await button.first().click()
  } catch {
    // Not every DSH target shows the first-run notice after this point.
  }
}

async function createSidechat(page) {
  const composer = mainComposer(page)
  await composer.fill('/side')
  try {
    await page.getByRole('option', { name: /Side conversation|Side chat|侧聊|侧边对话/ }).first()
      .waitFor({ state: 'visible', timeout: 5000 })
  } catch {
    // Enter still selects a single auto-selected command suggestion.
  }
  await page.keyboard.press('Enter')
  const side = sidechatComposer(page)
  await side.waitFor({ state: 'visible', timeout: 20000 })
  await page.waitForTimeout(400)
  return side
}

export default {
  id: 'activity',
  feature: 'activity',
  timeoutMs: 150000,
  async run({ page, screenshot, note, slowMs }) {
    // The mock title generator names the fresh main Session "Activity lab".
    const composer = mainComposer(page)
    await composer.fill('Activity lab: main session for compatibility matrix.')
    await page.keyboard.press('Enter')
    await waitForRowTitle(page, 'Activity lab')
    assert.equal(await sessionRow(page).locator('[role="img"]:visible').count(), 0)

    // First sidechat: pending question should be a hint, not a left yellow dot.
    const questionSide = await createSidechat(page)
    await questionSide.fill('[MOCK:QUESTION] Ask the compatibility scenario question before continuing.')
    await page.keyboard.press('Enter')
    const row = sessionRow(page)
    const hint = row.locator('[data-sidechat-row-hint]')
    await hint.waitFor({ state: 'visible', timeout: 25000 })
    assert.equal((await hint.textContent()).trim(), 'Waiting for answer')
    assert.equal(await row.locator('[role="img"]:visible').count(), 0)
    assert.equal(await row.locator('[data-state="warning"]:visible').count(), 0)
    const firstSideTab = page.locator('[data-dockkit-tab]').first()
    await firstSideTab.waitFor({ state: 'visible', timeout: 20000 })
    await screenshot('01-pending', 'Pending question: inline hint only; no leading dot')
    note('Pending question is rendered as an inline hint with no leading yellow dot')

    // Second sidechat: while it runs, the row must show loading instead of unread.
    const slowSide = await createSidechat(page)
    await page.locator('[data-dockkit-tab]').nth(1).waitFor({ state: 'visible', timeout: 20000 })
    await slowSide.fill('[MOCK:SLOW] Run a slow compatibility response while another tab is selected.')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(500)
    await firstSideTab.click()
    const running = row.locator('[role="img"][aria-label="Running"]')
    await running.waitFor({ state: 'visible', timeout: 15000 })
    assert.equal(await row.locator('[role="img"][aria-label="Unread reply"]').count(), 0)
    assert.equal(await hint.textContent(), 'Waiting for answer')
    await screenshot('02-loading', 'Running: spinner overrides unread; pending hint remains')
    note('Loading spinner replaces the unread dot while a sidechat is running')

    // Once the background sidechat completes, the row and its right tab both turn unread.
    const unread = row.locator('[role="img"][aria-label="Unread reply"]')
    await unread.waitFor({ state: 'visible', timeout: slowMs + 25000 })
    assert.equal(await running.count(), 0)
    assert.equal(await row.locator('[role="img"][aria-label="Unread reply"]:visible').count(), 1)
    await page.waitForFunction(() => {
      const tabs = [...document.querySelectorAll('[data-dockkit-tab]')]
      return tabs[1]?.textContent?.includes('New reply, unread') === true
    }, undefined, { timeout: 5000 })
    await screenshot('03-unread', 'Completed in background: green unread dot + pending hint')
    note('Completed background sidechat shows a green unread dot on the row and its tab')

    // Reloading with the existing unread record must not resurrect a legacy green dot.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await dismissNoticeIfPresent(page)
    await mainComposer(page).waitFor({ state: 'visible', timeout: 20000 })
    await hint.waitFor({ state: 'visible', timeout: 20000 })
    await page.waitForTimeout(1200)
    assert.equal(await row.locator('[role="img"][aria-label="Unread reply"]').count(), 0)
    assert.equal(await row.locator('[role="img"][aria-label="Running"]').count(), 0)
    assert.equal(await row.locator('[role="img"]:visible').count(), 0)
    await screenshot('04-after-reload', 'After reload: legacy unread suppressed; hint remains')
    note('After reload the legacy unread baseline suppresses the old green dot')
  },
}
