param(
    [Parameter(Mandatory)][string]$ProjectKey,
    [string]$PullRequest,
    [string]$Branch,
    [string]$Server = 'https://sonarcloud.io'
)

if ([string]::IsNullOrWhiteSpace($env:SONAR_TOKEN)) {
    Write-Output '::error::SONAR_TOKEN is not set'
    exit 1
}
if (-not [string]::IsNullOrWhiteSpace($PullRequest)) { $scope = "pullRequest=$([Uri]::EscapeDataString($PullRequest))" }
elseif (-not [string]::IsNullOrWhiteSpace($Branch)) { $scope = "branch=$([Uri]::EscapeDataString($Branch))" }
else {
    Write-Output '::error::name the -PullRequest or the -Branch the analysis ran on'
    exit 1
}
$project = [Uri]::EscapeDataString($ProjectKey)
$auth = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("$($env:SONAR_TOKEN):"))
$headers = @{ Authorization = "Basic $auth" }

if ([string]::IsNullOrWhiteSpace($PullRequest)) {
    $measures = Invoke-RestMethod -Headers $headers -Uri "$Server/api/measures/component?component=$project&$scope&metricKeys=ncloc"
    $ncloc = @($measures.component.measures | Where-Object { $_.metric -ceq 'ncloc' })
    $lines = 0
    if ($ncloc.Count -ne 1 -or -not [int]::TryParse([string]$ncloc[0].value, [ref]$lines) -or $lines -le 0) {
        Write-Output "::error::the Sonar analysis on $scope holds no lines of code, so its sources were never analyzed"
        exit 1
    }
    Write-Output "$lines lines of code analyzed on $scope"
}
else { Write-Output "a pull request analysis that changes no source carries no ncloc, so the lines-of-code check runs on the branch analysis after the merge" }

$report = Invoke-RestMethod -Headers $headers -Uri "$Server/api/issues/search?componentKeys=$project&$scope&issueStatuses=OPEN,CONFIRMED&ps=500"
foreach ($issue in $report.issues) {
    Write-Output "::error file=$($issue.component -replace '^[^:]*:'),line=$($issue.line)::$($issue.rule) $($issue.message)"
}
Write-Output "$($report.total) open Sonar issue(s) on $scope"
if ($null -eq $report.total -or $report.total -ne 0) { exit 1 }
exit 0
