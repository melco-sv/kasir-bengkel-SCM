"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui";
import { errorMessage, send } from "@/lib/send";

export function ImageForm({ id, name, image }: { id: number; name: string; image: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function change(file: File | null) {
    if (file && file.size > 2 * 1024 * 1024) {
      setError("Ukuran foto maksimal 2 MB.");
      return;
    }
    setPending(true);
    setError(undefined);
    try {
      await (file ? send("PUT", `/products/${id}/image`, file) : send("DELETE", `/products/${id}/image`));
      router.refresh();
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="card space-y-3 p-5">
      <h2 className="font-semibold">Foto</h2>
      {image ? (
        <Image
          unoptimized
          src={`/api/images/${image}`}
          alt={`Foto ${name}`}
          width={400}
          height={400}
          className="aspect-square w-full rounded-xl bg-gray-100 object-contain"
        />
      ) : (
        <p className="grid aspect-video place-items-center rounded-xl bg-gray-100 text-sm text-gray-600">Belum ada foto</p>
      )}
      <div className="flex flex-wrap gap-2">
        <label className="btn btn-secondary focus-within:outline-2 focus-within:outline-blue-600">
          {pending ? "Menyimpan…" : image ? "Ganti foto" : "Pilih foto"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={pending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void change(file);
            }}
          />
        </label>
        {image && (
          <button type="button" className="btn text-red-700 hover:bg-red-50" disabled={pending} onClick={() => change(null)}>
            Hapus foto
          </button>
        )}
      </div>
      <p className="text-sm text-gray-600">JPG, PNG, atau WebP, maksimal 2 MB.</p>
      {error && <Alert>{error}</Alert>}
    </section>
  );
}
