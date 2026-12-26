"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { errorMessage, send } from "@/lib/send";
import { Dialog } from "./dialog";
import { WheelSpinner } from "./icons";
import { amount, MoneyInput } from "./money-input";
import { Alert, Labeled } from "./ui";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "password" | "textarea" | "money" | "number" | "checkbox" | "select";
  options?: { value: string; label: string }[];
  required?: boolean;
  maxLength?: number;
  autoComplete?: string;
};

type Values = Record<string, string | number | boolean | null>;

/** Tombol yang membuka formulir tambah atau ubah data, lalu menyegarkan halaman setelah tersimpan. */
export function FormDialog({
  title,
  label,
  variant = "secondary",
  fields,
  method,
  path,
  values = {},
  note,
  submit: button = { label: "Simpan", pending: "Menyimpan…" },
  done,
}: {
  title: string;
  label: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  fields: Field[];
  method: "POST" | "PUT";
  path: string;
  values?: Values;
  /** Penjelasan di atas isian. */
  note?: string;
  submit?: { label: string; pending: string; danger?: boolean };
  done?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [money, setMoney] = useState<Record<string, string>>({});

  function show() {
    setMoney(
      Object.fromEntries(
        fields.filter((field) => field.type === "money").map((field) => [field.name, String(values[field.name] ?? "")]),
      ),
    );
    setError(undefined);
    setSaved(false);
    setOpen(true);
  }

  async function save(form: FormData) {
    const body = Object.fromEntries(
      fields.map((field) => {
        const text = String(form.get(field.name) ?? "");
        if (field.type === "checkbox") return [field.name, form.has(field.name)];
        if (field.type === "money") return [field.name, amount(money[field.name] ?? "")];
        if (field.type === "number") return [field.name, text === "" ? null : Number(text)];
        return [field.name, text];
      }),
    );
    setPending(true);
    setError(undefined);
    try {
      await send(method, path, body);
      setOpen(false);
      setSaved(true);
      router.refresh();
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button type="button" className={`btn btn-${variant}`} onClick={show}>
        {label}
      </button>
      {saved && done && <Alert tone="success">{done}</Alert>}
      {open && (
        <Dialog title={title} onClose={() => setOpen(false)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void save(new FormData(event.currentTarget));
            }}
            className="space-y-4 text-left"
          >
            {note && <p className="font-normal text-soft">{note}</p>}
            {fields.map((field) => {
              const value = values[field.name];
              const common = {
                name: field.name,
                required: field.required,
                maxLength: field.maxLength,
                autoComplete: field.autoComplete ?? "off",
              };
              if (field.type === "checkbox") {
                return (
                  <label key={field.name} className="flex min-h-11 items-center gap-3 font-medium">
                    <input type="checkbox" name={field.name} defaultChecked={value !== false} className="size-5" />
                    {field.label}
                  </label>
                );
              }
              return (
                <Labeled key={field.name} label={field.required ? field.label : `${field.label} (boleh kosong)`}>
                  {field.type === "select" ? (
                    <select name={field.name} defaultValue={String(value ?? "")} className="field">
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "textarea" ? (
                    <textarea {...common} rows={3} defaultValue={String(value ?? "")} className="field" />
                  ) : field.type === "money" ? (
                    <MoneyInput
                      required={field.required}
                      value={money[field.name] ?? ""}
                      onChange={(next) => setMoney({ ...money, [field.name]: next })}
                    />
                  ) : (
                    <input {...common} type={field.type ?? "text"} defaultValue={String(value ?? "")} className="field" />
                  )}
                </Labeled>
              );
            })}
            {error && <Alert>{error}</Alert>}
            <button className={`btn w-full ${button.danger ? "btn-danger" : "btn-primary"}`} disabled={pending}>
              {pending && <WheelSpinner />}
              {pending ? button.pending : button.label}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
