"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, WheelSpinner } from "@/components/icons";
import { Alert } from "@/components/ui";
import { errorMessage, send } from "@/lib/send";

/** Mencetak langsung ke printer thermal bila sudah diatur; kalau belum, lewat dialog cetak browser. */
export function PrintButton({ saleId, direct, auto }: { saleId: number; direct: boolean; auto: boolean }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ sent: true } | { sent: false; text: string }>();
  const started = useRef(false);

  async function print() {
    setPending(true);
    setResult(undefined);
    try {
      await send("POST", `/sales/${saleId}/print`);
      setResult({ sent: true });
    } catch (problem) {
      setResult({ sent: false, text: errorMessage(problem) });
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    // Memuat ulang halaman atau menekan Kembali tidak boleh mencetak struk yang sama lagi.
    const key = `struk-tercetak-${saleId}`;
    if (!auto || started.current || sessionStorage.getItem(key)) return;
    started.current = true;
    sessionStorage.setItem(key, "1");
    void print();
  });

  return (
    <>
      <button type="button" className="btn btn-primary" disabled={pending} onClick={() => (direct ? print() : window.print())}>
        {pending ? <WheelSpinner /> : <Icon name="printer" />}
        {pending ? "Mencetak…" : result?.sent ? "Cetak lagi" : "Cetak struk"}
      </button>
      {result && (
        <div className="col-span-2 space-y-2">
          <Alert tone={result.sent ? "success" : "error"}>{result.sent ? "Struk dikirim ke printer." : result.text}</Alert>
          {!result.sent && (
            <button type="button" className="btn btn-secondary w-full" onClick={() => window.print()}>
              Cetak lewat dialog browser
            </button>
          )}
        </div>
      )}
    </>
  );
}
