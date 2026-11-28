const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const ts = require('typescript');
const settle = () => new Promise(r => setImmediate(r));

test('Administration edits a teacher name using the observed name for concurrency', async () => {
  const slots = [], effects = [], requests = [], exports = {}; let cursor = 0;
  const react = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
    useRef(initial) { const i = cursor++; return slots[i] ||= {current: initial}; },
    useEffect(fn) { const i = cursor++; if (!(i in slots)) { slots[i] = true; effects.push(fn); } },
  };
  const jsx = (type, props) => ({type, props});
  runInNewContext(ts.transpileModule(readFileSync('src/TeacherAccess.tsx', 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX}}).outputText, {
    exports, window: {addEventListener(){}, removeEventListener(){}, confirm: () => true}, document: {querySelector(){return null;}},
    require: id => id === 'react' ? react : id === 'react/jsx-runtime' ? {jsx, jsxs: jsx} : id === './session' ? {requestApi: (url, body) => new Promise((resolve, reject) => requests.push({url, body, resolve, reject}))} : id === './timetables' ? {norm: s => s.toLowerCase()} : {Loading:'loading'},
  });
  const render = () => { cursor = 0; const nodes = []; const walk = n => { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== 'object') return; nodes.push(n); walk(n.props?.children); }; walk(exports.TeacherAccess({onCreate(){}})); effects.splice(0).forEach(f => f()); return nodes; };
  render(); requests.shift().resolve({people: {a: {id: 'a', name: 'Old Name', role: 'curricolare'}}, accounts: {}}); await settle();
  render().find(n => n.props?.['aria-label'] === 'Modifica nome di Old Name').props.onClick();
  render().find(n => n.type === 'input' && n.props.value === 'Old Name').props.onChange({target: {value: 'New Name'}});
  render().find(n => n.type === 'form').props.onSubmit({preventDefault(){}});
  assert.equal(requests[0].url, 'teacher-name');
  assert.equal(requests[0].body.teacher, 'a'); assert.equal(requests[0].body.previous, 'Old Name'); assert.equal(requests[0].body.name, 'New Name');
  requests.shift().resolve({ok:true}); await settle();
  assert.equal(requests[0].url, 'teacher-access');
  requests.shift().resolve({people: {a: {id: 'a', name: 'New Name', role: 'curricolare'}}, accounts: {}}); await settle();
  assert.ok(render().some(n => n.props?.['aria-label'] === 'Modifica nome di New Name'));
});
