// Macht aus einer Zahl einen Text mit mindestens zwei Stellen: 5 wird «05».
function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

// Ist das derselbe Kalendertag in der Ortszeit des Browsers?
function isSameDay(first: Date, second: Date): boolean {
  const sameYear = first.getFullYear() === second.getFullYear();
  const sameMonth = first.getMonth() === second.getMonth();
  const sameDate = first.getDate() === second.getDate();
  return sameYear && sameMonth && sameDate;
}

// Die Uhrzeit einer Nachricht (Spezifikation 4.2): aus sentAt, in der Ortszeit des Browsers, 24 Stunden.
// Von heute steht nur «14:52», von einem früheren Tag «16.12. 14:52». sentAt kommt in UTC vom Server,
// new Date rechnet es in die Ortszeit um. Der zweite Parameter ist nur für die Tests da, im Betrieb
// gilt die aktuelle Zeit.
export function formatTime(sentAt: string, now: Date = new Date()): string {
  const sentDate = new Date(sentAt);
  const time = twoDigits(sentDate.getHours()) + ':' + twoDigits(sentDate.getMinutes());
  if (isSameDay(sentDate, now)) {
    return time;
  }
  const day = twoDigits(sentDate.getDate());
  const month = twoDigits(sentDate.getMonth() + 1);
  return day + '.' + month + '. ' + time;
}
