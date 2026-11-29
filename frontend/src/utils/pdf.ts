export type Statement = {
  title: string; period: string; columns: string[]; rows: string[][]; footer: string[];
  number: string; user: string; generated: string; landscape: boolean;
};

/**
 * Builds a statement PDF on the device (no network) and returns it as a data URL,
 * ready for saveFile(). jsPDF is loaded only when a PDF is actually requested.
 */
export async function statementPdf(s: Statement) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: s.landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;

  // Title band in the app's deep green.
  doc.setFillColor(11, 80, 57);
  doc.rect(0, 0, W, 78, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
  doc.text(`FinTrack · ${s.title}`, M, 34);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.setTextColor(205, 235, 220);
  doc.text(`${s.period}   ·   ${s.user}   ·   Amounts in INR`, M, 54);
  doc.text(`Statement ${s.number}   ·   Generated ${s.generated}`, M, 68);

  autoTable(doc, {
    startY: 96,
    margin: { left: M, right: M, bottom: 48 },
    head: [['No.', ...s.columns]],
    body: s.rows.map((r, i) => [String(i + 1), ...r]),
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 5, textColor: [19, 32, 25], lineColor: [225, 234, 228], lineWidth: 0.5 },
    headStyles: { fillColor: [18, 122, 83], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [242, 247, 244] },
    columnStyles: Object.fromEntries(
      s.columns.map((c, i) => [i + 1, /INR|Amount|Balance|Movement|Budget|Spent|Saved|Principal|Repaid|Remaining/i.test(c) ? { halign: 'right' as const } : {}]),
    ),
    didDrawPage: () => {
      const H = doc.internal.pageSize.getHeight();
      doc.setFontSize(8); doc.setTextColor(88, 109, 96);
      doc.text('Computer-generated personal financial statement · FinTrack (offline)', M, H - 24);
      doc.text(`Page ${doc.getCurrentPageInfo().pageNumber}`, W - M, H - 24, { align: 'right' });
    },
  });

  // Totals and notes under the table.
  let y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 96) + 22;
  doc.setTextColor(19, 32, 25); doc.setFontSize(9.5);
  for (const line of s.footer) {
    const wrapped = doc.splitTextToSize(line, W - 2 * M) as string[];
    if (y + wrapped.length * 13 > doc.internal.pageSize.getHeight() - 48) { doc.addPage(); y = 56; }
    doc.text(wrapped, M, y);
    y += wrapped.length * 13 + 2;
  }
  return doc.output('datauristring');
}
