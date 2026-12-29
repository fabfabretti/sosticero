const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

test('a closure can be edited without removing other campuses or dates', async () => {
  const slots = [], effects = [], requests = [], exports = {}; let cursor = 0;
  const react = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = value; }]; },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
    useEffect(fn) { const i = cursor++; if (!(i in slots)) { slots[i] = true; effects.push(fn); } },
  };
  const jsx = (type, props) => ({ type, props });
  runInNewContext(ts.transpileModule(readFileSync('src/SchoolClosures.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText,
    { exports, require: id => id === 'react' ? react : { jsx, jsxs: jsx } });
  const api = (url, body) => new Promise(resolve => requests.push({ url, body, resolve }));
  const render = () => { cursor = 0; const nodes = []; const walk = n => { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== 'object') return; nodes.push(n); walk(n.props?.children); }; walk(exports.SchoolClosures({ api })); effects.splice(0).forEach(fn => fn()); return nodes; };
  render();
  requests.shift().resolve({ expected: 'version', closures: { '2026-12-23': { centrale: [5, 6, 7], succursale: [5, 6, 7] }, '2026-12-24': { centrale: [1] } } });
  await new Promise(resolve => setImmediate(resolve));
  render().find(n => n.props?.['aria-label'] === 'Modifica chiusura del 23/12/2026, Centrale').props.onClick();
  const sixth = render().find(n => n.type === 'label' && Array.isArray(n.props.children) && n.props.children.includes(6));
  sixth.props.children[0].props.onChange({ target: { checked: false } });
  render().find(n => n.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.equal(requests[0].url, 'school-closures');
  assert.equal(requests[0].body.expected, 'version');
  assert.equal(JSON.stringify(requests[0].body.closures), JSON.stringify({ '2026-12-23': { succursale: [5, 6, 7], centrale: [5, 7] }, '2026-12-24': { centrale: [1] } }));
});
