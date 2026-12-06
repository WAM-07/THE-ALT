# Makes this PC ALT's trainer whenever it is on: registers "ALT trainer" in Windows Task Scheduler, run at sign-in
# (hidden), and starts it now. Run once in PowerShell on the training PC, from services\trainer:
#   powershell -ExecutionPolicy Bypass -File windows\install-autostart.ps1
#   powershell -ExecutionPolicy Bypass -File windows\install-autostart.ps1 -Remove     (stop and remove it)
param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$task = 'ALT trainer'
$here = Split-Path -Parent $PSScriptRoot

if ($Remove) {
  Stop-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $task -Confirm:$false -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name = 'python.exe'" | Where-Object { $_.CommandLine -like '*trainer.py*' -or $_.CommandLine -like '*inference:app*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Get-CimInstance Win32_Process -Filter "Name = 'ssh.exe'" | Where-Object { $_.CommandLine -like '*alt-tunnel@*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Write-Host 'ALT trainer stopped and removed.'
  return
}

$key = Join-Path $here 'tunnel_key'
if (-not (Test-Path (Join-Path $here '.env')) -or -not (Test-Path $key)) {
  throw 'Copy .env and tunnel_key from the main PC (.data\trainer\) into services\trainer\ first.'
}
if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
  throw 'The OpenSSH client is missing: Settings > System > Optional features > Add "OpenSSH Client".'
}
# OpenSSH refuses a private key that other accounts can read: only this user.
icacls $key /inheritance:r /grant:r "$($env:USERNAME):(R)" | Out-Null

$runner = Join-Path $PSScriptRoot 'run-trainer.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$runner`"" -WorkingDirectory $here
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -Description 'ALT trainer: SSH tunnel to the beta server and trainer.py' -Force | Out-Null
Start-ScheduledTask -TaskName $task
Write-Host "Installed: '$task' starts when you sign in to Windows, and is running now. Logs: $here\logs"
