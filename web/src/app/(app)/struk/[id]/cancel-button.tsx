"use client";

import { FormDialog } from "@/components/form-dialog";
import { rupiah } from "@/lib/format";
import type { SaleDetail } from "@/lib/types";

export function CancelButton({ sale }: { sale: SaleDetail }) {
  return (
    <FormDialog
      title={`Batalkan ${sale.invoice_number}?`}
      label="Batalkan transaksi"
      note={`Semua barang kembali ke stok dan transaksi ini keluar dari laporan. Kembalikan ${rupiah(sale.total)} kepada pelanggan. Pembatalan tidak bisa diurungkan.`}
      fields={[{ name: "reason", label: "Alasan", required: true, maxLength: 500 }]}
      method="POST"
      path={`/sales/${sale.id}/cancel`}
      submit={{ label: "Batalkan transaksi", pending: "Membatalkan…", danger: true }}
    />
  );
}
