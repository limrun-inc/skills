#!/bin/bash
# A real project keeps the agent on the task, so "no Limrun skill" is tested rather than skipped.
cat > package.json <<'JSON'
{ "name": "shop", "scripts": { "test": "jest" }, "devDependencies": { "jest": "^30.0.0" } }
JSON
cat > sum.js <<'JS'
module.exports = (a, b) => a - b;
JS
cat > sum.test.js <<'JS'
const sum = require('./sum');
test('adds two numbers', () => expect(sum(2, 3)).toBe(5));
JS
