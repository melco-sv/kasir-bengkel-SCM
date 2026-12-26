# Mencadangkan database toko ke storage\app\private\cadangan, lalu menyalinnya ke setiap drive yang
# punya folder "Cadangan Kasir" di tingkat paling atas, termasuk flashdisk.
# Kalau kasir utama di Docker, yang dicadangkan database Docker; -VersiWindows memaksa yang lama.
# -PasangJadwal membuat Windows menjalankannya setiap hari. Database hanya dibaca.
param(
    [switch]$PasangJadwal,
    [string]$Jam = '17:00',
    [string]$BerkasEnv = (Join-Path $PSScriptRoot '.env'),
    [string]$Folder = (Join-Path $PSScriptRoot 'storage\app\private\cadangan'),
    [string[]]$FolderSalinan,
    [switch]$VersiWindows
)

$ErrorActionPreference = 'Stop'
$pattern = '^kasir-(\d{8})-\d{6}\.dump$'
$statusFile = Join-Path $Folder 'status.json'

if ($PasangJadwal) {
    $arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`""
    $task = @{
        TaskName    = 'Cadangan Kasir Sinar Cahaya Motor'
        Description = 'Mencadangkan data kasir setiap hari. Jika komputer mati pada jamnya, dijalankan saat menyala lagi.'
        Action      = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arguments -WorkingDirectory $PSScriptRoot
        Trigger     = New-ScheduledTaskTrigger -Daily -At $Jam
        Settings    = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
    }
    Register-ScheduledTask @task -Force | Out-Null
    Write-Host "Jadwal terpasang: setiap hari pukul $Jam." -ForegroundColor Green
    return
}

# Tanpa ini, data lama yang tidak dipakai lagi akan tercatat sebagai cadangan terbaru.
$dockerSettings = Join-Path $PSScriptRoot 'docker\.env'
if (-not $VersiWindows -and (Test-Path $dockerSettings) -and (Select-String -Path $dockerSettings -Pattern '^KASIR_UTAMA=docker\s*$' -Quiet)) {
    $env:Path = "$env:ProgramFiles\Docker\Docker\resources\bin;$env:LOCALAPPDATA\Programs\DockerDesktop\resources\bin;$env:Path"
    docker compose --project-directory (Join-Path $PSScriptRoot 'docker') exec -T cadangan bash /skrip/cadangan.sh sekali
    if ($LASTEXITCODE -ne 0) { Write-Host 'Cadangan gagal. Pastikan kasir di Docker menyala.' -ForegroundColor Red; exit 1 }
    exit 0
}

function Read-Setting($name) {
    $line = Get-Content -LiteralPath $BerkasEnv | Where-Object { $_ -match "^\s*$name\s*=" } | Select-Object -First 1
    if (-not $line) { throw "$name belum diatur di .env." }
    ($line -split '=', 2)[1].Trim().Trim('"', "'")
}

function Find-Tool($name) {
    $tool = Get-ChildItem "$env:ProgramFiles\PostgreSQL\*\bin\$name.exe" -ErrorAction SilentlyContinue |
        Sort-Object { [int]($_.Directory.Parent.Name -replace '\D', '') } -Descending | Select-Object -First 1
    if (-not $tool) { throw "$name tidak ditemukan. PostgreSQL belum terpasang." }
    $tool.FullName
}

# Semua cadangan 30 hari terakhir disimpan, lalu satu per bulan selama setahun.
# Sepuluh yang terbaru tidak pernah dihapus, dan file lain di folder itu tidak disentuh.
function Remove-OldBackup($path) {
    $files = Get-ChildItem -LiteralPath $path -File | Where-Object { $_.Name -match $pattern } | Sort-Object Name -Descending
    $months = @{}
    foreach ($file in ($files | Sort-Object Name)) {
        $month = $file.Name.Substring(6, 6)
        if (-not $months.ContainsKey($month)) { $months[$month] = $file.Name }
    }
    $recent = (Get-Date).AddDays(-30).ToString('yyyyMMdd')
    $year = (Get-Date).AddMonths(-12).ToString('yyyyMM')
    foreach ($file in ($files | Select-Object -Skip 10)) {
        $day = $file.Name.Substring(6, 8)
        $month = $day.Substring(0, 6)
        $isMonthly = $months[$month] -eq $file.Name -and $month -ge $year
        if ($day -lt $recent -and -not $isMonthly) { Remove-Item -LiteralPath $file.FullName }
    }
}

function Write-Status($values) {
    $status = [ordered]@{ last_backup = $null; last_copy = $null; copies = @(); error = $null }
    if (Test-Path -LiteralPath $statusFile) {
        try {
            $old = Get-Content -LiteralPath $statusFile -Raw | ConvertFrom-Json
            $status.last_backup = $old.last_backup
            $status.last_copy = $old.last_copy
        }
        catch { Write-Warning 'Catatan status lama tidak terbaca, dibuat ulang.' }
    }
    foreach ($key in $values.Keys) { $status[$key] = $values[$key] }
    [IO.File]::WriteAllText($statusFile, ($status | ConvertTo-Json))
}

$temporary = $null
$done = @{}
try {
    New-Item -ItemType Directory -Force $Folder | Out-Null
    # Waktu toko (WIB), sama dengan yang dipakai API.
    $now = [DateTime]::UtcNow.AddHours(7)
    $name = "kasir-$($now.ToString('yyyyMMdd-HHmmss')).dump"
    $target = Join-Path $Folder $name
    $temporary = "$target.sementara"

    if ((Read-Setting 'DB_CONNECTION') -ne 'pgsql') { throw 'DB_CONNECTION di .env bukan pgsql.' }
    $env:PGPASSWORD = Read-Setting 'DB_PASSWORD'
    & (Find-Tool 'pg_dump') --format=custom --no-password --host (Read-Setting 'DB_HOST') --port (Read-Setting 'DB_PORT') `
        --username (Read-Setting 'DB_USERNAME') --file $temporary (Read-Setting 'DB_DATABASE')
    if ($LASTEXITCODE -ne 0) { throw 'Database tidak bisa dibaca. Periksa apakah PostgreSQL menyala.' }

    # File yang rusak atau tidak berisi data penjualan tidak dianggap sebagai cadangan.
    $contents = & (Find-Tool 'pg_restore') --list $temporary
    if ($LASTEXITCODE -ne 0 -or -not ($contents -match 'TABLE DATA public sales ')) { throw 'File cadangan tidak lengkap.' }
    Move-Item -LiteralPath $temporary -Destination $target
    $time = $now.ToString('s', [Globalization.CultureInfo]::InvariantCulture)
    $done.last_backup = $time
    Remove-OldBackup $Folder
    Write-Host "Cadangan dibuat: $target" -ForegroundColor Green

    if (-not $PSBoundParameters.ContainsKey('FolderSalinan')) {
        $FolderSalinan = [IO.DriveInfo]::GetDrives() | Where-Object IsReady |
            ForEach-Object { Join-Path $_.Name 'Cadangan Kasir' } | Where-Object { Test-Path -LiteralPath $_ -PathType Container }
    }
    $hash = (Get-FileHash -LiteralPath $target).Hash
    $photos = Join-Path $PSScriptRoot 'storage\app\public'
    $copied = @()
    foreach ($copy in $FolderSalinan) {
        try {
            $copyFile = Join-Path $copy $name
            # Nama akhir baru dipakai setelah isinya sama, supaya salinan yang terputus tidak dikira utuh.
            Copy-Item -LiteralPath $target -Destination "$copyFile.sementara"
            if ((Get-FileHash -LiteralPath "$copyFile.sementara").Hash -ne $hash) { throw 'isi salinan berbeda.' }
            Move-Item -LiteralPath "$copyFile.sementara" -Destination $copyFile
            if (Test-Path -LiteralPath $photos) {
                robocopy $photos (Join-Path $copy 'foto') /E /R:1 /W:1 /NJH /NJS /NP /NFL /NDL | Out-Null
                if ($LASTEXITCODE -ge 8) { throw 'foto produk gagal disalin.' }
            }
            Remove-OldBackup $copy
            $copied += $copy
            Write-Host "Disalin ke: $copy" -ForegroundColor Green
        }
        catch { $done.error = "Gagal menyalin ke ${copy}: $($_.Exception.Message)" }
    }
    $done.copies = $copied
    if ($copied) { $done.last_copy = $time }
    elseif (-not $done.error) { Write-Warning 'Belum ada salinan di drive lain. Buat folder "Cadangan Kasir" di flashdisk atau drive lain.' }
}
catch { $done.error = $_.Exception.Message }
finally {
    $env:PGPASSWORD = $null
    if ($temporary -and (Test-Path -LiteralPath $temporary)) { Remove-Item -LiteralPath $temporary }
}

Write-Status $done
if ($done.error) {
    Write-Host "Cadangan bermasalah: $($done.error)" -ForegroundColor Red
    exit 1
}
exit 0
