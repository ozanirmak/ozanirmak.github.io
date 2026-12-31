/** Haftalık okuma için takvim dosyası. Saatler yerel ("floating") yazılır. gun: 1 Pazartesi ... 7 Pazar */
export function haftalikIcs(gun: number, saat: string, simdi = new Date()): string {
  const [s, d] = saat.split(':').map(Number), ilk = new Date(simdi);
  ilk.setHours(s, d, 0, 0);
  ilk.setDate(ilk.getDate() + ((gun % 7) - ilk.getDay() + 7) % 7);
  if (ilk <= simdi) ilk.setDate(ilk.getDate() + 7);
  const iki = (n: number) => String(n).padStart(2, '0');
  const yerel = (t: Date) => `${t.getFullYear()}${iki(t.getMonth() + 1)}${iki(t.getDate())}T${iki(t.getHours())}${iki(t.getMinutes())}00`;
  const son = new Date(ilk.getTime() + 10 * 60e3);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fatura Siniri//TR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:haftalik-${ilk.getTime()}@fatura-siniri`, `DTSTAMP:${simdi.toISOString().replace(/[-:]|\.\d{3}/g, '')}`,
    `DTSTART:${yerel(ilk)}`, `DTEND:${yerel(son)}`, `RRULE:FREQ=WEEKLY;BYDAY=${['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][gun - 1]}`,
    'SUMMARY:Doğalgaz sayacını oku', 'DESCRIPTION:Endeksi Fatura Sınırı’na gir\\, sınıra ne kadar kaldığını gör.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Doğalgaz sayacını oku', 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
