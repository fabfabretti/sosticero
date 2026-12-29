const requireLoading = require('./loading-harness.cjs').loading;
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
function component(file, confirm = () => true) {
  const slots = []; let cursor = 0; const effects = [];
  const react = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], v => slots[i] = typeof v === 'function' ? v(slots[i]) : v]; },
    useRef: () => ({ current: null }),
    useEffect(fn) { effects.push(fn); },
  };
  const exports = {};
  const jsx = (type, props) => ({ type, props });
  runInNewContext(ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, window: { confirm }, document: { addEventListener() {}, removeEventListener() {} },
    require(id) {
      if (id === './ManualAssignmentDialog') return { ManualAssignmentDialog() {} }; if (id === './Loading') return requireLoading; if (id === './useQuietRefresh') return {useQuietRefresh:(load,apply)=>({ready:true,loading:false,loadError:"",refresh:async()=>apply(await load()),invalidate(){}})}; if (id === 'react') return react; if (id === 'react/jsx-runtime') return { jsx, jsxs: jsx }; throw Error(id); },
  });
  return { render(props) { cursor = 0; const tree = Object.values(exports)[0](props); const nodes = []; function walk(n) { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== 'object') return; nodes.push(n); walk(n.props?.children); } walk(tree); return nodes; }, start() { effects.forEach(f => f()); } };
}
const settle = () => new Promise(resolve => setImmediate(resolve));
test('group return choice shows source teachers and unresolved classes', () => {
  const c = component('src/CandidateDrawer.tsx'); const assigned = [];
  const nodes = c.render({ open: { h: 3, c: 'Gruppo:g', ids: ['absent'], sourceTeachers: [{ cls: '4AC', teachers: ['teacher'], classOut: false }, { cls: '3DE', teachers: [], classOut: false }] }, name: id => id === 'teacher' ? 'Rossi' : id, busy: false, onClose() {}, onAssign: (...args) => assigned.push(args), cands: [{ id: 'KEEP_CLASS', name: 'Mantieni gli studenti nella classe', ty: 'KEEP_CLASS', why: '', total: 0, today: 0 }] });
  const notes = nodes.filter(n => n.type === 'em').map(n => n.props.children.join(''));
  assert.ok(notes.includes('4AC: avvisare Rossi'));
  assert.ok(notes.includes('3DE: nessun docente in orario: verificare'));
  nodes.find(n => n.type === 'button' && n.props.className?.includes('c1')).props.onClick();
  assert.deepEqual(assigned[0], ['KEEP_CLASS', false, 'KEEP_CLASS']);
});
test('expired recovery candidates show a warning', () => {
  const c = component('src/CandidateDrawer.tsx');
  const nodes = c.render({ open: { h: 5, c: '1A', ids: [] }, name: x => x, busy: false, onClose() {}, onAssign() {}, cands: [
    { id: 'expired', name: 'Teacher', ty: 'RP', expiredRecovery: true, why: '', total: 0, today: 0 },
  ] });
  assert.ok(nodes.some(n => n.props?.className === 'type-chip candidate-warning' && n.props.children === '⚠ Scaduta'));
});
test('POT family membership preserves independent availability', async () => {
  const c = component('src/HourTypes.tsx');
  const policy = { label: 'CPO', available: false, visible: true, school: true, color: 'blue' };
  const api = async (_url, body) => { if (!body) return { types: { 'code:CPO': policy }, needsReimport: false }; Object.assign(policy, body); return {}; };
  const props = { api }; c.render(props); c.start(); await settle();
  const headings = c.render(props).filter(n => n.type === 'h2').map(n => n.props.children);
  assert.deepEqual(headings, ['Famiglie di ore', 'Tipi di ora']);
  const search = () => c.render(props).find(n => n.type === 'input' && n.props.type === 'search');
  search().props.onChange({ target: { value: 'cp' } });
  c.render(props).find(n => n.type === 'button' && Array.isArray(n.props.children) && n.props.children[0] === 'CPO').props.onClick(); await settle();
  assert.equal(policy.potFamily, true);
  assert.equal(policy.available, false);
  assert.ok(c.render(props).some(n => n.props?.children === 'POT/CPO'));
  c.render(props).find(n => n.props?.['aria-label'] === 'Rimuovi CPO dalla famiglia POT').props.onClick(); await settle();
  assert.equal(policy.potFamily, false);
  assert.equal(policy.available, false);
});
test('administrator creates a new code through settings', async () => {
  const c = component('src/HourTypes.tsx'); const calls = [];
  const api = async (_url, body) => { if (!body) return {types: {}, needsReimport: false}; calls.push(body); return {}; };
  const props = { api }; c.render(props); c.start(); await settle();
  c.render(props).find(n => n.props?.id === 'new-hour-code').props.onChange({target:{value:'help'}});
  c.render(props).find(n => n.type === 'button' && n.props.children === 'Crea sigla').props.onClick(); await settle();
  assert.equal(calls[0].id, 'code:HELP'); assert.equal(calls[0].create, true);
});
test('type controls retain saved values on failure and update after successful save', async () => {
  const c = component('src/HourTypes.tsx'); let fail = false; const calls = [];
  const policy = { label: 'PE', available: false, visible: true, school: null, color: 'blue' };
  const api = async (url, body) => { calls.push(body); if (url === 'recovery-settings') return {showExpired: false}; if (!body) return { types: { 'code:PE': policy }, needsReimport: false }; if (fail) throw Error('Save failed'); Object.assign(policy,body); return { 'code:PE': { ...policy, ...body } }; };
  const props = { api }; c.render(props); c.start(); await settle();
  const control = () => c.render(props).find(n => n.props?.['aria-label'] === 'PE: Disponibile per supplenze');
  fail = true; await control().props.onChange({ target: { checked: true } }); await settle();
  assert.equal(control().props.checked, false);
  assert.ok(c.render(props).some(n => n.props?.role === 'alert'));
  fail = false; control().props.onChange({ target: { checked: true } }); await settle();
  assert.equal(control().props.checked, true);
  assert.equal(calls.filter(Boolean).at(-1).id, 'code:PE'); assert.equal(calls.filter(Boolean).at(-1).school, null);
});
test('administrator can enable expired recoveries', async () => {
  const c = component('src/RecoverySettings.tsx'); const calls = [];
  const api = async (url, body) => { calls.push([url, body]); return url === 'recovery-settings' ? {showExpired: body?.showExpired ?? false} : {types: {}, needsReimport: false}; };
  const props = { api }; c.render(props); c.start(); await settle();
  const checkbox = () => c.render(props).find(n => n.type === 'label' && n.props.children?.[1] === ' Mostra ore da recuperare scadute').props.children[0];
  assert.equal(checkbox().props.checked, false);
  checkbox().props.onChange({target:{checked:true}}); await settle();
  assert.equal(checkbox().props.checked, true);
  assert.equal(calls.at(-1)[1].showExpired, true);
});
test('occupied candidates require confirmation and hard blocked buttons stay disabled', () => {
  for (const [ty, label] of [['C', 'Compresenza ITP'], ['PAID', 'A pagamento · Impegnato nell’orario']]) for (const accepted of [false, true]) {
    const assigned = []; const confirmations = [];
    const c = component('src/CandidateDrawer.tsx', message => { confirmations.push(message); return accepted; });
    const nodes = c.render({ open: { h: 2, c: '1A', ids: [] }, name: x => x, busy: false, onClose() {}, onAssign: (...args) => assigned.push(args), cands: [
      { id: 't', name: 'Teacher', ty, typeLabel: label, exceptional: true, color: 'purple', why: '', total: 0, today: 0 },
      { id: 'blocked', name: 'Absent', ty: 'C', exceptional: true, why: 'Assente', total: 0, today: 0 },
    ] });
    const buttons = nodes.filter(n => n.type === 'button' && n.props.className?.includes('c1'));
    buttons[0].props.onClick(); assert.equal(assigned.length, accepted ? 1 : 0);
    assert.ok(confirmations[0].includes(label));
    if (accepted) assert.deepEqual(assigned[0], ['t', true, ty]);
    assert.equal(buttons[1].props.disabled, true);
    assert.ok(nodes.some(n => n.props.className === 'type-chip palette-purple'));
  }
});

