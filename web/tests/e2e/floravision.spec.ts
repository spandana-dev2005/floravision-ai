import { expect, test } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

const shotDir = path.resolve(process.cwd(), '..', 'docs', 'screenshots');

function collectErrors(page: import('@playwright/test').Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('fonts.googleapis') && !text.includes('fonts.gstatic')) {
        errors.push(`console.error: ${text}`);
      }
    }
  });
  return errors;
}

test.describe('FloraVision AI 4.0 — Full UX E2E & Screenshot Suite', () => {
  test('landing journey, onboarding, Magic, Help, Create, Explore, and Advanced tools', async ({ page }) => {
    test.setTimeout(90_000);
    fs.mkdirSync(shotDir, { recursive: true });
    const errors = collectErrors(page);

    // 1. Landing Hero (no camera permission requested) — wait for 3D canvas to mount & paint
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Turn your hands into magic/i })).toBeVisible();
    await expect(page.locator('#awakening canvas')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(shotDir, '01-v4-landing-hero.png'), fullPage: false });

    // 2. Scroll sections
    await page.locator('#bloom').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(shotDir, '02-v4-landing-bloom.png'), fullPage: false });

    await page.locator('#magic').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(shotDir, '03-v4-landing-magic.png'), fullPage: false });

    await page.locator('#technology').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(shotDir, '04-v4-landing-tech.png'), fullPage: false });

    // 3. Enter Studio -> Onboarding dialog
    await page.getByRole('button', { name: 'Enter the World' }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(shotDir, '05-v4-onboarding.png'), fullPage: false });
    await page.getByRole('button', { name: 'Skip welcome guide' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();

    // 4. Magic Mode (camera-first preview + effects + tracking toggle)
    await page.mouse.move(720, 440);
    await page.waitForTimeout(600);
    await expect(page.getByRole('button', { name: 'Enable Camera' })).toBeVisible();
    await expect(page.getByRole('status').first()).toContainText('Demo Mode');
    await page.screenshot({ path: path.join(shotDir, '06-v4-magic-flowers.png'), fullPage: false });

    await page.getByRole('button', { name: 'Clean View' }).click();
    await expect(page.getByRole('button', { name: 'Tracking On' })).toBeVisible();

    await page.getByRole('button', { name: 'Companions' }).click();
    await page.mouse.move(720, 420);
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(shotDir, '07-v4-magic-companions.png'), fullPage: false });

    await page.getByRole('button', { name: 'Floral Crown' }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(shotDir, '08-v4-magic-crown.png'), fullPage: false });

    // Gesture Help Dialog
    await page.getByRole('button', { name: 'Gesture guide' }).click();
    await expect(page.getByRole('heading', { name: 'Gesture Guide' })).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '09-v4-gesture-help.png'), fullPage: false });
    await page.getByRole('button', { name: 'Close gesture guide' }).click();

    // 5. Create Mode (Air Canvas + real floral arc-length stroke)
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('heading', { name: 'Air Canvas' })).toBeVisible();
    const canvas = page.getByLabel('Full-size Air Canvas drawing surface');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.52);
      await page.mouse.down();
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        const x = box.x + box.width * (0.25 + t * 0.5);
        const y = box.y + box.height * (0.52 - Math.sin(t * Math.PI * 2) * 0.16);
        await page.mouse.move(x, y);
      }
      await page.mouse.up();
    }
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shotDir, '10-v4-create-canvas.png'), fullPage: false });

    // 6. Explore Mode (Living Garden diorama + companion switch + Plant + Celebrate)
    await page.getByRole('button', { name: 'Explore' }).click();
    await expect(page.getByRole('heading', { name: 'Living Garden' })).toBeVisible();
    await expect(page.locator('main canvas')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1600);
    await page.getByRole('button', { name: 'Lumi' }).click();
    await page.getByRole('button', { name: /Plant/i }).click();
    await page.getByRole('button', { name: /Celebrate/i }).click();
    await expect(page.getByText(/7 \/ 40 blooms/i)).toBeVisible();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(shotDir, '11-v4-explore-garden.png'), fullPage: false });

    // 7. Advanced Tools -> Rules + JSON validation
    await page.getByRole('button', { name: 'Advanced' }).click();
    await expect(page.getByRole('heading', { name: 'Custom Gesture Actions' })).toBeVisible();
    await page.locator('details summary').click();
    await page.getByLabel('Import Validated Rule JSON').fill('{"rules":[{"id":"bad"}]}');
    await page.getByRole('button', { name: /Validate & Import Rules/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Import rejected/i);
    await page.screenshot({ path: path.join(shotDir, '12-v4-advanced-rules.png'), fullPage: false });

    // 8. Custom Poses Trainer (10 synthetic pos + 3 competing neg -> honest note)
    await page.getByRole('button', { name: 'Custom Poses' }).click();
    await expect(page.getByRole('heading', { name: 'Custom Gesture Trainer' })).toBeVisible();
    for (let i = 0; i < 10; i++) {
      await page.getByRole('button', { name: '+ Synthetic Pose' }).click();
    }
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: '+ Synthetic Competing' }).click();
    }
    await page.getByRole('button', { name: /Train \(10\/10\+/i }).click();
    await expect(page.getByText(/Saved Local Profiles \(1\)/i)).toBeVisible();
    await expect(page.getByText(/Trained on SYNTHETIC demo data only/i)).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '13-v4-advanced-trainer.png'), fullPage: false });

    // 9. Inspector (Developer Lab) + shared fixture replay + N/A inactive values
    await page.getByRole('button', { name: 'Inspector' }).click();
    await expect(page.getByRole('heading', { name: 'Developer Inspector' })).toBeVisible();
    await page.getByRole('button', { name: 'Replay Fixture' }).click();
    await expect(page.getByText(/SYNTHETIC fixture "right_fist"/i)).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '14-v4-advanced-inspector.png'), fullPage: false });

    expect(errors).toEqual([]);
  });

  test('authoritative camera permission denial syncs badge and button', async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')),
        },
      });
    });

    await page.goto('/#/studio');
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Skip welcome guide' }).click();

    await page.getByRole('button', { name: 'Enable Camera' }).click();
    await expect(page.getByRole('status').first()).toContainText(/Camera blocked — Demo Mode/i);
    await expect(page.getByRole('button', { name: 'Retry Camera' })).toBeVisible();
    await expect(page.getByText('Camera Live')).toHaveCount(0);
    await page.mouse.move(720, 440);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(shotDir, '15-v4-camera-denied.png'), fullPage: false });

    expect(errors).toEqual([]);
  });

  test('mobile 390x844 layout stays readable with no horizontal overflow', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/studio');
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Skip welcome guide' }).click();
    await page.waitForTimeout(600);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);
    await page.screenshot({ path: path.join(shotDir, '16-v4-mobile-magic.png'), fullPage: false });

    expect(errors).toEqual([]);
  });
});
