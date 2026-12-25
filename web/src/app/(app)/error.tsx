"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const router = useRouter();
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <h1 className="text-xl font-bold">Halaman tidak bisa dimuat</h1>
      <p className="mt-2 mb-5 text-gray-600">
        Server mungkin sedang mati atau baru dinyalakan. Data yang sudah tersimpan tetap aman.
      </p>
      <button
        className="btn btn-primary"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        Coba lagi
      </button>
    </div>
  );
}
