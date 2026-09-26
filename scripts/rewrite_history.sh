#!/bin/bash
# Rewrite UUID commit messages into meaningful ones (message-only, preserves trees/authors/dates)
set -e
cd /home/z/my-project

export FILTER_BRANCH_SQUELCH_WARNING=1

git filter-branch -f --msg-filter '
case "$GIT_COMMIT" in
  7574d4c*) echo "chore: 初始化 Next.js 项目脚手架";;
  1b010bd*) echo "feat: SCP-5000《绝对排斥》叙事生存 RPG 初版（设计方案落地）";;
  4b7c193*) echo "feat: 按 Undertale 形式完全重构：上帝视角像素风、键盘操作、弹幕式回合战斗";;
  5a92733*) echo "feat: 第三轮大修：WASD/XZ 失效修复、全屏支持、像素美术重制、序章无护具逃离、三段可玩插叙";;
  8c66510*) echo "feat: 第四轮优化：音量调节修复、配乐引擎 v2 重制、界面特效精致化、机制合理化";;
  1b08a5a*) echo "fix: 第四轮收尾：全链路 bug 排查与批量修复";;
  9b747d1*) echo "docs: 交付《SCP-5000 完全通关攻略》";;
  8fb75f9*) echo "chore: 归档临时工具日志";;
  7c72956*) echo "feat: 七大新需求：彩色 SOUL 系统、流程加长、收容物战斗、出招优化、命名彩蛋、难度选择、剧情模式";;
  e862ed4*) echo "fix: 第六轮体验打磨：行走抽动与自动躲避修复、全屏说明文字修复、贴图优化、动画补强、地图元素丰富化";;
  7e7d21b*) echo "feat: 天气系统框架落地（weather.ts）与第六轮补修";;
  6742132*) echo "chore: v7 效果截图存档与场景迭代";;
  a860917*) echo "feat: 天气系统全量实现 + 动画大规模扩充 + 战斗美术大升级（682/096/MTF 模型重绘、华丽招式、对战框互动）";;
  f0c2c84*) echo "feat: 室内装饰丰富化、按钮/存档点与全 NPC 贴图升级、开发者模式（作弊码/GUI/章节跳转/BOSS 直选/倍速）、纯挑战模式选 BOSS 界面";;
  *) cat;;
esac
' -- --all

# remove filter-branch backup refs
git for-each-ref --format="%(refname)" refs/original/ | while read -r ref; do
  git update-ref -d "$ref"
done

echo "=== new history ==="
git log --format='%h %ad %s' --date=format:'%m-%d %H:%M' | head -20
