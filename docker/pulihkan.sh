#!/bin/bash
# Memindahkan cadangan ke database Docker: pulihkan [nama-file.dump] [--timpa]
# Tanpa nama file, yang dipakai cadangan terbaru. Database yang sudah berisi ditolak kecuali dengan
# --timpa, dan isinya dicadangkan dulu sebelum diganti.
set -euo pipefail
asal=${DIR_ASAL:-/asal}
cadangan=${DIR_CADANGAN:-/cadangan}
data=${DIR_DATA:-/data}
file=''
timpa=''
for argumen in "$@"; do
    if [[ $argumen == --timpa ]]; then timpa=ya; else file=$argumen; fi
done
gagal() { echo "$1" >&2; exit 1; }
tanya() { psql -X -At -v ON_ERROR_STOP=1 -c "$1"; }

[[ -n $file ]] || file=$(find "$asal" -maxdepth 1 -type f -name 'kasir-*.dump' -printf '%f\n' | sort | tail -n 1)
[[ -n $file ]] || gagal 'Tidak ada file kasir-*.dump di folder asal. Isi FOLDER_ASAL di docker/.env.'
[[ -f $asal/$file ]] || gagal "$file tidak ada di folder asal."
pg_restore --list "$asal/$file" | grep 'TABLE DATA public sales ' >/dev/null || gagal "$file bukan cadangan kasir yang utuh."

# Ditulis terpisah supaya pertanyaan yang gagal menghentikan skrip, bukan dianggap "kosong".
isi=0
tabel=$(tanya "SELECT to_regclass('public.users')")
if [[ -n $tabel ]]; then isi=$(tanya 'SELECT count(*) FROM public.users'); fi
if [[ $isi != 0 ]]; then
    [[ -n $timpa ]] || gagal 'Database Docker sudah berisi data, jadi tidak diubah. Tambahkan --timpa kalau memang mau diganti.'
    lama=sebelum-dipulihkan-$(date +%Y%m%d-%H%M%S).dump
    pg_dump --format=custom --file "$cadangan/$lama"
    echo "Isi yang lama disimpan sebagai $lama."
fi

# Dalam satu transaksi: kalau pemulihan gagal di tengah jalan, isi yang lama tetap utuh.
{
    echo 'SET client_min_messages = warning; DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
    pg_restore --no-owner --no-privileges --file=- "$asal/$file" || echo 'SELECT pemulihan_gagal;'
} | psql -X -q -v ON_ERROR_STOP=1 --single-transaction >/dev/null
echo "Dipulihkan dari $file: $(tanya 'SELECT count(*) FROM public.sales') transaksi, $(tanya 'SELECT count(*) FROM public.products') produk."

if [[ -d $asal/foto ]]; then
    mkdir -p "$data/foto"
    cp -R -- "$asal/foto/." "$data/foto/"
    # Pemilik file harus pengguna yang menjalankan API.
    [[ $(id -u) != 0 ]] || chown -R 10001:10001 "$data"
    echo 'Foto produk ikut dipindahkan.'
else
    echo 'Tidak ada folder "foto" di folder asal, jadi foto produk tidak ikut.'
fi
echo 'Lanjutkan dengan: docker compose up -d --build'
