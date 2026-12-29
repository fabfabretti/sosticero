const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

const loaded = {};
runInNewContext(ts.transpileModule(readFileSync('src/BackupWarning.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: loaded, require: () => ({}) });

test('backup warning respects 80% and 100% decimal GB boundaries', () => {
  const warning = bytes => loaded.backupWarning({ targetGb: 10, usage: { totalBytes: bytes } });
  assert.equal(warning(7_999_999_999), '');
  assert.equal(warning(8_000_000_000), 'Limite backup vicino');
  assert.equal(warning(10_000_000_000), 'Limite backup superato');
  assert.equal(loaded.backupWarning({ targetGb: null, usage: null }), '');
});
