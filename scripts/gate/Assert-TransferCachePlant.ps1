param([Parameter(Mandatory)][string]$ReportPath)
Set-StrictMode -Version Latest
$script:appConfigRelativePath = 'src\app\app.config.ts'
$script:cacheOption = 'withHttpTransferCacheOptions'
$script:cacheOptionCall = 'withHttpTransferCacheOptions({ includeRequestsWithCredentials: true, includeRequestsWithAuthHeaders: true })'
$script:cacheOptionImport = 'withHttpTransferCacheOptions,'
$script:noCacheCall = 'withNoHttpTransferCache()'
$script:noCacheImport = 'withNoHttpTransferCache,'
$script:reportVariablePath = 'Env:PLAYWRIGHT_JSON_OUTPUT_NAME'
$script:buildArguments = @('run', 'build:e2e')
$script:plantedSpecArguments = @('playwright', 'test', '--project=e2e', '--no-deps', '--reporter=json', '--grep', 'Server-rendered pages')
$script:plantNotApplied = 'the plant did not apply: app.config.ts no longer carries the transfer-cache options this step replaces'
$script:configNotRestored = 'app.config.ts was not restored'
$script:rebuildFailedFormat = 'the rebuild after restoring app.config.ts exited {0}'
$script:plantBuildFailedFormat = 'the planted build exited {0}, so the spec never ran against the plant'
$script:noReportFormat = 'no JSON report (exit {0}): the plant did not run'
$script:detailFormat = 'exit {0}, passed {1}, failed {2}, not run {3}'
$script:notRedAloneFormat = 'the hydration test did not go red alone: {0}'
$script:controlNotPassedFormat = 'the navigation control did not pass under the plant: {0}'

function Stop-Plant([string]$Reason) {
    Write-Output $Reason
    exit 1
}

$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$appConfig = Join-Path $repo $script:appConfigRelativePath
$original = [IO.File]::ReadAllText($appConfig)
$planted = $original.Replace($script:cacheOptionCall, $script:noCacheCall).Replace($script:cacheOptionImport, $script:noCacheImport)
if ($planted.Contains($script:cacheOption) -or -not $planted.Contains($script:noCacheCall)) {
    Stop-Plant $script:plantNotApplied
}
Set-Location -LiteralPath $repo
[IO.File]::WriteAllText($appConfig, $planted)
if (Test-Path -LiteralPath $ReportPath) { Remove-Item -LiteralPath $ReportPath -Force }
Set-Item -LiteralPath $script:reportVariablePath -Value $ReportPath
$plantBuildExit = $null
$plantExit = $null
$buildArguments = $script:buildArguments
$plantedSpecArguments = $script:plantedSpecArguments
try {
    $global:LASTEXITCODE = $null
    npm @buildArguments
    $plantBuildExit = $global:LASTEXITCODE
    $global:LASTEXITCODE = $null
    npx @plantedSpecArguments
    $plantExit = $global:LASTEXITCODE
}
finally {
    [IO.File]::WriteAllText($appConfig, $original)
    Remove-Item -LiteralPath $script:reportVariablePath -ErrorAction SilentlyContinue
}
if ([IO.File]::ReadAllText($appConfig) -ne $original) { Stop-Plant $script:configNotRestored }
$global:LASTEXITCODE = $null
npm @buildArguments
if ($global:LASTEXITCODE -ne 0) { Stop-Plant ($script:rebuildFailedFormat -f $global:LASTEXITCODE) }
if ($plantBuildExit -ne 0) { Stop-Plant ($script:plantBuildFailedFormat -f $plantBuildExit) }
if (-not (Test-Path -LiteralPath $ReportPath)) { Stop-Plant ($script:noReportFormat -f $plantExit) }
$stats = (Get-Content -LiteralPath $ReportPath -Raw | ConvertFrom-Json).stats
$detail = $script:detailFormat -f $plantExit, $stats.expected, $stats.unexpected, $stats.skipped
if ($plantExit -eq 0 -or $stats.unexpected -ne 1) { Stop-Plant ($script:notRedAloneFormat -f $detail) }
if ($stats.expected -ne 1) { Stop-Plant ($script:controlNotPassedFormat -f $detail) }
Write-Host $detail
exit 0
