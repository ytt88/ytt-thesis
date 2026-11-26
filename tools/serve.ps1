# =========================================================
# YTT 碩論 — 本機預覽伺服器
# 用法：powershell -NoProfile -ExecutionPolicy Bypass -File tools\serve.ps1
# 然後用瀏覽器打開 http://localhost:8377/ ；關掉這個視窗即停止。
# =========================================================
param([int]$Port = 8377)

$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\')
$rootPrefix = $root + '\'

$types = @{
  '.html' = 'text/html; charset=utf-8'
  '.htm'  = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.mjs'  = 'application/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.md'   = 'text/markdown; charset=utf-8'
  '.txt'  = 'text/plain; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.gif'  = 'image/gif'
  '.webp' = 'image/webp'
  '.ico'  = 'image/x-icon'
  '.mp4'  = 'video/mp4'
  '.m4v'  = 'video/mp4'
  '.webm' = 'video/webm'
  '.mov'  = 'video/quicktime'
  '.ogv'  = 'video/ogg'
  '.mp3'  = 'audio/mpeg'
  '.wav'  = 'audio/wav'
  '.m4a'  = 'audio/mp4'
  '.ogg'  = 'audio/ogg'
  '.aac'  = 'audio/aac'
  '.flac' = 'audio/flac'
  '.pdf'  = 'application/pdf'
  '.woff' = 'font/woff'
  '.woff2'= 'font/woff2'
  '.vtt'  = 'text/vtt; charset=utf-8'
}

function Send-Text($res, [int]$code, [string]$text) {
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($text)
  $res.StatusCode = $code
  $res.ContentType = 'text/plain; charset=utf-8'
  $res.ContentLength64 = $bytes.Length
  $res.OutputStream.Write($bytes, 0, $bytes.Length)
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
try {
  $listener.Start()
} catch {
  Write-Host "無法啟動伺服器（連接埠 $Port 可能已被使用）：$($_.Exception.Message)"
  exit 1
}
Write-Host "YTT 碩論 本機預覽：http://localhost:$Port/"
Write-Host "網站資料夾：$root"
Write-Host "按 Ctrl+C 或關閉視窗即可停止。"

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    $status = 200
    $rel = ''
    try {
      $res.AddHeader('Cache-Control', 'no-cache')
      if ($req.HttpMethod -ne 'GET' -and $req.HttpMethod -ne 'HEAD') {
        $status = 405; Send-Text $res 405 'Method Not Allowed'; continue
      }
      $rel = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)
      $rel = $rel.TrimStart('/').Replace('/', '\')
      if ($rel -match '[:*?"<>|]' -or $rel.IndexOf([char]0) -ge 0) {
        $status = 400; Send-Text $res 400 'Bad Request'; continue
      }
      $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel))
      # 防止路徑穿越：最終路徑一定要在網站資料夾之內
      if (-not ($full -eq $root -or $full.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase))) {
        $status = 403; Send-Text $res 403 'Forbidden'; continue
      }
      if (Test-Path -LiteralPath $full -PathType Container) {
        $full = Join-Path $full 'index.html'
      }
      if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
        $status = 404; Send-Text $res 404 ('Not Found: ' + $rel); continue
      }

      $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
      $ctype = $types[$ext]
      if (-not $ctype) { $ctype = 'application/octet-stream' }
      $len = (Get-Item -LiteralPath $full).Length
      $start = [int64]0
      $end = [int64]($len - 1)

      # 支援 Range（影片可以拖曳進度條）
      $range = $req.Headers['Range']
      if ($range -and $range -match '^bytes=(\d*)-(\d*)$') {
        $a = $Matches[1]; $b = $Matches[2]
        if ($a -ne '') {
          $start = [int64]$a
          if ($b -ne '') { $end = [Math]::Min([int64]$b, $len - 1) }
        } elseif ($b -ne '') {
          $start = [Math]::Max([int64]0, $len - [int64]$b)
        }
        if ($start -ge $len -or $start -gt $end) {
          $res.AddHeader('Content-Range', "bytes */$len")
          $status = 416; Send-Text $res 416 'Range Not Satisfiable'; continue
        }
        $status = 206
        $res.AddHeader('Content-Range', "bytes $start-$end/$len")
      }

      $count = [int64]($end - $start + 1)
      if ($count -lt 0) { $count = 0 }
      $res.StatusCode = $status
      $res.ContentType = $ctype
      $res.AddHeader('Accept-Ranges', 'bytes')
      $res.ContentLength64 = $count
      if ($req.HttpMethod -eq 'GET' -and $count -gt 0) {
        $fs = [System.IO.File]::Open($full, 'Open', 'Read', 'ReadWrite')
        try {
          [void]$fs.Seek($start, 'Begin')
          $buf = New-Object byte[] 65536
          $left = $count
          while ($left -gt 0) {
            $n = $fs.Read($buf, 0, [int][Math]::Min([int64]$buf.Length, $left))
            if ($n -le 0) { break }
            $res.OutputStream.Write($buf, 0, $n)
            $left -= $n
          }
        } finally {
          $fs.Dispose()
        }
      }
    } catch {
      # 瀏覽器中途取消（例如拖曳影片）會丟出例外，忽略即可
      try { if ($status -eq 200) { $status = 500; Send-Text $res 500 'Server Error' } } catch {}
    } finally {
      try { $res.Close() } catch {}
      Write-Host ("{0} {1} /{2}" -f $status, $req.HttpMethod, $rel.Replace('\', '/'))
    }
  }
} finally {
  $listener.Stop()
  $listener.Close()
}
