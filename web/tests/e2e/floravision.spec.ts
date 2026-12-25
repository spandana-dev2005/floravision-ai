import { expect, test } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

const shotDir = path.resolve(process.cwd(), '..', 'docs', 'screenshots');

test.describe('FloraVision AI 3.0 — Web E2E & Screenshot Capture', () => {
  test('landing page, demo studio, all tabs, rule validation, and developer lab', async ({ page }) => {
    fs.mkdirSync(shotDir, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore benign Google Fonts offline failures in sandboxed CI
        if (!text.includes('fonts.googleapis') && !text.includes('fonts.gstatic')) {
          errors.push(`console.error: ${text}`);
        }
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /The world is at your fingertips/i })).toBeVisible();
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(shotDir, '01-landing-hero.png'), fullPage: false });

    // Scroll to Companions & capture
    await page.getByRole('link', { name: 'Companions' }).click();
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: 'Wave' }).click();
    await page.screenshot({ path: path.join(shotDir, '02-landing-companions.png'), fullPage: false });

    // Enter Studio -> Gesture Garden (Demo Mode)
    await page.getByRole('button', { name: 'Enter Studio' }).click();
    await expect(page.getByRole('heading', { name: 'Gesture Garden' })).toBeVisible();
    await page.waitForTimeout(1100);
    await page.getByRole('button', { name: /Plant Seed/i }).click();
    await page.getByRole('button', { name: /Celebrate/i }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(shotDir, '03-studio-gesture-garden.png'), fullPage: false });

    // Companions Playground
    await page.getByRole('button', { name: /Companions/i }).click();
    await expect(page.getByRole('heading', { name: 'Character Playground' })).toBeVisible();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(shotDir, '04-studio-companions.png'), fullPage: false });

    // Gesture Composer + JSON validation error check
    await page.getByRole('button', { name: /Gesture Composer/i }).click();
    await expect(page.getByRole('heading', { name: 'Gesture Composer' })).toBeVisible();
    await page.getByLabel('Import Validated Rule JSON').fill('{"rules":[{"id":"bad"}]}');
    await page.getByRole('button', { name: /Validate & Import Rules/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Import rejected/i);
    await page.screenshot({ path: path.join(shotDir, '05-studio-gesture-composer.png'), fullPage: false });

    // Air Canvas
    await page.getByRole('button', { name: /Air Canvas/i }).click();
    await expect(page.getByRole('heading', { name: 'Web Air Canvas' })).toBeVisible();

    // Custom Gesture Trainer (synthetic sample flow)
    await page.getByRole('button', { name: /Gesture Trainer/i }).click();
    await expect(page.getByRole('heading', { name: 'Personalized Gesture Learning' })).toBeVisible();
    for (let i = 0; i < 5; i++) {
      await page.getByRole('button', { name: 'Capture Synthetic Sample' }).click();
    }
    await page.getByRole('button', { name: /Train Profile/i }).click();
    await expect(page.getByText(/Saved Local Profiles \(1\)/i)).toBeVisible();

    // Developer Lab + Synthetic Fixture Replay
    await page.getByRole('button', { name: /Developer Lab/i }).click();
    await expect(page.getByRole('heading', { name: 'Developer Lab' })).toBeVisible();
    await page.getByRole('button', { name: 'Replay Fixture' }).click();
    await expect(page.getByText(/SYNTHETIC fixture "right_fist"/i)).toBeVisible();
    await page.screenshot({ path: path.join(shotDir, '06-studio-developer-lab.png'), fullPage: false });

    expect(errors).toEqual([]);
  });
});
