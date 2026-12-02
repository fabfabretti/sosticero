import { jsPDF } from 'jspdf';

export type PermitPdfRow = { name: string; cells: string[] };
export type PermitPdfReport = { date: string; permits: PermitPdfRow[]; balances: PermitPdfRow[] };

export function generatePermessiPdf(report: PermitPdfReport) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: 'Registro permessi', creator: 'Sosticero' });
  const lineHeight = 4, bottom = 195;
  const font = (bold = false, size = 8) => doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
  let y = 0;
  const section = (title: string, headings: string[], widths: number[], rows: PermitPdfRow[]) => {
    if (!rows.length) return;
    const header = () => {
      font(true, 12); doc.text('I.S.I.S.S. M.O. Luciano Dal Cero', 10, 14);
      doc.text('REGISTRO PERMESSI', 287, 14, { align: 'right' });
      font(false, 9); doc.text(`${title} - ${report.date}`, 10, 21);
      let x = 10; font(true);
      headings.forEach((value, i) => { doc.rect(x, 25, widths[i], 11); doc.text(doc.splitTextToSize(value, widths[i] - 3), x + 1.5, 29); x += widths[i]; });
      y = 36;
    };
    if (y) doc.addPage();
    header();
    for (const row of rows) {
      font();
      const lines = [row.name, ...row.cells].map((cell, i) => doc.splitTextToSize(cell || '-', widths[i] - 3) as string[]);
      let offset = 0;
      const count = Math.max(...lines.map(cell => cell.length));
      while (offset < count) {
        if (bottom - y < 8) { doc.addPage(); header(); }
        const take = Math.min(count - offset, Math.floor((bottom - y - 2) / lineHeight));
        if (take < 1) throw new Error('Impossibile impaginare il registro.');
        const height = Math.max(8, take * lineHeight + 2);
        let x = 10;
        lines.forEach((cell, i) => {
          doc.rect(x, y, widths[i], height);
          const part = i === 0 && offset > 0 && offset >= cell.length ? doc.splitTextToSize(`${row.name} (continua)`, widths[0] - 3).slice(0, take) : cell.slice(offset, offset + take);
          if (part.length) doc.text(part, x + 1.5, y + 4, { lineHeightFactor: lineHeight / (8 * 25.4 / 72) });
          x += widths[i];
        });
        y += height; offset += take;
      }
    }
  };
  section('Permessi con data', ['Docente', 'Sede', 'Inserito da', 'Data permesso', 'Data richiesta', 'Ore', 'Scadenza', 'Dettaglio recuperi', 'Da recuperare'], [39, 23, 28, 23, 23, 22, 23, 61, 25], report.permits);
  section('Saldi manuali', ['Docente', 'Ore totali', 'Ore recuperate', 'Dettaglio recuperi', 'Da recuperare'], [55, 32, 32, 110, 38], report.balances);
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) { doc.setPage(page); font(false, 8); doc.text(`Pagina ${page} / ${pages}`, 287, 203, { align: 'right' }); }
  return doc;
}
