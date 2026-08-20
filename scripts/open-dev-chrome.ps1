# 用独立、无扩展的 Chrome 打开本项目前端（不影响你平时用的 Chrome）
# 用法：先 yarn dev，再执行本脚本；或 yarn open:chrome

param(
  [string]$Url = "http://127.0.0.1:5173/"
)

$candidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe"
)

$browser = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) {
  Write-Error "未找到 Chrome 或 Edge，请手动安装后重试。"
  exit 1
}

$profile = Join-Path $env:TEMP "digital-twin-platform-browser"
New-Item -ItemType Directory -Force -Path $profile | Out-Null

Write-Host "启动无扩展浏览器: $browser"
Write-Host "打开: $Url"
Start-Process -FilePath $browser -ArgumentList @(
  "--user-data-dir=$profile",
  "--disable-extensions",
  "--no-first-run",
  "--no-default-browser-check",
  $Url
)