test('paid reception warning uses the paid group and normal assignment action', () => {
  const assigned = []; let confirmations = 0;
  const c = component('src/CandidateDrawer.tsx', () => { confirmations++; return true; });
  const nodes = c.render({ open: { h: 4, c: '1A', ids: [] }, name: x => x, busy: false, onClose() {}, onAssign: (...args) => assigned.push(args), cands: [
    { id: 't', name: 'Teacher', ty: 'PAID', typeLabel: 'A pagamento · A ricevimento', exceptional: false, why: '', total: 0, today: 0 },
  ] });
  assert.ok(nodes.some(n => n.type === 'h3' && n.props.children === 'Disponibile a pagamento'));
  assert.ok(nodes.some(n => n.props.className?.startsWith('type-chip ') && n.props.children[0] === 'A pagamento · A ricevimento'));
  assert.ok(!nodes.some(n => n.props.className === 'exception-action'));
  nodes.find(n => n.type === 'button' && n.props.className?.includes('c1')).props.onClick();
  assert.deepEqual(assigned, [['t', false, 'PAID']]);
  assert.equal(confirmations, 0);
});

test('occupied paid candidates remain in the paid section with confirmation', () => {
  const c = component('src/CandidateDrawer.tsx');
  const nodes = c.render({ open: { h: 2, c: '1A', ids: [] }, name: x => x, busy: false, onClose() {}, onAssign() {}, cands: [
    { id: 'free', name: 'Free', ty: 'PAID', tier: 8, why: '' },
    { id: 'busy', name: 'Busy', ty: 'PAID', tier: 8, exceptional: true, typeLabel: 'A pagamento · ⚠ Attività: CSS', why: '' },
    { id: 'other', name: 'Other', ty: 'TC', tier: 9, exceptional: true, why: '' },
  ] });
  assert.equal(nodes.filter(n => n.type === 'h3').map(n => n.props.children).join('|'), 'Disponibile a pagamento|Solo in caso di necessità');
  assert.ok(nodes.some(n => n.props.className?.startsWith('type-chip ') && n.props.children[0].includes('⚠ Attività: CSS')));
});


