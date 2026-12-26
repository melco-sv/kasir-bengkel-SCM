import Form from "next/form";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icons";
import { Rolling } from "./rolling";

export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 key={title} className="lit text-2xl font-bold tracking-tight text-balance sm:text-3xl">
          {title}
        </h1>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card @container p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-[clamp(1rem,11cqi,1.6rem)] font-semibold">
        <Rolling value={value} />
      </dd>
      {note && <dd className="mt-1 text-sm text-muted">{note}</dd>}
    </div>
  );
}

export function Stats({ children }: { children: ReactNode }) {
  return <dl className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-3">{children}</dl>;
}

export function Alert({ tone = "error", children }: { tone?: "error" | "warning" | "success"; children: ReactNode }) {
  const tones = {
    error: "border-oil/40 bg-oil/12 text-oil",
    warning: "border-lamp/40 bg-lamp/12 text-lamp",
    success: "border-go/40 bg-go/12 text-go",
  };
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`notice-in rounded-lg border px-3 py-2 text-sm font-medium ${tones[tone]}`}>
      {children}
    </p>
  );
}

export function Badge({ tone = "gray", children }: { tone?: "gray" | "green" | "red" | "blue"; children: ReactNode }) {
  const tones = {
    gray: "bg-line text-soft",
    green: "bg-go/15 text-go",
    red: "bg-oil/15 text-oil",
    blue: "bg-beam/15 text-beam",
  };
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {children}
    </span>
  );
}

export type Column<T> = {
  title: string;
  cell: (row: T) => ReactNode;
  align?: "right";
};

export function Table<T extends { id: number | string }>({
  columns,
  rows,
  empty,
  rowKey = (row) => row.id,
}: {
  columns: Column<T>[];
  rows: T[];
  empty: string;
  rowKey?: (row: T) => string | number;
}) {
  if (rows.length === 0) {
    return <p className="card p-8 text-center text-muted">{empty}</p>;
  }
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-raised/50 text-muted">
          <tr>
            {columns.map((column) => (
              <th
                key={column.title}
                scope="col"
                className={`px-4 py-3 font-medium whitespace-nowrap ${column.align === "right" ? "text-right" : ""}`}
              >
                {column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="transition-colors duration-150 hover:bg-raised/60">
              {columns.map((column) => (
                <td
                  key={column.title}
                  className={`px-4 py-3 ${column.align === "right" ? "text-right whitespace-nowrap tabular-nums" : ""}`}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page,
  path,
  params = {},
}: {
  page: { page: number; per_page: number; total: number };
  path: string;
  params?: Record<string, string | undefined>;
}) {
  const last = Math.max(1, Math.ceil(page.total / page.per_page));
  if (last === 1 && page.page === 1) return null;
  const href = (target: number) => {
    const query = new URLSearchParams({ page: String(target) });
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    return `${path}?${query}`;
  };
  return (
    <nav aria-label="Halaman" className="mt-4 flex items-center justify-between gap-3 text-sm">
      {page.page > 1 ? (
        <Link href={href(Math.min(page.page - 1, last))} className="btn btn-secondary">
          Sebelumnya
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted">
        Halaman {page.page} dari {last} ({page.total} data)
      </span>
      {page.page < last ? (
        <Link href={href(page.page + 1)} className="btn btn-secondary">
          Berikutnya
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** Baris filter yang mengubah alamat halaman, sehingga bisa dimuat ulang atau dibagikan. */
export function FilterBar({ path, children }: { path: string; children: ReactNode }) {
  return (
    <Form action={path} className="mb-4 flex flex-wrap items-end gap-2">
      {children}
      <button className="btn btn-secondary">Terapkan</button>
    </Form>
  );
}

export function Labeled({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block text-sm font-medium text-soft ${className ?? ""}`}>
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}

export function SearchBar({ path, value, label }: { path: string; value?: string; label: string }) {
  return (
    <Form action={path} role="search" className="mb-4 flex max-w-xl gap-2">
      <input
        key={value}
        type="search"
        name="search"
        defaultValue={value}
        aria-label={label}
        placeholder={label}
        className="field"
      />
      <button className="btn btn-secondary">
        <Icon name="search" />
        Cari
      </button>
    </Form>
  );
}
