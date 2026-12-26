import { expect, test } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

const shotDir = path.resolve(process.cwd(), '..', 'docs', 'screenshots');

function collectErrorsAndRequests(page: import('@playwright/test').Page): {
  errors: string[];
  externalUrls: string[];
} {
  const errors: string[] = [];
  const externalUrls: string[] = [];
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
  page.on('request', (req) => {
    const url = req.url();
    const isLocal =
      url.startsWith('http://127.0.0.1') ||
      url.startsWith('data:') ||
      url.startsWith('blob:');
    const isFonts =
      url.startsWith('https://fonts.googleapis.com') ||
      url.startsWith('https://fonts.gstatic.com');
    if (!isLocal && !isFonts) {
      externalUrls.push(url);
    }
  });
  return { errors, externalUrls };
}

test.describe('FloraVision AI 5.2 — Final Release Candidate E2E & Privacy Suite', () => {
  test('holographic 3D landing hero and animated architecture pipeline', async ({ page }) => {
    test.setTimeout(90_000);
    fs.mkdirSync(shotDir, { recursive: true });
    const { errors, externalUrls } = collectErrorsAndRequests(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Control the digital world/i })).toBeVisible();
    await expect(page.locator('#hero canvas')).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(shotDir, '01-v52-landing-hero.png'), fullPage: false });

    await page.locator('#chapter-6').scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(shotDir, '02-v52-landing-pipeline.png'), fullPage: false });

    expect(externalUrls).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('Vision Studio, Gesture Control, Creative Studio, and AR Experiences workflows', async ({ page }) => {
    test.setTimeout(90_000);
    fs.mkdirSync(shotDir, { recursive: true });
    const { errors, externalUrls } = collectErrorsAndRequests(page);

    await page.goto('/#/studio');
    await expect(page.getByRole('button', { name: 'Vision Studio' })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Performance preset').selectOption('performance');
    await page.getByRole('button', { name: 'Replay Sample Fixture' }).click();
    await expect(page.getByText(/SYNTHETIC FIXTURE/i).first()).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(shotDir, '03-v52-vision-studio.png'), fullPage: false });

    // Gesture Control (arm -> next slide -> disarm)
    await page.getByRole('button', { name: 'Gesture Control' }).click();
    await page.getByRole('button', { name: 'Enable Touchless Control' }).click();
    await expect(page.getByRole('button', { name: /Swipe Control ON/i })).toBeVisible();
    await page.getByRole('button', { name: 'Next slide' }).click();
    await expect(page.getByText(/Presentation Control • 2 \/ 5/i)).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '04-v52-gesture-control.png'), fullPage: false });
    await page.getByRole('button', { name: /Swipe Control ON/i }).click();
    await expect(page.getByRole('button', { name: 'Enable Touchless Control' })).toBeVisible();

    // Creative Studio (silky Bezier curve + undo/redo)
    await page.getByRole('button', { name: 'Creative Studio' }).click();
    await expect(page.getByText(/MOUSE MODE/i)).toBeVisible();
    const canvas = page.getByLabel('Creative Studio Air Canvas drawing surface');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.18, box.y + box.height * 0.56);
      await page.mouse.down();
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        await page.mouse.move(
          box.x + box.width * (0.18 + t * 0.64),
          box.y + box.height * (0.56 - Math.sin(t * Math.PI * 2) * 0.19),
        );
      }
      await page.mouse.up();
    }
    await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
    await page.screenshot({ path: path.join(shotDir, '05-v52-creative-studio.png'), fullPage: false });
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled();

    // AR Experiences (Flower Fingers synced from fixture bus)
    await page.getByRole('button', { name: 'AR Experiences' }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(shotDir, '06-v52-ar-experiences.png'), fullPage: false });

    expect(externalUrls).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('Automation Lab validation, Intelligence Lab 8-step IDB reload persistence, and round-trip cleanup', async ({ page }) => {
    test.setTimeout(90_000);
    fs.mkdirSync(shotDir, { recursive: true });
    const { errors, externalUrls } = collectErrorsAndRequests(page);

    await page.goto('/#/studio');
    await page.getByRole('button', { name: 'Automation Lab' }).click();
    await expect(page.getByRole('button', { name: 'Enable Live Rules' })).toBeVisible();
    await page.getByLabel('Import Validated Rule JSON').fill('{"rules":[{"id":"bad"}]}');
    await page.getByRole('button', { name: /Validate & Import/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Import rejected/i);
    await page.screenshot({ path: path.join(shotDir, '07-v52-automation-lab.png'), fullPage: false });

    await page.getByRole('button', { name: 'Intelligence Lab' }).click();
    for (let i = 0; i < 10; i++) {
      await page.getByRole('button', { name: '+ Synthetic Positive' }).click();
    }
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: '+ Synthetic Competing' }).click();
    }
    await page.getByRole('button', { name: /Train \(10\/10\+/i }).click();
    await expect(page.getByText(/Saved Profiles \(1\)/i)).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '08-v52-intelligence-lab.png'), fullPage: false });

    // Confirm persistence across full browser reload (IndexedDB)
    await page.reload();
    await page.getByRole('button', { name: 'Intelligence Lab' }).click();
    await expect(page.getByText(/Saved Profiles \(1\)/i)).toBeVisible({ timeout: 10_000 });

    // Repeated Studio <-> Landing round-trip cleanup
    for (let r = 0; r < 2; r++) {
      await page.getByRole('button', { name: 'Back to overview' }).click();
      await expect(page.getByRole('heading', { name: /Control the digital world/i })).toBeVisible();
      await page.getByRole('button', { name: 'Launch Studio' }).first().click();
      await expect(page.getByRole('button', { name: 'Vision Studio' })).toBeVisible();
    }

    expect(externalUrls).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('authoritative camera permission denial syncs badge and button', async ({ page }) => {
    const { errors, externalUrls } = collectErrorsAndRequests(page);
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
    await page.screenshot({ path: path.join(shotDir, '09-v52-camera-denied.png'), fullPage: false });
    expect(externalUrls).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('mobile 390x844 shows all 6 tabs unclipped with zero horizontal overflow + reduced motion', async ({ page }) => {
    const { errors, externalUrls } = collectErrorsAndRequests(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/studio');
    await page.waitForTimeout(400);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);
    for (const label of ['Vision Studio', 'Gesture Control', 'Creative Studio', 'AR Experiences', 'Automation Lab', 'Intelligence Lab']) {
      const box = await page.getByRole('button', { name: label }).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x + box!.width).toBeLessThanOrEqual(392);
    }
    await page.screenshot({ path: path.join(shotDir, '10-v52-mobile-vision.png'), fullPage: false });
    expect(externalUrls).toEqual([]);
    expect(errors).toEqual([]);
  });
});
