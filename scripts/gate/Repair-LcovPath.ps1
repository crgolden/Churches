Set-StrictMode -Version Latest
$script:lcovRelativePath = 'coverage\lcov.info'
$script:missingLcovFormat = '{0} missing'
$script:backslashPattern = '\\'
$script:forwardSlash = '/'

$lcov = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) $script:lcovRelativePath
if (-not (Test-Path -LiteralPath $lcov -PathType Leaf)) {
    Write-Host ($script:missingLcovFormat -f $script:lcovRelativePath)
    exit 1
}
(Get-Content -LiteralPath $lcov) -replace $script:backslashPattern, $script:forwardSlash | Set-Content -LiteralPath $lcov
exit 0
