import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { FormDialog, type Field } from "@/components/form-dialog";
import { PageHeader, Pagination, SearchBar, Table } from "@/components/ui";
import { api, one } from "@/lib/api";
import { number } from "@/lib/format";
import type { Page, Supplier } from "@/lib/types";

export const metadata: Metadata = { title: "Supplier" };

const fields: Field[] = [
  { name: "name", label: "Nama", required: true, maxLength: 255 },
  { name: "phone", label: "Telepon", type: "tel", maxLength: 20 },
  { name: "email", label: "Email", type: "email", maxLength: 255 },
  { name: "address", label: "Alamat", type: "textarea", maxLength: 500 },
  { name: "notes", label: "Catatan", type: "textarea", maxLength: 500 },
];

export default async function SuppliersPage(props: PageProps<"/supplier">) {
  const query = await props.searchParams;
  const search = one(query.search);
  const suppliers = await api<Page<Supplier>>("/suppliers", { search, page: one(query.page) });

  return (
    <>
      <PageHeader title="Supplier">
        <FormDialog
          title="Tambah supplier"
          label="Tambah supplier"
          variant="primary"
          fields={fields}
          method="POST"
          path="/suppliers"
        />
      </PageHeader>
      <SearchBar path="/supplier" value={search} label="Cari nama supplier" />
      <Table
        rows={suppliers.items}
        empty={search ? `Tidak ada supplier bernama "${search}".` : "Belum ada supplier."}
        columns={[
          {
            title: "Nama",
            cell: (supplier) => (
              <>
                <span className="font-medium">{supplier.name}</span>
                {supplier.notes && <span className="block text-gray-600">{supplier.notes}</span>}
              </>
            ),
          },
          {
            title: "Kontak",
            cell: (supplier) => (
              <>
                {supplier.phone ?? "-"}
                {supplier.email && <span className="block text-gray-600">{supplier.email}</span>}
              </>
            ),
          },
          { title: "Alamat", cell: (supplier) => supplier.address ?? "-" },
          { title: "Pembelian", align: "right", cell: (supplier) => number(supplier.purchases) },
          {
            title: "Tindakan",
            align: "right",
            cell: (supplier) => (
              <>
                <FormDialog
                  title={`Ubah ${supplier.name}`}
                  label="Ubah"
                  variant="ghost"
                  fields={fields}
                  method="PUT"
                  path={`/suppliers/${supplier.id}`}
                  values={supplier}
                />
                <DeleteButton name={supplier.name} path={`/suppliers/${supplier.id}`} />
              </>
            ),
          },
        ]}
      />
      <Pagination page={suppliers} path="/supplier" params={{ search }} />
    </>
  );
}
