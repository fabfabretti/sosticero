const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const pdf = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/permessiPdf.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: pdf, require });
test('complete register renders both sections and long recovery history across pages', () => {
  const permits = Array.from({length: 35}, (_, i) => ({name: `Docente ${i}`, cells: ['Centrale', 'Autore', '01/10/2026', '-', '1ª', '01/12/2026', i === 0 ? Array.from({length: 150}, (_, n) => `Recupero ${n}`).join('\n') : '-', '1 Scadute']}));
  const doc = pdf.generatePermessiPdf({date: '02/12/2026', permits, balances: [{name:'Saldo storico', cells:['4','1','02/11/2026 2ª ora','3']}]});
  const text = doc.internal.pages.slice(1).flat().join('\n');
  assert.ok(doc.getNumberOfPages() > 2);
  for (const value of ['Docente 0','Docente 34','Recupero 149','Saldo storico','Saldi manuali','Scadute']) assert.ok(text.includes(value), value);
  if (process.env.PERMIT_SAMPLE) fs.writeFileSync(process.env.PERMIT_SAMPLE, Buffer.from(doc.output('arraybuffer')));
});

test('empty sections and independent filter descriptions appear in the PDF', () => {
  const doc = pdf.generatePermessiPdf({date:'02/12/2026', permits:[], balances:[], permitFilters:'Docente: Rossi', balanceFilters:'Stato: Recuperati'});
  const text = doc.internal.pages.slice(1).flat().join('\n');
  for (const value of ['Docente: Rossi', 'Stato: Recuperati', 'Nessun risultato.', 'Saldi manuali']) assert.ok(text.includes(value), value);
});

test('export uses filtered permits and balances independently of the visible page', () => {
  const source = fs.readFileSync('src/main.tsx', 'utf8');
  const begin = source.indexOf('        const permits = [...records]');
  const end = source.indexOf('\n      } catch (e)', begin);
  assert.ok(begin > 0 && end > begin);
  const code = ts.transpileModule(source.slice(begin, end), {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText;
  let report;
  const allRecords = Array.from({length: 30}, (_, i) => ({id:`t${i}`, date:'2026-10-01', periods:[1], requested:'', author:i % 2 ? 'centrale' : undefined, recovery: i === 0 ? {deadline:'2026-12-01', remaining:0, recoveries:[{date:'2026-10-02',h:2}],manualRecoveries:['Nota manuale']} : undefined}));
  const data = {dataset:{teachers:{t0:{name:'Docente storico'}}}, manualPermits:{old:{hours:3,recovered:1,remaining:2,recoveries:[{date:'2026-10-03',h:3}]}}};
  vm.runInNewContext(code, {records:allRecords, manualRecords:[{id:'old', p:data.manualPermits.old}], permitFilters:{teacher:'',creator:'',status:''}, manualFilters:{teacher:'',creator:'',status:''}, creators:[], manualCreators:[], data, today:'2026-12-02', teachingSites:()=>['centrale'], authorLabel:()=> 'Centrale', italianDate:s=>s.split('-').reverse().join('/'), setReport:r=>{report=r}});
  assert.equal(report.permits.length,30);
  assert.equal(report.balances.length,1);
  assert.equal(report.permits.find(r=>r.name === 'Docente storico').cells[6], '02/10/2026 · 2ª ora\nRecuperata manualmente · Nota manuale');
  assert.match(report.balances[0].cells[3], /03\/10\/2026/);
});