test('RP groups retain server ordering, badges, explanations and blocked transfer state', () => {
  const c = component('src/CandidateDrawer.tsx'); const assigned = [];
  const nodes = c.render({ open: { h: 4, c: '1A', ids: [], sede: 'centrale' }, name: x => x, busy: false, onClose() {}, onAssign: id => assigned.push(id), cands: [
    { id: 'good', name: 'Good', ty: 'RP', convenient: true, typeLabel: 'RP · Recupero permesso', tag: 'Ora favorevole · 2 ore disponibili', why: '', total: 0, today: 0 },
    { id: 'normal', name: 'Normal', ty: 'D', why: '', total: 0, today: 0 },
    { id: 'occupied', name: 'Occupied', ty: 'C', exceptional: true, why: '', total: 0, today: 0 },
    { id: 'other', name: 'Other', ty: 'RP', convenient: false, why: 'Cambio sede senza intervallo', total: 0, today: 0 },
  ] });
  const buttons = nodes.filter(n => n.type === 'button' && n.props.className?.includes('c1'));
  assert.equal(buttons[3].props.disabled, true);
  buttons[0].props.onClick(); assert.deepEqual(assigned, ['good']);
  assert.equal(nodes.filter(n => n.type === 'h3').map(n => n.props.children).join('|'), 'Recuperi permesso · ore favorevoli|Solo in caso di necessità|Altri recuperi permesso');
  assert.ok(nodes.some(n => n.props.className === 'type-chip type-rp'));
});

test('prioritized articulation merges keep confirmation without an exceptional section heading', () => {
  const c = component('src/CandidateDrawer.tsx');
  const nodes = c.render({ open: { h: 4, c: '1A', ids: [] }, name: x => x, busy: false, onClose() {}, onAssign() {}, cands: [
    { id: 'merge', name: 'Merge', ty: 'CG', tier: 1, exceptional: true, why: '' },
    { id: 'busy', name: 'Busy', ty: 'TC', tier: 9, exceptional: true, why: '' },
  ] });
  assert.equal(nodes.filter(n => n.type === 'h3' && n.props.children === 'Solo in caso di necessità').length, 1);
  assert.equal(nodes.filter(n => n.props.className === 'exception-action').length, 0);
});

test('availability chips show the campus using the POT pattern', () => {
  const c = component('src/CandidateDrawer.tsx');
  const candidates = [
    ['D', 'centrale', 'A disposizione · centrale'],
    ['D', 'succursale', 'A disposizione · succursale'],
    ['D', null, 'A disposizione · sede ignota'],
    ['POT', 'centrale', 'POT'],
  ];
  const nodes = c.render({ open: { h: 2, c: '1A', ids: [], sede: 'centrale' }, name: x => x, busy: false, onClose() {}, onAssign() {},
    cands: candidates.map(([ty, loc], i) => ({ id: String(i), name: 'Teacher', ty, loc, typeLabel: ty === 'D' ? 'A disposizione' : 'POT', why: '', total: 0, today: 0 })) });
  const chips = nodes.filter(n => n.props.className?.startsWith('type-chip ') && !n.props.className.includes('candidate-warning'));
  assert.deepEqual(chips.map(n => n.props.children.join('')), candidates.map(c => c[2]));
  assert.ok(nodes.some(n => n.props.className === 'type-chip-wrapper cross-site'));
});

