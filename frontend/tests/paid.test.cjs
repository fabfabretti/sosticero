const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const jsx = (type, props) => typeof type === 'function' ? type(props) : ({ type, props });
function flatten(tree) {
  const result = [];
  function walk(n) { if (Array.isArray(n)) return n.forEach(walk); if (!n || typeof n !== 'object') return; result.push(n); walk(n.props?.children); }
  walk(tree); return result;
}
function load(file, imports, globals = {}) {
  const exports = {};
  runInNewContext(ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, require: id => id === './ConfirmationActions' ? load('src/ConfirmationActions.tsx', imports, globals) : imports[id] || {}, URLSearchParams, ...globals });
  return exports;
}
const row = { h: 3, c: '1A', aula: '12', sede: 'centrale' };

test('occupied request mentions a known activity and copying leaves statuses alone', async () => {
  let feedback = '', changes = 0; const copied = [];
  const mod = load('src/PaidActions.tsx', { react: { useState: () => [feedback, value => { feedback = value; }] }, 'react/jsx-runtime': { jsx, jsxs: jsx } }, { navigator: { clipboard: { writeText: async value => copied.push(value) } } });
  const props = { day: '2026-12-23', row, recipientName: 'Luca Bianchi', signature: 'Maria Rossi', assignment: { v: 't', t: 'POT', exceptional: true }, occupied: true, activity: 'POT', busy: false, canAssign: true, onNotify: () => changes++, onAccept: () => changes++, onRefuse: () => changes++ };
  const buttons = flatten(mod.PaidActions(props)).filter(n => n.type === 'button');
  assert.equal(buttons.length, 4);
  buttons[2].props.onClick(); await new Promise(resolve => setImmediate(resolve));
  assert.match(copied[0], /impegnato\/a in POT/); assert.equal(changes, 0); assert.equal(feedback, 'Copiato');
  buttons[3].props.onClick(); assert.equal(changes, 1);
  assert.doesNotMatch(mod.paidMessage(props.day, { ...row, aula: null, sede: null }, props.recipientName, props.signature, true), /impegnato/);
  assert.match(mod.paidMessage(props.day, { ...row, aula: null, sede: null }, props.recipientName, props.signature, true), /aula da verificare, sede da verificare/);
});

