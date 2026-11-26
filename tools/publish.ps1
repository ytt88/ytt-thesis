# Commit all changes in the site folder and publish to GitHub Pages.
# Usage: powershell -NoProfile -ExecutionPolicy Bypass -File tools\publish.ps1 -Message "commit message"
param([string]$Message = "Update site content")

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

git add -A
git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
    Write-Output "Nothing to publish."
    exit 0
}
git commit -q -m $Message
if ($LASTEXITCODE -ne 0) { throw "git commit failed" }

# Pull remote edits made on the GitHub web editor first, then push.
git pull -q --rebase origin gh-pages
if ($LASTEXITCODE -ne 0) { throw "git pull --rebase failed; resolve conflicts manually" }

# gh-pages = branch GitHub Pages serves and the web edit links target; main is kept as a mirror.
git push -q origin main main:gh-pages
if ($LASTEXITCODE -ne 0) { throw "git push failed" }
Write-Output "Published: https://ytt88.github.io/ytt-thesis/"
