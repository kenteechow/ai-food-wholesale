# v0.37.0：Windows 冇 Python 都 build 到（同 build.py 一樣：合併 src、壓縮街道數據、抄音檔）
# 用法：powershell -ExecutionPolicy Bypass -File tools\build.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$py = Get-Content -Raw -Encoding UTF8 (Join-Path $root 'build.py')
# JS、CSS 次序照讀 build.py，唔使兩邊各自維護
$js = [regex]::Matches(([regex]::Match($py, "JS = \[(.*?)\]")).Groups[1].Value, "'([^']+)'") | ForEach-Object { $_.Groups[1].Value }
$css = [regex]::Matches(([regex]::Match($py, "CSS = \[(.*?)\]")).Groups[1].Value, "'([^']+)'") | ForEach-Object { $_.Groups[1].Value }
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Read-Src($f) { [System.IO.File]::ReadAllText((Join-Path $root "src\$f"), $utf8) }
function Compress-Osm($src) {
  $m = [regex]::Match($src, '^const OSMD = (\{.*\});\s*$', [System.Text.RegularExpressions.RegexOptions]'Multiline,Singleline')
  if (-not $m.Success) { return $src }
  $bytes = $utf8.GetBytes($m.Groups[1].Value)
  $ms = New-Object System.IO.MemoryStream
  $gz = New-Object System.IO.Compression.GZipStream($ms, [System.IO.Compression.CompressionLevel]::Optimal)
  $gz.Write($bytes, 0, $bytes.Length); $gz.Close()
  $z = [Convert]::ToBase64String($ms.ToArray())
  return $src.Substring(0, $m.Index) + "let OSMD = null; const OSMD_Z = '" + $z + "';`n"
}
$cssText = ($css | ForEach-Object { Read-Src $_ }) -join "`n"
$jsText = ($js | ForEach-Object { if ($_ -eq 'p_osm.js') { Compress-Osm (Read-Src $_) } else { Read-Src $_ } }) -join "`n"
$shell = Read-Src 'shell.html'
$html = $shell.Replace('/*CSS*/', $cssText).Replace('/*JS*/', $jsText)
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
foreach ($n in 'index.html', 'standalone.html') { [System.IO.File]::WriteAllText((Join-Path $dist $n), $html, $utf8) }
$sd = Join-Path $root 'src\sound'; $dd = Join-Path $dist 'sound'
if (Test-Path $sd) { if (Test-Path $dd) { Remove-Item -Recurse -Force $dd }; Copy-Item -Recurse $sd $dd }
"built $($html.Length) chars"
