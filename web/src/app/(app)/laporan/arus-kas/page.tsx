import type { Metadata } from "next";
import Link from "next/link";
import { PeriodBars } from "@/components/chart";
import { Alert, Badge, FilterBar, Labeled, PageHeader, Stat, Stats, Table } from "@/components/ui";
import { apiWithFilter, currentUser, one } from "@/lib/api";
import { date, paymentLabels, rupiah } from "@/lib/format";
import type { Cashflow } from "@/lib/types";

export const metadata: Metadata = { title: "Arus kas" };

export default async function CashflowPage(props: PageProps<"/laporan/arus-kas">) {
  const query = await props.searchParams;
  const filter = { start_date: one(query.start_date), end_date: one(query.end_date) };
  const [{ data, error }, user] = await Promise.all([apiWithFilter<Cashflow>("/reports/cashflow", filter), currentUser()]);
  const start = data?.start_date ?? filter.start_date;
  const end = data?.end_date ?? filter.end_date;

  return (
    <>
      <PageHeader title="Arus kas" note={data && `${date(data.start_date)} sampai ${date(data.end_date)}`} />
      <FilterBar path="/laporan/arus-kas">
        <Labeled label="Dari">
          <input key={start} className="field" type="date" name="start_date" defaultValue={start} />
        </Labeled>
        <Labeled label="Sampai">
          <input key={end} className="field" type="date" name="end_date" defaultValue={end} />
        </Labeled>
      </FilterBar>
      {error && <Alert>{error}</Alert>}
      {data && (
        <>
          <Stats>
            <Stat label="Uang masuk" value={rupiah(data.summary.cash_in)} note="Penjualan" />
            <Stat label="Uang keluar" value={rupiah(data.summary.cash_out)} note={Number(data.summary.refunded) > 0 ? `Pembelian stok dan retur ${rupiah(data.summary.refunded)}` : "Pembelian stok"} />
            <Stat label="Selisih" value={rupiah(data.summary.net)} />
          </Stats>
          {data.chart.length > 0 && (
            <PeriodBars
              title="Uang masuk dan keluar"
              days={data.chart.map((day) => day.date)}
              series={[
                { label: "Masuk", color: "bg-chart-1", values: data.chart.map((day) => Number(day.cash_in)) },
                { label: "Keluar", color: "bg-chart-2", values: data.chart.map((day) => Number(day.cash_out)) },
              ]}
            />
          )}
          <Table
            rows={data.transactions}
            rowKey={(row) => `${row.kind}-${row.id}`}
            empty="Tidak ada transaksi pada periode ini."
            columns={[
              { title: "Tanggal", cell: (row) => <span className="whitespace-nowrap">{date(row.date)}</span> },
              {
                title: "Jenis",
                cell: (row) =>
                  row.kind === "sale" ? <Badge tone="green">Masuk</Badge> : <Badge>{row.kind === "return" ? "Retur" : "Keluar"}</Badge>,
              },
              {
                title: "Nomor",
                cell: (row) =>
                  row.kind === "purchase" && !user.can_manage_stock ? (
                    row.reference
                  ) : (
                    <Link
                      href={row.kind === "purchase" ? `/pembelian/${row.link_id}` : `/struk/${row.link_id}`}
                      className="font-medium whitespace-nowrap text-beam hover:underline"
                    >
                      {row.reference}
                    </Link>
                  ),
              },
              { title: "Pelanggan / supplier", cell: (row) => row.party ?? "Umum" },
              {
                title: "Pembayaran",
                cell: (row) => (row.payment_method ? (paymentLabels[row.payment_method] ?? row.payment_method) : "-"),
              },
              {
                title: "Jumlah",
                align: "right",
                cell: (row) => rupiah(row.kind === "sale" ? row.amount : -Number(row.amount)),
              },
            ]}
          />
        </>
      )}
    </>
  );
}
