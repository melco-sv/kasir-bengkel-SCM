import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Pagination, SearchBar, Table } from "@/components/ui";
import { api, one } from "@/lib/api";
import { date, rupiah } from "@/lib/format";
import type { Page, Purchase } from "@/lib/types";

export const metadata: Metadata = { title: "Pembelian" };

export default async function PurchasesPage(props: PageProps<"/pembelian">) {
  const query = await props.searchParams;
  const search = one(query.search);
  const purchases = await api<Page<Purchase>>("/purchases", { search, page: one(query.page) });

  return (
    <>
      <PageHeader title="Pembelian">
        <Link href="/pembelian/baru" className="btn btn-primary">
          Catat pembelian
        </Link>
      </PageHeader>
      <SearchBar path="/pembelian" value={search} label="Cari nomor invoice" />
      <Table
        rows={purchases.items}
        empty={search ? `Tidak ada invoice "${search}".` : "Belum ada pembelian."}
        columns={[
          {
            title: "Invoice",
            cell: (purchase) => (
              <Link href={`/pembelian/${purchase.id}`} className="font-medium text-blue-700 hover:underline">
                {purchase.invoice_number}
              </Link>
            ),
          },
          { title: "Tanggal", cell: (purchase) => date(purchase.date) },
          { title: "Supplier", cell: (purchase) => purchase.supplier },
          { title: "Dicatat oleh", cell: (purchase) => purchase.user },
          { title: "Total", align: "right", cell: (purchase) => rupiah(purchase.total) },
        ]}
      />
      <Pagination page={purchases} path="/pembelian" params={{ search }} />
    </>
  );
}
