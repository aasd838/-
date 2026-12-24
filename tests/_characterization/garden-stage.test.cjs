'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const {build} = require('../_pins/runtime-1.0.24-garden-stage.json');
const runtime = readFileSync(path.join(process.env.HABITS_SITE || root, `${build}-app.js`), 'utf8');

// Load the exact art block shipped by the packager. Deliberately supply no
// DOM, storage or transport. The existing browser fixture covers callers and markup.
const start = runtime.indexOf('// Art-only: assignment v1');
const end = runtime.indexOf('\nconst GARDEN_ACTIVATION =', start);
assert.ok(start >= 0 && end > start, 'Garden art block must be present');
const context = vm.createContext(Object.create(null), {codeGeneration:{strings:false,wasm:false}});
const stage = vm.runInContext(runtime.slice(start,end) + '\n(n) => GardenArt.stage(n)', context, {timeout:1000});

const values = [
  [-1,-1], [0,0], [0.5,0], [1,1], [2,1], [6,1], [7,2], [8,2], [20,2],
  [21,3], [22,3], [44,3], [45,4], [46,4], [89,4], [90,5], [91,5], [105,5],
  [Number.MIN_SAFE_INTEGER,-1], [Number.MAX_SAFE_INTEGER,5],
  [NaN,-1], [-Infinity,-1], [Infinity,5], ['7',2], [null,0], [undefined,-1],
];
for (const [input,expected] of values) {
  test(`GardenArt.stage(${typeof input}:${String(input)}) = ${expected}`, () => {
    assert.equal(stage(input), expected);
  });
}

test('GardenArt.stage does not retain state between calls', () => {
  for (const [input,expected] of [...values].reverse()) assert.equal(stage(input), expected);
});
