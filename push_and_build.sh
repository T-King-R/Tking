#!/bin/bash
# 一键推送 & 触发云端构建 APK
# 用法：先在本文件顶部填 REPO，再运行：bash push_and_build.sh
#
# REPO 格式：https://github.com/<你的用户名>/<仓库名>.git
# （仓库需在 GitHub 网页上先创建为 Public 公开仓库，Actions 免费额度内构建，不花钱）

REPO="https://github.com/T-King-R/Tking.git"

set -e
cd "$(dirname "$0")"

if [ -z "$REPO" ]; then
  echo "❌ 请先编辑本文件，把 REPO 填成你的 GitHub 仓库地址"
  exit 1
fi

git add -A
git commit -m "feat: CET词侠 v1 - 四六级记单词刷题 APP" || true
git branch -M main
git remote remove origin 2>/dev/null || true
git remote add origin "$REPO"
git push -u origin main

echo ""
echo "✅ 已推送。接下来："
echo "   1. 打开 https://github.com/$(basename $(dirname $REPO))/$(basename $REPO .git)/actions"
echo "   2. 等 Build Android APK 跑完（首次 5-8 分钟）"
echo "   3. 在该次运行页面底部 Artifacts 下载 cet-vocab-apk（解压得到 APK）"
echo "   4. 传到手机安装（需允许「安装未知应用」）"
