#!/bin/bash
# Versi Docker dari cadangkan-data.ps1: nama file, status.json, dan aturan hapusnya sama.
# Database hanya dibaca. Dengan argumen "sekali", mencadangkan satu kali lalu selesai.
set -uo pipefail
cadangan=${DIR_CADANGAN:-/cadangan}
salinan=${DIR_SALINAN:-/salinan}
foto=${DIR_FOTO:-/data/foto}
status=$cadangan/status.json

# Semua cadangan 30 hari terakhir disimpan, lalu satu per bulan selama setahun.
# Sepuluh yang terbaru tidak pernah dihapus, dan file lain di folder itu tidak disentuh.
hapus_lama() {
    local folder=$1 batas tahun urutan=0 nama hari bulan daftar
    local -A pertama=()
    batas=$(date -d '-30 days' +%Y%m%d)
    tahun=$(date -d "$(date +%Y-%m-01) -12 months" +%Y%m)
    mapfile -t daftar < <(find "$folder" -maxdepth 1 -type f -printf '%f\n' | grep -E '^kasir-[0-9]{8}-[0-9]{6}\.dump$' | sort -r)
    # Dari yang terbaru ke terlama, jadi yang tersisa adalah cadangan pertama setiap bulan.
    for nama in "${daftar[@]}"; do pertama[${nama:6:6}]=$nama; done
    for nama in "${daftar[@]}"; do
        urutan=$((urutan + 1)); hari=${nama:6:8}; bulan=${nama:6:6}
        [[ $urutan -le 10 || ! $hari < $batas ]] && continue
        [[ ${pertama[$bulan]} == "$nama" && ! $bulan < $tahun ]] && continue
        rm -- "${folder:?}/${nama:?}"
    done
}

# Nilai waktu lama dari status.json, sudah berikut tanda kutipnya, atau null.
nilai_lama() {
    local nilai
    nilai=$(sed -nE "s/.*\"$1\": *(\"[0-9T:-]+\").*/\1/p" "$status" 2>/dev/null | head -n 1)
    echo "${nilai:-null}"
}

cadangkan() {
    local nama waktu sementara galat='' terakhir disalin pesan=null
    # Jadwal dan "Cadangkan Data.cmd" bisa jatuh di detik yang sama; yang kedua menunggu.
    exec 9>/tmp/cadangan.kunci && flock 9
    nama=kasir-$(date +%Y%m%d-%H%M%S).dump
    waktu=$(date +%Y-%m-%dT%H:%M:%S)
    sementara=$nama.sementara
    terakhir=$(nilai_lama last_backup)
    disalin=$(nilai_lama last_copy)

    # File yang rusak atau tidak berisi data penjualan tidak dianggap sebagai cadangan.
    if ! pg_dump --format=custom --no-password --file "$cadangan/$sementara"; then
        galat='Database tidak bisa dibaca.'
    elif ! pg_restore --list "$cadangan/$sementara" | grep 'TABLE DATA public sales ' >/dev/null; then
        galat='File cadangan tidak lengkap.'
    elif ! mv -- "$cadangan/$sementara" "$cadangan/$nama"; then
        galat='File cadangan tidak bisa disimpan.'
    else
        terakhir="\"$waktu\""
        hapus_lama "$cadangan"
        echo "Cadangan dibuat: $nama"
        if [[ -n ${ADA_SALINAN:-} ]]; then
            # Nama akhir baru dipakai setelah isinya sama, supaya salinan yang terputus tidak dikira utuh.
            if cp -- "$cadangan/$nama" "$salinan/$sementara" \
                && cmp -s -- "$cadangan/$nama" "$salinan/$sementara" \
                && mv -- "$salinan/$sementara" "$salinan/$nama" \
                && mkdir -p "$salinan/foto" && cp -Ru -- "$foto/." "$salinan/foto/"; then
                disalin="\"$waktu\""
                hapus_lama "$salinan"
                echo 'Disalin ke folder salinan.'
            else
                [[ ! -e $salinan/$sementara ]] || rm -- "${salinan:?}/${sementara:?}"
                galat='Gagal menyalin cadangan ke folder salinan.'
            fi
        fi
    fi
    [[ ! -e $cadangan/$sementara ]] || rm -- "${cadangan:?}/${sementara:?}"

    if [[ -n $galat ]]; then
        pesan="\"$galat\""
        echo "Cadangan bermasalah: $galat" >&2
    fi
    printf '{\n  "last_backup": %s,\n  "last_copy": %s,\n  "error": %s\n}\n' "$terakhir" "$disalin" "$pesan" >"$status"
    # Jeda supaya cadangan yang menunggu mendapat nama lain.
    sleep 1
    exec 9>&-
    [[ -z $galat ]]
}

if [[ ${1:-} == sekali ]]; then
    cadangkan
    exit
fi
while true; do
    cadangkan
    berikutnya=$(date -d "today $JAM_CADANGAN" +%s) || exit 1
    [[ $berikutnya -gt $(date +%s) ]] || berikutnya=$(date -d "tomorrow $JAM_CADANGAN" +%s)
    sleep $((berikutnya - $(date +%s)))
done
