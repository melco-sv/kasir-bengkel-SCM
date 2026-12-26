import type { Metadata } from "next";
import Link from "next/link";
import { SalesBars } from "@/components/chart";
import { Alert, FilterBar, Labeled, PageHeader, Pagination, Stat, Stats, Table } from "@/components/ui";
import { apiWithFilter, one } from "@/lib/api";
import { date, dateTime, number, paymentLabels, rupiah } from "@/lib/format";
import type { SalesReport } from "@/lib/types";

export const metadata: Metadata = { title: "Laporan penjualan" };

const PATH = "/laporan/penjualan";

export default async function SalesReportPage(props: PageProps<"/laporan/penjualan">) {
  const query = await props.searchParams;
  const filter = {
    start_date: one(query.start_date),
    end_date: one(query.end_date),
    payment_method: one(query.payment_method),
  };
  const { data, error } = await apiWithFilter<SalesReport>("/reports/sales", { ...filter, page: one(query.page) });
  const start = data?.start_date ?? filter.start_date;
  const end = data?.end_date ?? filter.end_date;

  return (
    <>
      <PageHeader title="Laporan penjualan" note={data && `${date(data.start_date)} sampai ${date(data.end_date)}`} />
      <FilterBar path={PATH}>
        <Labeled label="Dari">
          <input key={start} className="field" type="date" name="start_date" defaultValue={start} />
        </Labeled>
        <Labeled label="Sampai">
          <input key={end} className="field" type="date" name="end_date" defaultValue={end} />
        </Labeled>
        <Labeled label="Pembayaran">
          <select key={filter.payment_method} className="field" name="payment_method" defaultValue={filter.payment_method}>
            <option value="">Semua</option>
            {Object.entries(paymentLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Labeled>
      </FilterBar>
      {error && <Alert>{error}</Alert>}
      {data && (
        <>
          <Stats>
            <Stat
              label="Omzet"
              value={rupiah(data.summary.revenue)}
              note={Number(data.summary.refunded) > 0 ? `Sudah dikurangi retur ${rupiah(data.summary.refunded)}` : undefined}
            />
            <Stat label="Modal barang (HPP)" value={rupiah(data.summary.cogs)} />
            <Stat label="Laba kotor" value={rupiah(data.summary.gross_profit)} />
            <Stat label="Transaksi" value={number(data.summary.transactions)} />
          </Stats>
          {data.daily_chart.length > 0 && <SalesBars title="Omzet" days={data.daily_chart} />}
          <Table
            rows={data.sales.items}
            empty="Tidak ada penjualan pada periode ini."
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
              { title: "Pelanggan", cell: (sale) => sale.customer ?? "Umum" },
              { title: "Kasir", cell: (sale) => sale.cashier },
              { title: "Pembayaran", cell: (sale) => paymentLabels[sale.payment_method] ?? sale.payment_method },
              { title: "Total", align: "right", cell: (sale) => rupiah(sale.total) },
              { title: "Laba kotor", align: "right", cell: (sale) => rupiah(sale.gross_profit) },
            ]}
          />
          <Pagination page={data.sales} path={PATH} params={filter} />
          {data.returns.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">Retur pada periode ini</h2>
              <Table
                rows={data.returns}
                empty=""
                columns={[
                  {
                    title: "Invoice asal",
                    cell: (item) => (
                      <Link href={`/struk/${item.sale_id}`} className="font-medium whitespace-nowrap text-beam hover:underline">
                        {item.invoice_number}
                      </Link>
                    ),
                  },
                  { title: "Waktu retur", cell: (item) => <span className="whitespace-nowrap">{dateTime(item.date)}</span> },
                  { title: "Alasan", cell: (item) => item.reason },
                  { title: "Diproses oleh", cell: (item) => item.user },
                  { title: "Lewat", cell: (item) => paymentLabels[item.refund_method] ?? item.refund_method },
                  { title: "Uang kembali", align: "right", cell: (item) => rupiah(-Number(item.total)) },
                  { title: "Pengaruh ke laba", align: "right", cell: (item) => rupiah(-Number(item.gross_profit)) },
                ]}
              />
            </section>
          )}
        </>
      )}
    </>
  );
}
