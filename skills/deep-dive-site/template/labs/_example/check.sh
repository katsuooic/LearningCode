# ラボの採点の例（先頭が _ のフォルダは一覧に出ない）。$WORK が作業ディレクトリで、cd 済み。
# pass "満たした項目" / fail "満たしていない項目" "ヒント" で結果を出す。summary は呼ばなくてよい。
if [ -f main.tf ]; then pass "main.tf がある"; else fail "main.tf がない" "作業ディレクトリに main.tf を作成してください"; fi
