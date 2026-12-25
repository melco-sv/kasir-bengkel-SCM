import type { Metadata } from "next";
import Link from "next/link";
import { FormDialog } from "@/components/form-dialog";
import { PageHeader, Pagination, SearchBar, Table } from "@/components/ui";
import { api, one } from "@/lib/api";
import { number } from "@/lib/format";
import type { Customer, Page } from "@/lib/types";
import { customerFields } from "./fields";

export const metadata: Metadata = { title: "Pelanggan" };

export default async function CustomersPage(props: PageProps<"/pelanggan">) {
  const query = await props.searchParams;
  const search = one(query.search);
  const customers = await api<Page<Customer>>("/customers", { search, page: one(query.page) });

  return (
    <>
      <PageHeader title="Pelanggan">
        <FormDialog
          title="Tambah pelanggan"
          label="Tambah pelanggan"
          variant="primary"
          fields={customerFields}
          method="POST"
          path="/customers"
        />
      </PageHeader>
      <SearchBar path="/pelanggan" value={search} label="Cari nama atau telepon" />
      <Table
        rows={customers.items}
        empty={search ? `Tidak ada pelanggan yang cocok dengan "${search}".` : "Belum ada pelanggan."}
        columns={[
          {
            title: "Nama",
            cell: (customer) => (
              <Link href={`/pelanggan/${customer.id}`} className="font-medium text-blue-700 hover:underline">
                {customer.name}
              </Link>
            ),
          },
          { title: "Telepon", cell: (customer) => customer.phone ?? "-" },
          { title: "Alamat", cell: (customer) => customer.address ?? "-" },
          { title: "Kendaraan", align: "right", cell: (customer) => number(customer.vehicles) },
          { title: "Transaksi", align: "right", cell: (customer) => number(customer.sales) },
        ]}
      />
      <Pagination page={customers} path="/pelanggan" params={{ search }} />
    </>
  );
}
