"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { amount, MoneyInput } from "@/components/money-input";
import { Alert, Labeled } from "@/components/ui";
import { addCart, openCart, removeCart, updateCart, useCarts, type CartItem } from "@/lib/carts";
import { number, rupiah } from "@/lib/format";
import { fromCents, toCents, totals } from "@/lib/money";
import { findByCode, matches } from "@/lib/scan";
import type { Catalog } from "@/lib/types";
import { CustomerDialog } from "./customer-dialog";
import { PaymentDialog } from "./payment-dialog";
import { PriceDialog } from "./price-dialog";

export type Line = CartItem & {
  name: string;
  unit: string | null;
  normalPrice: string;
  price: string;
  cost: string | null;
  stock: number | null;
};

type Tab = number | "all" | "services";

export function Pos({ catalog }: { catalog: Catalog }) {
  const router = useRouter();
  const { carts, cart, ready } = useCarts();
  const search = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [notice, setNotice] = useState<string>();
  const [showCart, setShowCart] = useState(false);
  const [dialog, setDialog] = useState<"customer" | "payment" | { price: Line }>();

  useEffect(() => {
    // Di laptop, scan langsung masuk ke pencarian walaupun kursor sedang di luar isian.
    function onKeyDown(event: KeyboardEvent) {
      const typing = document.activeElement !== document.body || document.querySelector("dialog[open]");
      const isText = event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.altKey && !event.metaKey;
      if (event.key === "F1") {
        event.preventDefault();
        search.current?.focus();
      } else if (!typing && isText) {
        search.current?.focus();
      }
    }
    // Stok bisa berubah dari perangkat lain selama layar ini ditinggal.
    function onVisible() {
      if (document.visibilityState === "visible") router.refresh();
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  const lines: Line[] = [];
  const missing: CartItem[] = [];
  for (const item of cart.items) {
    if (item.type === "product") {
      const product = catalog.products.find((candidate) => candidate.id === item.id);
      if (product) {
        const { name, unit, selling_price: normalPrice, purchase_price: cost, stock } = product;
        lines.push({ ...item, name, unit, normalPrice, price: item.customPrice ?? normalPrice, cost, stock });
        continue;
      }
    } else {
      const service = catalog.services.find((candidate) => candidate.id === item.id);
      if (service) {
        const { name, price: normalPrice } = service;
        lines.push({ ...item, name, unit: null, normalPrice, price: item.customPrice ?? normalPrice, cost: null, stock: null });
        continue;
      }
    }
    missing.push(item);
  }
  const sum = totals(
    lines.reduce((total, line) => total + toCents(line.price) * line.quantity, 0),
    cart.discount,
    cart.tax,
  );
  const short = lines.find((line) => line.stock !== null && line.quantity > line.stock);
  const taxTooHigh = Number(cart.tax) > 100;
  const count = cart.items.reduce((total, item) => total + item.quantity, 0);

  const products = catalog.products.filter(
    (product) => (typeof tab !== "number" || product.category_id === tab) && matches(product, text),
  );
  const services = catalog.services.filter((service) => service.name.toLowerCase().includes(text.trim().toLowerCase()));

  function add(type: CartItem["type"], id: number, name: string, stock: number | null) {
    const inCart = cart.items.find((item) => item.type === type && item.id === id)?.quantity ?? 0;
    if (stock !== null && inCart >= stock) {
      setNotice(stock === 0 ? `Stok ${name} habis.` : `Stok ${name} hanya ${stock}.`);
      return;
    }
    setNotice(undefined);
    updateCart(({ items }) => ({
      items: items.some((item) => item.type === type && item.id === id)
        ? items.map((item) => (item.type === type && item.id === id ? { ...item, quantity: item.quantity + 1 } : item))
        : [...items, { type, id, quantity: 1, customPrice: null }],
    }));
  }

  function change(target: CartItem, values: Partial<CartItem>) {
    updateCart(({ items }) => ({
      items: items.map((item) => (item.type === target.type && item.id === target.id ? { ...item, ...values } : item)),
    }));
  }

  function remove(target: CartItem) {
    updateCart(({ items }) => ({ items: items.filter((item) => item.type !== target.type || item.id !== target.id) }));
  }

  function scan() {
    const code = text.trim();
    if (!code) return;
    const product = findByCode(catalog.products, code) ?? (products.length === 1 ? products[0] : undefined);
    if (product) {
      add("product", product.id, product.name, product.stock);
      setText("");
    } else if (products.length === 0 && services.length === 0) {
      setNotice(`Tidak ada produk dengan kode "${code}".`);
      setText("");
    }
  }

  if (!ready) return <p className="p-8 text-center text-gray-600">Menyiapkan kasir…</p>;

  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_21rem] lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className={showCart ? "hidden md:block" : ""}>
        <h1 className="sr-only">Kasir</h1>
        <input
          ref={search}
          className="field mb-3"
          type="search"
          value={text}
          autoComplete="off"
          aria-label="Cari produk atau scan barcode"
          placeholder="Scan barcode, atau cari nama atau kode"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") scan();
          }}
        />
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Kategori">
          {[
            { value: "all" as Tab, label: "Semua" },
            { value: "services" as Tab, label: "Jasa" },
            ...catalog.categories.map((category) => ({ value: category.id as Tab, label: category.name })),
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={tab === item.value}
              className={`btn shrink-0 ${tab === item.value ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setTab(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {notice && (
          <div className="mb-3">
            <Alert tone="warning">{notice}</Alert>
          </div>
        )}
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
          {tab !== "services" &&
            products.map((product) => (
              <li key={`p${product.id}`}>
                <Tile
                  name={product.name}
                  price={product.selling_price}
                  note={product.stock === 0 ? "Stok habis" : `Stok ${number(product.stock)} ${product.unit}`}
                  disabled={product.stock === 0}
                  onClick={() => add("product", product.id, product.name, product.stock)}
                />
              </li>
            ))}
          {typeof tab !== "number" &&
            services.map((service) => (
              <li key={`s${service.id}`}>
                <Tile name={service.name} price={service.price} note="Jasa" onClick={() => add("service", service.id, service.name, null)} />
              </li>
            ))}
        </ul>
        {(tab === "services" || products.length === 0) && (typeof tab === "number" || services.length === 0) && (
          <p className="card p-8 text-center text-gray-600">Tidak ada yang cocok.</p>
        )}
        <div className="sticky bottom-3 mt-4 md:hidden">
          <button type="button" className="btn btn-primary w-full shadow-lg" onClick={() => setShowCart(true)}>
            Lihat keranjang ({number(count)}), {rupiah(fromCents(sum.total))}
          </button>
        </div>
      </section>

      <section
        aria-label="Keranjang"
        className={`card flex flex-col md:sticky md:top-18 md:max-h-[calc(100dvh-5.5rem)] xl:top-6 xl:max-h-[calc(100dvh-3rem)] ${showCart ? "" : "hidden md:flex"}`}
      >
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-gray-200 p-2 [scrollbar-width:thin]">
          <button type="button" className="btn btn-ghost md:hidden" onClick={() => setShowCart(false)}>
            Kembali
          </button>
          {carts.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === cart.id}
              className={`btn shrink-0 px-3 ${item.id === cart.id ? "bg-blue-50 text-blue-700" : "text-gray-700 hover:bg-gray-100"}`}
              onClick={() => openCart(item.id)}
            >
              {item.customer?.name ?? `Keranjang ${index + 1}`}
            </button>
          ))}
          <button type="button" className="btn shrink-0 px-2.5" onClick={addCart}>
            <Icon name="plus" />
            <span className="sr-only">Keranjang baru</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2 border-b border-gray-200 px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate">
            {cart.customer ? (
              <>
                <strong>{cart.customer.name}</strong>
                {cart.vehicle && ` (${cart.vehicle.plate})`}
              </>
            ) : (
              <span className="text-gray-600">Pelanggan umum</span>
            )}
          </span>
          <button type="button" className="btn btn-ghost px-3" onClick={() => setDialog("customer")}>
            {cart.customer ? "Ganti" : "Pilih pelanggan"}
          </button>
        </div>

        <ul className="min-h-24 flex-1 divide-y divide-gray-100 overflow-y-auto px-3 [scrollbar-width:thin]">
          {cart.items.length === 0 && <li className="py-10 text-center text-gray-600">Pilih produk atau scan barcode.</li>}
          {lines.map((line) => (
            <li key={`${line.type}${line.id}`} className="py-3">
              <div className="flex justify-between gap-3">
                <span className="font-medium">{line.name}</span>
                <span className="font-medium whitespace-nowrap tabular-nums">
                  {rupiah(fromCents(toCents(line.price) * line.quantity))}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="min-h-10 text-left text-sm text-blue-700 hover:underline"
                  onClick={() => setDialog({ price: line })}
                >
                  {rupiah(line.price)}
                  {line.customPrice !== null && " (nego)"}
                  <span className="sr-only">, ubah harga {line.name}</span>
                </button>
                <span className="flex items-center">
                  <button
                    type="button"
                    className="btn px-2.5 hover:bg-gray-100"
                    onClick={() => (line.quantity > 1 ? change(line, { quantity: line.quantity - 1 }) : remove(line))}
                  >
                    <Icon name={line.quantity > 1 ? "minus" : "trash"} />
                    <span className="sr-only">
                      {line.quantity > 1 ? "Kurangi" : "Hapus"} {line.name}
                    </span>
                  </button>
                  <QuantityInput label={`Jumlah ${line.name}`} value={line.quantity} onChange={(quantity) => change(line, { quantity })} />
                  <button
                    type="button"
                    className="btn px-2.5 hover:bg-gray-100"
                    disabled={line.stock !== null && line.quantity >= line.stock}
                    onClick={() => change(line, { quantity: line.quantity + 1 })}
                  >
                    <Icon name="plus" />
                    <span className="sr-only">Tambah {line.name}</span>
                  </button>
                </span>
              </div>
              {line.stock !== null && line.quantity > line.stock && (
                <p className="text-sm text-red-700">Stok hanya {number(line.stock)}.</p>
              )}
            </li>
          ))}
          {missing.map((item) => (
            <li key={`${item.type}${item.id}`} className="flex items-center justify-between gap-3 py-3 text-sm text-red-700">
              Barang ini sudah tidak dijual.
              <button type="button" className="btn btn-secondary" onClick={() => remove(item)}>
                Hapus
              </button>
            </li>
          ))}
        </ul>

        <div className="space-y-3 border-t border-gray-200 p-3">
          <div className="grid grid-cols-[1fr_6rem] gap-2">
            <Labeled label="Diskon">
              <MoneyInput placeholder="0" value={cart.discount} onChange={(discount) => updateCart(() => ({ discount }))} />
            </Labeled>
            <Labeled label="Pajak %">
              <input
                className="field text-right"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={cart.tax.replace(".", ",")}
                onChange={(event) => {
                  const tax = event.target.value.replace(",", ".");
                  if (/^\d{0,3}(\.\d{0,2})?$/.test(tax)) updateCart(() => ({ tax }));
                }}
              />
            </Labeled>
          </div>
          <dl className="space-y-1 text-sm tabular-nums">
            {(sum.discount > 0 || sum.tax > 0) && (
              <>
                <SumRow label="Subtotal" value={sum.subtotal} />
                <SumRow label="Diskon" value={-sum.discount} />
                <SumRow label="Pajak" value={sum.tax} />
              </>
            )}
            <div className="flex justify-between text-xl font-bold">
              <dt>Total</dt>
              <dd>{rupiah(fromCents(sum.total))}</dd>
            </div>
          </dl>
          {taxTooHigh && <Alert>Pajak maksimal 100%.</Alert>}
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={cart.items.length === 0 && carts.length === 1}
              onClick={() => {
                if (cart.items.length === 0 || window.confirm("Kosongkan keranjang ini?")) removeCart(cart.id);
              }}
            >
              {cart.items.length === 0 ? "Tutup" : "Batalkan"}
            </button>
            <button
              type="button"
              className="btn btn-primary flex-1 text-base"
              disabled={lines.length === 0 || missing.length > 0 || Boolean(short) || taxTooHigh}
              onClick={() => setDialog("payment")}
            >
              Bayar
            </button>
          </div>
        </div>
      </section>

      {dialog === "customer" && <CustomerDialog onClose={() => setDialog(undefined)} />}
      {dialog === "payment" && (
        <PaymentDialog
          total={sum.total}
          lines={lines}
          onClose={() => setDialog(undefined)}
          checkout={{
            checkout_key: cart.id,
            items: cart.items.map((item) => ({
              type: item.type,
              id: item.id,
              quantity: item.quantity,
              custom_price: item.customPrice,
            })),
            customer_id: cart.customer?.id ?? null,
            vehicle_id: cart.vehicle?.id ?? null,
            discount_amount: amount(cart.discount),
            tax_percentage: amount(cart.tax),
            expected_total: fromCents(sum.total),
          }}
        />
      )}
      {typeof dialog === "object" && (
        <PriceDialog
          line={dialog.price}
          onClose={() => setDialog(undefined)}
          onSave={(customPrice) => {
            change(dialog.price, { customPrice });
            setDialog(undefined);
          }}
        />
      )}
    </div>
  );
}

function Tile({
  name,
  price,
  note,
  disabled,
  onClick,
}: {
  name: string;
  price: string;
  note: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="card flex h-full min-h-28 w-full flex-col items-start p-3 text-left hover:border-blue-600 active:bg-blue-50 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-600 disabled:hover:border-gray-200"
    >
      <span className="flex-1 font-medium">{name}</span>
      <span className="mt-2 font-semibold">{rupiah(price)}</span>
      <span className="text-sm text-gray-600">{note}</span>
    </button>
  );
}

function SumRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between text-gray-700">
      <dt>{label}</dt>
      <dd>{rupiah(fromCents(value))}</dd>
    </div>
  );
}

/** Angka boleh dikosongkan saat mengetik; jumlah lama dipakai lagi bila ditinggalkan kosong. */
function QuantityInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string>();
  return (
    <input
      className="field w-16 px-1 text-center"
      inputMode="numeric"
      aria-label={label}
      value={draft ?? value}
      onFocus={(event) => event.target.select()}
      onChange={(event) => {
        const text = event.target.value.replace(/\D/g, "").slice(0, 6);
        setDraft(text);
        if (Number(text) > 0) onChange(Number(text));
      }}
      onBlur={() => setDraft(undefined)}
    />
  );
}
