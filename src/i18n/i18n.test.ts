import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDay, formatShortDay } from './format';
import en from './locales/en';
import { toTestText, toTestTexts } from './testLanguage';

test('a date is the same day in every time zone, and has its year when it is long ago', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['Pacific/Kiritimati', 'UTC', 'Pacific/Pago_Pago']) {
      process.env.TZ = zone;
      const now = new Date('2027-06-01T12:00:00Z');
      assert.equal(formatDay('2027-01-01', 'en', now), 'Fri, Jan 1', zone);
      assert.equal(formatDay('2026-12-27', 'en', now), 'Sun, Dec 27', zone);
      assert.equal(formatDay('2026-01-02', 'en', now), 'Fri, Jan 2, 2026', zone);
      assert.equal(formatShortDay('2027-01-01', 'en'), 'Jan 1', zone);
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('test language: a text gets the marks, is about 30 % longer and keeps its variables', () => {
  const text = 'Log a weighted set in Paths to build your chart.';
  const result = toTestText(text);
  assert.ok(result.startsWith(`⟦${text} `) && result.endsWith('⟧'));
  const growth = (result.length - 2) / text.length;
  assert.ok(growth >= 1.25 && growth <= 1.4, String(growth));
  assert.match(toTestText('Version {{version}}'), /^⟦Version \{\{version\}\} .+⟧$/);
  assert.match((toTestTexts({ a: { b: 'One' } }) as { a: { b: string } }).a.b, /^⟦One .+⟧$/);
});

const texts = (tree: object, path = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) => (typeof value === 'string' ? [[`${path}${key}`, value] as [string, string]] : texts(value as object, `${path}${key}.`)));

test('one word for one thing', () => {
  for (const [key, text] of texts(en)) {
    assert.doesNotMatch(text, /\b(rank|lvl|sessions?|moves|skip move|PRs?|1RM|calibrat\w*|challenges?)\b/i, key);
  }
});

test('a count has a singular and a plural', () => {
  const keys = texts(en).map(([key]) => key);
  for (const key of keys.filter((name) => name.endsWith('_one'))) assert.ok(keys.includes(key.replace(/_one$/, '_other')), key);
});
