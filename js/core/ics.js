// Kalenderdatei. Bewusst ohne Erkrankung, Fachrichtung oder Fragen.
const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, '\\$&');
export function ics(a) {
  const start = a.date.replace(/-/g, '') + 'T' + (a.time || '09:00').replace(':', '') + '00';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gesundheitsakte//DE', 'BEGIN:VEVENT', `UID:${a.id}@gesundheitsakte`, `DTSTAMP:${start}`, `DTSTART:${start}`, 'DURATION:PT1H',
    'SUMMARY:Arzttermin', `LOCATION:${esc(a.place)}`, 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:Arzttermin morgen', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
