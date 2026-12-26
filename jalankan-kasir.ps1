# Menjalankan API (Rust) dan tampilan (Next.js), lalu membuka kasir di browser.
# Tutup jendela ini atau tekan Ctrl+C untuk mematikan keduanya.
# Kalau docker\.env berisi KASIR_UTAMA=docker, yang dinyalakan adalah versi Docker, karena data
# penjualannya ada di sana. -VersiWindows tetap membuka versi ini beserta data lamanya.
param([switch]$BangunUlang, [switch]$TanpaBrowser, [switch]$VersiWindows)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$api = Join-Path $root 'api\target\release\scm-api.exe'
$next = Join-Path $root 'web\node_modules\next\dist\bin\next'
$children = @()

function Test-Url($url) {
    try { (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false }
}

# Benar bila hasil bangunan belum ada atau lebih tua dari kode sumbernya, misalnya setelah pembaruan.
function Test-Outdated($result, $sources) {
    if (-not (Test-Path $result)) { return $true }
    $built = (Get-Item $result).LastWriteTime
    [bool](Get-Item $sources | ForEach-Object { if ($_.PSIsContainer) { Get-ChildItem -LiteralPath $_.FullName -Recurse -File } else { $_ } } |
            Where-Object { $_.LastWriteTime -gt $built } | Select-Object -First 1)
}

function Wait-Url($url, $process, $name) {
    foreach ($i in 1..60) {
        if (Test-Url $url) { return }
        if ($process.HasExited) { throw "$name berhenti sendiri. Baca pesan di atas." }
        Start-Sleep -Milliseconds 500
    }
    throw "$name tidak menjawab setelah 30 detik."
}

function Start-DockerShop {
    $dockerFolder = "$env:ProgramFiles\Docker\Docker", "$env:LOCALAPPDATA\Programs\DockerDesktop" | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $dockerFolder) { throw 'Docker Desktop tidak ditemukan. Pasang dulu Docker Desktop.' }
    $env:Path = "$dockerFolder\resources\bin;$env:Path"

    # Lewat cmd, karena PowerShell 5.1 menganggap pesan galat docker sebagai kegagalan skrip.
    cmd /c 'docker version >nul 2>&1'
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'Menyalakan Docker. Setelah komputer baru dinyalakan, ini bisa beberapa menit...'
        Start-Process (Join-Path $dockerFolder 'Docker Desktop.exe')
        $limit = (Get-Date).AddMinutes(8)
        do {
            if ((Get-Date) -gt $limit) { throw 'Docker belum siap setelah 8 menit. Buka Docker Desktop dan lihat pesannya.' }
            Start-Sleep -Seconds 3
            cmd /c 'docker version >nul 2>&1'
        } while ($LASTEXITCODE -ne 0)
    }

    # Tanpa -BangunUlang tidak perlu internet.
    $arguments = @('compose', '--project-directory', (Join-Path $root 'docker'), 'up', '-d', '--wait')
    if ($BangunUlang) { $arguments += '--build' }
    docker @arguments web cadangan
    if ($LASTEXITCODE -ne 0) { throw 'Kasir di Docker gagal menyala. Baca pesan di atas.' }
    Write-Host 'Kasir siap: http://localhost:3000' -ForegroundColor Green
    if (-not $TanpaBrowser) { Start-Process 'http://localhost:3000' }
}

try {
    $dockerSettings = Join-Path $root 'docker\.env'
    if (-not $VersiWindows -and (Test-Path $dockerSettings) -and (Select-String -Path $dockerSettings -Pattern '^KASIR_UTAMA=docker\s*$' -Quiet)) {
        Start-DockerShop
        return
    }

    # Keduanya diperiksa: tampilan yang jalan tanpa API hanya menampilkan "Aplikasi belum bisa dibuka".
    $apiRunning = Test-Url 'http://127.0.0.1:8081/api/health'
    $webRunning = Test-Url 'http://127.0.0.1:3000/login'
    if ($apiRunning -and $webRunning) {
        Write-Host 'Kasir sudah berjalan.' -ForegroundColor Green
        if (-not $TanpaBrowser) { Start-Process 'http://localhost:3000' }
        return
    }

    if (-not $apiRunning -and ($BangunUlang -or (Test-Outdated $api (Join-Path $root 'api\src'), (Join-Path $root 'api\Cargo.lock')))) {
        Write-Host 'Membangun API, beberapa menit...'
        & "$env:USERPROFILE\.cargo\bin\cargo.exe" build --release --manifest-path (Join-Path $root 'api\Cargo.toml')
        if ($LASTEXITCODE -ne 0) { throw 'API gagal dibangun.' }
    }
    if (-not $webRunning -and ($BangunUlang -or (Test-Outdated (Join-Path $root 'web\.next\BUILD_ID') (Join-Path $root 'web\src'), (Join-Path $root 'web\package-lock.json')))) {
        Write-Host 'Membangun tampilan...'
        if (-not (Test-Path $next)) { npm.cmd --prefix (Join-Path $root 'web') ci }
        npm.cmd --prefix (Join-Path $root 'web') run build
        if ($LASTEXITCODE -ne 0) { throw 'Tampilan gagal dibangun.' }
    }

    # Kasir tetap dibuka walaupun cadangan gagal; pemilik melihat peringatannya di Dashboard.
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'cadangkan-data.ps1') -VersiWindows

    if (-not $apiRunning) {
        $apiProcess = Start-Process $api -NoNewWindow -PassThru
        $children += $apiProcess
        Wait-Url 'http://127.0.0.1:8081/api/health' $apiProcess 'API'
    }
    if (-not $webRunning) {
        $webProcess = Start-Process node -ArgumentList "`"$next`"", 'start', '-p', '3000' -WorkingDirectory (Join-Path $root 'web') -NoNewWindow -PassThru
        $children += $webProcess
        Wait-Url 'http://127.0.0.1:3000/login' $webProcess 'Tampilan'
    }

    Write-Host ''
    Write-Host 'Kasir siap: http://localhost:3000' -ForegroundColor Green
    Get-NetIPAddress -AddressFamily IPv4 -PrefixOrigin Dhcp, Manual -AddressState Preferred -ErrorAction SilentlyContinue |
        ForEach-Object { Write-Host "Dari tablet di Wi-Fi yang sama: http://$($_.IPAddress):3000" }
    Write-Host 'Biarkan jendela ini terbuka selama kasir dipakai.'
    if (-not $TanpaBrowser) { Start-Process 'http://localhost:3000' }

    while (-not ($children | Where-Object { $_.HasExited })) { Start-Sleep -Seconds 1 }
    throw 'Salah satu bagian aplikasi berhenti. Tutup jendela ini lalu jalankan lagi.'
}
catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    if (-not $TanpaBrowser) { Read-Host 'Tekan Enter untuk menutup' }
    exit 1
}
finally {
    foreach ($process in $children) {
        if (-not $process.HasExited) { Stop-Process -Id $process.Id -ErrorAction SilentlyContinue }
    }
}
