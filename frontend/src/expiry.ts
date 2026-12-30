// Предварительное правило демонстрации: локальная календарная дата,
// без преобразования YYYY-MM-DD в момент времени или часовой пояс сервера.
export type ExpiryStatus = "no-date" | "valid" | "soon" | "expired" | "invalid";

export function localCalendarDate(now = new Date()): string {
  return `${String(now.getFullYear()).padStart(4, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function dayNumber(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]); const month = Number(match[2]); const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day < 1 || day > lengths[month - 1]) return null;
  const previous = year - 1;
  return previous * 365 + Math.floor(previous / 4) - Math.floor(previous / 100) + Math.floor(previous / 400)
    + lengths.slice(0, month - 1).reduce((sum, length) => sum + length, 0) + day;
}

export function expiryStatus(expires?: string, today = localCalendarDate()): ExpiryStatus {
  if (!expires) return "no-date";
  const currentDay = dayNumber(today); const expiryDay = dayNumber(expires);
  if (currentDay === null || expiryDay === null) return "invalid";
  const remaining = expiryDay - currentDay;
  return remaining < 0 ? "expired" : remaining <= 2 ? "soon" : "valid";
}

export function pantryStatus(quantity: number, expires?: string, today = localCalendarDate()): string {
  const status = expiryStatus(expires, today);
  const labels: Record<ExpiryStatus, string> = { "no-date": "Срок не указан", valid: "Годен", soon: "Скоро истекает срок", expired: "Просрочен", invalid: "Проверьте срок" };
  return `${quantity > 0 ? "В наличии" : "Нет в наличии"} · ${labels[status]}`;
}