test('paid request and Comunicato are independent, permission guarded and give clipboard feedback', async () => {
  let feedback = '', notified = 0; const copied = [];
  const mod = load('src/PaidActions.tsx', { react: { useState: () => [feedback, value => { feedback = value; }] }, 'react/jsx-runtime': { jsx, jsxs: jsx } }, { navigator: { clipboard: { writeText: async value => copied.push(value) } } });
  const props = { day: '2026-10-28', row, recipientName: 'Luca Bianchi', signature: 'Maria Rossi', assignment: { v: 'rp', t: 'PAID' }, busy: false, canAssign: false, onNotify: () => notified++ };
  const nodes = () => flatten(mod.PaidActions(props));
  let buttons = nodes().filter(n => n.type === 'button');
  assert.equal(buttons[0].props.disabled, true); buttons[0].props.onClick(); assert.equal(notified, 0);
  buttons[2].props.onClick(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(notified, 0); assert.equal(feedback, 'Copiato');
  assert.match(copied[0], /28\/10\/2026, 3ª ora, classe 1A, aula 12, sede centrale/);
  assert.match(copied[0], /Gentile Professore\/Professoressa Luca Bianchi,/);
  assert.ok(copied[0].endsWith('cordiali saluti,\nMaria Rossi'));
  assert.match(copied[0], /supplenza a pagamento/); assert.match(copied[0], /Le è possibile/);
  props.canAssign = true; buttons = nodes().filter(n => n.type === 'button'); buttons[0].props.onClick(); assert.equal(notified, 1);
  assert.match(mod.paidMessage(props.day, { ...row, aula: null }), /aula da verificare/);
  const fail = load('src/PaidActions.tsx', { react: { useState: () => [feedback, value => { feedback = value; }] }, 'react/jsx-runtime': { jsx, jsxs: jsx } }, { navigator: {} });
  flatten(fail.PaidActions(props)).filter(n => n.type === 'button')[2].props.onClick();
  await new Promise(resolve => setImmediate(resolve)); assert.match(feedback, /Copia non riuscita/);
});

test('Banca ore edits recurring slots and keeps notification controls out of its register', async () => {
  let cursor = 0; const slots = [], calls = [];
  const report = { dates: ['2026-10-26','2026-10-27','2026-10-28','2026-10-29','2026-10-30'], teachers: { rp: { id:'rp', name:'Rossi', code:'DOC01', importedName:'Ròssi Mario' }, retired: {id:'retired',name:'Rossi retired',retired:true}, ...Object.fromEntries(Array.from({length:8},(_,i)=>['t'+i,{id:'t'+i,name:'Rossi '+i}])) }, declarations: {0:{rp:[1]}}, cells: [{ weekday:0,hour:1,teachers:[{id:'rp',name:'Rossi',sites:['centrale'],uncertain:false,why:'',addedBy:'centrale'}]}], totals:{rp:1}, records:[{date:'2026-10-28',key:'a|1|1A',teacher:'rp',name:'Rossi',hour:1,c:'1A',assignedBy:'centrale',notified:true,paidContext:{site:'centrale',room:'12'}}], concurrency:{records:{'paidAvailability|0|rp':'token'},dates:{}} };
  report.records.push({ ...report.records[0], date:'2026-10-27', key:'b|2|2A', hour:2 });
  report.records.splice(1, 0, { ...report.records[0], teacher:'other', name:'Bianchi', key:'c|1|1A' });
  const mod = load('src/PaidHours.tsx', {
    react: { useState(initial) { const i=cursor++; if (!(i in slots)) slots[i]=initial; return [slots[i],value=>{ slots[i]=value; }]; }, useEffect() {}, useRef() { return {current:null}; } },
    'react/jsx-runtime':{jsx,jsxs:jsx}, './StatsCalendar':{todayInRome:()=> '2026-10-28'},
    './attribution':load('src/attribution.ts', {}),
    './timetables':load('src/timetables.ts', {}),
    './useQuietRefresh':{useQuietRefresh(load,apply) { if (!slots[1]) slots[1]=report; return {ready:true, loading:false, loadError:"", refresh:async()=>{apply(report); return report;}}; }},
  });
  function render(){cursor=0; return flatten(mod.PaidHours({api:async(...args)=>{calls.push(args); if(args[1]) report.declarations[args[1].weekday][args[1].id]=Array.from(args[1].hours); return report;}}));}
  let nodes=render(); nodes=render();
  assert.ok(nodes.some(n=>n.type==='strong' && n.props.children==='Rossi'));
  assert.ok(!nodes.some(n=>n.type==='th' && n.props.children==='Avvisato'));
  assert.ok(!flatten(nodes.find(n=>n.props.className==='paid-grid')).some(n=>n.props.className==='author-name'));
  const groups = flatten(nodes.find(n=>n.props.className==='paid-register')).filter(n=>n.type==='tbody');
  assert.equal(groups.length,2);
  assert.equal(flatten(groups[0]).find(n=>n.props.scope==='rowgroup').props.children[0],'Bianchi');
  const rossi = flatten(groups[1]);
  assert.equal(rossi.find(n=>n.props.scope==='rowgroup').props.rowSpan,2);
  assert.equal(rossi.filter(n=>n.type==='tr').length,2);
  assert.equal(rossi.find(n=>n.type==='td').props.children,'27/10/2026');
  assert.ok(!nodes.some(n=>n.type==='button' && /Avvisato|Copia/.test(String(n.props.children))));
  nodes.find(n=>n.type==='button' && n.props.children==='Modifica disponibilità').props.onClick(); nodes=render();
  assert.equal(nodes.filter(n=>n.props.className==='paid-edit').length,35);
  nodes.find(n=>n.props['aria-label']==='Modifica docenti · Lunedì, 2ª ora').props.onClick(); nodes=render();
  assert.ok(nodes.some(n=>n.type==='dialog'));
  assert.ok(nodes.some(n=>n.props.children==='Fatto'));
  assert.ok(!nodes.some(n=>n.props.children==='Ricarica valori salvati'));
  const search = () => nodes.find(n=>n.type==='input' && n.props['aria-label']==='Cerca docente');
  assert.equal(nodes.filter(n=>n.type==='select' || n.type==='fieldset').length,0,'slot editor has no day or hour selectors');
  search().props.onChange({target:{value:'ross'}}); nodes=render();
  assert.equal(nodes.find(n=>n.props.className==='sug').props.children.length,6);
  assert.ok(!JSON.stringify(nodes.find(n=>n.props.className==='sug')).includes('Rossi retired'));
  search().props.onChange({target:{value:'DOC01'}}); nodes=render();
  search().props.onKeyDown({key:'Enter',preventDefault(){}}); await new Promise(resolve=>setImmediate(resolve)); nodes=render();
  assert.equal(calls[0][0],'paid-availability'); assert.deepEqual(Array.from(calls[0][1].hours),[1,2]);
  assert.equal(calls[0][1].weekday,0);
  assert.equal(calls[0][1].expected['paidAvailability|0|rp'],'token');
  assert.ok(nodes.some(n=>n.type==='dialog'),'keep the slot open for more edits');
  assert.equal(search().props.value,'');
  search().props.onChange({target:{value:'DOC01'}}); nodes=render();
  assert.ok(!nodes.some(n=>n.props.className==='sug'),'already present teachers cannot be added twice');
  nodes.find(n=>n.props['aria-label']==='Rimuovi Rossi da questa ora').props.onClick(); await new Promise(resolve=>setImmediate(resolve)); nodes=render();
  assert.deepEqual(Array.from(calls[1][1].hours),[1],'removing changes only the clicked hour');
  assert.ok(!nodes.some(n=>n.props['aria-label']==='Rimuovi Rossi da questa ora'));
  search().props.onChange({target:{value:'DOC01'}}); nodes=render();
  nodes.find(n=>n.props.className==='sug').props.children[0].props.onClick(); await new Promise(resolve=>setImmediate(resolve)); nodes=render();
  assert.deepEqual(Array.from(calls[2][1].hours),[1,2]);
  nodes.find(n=>n.props.children==='Fatto').props.onClick(); nodes=render();
  assert.ok(!nodes.some(n=>n.type==='dialog'));
  nodes.find(n=>n.props.className==='paid-name').props.onClick(); nodes=render();
  assert.ok(flatten(nodes.find(n=>n.type==='dialog')).some(n=>n.props.className==='author-name'),'attribution remains in the cell editor');
  assert.ok(nodes.some(n=>n.props['aria-label']==='Rimuovi Rossi da questa ora'),'existing names open management of their own slot');
  nodes.find(n=>n.props['aria-label']==='Rimuovi Rossi da questa ora').props.onClick(); await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(Array.from(calls[3][1].hours),[2],'editing an existing name affects only its cell');

});

test('paid grid preserves the last weekday header and scopes overflow to the table', () => {
  const css=readFileSync('src/paid.css','utf8');
  assert.match(css,/\.paid-page thead th:last-child\s*\{\s*display: table-cell/);
  assert.match(readFileSync('src/ui.css','utf8'),/\.ui-content-page\s*\{[^}]*width: 100%;[^}]*min-width: 0/);
  assert.ok(!css.includes('min-width: 650px'));
});


test('paid communication is one status and acceptance is a separate toggle', () => {
  const mod = load('src/PaidActions.tsx', { react: { useState: () => ['', () => {}] }, 'react/jsx-runtime': { jsx, jsxs: jsx } });
  let notified = 0, accepted = 0;
  const props = { day: '2026-11-06', row, assignment: { v: 'rp', t: 'PAID', notified: true, accepted: true }, busy: false, canAssign: true, onNotify: () => notified++, onAccept: () => accepted++ };
  const buttons = () => flatten(mod.PaidActions(props)).filter(n => n.type === 'button');
  assert.equal(buttons().length, 4);
  assert.match(buttons()[0].props['aria-label'], /^Comunicato /);
  assert.match(buttons()[1].props['aria-label'], /^Accettata /);
  assert.equal(buttons()[0].props['aria-pressed'], true);
  assert.equal(buttons()[1].props['aria-pressed'], true);
  buttons()[0].props.onClick(); buttons()[1].props.onClick();
  assert.equal(notified, 1); assert.equal(accepted, 1);
  props.assignment = { v: 'rp', t: 'PAID', communicated: true };
  assert.equal(buttons()[0].props['aria-pressed'], true);
  props.canAssign = false;
  for (const b of buttons().slice(0, 2)) { assert.equal(b.props.disabled, true); b.props.onClick(); }
  assert.equal(notified, 1); assert.equal(accepted, 1);
});

test('paid refusal releases through its own guarded callback', () => {
  const mod = load('src/PaidActions.tsx', { react: { useState: () => ['', () => {}] }, 'react/jsx-runtime': { jsx, jsxs: jsx } });
  let refused = 0;
  const props = { day: '2026-11-06', row, assignment: { v: 'rp', t: 'PAID' }, busy: false, canAssign: true, onRefuse: () => refused++ };
  const button = () => flatten(mod.PaidActions(props)).find(n => n.props.className === 'refuse');
  button().props.onClick(); assert.equal(refused, 1);
  props.canAssign = false; assert.equal(button().props.disabled, true); button().props.onClick(); assert.equal(refused, 1);
});

test('financial report filters assignments by sede and offers print and return', () => {
  let cursor=0, printed=0; const slots=[];
  const total={cost:1000,unpriced:0,budget:2000,remaining:1000,percent:50};
  const report={dates:['2026-10-26','2026-10-27','2026-10-28','2026-10-29','2026-10-30'],teachers:{},declarations:{},cells:[],totals:{},concurrency:{records:{}},finance:{sites:{centrale:total,succursale:total},configured:['centrale','succursale'],overall:total,all:total},records:['centrale','succursale'].map((site,i)=>({date:'2026-10-28',key:String(i),teacher:String(i),name:`Docente-${site}`,hour:1,c:'1A',assignedBy:'centrale',paidContext:{site}}))};
  const mod=load('src/PaidHours.tsx', {react:{useState(initial){const i=cursor++; if(!(i in slots)) slots[i]=initial; return [slots[i],v=>slots[i]=v];},useEffect(){},useRef(){return {current:null};}},'react/jsx-runtime':{jsx,jsxs:jsx},'./StatsCalendar':{todayInRome:()=> '2026-10-28'},'./attribution':{authorLabel:x=>x},'./useQuietRefresh':{useQuietRefresh(){if(!slots[1]) slots[1]=report;return {ready:true,loading:false,enter:async()=>{},refresh:async()=>{}};}}},{window:{print:()=>printed++}});
  const render=()=>{cursor=0;return flatten(mod.PaidHours({api:async()=>report}));};
  const rows=render().find(n=>n.props.className==='paid-print-actions').props.children;
  assert.equal(rows.length,2); assert.equal(rows[0].props.children.props.children,'Genera PDF disponibilità');
  assert.equal(rows[1].props.children.length,3);
  for (const [label, expected, absent] of [['Stampa report Centrale','Docente-centrale','Docente-succursale'], ['Stampa report Succursale','Docente-succursale','Docente-centrale'], ['Stampa report Tutte le sedi','Docente-centrale',null]]) {
    let nodes=render(); nodes.find(n=>n.type==='button' && n.props.children===label).props.onClick(); nodes=render();
    const table=JSON.stringify(nodes.find(n=>n.props.className==='paid-report-table')); assert.ok(table.includes(expected));
    if (absent) assert.ok(!table.includes(absent)); else assert.ok(table.includes('Docente-succursale'));
    nodes.find(n=>n.type==='button' && n.props.children==='Torna a Banca ore').props.onClick();
  }
  let nodes=render(); nodes.find(n=>n.type==='button' && n.props.children==='Stampa report Centrale').props.onClick(); nodes=render();
  nodes.find(n=>n.type==='button' && n.props.children==='Stampa / PDF').props.onClick(); assert.equal(printed,1);
});

test('budget summary preserves missing, zero, partial and combined qualifications', () => {
  const finance=load('src/paid-finance.ts', {});
  const summary=load('src/PaidBudgetSummary.tsx', {'./paid-finance':finance,'react/jsx-runtime':{jsx,jsxs:jsx}});
  const expand=node=>{ if(Array.isArray(node)) return node.map(expand); if(!node || typeof node!=='object') return node; if(typeof node.type==='function') return expand(node.type(node.props)); return {...node,props:{...node.props,children:expand(node.props?.children)}}; };
  const zero={cost:100,unpriced:1,budget:0,remaining:-100,percent:null}, missing={cost:200,unpriced:0,budget:null,remaining:null,percent:null};
  const data={sites:{centrale:zero,succursale:missing},configured:['centrale'],overall:zero,all:{...zero,cost:300}};
  const both=JSON.stringify(expand(summary.PaidBudgetSummary({finance:data}))); assert.match(both,/budget zero/); assert.match(both,/Budget non configurato/); assert.match(both,/totale parziale/); assert.match(both,/esclude la sede senza budget/);
  const single=JSON.stringify(expand(summary.PaidBudgetSummary({finance:data,site:'centrale'}))); assert.doesNotMatch(single,/Budget non configurato|Totale tutte le sedi/);
  const exceeded={...zero,budget:100,remaining:-100,percent:200}; const over=JSON.stringify(expand(summary.PaidBudgetSummary({finance:{...data,sites:{...data.sites,centrale:exceeded}},site:'centrale'}))); assert.match(over,/200% utilizzato/); assert.match(over,/Superato di/);
});
