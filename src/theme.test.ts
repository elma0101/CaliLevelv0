import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync('src/index.css', 'utf8');

function tokensOf(block: string): Record<string, string> {
  const start = css.indexOf(`${block} {`);
  assert.notEqual(start, -1, block);
  const text = css.slice(start, css.indexOf('\n}', start));
  return Object.fromEntries([...text.matchAll(/--color-([a-z-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value]));
}
const light = tokensOf('@theme');
const dark = { ...light, ...tokensOf('html.dark') };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const part = parseInt(hex.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

const SURFACES = ['page', 'card', 'control'];
/** Text, and where it is. 4.5 : 1. */
const TEXT: Record<string, string[]> = {
  text: [...SURFACES, 'signal-soft', 'park-soft', 'iron-soft'],
  muted: [...SURFACES, 'signal-soft', 'park-soft', 'iron-soft'],
  'signal-text': [...SURFACES, 'signal-soft'],
  park: [...SURFACES, 'park-soft'],
  iron: [...SURFACES, 'iron-soft'],
  danger: SURFACES,
  'on-fill': ['signal-fill', 'park-fill', 'iron-fill'],
  'on-strong': ['strong'],
  'on-danger': ['danger'],
  'on-photo': ['photo'],
  'on-photo-muted': ['photo'],
  'on-photo-signal': ['photo'],
  photo: ['on-photo'],
};
/** Icons, progress, and borders that are the only sign of a button or a field. 3 : 1. */
const SHAPES: Record<string, string[]> = {
  signal: [...SURFACES, 'strong', 'photo'],
  'line-strong': SURFACES,
  strong: SURFACES,
  park: SURFACES,
  iron: [...SURFACES, 'iron-soft'],
  danger: SURFACES,
  'on-photo-park': ['photo'],
};

for (const [theme, colours] of Object.entries({ light, dark })) {
  for (const [pairs, least] of [[TEXT, 4.5], [SHAPES, 3]] as const) {
    test(`${theme}: ${least} : 1`, () => {
      for (const [front, backs] of Object.entries(pairs)) {
        for (const back of backs) {
          const found = contrast(colours[front]!, colours[back]!);
          assert.ok(found >= least, `${front} on ${back}: ${found.toFixed(2)}`);
        }
      }
    });
  }
}

const components = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
/** The class lists in a file: every string, and of a template the fixed part and the strings inside. */
function classListsOf(source: string): string[] {
  return [...source.matchAll(/`([^`]*)`|"([^"\n]*)"|'([^'\n]*)'/g)].flatMap(([, template, double, single]) =>
    template === undefined
      ? [double ?? single ?? '']
      : [template.replace(/\$\{[^}]*\}/g, ' '), ...[...template.matchAll(/'([^'\n]*)'/g)].map((match) => match[1]!)],
  );
}
const classLists = components.flatMap((file) =>
  classListsOf(readFileSync(`src/${file}`, 'utf8')).map((list) => ({ file, classes: list.split(/\s+/) })),
);
const PROPERTY = /^!?(bg|text|border|divide|ring|stroke|fill|from|via|to)-([a-z][a-z-]*?)(\/\d+)?$/;

test('the components use only the tokens', () => {
  for (const file of components) {
    const source = readFileSync(`src/${file}`, 'utf8');
    const other = source.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|\bdark:|-(?:neutral|gray|zinc|slate|stone|red|orange|amber|green|blue)-\d+|\b(?:bg|text|border|fill|stroke)-(?:white|black)\b|rgba?\(/i);
    assert.equal(other, null, `${file}: ${other?.[0]}`);
  }
});

test('every text on its own background is in the list above', () => {
  for (const { file, classes } of classLists) {
    const used = classes.map((name) => PROPERTY.exec(name)).filter((match) => match && match[2]! in light);
    const text = used.find((match) => match![1] === 'text')?.[2];
    const back = used.find((match) => match![1] === 'bg')?.[2];
    if (text) assert.ok(TEXT[text] || SHAPES[text], `${file}: text-${text}`);
    if (text && back) assert.ok([...(TEXT[text] ?? []), ...(SHAPES[text] ?? [])].includes(back), `${file}: ${text} on ${back}`);
    // Too weak for text, and too weak behind it.
    if (back === 'signal') assert.equal(text, undefined, `${file}: text on signal`);
  }
});

test('the browser bar starts in the colour of the page', () => {
  assert.match(readFileSync('index.html', 'utf8').toLowerCase(), new RegExp(`name="theme-color" content="${light.page}"`));
});
