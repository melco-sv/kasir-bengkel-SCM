"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { amount, MoneyInput } from "@/components/money-input";
import { Alert, Labeled } from "@/components/ui";
import { errorMessage, send } from "@/lib/send";
import type { Category, ProductDetail } from "@/lib/types";
import { hasUnknownCost } from "./cost";

export function ProductForm({ categories, product }: { categories: Category[]; product?: ProductDetail }) {
  const router = useRouter();
  const [purchasePrice, setPurchasePrice] = useState(product && !hasUnknownCost(product) ? product.purchase_price : "");
  const [sellingPrice, setSellingPrice] = useState(product?.selling_price ?? "");
  const [barcodes, setBarcodes] = useState(product?.barcodes ?? []);
  const [barcode, setBarcode] = useState("");
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string }>();
  const [pending, setPending] = useState(false);
  // Kategori sementara dari kasir tidak ada di pilihan, jadi harus dipilih yang sebenarnya.
  const hasCategory = categories.some((category) => category.id === product?.category_id);
  const belowCost = sellingPrice !== "" && Number(sellingPrice) < Number(purchasePrice);

  function addBarcode() {
    const code = barcode.trim();
    if (code && !barcodes.includes(code)) setBarcodes([...barcodes, code]);
    setBarcode("");
  }

  async function submit(form: FormData) {
    const pendingCode = barcode.trim();
    const body = {
      category_id: Number(form.get("category_id")),
      code: form.get("code"),
      name: form.get("name"),
      unit: form.get("unit"),
      purchase_price: amount(purchasePrice),
      selling_price: amount(sellingPrice),
      minimum_stock: Number(form.get("minimum_stock")),
      is_active: form.has("is_active"),
      stock: Number(form.get("stock") ?? 0),
      barcodes: pendingCode ? [...barcodes, pendingCode] : barcodes,
    };
    setPending(true);
    setMessage(undefined);
    try {
      if (product) {
        await send("PUT", `/products/${product.id}`, body);
        if (product.is_incomplete) {
          router.push("/produk/lengkapi");
          router.refresh();
          return;
        }
        setBarcodes([...new Set(body.barcodes)]);
        setBarcode("");
        setMessage({ tone: "success", text: "Perubahan tersimpan." });
        router.refresh();
      } else {
        const { data } = await send<{ id: number }>("POST", "/products", body);
        router.push(`/produk/${data.id}`);
      }
    } catch (problem) {
      setMessage({ tone: "error", text: errorMessage(problem) });
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
      className="card grid gap-4 p-5 sm:grid-cols-2"
    >
      <Labeled label="Nama produk" className="sm:col-span-2">
        <input className="field" name="name" required maxLength={255} defaultValue={product?.name} />
      </Labeled>
      <Labeled label="Kode atau barcode utama">
        <input
          className="field"
          name="code"
          required
          maxLength={100}
          autoComplete="off"
          defaultValue={product?.code}
          onKeyDown={(event) => {
            // Alat scan menekan Enter; formulir belum tentu sudah lengkap.
            if (event.key === "Enter") event.preventDefault();
          }}
        />
      </Labeled>
      <Labeled label="Kategori">
        <select className="field" name="category_id" required defaultValue={hasCategory ? product?.category_id : ""}>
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
      <Labeled label="Harga beli">
        <MoneyInput value={purchasePrice} onChange={setPurchasePrice} required />
      </Labeled>
      <Labeled label="Harga jual">
        <MoneyInput value={sellingPrice} onChange={setSellingPrice} required />
      </Labeled>
      {belowCost && (
        <div className="sm:col-span-2">
          <Alert tone="warning">Harga jual lebih rendah dari harga beli.</Alert>
        </div>
      )}
      <Labeled label="Satuan">
        <input className="field" name="unit" required maxLength={50} defaultValue={product?.unit ?? "pcs"} />
      </Labeled>
      <Labeled label="Stok minimum">
        <input className="field" type="number" name="minimum_stock" min={0} required defaultValue={product?.minimum_stock ?? 5} />
      </Labeled>
      {!product && (
        <Labeled label="Stok awal">
          <input className="field" type="number" name="stock" min={0} required defaultValue={0} />
        </Labeled>
      )}
      <div className="sm:col-span-2">
        <Labeled label="Barcode tambahan (boleh kosong)">
          <span className="flex gap-2">
            <input
              className="field"
              value={barcode}
              maxLength={100}
              autoComplete="off"
              placeholder="Scan atau ketik barcode"
              onChange={(event) => setBarcode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addBarcode();
                }
              }}
            />
            <button type="button" className="btn btn-secondary" onClick={addBarcode}>
              Tambah
            </button>
          </span>
        </Labeled>
        {barcodes.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {barcodes.map((code) => (
              <li key={code} className="flex items-center rounded-lg bg-raised pl-3 text-sm">
                {code}
                <button
                  type="button"
                  className="grid size-10 place-items-center text-muted hover:text-oil"
                  onClick={() => setBarcodes(barcodes.filter((item) => item !== code))}
                >
                  <Icon name="close" className="size-4" />
                  <span className="sr-only">Lepas barcode {code}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-3 font-medium sm:col-span-2">
        <input type="checkbox" name="is_active" className="size-5" defaultChecked={product?.is_active ?? true} />
        Tampilkan di kasir
      </label>
      <div className="space-y-3 sm:col-span-2">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <button className="btn btn-primary w-full sm:w-auto" disabled={pending}>
          {pending ? "Menyimpan…" : product?.is_incomplete ? "Simpan dan tandai lengkap" : product ? "Simpan perubahan" : "Simpan produk"}
        </button>
      </div>
    </form>
  );
}
