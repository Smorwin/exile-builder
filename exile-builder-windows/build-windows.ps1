$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js 24 LTS is required. Install it from https://nodejs.org/ and reopen PowerShell.'
}

Write-Host 'Validating the Exile Builder reference data...'
npm run validate:data
if ($LASTEXITCODE -ne 0) { throw 'Reference data validation failed.' }

if (-not (Test-Path 'node_modules')) {
    Write-Host 'Installing dependencies...'
    npm install --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
}

Write-Host 'Building the Windows x64 installer...'
npm run dist:win
if ($LASTEXITCODE -ne 0) { throw 'Windows installer build failed.' }

Write-Host "Installer created in: $PSScriptRoot\dist"
