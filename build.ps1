#requires -Version 7.0
param([switch]$SkipTests)
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
Set-Location -LiteralPath $projectRoot
$env:DOTNET_CLI_HOME = Join-Path $projectRoot 'artifacts\dotnet-home'
$env:NUGET_PACKAGES = Join-Path $projectRoot 'artifacts\packages'
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_ADD_GLOBAL_TOOLS_TO_PATH = '0'
$env:DOTNET_GENERATE_ASPNET_CERTIFICATE = 'false'
[xml]$appProject = Get-Content -LiteralPath 'src\CompUsage.App\CompUsage.App.csproj' -Raw
$version = [string]$appProject.Project.PropertyGroup.Version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'The application version must have three numeric components.' }

function Invoke-Checked([string]$File, [string[]]$Arguments) {
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$File failed with exit code $LASTEXITCODE" }
}

$stage = Join-Path $projectRoot ('artifacts/pack/' + [guid]::NewGuid().ToString('N'))
$publish = Join-Path $stage 'publish'
$packages = Join-Path $stage 'packages'
$releaseDirectory = Join-Path $projectRoot 'artifacts/release'
Invoke-Checked 'dotnet' @('tool', 'restore')
Invoke-Checked 'dotnet' @('restore', 'CompUsage.slnx', '--source', 'https://api.nuget.org/v3/index.json', '-r', 'win-x64', '-p:SelfContained=true')
if (-not $SkipTests) {
    Invoke-Checked 'dotnet' @('run', '--project', 'tests\CompUsage.Checks', '-c', 'Release', '--no-restore')
    Invoke-Checked 'dotnet' @('run', '--project', 'tests\CompUsage.WindowsChecks', '-c', 'Release', '--no-restore')
    Invoke-Checked 'npm.cmd' @('ci', '--cache', 'artifacts\npm-cache')
    Invoke-Checked 'npm.cmd' @('test')
}
Invoke-Checked 'dotnet' @('publish', 'src\CompUsage.App', '-c', 'Release', '-r', 'win-x64', '--self-contained', 'true', '--no-restore', '-p:DebugType=None', '-p:DebugSymbols=false', "-p:PathMap=$projectRoot=/_", '-o', $publish)
if (-not $SkipTests) {
    $monitorCheck = Start-Process -FilePath (Join-Path $publish 'CompUsage.exe') -ArgumentList '--verify-activity-monitor' -WindowStyle Hidden -PassThru -Wait
    if ($monitorCheck.ExitCode -ne 0) { throw "Activity monitor verification failed with exit code $($monitorCheck.ExitCode)" }
}
Copy-Item -LiteralPath 'README.md', 'THIRD-PARTY-NOTICES.md' -Destination $publish
$runtimeConfig = Get-Content -LiteralPath (Join-Path $publish 'CompUsage.runtimeconfig.json') -Raw | ConvertFrom-Json
$runtimeVersion = ($runtimeConfig.runtimeOptions.includedFrameworks | Where-Object name -eq 'Microsoft.NETCore.App').version
$runtimePackage = Join-Path $env:NUGET_PACKAGES "microsoft.netcore.app.runtime.win-x64\$runtimeVersion"
New-Item -ItemType Directory -Force -Path (Join-Path $publish 'licenses') | Out-Null
Copy-Item -LiteralPath (Join-Path $runtimePackage 'LICENSE.TXT') -Destination (Join-Path $publish 'licenses\dotnet-LICENSE.txt')
Copy-Item -LiteralPath (Join-Path $runtimePackage 'THIRD-PARTY-NOTICES.TXT') -Destination (Join-Path $publish 'licenses\dotnet-THIRD-PARTY-NOTICES.txt')

# CompUsage is already the data directory under LocalAppData. Never install into that folder.
$packId = 'CompUsage.Desktop'
Invoke-Checked 'dotnet' @('tool', 'run', 'vpk', '--', 'pack',
    '--packId', $packId, '--packTitle', 'CompUsage', '--packVersion', $version, '--packAuthors', 'attixray',
    '--packDir', $publish, '--mainExe', 'CompUsage.exe', '--runtime', 'win-x64', '--framework', 'webview2',
    '--icon', 'src/CompUsage.App/Assets/CompUsage.ico', '--shortcuts', 'StartMenuRoot', '--channel', 'win',
    '--outputDir', $packages)

$full = "$packId-$version-full.nupkg"
$feed = Get-Content -LiteralPath (Join-Path $packages 'releases.win.json') -Raw | ConvertFrom-Json
if ($feed.Assets.Count -ne 1 -or $feed.Assets[0].FileName -cne $full -or
    $feed.Assets[0].SHA256 -ne (Get-FileHash -LiteralPath (Join-Path $packages $full) -Algorithm SHA256).Hash) {
    throw 'The Windows update feed does not match the full package.'
}
if (-not $SkipTests) {
    Invoke-Checked 'dotnet' @('run', '--project', 'tests/CompUsage.WindowsChecks', '-c', 'Release', '--no-build', '--', '--verify-update', $packages, $version)
}
New-Item -ItemType Directory -Force -Path $releaseDirectory | Out-Null
$checksums = foreach ($asset in "$packId-win-Setup.exe", "$packId-win-Portable.zip", $full, 'releases.win.json') {
    $source = Join-Path $packages $asset
    Copy-Item -LiteralPath $source -Destination $releaseDirectory
    $hash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $asset"
}
[System.IO.File]::WriteAllText((Join-Path $releaseDirectory 'SHA256SUMS.txt'), ($checksums -join "`n") + "`n", [System.Text.UTF8Encoding]::new($false))
$checksums
