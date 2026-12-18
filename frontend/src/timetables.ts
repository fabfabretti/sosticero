export const teacherSearchText = (t: { name: string; code?: string }) =>
  [t.name, t.code || ''].join(' ');

export const DAYS = ["lun", "mar", "mer", "gio", "ven"];
export const HOURS = [1, 2, 3, 4, 5, 6, 7];
export type HourFamilyPolicies = Record<string, { potFamily?: boolean }>;
export const inPotFamily = (code: string, rules?: HourFamilyPolicies) => code === 'POT' || rules?.[`code:${code}`]?.potFamily === true;
export const activityName = (code: string, rules?: HourFamilyPolicies) => code !== 'POT' && inPotFamily(code, rules) ? `POT/${code}` : code;

export const entryExitLabel = (id: string, hour: number) => {
  const time = (id === 'ENTRA'
    ? ['', '08:35', '09:40', '10:35', '11:40', '12:35', '12:35', '13:25']
    : id === 'ESCE'
      ? ['', '', '08:35', '09:30', '10:35', '11:30', '12:35', '13:25']
      : [])[hour];
  return time ? `${id === 'ENTRA' ? 'Entra dopo' : 'Esce prima'} alle ${time}` : undefined;
};

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f.\s]/g, "");

export type Lesson = { room?: string | null; disabled?: boolean; classes?: string[]; activities?: string[]; special?: string; site?: string | null };
export type Dataset = {
  teachers: Record<string, { name: string; code?: string; classe_concorso?: string; cdcName?: string; retired?: boolean; coveredBy?: string; replaces?: string; continuousAbsence?: boolean }>;
  lessons: Record<string, Lesson>;
  articulations?: { groups: { id: string; class: string; name: string }[]; scopes: { class: string; slot: string; groups: string[] | null }[]; conflicts: { class: string; slot: string }[] };
  receptions?: { teacher: string }[];
  studentGroups?: { teacher: string; day: string; hour: number; site: string; room: string; sources: { class: string; count: number | null }[] }[];
};

export type TimetableCell = { classes: string[]; codes: string[]; partners: string[]; site: string | null; room: string | null; disabled: boolean };
export type TeacherTimetable = {
  id: string;
  name: string;
  code: string;
  cdc: string;
  cdcName: string;
  cells: (TimetableCell | null)[][];
};

// One teacher's week, with compresenza taken from the other teachers who share a class and hour.
export function buildTeacherTimetables(dataset: Dataset): TeacherTimetable[] {
  const byClass: Record<string, string[]> = {};
  for (const [key, l] of Object.entries(dataset.lessons || {})) {
    const [id, day, hour] = key.split("|");
    for (const c of l.classes || []) (byClass[`${day}|${hour}|${c}`] ||= []).push(id);
  }
  const scopeFor = (slot: string, parent: string): Set<string> | null => {
    const data = dataset.articulations;
    if (data?.conflicts.some(s => s.class === parent && s.slot === slot)) return null;
    const explicit = data?.scopes.find(s => s.class === parent && s.slot === slot);
    if (explicit?.groups === null) return null;
    if (explicit?.groups.length) return new Set(explicit.groups);
    const ids = data?.groups.filter(g => g.class === parent).map(g => g.id) || [];
    return new Set(ids.length ? ids : [parent]);
  };
  return Object.entries(dataset.teachers || {})
    .filter(([, t]) => !t.retired)
    .map(([id, t]) => ({
      id,
      name: t.name,
      code: t.code || "",
      cdc: t.classe_concorso || "",
      cdcName: t.cdcName || t.classe_concorso || "",
      cells: DAYS.map(day =>
        HOURS.map(h => {
          const l = dataset.lessons[`${id}|${day}|${h}`];
          if (!l) return null;
          const rawClasses = l.classes || [];
          const partners = new Set<string>();
          const slot = `${id}|${day}|${h}`;
          for (const c of rawClasses) {
            const scope = scopeFor(slot, c);
            for (const other of byClass[`${day}|${h}|${c}`] || []) {
              const otherScope = scopeFor(`${other}|${day}|${h}`, c);
              if (other !== id && scope && otherScope && [...scope].some(g => otherScope.has(g))) partners.add(other);
            }
          }
          const classes = rawClasses.map(c => {
            const explicit = dataset.articulations?.scopes.find(s => s.class === c && s.slot === slot);
            const conflict = dataset.articulations?.conflicts.some(s => s.class === c && s.slot === slot);
            if (conflict || (explicit && explicit.groups === null)) return `${c} [articolazione da verificare]`;
            if (!explicit?.groups?.length) return c;
            const names = explicit.groups.map(g => dataset.articulations?.groups.find(x => x.id === g)?.name || g);
            return `${c} [${names.join(', ')}]`;
          });
          return {
            classes,
            site: l.site || null,
            room: l.room || null,
            disabled: !!l.disabled,
            codes: l.activities?.length ? l.activities : l.special ? [l.special] : [],
            partners: [...partners],
          };
        }),
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
