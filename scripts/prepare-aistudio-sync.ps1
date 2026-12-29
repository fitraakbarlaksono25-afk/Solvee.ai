param(
  [switch]$SkipChecks,
  [switch]$PushGitHub,
  [string]$CommitMessage = "feat: core audit fixes, micro-cap precision, Express 4 SPA fix, and bundle splitting"
)

$ErrorActionPreference = "Stop"

$RootDir = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $RootDir

$SyncDir = Join-Path $RootDir "deploy-sync"
$ChangedStageDir = Join-Path $SyncDir "solvee-changed-files"
$FullStageDir = Join-Path $SyncDir "solvee-full-clean"
$ChangedZip = Join-Path $SyncDir "solvee-aistudio-patch.zip"
$FullZip = Join-Path $SyncDir "solvee-full-clean.zip"

$ChangedFiles = @(
  "package.json",
  "tsconfig.json",
  "vite.config.ts",
  "server.ts",
  "src/App.tsx",
  "src/components/ErrorBoundary.tsx",
  "src/components/StudioPage.tsx",
  "src/components/DemoTradingWorkspace.tsx",
  "src/components/BullishAssetTable.tsx",
  "src/components/TradeCalculatorPanel.tsx",
  "src/components/LivePulseBar.tsx",
  "src/lib/firebase.ts",
  "src/utils/tradeMath.ts",
  "src/utils/siteControl.ts",
  "src/data/motionAiTemplates.ts",
  "src/components/OpuscarStudio.tsx"
)

Write-Host "== Solvee -> Google AI Studio Sync Packager ==" -ForegroundColor Cyan
Write-Host "Workspace: $RootDir"

if (-not $SkipChecks) {
  Write-Host "`n[1/4] Running TypeScript lint..." -ForegroundColor Yellow
  & npm.cmd run lint
  if ($LASTEXITCODE -ne 0) {
    throw "TypeScript lint gagal. Perbaiki error sebelum sinkronisasi."
  }

  Write-Host "`n[2/4] Running Vite production build..." -ForegroundColor Yellow
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) {
    throw "Vite build gagal. Perbaiki error sebelum sinkronisasi."
  }
} else {
  Write-Host "`n[1-2/4] Melewati lint/build (-SkipChecks)." -ForegroundColor DarkYellow
}

Write-Host "`n[3/4] Menyiapkan paket bersih (tanpa .env, node_modules, dist, .antigravity)..." -ForegroundColor Yellow
if (Test-Path $ChangedStageDir) { Remove-Item $ChangedStageDir -Recurse -Force }
if (Test-Path $FullStageDir) { Remove-Item $FullStageDir -Recurse -Force }
New-Item -ItemType Directory -Path $ChangedStageDir -Force | Out-Null
New-Item -ItemType Directory -Path $FullStageDir -Force | Out-Null

# A. Stage only changed files (patch package)
$CopiedChanged = 0
foreach ($rel in $ChangedFiles) {
  $srcPath = Join-Path $RootDir $rel
  if (-not (Test-Path $srcPath)) {
    Write-Warning "File tidak ditemukan, dilewati: $rel"
    continue
  }
  $destPath = Join-Path $ChangedStageDir $rel
  $destParent = Split-Path $destPath -Parent
  if (-not (Test-Path $destParent)) {
    New-Item -ItemType Directory -Path $destParent -Force | Out-Null
  }
  Copy-Item -Path $srcPath -Destination $destPath -Force
  $CopiedChanged++
}

# B. Stage full clean source using robocopy (excludes secrets & heavy artifacts)
$ExcludeDirs = @(
  (Join-Path $RootDir "node_modules"),
  (Join-Path $RootDir "dist"),
  (Join-Path $RootDir ".git"),
  (Join-Path $RootDir ".antigravity"),
  (Join-Path $RootDir ".aistudio"),
  (Join-Path $RootDir "deploy-sync"),
  (Join-Path $RootDir "coverage"),
  (Join-Path $RootDir "data\qris-uploads")
)
$ExcludeFiles = @(".env", ".env.local", ".env.production", ".env.development", "*.log", ".DS_Store")

$robocopyArgs = @(
  $RootDir.Path,
  $FullStageDir,
  "/E",
  "/NFL", "/NDL", "/NJH", "/NJS", "/NP",
  "/XD"
) + $ExcludeDirs + @("/XF") + $ExcludeFiles

& robocopy @robocopyArgs | Out-Null
if ($LASTEXITCODE -ge 8) {
  throw "Robocopy gagal dengan kode exit $LASTEXITCODE."
}
$global:LASTEXITCODE = 0

# Safety assertion: ensure no .env (other than .env.example) leaked into stage
$LeakedEnv = Get-ChildItem -Path $FullStageDir, $ChangedStageDir -Force -Recurse -File |
  Where-Object { $_.Name -match '^\.env' -and $_.Name -ne '.env.example' }
if ($LeakedEnv) {
  throw "Keamanan: ditemukan file secret terikut di staging: $($LeakedEnv.FullName -join ', ')"
}

Write-Host "`n[4/4] Membuat arsip ZIP..." -ForegroundColor Yellow
if (Test-Path $ChangedZip) { Remove-Item $ChangedZip -Force }
if (Test-Path $FullZip) { Remove-Item $FullZip -Force }

Compress-Archive -Path (Join-Path $ChangedStageDir "*") -DestinationPath $ChangedZip -CompressionLevel Optimal
Compress-Archive -Path (Join-Path $FullStageDir "*") -DestinationPath $FullZip -CompressionLevel Optimal

$PatchMb = [Math]::Round((Get-Item $ChangedZip).Length / 1KB, 1)
$FullMb = [Math]::Round((Get-Item $FullZip).Length / 1MB, 2)

Write-Host "`nSELESAI!" -ForegroundColor Green
Write-Host "  Patch ($CopiedChanged file berubah): $ChangedZip ($PatchMb KB)"
Write-Host "  Full bersih (tanpa secret): $FullZip ($FullMb MB)"
Write-Host "  Folder siap salin: $ChangedStageDir"

if ($PushGitHub) {
  Write-Host "`n[GitHub] Memeriksa Git..." -ForegroundColor Cyan
  $gitCmd = Get-Command git -ErrorAction SilentlyContinue
  if (-not $gitCmd) {
    Write-Warning "Git belum terpasang. Install dengan: winget install --id Git.Git -e"
    exit 1
  }
  if (-not (Test-Path (Join-Path $RootDir ".git"))) {
    Write-Warning "Folder ini belum diinisialisasi Git. Ikuti panduan di deploy-sync/README-SYNC.md."
    exit 1
  }
  $remote = (& git remote -v 2>&1) -join "`n"
  if (-not $remote.Trim()) {
    Write-Warning "Belum ada Git remote (origin). Tambahkan dulu: git remote add origin <URL_REPO_GITHUB>"
    exit 1
  }
  & git status -s
  & git add -A
  & git commit -m $CommitMessage
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Tidak ada perubahan baru untuk di-commit." -ForegroundColor DarkYellow
  } else {
    & git push
    if ($LASTEXITCODE -ne 0) {
      throw "git push gagal. Pastikan Anda sudah login ke GitHub."
    }
    Write-Host "Berhasil push ke GitHub! Lanjutkan sync/deploy di Google AI Studio." -ForegroundColor Green
  }
}
