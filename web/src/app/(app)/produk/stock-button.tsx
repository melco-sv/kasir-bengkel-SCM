"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { Alert, Labeled } from "@/components/ui";
import { number } from "@/lib/format";
import { errorMessage, send } from "@/lib/send";
import type { Product } from "@/lib/types";

/** Menambah stok atau menyamakannya dengan hasil hitung di rak. */
export function StockButton({
  product,
  variant = "secondary",
}: {
  product: Pick<Product, "id" | "name" | "stock" | "unit">;
  variant?: "secondary" | "ghost";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"add" | "set">("add");
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const result = mode === "add" ? product.stock + Number(quantity) : Number(quantity);

  async function save() {
    setPending(true);
    setError(undefined);
    try {
      await send("POST", `/products/${product.id}/stock`, { mode, quantity: Number(quantity) });
      setOpen(false);
      setQuantity("");
      router.refresh();
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button type="button" className={`btn btn-${variant}`} onClick={() => setOpen(true)}>
        Ubah stok
      </button>
      {open && (
        <Dialog title={`Stok ${product.name}`} onClose={() => setOpen(false)}>
          <form
            className="space-y-4 text-left whitespace-normal"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <p>
              Stok di sistem: <strong>{number(product.stock)}</strong> {product.unit}
            </p>
            <fieldset className="grid grid-cols-2 gap-2">
              <legend className="sr-only">Cara mengubah stok</legend>
              {(["add", "set"] as const).map((value) => (
                <label key={value} className="btn btn-secondary has-checked:border-lamp has-checked:bg-lamp/15 has-checked:text-lamp">
                  <input
                    type="radio"
                    name="mode"
                    className="sr-only"
                    checked={mode === value}
                    onChange={() => setMode(value)}
                  />
                  {value === "add" ? "Tambah" : "Samakan"}
                </label>
              ))}
            </fieldset>
            <Labeled label={mode === "add" ? "Jumlah yang ditambahkan" : "Jumlah sebenarnya di rak"}>
              <input
                className="field"
                type="number"
                inputMode="numeric"
                min={mode === "add" ? 1 : 0}
                step={1}
                required
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </Labeled>
            {quantity !== "" && (
              <p>
                Stok menjadi <strong>{number(result)}</strong> {product.unit}
              </p>
            )}
            <p className="text-sm text-muted">Untuk barang yang dibeli dari supplier, catat lewat menu Pembelian.</p>
            {error && <Alert>{error}</Alert>}
            <button className="btn btn-primary w-full" disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan stok"}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
