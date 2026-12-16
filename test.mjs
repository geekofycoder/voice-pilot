/* Grammar tests: node test.mjs */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { parse } = createRequire(import.meta.url)('./pilot.js');

const cases = [
  ['scroll down', { k: 'scroll', notches: 3 }],
  ['Scroll up a bit.', { k: 'scroll', notches: -1 }],
  ['please scroll down a lot', { k: 'scroll', notches: 10 }],
  ['scroll down 5', { k: 'scroll', notches: 5 }],
  ['scroll down two times', { k: 'scroll', notches: 2 }],
  ['page down', { k: 'page', pages: 1 }],
  ['scroll up half a page', { k: 'page', pages: -0.5 }],
  ['go down two pages', { k: 'page', pages: 2 }],
  ['next page', { k: 'page', pages: 1 }],
  ['go to the top', { k: 'edge', to: 'top' }],
  ['bottom of the page', { k: 'edge', to: 'bottom' }],
  ['again', { k: 'repeat', scale: 1 }],
  ['a little more', { k: 'repeat', scale: 0.5 }],
  ['go back', { k: 'back' }],
  ['go forward', { k: 'forward' }],
  ['refresh the page', { k: 'reload' }],
  ['click Pricing', { k: 'click', text: 'Pricing', double: false }],
  ['Click on the sign in button', { k: 'click', text: 'sign in', double: false }],
  ['can you open the Docs link please', { k: 'click', text: 'Docs', double: false }],
  ['number 2', { k: 'pick', n: 2 }],
  ['click two', { k: 'pick', n: 2 }],
  ['type hello world', { k: 'type', text: 'hello world' }],
  ['type "see you at 5, ok"', { k: 'type', text: 'see you at 5, ok' }],
  ['press enter', { k: 'key', key: 'enter' }],
  ['hit return', { k: 'key', key: 'enter' }],
  ['search for cheap flights', { k: 'search', text: 'cheap flights' }],
  ['find refund policy', { k: 'find', text: 'refund policy' }],
  ['next tab', { k: 'nope', text: 'next tab' }],
  ['zoom in', { k: 'nope', text: 'zoom in' }],
  ['press cmd+t', { k: 'nope', text: 'press cmd+t' }],
  ['yes', { k: 'yes' }],
  ['cancel', { k: 'no' }],
  ['stop listening', { k: 'stop' }],
  ['help', { k: 'help' }],
  ['what is the weather', null],
  ['', null],
];

let fail = 0;
for (const [input, want] of cases) {
  try { assert.deepEqual(parse(input), want); }
  catch { fail++; console.log('FAIL', JSON.stringify(input), '->', JSON.stringify(parse(input)), 'want', JSON.stringify(want)); }
}
console.log(`${cases.length - fail}/${cases.length} passed`);
process.exit(fail ? 1 : 0);
