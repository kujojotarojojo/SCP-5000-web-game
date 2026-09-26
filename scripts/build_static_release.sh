#!/bin/bash
# 构建静态网页版（Release 资产）：SCP-5000 网页离线版 zip
# v1.0.1：全资源相对路径（解压即玩/子目录服务器/file:// 均可）+ 使用说明 + 一键启动脚本
set -e
cd /home/z/my-project

VER="${VER:-v1.0.2}"
ZIP="download/scp5000-web-${VER}.zip"

echo "[1/5] 暂时移开 API 路由（与静态导出不兼容）..."
if [ -d src/app/api ]; then
  mv src/app/api /tmp/api_backup_dir
  trap 'mv /tmp/api_backup_dir src/app/api 2>/dev/null || true' EXIT
fi

echo "[2/5] 静态导出构建（assetPrefix=./ 相对路径）..."
rm -rf out
STATIC_EXPORT=1 bun run build 2>&1 | tail -6

echo "[3/5] 恢复 API 路由..."
[ -d /tmp/api_backup_dir ] && mv /tmp/api_backup_dir src/app/api && trap - EXIT

echo "[4/5] 附加启动脚本与使用说明，清理 RSC 冗余..."
# RSC payload / 404 相关文件对单页游戏无用途
rm -f out/__next*.txt out/index.txt out/_not-found.txt out/_not-found.html
rm -rf out/_not-found

cat > out/使用说明.txt << 'TXT'
SCP-5000 · 终焉之外 —— 网页版 ${VER} 使用说明
================================================

【方式一：直接双击（最简单）】
  双击 index.html，浏览器中即刻开始游戏。

【方式二：一键启动脚本】
  Windows ：双击「启动游戏.bat」
  macOS   ：双击「启动游戏.command」（首次请右键 → 打开）
  Linux   ：终端执行  ./启动游戏.sh

【方式三：本地静态服务器（兼容性最佳）】
  在「本文件夹里面」执行：
      python3 -m http.server 8080
  然后浏览器打开 http://localhost:8080
  ※ 注意：请在解压出来的文件夹里面运行，而不是它的上一级目录。

【在线托管】
  将整个解压目录拖到 Netlify / Cloudflare Pages / Vercel /
  GitHub Pages 即可在线游玩（纯静态，无任何服务端依赖）。

【操作】
  方向键 / WASD 移动 · Z / Enter 确认 · X 取消/冲刺 · C 菜单 · Esc 暂停
  详细操作见游戏内「操作指南」（支持鼠标滚轮滚动浏览）。

【存档】
  进度自动保存在浏览器 localStorage 中，请勿使用无痕/隐私模式游玩。
TXT

printf '@echo off\r\nstart "" "index.html"\r\n' > out/启动游戏.bat

cat > out/启动游戏.command << 'SH'
#!/bin/bash
cd "$(dirname "$0")"
open "index.html" 2>/dev/null || { echo "请在浏览器中打开 index.html"; read -n 1; }
SH
chmod +x out/启动游戏.command

cat > out/启动游戏.sh << 'SH'
#!/bin/bash
cd "$(dirname "$0")"
if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "index.html"
else
  echo "浏览器打开失败时，可手动执行:  python3 -m http.server 8080"
  python3 -m http.server 8080
fi
SH
chmod +x out/启动游戏.sh

echo "[5/5] 打包 ${ZIP}..."
mkdir -p download
rm -f "${ZIP}"
cd out
zip -r -q "../${ZIP}" . -x "*.DS_Store"
cd ..

echo "--- 产物 ---"
ls -lh "${ZIP}"
unzip -l "${ZIP}" | tail -3
echo "--- 相对路径校验（应无 /_next 绝对引用）---"
grep -c 'src="/_next\|href="/_next' out/index.html || echo "0 (全部相对路径 ✓)"
ls out/index.html
