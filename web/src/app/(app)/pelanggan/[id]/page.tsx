import type { Metadata } from "next";
import Link from "next/link";
import { DeleteButton } from "@/components/delete-button";
import { FormDialog } from "@/components/form-dialog";
import { SaleStatus } from "@/components/sale-status";
import { PageHeader, Table } from "@/components/ui";
import { api, currentUser } from "@/lib/api";
import { dateTime, rupiah } from "@/lib/format";
import type { CustomerDetail } from "@/lib/types";
import { customerFields, vehicleFields } from "../fields";

export const metadata: Metadata = { title: "Rincian pelanggan" };

export default async function CustomerPage(props: PageProps<"/pelanggan/[id]">) {
  const { id } = await props.params;
  const [customer, user] = await Promise.all([
    api<CustomerDetail>(`/customers/${encodeURIComponent(id)}`),
    currentUser(),
  ]);
  const isOwner = user.role === "pemilik";

  return (
    <>
      <PageHeader
        title={customer.name}
        note={[customer.phone, customer.address].filter(Boolean).join(", ") || "Belum ada telepon atau alamat"}
      >
        <FormDialog
          title="Ubah pelanggan"
          label="Ubah"
          fields={customerFields}
          method="PUT"
          path={`/customers/${customer.id}`}
          values={{ name: customer.name, phone: customer.phone, address: customer.address }}
        />
        {isOwner && <DeleteButton name={customer.name} path={`/customers/${customer.id}`} goTo="/pelanggan" />}
      </PageHeader>

      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Kendaraan</h2>
          <FormDialog
            title="Tambah kendaraan"
            label="Tambah kendaraan"
            fields={vehicleFields}
            method="POST"
            path={`/customers/${customer.id}/vehicles`}
          />
        </div>
        <Table
          rows={customer.vehicle_list}
          empty="Belum ada kendaraan."
          columns={[
            {
              title: "Plat nomor",
              cell: (vehicle) => <span className="font-medium whitespace-nowrap">{vehicle.plate_number}</span>,
            },
            {
              title: "Kendaraan",
              cell: (vehicle) => [vehicle.brand, vehicle.model, vehicle.year, vehicle.color].filter(Boolean).join(" "),
            },
            { title: "Catatan", cell: (vehicle) => vehicle.notes ?? "-" },
            {
              title: "Tindakan",
              align: "right",
              cell: (vehicle) => (
                <>
                  <FormDialog
                    title={`Ubah ${vehicle.plate_number}`}
                    label="Ubah"
                    variant="ghost"
                    fields={vehicleFields}
                    method="PUT"
                    path={`/vehicles/${vehicle.id}`}
                    values={vehicle}
                  />
                  {isOwner && <DeleteButton name={vehicle.plate_number} path={`/vehicles/${vehicle.id}`} />}
                </>
              ),
            },
          ]}
        />
      </section>

      <h2 className="mb-3 text-lg font-semibold">10 transaksi terakhir</h2>
      <Table
        rows={customer.recent_sales}
        empty="Belum ada transaksi."
        columns={[
          {
            title: "Invoice",
            cell: (sale) => (
              <Link href={`/struk/${sale.id}`} className="font-medium text-beam hover:underline">
                {sale.invoice_number}
              </Link>
            ),
          },
          { title: "Waktu", cell: (sale) => dateTime(sale.date) },
          { title: "Status", cell: (sale) => <SaleStatus status={sale.status} refunded={sale.refunded} /> },
          { title: "Total", align: "right", cell: (sale) => rupiah(sale.total) },
        ]}
      />
    </>
  );
}
