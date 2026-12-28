import { expect, test, type Page } from '@playwright/test';

/**
 * Input responsiveness goal (docs/quality.md): INP of at most 200 ms with 200 fields, measured
 * against a production build. Every field depends on the first one, so typing in it is the worst
 * case: 199 required and rule computations per key, and about 100 fields entering the page on
 * the first key and leaving it when the mode becomes "hide". An empty mode satisfies no condition,
 * so those fields start hidden.
 *
 * The `perf-2021` project runs the same test against the 2021 reconstruction in legacy/ (Angular
 * 12, Reactive Forms, NGXS). It records the number and asserts no budget.
 */
const INP_BUDGET_MS = 200;
const FIELD_COUNT = 200;

const definition = {
  schemaVersion: 1,
  id: 'inp-200',
  fields: [
    { kind: 'text', name: 'mode', label: 'Mode' },
    ...Array.from({ length: FIELD_COUNT - 1 }, (_, i) => ({
      kind: 'text',
      name: `f${i + 1}`,
      label: `Field ${i + 1}`,
      requiredWhen: { field: 'mode', op: 'minLength', value: 3 },
      ...(i % 2 === 0 ? { visibleWhen: { field: 'mode', op: 'notEquals', value: 'hide' } } : {}),
      rules: [
        { op: 'maxLength', value: 50 },
        { op: 'minLength', value: 2, when: { field: 'mode', op: 'notEquals', value: 'skip' } },
      ],
    })),
  ],
};

declare global {
  interface Window {
    __interactions: Map<number, number>;
  }
}

/** Records the longest event of each interaction (Event Timing API), as INP does. */
const observeInteractions = () => {
  window.__interactions = new Map();
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as PerformanceEventTiming[]) {
      if (!entry.interactionId) continue;
      const longest = window.__interactions.get(entry.interactionId) ?? 0;
      window.__interactions.set(entry.interactionId, Math.max(longest, entry.duration));
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
};

/** INP for fewer than 50 interactions: the longest one. Waits two frames so entries flush. */
const inp = async (page: Page): Promise<{ inp: number; interactions: number }> =>
  page.evaluate(async () => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await new Promise((done) => setTimeout(done, 100));
    const durations = [...window.__interactions.values()];
    return { inp: Math.max(0, ...durations), interactions: durations.length };
  });

test(`INP stays within ${INP_BUDGET_MS} ms with ${FIELD_COUNT} fields`, async ({ page }, info) => {
  const legacy = info.project.name === 'perf-2021';
  await page.goto('/');
  await page.getByLabel('Definition (JSON)').fill(JSON.stringify(definition));
  // `<fw-form>` today, `<app-dynamic-form>` in the 2021 reconstruction. Fields are found by
  // accessible name, which leaves out the required asterisk Material 12 puts in the label.
  const preview = page.locator('form');
  const field = (name: string) => preview.getByRole('textbox', { name, exact: true });
  const last = field(`Field ${FIELD_COUNT - 2}`);
  await expect(last).toBeVisible();
  await page.evaluate(observeInteractions);

  // The worst case: each key changes the state of every other field.
  await field('Mode').click();
  await page.keyboard.type('h', { delay: 50 });
  await expect(field('Field 1')).toBeVisible();
  await page.keyboard.type('ide', { delay: 50 });
  await expect(field('Field 1')).toBeHidden();
  await page.keyboard.press('Backspace');
  await expect(field('Field 1')).toBeVisible();
  // A field at the end of the form.
  await last.click();
  await page.keyboard.type('ab', { delay: 50 });

  const result = await inp(page);
  info.annotations.push({
    type: legacy ? 'INP (2021 reconstruction)' : 'INP',
    description: `${Math.round(result.inp)} ms over ${result.interactions} interactions`,
  });
  const name = legacy ? 'INP (2021 reconstruction)' : 'INP';
  console.log(`${name}: ${Math.round(result.inp)} ms over ${result.interactions} interactions`);
  expect(result.interactions).toBeGreaterThan(5);
  if (!legacy) expect(result.inp).toBeLessThanOrEqual(INP_BUDGET_MS);
});
