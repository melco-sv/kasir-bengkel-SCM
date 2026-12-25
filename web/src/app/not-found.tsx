import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-lg p-8 text-center">
      <h1 className="text-xl font-bold">Data tidak ditemukan</h1>
      <p className="mt-2 mb-5 text-gray-600">Alamatnya salah, atau datanya sudah dihapus.</p>
      <Link href="/" className="btn btn-primary">
        Ke dashboard
      </Link>
    </div>
  );
}
