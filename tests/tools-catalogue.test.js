const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

test('Tools keeps every approved file, answer and unique image variant', () => {
  const manifest = JSON.parse(fs.readFileSync('docs/tools-approved-manifest.json', 'utf8'));
  const context = {window:{BATTLE_PICZ_QUESTIONS:{}}};
  vm.runInNewContext(fs.readFileSync('category-pictures.js', 'utf8'), context);
  const questions = context.window.BATTLE_PICZ_QUESTIONS.TOOLS;
  assert.equal(manifest.length, 100);
  assert.equal(JSON.stringify(questions), JSON.stringify(manifest.map(entry => entry.question)));
  assert.equal(new Set(manifest.map(entry => entry.sha256)).size, 100);
  assert.equal(new Set(questions.map(question => question.id)).size, 100);
  assert.equal(new Set(questions.map(question => question.a)).size, 97);
  for (const entry of manifest) {
    const bytes = fs.readFileSync(entry.question.image);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), entry.sha256, entry.file);
    assert.equal(bytes.length, entry.bytes);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    assert.equal(entry.question.label, entry.answer.toUpperCase());
    assert.equal(entry.question.a, entry.answer.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  }
});
