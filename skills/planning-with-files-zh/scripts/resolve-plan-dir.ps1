# planning-with-files: resolve active plan directory (PowerShell mirror).
#
# Resolution order matches scripts/resolve-plan-dir.sh:
#   1. $env:PLAN_ID -> .\docs/.planning\$PLAN_ID\
#   2. .\docs/.planning\.active_plan content
#   3. Newest .\docs/.planning\<dir>\ by LastWriteTime
#   4. Empty (legacy fallback to .\task_plan.md handled by caller)

param(
    [string]$PlanRoot = (Join-Path (Get-Location) "docs/.planning")
)

$projectRoot = (Get-Location).Path

. (Join-Path $PSScriptRoot "plan-paths.ps1")

function Test-PlanDirectory {
    param([string]$Path)
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if (-not $item -or -not $item.PSIsContainer -or
        ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
        -not (Test-WithinRoot $Path)) { return $false }
    $file = Get-Item -LiteralPath (Join-Path $Path 'task_plan.md') -Force -ErrorAction SilentlyContinue
    return (-not $file -or (-not $file.PSIsContainer -and
        -not ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -and (Test-WithinRoot $file.FullName)))
}

if (-not (Test-WithinRoot $PlanRoot)) { exit 0 }
$activeFile = Join-Path $PlanRoot ".active_plan"

if (Test-ValidSlug $env:PLAN_ID) {
    $candidate = Join-Path $PlanRoot $env:PLAN_ID
    if (Test-PlanDirectory $candidate) {
        Write-Output $candidate
        exit 0
    }
}

if ((Test-Path -LiteralPath $activeFile -PathType Leaf) -and (Test-WithinRoot $activeFile) -and
    -not ((Get-Item -LiteralPath $activeFile -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    $planId = ([string](Get-Content -LiteralPath $activeFile -Raw)).Trim()
    if (Test-ValidSlug $planId) {
        $candidate = Join-Path $PlanRoot $planId
        if (Test-PlanDirectory $candidate) {
            Write-Output $candidate
            exit 0
        }
    }
}

if (Test-Path $PlanRoot -PathType Container) {
    $latest = Get-ChildItem -LiteralPath $PlanRoot -Directory |
        Where-Object { Test-ValidSlug $_.Name } |
        Where-Object { Test-PlanDirectory $_.FullName } |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1
    if ($latest) {
        Write-Output $latest.FullName
    }
}

exit 0
