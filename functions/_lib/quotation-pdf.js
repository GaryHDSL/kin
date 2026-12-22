const clean = value => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');
const pdfText = value => clean(value).replace(/([\\()])/g, '\\$1');
const wrap = (value, width = 76) => {
  const words = clean(value).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const parts = word.match(new RegExp(`.{1,${width}}`, 'g')) || [''];
    for (const part of parts) {
      if (line && (line + ' ' + part).length > width) { lines.push(line); line = part; }
      else line += (line ? ' ' : '') + part;
    }
  }
  if (line || !lines.length) lines.push(line);
  return lines;
};
const money = value => 'R ' + Number(value || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function createQuotationPdf(q) {
  const pages = [];
  let commands = [];
  let y = 0;
  const text = (value, x = 48, size = 10, bold = false, color = '0.12 0.22 0.18') => {
    commands.push(`${color} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfText(value)}) Tj ET`);
  };
  const rule = (x1, x2, yy, color = '0.82 0.87 0.84') => commands.push(`${color} RG 0.7 w ${x1} ${yy} m ${x2} ${yy} l S`);
  const newPage = () => {
    if (commands.length) pages.push(commands.join('\n'));
    commands = [];
    commands.push('0.08 0.24 0.18 rg 48 750 5 24 re f');
    y = 756; text('Place to Find Properties', 62, 16, true);
    y = 731; text('QUOTATION', 48, 23, true, '0.08 0.24 0.18');
    text(q.quote_number || '', 430, 11, true);
    y = 713; rule(48, 547, y, '0.08 0.24 0.18');
    y = 691;
  };
  const ensure = (height, repeatTable = false) => { if (y - height < 54) { newPage(); if (repeatTable) tableHeader(); } };
  const paragraph = (label, value, width = 78) => {
    if (!String(value || '').trim()) return;
    const lines = wrap(value, width);
    ensure(27);
    text(label, 48, 9, true, '0.31 0.42 0.36'); y -= 14;
    for (const line of lines) { ensure(14); text(line, 48, 10); y -= 14; }
  };
  const tableHeader = () => {
    ensure(30);
    commands.push('0.93 0.96 0.94 rg 48 ' + (y - 19) + ' 499 23 re f');
    text('DESCRIPTION', 54, 8, true); text('QTY', 365, 8, true); text('UNIT PRICE', 409, 8, true); text('TOTAL', 494, 8, true);
    y -= 34;
  };

  newPage();
  text('Issue date: ' + (q.issued_at || q.created_at || 'Draft'), 48, 9); y -= 17;
  text('Valid until: ' + (q.valid_until || 'Not specified'), 48, 9); y -= 27;
  text('FROM', 48, 8, true, '0.31 0.42 0.36');
  text('CLIENT', 314, 8, true, '0.31 0.42 0.36'); y -= 16;
  text(q.engineer_name || 'Engineer', 48, 11, true);
  text(q.client_name || 'Client', 314, 11, true); y -= 15;
  for (const [v, x] of [[q.engineer_company,48],[q.client_email,314],[q.engineer_email,48],[q.client_phone,314],[q.engineer_phone,48]]) {
    if (!v) continue;
    ensure(14); text(v, x, 9, false, '0.31 0.42 0.36'); y -= 14;
  }
  y -= 8;
  paragraph('PROJECT', q.project_name || 'Project quotation');
  paragraph('LOCATION', q.project_location);
  paragraph('PROJECT DESCRIPTION', q.project_description);
  tableHeader();
  for (const item of q.items || []) {
    const lines = wrap(item.description, 47);
    const rowHeight = Math.max(22, lines.length * 13 + 8);
    ensure(rowHeight, true);
    text(lines[0] || '', 54, 9);
    text(String(item.quantity), 365, 9);
    text(money(item.unit_price), 409, 9);
    text(money(item.line_total), 494, 9);
    for (let i = 1; i < lines.length; i++) { y -= 13; text(lines[i], 54, 9); }
    y -= Math.max(14, rowHeight - (lines.length - 1) * 13);
    rule(48, 547, y + 6);
  }
  ensure(86); y -= 8;
  text('Subtotal', 404, 10); text(money(q.subtotal), 494, 10); y -= 17;
  text(q.vat_registered === true ? `VAT (${Number(q.vat_rate || 0).toFixed(2)}%)` : Number(q.tax_amount || 0) > 0 ? 'Tax amount (existing quote)' : 'VAT (not charged)', 404, 10);
  text(money(q.tax_amount), 494, 10); y -= 20;
  commands.push('0.08 0.24 0.18 rg 390 ' + (y - 8) + ' 157 27 re f');
  text('TOTAL ' + money(q.total), 400, 12, true, '1 1 1'); y -= 35;
  paragraph('PAYMENT TERMS', q.terms || 'Payment terms to be agreed in writing.');
  paragraph('ADDITIONAL NOTES', q.notes);
  pages.push(commands.join('\n'));

  const objects = [];
  const add = value => { objects.push(value); return objects.length; };
  const catalogId = add('');
  const pagesId = add('');
  const regularFontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const boldFontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pageIds = [];
  for (const content of pages) {
    const stream = `${content}\n`;
    const streamId = add(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    const pageId = add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${regularFontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${streamId} 0 R >>`);
    pageIds.push(pageId);
  }
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'ascii');
}
