"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Dialog } from "@/components/dialog";
import { Icon } from "@/components/icons";
import { amount, MoneyInput } from "@/components/money-input";
import { Alert, Labeled } from "@/components/ui";
import { rupiah } from "@/lib/format";
import { fromCents, toCents } from "@/lib/money";
import { findByCode, matches } from "@/lib/scan";
import { errorMessage, send } from "@/lib/send";
import type { CatalogProduct, Category } from "@/lib/types";

type Row = { product: CatalogProduct; quantity: string; price: string };

export function PurchaseForm({
  products: initialProducts,
  categories,
  suppliers,
  today,
}: {
  products: CatalogProduct[];
  categories: Category[];
  suppliers: { id: number; name: string }[];
  today: string;
}) {
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const [products, setProducts] = useState(initialProducts);
  const [rows, setRows] = useState<Row[]>([]);
  const [text, setText] = useState("");
  const [unknown, setUnknown] = useState<string[]>([]);
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const found = text.trim() ? products.filter((product) => matches(product, text)).slice(0, 8) : [];
  const total = rows.reduce((sum, row) => sum + toCents(row.price || 0) * Number(row.quantity || 0), 0);

  function add(product: CatalogProduct) {
    // Produk baru belum punya harga beli; dibiarkan kosong supaya wajib diisi, bukan tersimpan sebagai Rp 0.
    const price = product.purchase_price && Number(product.purchase_price) > 0 ? product.purchase_price : "";
    setRows((current) =>
      current.some((row) => row.product.id === product.id)
        ? current.map((row) =>
            row.product.id === product.id ? { ...row, quantity: String(Number(row.quantity || 0) + 1) } : row,
          )
        : [...current, { product, quantity: "1", price }],
    );
    setText("");
    search.current?.focus();
  }

  function scan() {
    const code = text.trim();
    if (!code) return;
    const product = findByCode(products, code) ?? (found.length === 1 ? found[0] : undefined);
    if (product) {
      add(product);
    } else if (found.length === 0) {
      setUnknown((current) => (current.includes(code) ? current : [...current, code]));
      setText("");
    }
  }

  function change(id: number, values: Partial<Row>) {
    setRows((current) => current.map((row) => (row.product.id === id ? { ...row, ...values } : row)));
  }

  function linked(product: CatalogProduct, codes: string[]) {
    setProducts((current) => [...current.filter((item) => item.id !== product.id), product]);
    setUnknown((current) => current.filter((code) => !codes.includes(code)));
    setLinking(false);
    add(product);
  }

  async function submit(form: FormData) {
    if (rows.length === 0) {
      setError("Tambahkan minimal satu barang.");
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      const { data } = await send<{ id: number }>("POST", "/purchases", {
        invoice_number: form.get("invoice_number"),
        date: form.get("date"),
        supplier_id: Number(form.get("supplier_id")),
        notes: form.get("notes"),
        items: rows.map((row) => ({
          product_id: row.product.id,
          quantity: Number(row.quantity),
          purchase_price: amount(row.price),
        })),
      });
      router.push(`/pembelian/${data.id}`);
    } catch (problem) {
      setError(errorMessage(problem));
      setPending(false);
    }
  }

  return (
    <>
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }}
      >
        <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Labeled label="Supplier">
            <select className="field" name="supplier_id" required defaultValue="">
              <option value="" disabled>
                Pilih supplier
              </option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </Labeled>
          <Labeled label="Tanggal">
            <input className="field" type="date" name="date" required defaultValue={today} />
          </Labeled>
          <Labeled label="Nomor invoice">
            <input className="field" name="invoice_number" maxLength={255} autoComplete="off" placeholder="Otomatis bila kosong" />
          </Labeled>
          <Labeled label="Catatan (boleh kosong)">
            <input className="field" name="notes" maxLength={500} autoComplete="off" />
          </Labeled>
        </section>

        <section className="card p-5">
          <div className="relative">
            <Labeled label="Tambah barang">
              <input
                ref={search}
                className="field"
                value={text}
                autoComplete="off"
                placeholder="Scan barcode, atau ketik nama atau kode"
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    scan();
                  }
                }}
              />
            </Labeled>
            {found.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-edge bg-raised shadow-xl">
                {found.map((product) => (
                  <li key={product.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-beam/12"
                      onClick={() => add(product)}
                    >
                      <span>
                        <span className="font-medium">{product.name}</span>{" "}
                        <span className="text-sm text-muted">{product.code}</span>
                      </span>
                      <span className="text-sm whitespace-nowrap text-muted">Stok {product.stock}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {unknown.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-lamp/40 bg-lamp/12 p-3 text-sm text-lamp">
              <span className="flex-1">
                {unknown.length} barcode belum dikenal: <strong className="break-all">{unknown.join(", ")}</strong>
              </span>
              <button type="button" className="btn btn-secondary" onClick={() => setUnknown([])}>
                Abaikan
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setLinking(true)}>
                Hubungkan ke produk
              </button>
            </div>
          )}

          {rows.length === 0 ? (
            <p className="py-8 text-center text-muted">Belum ada barang.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {rows.map((row) => (
                <li key={row.product.id} className="grid grid-cols-[1fr_auto] items-end gap-3 py-3 md:grid-cols-[1fr_7rem_12rem_9rem_auto]">
                  <span className="self-center">
                    <span className="block font-medium">{row.product.name}</span>
                    <span className="text-sm text-muted">{row.product.code}</span>
                  </span>
                  <button
                    type="button"
                    className="btn px-2.5 text-oil hover:bg-oil/12 md:order-last"
                    onClick={() => setRows(rows.filter((item) => item !== row))}
                  >
                    <Icon name="trash" />
                    <span className="sr-only">Hapus {row.product.name}</span>
                  </button>
                  <Labeled label={`Jumlah (${row.product.unit})`}>
                    <input
                      className="field text-right"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      required
                      value={row.quantity}
                      onChange={(event) => change(row.product.id, { quantity: event.target.value })}
                    />
                  </Labeled>
                  <Labeled label="Harga beli per satuan">
                    <MoneyInput required value={row.price} onChange={(price) => change(row.product.id, { price })} />
                  </Labeled>
                  <span className="col-span-2 text-right font-medium tabular-nums md:col-span-1 md:pb-3">
                    {rupiah(fromCents(toCents(row.price || 0) * Number(row.quantity || 0)))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xl font-bold">Total {rupiah(fromCents(total))}</p>
          <button className="btn btn-primary" disabled={pending}>
            {pending ? "Menyimpan…" : "Simpan pembelian"}
          </button>
        </div>
      </form>
      {linking && (
        <LinkDialog
          codes={unknown}
          products={products}
          categories={categories}
          onClose={() => setLinking(false)}
          onLinked={linked}
        />
      )}
    </>
  );
}

/** Menghubungkan barcode yang belum dikenal ke produk yang sudah ada atau produk baru. */
function LinkDialog({
  codes,
  products,
  categories,
  onClose,
  onLinked,
}: {
  codes: string[];
  products: CatalogProduct[];
  categories: Category[];
  onClose: () => void;
  onLinked: (product: CatalogProduct, codes: string[]) => void;
}) {
  const [selected, setSelected] = useState(codes);
  const [isNew, setIsNew] = useState(false);
  const [sellingPrice, setSellingPrice] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(form: FormData) {
    if (selected.length === 0) {
      setError("Pilih minimal satu barcode.");
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      if (isNew) {
        const [code, ...barcodes] = selected;
        const base = {
          category_id: Number(form.get("category_id")),
          code,
          name: String(form.get("name")).trim(),
          unit: "pcs",
          purchase_price: "0",
          selling_price: amount(sellingPrice),
          stock: 0,
          barcodes,
        };
        const { data } = await send<{ id: number }>("POST", "/products", { ...base, minimum_stock: 5, is_active: true });
        onLinked({ id: data.id, ...base, image: null }, selected);
      } else {
        const product = products.find((item) => item.id === Number(form.get("product_id")));
        if (!product) return;
        await send("POST", `/products/${product.id}/barcodes`, { codes: selected });
        onLinked({ ...product, barcodes: [...product.barcodes, ...selected] }, selected);
      }
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title="Hubungkan barcode" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }}
      >
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-soft">Barcode untuk produk yang sama</legend>
          {codes.map((code) => (
            <label key={code} className="flex min-h-10 items-center gap-3">
              <input
                type="checkbox"
                className="size-5"
                checked={selected.includes(code)}
                onChange={(event) =>
                  setSelected(event.target.checked ? [...selected, code] : selected.filter((item) => item !== code))
                }
              />
              {code}
            </label>
          ))}
        </fieldset>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="sr-only">Tujuan</legend>
          {[false, true].map((value) => (
            <label key={String(value)} className="btn btn-secondary has-checked:border-lamp has-checked:bg-lamp/15 has-checked:text-lamp">
              <input type="radio" name="kind" className="sr-only" checked={isNew === value} onChange={() => setIsNew(value)} />
              {value ? "Produk baru" : "Produk yang ada"}
            </label>
          ))}
        </fieldset>
        {isNew ? (
          <>
            <Labeled label="Nama produk">
              <input className="field" name="name" required maxLength={255} autoComplete="off" />
            </Labeled>
            <Labeled label="Kategori">
              <select className="field" name="category_id" required defaultValue="">
                <option value="" disabled>
                  Pilih kategori
                </option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Labeled>
            <Labeled label="Harga jual">
              <MoneyInput required value={sellingPrice} onChange={setSellingPrice} />
            </Labeled>
          </>
        ) : (
          <Labeled label="Produk">
            <select className="field" name="product_id" required defaultValue="">
              <option value="" disabled>
                Pilih produk
              </option>
              {[...products]
                .sort((a, b) => a.name.localeCompare(b.name, "id"))
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({product.code})
                  </option>
                ))}
            </select>
          </Labeled>
        )}
        {error && <Alert>{error}</Alert>}
        <button className="btn btn-primary w-full" disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan dan tambahkan"}
        </button>
      </form>
    </Dialog>
  );
}
