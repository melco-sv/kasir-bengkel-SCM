"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { Alert, Labeled } from "@/components/ui";
import { number, paymentLabels, rupiah } from "@/lib/format";
import { newId } from "@/lib/id";
import { errorMessage, send } from "@/lib/send";
import type { SaleDetail } from "@/lib/types";

export function ReturnButton({ sale }: { sale: SaleDetail }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        Retur barang
      </button>
      {open && <ReturnDialog sale={sale} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReturnDialog({ sale, onClose }: { sale: SaleDetail; onClose: () => void }) {
  const router = useRouter();
  const [requestKey] = useState(newId);
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [damaged, setDamaged] = useState<Record<number, boolean>>({});
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState("cash");
  /** Uang kembali dari server; dikosongkan setiap kali pilihan barang berubah. */
  const [total, setTotal] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const items = sale.items.filter((item) => item.returned < item.quantity);
  const chosen = items
    .filter((item) => quantities[item.id] > 0)
    .map((item) => ({ sale_item_id: item.id, quantity: quantities[item.id], restock: !damaged[item.id] }));

  function choose(id: number, quantity: number) {
    setQuantities({ ...quantities, [id]: quantity });
    setTotal(undefined);
    setError(undefined);
  }

  async function submit() {
    setPending(true);
    setError(undefined);
    try {
      const { data } = await send<{ total: string }>("POST", `/sales/${sale.id}/returns`, {
        request_key: requestKey,
        items: chosen,
        reason,
        refund_method: method,
        expected_total: total ?? null,
      });
      if (total === undefined) {
        setTotal(data.total);
      } else {
        onClose();
        router.refresh();
      }
    } catch (problem) {
      setTotal(undefined);
      setError(errorMessage(problem));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title={`Retur ${sale.invoice_number}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <ul className="divide-y divide-line border-y border-line">
          {items.map((item) => {
            const left = item.quantity - item.returned;
            return (
              <li key={item.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{item.item_name}</span>
                    <span className="text-sm text-muted">
                      {rupiah(item.unit_price)}, bisa diretur {number(left)}
                    </span>
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={left}
                    className="field w-24 shrink-0 text-right"
                    aria-label={`Jumlah retur ${item.item_name}`}
                    placeholder="0"
                    value={quantities[item.id] || ""}
                    onChange={(event) => choose(item.id, Math.floor(Number(event.target.value)))}
                  />
                </div>
                {item.item_type === "product" && quantities[item.id] > 0 && (
                  <label className="mt-1 flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={damaged[item.id] ?? false}
                      onChange={(event) => setDamaged({ ...damaged, [item.id]: event.target.checked })}
                    />
                    Barang rusak, jangan masukkan ke stok
                  </label>
                )}
              </li>
            );
          })}
        </ul>
        <Labeled label="Alasan">
          <input
            className="field"
            required
            maxLength={500}
            autoComplete="off"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Labeled>
        <Labeled label="Uang dikembalikan lewat">
          <select className="field" value={method} onChange={(event) => setMethod(event.target.value)}>
            {Object.entries(paymentLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Labeled>
        {error && <Alert>{error}</Alert>}
        {total !== undefined && (
          <p role="status" className="flex items-baseline justify-between gap-3 rounded-xl bg-raised px-4 py-3">
            Kembalikan ke pelanggan
            <strong className="text-xl whitespace-nowrap">{rupiah(total)}</strong>
          </p>
        )}
        <button className="btn btn-primary w-full" disabled={pending || chosen.length === 0}>
          {pending ? "Memproses…" : total === undefined ? "Hitung uang kembali" : "Simpan retur"}
        </button>
      </form>
    </Dialog>
  );
}
