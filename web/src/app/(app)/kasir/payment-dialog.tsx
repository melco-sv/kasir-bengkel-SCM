"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { amount, MoneyInput } from "@/components/money-input";
import { Alert, Labeled } from "@/components/ui";
import { removeCart } from "@/lib/carts";
import { number, paymentLabels, rupiah } from "@/lib/format";
import { fromCents, toCents } from "@/lib/money";
import { errorMessage, RequestError, send } from "@/lib/send";
import type { Line } from "./pos";

/** Uang pas, lalu pembulatan ke pecahan yang biasa diberikan pelanggan. */
function quickAmounts(total: number) {
  const rounded = [5_000, 10_000, 20_000, 50_000, 100_000].map((note) => {
    const step = note * 100;
    return Math.ceil(total / step) * step;
  });
  return [...new Set([total, ...rounded])].sort((a, b) => a - b).slice(0, 5);
}

export function PaymentDialog({
  total,
  lines,
  checkout,
  onClose,
}: {
  total: number;
  lines: Line[];
  checkout: { checkout_key: string } & Record<string, unknown>;
  onClose: () => void;
}) {
  const router = useRouter();
  const [method, setMethod] = useState("cash");
  const [paid, setPaid] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const isCash = method === "cash";
  const change = toCents(paid || 0) - total;

  async function pay() {
    setPending(true);
    setError(undefined);
    try {
      const { status, data } = await send<{ id: number }>("POST", "/sales", {
        ...checkout,
        payment_method: method,
        amount_paid: isCash ? amount(paid) : "0",
      });
      // Pindah dulu, baru kosongkan keranjang, supaya layar kasir tidak berkedip kosong.
      router.push(`/struk/${data.id}?${status === 200 ? "ulang" : "baru"}=1`);
      removeCart(checkout.checkout_key);
    } catch (problem) {
      const status = problem instanceof RequestError ? problem.status : 0;
      setError(
        status === 0 || status >= 500
          ? "Tidak ada jawaban dari server. Tekan tombol bayar lagi; transaksi tidak akan tercatat dua kali."
          : errorMessage(problem),
      );
      // Harga atau stok berubah: muat ulang supaya keranjang memakai angka terbaru.
      if (status === 409 || status === 422) router.refresh();
      setPending(false);
    }
  }

  return (
    <Dialog title="Pembayaran" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending) void pay();
        }}
      >
        <div className="rounded-xl bg-gray-50 p-4 text-center">
          <p className="text-sm text-gray-600">
            Total {number(lines.reduce((sum, line) => sum + line.quantity, 0))} barang dan jasa
          </p>
          <p className="text-3xl font-bold">{rupiah(fromCents(total))}</p>
        </div>
        <fieldset className="grid grid-cols-3 gap-2">
          <legend className="sr-only">Cara bayar</legend>
          {Object.entries(paymentLabels).map(([value, label]) => (
            <label key={value} className="btn btn-secondary has-checked:border-blue-600 has-checked:bg-blue-50 has-checked:text-blue-700">
              <input type="radio" name="method" className="sr-only" checked={method === value} onChange={() => setMethod(value)} />
              {label}
            </label>
          ))}
        </fieldset>
        {isCash && (
          <>
            <Labeled label="Uang diterima">
              <MoneyInput data-autofocus required className="text-xl font-semibold" value={paid} onChange={setPaid} />
            </Labeled>
            <div className="flex flex-wrap gap-2">
              {quickAmounts(total).map((value) => (
                <button key={value} type="button" className="btn btn-secondary px-3" onClick={() => setPaid(fromCents(value))}>
                  {value === total ? "Uang pas" : rupiah(fromCents(value))}
                </button>
              ))}
            </div>
            {paid !== "" && (
              <p className={`flex justify-between text-lg font-semibold ${change < 0 ? "text-red-700" : ""}`}>
                <span>{change < 0 ? "Kurang" : "Kembalian"}</span>
                <span>{rupiah(fromCents(Math.abs(change)))}</span>
              </p>
            )}
          </>
        )}
        {error && <Alert>{error}</Alert>}
        <button className="btn btn-primary w-full text-base" disabled={pending || (isCash && (paid === "" || change < 0))}>
          {pending ? "Memproses…" : `Selesaikan pembayaran ${paymentLabels[method]}`}
        </button>
      </form>
    </Dialog>
  );
}
