import type { JournalEntry } from './journal';
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function journalHTML(entries: JournalEntry[]): string {
  if (!entries.length) throw new Error('Select at least one saved memory to export.');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Safarnama travel journal</title><meta name="viewport" content="width=device-width"><style>
  @page{size:A4;margin:18mm}*{box-sizing:border-box}html{background:#fff3dc}body{font:17px/1.6 Georgia,serif;color:#18234b;background:#fff8ea;max-width:760px;margin:32px auto;padding:30px;border-top:6px solid #ffc84d}h1{font-size:48px;line-height:1.1;color:#18234b}h2{margin-bottom:0}small{font:13px/1.5 sans-serif;color:#484963}article{break-before:page;margin-top:36px;border-top:2px solid #f6ae9a;padding-top:14px}article:first-of-type{break-before:auto}p{white-space:pre-wrap;overflow-wrap:anywhere}img{max-width:100%;max-height:420px;object-fit:contain}figure{margin:20px 0;break-inside:avoid}figcaption{font:13px/1.5 sans-serif;color:#484963}aside{border-left:4px solid #b9ddd1;padding-left:18px}button{padding:12px 16px;min-height:44px;font:700 16px sans-serif;border:1px solid #18234b;border-radius:8px;background:#ffc84d;color:#18234b}button:focus-visible{outline:3px solid #18234b;outline-offset:3px}@media print{.controls{display:none}html,body{background:white}body{margin:0;max-width:none;padding:0}}
  </style></head><body><div class="controls"><button id="print">Print / Save as PDF</button><p>Choose “Save as PDF” in your browser’s print dialog. Close this tab to return to your notes.</p></div><h1>Safarnama</h1><small>A travel journal · Browser-local memories · Selected entries: ${entries.length}</small>${entries.map(e => `<article><small>${escape(e.date)} · WRITTEN BY YOU</small><h2>${escape(e.place)}</h2>${e.trip ? `<small>Selected trip: ${escape(e.trip.destination)} · ${escape(e.trip.startDate)} – ${escape(e.trip.endDate)}<br>Trip context is a plan, not proof of travel.</small>` : ''}<p>${escape(e.note)}</p>${(e.photos || []).map(p => `<figure><img src="${escape(p.dataUrl)}" alt="${escape(p.caption || 'Your travel photo')}"><figcaption>${escape(p.caption)}</figcaption></figure>`).join('')}${e.narrative ? `<aside><small>GENERATED LOCALLY · TEMPLATE FROM SELECTED TRIP AND YOUR NOTE · NOT AI</small><p>${escape(e.narrative)}</p></aside>` : ''}</article>`).join('')}</body></html>`;
}
export function openJournalPrint(entries: JournalEntry[]) {
  const html = journalHTML(entries);
  const tab = window.open('', '_blank');
  if (!tab) throw new Error('Your browser blocked the print tab. Allow popups for this site and try again.');
  tab.opener = null;
  tab.document.open(); tab.document.write(html); tab.document.close();
  tab.document.getElementById('print')?.addEventListener('click', () => tab.print());
}
