# Starts the Teams test path on Windows: Flagsmith and the demo shop in Docker, Flagbot on this machine, then Agents Playground.
# Run from anywhere: powershell -ExecutionPolicy Bypass -File scripts\start-local.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

function Read-EnvSetting([string]$name, [string]$fallback) {
  # Reads one non-secret setting from .env, so the URLs match the ports compose uses.
  $line = Get-Content .env | Where-Object { $_ -match "^$name=" } | Select-Object -Last 1
  if ($line) {
    $value = ($line -split '=', 2)[1].Trim().Trim('"')
    if ($value) { return $value }
  }
  return $fallback
}

function Test-Port([int]$port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try { $client.Connect('127.0.0.1', $port); return $true } catch { return $false } finally { $client.Close() }
}

function Wait-Until([scriptblock]$check, [string]$what, [int]$seconds) {
  for ($i = 0; $i -lt $seconds; $i++) {
    if (& $check) { return }
    Start-Sleep -Seconds 1
  }
  throw "Timed out waiting for $what."
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker is not installed or not on PATH.' }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 22.13 or newer is needed: https://nodejs.org' }
$nodeVersion = [version](node -p 'process.versions.node')
if ($nodeVersion -lt [version]'22.13.0') { throw "Node.js 22.13 or newer is needed (found $nodeVersion)." }
if (-not (Test-Path .env)) { throw 'No .env yet. Run: Copy-Item .env.example .env, then follow the README Quick start.' }

$flagsmithPort = Read-EnvSetting 'FLAGSMITH_PORT' '8000'
$teamsPort = Read-EnvSetting 'TEAMS_PORT' '3978'
$demoPort = Read-EnvSetting 'DEMO_PORT' '3000'
$webhookPort = Read-EnvSetting 'FLAGBOT_WEBHOOK_PORT' '3979'

Write-Host "Starting Flagsmith and the demo shop in Docker..."
# The Docker bot would hold the Teams and webhook ports and share the Slack token, so it stays stopped.
docker compose stop flagbot
docker compose up -d flagsmith flagsmith-task-processor demo-app
if ($LASTEXITCODE -ne 0) { throw 'docker compose up failed.' }
Wait-Until {
  try { (Invoke-WebRequest "http://localhost:$flagsmithPort/health/liveness/" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false }
} "Flagsmith on port $flagsmithPort" 180

if (-not (Test-Path node_modules)) {
  Write-Host 'Installing dependencies...'
  npm install
  if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}

# Set for this run only, so .env keeps working for the Docker bot.
$env:FLAGSMITH_API_URL = "http://localhost:$flagsmithPort/api/v1"
$env:TEAMS_LOCAL = 'true'

Write-Host 'Starting Flagbot...'
$bot = Start-Process -FilePath 'npm.cmd' -ArgumentList 'run', 'dev' -NoNewWindow -PassThru
try {
  Wait-Until { Test-Port ([int]$teamsPort) } "Flagbot on port $teamsPort (check the log above for a missing .env key)" 90

  Write-Host ''
  Write-Host "Demo shop:  http://localhost:$demoPort"
  Write-Host "Flagsmith:  http://localhost:$flagsmithPort"
  Write-Host "Webhook URL for this setup: http://host.docker.internal:$webhookPort/webhooks/flagsmith"
  Write-Host 'Opening Agents Playground (first run downloads it). Press Ctrl+C to stop everything.'
  Write-Host ''
  npx -y -p @microsoft/m365agentsplayground agentsplayground -e "http://localhost:$teamsPort/api/messages" -c msteams
} finally {
  # npm starts child processes, so stop the whole tree.
  taskkill /PID $bot.Id /T /F | Out-Null
  Write-Host 'Flagbot stopped. Flagsmith and the demo shop keep running: docker compose stop to stop them.'
}
