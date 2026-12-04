# 試験用のラボ: answer.txt があり、権限が 644 であること
if [ -f answer.txt ]; then pass "answer.txt がある"; else fail "answer.txt がない" "作ってください"; fi
if [ "$(perm answer.txt)" = "644" ]; then pass "権限が 644"; else fail "権限が 644 ではない" "chmod 644"; fi
