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

test.describe('FloraVision AI 5.0 — 6-Module E2E & Visual Suite', () => {
  test('landing + all 6 modules + fixture replay + rule validation + k-NN trainer', async ({ page }) => {
    test.setTimeout(90_000);
    fs.mkdirSync(shotDir, { recursive: true });
    const errors = collectErrors(page);

    // 1. Landing Hero + Interactive Fixture Demo
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Control the digital world/i })).toBeVisible();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shotDir, '01-v5-landing-hero.png'), fullPage: false });

    await page.locator('#demo').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: /Peace Sign/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shotDir, '02-v5-landing-demo.png'), fullPage: false });

    // 2. Module A — Vision Studio + Fixture Replay
    await page.getByRole('button', { name: 'Launch Studio' }).first().click();
    await expect(page.getByRole('button', { name: 'Vision Studio' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Replay Sample Fixture' }).click();
    await expect(page.getByText(/SYNTHETIC FIXTURE/i).first()).toBeVisible();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(shotDir, '03-v5-vision-studio.png'), fullPage: false });

    // 3. Module B — Gesture Control (slide advance + sandbox)
    await page.getByRole('button', { name: 'Gesture Control' }).click();
    await page.getByRole('button', { name: 'Next slide' }).click();
    await expect(page.getByText(/Presentation Control • 2 \/ 5/i)).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(shotDir, '04-v5-gesture-control.png'), fullPage: false });

    // 4. Module C — Creative Studio (Neon brush stroke)
    await page.getByRole('button', { name: 'Creative Studio' }).click();
    const canvas = page.getByLabel('Creative Studio Air Canvas drawing surface');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.22, box.y + box.height * 0.55);
      await page.mouse.down();
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        await page.mouse.move(
          box.x + box.width * (0.22 + t * 0.55),
          box.y + box.height * (0.55 - Math.sin(t * Math.PI * 2) * 0.18),
        );
      }
      await page.mouse.up();
    }
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(shotDir, '05-v5-creative-studio.png'), fullPage: false });

    // 5. Module D — AR Experiences (Flower Fingers + Optional 3D Garden)
    await page.getByRole('button', { name: 'AR Experiences' }).click();
    await page.mouse.move(540, 420);
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(shotDir, '06-v5-ar-experiences.png'), fullPage: false });

    await page.getByRole('button', { name: /3D Garden/i }).click();
    await expect(page.locator('main canvas')).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(shotDir, '07-v5-ar-garden-demo.png'), fullPage: false });

    // 6. Module E — Automation Lab (default disarmed + JSON validation)
    await page.getByRole('button', { name: 'Automation Lab' }).click();
    await expect(page.getByRole('button', { name: 'Enable Live Rules' })).toBeVisible();
    await page.getByLabel('Import Validated Rule JSON').fill('{"rules":[{"id":"bad"}]}');
    await page.getByRole('button', { name: /Validate & Import/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Import rejected/i);
    await page.screenshot({ path: path.join(shotDir, '08-v5-automation-lab.png'), fullPage: false });

    // 7. Module F — Intelligence Lab (k-NN k=3 training with 10 pos + 3 competing neg)
    await page.getByRole('button', { name: 'Intelligence Lab' }).click();
    for (let i = 0; i < 10; i++) {
      await page.getByRole('button', { name: '+ Synthetic Positive' }).click();
    }
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: '+ Synthetic Competing' }).click();
    }
    await page.getByRole('button', { name: /Train \(10\/10\+/i }).click();
    await expect(page.getByText(/Saved Profiles \(1\)/i)).toBeVisible();
    await expect(page.getByText(/NOT proof of real-world webcam accuracy/i)).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '09-v5-intelligence-lab.png'), fullPage: false });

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
    await page.screenshot({ path: path.join(shotDir, '10-v5-camera-denied.png'), fullPage: false });
    expect(errors).toEqual([]);
  });

  test('mobile 390x844 Vision Studio layout stays crisp with zero overflow', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/studio');
    await page.waitForTimeout(500);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);
    await page.screenshot({ path: path.join(shotDir, '11-v5-mobile-vision.png'), fullPage: false });
    expect(errors).toEqual([]);
  });
});
