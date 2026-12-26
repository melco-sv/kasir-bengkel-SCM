"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { WheelSpinner } from "@/components/icons";
import { Alert, Labeled } from "@/components/ui";
import { errorMessage, send } from "@/lib/send";
import type { PrinterConfig, PrinterDevice } from "@/lib/types";

const NETWORK = "network";

const hints: Record<PrinterDevice["kind"], string> = {
  usb: "Langsung lewat kabel USB, tanpa driver",
  windows: "Sudah terpasang di Windows",
  serial: "Bluetooth yang sudah dipasangkan, atau kabel serial",
  network: "Tersambung ke router toko",
};

const keyOf = ({ kind, target }: Pick<PrinterDevice, "kind" | "target">) => (kind === NETWORK ? NETWORK : `${kind}|${target}`);

type Props = {
  devices: PrinterDevice[];
  config: PrinterConfig | null;
  /** Kontainer Docker tidak bisa menjangkau printer USB dan Bluetooth. */
  lanOnly: boolean;
};

export function PrinterForm({ devices, config, lanOnly }: Props) {
  const router = useRouter();
  const [searching, startSearch] = useTransition();
  const [chosen, setChosen] = useState(config ? keyOf(config) : devices[0]?.kind === "usb" ? keyOf(devices[0]) : undefined);
  const [address, setAddress] = useState(config?.kind === NETWORK ? config.target : "");
  const [paper, setPaper] = useState<58 | 80>(config?.paper ?? 58);
  const [cut, setCut] = useState(config?.cut ?? false);
  const [autoPrint, setAutoPrint] = useState(config?.auto_print ?? false);
  const [pending, setPending] = useState<"test" | "save" | "remove">();
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string }>();

  // Printer yang tersimpan tetap ditampilkan walaupun sedang mati.
  const missing = config && config.kind !== NETWORK && !devices.some((device) => keyOf(device) === keyOf(config)) ? config : null;
  const options = missing ? [missing, ...devices] : devices;

  async function run(action: "test" | "save" | "remove") {
    const device =
      chosen === NETWORK
        ? { kind: NETWORK, target: address.trim(), name: `Printer LAN ${address.trim()}` }
        : options.find((option) => keyOf(option) === chosen);
    if (action !== "remove" && !device) {
      setMessage({ tone: "error", text: "Pilih printernya dulu." });
      return;
    }
    const body = { kind: device?.kind, target: device?.target, name: device?.name, paper, cut, auto_print: autoPrint };
    setPending(action);
    setMessage(undefined);
    try {
      if (action === "test") {
        await send("POST", "/printer/test", body);
        setMessage({ tone: "success", text: "Halaman tes dikirim. Kalau tulisannya keluar dan barisnya pas, tekan Simpan." });
      } else {
        await send(action === "save" ? "PUT" : "DELETE", "/printer", action === "save" ? body : undefined);
        setMessage({
          tone: "success",
          text: action === "save" ? "Printer tersimpan. Semua kasir dan tablet memakai printer ini." : "Struk kembali memakai dialog cetak browser.",
        });
        router.refresh();
      }
    } catch (problem) {
      setMessage({ tone: "error", text: errorMessage(problem) });
    } finally {
      setPending(undefined);
    }
  }

  return (
    <form
      className="card space-y-6 p-5"
      onSubmit={(event) => {
        event.preventDefault();
        void run("save");
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 flex w-full items-center justify-between gap-3 font-semibold">
          Printer
          <button type="button" className="btn btn-secondary" disabled={searching} onClick={() => startSearch(() => router.refresh())}>
            {searching && <WheelSpinner />}
            {searching ? "Mencari…" : "Cari lagi"}
          </button>
        </legend>
        {options.length === 0 && (
          <p className="rounded-lg bg-raised px-3 py-2 text-sm text-soft">
            {lanOnly
              ? "Kasir ini berjalan di Docker, jadi hanya printer LAN atau Wi-Fi yang bisa dipakai. Untuk printer USB atau Bluetooth, jalankan kasir langsung di Windows."
              : "Belum ada printer yang terdeteksi. Colokkan kabel USB printer thermal ke komputer kasir, nyalakan, tunggu beberapa detik, lalu tekan Cari lagi. Untuk Bluetooth, pasangkan dulu di pengaturan Bluetooth Windows."}
          </p>
        )}
        {options.map((device) => (
          <Choice
            key={keyOf(device)}
            checked={chosen === keyOf(device)}
            onChange={() => setChosen(keyOf(device))}
            title={device.name}
            note={device === missing ? "Sedang tidak terdeteksi. Periksa kabel dan nyalakan printernya." : hints[device.kind]}
          />
        ))}
        <Choice
          checked={chosen === NETWORK}
          onChange={() => setChosen(NETWORK)}
          title="Printer LAN atau Wi-Fi"
          note={hints.network}
        />
        {chosen === NETWORK && (
          <Labeled label="Alamat IP printer, biasanya tercetak di halaman tes bawaannya">
            <input
              className="field"
              required
              inputMode="decimal"
              autoComplete="off"
              placeholder="192.168.1.50"
              value={address}
              onChange={(event) => setAddress(event.target.value.replace(",", "."))}
            />
          </Labeled>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Lebar kertas</legend>
        <div className="grid grid-cols-2 gap-2">
          {([58, 80] as const).map((size) => (
            <label key={size} className="btn btn-secondary has-checked:border-lamp has-checked:bg-lamp/15 has-checked:text-lamp">
              <input type="radio" name="paper" className="sr-only" checked={paper === size} onChange={() => setPaper(size)} />
              {size} mm
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <Check checked={autoPrint} onChange={setAutoPrint} label="Cetak otomatis setelah pembayaran selesai" />
        <Check checked={cut} onChange={setCut} label="Printer punya pemotong kertas otomatis" />
      </div>

      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={Boolean(pending)}>
          {pending === "save" ? "Menyimpan…" : "Simpan"}
        </button>
        <button type="button" className="btn btn-secondary" disabled={Boolean(pending)} onClick={() => run("test")}>
          {pending === "test" && <WheelSpinner />}
          {pending === "test" ? "Mencetak…" : "Cetak tes"}
        </button>
        {config && (
          <button type="button" className="btn btn-ghost ml-auto" disabled={Boolean(pending)} onClick={() => run("remove")}>
            Lepas printer
          </button>
        )}
      </div>
    </form>
  );
}

function Choice({ checked, onChange, title, note }: { checked: boolean; onChange: () => void; title: string; note: string }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 transition-colors hover:bg-raised/60 has-checked:border-lamp has-checked:bg-lamp/10">
      <input type="radio" name="printer" className="size-5 accent-lamp" checked={checked} onChange={onChange} />
      <span>
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted">{note}</span>
      </span>
    </label>
  );
}

function Check({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label: string }) {
  return (
    <label className="flex min-h-11 items-center gap-3 font-medium">
      <input type="checkbox" className="size-5" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}
