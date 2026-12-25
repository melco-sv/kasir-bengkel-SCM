const whole = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

export function number(value: number) {
  return whole.format(value);
}

export function rupiah(value: string | number) {
  const amount = Number(value);
  const text = (Number.isInteger(amount) ? whole : cents).format(Math.abs(amount));
  return `${amount < 0 ? "-" : ""}Rp ${text}`;
}

export function compactNumber(value: number) {
  return compact.format(value);
}

/** Waktu dari API adalah waktu toko tanpa zona, jadi ditampilkan apa adanya. */
function parse(value: string) {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value);
}

export function date(value: string) {
  return parse(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function shortDate(value: string) {
  return parse(value).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function dateTime(value: string) {
  const time = value.slice(11, 16).replace(":", ".");
  return `${date(value)}, ${time}`;
}

export function monthName(value: string) {
  return parse(`${value}-01`).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

/** Tanggal hari ini di toko (WIB), format YYYY-MM-DD. */
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

export const paymentLabels: Record<string, string> = { cash: "Tunai", qris: "QRIS", debit: "Debit" };
