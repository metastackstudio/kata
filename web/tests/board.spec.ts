import { expect, test } from './fixtures'

test.use({ trace: 'off' })

test('a card opened on a phone fills the screen with a finger-sized close button', async ({
  page,
  kata,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const credentials = await kata.launch(page)
  const issue = await kata.seedIssue(page, credentials, { title: 'Phone-sized board card' })
  await page.goto(`${kata.origin}/kata?scope=${kata.projectUID}&layout=board`)

  // The card's move menu needs a finger-sized target too.
  const move = page.getByRole('button', { name: `Actions for ${issue.title}` })
  await expect(move).toBeVisible()
  const moveBox = await move.boundingBox()
  expect(moveBox?.width).toBeGreaterThanOrEqual(44)
  expect(moveBox?.height).toBeGreaterThanOrEqual(44)

  await page.getByRole('button', { name: issue.title, exact: true }).click()
  const drawer = page.getByRole('dialog', { name: 'Issue detail' })
  await expect(drawer).toBeVisible()

  // Wait for the slide-in animation to finish before measuring.
  await expect
    .poll(async () => {
      const box = await drawer.boundingBox()
      return box && [box.x, box.y, box.width, box.height].map(Math.round)
    })
    .toEqual([0, 0, 390, 844])

  // 44×44 CSS pixels is the minimum comfortable touch target.
  const close = drawer.getByRole('button', { name: 'Close' })
  const closeBox = await close.boundingBox()
  expect(closeBox?.width).toBeGreaterThanOrEqual(44)
  expect(closeBox?.height).toBeGreaterThanOrEqual(44)

  // Full screen, the drawer's side-panel edge would also read as a stray line.
  expect(await drawer.evaluate((element) => getComputedStyle(element).borderLeftWidth)).toBe('0px')

  await close.click()
  await expect(drawer).toBeHidden()
})

test('a phone shows a finger-sized subtask disclosure on a board parent card', async ({
  page,
  kata,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const credentials = await kata.launch(page)
  const parent = await kata.seedIssue(page, credentials, { title: 'Phone parent task' })
  const child = await kata.seedIssue(page, credentials, {
    title: 'Phone child task',
    links: [{ type: 'parent', to_ref: parent.uid }],
  })
  await page.goto(`${kata.origin}/kata?scope=${kata.projectUID}&layout=board`)

  const disclosure = page.getByRole('button', { name: `Collapse subtasks of ${parent.title}` })
  await expect(disclosure).toBeVisible()
  const box = await disclosure.boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(44)
  expect(box?.height).toBeGreaterThanOrEqual(44)

  // The hover surface stays around the glyph instead of painting the whole tap target.
  const surface = disclosure.locator('.disclosure-icon')
  expect(await surface.evaluate((element) => getComputedStyle(element).transform)).toBe('none')
  await disclosure.hover()
  const surfaceBox = await surface.boundingBox()
  expect(surfaceBox?.width).toBeLessThanOrEqual(28)
  expect(surfaceBox?.height).toBeLessThanOrEqual(28)
  await expect
    .poll(() => surface.evaluate((element) => getComputedStyle(element).backgroundColor))
    .not.toBe('rgba(0, 0, 0, 0)')
  expect(await disclosure.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
    'rgba(0, 0, 0, 0)',
  )

  await disclosure.click()
  await expect(page.getByRole('button', { name: child.title, exact: true })).toHaveCount(0)
  const expand = page.getByRole('button', { name: `Expand subtasks of ${parent.title}` })
  await expect(expand).toBeVisible()
  expect(
    await expand
      .locator('.disclosure-icon')
      .evaluate((element) => getComputedStyle(element).transform),
  ).toBe('none')
})

test('a narrow phone shortens the folded hidden count to its number', async ({ page, kata }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const credentials = await kata.launch(page)
  const parent = await kata.seedIssue(page, credentials, { title: 'Compact hidden count parent' })
  await kata.seedIssue(page, credentials, {
    title: 'Compact hidden count child',
    links: [{ type: 'parent', to_ref: parent.uid }],
  })
  await page.goto(`${kata.origin}/kata?scope=${kata.projectUID}&layout=board`)
  await page.getByRole('button', { name: `Collapse subtasks of ${parent.title}` }).click()

  const pill = page.locator('.card.folded .card-hidden-count')
  const word = pill.locator('.hidden-count-word')
  const text = () =>
    pill.evaluate((element) => (element as HTMLElement).innerText.replace(/\s+/g, ' ').trim())
  await expect(word).toBeHidden()
  expect(await text()).toBe('1')
  await expect(pill).toHaveAttribute('aria-label', '1 hidden in this column')

  await page.setViewportSize({ width: 570, height: 844 })
  await expect(word).toBeVisible()
  expect(await text()).toBe('1 hidden')
})

test('a folded board parent stays folded after reload until Expand all', async ({ page, kata }) => {
  const credentials = await kata.launch(page)
  const parent = await kata.seedIssue(page, credentials, { title: 'Foldable parent task' })
  const child = await kata.seedIssue(page, credentials, {
    title: 'Foldable child task',
    links: [{ type: 'parent', to_ref: parent.uid }],
  })
  await page.goto(`${kata.origin}/kata?scope=${kata.projectUID}&layout=board`)
  const open = page.getByRole('region', { name: /^Open,/ })
  const childCard = open.getByRole('button', { name: child.title, exact: true })
  await expect(childCard).toBeVisible()

  await page.getByRole('button', { name: `Collapse subtasks of ${parent.title}` }).click()
  await expect(childCard).toHaveCount(0)
  await expect(open.getByText('1 hidden', { exact: true })).toBeVisible()

  await page.reload()
  await expect(
    open.getByRole('button', { name: `Expand subtasks of ${parent.title}` }),
  ).toBeVisible()
  await expect(childCard).toHaveCount(0)

  await page.getByRole('button', { name: 'Expand all tasks' }).click()
  await expect(childCard).toBeVisible()
  await expect(
    open.getByRole('button', { name: `Collapse subtasks of ${parent.title}` }),
  ).toBeVisible()
})

test('a keyboard-focused board card shows the focus ring', async ({ page, kata }) => {
  const credentials = await kata.launch(page)
  const issue = await kata.seedIssue(page, credentials, { title: 'Focusable board card' })
  await page.goto(`${kata.origin}/kata?scope=${kata.projectUID}&layout=board`)

  const card = page.getByRole('button', { name: issue.title, exact: true })
  await expect(card).toBeVisible()
  await page.keyboard.press('Tab')
  await card.focus()
  await page.keyboard.press('ArrowDown')

  // An invalid outline value is dropped, leaving keyboard users no ring.
  await expect
    .poll(() => card.evaluate((element) => getComputedStyle(element).outlineStyle))
    .not.toBe('none')
})

test('the phone column strip keeps the column in view named on screen', async ({ page, kata }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const credentials = await kata.launch(page)
  await kata.seedIssue(page, credentials, { title: 'Phone strip card' })
  await page.goto(`${kata.origin}/kata?scope=${kata.projectUID}&layout=board`)
  const strip = page.getByRole('navigation', { name: 'Board columns' })
  await expect(strip.getByRole('button', { name: /^Open/ })).toHaveAttribute('aria-current', 'true')

  // Scroll the board, not the strip, all the way to Closed.
  await page.locator('.board-columns').evaluate((columns) => {
    columns.scrollTo({ left: columns.scrollWidth, behavior: 'instant' })
  })

  const done = strip.getByRole('button', { name: /^Closed/ })
  await expect(done).toHaveAttribute('aria-current', 'true')
  await expect
    .poll(() => done.evaluate((element) => element.getBoundingClientRect().right))
    .toBeLessThanOrEqual(390)
})
