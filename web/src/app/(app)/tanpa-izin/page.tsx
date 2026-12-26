import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";

export const metadata: Metadata = { title: "Tidak ada izin" };

export default function NoPermissionPage() {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <Icon name="shield" className="mx-auto mb-4 size-12 text-lamp" />
      <h1 className="text-xl font-bold">Halaman ini khusus pengguna dengan izin</h1>
      <p className="mt-2 mb-5 text-muted">Pemilik toko bisa memberi izin lewat menu Pengguna & password.</p>
      <Link href="/kasir" className="btn btn-primary">
        Ke kasir
      </Link>
    </div>
  );
}
