Set-StrictMode -Version Latest
$script:resultsFileName = 'playwright-results.xml'
$script:settingsRelativePath = 'e2e\e2e-settings.json'
$script:missingResultsFormat = '{0} missing'
$script:executedFormat = 'executed {0} (tests {1}, skipped {2}), floor {3}'

$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$results = Join-Path $repo $script:resultsFileName
if (-not (Test-Path -LiteralPath $results -PathType Leaf)) {
    Write-Host ($script:missingResultsFormat -f $script:resultsFileName)
    exit 1
}
$floor = [int](Get-Content -LiteralPath (Join-Path $repo $script:settingsRelativePath) -Raw | ConvertFrom-Json).executedTestFloor
$suites = ([xml](Get-Content -LiteralPath $results -Raw)).testsuites
$tests = [int]$suites.tests
$skipped = [int]$suites.skipped
$executed = $tests - $skipped
Write-Host ($script:executedFormat -f $executed, $tests, $skipped, $floor)
if ($floor -le 0 -or $executed -lt $floor) { exit 1 }
exit 0
