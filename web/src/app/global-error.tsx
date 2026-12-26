"use client";

import "./globals.css";

export default function GlobalError() {
  return (
    <html lang="id">
      <body className="grid min-h-dvh place-items-center bg-ground p-4 text-ink">
        <title>Sinar Cahaya Motor</title>
        <div className="card max-w-lg p-8 text-center">
          <h1 className="text-xl font-bold">Aplikasi belum bisa dibuka</h1>
          <p className="mt-2 mb-5 text-muted">
            Server mungkin sedang mati atau baru dinyalakan. Data yang sudah tersimpan tetap aman.
          </p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Coba lagi
          </button>
        </div>
      </body>
    </html>
  );
}
