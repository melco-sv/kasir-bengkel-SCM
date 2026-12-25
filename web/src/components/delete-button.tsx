"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorMessage, send } from "@/lib/send";
import { Dialog } from "./dialog";
import { Alert } from "./ui";

/** Menghapus setelah dikonfirmasi. Riwayat transaksi yang memakai data ini tetap tersimpan. */
export function DeleteButton({ name, path, goTo }: { name: string; path: string; goTo?: "/produk" | "/pelanggan" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function remove() {
    setPending(true);
    setError(undefined);
    try {
      await send("DELETE", path);
      setOpen(false);
      if (goTo) router.push(goTo);
      router.refresh();
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button type="button" className="btn text-red-700 hover:bg-red-50" onClick={() => setOpen(true)}>
        Hapus
      </button>
      {open && (
        <Dialog title={`Hapus ${name}?`} onClose={() => setOpen(false)}>
          <p className="mb-4 text-left text-gray-700">
            Data ini tidak akan muncul lagi di daftar. Riwayat transaksinya tetap tersimpan.
          </p>
          {error && <Alert>{error}</Alert>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>
              Batal
            </button>
            <button type="button" className="btn btn-danger" disabled={pending} onClick={remove}>
              {pending ? "Menghapus…" : "Hapus"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
