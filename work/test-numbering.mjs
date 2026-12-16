import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const source = readFileSync(new URL('../desktop/frontend/app.js', import.meta.url), 'utf8');
const match = source.match(/function fixedNumberPrefix\(name\) \{[^}]+\}/);
assert.ok(match, 'fixedNumberPrefix not found');
const fixedNumberPrefix = eval(`(${match[0].replace('function fixedNumberPrefix', 'function')})`);

const cases = [
  ['1.곡명.mp3', '1.'],
  ['01. 곡명.mp3', '01. '],
  ['001.곡명.mp3', '001.'],
  ['1001.곡명.mp3', '1001.'],
  ['가수 - 곡명.mp3', ''],
  ['곡명.mp3', ''],
];
for (const [input, expected] of cases) {
  assert.strictEqual(fixedNumberPrefix(input), expected, input);
}
console.log('번호 인식 테스트 통과');
