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
      const locUrl = msg.location().url ?? '';
      const isExternalFont =
        text.includes('fonts.googleapis') ||
        text.includes('fonts.gstatic') ||
        locUrl.startsWith('https://fonts.googleapis.com') ||
        locUrl.startsWith('https://fonts.gstatic.com');
      if (!isExternalFont) {
        errors.push(`console.error: ${text} (${locUrl})`);
      }
    }
  });
  return errors;
}

test.describe('FloraVision AI 5.1 — Signature Edition E2E & Visual Suite', () => {
  test('cinematic 3D landing, all 6 modules, route round-trip cleanup, guided trainer', async ({ page }) => {
    test.setTimeout(90_000);
    fs.mkdirSync(shotDir, { recursive: true });
    const errors = collectErrors(page);

    // 1. Cinematic 3D Articulated Hand Hero
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Control the digital world/i })).toBeVisible();
    await expect(page.locator('#hero canvas')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(shotDir, '01-v51-landing-hero.png'), fullPage: false });

    // Chapter 3 animated Air Canvas preview
    await page.locator('#chapter-3').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(shotDir, '02-v51-landing-create.png'), fullPage: false });

    // 2. Enter Studio -> Vision Studio + preset + fixture replay
    await page.getByRole('button', { name: 'Launch Studio' }).first().click();
    await expect(page.getByRole('button', { name: 'Vision Studio' })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Performance preset').selectOption('performance');
    await page.getByRole('button', { name: 'Replay Sample Fixture' }).click();
    await expect(page.getByText(/SYNTHETIC FIXTURE/i).first()).toBeVisible();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(shotDir, '03-v51-vision-studio.png'), fullPage: false });

    // 3. Gesture Control (direct toggle + presentation slide deck + spatial pipeline cards)
    await page.getByRole('button', { name: 'Gesture Control' }).click();
    await page.getByRole('button', { name: 'Enable Touchless Control' }).click();
    await expect(page.getByRole('button', { name: 'Swipe Control ON' })).toBeVisible();
    await page.getByRole('button', { name: 'Next slide' }).click();
    await expect(page.getByText(/Presentation Control • 2 \/ 5/i)).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(shotDir, '04-v51-gesture-control.png'), fullPage: false });

    // 4. Creative Studio (obvious state banner + brush preview + neon curve)
    await page.getByRole('button', { name: 'Creative Studio' }).click();
    await expect(page.getByText(/MOUSE MODE/i)).toBeVisible();
    const canvas = page.getByLabel('Creative Studio Air Canvas drawing surface');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.56);
      await page.mouse.down();
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        await page.mouse.move(
          box.x + box.width * (0.2 + t * 0.6),
          box.y + box.height * (0.56 - Math.sin(t * Math.PI * 2) * 0.18),
        );
      }
      await page.mouse.up();
    }
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
    await page.screenshot({ path: path.join(shotDir, '05-v51-creative-studio.png'), fullPage: false });

    // 5. AR Experiences (Flower Fingers synced from fixture bus)
    await page.getByRole('button', { name: 'AR Experiences' }).click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(shotDir, '06-v51-ar-experiences.png'), fullPage: false });

    // 6. Automation Lab (disarmed default + schema validation)
    await page.getByRole('button', { name: 'Automation Lab' }).click();
    await expect(page.getByRole('button', { name: 'Enable Live Rules' })).toBeVisible();
    await page.getByLabel('Import Validated Rule JSON').fill('{"rules":[{"id":"bad"}]}');
    await page.getByRole('button', { name: /Validate & Import/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Import rejected/i);
    await page.screenshot({ path: path.join(shotDir, '07-v51-automation-lab.png'), fullPage: false });

    // 7. Intelligence Lab (guided 8-step trainer + live SVG preview + progress bars)
    await page.getByRole('button', { name: 'Intelligence Lab' }).click();
    for (let i = 0; i < 10; i++) {
      await page.getByRole('button', { name: '+ Synthetic Positive' }).click();
    }
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: '+ Synthetic Competing' }).click();
    }
    await page.getByRole('button', { name: /Train \(10\/10\+/i }).click();
    await expect(page.getByText(/Saved Profiles \(1\)/i)).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '08-v51-intelligence-lab.png'), fullPage: false });

    // 8. Round-trip cleanup verification: Studio -> Home -> Studio
    await page.getByRole('button', { name: 'Back to overview' }).click();
    await expect(page.getByRole('heading', { name: /Control the digital world/i })).toBeVisible();
    await page.getByRole('button', { name: 'Launch Studio' }).first().click();
    await expect(page.getByRole('button', { name: 'Vision Studio' })).toBeVisible();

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
    await page.getByRole('button', { name: 'Enable Camera' }).first().click();
    await expect(page.getByRole('status').first()).toContainText(/Camera blocked — Demo Mode/i);
    await expect(page.getByRole('button', { name: 'Retry Camera' }).first()).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '09-v51-camera-denied.png'), fullPage: false });
    expect(errors).toEqual([]);
  });

  test('mobile 390x844 layout stays crisp with zero horizontal overflow', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/studio');
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);
    await page.screenshot({ path: path.join(shotDir, '10-v51-mobile-vision.png'), fullPage: false });
    expect(errors).toEqual([]);
  });
});
