#!/usr/bin/env bash
# 学習に必要な環境がそろっているかを確かめる。使い方: npm run doctor
# 足りないものがあれば、Claude に「環境をセットアップして」と頼む（Claude は確認を取ってからインストールする）。
ok() { printf '\033[32m  ✔ %s\033[0m\n' "$1"; }
ng() { printf '\033[31m  ✘ %s\033[0m\n      %s\n' "$1" "$2"; MISSING=1; }
MISSING=0
echo "学習環境の確認"
command -v node >/dev/null && ok "Node.js $(node -v)" || ng "Node.js がない" "サイトの表示に必要です（20 以上）"
command -v git >/dev/null && ok "git $(git --version | awk '{print $3}')" || ng "git がない" "サイトの管理に使います"
case "$(uname -s)" in Linux|Darwin) ok "OS: $(uname -s)";; *) ng "OS: $(uname -s)" "Linux・macOS・WSL に対応しています";; esac
if command -v docker >/dev/null; then
  if docker info >/dev/null 2>&1; then ok "Docker $(docker version --format '{{.Server.Version}}')（実環境の端末とラボで使用）"
  else ng "Docker はあるが使えない" "Docker（Docker Desktop など）を起動するか、Linux ではユーザーを docker グループに入れてログインし直します"; fi
else ng "Docker がない" "パネルの実環境の端末とラボで使います"; fi
# サイトごとに、手元で使う道具をここに足す（例: terraform）
for t in ${DD_TOOLS:-}; do command -v "$t" >/dev/null && ok "$t" || ng "$t がない" "手元で直接操作する場合に使います（パネルの端末だけを使うなら不要）"; done
echo
[ "$MISSING" = 0 ] && echo "必要な環境はそろっています。" || echo "足りないものがあります。Claude に「環境をセットアップして」と頼んでください。"
exit $MISSING
