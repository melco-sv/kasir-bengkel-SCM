import type { Metadata } from "next";
import { DeleteButton } from "@/components/delete-button";
import { FormDialog, type Field } from "@/components/form-dialog";
import { Badge, PageHeader, Pagination, SearchBar, Table } from "@/components/ui";
import { api, one } from "@/lib/api";
import { rupiah } from "@/lib/format";
import type { Page, Service } from "@/lib/types";

export const metadata: Metadata = { title: "Jasa" };

const fields: Field[] = [
  { name: "name", label: "Nama jasa", required: true, maxLength: 255 },
  { name: "price", label: "Harga", type: "money", required: true },
  { name: "description", label: "Deskripsi", type: "textarea", maxLength: 1000 },
  { name: "is_active", label: "Tampilkan di kasir", type: "checkbox" },
];

export default async function ServicesPage(props: PageProps<"/jasa">) {
  const query = await props.searchParams;
  const search = one(query.search);
  const services = await api<Page<Service>>("/services", { search, page: one(query.page) });

  return (
    <>
      <PageHeader title="Jasa">
        <FormDialog title="Tambah jasa" label="Tambah jasa" variant="primary" fields={fields} method="POST" path="/services" />
      </PageHeader>
      <SearchBar path="/jasa" value={search} label="Cari nama jasa" />
      <Table
        rows={services.items}
        empty={search ? `Tidak ada jasa bernama "${search}".` : "Belum ada jasa."}
        columns={[
          {
            title: "Nama",
            cell: (service) => (
              <>
                <span className="font-medium">{service.name}</span>
                {service.description && <span className="block text-gray-600">{service.description}</span>}
              </>
            ),
          },
          {
            title: "Status",
            cell: (service) => (service.is_active ? <Badge tone="green">Aktif</Badge> : <Badge>Nonaktif</Badge>),
          },
          { title: "Harga", align: "right", cell: (service) => rupiah(service.price) },
          {
            title: "Tindakan",
            align: "right",
            cell: (service) => (
              <>
                <FormDialog
                  title={`Ubah ${service.name}`}
                  label="Ubah"
                  variant="ghost"
                  fields={fields}
                  method="PUT"
                  path={`/services/${service.id}`}
                  values={service}
                />
                <DeleteButton name={service.name} path={`/services/${service.id}`} />
              </>
            ),
          },
        ]}
      />
      <Pagination page={services} path="/jasa" params={{ search }} />
    </>
  );
}
