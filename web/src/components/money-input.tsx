"use client";

import type { ComponentProps } from "react";

function toText(value: string) {
  if (value === "") return "";
  const [integer, fraction = ""] = value.split(".");
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  // Titik di akhir berarti koma baru saja diketik.
  return value.endsWith(".") || Number(fraction) > 0 ? `${grouped},${fraction}` : grouped;
}

function toValue(text: string) {
  const [integer, ...rest] = text.replace(/[^\d,]/g, "").split(",");
  const digits = integer.replace(/^0+(?=\d)/, "").slice(0, 13);
  if (rest.length === 0) return digits;
  return `${digits || "0"}.${rest.join("").slice(0, 2)}`;
}

/** Isian rupiah dengan titik ribuan. `value` berupa teks desimal seperti "15000" atau "12500.50". */
export function MoneyInput({
  value,
  onChange,
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & { value: string; onChange: (value: string) => void }) {
  return (
    <span className="relative block">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-base font-normal text-gray-600">
        Rp
      </span>
      <input
        {...props}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={toText(value)}
        onChange={(event) => onChange(toValue(event.target.value))}
        className={`field pl-10 text-right tabular-nums ${className}`}
      />
    </span>
  );
}

/** Teks desimal dari isian; kosong berarti nol. */
export function amount(value: string) {
  return value === "" ? "0" : value.replace(/\.$/, "");
}
