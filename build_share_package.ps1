$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$distDir = Join-Path $root 'dist'
$webDeployDir = Join-Path $distDir 'web-deploy'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

Write-Output 'Dang chuan bi thu muc dist/ ...'
if (Test-Path $distDir) {
  Remove-Item $distDir -Recurse -Force
}
New-Item -ItemType Directory -Path $distDir -Force | Out-Null
New-Item -ItemType Directory -Path $webDeployDir -Force | Out-Null

# 1. Xay dung ban 1 tep doc lap SoanDe_ToanTin_PTDTNT_TayNinh.html
$indexPath = Join-Path $root 'index.html'
$indexHtml = [System.IO.File]::ReadAllText($indexPath, [System.Text.Encoding]::UTF8)

$faviconBytes = [System.IO.File]::ReadAllBytes((Join-Path $root 'favicon.svg'))
$faviconDataUri = 'data:image/svg+xml;base64,' + [Convert]::ToBase64String($faviconBytes)

$cssText = [System.IO.File]::ReadAllText((Join-Path $root 'css\styles.css'), [System.Text.Encoding]::UTF8)
# Tranh chuoi </style trong CSS neu co
$cssText = $cssText -replace '(?i)</style', '<\/style'

# Loai bo manifest trong ban single-file (tranh loi 404 khi mo qua file:///)
$singleHtml = $indexHtml
$singleHtml = [regex]::Replace($singleHtml, '<link\s+rel="manifest"[^>]*>\s*\r?\n?', '')

# Nhung inline favicon SVG
$singleHtml = [regex]::Replace(
  $singleHtml,
  '<link\s+rel="icon"[^>]*href="favicon\.svg"[^>]*>',
  [System.Text.RegularExpressions.MatchEvaluator]{ param($m) "<link rel=""icon"" type=""image/svg+xml"" href=""$faviconDataUri"">" }
)

# Nhung inline CSS bang MatchEvaluator de khong hong ky tu $ trong CSS
$singleHtml = [regex]::Replace(
  $singleHtml,
  '<link\s+rel="stylesheet"\s+href="css/styles\.css[^"]*">',
  [System.Text.RegularExpressions.MatchEvaluator]{ param($m) "<style>`n$cssText`n  </style>" }
)

# Nhung tuan tu toan bo <script src="js/..."></script> thanh <script> inline
$scriptMatches = [regex]::Matches($singleHtml, '<script\s+src="(js/[^"?]+\.js)(?:\?[^"]*)?"></script>')
if ($scriptMatches.Count -eq 0) {
  throw 'Khong tim thay the script js/*.js trong index.html'
}

$jsBlocks = New-Object System.Collections.Generic.List[string]
foreach ($sm in $scriptMatches) {
  $relJs = $sm.Groups[1].Value -replace '/', '\'
  $fullJs = Join-Path $root $relJs
  if (-not (Test-Path $fullJs)) {
    throw "Khong tim thay tep JS: $fullJs"
  }
  $jsContent = [System.IO.File]::ReadAllText($fullJs, [System.Text.Encoding]::UTF8)
  # Escape </script de khong dong som the HTML script (ke ca trong regex hay string literal)
  $jsContent = [regex]::Replace($jsContent, '(?i)</script', '<\/script')
  $jsBlocks.Add("/* === $($sm.Groups[1].Value) === */`n$jsContent")
}

$firstMatch = $scriptMatches[0]
$lastMatch = $scriptMatches[$scriptMatches.Count - 1]
$beforeScripts = $singleHtml.Substring(0, $firstMatch.Index)
$afterScripts = $singleHtml.Substring($lastMatch.Index + $lastMatch.Length)
$combinedJs = [string]::Join("`n`n", $jsBlocks)
$singleHtml = $beforeScripts + "<script>`n" + $combinedJs + "`n  </script>" + $afterScripts

$singleOutPath = Join-Path $distDir 'SoanDe_ToanTin_PTDTNT_TayNinh.html'
[System.IO.File]::WriteAllText($singleOutPath, $singleHtml, $utf8NoBom)

# 2. Chuan bi goi Web tinh dist/web-deploy/ va file nen dist/SoanDe_ToanTin_PTDTNT_WebDeploy.zip
Copy-Item -Path (Join-Path $root 'index.html') -Destination (Join-Path $webDeployDir 'index.html')
Copy-Item -Path (Join-Path $root 'manifest.webmanifest') -Destination (Join-Path $webDeployDir 'manifest.webmanifest')
Copy-Item -Path (Join-Path $root 'favicon.svg') -Destination (Join-Path $webDeployDir 'favicon.svg')

$webCssDir = Join-Path $webDeployDir 'css'
$webJsDir = Join-Path $webDeployDir 'js'
New-Item -ItemType Directory -Path $webCssDir -Force | Out-Null
New-Item -ItemType Directory -Path $webJsDir -Force | Out-Null

Copy-Item -Path (Join-Path $root 'css\styles.css') -Destination (Join-Path $webCssDir 'styles.css')
Copy-Item -Path (Join-Path $root 'js\*.js') -Destination $webJsDir

