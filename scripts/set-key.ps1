# Saves an API key outside the repository, encrypted for this Windows user (DPAPI). The key is never shown or logged.
param([string]$Name = "GENRANK_API_KEY")
$dir = Join-Path $HOME ".gwidongnyang"
New-Item -ItemType Directory -Force $dir | Out-Null
$secret = Read-Host "$Name 붙여넣고 Enter (화면에 보이지 않습니다)" -AsSecureString
if ($secret.Length -lt 10) { Write-Host "입력이 비었거나 너무 짧습니다. 저장하지 않았습니다."; exit 1 }
if ($Name -eq "GENRANK_API_KEY") {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  try { $ok = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) -cmatch '^grk_[A-Za-z0-9_-]{64}$' }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
  if (-not $ok) { Write-Host "GenRank 키 형식이 아닙니다 (grk_ 로 시작하는 68자). 들어온 길이: $($secret.Length). 저장하지 않았습니다."; exit 1 }
}
$secret | ConvertFrom-SecureString | Out-File -Encoding ascii (Join-Path $dir "$Name.dpapi")
Write-Host "저장했습니다: $Name (암호화, 저장소 밖)"
