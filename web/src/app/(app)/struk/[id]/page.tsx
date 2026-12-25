import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Badge } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, number, paymentLabels, rupiah } from "@/lib/format";
import type { SaleDetail } from "@/lib/types";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Struk" };

export default async function ReceiptPage(props: PageProps<"/struk/[id]">) {
  const [{ id }, query] = await Promise.all([props.params, props.searchParams]);
  const sale = await api<SaleDetail>(`/sales/${encodeURIComponent(id)}`);
  const hasTax = Number(sale.tax_amount) > 0;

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
        {sale.status !== "completed" && <Badge tone="red">Transaksi dibatalkan</Badge>}
        <div className="grid grid-cols-2 gap-2">
          <Link href="/kasir" className="btn btn-secondary">
            Transaksi baru
          </Link>
          <PrintButton />
        </div>
      </div>

      <article className="card p-5 text-sm print:border-0 print:p-0 print:text-xs print:text-black">
        <header className="border-b border-dashed border-gray-400 pb-3 text-center">
          <p className="text-base font-bold">SINAR CAHAYA MOTOR</p>
          <p>Bengkel & Spare Part Kendaraan</p>
        </header>
        <dl className="border-b border-dashed border-gray-400 py-3">
          <Row label="Invoice" value={sale.invoice_number} />
          <Row label="Waktu" value={dateTime(sale.date)} />
          <Row label="Pelanggan" value={sale.customer ?? "Umum"} />
          {sale.vehicle && <Row label="Kendaraan" value={sale.vehicle} />}
        </dl>
        <ul className="space-y-2 border-b border-dashed border-gray-400 py-3">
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
        <dl className="border-b border-dashed border-gray-400 py-3 tabular-nums">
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
        <footer className="pt-3 text-center">
          <p>Terima kasih atas kunjungan Anda!</p>
          <p>Dilayani oleh: {sale.cashier}</p>
        </footer>
      </article>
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
