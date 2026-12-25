"use client";

import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { amount, MoneyInput } from "@/components/money-input";
import { Alert, Labeled } from "@/components/ui";
import { rupiah } from "@/lib/format";
import type { Line } from "./pos";

export function PriceDialog({
  line,
  onClose,
  onSave,
}: {
  line: Line;
  onClose: () => void;
  onSave: (price: string | null) => void;
}) {
  const [price, setPrice] = useState(line.price);
  const cost = Number(line.cost ?? 0);
  const value = Number(price);

  return (
    <Dialog title={`Harga ${line.name}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSave(value === Number(line.normalPrice) ? null : amount(price));
        }}
      >
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-gray-600">Harga normal</dt>
            <dd className="text-base font-semibold">{rupiah(line.normalPrice)}</dd>
          </div>
          {line.cost !== null && (
            <div>
              <dt className="text-gray-600">Harga beli</dt>
              <dd className="text-base font-semibold">{rupiah(line.cost)}</dd>
            </div>
          )}
        </dl>
        <Labeled label="Harga untuk transaksi ini">
          <MoneyInput required data-autofocus value={price} onChange={setPrice} />
        </Labeled>
        {cost > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Harga beli ditambah">
            {[10, 20, 30, 40, 50].map((percent) => (
              <button
                key={percent}
                type="button"
                className="btn btn-secondary px-3"
                onClick={() => setPrice(String(Math.round(cost * (1 + percent / 100))))}
              >
                +{percent}%
              </button>
            ))}
          </div>
        )}
        {cost > 0 && value >= cost && (
          <p className="text-sm text-gray-600">
            Untung {rupiah(value - cost)} per {line.unit}, atau {Math.round(((value - cost) / cost) * 100)}% dari harga beli.
          </p>
        )}
        {cost > 0 && value < cost && <Alert tone="warning">Harga ini di bawah harga beli. Transaksi akan rugi.</Alert>}
        <div className="flex gap-2">
          {line.customPrice !== null && (
            <button type="button" className="btn btn-secondary" onClick={() => onSave(null)}>
              Harga normal
            </button>
          )}
          <button className="btn btn-primary flex-1">Pakai harga ini</button>
        </div>
      </form>
    </Dialog>
  );
}
