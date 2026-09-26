#!/bin/bash
# 构建静态网页版（Release 资产）：SCP-5000 网页离线版 zip
set -e
cd /home/z/my-project

echo "[1/4] 暂时移开 API 路由（与静态导出不兼容）..."
if [ -d src/app/api ]; then
  mv src/app/api /tmp/api_backup_dir
  trap 'mv /tmp/api_backup_dir src/app/api 2>/dev/null || true' EXIT
fi

echo "[2/4] 静态导出构建..."
rm -rf out
STATIC_EXPORT=1 bun run build 2>&1 | tail -8

echo "[3/4] 恢复 API 路由..."
[ -d /tmp/api_backup_dir ] && mv /tmp/api_backup_dir src/app/api && trap - EXIT

echo "[4/4] 打包..."
mkdir -p download
rm -f download/scp5000-web-v1.0.0.zip
cd out
zip -r -q ../download/scp5000-web-v1.0.0.zip . -x "*.DS_Store"
cd ..

echo "--- 产物 ---"
ls -lh download/scp5000-web-v1.0.0.zip
unzip -l download/scp5000-web-v1.0.0.zip | tail -3
echo "--- out/index.html 存在性 ---"
ls out/index.html
