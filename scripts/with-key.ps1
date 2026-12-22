# Runs a command with the saved keys in its environment only: .\scripts\with-key.ps1 node scripts/fetch-genrank.mjs
$dir = Join-Path $HOME ".gwidongnyang"
Get-ChildItem $dir -Filter *.dpapi | ForEach-Object {
  $s = Get-Content $_.FullName | ConvertTo-SecureString
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { Set-Item "env:$($_.BaseName)" ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}
$rest = @($args | Select-Object -Skip 1)
& $args[0] @rest
exit $LASTEXITCODE
