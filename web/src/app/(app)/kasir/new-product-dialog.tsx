"use client";

import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { WheelSpinner } from "@/components/icons";
import { amount, MoneyInput } from "@/components/money-input";
import { Alert, Labeled } from "@/components/ui";
import { errorMessage, send } from "@/lib/send";
import type { CatalogProduct, Category } from "@/lib/types";

export type NewProduct = { name?: string; code?: string };

/** Alat scan mengirim kode tanpa spasi yang berisi angka; selain itu dianggap nama barang. */
export function guess(text: string): NewProduct {
  const value = text.trim();
  return /\d/.test(value) && !/\s/.test(value) ? { code: value } : { name: value };
}

/** Barang yang lupa diinput: cukup nama, harga, dan jumlah. Sisanya dilengkapi di menu Produk. */
export function NewProductDialog({
  initial,
  categories,
  categoryId,
  onClose,
  onAdded,
}: {
  initial: NewProduct;
  categories: Category[];
  categoryId?: number;
  onClose: () => void;
  onAdded: (product: CatalogProduct) => void;
}) {
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function save(form: FormData) {
    setPending(true);
    setError(undefined);
    try {
      const { data } = await send<CatalogProduct>("POST", "/products/quick", {
        name: form.get("name"),
        selling_price: amount(price),
        stock: Number(form.get("stock")),
        code: form.get("code"),
        category_id: Number(form.get("category_id")) || null,
      });
      onAdded(data);
    } catch (problem) {
      setError(errorMessage(problem));
      setPending(false);
    }
  }

  return (
    <Dialog title="Barang baru" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save(new FormData(event.currentTarget));
        }}
      >
        <Labeled label="Nama barang">
          <input
            className="field"
            name="name"
            required
            maxLength={255}
            autoComplete="off"
            data-autofocus={initial.name ? undefined : ""}
            defaultValue={initial.name}
          />
        </Labeled>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Labeled label="Harga jual">
            <MoneyInput required data-autofocus={initial.name ? "" : undefined} value={price} onChange={setPrice} />
          </Labeled>
          <Labeled label="Stok di toko">
            <input
              className="field text-center"
              type="number"
              inputMode="numeric"
              name="stock"
              min={1}
              step={1}
              required
              defaultValue={1}
              onFocus={(event) => event.target.select()}
            />
          </Labeled>
        </div>
        <p className="-mt-2 text-sm text-muted">
          Stok termasuk yang akan dijual sekarang. Kalau belum sempat dihitung, isi jumlah yang dibeli pelanggan.
        </p>
        <Labeled label="Kode atau barcode (boleh kosong)">
          <input
            className="field"
            name="code"
            maxLength={100}
            autoComplete="off"
            defaultValue={initial.code}
            onKeyDown={(event) => {
              // Alat scan menekan Enter; formulir belum tentu sudah lengkap.
              if (event.key === "Enter") event.preventDefault();
            }}
          />
        </Labeled>
        <Labeled label="Kategori (boleh kosong)">
          <select className="field" name="category_id" defaultValue={categoryId ?? ""}>
            <option value="">Belum tahu</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Labeled>
        {error && <Alert>{error}</Alert>}
        <button className="btn btn-primary min-h-13 w-full text-lg" disabled={pending}>
          {pending && <WheelSpinner />}
          {pending ? "Menyimpan…" : "Simpan dan masukkan keranjang"}
        </button>
      </form>
    </Dialog>
  );
}