$headersTxt = @"
/index.html
  Cache-Control: no-cache

/manifest.webmanifest
  Content-Type: application/manifest+json; charset=utf-8
  Cache-Control: no-cache

/css/*
  Cache-Control: public, max-age=3600

/js/*
  Cache-Control: public, max-age=3600
"@
[System.IO.File]::WriteAllText((Join-Path $webDeployDir '_headers'), $headersTxt, $utf8NoBom)

$webZipPath = Join-Path $distDir 'SoanDe_ToanTin_PTDTNT_WebDeploy.zip'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zipStream = [System.IO.File]::Open($webZipPath, [System.IO.FileMode]::Create)
try {
  $archive = New-Object System.IO.Compression.ZipArchive($zipStream, [System.IO.Compression.ZipArchiveMode]::Create, $false)
  $baseLen = $webDeployDir.TrimEnd('\').Length + 1
  Get-ChildItem -Path $webDeployDir -Recurse -File | ForEach-Object {
    $entryName = $_.FullName.Substring($baseLen) -replace '\\', '/'
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $_.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
  $archive.Dispose()
} finally {
  $zipStream.Dispose()
}

# 3. Tao tep huong dan chia se cho dong nghiep
$guideTxt = @"
====================================================================
HƯỚNG DẪN CHIA SẺ ỨNG DỤNG SOẠN MA TRẬN – ĐẶC TẢ – ĐỀ KIỂM TRA
TỔ TOÁN – TIN | TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH
====================================================================

Bộ sản phẩm đóng gói trong thư mục này gồm 2 hình thức chia sẻ tiện lợi
để đồng nghiệp trong Tổ sử dụng ngay khi có kết nối Internet:

--------------------------------------------------------------------
CÁCH 1: GỬI 1 TỆP DUY NHẤT QUA ZALO / EMAIL / GOOGLE DRIVE (NHANH NHẤT)
--------------------------------------------------------------------
- Tệp sử dụng: SoanDe_ToanTin_PTDTNT_TayNinh.html
- Cách gửi: Gửi trực tiếp tệp này qua Zalo nhóm Tổ hoặc Google Drive.
- Cách đồng nghiệp dùng:
  1. Tải tệp về máy tính.
  2. Bấm đúp chuột để mở bằng Google Chrome hoặc Microsoft Edge.
  3. Khi có Internet, ứng dụng tự tải đủ bộ hiển thị công thức Toán (KaTeX),
     đọc tệp PDF (pdf.js) và xuất tệp PDF (html2canvas).
  4. Toàn bộ dữ liệu đề thi, ngân hàng câu hỏi và API Key (nếu dùng AI) được
     lưu cục bộ trên trình duyệt riêng của từng thầy cô (localStorage).

--------------------------------------------------------------------
CÁCH 2: ĐĂNG THÀNH LINK WEB HTTPS DÙNG CHUNG MIỄN PHÍ TRONG 30 GIÂY
--------------------------------------------------------------------
- Tệp / thư mục sử dụng:
  + Thư mục: web-deploy\
  + Hoặc tệp nén: SoanDe_ToanTin_PTDTNT_WebDeploy.zip
- Cách đăng miễn phí không cần cài đặt phần mềm:
  1. Truy cập https://app.netlify.com/drop (hoặc Cloudflare Pages / GitHub Pages).
  2. Kéo thả thư mục "web-deploy" (hoặc tệp "SoanDe_ToanTin_PTDTNT_WebDeploy.zip")
     vào trình duyệt.
  3. Hệ thống cấp ngay đường link dạng https://...netlify.app để thầy gửi vào
     nhóm Zalo Tổ; mọi giáo viên chỉ cần bấm link là dùng ngay trên máy tính hoặc
     điện thoại có Internet (hỗ trợ cài thành Web App / PWA trên trình duyệt).

--------------------------------------------------------------------
CHIA SẺ NGÂN HÀNG CÂU HỎI & ĐỀ ĐANG SOẠN GIỮA CÁC THẦY CÔ
--------------------------------------------------------------------
- Tại "Tab 5. Xuất Word / Excel & AI" -> mục "4. Chia sẻ & Sao lưu dữ liệu Tổ Toán – Tin (.json)":
  + Bấm "Xuất toàn bộ Hồ sơ + Ngân hàng (.json)" để gửi qua Zalo.
  + Đồng nghiệp mở app -> chọn "Khôi phục từ tệp (.json)" để nhận đồng bộ
    toàn bộ ngân hàng câu hỏi và ma trận mẫu của Tổ.
- Lưu ý: Tệp JSON sao lưu tự động không kèm API Key cá nhân để bảo mật.
"@
[System.IO.File]::WriteAllText((Join-Path $distDir 'HUONG_DAN_CHIA_SE.txt'), $guideTxt, $utf8NoBom)

Write-Output "Hoan tat dong goi vao: $distDir"
Get-ChildItem $distDir -File | Select-Object Name, Length | Format-Table -AutoSize
