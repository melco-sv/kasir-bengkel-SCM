import { compactNumber, monthName, number, rupiah, shortDate } from "@/lib/format";

type Series = { label: string; color: "bg-chart-1" | "bg-chart-2"; values: number[] };
type Detail = { label: string; values: number[]; format: (value: number) => string };

/** Lebih dari ini, batang harian terlalu tipis untuk dibaca. */
const MAX_DAYS = 62;

/** Periode berurutan tanpa celah: per hari, atau per bulan bila rentangnya panjang. */
function periods(dates: string[]) {
  const sorted = [...dates].sort();
  const first = Date.parse(sorted[0]);
  const last = Date.parse(sorted[sorted.length - 1]);
  const days = Array.from({ length: (last - first) / 86_400_000 + 1 }, (_, index) =>
    new Date(first + index * 86_400_000).toISOString().slice(0, 10),
  );
  const monthly = days.length > MAX_DAYS;
  return { monthly, keys: monthly ? [...new Set(days.map((day) => day.slice(0, 7)))] : days };
}

/** Batas atas sumbu yang bulat: 1, 2, atau 5 kali kelipatan sepuluh, dibagi empat garis. */
export function niceMax(value: number) {
  if (value <= 0) return 4;
  const step = value / 4;
  const power = 10 ** Math.floor(Math.log10(step));
  const nice = [1, 2, 2.5, 5, 10].find((factor) => factor * power >= step) ?? 10;
  return nice * power * 4;
}

/** Grafik batang per hari atau per bulan. Rincian muncul saat batang disorot atau difokus, dan ada di tabel. */
export function PeriodBars({
  title,
  days,
  series: dailySeries,
  details: dailyDetails = [],
}: {
  title: string;
  days: string[];
  series: Series[];
  details?: Detail[];
}) {
  const { monthly, keys: dates } = periods(days);
  const label = monthly ? monthName : shortDate;
  const sum = (values: number[]) => {
    const totals = new Map<string, number>();
    days.forEach((day, index) => {
      const key = monthly ? day.slice(0, 7) : day;
      totals.set(key, (totals.get(key) ?? 0) + values[index]);
    });
    return dates.map((key) => totals.get(key) ?? 0);
  };
  const series = dailySeries.map((item) => ({ ...item, values: sum(item.values) }));
  const details = dailyDetails.map((item) => ({ ...item, values: sum(item.values) }));
  const top = niceMax(Math.max(0, ...series.flatMap((item) => item.values)));
  const ticks = [4, 3, 2, 1, 0].map((index) => (top / 4) * index);
  const labelEvery = Math.ceil(dates.length / 8);

  return (
    <section className="card mb-5 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          {title} per {monthly ? "bulan" : "hari"}
        </h2>
        {series.length > 1 && (
          <ul className="flex gap-4 text-sm text-muted">
            {series.map((item) => (
              <li key={item.label} className="flex items-center gap-1.5">
                <span className={`size-2.5 rounded-sm ${item.color}`} />
                {item.label}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2">
        <div className="flex h-48 flex-col justify-between text-right text-xs text-muted tabular-nums" aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} className="-my-2 leading-4">
              {compactNumber(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-48">
            <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
              {ticks.map((tick) => (
                <span key={tick} className="h-px bg-line" />
              ))}
            </div>
            <div className="absolute inset-0 flex">
              {dates.map((day, index) => (
                <div
                  key={day}
                  tabIndex={0}
                  className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 rounded hover:bg-ink/8 focus-visible:bg-ink/8"
                >
                  {series.map((item) => (
                    <span
                      key={item.label}
                      className={`bar w-2/5 max-w-6 rounded-t ${item.color} group-hover:brightness-125`}
                      style={
                        {
                          height: `${(Math.max(0, item.values[index]) / top) * 100}%`,
                          "--index": index,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                  <div
                    className={`pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg border border-edge bg-raised px-3 py-2 text-xs whitespace-nowrap shadow-lg group-hover:block group-focus-visible:block ${
                      index < dates.length / 3 ? "left-0" : index > (dates.length * 2) / 3 ? "right-0" : ""
                    }`}
                  >
                    <p className="mb-1 text-muted">{label(day)}</p>
                    {series.map((item) => (
                      <p key={item.label} className="flex items-center gap-1.5">
                        <span className={`h-0.5 w-3 ${item.color}`} />
                        <strong>{rupiah(item.values[index])}</strong>
                        <span className="text-muted">{item.label}</span>
                      </p>
                    ))}
                    {details.map((item) => (
                      <p key={item.label}>
                        <strong>{item.format(item.values[index])}</strong> <span className="text-muted">{item.label}</span>
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-1 flex text-xs text-muted" aria-hidden="true">
            {dates.map((day, index) => (
              <span key={day} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
                {index % labelEvery === 0 ? label(day) : ""}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-3 text-sm">
        <summary className="py-1 text-beam">Lihat sebagai tabel</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full text-left">
            <thead className="text-muted">
              <tr>
                <th className="py-1 pr-4 font-medium">{monthly ? "Bulan" : "Tanggal"}</th>
                {[...series, ...details].map((item) => (
                  <th key={item.label} className="py-1 pl-4 text-right font-medium">
                    {item.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {dates.map((day, index) => (
                <tr key={day} className="border-t border-line">
                  <td className="py-1 pr-4">{label(day)}</td>
                  {series.map((item) => (
                    <td key={item.label} className="py-1 pl-4 text-right">
                      {rupiah(item.values[index])}
                    </td>
                  ))}
                  {details.map((item) => (
                    <td key={item.label} className="py-1 pl-4 text-right">
                      {item.format(item.values[index])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export function SalesBars({ title, days }: { title: string; days: { date: string; transactions: number; revenue: string; profit: string }[] }) {
  return (
    <PeriodBars
      title={title}
      days={days.map((day) => day.date)}
      series={[{ label: "Omzet", color: "bg-chart-1", values: days.map((day) => Number(day.revenue)) }]}
      details={[
        { label: "Laba kotor", values: days.map((day) => Number(day.profit)), format: rupiah },
        { label: "Transaksi", values: days.map((day) => day.transactions), format: number },
      ]}
    />
  );
}
