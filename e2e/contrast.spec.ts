import type { Page } from '@playwright/test';
import { expect, openApp, startWorkout, tabButton, test } from './helpers';

/** The texts weaker than 4.5 : 1 on what is behind them. Text on a picture cannot be measured. */
function weakTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgba = (colour: string) => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = colour;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!, a! / 255];
    };
    const over = (front: number[], back: number[], alpha: number) => [0, 1, 2].map((i) => front[i]! * alpha + back[i]! * (1 - alpha));
    const luminance = (colour: number[]) => {
      const [r, g, b] = colour.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const weak = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent!.trim();
      const element = walker.currentNode.parentElement!;
      if (!text || !element.checkVisibility() || element.closest('script, style, :disabled')) continue;
      const parents: Element[] = [];
      for (let parent: Element | null = element; parent; parent = parent.parentElement) parents.push(parent);
      const solid = parents.findIndex((parent) => rgba(getComputedStyle(parent).backgroundColor)[3] === 1);
      const picture = parents.findIndex((parent) => parent.querySelector(':scope > img'));
      if (picture !== -1 && (solid === -1 || picture <= solid)) continue;
      let back = [255, 255, 255];
      let opacity = 1;
      for (const parent of parents.slice(0, solid === -1 ? undefined : solid + 1).reverse()) {
        const style = getComputedStyle(parent);
        const colour = rgba(style.backgroundColor);
        back = over(colour, back, colour[3]!);
      }
      for (const parent of parents) opacity *= Number(getComputedStyle(parent).opacity);
      const style = getComputedStyle(element);
      const front = rgba(element instanceof SVGElement ? style.fill : style.color);
      const [low, high] = [luminance(over(front, back, front[3]! * opacity)), luminance(back)].sort((x, y) => x - y);
      const contrast = (high! + 0.05) / (low! + 0.05);
      if (contrast < 4.5) weak.add(`${text.slice(0, 40)}: ${contrast.toFixed(2)}`);
    }
    return [...weak];
  });
}

for (const theme of ['daylight', 'night'] as const) {
  test(`every text can be read: ${theme}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openApp(page, { theme });
    const check = async (screen: string) => {
      // The colours of a button that was just pressed change slowly.
      await expect.poll(() => weakTexts(page), { message: screen }).toEqual([]);
    };
    await check('Today');
    await page.getByRole('button', { name: 'Recalibrate level' }).click();
    await check('level form');
    await page.keyboard.press('Escape');
    await tabButton(page, 'Paths').click();
    for (const path of ['Skills', 'Endurance', 'Weighted']) {
      await page.getByRole('tab', { name: path }).click();
      await check(path);
    }
    await tabButton(page, 'Progress').click();
    await check('Progress');
    await tabButton(page, 'Crew').click();
    await check('Crew');
    await tabButton(page, 'Today').click();
    await startWorkout(page);
    await check('workout');
    await page.getByRole('button', { name: 'Complete set' }).click();
    await check('rest');
  });
}
