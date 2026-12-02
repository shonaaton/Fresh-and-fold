import { parsePaise } from "./format";

// Small helpers for reading FormData in server actions.
export function str(fd: FormData, key: string) {
  return String(fd.get(key) ?? "").trim();
}
export function optStr(fd: FormData, key: string) {
  const v = str(fd, key);
  return v === "" ? null : v;
}
export function num(fd: FormData, key: string, fallback = 0) {
  const v = Number(str(fd, key));
  return Number.isFinite(v) ? v : fallback;
}
/** A rupee amount typed into a form, as whole paise (`fallback` when blank or not a number). */
export function paise(fd: FormData, key: string, fallback = 0) {
  const v = parsePaise(str(fd, key));
  return Number.isFinite(v) ? v : fallback;
}
export function date(fd: FormData, key: string) {
  const v = str(fd, key);
  if (!v) return null;
  const d = new Date(v + (v.length === 10 ? "T12:00:00" : ""));
  return isNaN(d.getTime()) ? null : d;
}
