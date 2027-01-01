import type { Page } from '@playwright/test';

/** The texts weaker than 4.5 : 1 on what is behind them. Text on a picture: see `weakTextsOnPictures`. */
export function weakTexts(page: Page): Promise<string[]> {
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

/** The texts weaker than 4.5 : 1 on the brightest point of the picture behind them. */
export async function weakTextsOnPictures(page: Page): Promise<string[]> {
  const weak: string[] = [];
  const size = page.viewportSize()!;
  // Higher than every picture: otherwise Playwright moves the page while it takes the screenshot.
  await page.setViewportSize({ width: size.width, height: 1600 });
  const pictures = page.locator(':is(section, button):has(> img), :is(section, button):has(> .concrete-grid)').filter({ visible: true });
  for (let index = 0; index < (await pictures.count()); index++) {
    const picture = pictures.nth(index);
    const texts = await picture.evaluate((element) => {
      const frame = element.getBoundingClientRect();
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const found = [];
      while (walker.nextNode()) {
        // A button on the picture has its own colour: `weakTexts` measures it.
        const button = walker.currentNode.parentElement!.closest('button');
        if (!walker.currentNode.textContent!.trim() || (button && button !== element)) continue;
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        for (const box of range.getClientRects()) {
          found.push({ text: walker.currentNode.textContent!, x: box.x - frame.x, y: box.y - frame.y, width: box.width, height: box.height });
        }
      }
      return found;
    });
    const image = await picture.screenshot({ style: 'section *, button * { color: transparent !important; } header, nav, .sticky { visibility: hidden; }' });
    weak.push(
      ...(await page.evaluate(
        async ([source, boxes]) => {
          const bitmap = await createImageBitmap(await (await fetch(source)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
          canvas.drawImage(bitmap, 0, 0);
          const light = (part: number) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4);
          return boxes.flatMap(({ text, x, y, width, height }) => {
            const { data } = canvas.getImageData(Math.max(0, x), Math.max(0, y), width, height);
            let brightest = 0;
            for (let i = 0; i < data.length; i += 4) {
              brightest = Math.max(brightest, 0.2126 * light(data[i]!) + 0.7152 * light(data[i + 1]!) + 0.0722 * light(data[i + 2]!));
            }
            const contrast = 1.05 / (brightest + 0.05);
            return contrast < 4.5 ? [`${text}: ${contrast.toFixed(2)}`] : [];
          });
        },
        [`data:image/png;base64,${image.toString('base64')}`, texts] as const,
      )),
    );
  }
  await page.setViewportSize(size);
  return weak;
}

/** What breaks a rule of docs/DESIGN.md. `scale`: how much larger the text is than normal. */
export function brokenRules(page: Page, scale: number): Promise<string[]> {
  return page.evaluate((textScale) => {
    const broken = new Set<string>();
    const root = document.documentElement;
    /** What is behind an open sheet cannot be used. */
    const scope = document.querySelector('dialog[open]') ?? document.body;
    const scrolls = (element: Element, axis: 'overflowX' | 'overflowY') => ['auto', 'scroll'].includes(getComputedStyle(element)[axis]);
    const parentsOf = (element: Element) => {
      const parents: Element[] = [];
      for (let parent: Element | null = element; parent && parent !== document.body; parent = parent.parentElement) {
        parents.push(parent);
        // A sheet lies over everything: what it is written in does not cut it.
        if (parent.matches('dialog')) break;
      }
      return parents;
    };
    /** In a bar that stays on the screen, or in the page: the two may be above each other. */
    const layerOf = (element: Element) => parentsOf(element).find((parent) => ['sticky', 'fixed'].includes(getComputedStyle(parent).position)) ?? null;

    if (root.scrollWidth > root.clientWidth) broken.add(`the page scrolls sideways: ${root.scrollWidth} > ${root.clientWidth}`);

    const lines: { text: string; node: Node; layer: Element | null; box: DOMRect }[] = [];
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node.parentElement!;
      const text = node.textContent!.trim();
      if (!text || !element.checkVisibility() || element.closest('script, style')) continue;
      const range = document.createRange();

      const size = parseFloat(getComputedStyle(element).fontSize) / textScale;
      const least = element.closest('nav, [data-chart]') ? 12 : 14;
      // A number that must stay on one line gets smaller when it does not fit.
      if (size < least - 0.01 && !element.style.fontSize) broken.add(`text of ${size} px: ${text}`);

      for (const word of node.textContent!.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const tops = new Set([...range.getClientRects()].filter((box) => box.width > 0).map((box) => Math.round(box.top)));
        // What people write may have a word that is wider than the screen.
        if (tops.size > 1 && getComputedStyle(element).overflowWrap !== 'anywhere') broken.add(`a word is broken: ${word[0]}`);
      }

      range.selectNodeContents(node);
      const parents = parentsOf(element);
      const sideways = parents.findIndex((parent) => scrolls(parent, 'overflowX') && parent.scrollWidth > parent.clientWidth);
      for (const box of range.getClientRects()) {
        if (box.width === 0) continue;
        // What is scrolled away cannot touch anything.
        let [from, to] = [box.top, box.bottom];
        for (const list of parents.filter((parent) => scrolls(parent, 'overflowY')).map((parent) => parent.getBoundingClientRect())) {
          [from, to] = [Math.max(from, list.top), Math.min(to, list.bottom)];
        }
        if (to > from) lines.push({ text, node, layer: layerOf(element), box: new DOMRect(box.x, from, box.width, to - from) });
        if (sideways === -1 && (box.left < -0.5 || box.right > root.clientWidth + 0.5)) broken.add(`outside the screen: ${text}`);
        for (const [index, parent] of parents.entries()) {
          if (sideways !== -1 && index >= sideways) break;
          const style = getComputedStyle(parent);
          const frame = parent.getBoundingClientRect();
          const isFrame = parent.matches('button, dialog') || style.borderInlineStartWidth !== '0px' || style.overflowX !== 'visible';
          if (isFrame && (box.left < frame.left - 0.5 || box.right > frame.right + 0.5)) broken.add(`leaves its frame sideways: ${text}`);
          // The box of a line is higher than its letters.
          const spare = box.height * 0.2;
          if (isFrame && !scrolls(parent, 'overflowY') && (box.top + spare < frame.top || box.bottom - spare > frame.bottom)) broken.add(`leaves its frame: ${text}`);
          if (style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none') broken.add(`may be cut: ${text}`);
        }
      }
    }
    for (const [index, a] of lines.entries()) {
      for (const b of lines.slice(index + 1)) {
        if (a.node === b.node || a.layer !== b.layer) continue;
        const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (across > 1 && down > Math.min(a.box.height, b.box.height) * 0.4) broken.add(`one above the other: ${a.text} / ${b.text}`);
      }
    }

    for (const control of scope.querySelectorAll<HTMLElement>('button, input, a, summary')) {
      if (!control.checkVisibility()) continue;
      const name = control.getAttribute('aria-label') ?? (control.textContent!.trim() || (control as HTMLInputElement).labels?.[0]?.textContent);
      if (!name) broken.add(`a control without a name: ${control.outerHTML.slice(0, 80)}`);
      const { offsetWidth: width, offsetHeight: height } = control;
      if (width < 48 || height < 48) broken.add(`${width} × ${height} px: ${name}`);
      if (control.classList.contains('bg-signal-fill') && control.closest('section') && !control.closest('[role=group]') && height < 56) broken.add(`a main button of ${height} px: ${name}`);

      control.scrollIntoView({ block: 'center', inline: 'center' });
      const box = control.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (!control.contains(hit) && !(control as HTMLButtonElement).disabled) broken.add(`covered: ${name}`);
    }
    for (const number of document.querySelectorAll('.number')) {
      if (getComputedStyle(number).direction !== 'ltr') broken.add(`a number that turns round: ${number.textContent}`);
    }
    window.scrollTo(0, 0);
    return [...broken];
  }, scale);
}

/** The texts of the app that are not in the language files, in the test language. `content`: what does not have to be there. */
export async function unmarkedTexts(page: Page, content: string[]): Promise<string[]> {
  const found = await page.evaluate(() => {
    const texts: string[] = [];
    const attributes: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!(node instanceof Element)) {
        if (node.parentElement!.checkVisibility() && !node.parentElement!.closest('script, style')) texts.push(node.textContent!);
      } else if (node.checkVisibility()) {
        for (const name of ['aria-label', 'alt', 'title', 'placeholder']) if (node.getAttribute(name)) attributes.push(node.getAttribute(name)!);
      }
    }
    return [texts.join('\n'), ...attributes];
  });
  const longestFirst = [...content]
    .sort((a, b) => b.length - a.length)
    // Whole words: "Comp" is a standard, "Component" is not.
    .map((words) => new RegExp(`(?<!\\p{L})${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'gu'));
  return found.flatMap((text) => {
    let rest = text;
    // From the inside out: a text may have another one in it.
    while (/⟦[^⟦⟧]*⟧/.test(rest)) rest = rest.replace(/⟦[^⟦⟧]*⟧/g, '');
    for (const words of longestFirst) rest = rest.replace(words, '');
    return rest
      .replace(/CaliLevel|Component page \(test app only\)|\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, '')
      .split('\n')
      .map((line) => line.trim())
      // The units of "4×30s" and "+5 kg", and the first letters of the days.
      .filter((line) => /\p{L}/u.test(line.replace(/(?<=\d ?)(s|kg)\b/g, '').replace(/^[MTWFS]$/, '')) || /[⟦⟧]/.test(line));
  });
}
