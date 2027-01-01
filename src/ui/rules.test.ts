import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const components = readdirSync('src/ui').filter((file) => file.endsWith('.tsx')).map((file) => `src/ui/${file}`);
const screens = [
  'src/App.tsx',
  ...[
    'BackupSection', 'EndurancePath', 'Goals', 'LevelForm', 'PathsView', 'ProfileView', 'ProgressView', 'RecordsChart',
    'RoadmapContent', 'SkillsPath', 'StepPage', 'StorageNotices', 'TodayView', 'UnfinishedWorkoutScreen', 'WeightedPath', 'WorkoutPlayer',
  ].map((name) => `src/components/${name}.tsx`),
];

test('no left and right: start and end', () => {
  for (const file of [...components, ...screens, 'src/ui/page/ComponentPage.tsx']) {
    const found = readFileSync(file, 'utf8').match(/(?<=[\s"'`:-])(?:(?:-?m[lr]|p[lr]|left|right|rounded-(?:[lr]|[tb][lr]))-[\d[a-z]+|text-left|text-right|border-[lr]\b)/);
    assert.equal(found, null, `${file}: ${found?.[0]}`);
  }
});

test('text sizes are in rem, and not under 14 px outside the tab bar and the chart', () => {
  for (const file of [...components, ...screens]) {
    const source = readFileSync(file, 'utf8');
    assert.doesNotMatch(source, /text-\[\d/, file);
    if (!/structure|RecordsChart/.test(file)) assert.doesNotMatch(source, /text-xs/, file);
  }
});

test('a component contains no words', () => {
  for (const file of components) {
    const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    const words = source.match(/(?<!=)>\s*[A-Z][a-z]+[^<>{}();=]*<\/|(?:aria-label|title|alt|placeholder)="[^"]+"/);
    assert.equal(words, null, `${file}: ${words?.[0]}`);
  }
});
