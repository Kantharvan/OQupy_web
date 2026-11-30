import { test, expect } from '@playwright/test';
import { contextSchema, responseSchema } from '../src/lib/discovery/contract';
import { extractIntent } from '../src/lib/discovery/intent';
import { discover } from '../src/lib/discovery/service';

const empty = contextSchema.parse({});
test('extracts intent and preserves all constraints on refinement', () => {
  const context = extractIntent('Find a dance studio in Indiranagar for 15 people this Saturday evening, under ₹1,500 per hour.', empty, '2026-11-22');
  expect(context).toEqual({ ...empty, location: 'Indiranagar', activity: 'Dance', people: 15, date: '2026-11-28', evening: true, maxPrice: 1500 });
  expect(extractIntent('Only studios with mirrors', context, '2026-11-22')).toEqual({ ...context, mirrors: true });
  expect(extractIntent('under 900', context, '2026-11-22')).toEqual({ ...context, maxPrice: 900 });
  expect(extractIntent('remove budget', context, '2026-11-22').maxPrice).toBeNull();
  expect(() => extractIntent('on 2026-02-31', context, '2026-11-22')).toThrow();
});

test('rejects unknown components, cycles and malformed API facts; fails availability closed', async () => {
  const studio = { id: 'one', name: 'Real API name', location: 'Indiranagar', type: ['Dance'], price: '1200', amenities: ['Mirrors'] };
  const response = await discover({ ...empty, date: '2027-01-02' }, async path => {
    if (path.includes('availability')) throw new Error('offline');
    return { data: [studio], total: 1 };
  });
  const card = response.messages[1].updateComponents.components.find(c => c.component === 'StudioOption');
  expect(card).toMatchObject({ availability: 'unavailable', slots: [] });
  const malicious = structuredClone(response);
  Object.assign(malicious.messages[1].updateComponents.components[1], { component: 'ExecuteJavaScript' });
  expect(responseSchema.safeParse(malicious).success).toBe(false);
  const cyclic = structuredClone(response);
  Object.assign(cyclic.messages[1].updateComponents.components[0], { children: ['root'] });
  expect(responseSchema.safeParse(cyclic).success).toBe(false);
  await expect(discover(empty, async () => ({ data: [{ ...studio, price: null }], total: 1 }))).rejects.toThrow();
});

test('server rejects malformed input and foreign origins', async ({ request }) => {
  const bad = await request.post('/api/discovery', { data: { message: 'find studios', context: { tool: 'book' } } });
  expect(bad.status()).toBe(400);
  const foreign = await request.post('/api/discovery', { headers: { origin: 'https://attacker.invalid' }, data: { message: '', context: empty } });
  expect(foreign.status()).toBe(403);
});

test('search, refine, persist, recover and hand off without booking', async ({ page }) => {
  let bookingMutations = 0;
  page.on('request', req => { if (req.method() !== 'GET' && /\/bookings/.test(req.url())) bookingMutations++; });
  await page.goto('/discover');
  await page.getByLabel('Describe your session').fill('Find a dance studio in Indiranagar for 15 people this Saturday evening, under ₹1,500 per hour.');
  await page.getByRole('button', { name: 'Find spaces', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Fixture Mirror Studio' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fixture Plain Studio' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Fixture Premium Studio' })).toHaveCount(0);
  await expect(page.getByText(/Capacity for 15 people is unverified/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Review Fixture Mirror Studio at 5:00 PM', exact: true })).toHaveCount(0);
  const slot = page.getByRole('link', { name: 'Review Fixture Mirror Studio at 6:00 PM', exact: true });
  await expect(slot).toHaveAttribute('href', /date=\d{4}-\d{2}-\d{2}&time=18%3A00&duration=1/);
  await page.getByRole('button', { name: 'Only studios with mirrors' }).click();
  await page.getByRole('button', { name: 'Find spaces', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Fixture Plain Studio' })).toHaveCount(0);
  await expect(page.getByLabel('Maximum ₹/hour')).toHaveValue('1500');
  await expect(page.getByLabel('People (unverified)')).toHaveValue('15');
  await page.getByRole('button', { name: 'Remove maxPrice filter' }).click();
  await expect(page.getByLabel('Maximum ₹/hour')).toHaveValue('');
  await expect(page.getByLabel('Mirrors required')).toBeChecked();
  await page.getByLabel('Maximum ₹/hour').fill('1500');
  await page.reload();
  await expect(page.getByLabel('Mirrors required')).toBeChecked();
  await expect(page.getByLabel('Location', { exact: true })).toHaveValue('Indiranagar');
  await page.getByLabel('Location', { exact: true }).fill('Offline');
  await page.getByRole('button', { name: 'Find spaces', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Search could not complete' })).toBeVisible();
  await expect(page.getByLabel('Maximum ₹/hour')).toHaveValue('1500');
  await page.getByLabel('Location', { exact: true }).fill('Indiranagar');
  await page.getByRole('button', { name: 'Find spaces', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Fixture Mirror Studio' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/discovery-${test.info().project.name}.png`, fullPage: true });
  await slot.click();
  await expect(page).toHaveURL(/\/studios\/Fixture%20Mirror%20Studio\?date=.*time=18%3A00&duration=1/);
  expect(bookingMutations).toBe(0);
});

test('malformed UI payload is never rendered and reset clears persistence', async ({ page }) => {
  await page.goto('/discover');
  await page.route('**/api/discovery', route => route.fulfill({ json: { component: 'Script', text: 'unsafe response' } }));
  await page.getByRole('button', { name: 'Find spaces', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Search could not complete' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'unsafe response' })).toHaveCount(0);
  await page.getByLabel('Location', { exact: true }).fill('Indiranagar');
  await page.getByRole('button', { name: 'Reset search' }).click();
  await page.reload();
  await expect(page.getByLabel('Location', { exact: true })).toHaveValue('');
});
