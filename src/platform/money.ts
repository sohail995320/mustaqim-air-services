export function money(value: number | string = 0) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) / 100);
}
export function minor(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value))
    throw new Error("Enter a positive amount with up to two decimal places");
  const [whole, fraction = ""] = value.split(".");
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(n) || n > 9000000000000)
    throw new Error("Amount is too large");
  return n;
}
export function datePK(value: string | Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
export function localDateTime(value: string) {
  const d = new Date(new Date(value).getTime() + 5 * 3600000);
  return d.toISOString().slice(0, 16);
}
export const title = (value: string) =>
  value.replaceAll("_", " ").replace(/\b\w/g, (s) => s.toUpperCase());
