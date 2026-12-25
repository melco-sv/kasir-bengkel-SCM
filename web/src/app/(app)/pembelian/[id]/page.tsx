import type { Metadata } from "next";
import { PageHeader, Table } from "@/components/ui";
import { api } from "@/lib/api";
import { date, number, rupiah } from "@/lib/format";
import type { PurchaseDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Rincian pembelian" };

export default async function PurchasePage(props: PageProps<"/pembelian/[id]">) {
  const { id } = await props.params;
  const purchase = await api<PurchaseDetail>(`/purchases/${encodeURIComponent(id)}`);

  return (
    <>
      <PageHeader
        title={purchase.invoice_number}
        note={`${purchase.supplier}, ${date(purchase.date)}. Dicatat oleh ${purchase.user}.`}
      />
      {purchase.notes && <p className="card mb-4 p-4">{purchase.notes}</p>}
      <Table
        rows={purchase.items}
        empty="Tidak ada barang."
        columns={[
          {
            title: "Produk",
            cell: (item) => (
              <>
                <span className="font-medium">{item.product}</span>
                <span className="block text-gray-600">{item.code}</span>
              </>
            ),
          },
          { title: "Jumlah", align: "right", cell: (item) => `${number(item.quantity)} ${item.unit}` },
          { title: "Harga beli", align: "right", cell: (item) => rupiah(item.purchase_price) },
          { title: "Subtotal", align: "right", cell: (item) => rupiah(item.subtotal) },
        ]}
      />
      <p className="mt-4 text-right text-xl font-bold">Total {rupiah(purchase.total)}</p>
    </>
  );
}