test('class and CDC stars are independent', () => {
  const c = component('src/CandidateDrawer.tsx');
  const candidates = [
    { id: 'class', inClass: true }, { id: 'cdc', sameCdc: true },
    { id: 'both', inClass: true, sameCdc: true }, { id: 'neither' },
  ].map(c => ({ name: c.id, ty: 'POT', clsWeek: [], why: '', today: 0, total: 0, ...c }));
  const nodes = c.render({ open: { h: 2, c: '1A', ids: [] }, name: x => x, busy: false, onClose() {}, onAssign() {}, cands: candidates });
  const badges = nodes.filter(n => n.props.className === 'badge');
  assert.deepEqual(badges.map(n => n.props.children[1]), ['Insegna nella classe', 'Insegna la stessa CDC', 'Insegna nella classe', 'Insegna la stessa CDC']);
  assert.ok(badges.every(n => n.props.children[0].props['aria-hidden'] === 'true'));
});

test('a previous refusal is marked but remains selectable', () => {
  const c = component('src/CandidateDrawer.tsx'); const assigned = [];
  const nodes = c.render({open: {h: 2, c: '1A', ids: [], sede: 'centrale'}, refusedIds: ['t'], name: x => x, busy: false, onClose() {}, onAssign: id => assigned.push(id), cands: [
    {id: 't', name: 'Teacher', ty: 'D', why: '', total: 0, today: 0},
    {id: 'other', name: 'Other', ty: 'D', why: '', total: 0, today: 0},
  ]});
  assert.equal(nodes.filter(n => n.props.className === 'candidate-name blocked').length, 1);
  assert.ok(nodes.some(n => n.props.className === 'candidate-reason' && n.props.children.includes('Già rifiutato')));
  const button = nodes.find(n => n.type === 'button' && n.props.className?.includes('c1'));
  assert.equal(button.props.disabled, false);
  button.props.onClick(); assert.deepEqual(assigned, ['t']);
});

test('paid workload stars exclude blocked candidates and warnings stay distinct', () => {
  const c = component('src/CandidateDrawer.tsx');
  const nodes = c.render({open: {h: 2, c: '1A', ids: [], sede: 'centrale'}, name: x => x, busy: false, onClose() {}, onAssign() {}, cands: [
    {id:'a', name:'A', ty:'PAID', why:'Assente', paidCount:0, total:5, today:1, displayKind:'A pagamento', warnings:['Occupato: POT/CSS']},
    {id:'b', name:'B', ty:'PAID', why:'', paidCount:2, total:5, today:1, exceptional:true, displayKind:'A pagamento', warnings:['Occupato: POT/CSS']},
    {id:'c', name:'C', ty:'PAID', why:'', paidCount:2, total:3, today:0},
    {id:'d', name:'D', ty:'TC', loc:'succursale', why:'', total:0, today:0, displayKind:'Compresenza ITP'},
  ]});
  assert.equal(nodes.filter(n => n.props['aria-label'] === 'Tra i meno utilizzati a pagamento').length, 2);
  assert.ok(nodes.some(n => n.props.className === 'candidate-reason' && n.props.children.includes('Assente')));
  assert.ok(nodes.some(n => n.props.className === 'type-chip candidate-warning' && n.props.children.includes('Altra sede')));
  const today = nodes.filter(n => n.props.className === 'type-chip candidate-warning today-warning');
  assert.equal(today.length, 2);
  assert.ok(today.every(n => n.props.children.join('').includes('1 h di supplenza oggi')));
  assert.ok(!nodes.some(n => n.props.className === 'exception-action'));
});

test('adjacent favourable and other RP entries get separate headings', () => {
  const c = component('src/CandidateDrawer.tsx');
  const nodes = c.render({ open: { h: 2, c: '1A', ids: [] }, name: x => x, busy: false, onClose() {}, onAssign() {}, cands: [
    { id: 'good', ty: 'RP', convenient: true, why: 'Assente' },
    { id: 'other', ty: 'RP', convenient: false, why: '' },
    { id: 'UNCOVERED', ty: 'UNCOVERED', why: '' },
  ] });
  assert.deepEqual(nodes.filter(n => n.type === 'h3').map(n => n.props.children), ['Recuperi permesso · ore favorevoli', 'Altri recuperi permesso']);
});
