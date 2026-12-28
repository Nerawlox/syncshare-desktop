param([switch]$Remove)
$ErrorActionPreference = 'Stop'
$key = 'HKCU:\Software\Mozilla\NativeMessagingHosts\local.syncshare.desktop'
$manifest = Join-Path $PSScriptRoot 'native.json'
if (Test-Path -LiteralPath $key) {
  if ((Get-Item -LiteralPath $key).GetValue('') -ne $manifest) { throw 'Another installation already registered.' }
  if ($Remove) { Remove-Item -LiteralPath $key; return }
}
if ($Remove) { return }
$exe = Join-Path $PSScriptRoot 'SyncShare Desktop.exe'
if (!(Test-Path -LiteralPath $exe)) { throw 'Missing executable' }
$data = @{name='local.syncshare.desktop';description='SyncShare Desktop';path=$exe;type='stdio';allowed_extensions=@('syncshare-window@local.invalid')} | ConvertTo-Json
[IO.File]::WriteAllText($manifest,$data,[Text.UTF8Encoding]::new($false))
New-Item -Path $key -Force | Out-Null
Set-Item -LiteralPath $key -Value $manifest
Write-Host 'Firefox connection registered.'
