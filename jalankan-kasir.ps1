# Menjalankan API (Rust) dan tampilan (Next.js), lalu membuka kasir di browser.
# Tutup jendela ini atau tekan Ctrl+C untuk mematikan keduanya.
param([switch]$BangunUlang, [switch]$TanpaBrowser)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$api = Join-Path $root 'api\target\release\scm-api.exe'
$next = Join-Path $root 'web\node_modules\next\dist\bin\next'
$children = @()

function Test-Url($url) {
    try { (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false }
}

function Wait-Url($url, $process, $name) {
    foreach ($i in 1..60) {
        if (Test-Url $url) { return }
        if ($process.HasExited) { throw "$name berhenti sendiri. Baca pesan di atas." }
        Start-Sleep -Milliseconds 500
    }
    throw "$name tidak menjawab setelah 30 detik."
}

try {
    # Keduanya diperiksa: tampilan yang jalan tanpa API hanya menampilkan "Aplikasi belum bisa dibuka".
    $apiRunning = Test-Url 'http://127.0.0.1:8081/api/health'
    $webRunning = Test-Url 'http://127.0.0.1:3000/login'
    if ($apiRunning -and $webRunning) {
        Write-Host 'Kasir sudah berjalan.' -ForegroundColor Green
        if (-not $TanpaBrowser) { Start-Process 'http://localhost:3000' }
        return
    }

    if ($BangunUlang -or -not (Test-Path $api)) {
        Write-Host 'Membangun API, beberapa menit...'
        & "$env:USERPROFILE\.cargo\bin\cargo.exe" build --release --manifest-path (Join-Path $root 'api\Cargo.toml')
        if ($LASTEXITCODE -ne 0) { throw 'API gagal dibangun.' }
    }
    if ($BangunUlang -or -not (Test-Path (Join-Path $root 'web\.next\BUILD_ID'))) {
        Write-Host 'Membangun tampilan...'
        if (-not (Test-Path $next)) { npm.cmd --prefix (Join-Path $root 'web') ci }
        npm.cmd --prefix (Join-Path $root 'web') run build
        if ($LASTEXITCODE -ne 0) { throw 'Tampilan gagal dibangun.' }
    }

    # Kasir tetap dibuka walaupun cadangan gagal; pemilik melihat peringatannya di Dashboard.
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'cadangkan-data.ps1')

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
