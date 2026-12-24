param(
    [ValidateSet('taste', 'diagram', 'understand', 'archify', 'uiux', 'impeccable')]
    [string[]]$Source = @('taste', 'diagram', 'understand', 'archify', 'uiux', 'impeccable')
)

$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$cacheRoot = Join-Path $projectRoot 'tmp/dhanis-design-tools'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'sources.json') -Raw | ConvertFrom-Json

function Invoke-DesignSourceGit {
    param([string[]]$GitArguments)
    & git @GitArguments
    if ($LASTEXITCODE -ne 0) {
        throw "Git gagal dengan kode $LASTEXITCODE. Periksa keluaran di atas."
    }
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw 'Git diperlukan untuk menyiapkan sumber desain.'
}

New-Item -ItemType Directory -Path $cacheRoot -Force | Out-Null
foreach ($id in $Source) {
    $item = $manifest | Where-Object { $_.id -eq $id }
    if (-not $item -or $item.revision -notmatch '^[0-9a-f]{40}$') {
        throw "Referensi sumber tidak valid: $id"
    }
    $checkout = Join-Path $cacheRoot $id
    $entry = Join-Path $checkout $item.entry
    if (Test-Path -LiteralPath $checkout) {
        if (-not (Test-Path -LiteralPath (Join-Path $checkout '.git')) -or -not (Test-Path -LiteralPath $entry)) {
            throw "Direktori $checkout sudah ada dan belum lengkap. Periksa isinya sebelum memindahkannya."
        }
        $head = (Invoke-DesignSourceGit -GitArguments @('-C', $checkout, 'rev-parse', 'HEAD')).Trim()
        if ($head -ne $item.revision) {
            throw "Versi $id berbeda di $checkout. Periksa perubahan lokal sebelum memindahkannya."
        }
        Write-Output "$id sudah tersedia pada $head"
        continue
    }

    Write-Output "Menyiapkan $id di $checkout"
    Invoke-DesignSourceGit -GitArguments @('clone', '--filter=blob:none', '--no-checkout', '--depth', '1', $item.repository, $checkout) | Out-Host
    Invoke-DesignSourceGit -GitArguments @('-C', $checkout, 'sparse-checkout', 'set', '--no-cone', $item.sparse) | Out-Host
    Invoke-DesignSourceGit -GitArguments @('-C', $checkout, 'fetch', '--depth', '1', 'origin', $item.revision) | Out-Host
    Invoke-DesignSourceGit -GitArguments @('-C', $checkout, 'checkout', '--detach', $item.revision) | Out-Host
    if (-not (Test-Path -LiteralPath $entry)) {
        throw "Sumber $id belum lengkap. Periksa $checkout."
    }
    Write-Output "$id siap: $entry"
}
