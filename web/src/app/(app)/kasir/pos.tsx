"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flyToTotal } from "@/components/fly";
import { Icon, WheelSpinner, type IconName } from "@/components/icons";
import { amount, MoneyInput } from "@/components/money-input";
import { Rolling } from "@/components/rolling";
import { Alert, Labeled } from "@/components/ui";
import { addCart, openCart, removeCart, updateCart, useCarts, type CartItem } from "@/lib/carts";
import { number, rupiah } from "@/lib/format";
import { fromCents, toCents, totals } from "@/lib/money";
import { usePhotoMode } from "@/lib/photo-mode";
import { findByCode, matches } from "@/lib/scan";
import type { Catalog, CatalogProduct } from "@/lib/types";
import { CustomerDialog } from "./customer-dialog";
import { guess, NewProductDialog, type NewProduct } from "./new-product-dialog";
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
  /** Teks yang dicari atau di-scan tetapi tidak ada di data produk. */
  const [unknown, setUnknown] = useState<string>();
  /** Barang yang baru ditambahkan, dipakai sampai katalog dari server ikut diperbarui. */
  const [added, setAdded] = useState<CatalogProduct[]>([]);
  const [photos, setPhotos] = usePhotoMode();
  const [showCart, setShowCart] = useState(false);
  const [dialog, setDialog] = useState<"customer" | "payment" | { price: Line } | { create: NewProduct }>();

  useEffect(() => {
    // Di laptop, scan langsung masuk ke pencarian walaupun kursor sedang di luar isian.
    function onKeyDown(event: KeyboardEvent) {
      // Tombol yang baru ditekan masih terfokus; tanpa ini Enter dari scanner menekannya lagi.
      const typing = document.activeElement?.matches("input, textarea, select") || document.querySelector("dialog[open]");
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

  const allProducts = [
    ...catalog.products,
    ...added.filter((product) => !catalog.products.some((known) => known.id === product.id)),
  ];
  const lines: Line[] = [];
  const missing: CartItem[] = [];
  for (const item of cart.items) {
    if (item.type === "product") {
      const product = allProducts.find((candidate) => candidate.id === item.id);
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

  const products = allProducts.filter(
    (product) => (typeof tab !== "number" || product.category_id === tab) && matches(product, text),
  );
  const services = catalog.services.filter((service) => service.name.toLowerCase().includes(text.trim().toLowerCase()));

  const inCart = (type: CartItem["type"], id: number) =>
    cart.items.find((item) => item.type === type && item.id === id)?.quantity ?? 0;

  function add(type: CartItem["type"], id: number, name: string, stock: number | null, source: Element | null) {
    if (stock !== null && inCart(type, id) >= stock) {
      setNotice(stock === 0 ? `Stok ${name} habis.` : `Stok ${name} hanya ${stock}.`);
      return;
    }
    setNotice(undefined);
    setUnknown(undefined);
    updateCart(({ items }) => ({
      items: items.some((item) => item.type === type && item.id === id)
        ? items.map((item) => (item.type === type && item.id === id ? { ...item, quantity: item.quantity + 1 } : item))
        : [...items, { type, id, quantity: 1, customPrice: null }],
    }));
    if (source) flyToTotal(source);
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
    const product = findByCode(allProducts, code) ?? (products.length === 1 ? products[0] : undefined);
    if (product) {
      add("product", product.id, product.name, product.stock, search.current);
      setText("");
    } else if (products.length === 0 && services.length === 0) {
      setNotice(undefined);
      setUnknown(code);
      setText("");
    }
  }

  if (!ready) return (
    <p className="flex items-center justify-center gap-3 p-8 text-muted">
      <WheelSpinner />
      Menyiapkan kasir…
    </p>
  );

  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_21rem] lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section className={showCart ? "hidden md:block" : ""}>
        <h1 className="sr-only">Kasir</h1>
        <div className="mb-3 flex gap-2">
          <input
            ref={search}
            className="field min-h-12 text-lg"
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
          <button type="button" className="btn btn-secondary shrink-0" onClick={() => setDialog({ create: guess(text) })}>
            <Icon name="plus" />
            Barang baru
          </button>
        </div>
        <div className="mb-3 flex items-start gap-3">
          <div className="flex flex-1 flex-wrap gap-2" role="group" aria-label="Kategori">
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
          <button
            type="button"
            role="switch"
            aria-checked={photos}
            className="group btn shrink-0 px-2 text-soft hover:text-ink"
            onClick={() => setPhotos(!photos)}
          >
            Foto
            <span className="flex h-6 w-11 items-center rounded-full border border-edge bg-ground px-0.5 transition-colors group-aria-checked:border-lamp group-aria-checked:bg-lamp">
              <span className="size-4.5 rounded-full bg-soft transition-transform group-aria-checked:translate-x-5 group-aria-checked:bg-lamp-ink" />
            </span>
          </button>
        </div>
        {unknown && (
          <div className="notice-in mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-lamp/40 bg-lamp/12 px-3 py-2" role="status">
            <p className="min-w-0 flex-1 text-sm font-medium break-words text-lamp">“{unknown}” belum ada di data produk.</p>
            <button type="button" className="btn btn-primary" onClick={() => setDialog({ create: guess(unknown) })}>
              Tambahkan barang ini
            </button>
          </div>
        )}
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
                  quantity={inCart("product", product.id)}
                  photo={photos && <Photo key={product.image} image={product.image} icon="box" />}
                  onClick={(source) => add("product", product.id, product.name, product.stock, source)}
                />
              </li>
            ))}
          {typeof tab !== "number" &&
            services.map((service) => (
              <li key={`s${service.id}`}>
                <Tile
                  name={service.name}
                  price={service.price}
                  note="Jasa"
                  quantity={inCart("service", service.id)}
                  photo={photos && <Photo image={null} icon="wrench" />}
                  onClick={(source) => add("service", service.id, service.name, null, source)}
                />
              </li>
            ))}
        </ul>
        {(tab === "services" || products.length === 0) && (typeof tab === "number" || services.length === 0) && (
          <div className="card grid justify-items-center gap-4 p-8 text-center text-muted">
            <p>Tidak ada yang cocok.</p>
            {text.trim() && tab !== "services" && (
              <button type="button" className="btn btn-primary" onClick={() => setDialog({ create: guess(text) })}>
                Tambahkan “{text.trim()}”
              </button>
            )}
          </div>
        )}
        <div className="sticky bottom-3 mt-4 md:hidden">
          <button type="button" className="btn btn-primary w-full shadow-lg" onClick={() => setShowCart(true)}>
            Lihat keranjang ({number(count)})
            <span data-cart-total className="ml-auto text-base">
              <Rolling value={rupiah(fromCents(sum.total))} />
            </span>
          </button>
        </div>
      </section>

      <section
        aria-label="Keranjang"
        className={`card flex flex-col md:sticky md:top-18 md:max-h-[calc(100dvh-5.5rem)] xl:top-6 xl:max-h-[calc(100dvh-3rem)] ${showCart ? "" : "hidden md:flex"}`}
      >
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line p-2 [scrollbar-width:thin]">
          <button type="button" className="btn btn-ghost md:hidden" onClick={() => setShowCart(false)}>
            Kembali
          </button>
          {carts.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === cart.id}
              className={`btn shrink-0 px-3 ${item.id === cart.id ? "bg-raised text-lamp" : "text-soft hover:bg-raised/60"}`}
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

        <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate">
            {cart.customer ? (
              <>
                <strong>{cart.customer.name}</strong>
                {cart.vehicle && ` (${cart.vehicle.plate})`}
              </>
            ) : (
              <span className="text-muted">Pelanggan umum</span>
            )}
          </span>
          <button type="button" className="btn btn-ghost px-3" onClick={() => setDialog("customer")}>
            {cart.customer ? "Ganti" : "Pilih pelanggan"}
          </button>
        </div>

        <ul className="min-h-24 flex-1 divide-y divide-line overflow-y-auto px-3 [scrollbar-width:thin]">
          {cart.items.length === 0 && <li className="py-10 text-center text-muted">Pilih produk atau scan barcode.</li>}
          {lines.map((line) => (
            <li key={`${line.type}${line.id}`} className="line-in py-3">
              <div className="flex justify-between gap-3">
                <span className="font-medium">{line.name}</span>
                <span className="font-medium whitespace-nowrap tabular-nums">
                  {rupiah(fromCents(toCents(line.price) * line.quantity))}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="min-h-10 text-left text-sm text-beam hover:underline"
                  onClick={() => setDialog({ price: line })}
                >
                  {rupiah(line.price)}
                  {line.customPrice !== null && " (nego)"}
                  <span className="sr-only">, ubah harga {line.name}</span>
                </button>
                <span className="flex items-center">
                  <button
                    type="button"
                    className="btn px-2.5 hover:bg-raised"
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
                    className="btn px-2.5 hover:bg-raised"
                    disabled={line.stock !== null && line.quantity >= line.stock}
                    onClick={() => change(line, { quantity: line.quantity + 1 })}
                  >
                    <Icon name="plus" />
                    <span className="sr-only">Tambah {line.name}</span>
                  </button>
                </span>
              </div>
              {line.stock !== null && line.quantity > line.stock && (
                <p className="text-sm text-oil">Stok hanya {number(line.stock)}.</p>
              )}
            </li>
          ))}
          {missing.map((item) => (
            <li key={`${item.type}${item.id}`} className="flex items-center justify-between gap-3 py-3 text-sm text-oil">
              Barang ini sudah tidak dijual.
              <button type="button" className="btn btn-secondary" onClick={() => remove(item)}>
                Hapus
              </button>
            </li>
          ))}
        </ul>

        <div className="space-y-3 border-t border-line p-3">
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
            <div className="flex items-baseline justify-between gap-3 font-bold">
              <dt className="text-xl">Total</dt>
              <dd data-cart-total className="text-3xl tracking-tight [font-stretch:108%]">
                <Rolling value={rupiah(fromCents(sum.total))} />
              </dd>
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
              className="btn btn-primary min-h-13 flex-1 text-lg"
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
      {typeof dialog === "object" && "create" in dialog && (
        <NewProductDialog
          initial={dialog.create}
          categories={catalog.categories}
          categoryId={typeof tab === "number" ? tab : undefined}
          onClose={() => setDialog(undefined)}
          onAdded={(product) => {
            setAdded((previous) => [...previous, product]);
            add("product", product.id, product.name, product.stock, search.current);
            setText("");
            setDialog(undefined);
            router.refresh();
          }}
        />
      )}
      {typeof dialog === "object" && "price" in dialog && (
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
  quantity,
  photo,
  onClick,
}: {
  name: string;
  price: string;
  note: string;
  disabled?: boolean;
  /** Jumlah yang sudah ada di keranjang. */
  quantity: number;
  photo: ReactNode;
  onClick: (source: Element) => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => onClick(event.currentTarget)}
      className={`tile card flex h-full min-h-30 w-full flex-col items-start p-3 text-left disabled:cursor-not-allowed disabled:bg-ground disabled:text-muted disabled:[&_img]:opacity-40 ${
        quantity > 0 ? "border-lamp/60" : ""
      }`}
    >
      {photo}
      <span className="flex w-full flex-1 items-start justify-between gap-2">
        <span className="min-w-0 font-medium">{name}</span>
        {quantity > 0 && (
          <span key={quantity} className="count-in shrink-0 rounded bg-lamp px-1.5 text-sm font-bold text-lamp-ink tabular-nums">
            {number(quantity)}
            <span className="sr-only"> di keranjang</span>
          </span>
        )}
      </span>
      <span className="mt-2 text-lg font-semibold tabular-nums">{rupiah(price)}</span>
      <span className="text-sm text-muted">{note}</span>
    </button>
  );
}

/** Foto produk, atau gambar pengganti bila fotonya belum ada atau tidak bisa dibuka. */
function Photo({ image, icon }: { image: string | null; icon: IconName }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="relative mb-2 grid aspect-4/3 w-full place-items-center overflow-hidden rounded-lg bg-raised text-edge">
      {image && !broken ? (
        // Namanya sudah tertulis di bawah foto, jadi tidak dibacakan dua kali.
        <Image
          unoptimized
          src={`/api/images/${image}`}
          alt=""
          fill
          className="object-contain"
          onError={() => setBroken(true)}
        />
      ) : (
        <Icon name={icon} className="size-10" />
      )}
    </span>
  );
}

function SumRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between text-soft">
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
