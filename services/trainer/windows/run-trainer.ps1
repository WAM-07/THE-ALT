# Keeps ALT's trainer running on this PC: the SSH tunnel to the beta server, then trainer.py. If either stops (the
# connection drops, the trainer crashes), it is started again within 20 seconds. install-autostart.ps1 runs this at
# sign-in, so turning the PC on is enough: the trainer takes back its own unfinished training first (it carries on
# from its last saved step), then the oldest one waiting.
# Settings come from services\trainer\.env (made by deploy/beta/add-trainer.sh): ALT_TUNNEL_HOST, ALT_TUNNEL_USER,
# ALT_TUNNEL_PORT; the tunnel key is services\trainer\tunnel_key. Logs: services\trainer\logs\.
# It also serves the trained AIs (owner, 2026-12-06): inference.py on 127.0.0.1:4600 and a second tunnel that opens
# that port on the server only (ALT Core's ADAPTER_INFERENCE_URL), kept apart so trainings never depend on it.
# ALT_INFERENCE=0 in .env turns serving off.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $here '.env'
$key = Join-Path $here 'tunnel_key'
$known = Join-Path $here 'known_hosts'
$python = Join-Path $here '.venv\Scripts\python.exe'
$logs = Join-Path $here 'logs'
New-Item -ItemType Directory -Force $logs | Out-Null

function Read-TrainerEnv {
  $values = @{}
  foreach ($line in Get-Content $envFile) {
    if ($line -match '^\s*([A-Z_]+)\s*=\s*(.*)$') { $values[$Matches[1]] = $Matches[2].Trim().Trim('"') }
  }
  return $values
}

function Write-Log([string]$message) {
  $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $message"
  Add-Content -Path (Join-Path $logs 'runner.log') -Value $line
  Write-Host $line
}

foreach ($f in @($envFile, $key, $python)) {
  if (-not (Test-Path $f)) { throw "Missing $f (see services/trainer/README.md, `"The trainer PC for the beta server`")." }
}
$cfg = Read-TrainerEnv
$port = if ($cfg['ALT_TUNNEL_PORT']) { $cfg['ALT_TUNNEL_PORT'] } else { '4700' }
$sshArgs = @('-N', '-i', $key, '-L', "${port}:127.0.0.1:4000",
  '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=3',
  '-o', 'StrictHostKeyChecking=accept-new', '-o', "UserKnownHostsFile=$known", '-o', 'BatchMode=yes',
  "$($cfg['ALT_TUNNEL_USER'])@$($cfg['ALT_TUNNEL_HOST'])")
$serve = $cfg['ALT_INFERENCE'] -ne '0'
$inferencePort = if ($cfg['ALT_INFERENCE_PORT']) { $cfg['ALT_INFERENCE_PORT'] } else { '4600' }
$serveArgs = @('-N', '-i', $key, '-R', "127.0.0.1:${inferencePort}:127.0.0.1:${inferencePort}",
  '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=3',
  '-o', 'StrictHostKeyChecking=accept-new', '-o', "UserKnownHostsFile=$known", '-o', 'BatchMode=yes',
  "$($cfg['ALT_TUNNEL_USER'])@$($cfg['ALT_TUNNEL_HOST'])")
$env:PYTHONUNBUFFERED = '1'

$tunnel = $null
$trainer = $null
$back = $null
$inference = $null
Write-Log "ALT trainer runner started ($($cfg['TRAINER_NAME']))"
while ($true) {
  if ($null -eq $tunnel -or $tunnel.HasExited) {
    if ($null -ne $tunnel) { Write-Log "tunnel stopped (exit $($tunnel.ExitCode)); reconnecting" }
    $tunnel = Start-Process ssh -ArgumentList $sshArgs -WindowStyle Hidden -PassThru `
      -RedirectStandardError (Join-Path $logs 'tunnel.err.log') -RedirectStandardOutput (Join-Path $logs 'tunnel.out.log')
    Start-Sleep -Seconds 5
  }
  if ($null -eq $trainer -or $trainer.HasExited) {
    if ($null -ne $trainer) { Write-Log "trainer stopped (exit $($trainer.ExitCode)); starting it again" }
    $stamp = Get-Date -Format 'yyyy-MM-dd'
    $trainer = Start-Process $python -ArgumentList 'trainer.py' -WorkingDirectory $here -WindowStyle Hidden -PassThru `
      -RedirectStandardOutput (Join-Path $logs "trainer-$stamp.log") -RedirectStandardError (Join-Path $logs "trainer-$stamp.err.log")
  }
  if ($serve -and ($null -eq $inference -or $inference.HasExited)) {
    if ($null -ne $inference) { Write-Log "inference server stopped (exit $($inference.ExitCode)); starting it again" }
    $stamp = Get-Date -Format 'yyyy-MM-dd'
    $inference = Start-Process $python -ArgumentList '-m', 'uvicorn', 'inference:app', '--host', '127.0.0.1', '--port', $inferencePort `
      -WorkingDirectory $here -WindowStyle Hidden -PassThru `
      -RedirectStandardOutput (Join-Path $logs "inference-$stamp.log") -RedirectStandardError (Join-Path $logs "inference-$stamp.err.log")
  }
  if ($serve -and ($null -eq $back -or $back.HasExited)) {
    if ($null -ne $back) { Write-Log "serving tunnel stopped (exit $($back.ExitCode)); reconnecting" }
    $back = Start-Process ssh -ArgumentList $serveArgs -WindowStyle Hidden -PassThru `
      -RedirectStandardError (Join-Path $logs 'serve-tunnel.err.log') -RedirectStandardOutput (Join-Path $logs 'serve-tunnel.out.log')
  }
  Start-Sleep -Seconds 20
}
