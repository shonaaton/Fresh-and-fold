"use client";

import { useState } from "react";

function toLocalInput(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** A date-time picker in the browser's time zone that submits an exact ISO timestamp under `name`. */
export default function LocalDateTimeInput({ name, defaultValue = "" }: { name: string; defaultValue?: string }) {
  const [local, setLocal] = useState(() => toLocalInput(defaultValue));
  const iso = local && !isNaN(new Date(local).getTime()) ? new Date(local).toISOString() : "";
  return (
    <>
      <input type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} className="input" />
      <input type="hidden" name={name} value={iso} />
    </>
  );
}
