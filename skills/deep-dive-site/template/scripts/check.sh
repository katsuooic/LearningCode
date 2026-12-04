#!/usr/bin/env bash
# 実環境ラボの採点。使い方: npm run check -- <ラボの ID>（例: npm run check -- ch01-lab1）
# labs/<ID>/check.sh を、作業ディレクトリ workspace/<ID> で実行する。
# check.sh の中では pass "説明" / fail "説明" で結果を出し、最後に summary を呼ぶ。
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ID="${1:-}"
if [ -z "$ID" ]; then
  echo "使い方: npm run check -- <ラボの ID>"
  echo "ラボの一覧:"; ls "$ROOT/labs" | grep -v '^_' | sed 's/^/  /'
  exit 1
fi
LAB="$ROOT/labs/$ID"
[ -f "$LAB/check.sh" ] || { echo "ラボ $ID が見つかりません（labs/$ID/check.sh）"; exit 1; }
export WORK="$ROOT/workspace/$ID"
if [ ! -d "$WORK" ]; then
  echo "作業ディレクトリ $WORK がありません。ページの手順に従って作成してください。"; exit 1
fi
PASS=0; FAIL=0
pass() { printf '\033[32m  ✔ %s\033[0m\n' "$1"; PASS=$((PASS+1)); }
fail() { printf '\033[31m  ✘ %s\033[0m\n' "$1"; [ -n "${2:-}" ] && printf '      ヒント: %s\n' "$2"; FAIL=$((FAIL+1)); }
summary() {
  echo
  if [ "$FAIL" -eq 0 ]; then printf '\033[32m合格: %d 項目全てを満たしました\033[0m\n' "$PASS"; exit 0
  else printf '\033[31m%d 項目中 %d 項目が未達です\033[0m\n' "$((PASS+FAIL))" "$FAIL"; exit 1; fi
}
# ファイルの権限（例: 644）を返す。GNU（Linux）と BSD（macOS）の stat の違いを吸収する
perm() { stat -c %a "$1" 2>/dev/null || stat -f %Lp "$1" 2>/dev/null; }
export -f pass fail summary perm 2>/dev/null
echo "ラボ $ID を採点します（作業ディレクトリ: $WORK）"
cd "$WORK"
# shellcheck source=/dev/null
source "$LAB/check.sh"
summary
