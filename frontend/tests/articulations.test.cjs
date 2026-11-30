const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const jsx = (type, props) => ({ type, props });

test('office can prepare, preview and save a named group and lesson', async () => {
  const slots = []; let cursor = 0; const writes = [];
  const react = { useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => slots[i] = typeof value === 'function' ? value(slots[i]) : value]; } };
  const exports = {};
  const source = ts.transpileModule(readFileSync('src/ArticulationEditor.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  runInNewContext(source, { exports, require: id => id === 'react' ? react : { jsx, jsxs: jsx }, crypto: { randomUUID: () => 'fr' }, structuredClone, Array });
  const dataset = { classes: ['1CE'], teachers: { t: { name: 'Gibellini' } }, lessons: { 't|mar|7': { classes: ['1CE'], room: 'A7C' } } };
  const api = async (url, body) => { if (body) { writes.push({ url, body }); if (url.endsWith('/preview')) return { token: 'token', conflicts: [], days: [] }; return { ok: true }; } return { revision: 'revision', document: { schema: 1, groups: [], scopes: [] } }; };
  const nodes = () => { cursor = 0; const out = []; const walk = n => { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== 'object') return; out.push(n); walk(n.props?.children); }; walk(exports.ArticulationEditor({ api, dataset, day: '2026-11-10', onSaved: async () => {}, onDirty: () => {} })); return out; };
  const button = text => nodes().find(n => n.type === 'button' && n.props.children === text);
  await button('Carica articolazioni').props.onClick();
  await new Promise(setImmediate);
  let selects = nodes().filter(n => n.type === 'select');
  selects[0].props.onChange({ target: { value: '1CE' } });
  nodes().find(n => n.type === 'input' && n.props.maxLength === 200).props.onChange({ target: { value: 'francese' } });
  button('Aggiungi articolazione').props.onClick();
  selects = nodes().filter(n => n.type === 'select');
  selects[1].props.onChange({ target: { value: 't|mar|7' } });
  selects[2].props.onChange({ target: { selectedOptions: [{ value: 'fr' }] } });
  button('Associa ora').props.onClick();
  await button('Verifica modifiche').props.onClick();
  await new Promise(setImmediate);
  assert.equal(writes[0].body.document.scopes[0].groups[0], 'fr');
  assert.equal(writes[0].body.document.scopes[0].basis.room, 'A7C');
  await button('Salva articolazioni').props.onClick();
  await new Promise(setImmediate);
  assert.equal(writes[1].body.token, 'token');
});

test('class timetable shows both named articulations in one hour cell', () => {
  const exports = {};
  const source = ts.transpileModule(readFileSync('src/TeacherTimetables.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const deps = { './timetables': { DAYS: ['lun', 'mar', 'mer', 'gio', 'ven'], HOURS: [1, 2, 3, 4, 5, 6, 7], norm: s => s.toLowerCase() } };
  runInNewContext(source, { exports, require: id => id === 'react' ? { useMemo: fn => fn() } : id === 'react/jsx-runtime' ? { jsx, jsxs: jsx } : deps[id] || {}, URLSearchParams });
  const dataset = { teachers: { a: { name: 'Ferron' }, b: { name: 'Gibellini' } },
    lessons: { 'a|mar|7': { classes: ['1CE'], room: 'A18C' }, 'b|mar|7': { classes: ['1CE'], room: 'A7C' } },
    articulations: { groups: [{ id: 'fr', class: '1CE', name: 'francese' }, { id: 'de', class: '1CE', name: 'tedesco' }],
      scopes: [{ class: '1CE', slot: 'a|mar|7', groups: ['de'] }, { class: '1CE', slot: 'b|mar|7', groups: ['fr'] }], conflicts: [] } };
  const tree = exports.ClassTimetables({ dataset, query: '', scope: '2026-11-10', ready: true });
  const nodes = []; const walk = n => { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== 'object') return; nodes.push(n); walk(n.props?.children); }; walk(tree);
  const cell = nodes.find(n => n.type === 'td' && Array.isArray(n.props.children) && n.props.children.length === 2);
  assert.ok(cell);
  const content = JSON.stringify(cell);
  assert.match(content, /Ferron/); assert.match(content, /tedesco/);
  assert.match(content, /Gibellini/); assert.match(content, /francese/);
});

test('teacher timetables do not call different articulations compresenza', () => {
  const exports = {};
  const source = ts.transpileModule(readFileSync('src/timetables.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  runInNewContext(source, { exports });
  const ds = { teachers: { a: { name: 'Ferron' }, b: { name: 'Gibellini' } },
    lessons: { 'a|mar|7': { classes: ['1CE'] }, 'b|mar|7': { classes: ['1CE'] } },
    articulations: { groups: [{ id: 'fr', class: '1CE', name: 'francese' }, { id: 'de', class: '1CE', name: 'tedesco' }],
      scopes: [{ class: '1CE', slot: 'a|mar|7', groups: ['de'] }, { class: '1CE', slot: 'b|mar|7', groups: ['fr'] }], conflicts: [] } };
  const cells = exports.buildTeacherTimetables(ds).map(t => t.cells[1][6]);
  assert.equal(cells[0].partners.length, 0);
  assert.equal(cells[1].partners.length, 0);
  assert.match(cells[0].classes[0], /tedesco/);
  assert.match(cells[1].classes[0], /francese/);
});
