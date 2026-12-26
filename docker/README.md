# Kasir di Docker

Satu paket berisi database, API, tampilan, dan cadangan harian. Cocok untuk memindahkan kasir ke komputer lain atau server. Kasir yang berjalan langsung di Windows (`Jalankan Kasir.cmd`) tetap bisa dipakai dan tidak berubah.

**Printer:** dari dalam Docker hanya printer LAN atau Wi-Fi yang bisa dipakai. Untuk printer USB atau Bluetooth, jalankan kasir langsung di Windows.

## Memasang

1. Pasang Docker Desktop (Windows) atau Docker Engine dengan Compose (Linux).
2. Salin `docker/.env.example` menjadi `docker/.env`, lalu isi `KASIR_DB_PASSWORD` dengan password baru.
3. Isi `FOLDER_ASAL` dengan folder berisi cadangan `kasir-*.dump`. Foto produk ikut kalau di folder itu ada folder `foto`, seperti di folder "Cadangan Kasir".
4. Dari folder `docker`, pindahkan datanya lalu nyalakan:

```
docker compose run --rm pulihkan
docker compose up -d --build
```

5. Buka `http://localhost:3000` dan masuk dengan akun yang biasa dipakai.

Langkah 4 wajib dari cadangan: database yang kosong belum punya pengguna, jadi tidak ada yang bisa masuk.

Kalau kasir versi Windows sedang menyala di komputer yang sama, pakai port lain untuk mencoba: `KASIR_PORT=3001` dan `KASIR_ALAMAT=http://localhost:3001`. Datanya terpisah, jadi penjualan di satu versi tidak muncul di versi lainnya. Pakai hanya satu untuk berjualan.

## Menjadikan Docker kasir utama

1. Tutup kasir versi Windows, jalankan `Cadangkan Data.cmd`, lalu pindahkan cadangan itu dengan `docker compose run --rm pulihkan --timpa`.
2. Di `docker/.env`, isi `KASIR_UTAMA=docker`, `KASIR_PORT=3000`, dan `KASIR_ALAMAT=http://localhost:3000`. Ubah `FOLDER_ASAL` ke folder salinan Docker supaya pemulihan berikutnya tidak mengambil data versi Windows.
3. Jalankan `docker compose up -d`.

Setelah itu `Jalankan Kasir.cmd` membuka versi Docker, dan menyalakan Docker Desktop kalau perlu. `Jalankan Kasir.cmd -VersiWindows` membuka versi lama beserta data lamanya. Setelah kode berubah, pakai `Jalankan Kasir.cmd -BangunUlang`.

## Sehari-hari

| Keperluan | Perintah, dari folder `docker` |
| --- | --- |
| Melihat keadaan | `docker compose ps` |
| Membaca pesan galat | `docker compose logs --tail 100 api web` |
| Mematikan, data tetap ada | `docker compose down` |
| Memasang versi baru | `docker compose up -d --build` |
| Mencadangkan sekarang | `docker compose exec cadangan bash /skrip/cadangan.sh sekali` |
| Mengganti password yang lupa | `docker compose exec api scm-api reset-password email@contoh.com` |

Jangan memakai `docker compose down -v`: pilihan `-v` menghapus database dan foto.

## Cadangan

Cadangan dibuat saat paket dinyalakan dan setiap hari pada `JAM_CADANGAN`, di `storage/app/private/cadangan-docker`. Isi `FOLDER_SALINAN` dengan folder di drive lain supaya data tetap ada kalau disk utama rusak.

Untuk mengganti isi database Docker dengan sebuah cadangan:

```
docker compose stop web api cadangan
docker compose run --rm pulihkan kasir-20260101-170000.dump --timpa
docker compose up -d
```

Isi yang lama disimpan dulu sebagai `sebelum-dipulihkan-*.dump`.

## Server di internet

Paket ini memakai HTTP biasa, yang hanya aman di jaringan toko. Sebelum dibuka ke internet, pasang HTTPS di depannya (misalnya Caddy atau Nginx), isi `KASIR_ALAMAT` dengan alamat `https://`, dan tutup port 3000 dari luar.
