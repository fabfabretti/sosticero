import { Loading } from './Loading';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { packRows, romeDay, rotatePages, startDisplay, updateAge, type DisplayState, type DisplayTeacher } from './display';
import { entryExitLabel } from './timetables';
import { QRCodeSVG } from 'qrcode.react';
import './display.css';

const publicUrl = 'https://sosticero-dalcero.pages.dev';
const hours = [1, 2, 3, 4, 5, 6, 7];
const noTeachers: DisplayTeacher[] = [];
const timeLabel = (value: string) => new Date(value).toLocaleTimeString('it-IT', {
  timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function TeacherTable({ teachers, indices }: { teachers: DisplayTeacher[]; indices: number[] }) {
  return <table className="display-table">
    <colgroup><col className="display-name-column" />{hours.map(h => <col key={h} />)}</colgroup>
    <thead><tr><th scope="col">Docente in sostituzione</th>{hours.map(h => <th scope="col" key={h}>{h}<span>ª ora</span></th>)}</tr></thead>
    <tbody>{indices.filter(index => index < teachers.length).map(index => {
      const teacher = teachers[index];
      return <tr key={index} className={teacher.slots.some(s => s.new) ? 'display-row-new' : undefined}><th scope="row">{teacher.name}{teacher.slots.some(s => s.new) && <span className="display-new">NUOVO</span>}</th>{hours.map(h => {
        const slots = teacher.slots.filter(s => s.period === h);
        return <td key={h} className={[slots.length && 'display-assigned', slots.some(s => s.new) && 'display-changed'].filter(Boolean).join(' ')}>{slots.map((slot, i) =>
          <div className="display-lesson" key={i}><div className="display-slot-heading"><strong>{slot.classe}</strong>{slot.new && <span className="display-new">NUOVO</span>}{slot.unconfirmed && <span className="display-unconfirmed">NON CONFERMATA</span>}{slot.kind && <span className="display-kind" aria-label={`Tipo di supplenza: ${slot.kind}`}>{slot.kind}</span>}</div><span>{slot.room}</span>{!!slot.replaced.length && <small className="display-replaced"><span className="display-replaced-label">Docente assente:</span><span className="display-replaced-names">{slot.replaced.join(' / ')}</span></small>}</div>)}</td>;
      })}</tr>;
    })}</tbody>
  </table>;
}

export function Display({ published = false }: { published?: boolean } = {}) {
  const params = new URLSearchParams(window.location.search);
  const campus = params.get('campus');
  const valid = campus === 'centrale' || campus === 'succursale';
  const [state, setState] = useState<DisplayState>({ day: romeDay(), error: false });
  const [page, setPage] = useState(0);
  const [layout, setLayout] = useState<{ columns: number; pages: number[][][]; fits: boolean; rowHeight?: number }>({ columns: 1, pages: [], fits: true });
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(params.get('mode'));
  const tableMode = (mode === 'tabella' || mode === 'righe' ? mode : state.data?.defaultMode || 'righe') === 'tabella';
  useEffect(() => { const changed = () => setMode(new URLSearchParams(window.location.search).get('mode')); window.addEventListener('popstate', changed); return () => window.removeEventListener('popstate', changed); }, []);
  const changeMode = (value: 'righe' | 'tabella') => { const url = new URL(window.location.href); url.searchParams.set('mode', value); window.history.pushState(null, '', url); setMode(value); };
  const [controls, setControls] = useState(false);
  const rotation = useRef({ remaining: 15000 });
  const [ring, setRing] = useState({ remaining: 15000, cycle: 0, started: Date.now() });
  const [paused, setPaused] = useState(false), [focused, setFocused] = useState(false);
  const [manualUntil, setManualUntil] = useState(0), [now, setNow] = useState(Date.now());
  const hideControls = useRef<ReturnType<typeof setTimeout>>(undefined);
  const area = useRef<HTMLDivElement>(null), single = useRef<HTMLDivElement>(null), double = useRef<HTMLDivElement>(null);
  const allTeachers = state.data?.teachers || noTeachers;
  const search = query.trim().toLocaleLowerCase('it-IT');
  const teachers = search ? allTeachers.filter(teacher => [teacher.name, ...teacher.slots.flatMap(slot => [slot.classe, ...slot.replaced])].some(value => value.toLocaleLowerCase('it-IT').includes(search))) : allTeachers;
  const content = JSON.stringify(teachers);

  useEffect(() => valid ? startDisplay(campus, setState, published) : undefined, [campus, valid, published]);
  useEffect(() => () => clearTimeout(hideControls.current), []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useLayoutEffect(() => {
    if (tableMode || !area.current || !single.current || !double.current) return;
    let alive = true;
    const measure = () => {
      if (!alive) return;
      const available = area.current!.clientHeight;
      const heights = (element: HTMLDivElement) => Array.from(element.querySelectorAll('tbody tr'), row => Math.ceil(row.getBoundingClientRect().height));
      const header = (element: HTMLDivElement) => Math.ceil(element.querySelector('thead')!.getBoundingClientRect().height) + 2;
      const full = heights(single.current!), half = heights(double.current!);
      const columns = area.current!.clientWidth < 900 || Math.max(0, ...full) * full.length <= available - header(single.current!) ||
        half.some(h => h > available - header(double.current!)) ? 1 : 2;
      const measured = columns === 1 ? full : half;
      const rowHeight = Math.max(0, ...measured);
      const pages = packRows(measured.map(() => rowHeight), available - header(columns === 1 ? single.current! : double.current!), columns);
      const next = { columns, pages: pages || [], fits: !!pages, rowHeight };
      setLayout(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area.current);
    void document.fonts.ready.then(measure);
    return () => { alive = false; observer.disconnect(); };
  }, [content, valid, state.error, state.data?.incomplete, tableMode]);

  const pageCount = layout.pages.length;
  const manual = manualUntil > now;
  const rotationPaused = paused || focused || manual;
  const seconds = Math.max(0, Math.ceil((ring.remaining - (rotationPaused ? 0 : Math.max(0, now - ring.started))) / 1000));
  useEffect(() => { setPage(old => Math.min(old, Math.max(0, pageCount - 1))); }, [pageCount]);
  useEffect(() => {
    if (tableMode) return;
    if (paused || focused || manual) {
      if (manual) rotation.current.remaining = 15000;
      setRing(old => ({ remaining: rotation.current.remaining, cycle: old.cycle + 1, started: Date.now() }));
      return;
    }
    return rotatePages(pageCount, setPage, rotation.current,
      remaining => setRing(old => ({ remaining, cycle: old.cycle + 1, started: Date.now() })));
  }, [pageCount, paused, focused, manual, tableMode]);

  const move = (direction: number) => {
    if (pageCount <= 1) return;
    setPage(old => (old + direction + pageCount) % pageCount);
    rotation.current.remaining = 15000;
    const time = Date.now(); setNow(time); setManualUntil(time + 15000);
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
      if (!tableMode && pageCount > 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [pageCount, tableMode]);

  const showControls = () => {
    setControls(true);
    clearTimeout(hideControls.current);
    hideControls.current = setTimeout(() => setControls(false), 4000);
  };
  const date = new Date(state.day + 'T12:00:00Z').toLocaleDateString('it-IT', {
    timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  const updated = state.data && Date.parse(state.data.updated);
  const minutes = updated && Number.isFinite(updated) ? Math.max(0, Math.floor((now - updated) / 60000)) : undefined;
  return <main className={'display-board' + (tableMode ? ' display-board-table' : '')} onPointerMove={showControls} onPointerDown={showControls} onKeyDown={showControls}
    onFocus={() => setFocused(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
    <div className="display-mobile-sticky"><strong>SISTEMA IN TEST</strong>
      {minutes !== undefined && state.data && <p title={`Aggiornato alle ${timeLabel(state.data.updated)}`}>Ultimo aggiornamento: {updateAge(minutes)}</p>}
    </div>
    <div className="display-mobile-note"><p>Stiamo sperimentando un nuovo sistema digitalizzato per la gestione delle supplenze.</p><p>Questo schermo si aggiorna <b>automaticamente dopo la pubblicazione</b> delle nuove sostituzioni.</p><p>Si ricorda di <b>firmare le supplenze svolte</b> sul tabellone cartaceo.</p></div>
    <header className="display-header"><div><p className="display-eyebrow">Sosticero · Supplenze</p>
      <h1>{valid ? campus === 'centrale' ? 'Centrale' : 'Succursale' : 'Display supplenze'}</h1></div>
      <div className="display-header-status">{minutes !== undefined && state.data && <p className="display-updated" title={`Aggiornato alle ${timeLabel(state.data.updated)}`}>Ultimo aggiornamento: {updateAge(minutes)}</p>}
      {!tableMode && pageCount > 1 && <div className="display-footer" aria-label={`Pagina ${Math.min(page + 1, pageCount)} di ${pageCount} · ${rotationPaused ? 'Rotazione in pausa' : `prossima tra ${seconds} secondi`}`}>
        <span className="display-countdown-wrap"><svg className="display-countdown" viewBox="0 0 40 40" aria-hidden="true">
          <circle className="display-countdown-track" cx="20" cy="20" r="16" />
          <circle key={ring.cycle} className="display-countdown-fill" cx="20" cy="20" r="16" pathLength="100"
            style={{ strokeDashoffset: ring.remaining / 150, animationDuration: `${ring.remaining}ms`, animationPlayState: rotationPaused ? 'paused' : 'running' }} />
        </svg><b aria-hidden="true">{rotationPaused ? 'Ⅱ' : seconds}</b></span>
        <span>Pagina <strong>{Math.min(page + 1, pageCount)}</strong> di <strong>{pageCount}</strong>{rotationPaused && ' · Rotazione in pausa'}</span>
      </div>}</div>
      <div className="display-context"><p>{date}</p></div>
    </header>
    {!valid ? <div className="display-message"><h2>Scegli la sede del monitor</h2><p>Apri uno di questi collegamenti:</p>
      <a href={'/display?campus=centrale' + (mode === 'tabella' || mode === 'righe' ? '&mode=' + mode : '')}>Centrale</a><a href={'/display?campus=succursale' + (mode === 'tabella' || mode === 'righe' ? '&mode=' + mode : '')}>Succursale</a></div> : <>
      {(state.error || state.data?.incomplete) && <div className="display-warning" role="status">
        {state.error ? state.data ? 'Aggiornamento non riuscito · dati non aggiornati. Nuovo tentativo automatico.' : 'Display non disponibile. Nuovo tentativo automatico.' : 'Alcune assegnazioni sono da verificare in segreteria.'}
      </div>}
      <div className="display-toolbar"><div className="display-view-switch" role="group" aria-label="Vista delle supplenze"><button type="button" aria-pressed={!tableMode} onClick={() => changeMode('righe')}>Righe</button><button type="button" aria-pressed={tableMode} onClick={() => changeMode('tabella')}>Tabella</button></div><label className="display-search"><span>Cerca nelle supplenze</span><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Docente o classe" /></label></div>
      <div className="display-area" ref={area}>
        {tableMode && (!state.data ? <p className="display-message" role="status">{state.error ? 'Impossibile caricare le supplenze.' : <Loading label="Caricamento supplenze…" />}</p> :
          !teachers.length ? <p className="display-message">{search && allTeachers.length ? 'Nessun risultato per la ricerca.' : 'Nessuna supplenza assegnata oggi per questa sede.'}</p> :
          <div className="display-table-scroll"><table className="display-table display-daily-table"><thead><tr><th scope="col">Ora</th><th scope="col">Docente assente</th><th scope="col">Classe</th><th scope="col">Aula</th><th scope="col">Docente supplente</th><th scope="col">Tipo</th></tr></thead><tbody>
            {hours.flatMap(hour => {
              const rows = teachers.flatMap(teacher => teacher.slots.filter(slot => slot.period === hour).map(slot => ({ teacher, slot })));
              return rows.map(({ teacher, slot }, index) => <tr key={`${hour}-${teacher.name}-${index}`} className={slot.new ? 'display-row-new' : undefined}>{index === 0 && <th scope="rowgroup" rowSpan={rows.length}>{hour}ª</th>}<td>{slot.replaced.join(' / ')}</td><td><strong>{slot.classe}</strong></td><td>{slot.room}</td><td>{teacher.name} {slot.new && <span className="display-new">NUOVO</span>}{slot.unconfirmed && <span className="display-unconfirmed">NON CONFERMATA</span>}</td><td>{slot.kind}</td></tr>);
            })}</tbody></table></div>)}
        {tableMode && state.data && <section className="display-availability"><h2>Docenti a disposizione</h2>{!state.data.available ? <p>Disponibilità non ancora pubblicate.</p> : <table className="display-table"><tbody>{hours.map(hour => <tr key={hour}><th scope="row">{hour}ª ora</th><td>{(state.data?.available?.[hour] || []).filter(person => !search || person.name.toLocaleLowerCase('it-IT').includes(search)).map((person, index) => <span key={index}>{index > 0 && ', '}<span className={person.used ? 'display-availability-used' : undefined}>{person.name}</span></span>)}</td></tr>)}</tbody></table>}</section>}
        {!tableMode && <>

        <div className="display-measure" ref={single} aria-hidden="true"><TeacherTable teachers={teachers} indices={teachers.map((_, i) => i)} /></div>
        <div className="display-measure display-measure-double" ref={double} aria-hidden="true"><TeacherTable teachers={teachers} indices={teachers.map((_, i) => i)} /></div>
        {!!teachers.length && <div className="display-mobile-list">{teachers.map((teacher, index) => <section className="display-mobile-teacher" key={index}>
          <h2>{teacher.name}{teacher.slots.some(slot => slot.new) && <span className="display-new">NUOVO</span>}</h2>
          <ul>{[...teacher.slots].sort((a, b) => a.period - b.period).map((slot, i) => <li key={i}>
            <span className="display-mobile-period">{slot.period}ª ora</span><div><strong>{slot.classe}</strong>{slot.new && <span className="display-new">NUOVO</span>}{slot.kind && <span className="display-mobile-kind"> · {slot.kind}</span>}{slot.unconfirmed && <span className="display-unconfirmed">NON CONFERMATA</span>}
            {slot.room && <div>{slot.room}</div>}{!!slot.replaced.length && <div className="display-mobile-replaced">Docente assente: {slot.replaced.join(' / ')}</div>}</div>
          </li>)}</ul>
        </section>)}</div>}
        <div className="display-desktop-content">{!state.data ? <p className="display-message" role="status">{state.error ? 'Impossibile caricare le supplenze.' : <Loading label="Caricamento supplenze…" />}</p> :
          !teachers.length ? <p className="display-message">{search && allTeachers.length ? 'Nessun risultato per la ricerca.' : 'Nessuna supplenza assegnata oggi per questa sede.'}</p> :
          !layout.fits ? <p className="display-message" role="alert">Il contenuto non entra nello schermo. Aumenta la risoluzione o riduci lo zoom del browser.</p> :
          <div key={page} className="display-tables display-page-enter" style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`, '--display-row-height': `${layout.rowHeight || 0}px` } as CSSProperties}>
            {layout.pages[Math.min(page, pageCount - 1)]?.map((indices, i) => <TeacherTable key={i} teachers={teachers} indices={indices} />)}
          </div>}</div>
        {!state.data && <p className="display-mobile-message" role="status">{state.error ? 'Impossibile caricare le supplenze.' : <Loading label="Caricamento supplenze…" />}</p>}
        {state.data && !teachers.length && <p className="display-mobile-message">{search && allTeachers.length ? 'Nessun risultato per la ricerca.' : 'Nessuna supplenza assegnata oggi per questa sede.'}</p>}
        </>}
      </div>
      <div className="display-bottom">
      {!!state.data?.changes.length && <section className="display-changes" aria-label="Variazioni di orario delle classi">
        <strong>Variazioni di orario</strong>{state.data.changes.map(change =>
          <span key={change.classe + change.action}><b>{change.classe}</b> {(entryExitLabel(change.action, change.period) ||
            `${change.action === 'ENTRA' ? 'Entra dopo' : 'Esce prima'} (${change.period}ª ora)`).toLowerCase()}</span>)}
      </section>}
      </div>
      <div className="display-lower">
      <section className="display-signature-reminder" role="note">
        <strong>SISTEMA IN TEST</strong>
        <div className="display-note-body"><div className="display-note-about">
        <p>Stiamo sperimentando un nuovo sistema digitalizzato per la gestione delle supplenze.</p>
        <p>Questo schermo si aggiorna <b>automaticamente dopo la pubblicazione</b> delle nuove sostituzioni.</p>
        </div><div className="display-note-actions">
        <p>Si ricorda di <b>firmare le supplenze svolte</b> sul tabellone cartaceo.</p>
        {!tableMode && <p className="display-navigation">USA <span className="display-arrow-keys"><kbd>←</kbd><kbd>→</kbd></span> SULLA TASTIERA PER SFOGLIARE LE PAGINE</p>}
        </div></div>
      </section>
      <section className="display-phone" aria-label="Visualizza il tabellone sul cellulare">
        <strong>Visualizza il tabellone sul cellulare</strong>
        <QRCodeSVG value={publicUrl} size={120} marginSize={4} title="Codice QR per il tabellone" />
        <a href={publicUrl}>sosticero-dalcero.pages.dev</a>
      </section>
      </div>
    </>}
    {!tableMode && pageCount > 1 && <div className={'display-controls' + (controls ? ' is-visible' : '')}>
      <button onFocus={showControls} aria-pressed={paused} onClick={() => setPaused(old => !old)}>{paused ? 'Riprendi pagine' : 'Pausa pagine'}</button>
    </div>}
  </main>;
}
