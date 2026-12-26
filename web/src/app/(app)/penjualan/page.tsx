import type { Metadata } from "next";
import Link from "next/link";
import { SaleStatus } from "@/components/sale-status";
import { PageHeader, Pagination, SearchBar, Table } from "@/components/ui";
import { api, currentUser, one } from "@/lib/api";
import { dateTime, paymentLabels, rupiah } from "@/lib/format";
import type { Page, SaleSummary } from "@/lib/types";

export const metadata: Metadata = { title: "Riwayat transaksi" };

export default async function SalesPage(props: PageProps<"/penjualan">) {
  const query = await props.searchParams;
  const search = one(query.search);
  const [sales, user] = await Promise.all([
    api<Page<SaleSummary>>("/sales", { search, page: one(query.page) }),
    currentUser(),
  ]);

  return (
    <>
      <PageHeader
        title="Riwayat transaksi"
        note={`Buka transaksi untuk mencetak ulang struk${user.can_refund ? ", membatalkan, atau meretur" : ""}.`}
      />
      <SearchBar path="/penjualan" value={search} label="Cari nomor invoice, pelanggan, atau plat" />
      <Table
        rows={sales.items}
        empty={search ? `Tidak ada transaksi yang cocok dengan "${search}".` : "Belum ada transaksi."}
        columns={[
          {
            title: "Invoice",
            cell: (sale) => (
              <Link href={`/struk/${sale.id}`} className="font-medium whitespace-nowrap text-beam hover:underline">
                {sale.invoice_number}
              </Link>
            ),
          },
          { title: "Waktu", cell: (sale) => <span className="whitespace-nowrap">{dateTime(sale.date)}</span> },
          { title: "Pelanggan", cell: (sale) => [sale.customer ?? "Umum", sale.vehicle].filter(Boolean).join(", ") },
          { title: "Kasir", cell: (sale) => sale.cashier },
          { title: "Pembayaran", cell: (sale) => paymentLabels[sale.payment_method] ?? sale.payment_method },
          { title: "Status", cell: (sale) => <SaleStatus status={sale.status} refunded={sale.refunded} /> },
          { title: "Total", align: "right", cell: (sale) => rupiah(sale.total) },
        ]}
      />
      <Pagination page={sales} path="/penjualan" params={{ search }} />
    </>
  );
}
