import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import type { PrinterConfig, PrinterDevice } from "@/lib/types";
import { PrinterForm } from "./printer-form";

export const metadata: Metadata = { title: "Printer struk" };

export default async function PrinterPage() {
  const [devices, config] = await Promise.all([
    api<PrinterDevice[]>("/printer/devices"),
    api<PrinterConfig | null>("/printer"),
  ]);
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Printer struk"
        note={
          config
            ? `Struk dikirim langsung ke ${config.name}.`
            : "Belum diatur. Tombol Cetak struk masih memakai dialog cetak browser."
        }
      />
      <PrinterForm devices={devices} config={config} lanOnly={process.env.PRINTER_LAN_ONLY === "1"} />
    </div>
  );
}
