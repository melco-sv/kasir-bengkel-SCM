import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, number, paymentLabels, rupiah } from "@/lib/format";
import { fromCents, toCents } from "@/lib/money";
import type { PrinterConfig, SaleDetail } from "@/lib/types";
import { CancelButton } from "./cancel-button";
import { PrintButton } from "./print-button";
import { ReturnButton } from "./return-button";

export const metadata: Metadata = { title: "Struk" };

export default async function ReceiptPage(props: PageProps<"/struk/[id]">) {
  const [{ id }, query] = await Promise.all([props.params, props.searchParams]);
  const [sale, printer] = await Promise.all([
    api<SaleDetail>(`/sales/${encodeURIComponent(id)}`),
    api<PrinterConfig | null>("/printer"),
  ]);
  const hasTax = Number(sale.tax_amount) > 0;
  const cancelled = sale.status === "cancelled";
  const refunded = sale.returns.reduce((sum, item) => sum + toCents(item.total), 0);

  return (
    <div className="mx-auto max-w-sm print:mx-0 print:max-w-[74mm]">
      <h1 className="sr-only">Struk {sale.invoice_number}</h1>
      <div className="mb-4 space-y-3 print:hidden">
        {query.baru && <Alert tone="success">Transaksi berhasil disimpan.</Alert>}
        {query.ulang && (
          <Alert tone="warning">
            Keranjang ini sudah pernah dibayar, jadi tidak dicatat lagi. Cocokkan isi struk dengan barang yang dibawa
            pelanggan.
          </Alert>
        )}
        {cancelled && (
          <Alert>
            Dibatalkan{sale.cancelled_at && ` ${dateTime(sale.cancelled_at)}`}
            {sale.cancelled_by && ` oleh ${sale.cancelled_by}`}
            {sale.cancel_reason && `. Alasan: ${sale.cancel_reason}`}
          </Alert>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Link href="/kasir" className="btn btn-secondary">
            Transaksi baru
          </Link>
          <PrintButton saleId={sale.id} direct={printer !== null} auto={Boolean(query.baru && printer?.auto_print)} />
          {sale.can_return && <ReturnButton sale={sale} />}
          {sale.can_cancel && <CancelButton sale={sale} />}
        </div>
      </div>

      {/* Celah printer; kertas keluar dari baliknya setelah transaksi baru. */}
      <div aria-hidden="true" className="relative z-10 h-3 rounded-full border border-edge bg-[#050608] print:hidden" />
      <div className="-mt-1.5 overflow-hidden px-2 pb-6 print:m-0 print:overflow-visible print:p-0">
      <article
        className={`paper rounded-b-sm p-5 pt-7 text-sm shadow-[0_18px_30px_-14px_rgb(0_0_0/0.8)] print:p-0 print:text-xs print:text-black print:shadow-none ${
          query.baru ? "paper-feed" : ""
        }`}
      >
        <header className="border-b border-dashed border-line pb-3 text-center">
          <p className="text-base font-bold">SINAR CAHAYA MOTOR</p>
          <p>Bengkel & Spare Part Kendaraan</p>
          {cancelled && <p className="mt-2 border border-current py-1 font-bold">DIBATALKAN</p>}
        </header>
        <dl className="border-b border-dashed border-line py-3">
          <Row label="Invoice" value={sale.invoice_number} />
          <Row label="Waktu" value={dateTime(sale.date)} />
          <Row label="Pelanggan" value={sale.customer ?? "Umum"} />
          {sale.vehicle && <Row label="Kendaraan" value={sale.vehicle} />}
        </dl>
        <ul className="space-y-2 border-b border-dashed border-line py-3">
          {sale.items.map((item) => (
            <li key={item.id}>
              <span className="font-medium">{item.item_name}</span>
              <span className="flex justify-between gap-3 tabular-nums">
                <span>
                  {number(item.quantity)} x {rupiah(item.unit_price)}
                </span>
                <span>{rupiah(item.subtotal)}</span>
              </span>
            </li>
          ))}
        </ul>
        <dl className="border-b border-dashed border-line py-3 tabular-nums">
          <Row label="Subtotal" value={rupiah(sale.subtotal)} />
          {Number(sale.discount_amount) > 0 && <Row label="Diskon" value={`-${rupiah(sale.discount_amount)}`} />}
          {hasTax && <Row label={`Pajak ${Number(sale.tax_percentage).toLocaleString("id-ID")}%`} value={rupiah(sale.tax_amount)} />}
          <div className="flex justify-between py-1 text-base font-bold">
            <dt>TOTAL</dt>
            <dd>{rupiah(sale.total)}</dd>
          </div>
          <Row
            label={`Dibayar (${paymentLabels[sale.payment_method] ?? sale.payment_method})`}
            value={rupiah(sale.amount_paid)}
          />
          {Number(sale.change_amount) > 0 && <Row label="Kembalian" value={rupiah(sale.change_amount)} />}
        </dl>
        {sale.returns.map((item) => (
          <section key={item.id} className="border-b border-dashed border-line py-3">
            <h2 className="font-bold">Retur {dateTime(item.date)}</h2>
            <ul>
              {item.items.map((line, index) => (
                <li key={index}>
                  {number(line.quantity)} x {line.item_name}
                  {line.restocked === false && " (rusak)"}
                </li>
              ))}
            </ul>
            <p>Alasan: {item.reason}</p>
            <dl className="tabular-nums">
              <Row
                label={`Uang kembali (${paymentLabels[item.refund_method] ?? item.refund_method})`}
                value={rupiah(item.total)}
              />
            </dl>
          </section>
        ))}
        {refunded > 0 && (
          <dl className="flex justify-between border-b border-dashed border-line py-3 text-base font-bold tabular-nums">
            <dt>Setelah retur</dt>
            <dd>{rupiah(fromCents(toCents(sale.total) - refunded))}</dd>
          </dl>
        )}
        <footer className="pt-3 text-center">
          <p>Terima kasih atas kunjungan Anda!</p>
          <p>Dilayani oleh: {sale.cashier}</p>
        </footer>
      </article>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
