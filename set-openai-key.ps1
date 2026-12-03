# Saves your OpenAI API key into .env.local (this folder) for the local Forma server.
# The key is typed hidden, is never printed, and .env.local is ignored by git.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$file = Join-Path $here '.env.local'
Write-Host ''
Write-Host 'Forma Takeoff Studio - set OpenAI key' -ForegroundColor Green
Write-Host 'Paste your key (right-click or Ctrl+V), then press Enter. It will not show on screen.'
$secure = Read-Host -AsSecureString 'OpenAI key'
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr).Trim().Trim('"', "'") }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
if (-not $key) { Write-Host 'Nothing was entered. No changes made.' -ForegroundColor Yellow; Read-Host 'Press Enter to close'; exit 1 }
if ($key -match '\s') { Write-Host 'The key contains spaces or line breaks. Copy it again and retry. No changes made.' -ForegroundColor Yellow; Read-Host 'Press Enter to close'; exit 1 }
if ($key -notmatch '^sk-[A-Za-z0-9_\-]{20,}$') { Write-Host "That is not an OpenAI key ($($key.Length) characters; a key starts with sk- and is much longer). No changes made." -ForegroundColor Yellow; Read-Host 'Press Enter to close'; exit 1 }
$lines = @()
if (Test-Path $file) { $lines = @(Get-Content $file | Where-Object { $_ -notmatch '^\s*OPENAI_API_KEY\s*=' }) }
$lines += "OPENAI_API_KEY=$key"
[IO.File]::WriteAllLines($file, [string[]]$lines, (New-Object Text.UTF8Encoding($false)))
$key = $null
Write-Host ''
Write-Host 'Saved. Close this window and go back to Claude.' -ForegroundColor Green
Read-Host 'Press Enter to close'
