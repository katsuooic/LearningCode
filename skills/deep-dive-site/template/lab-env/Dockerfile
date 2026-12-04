# 実環境の端末と実環境ラボで使う練習用の環境。サイトで学ぶ道具をここに入れ、版を固定する。
# このフォルダの中身を変えると、次の npm start でイメージとコンテナを作り直す。
FROM alpine:3.22
RUN apk add --no-cache bash bash-completion git curl unzip jq less ncurses ca-certificates tzdata
# ここに学ぶ道具を入れる。版を固定し、公式の配布元から入れる。例（Terraform）:
#   ARG TERRAFORM_VERSION=1.17.2
#   RUN arch="$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/')" \
#    && curl -fsSLo /tmp/tf.zip "https://releases.hashicorp.com/terraform/${TERRAFORM_VERSION}/terraform_${TERRAFORM_VERSION}_linux_${arch}.zip" \
#    && unzip -q /tmp/tf.zip terraform -d /usr/local/bin && rm /tmp/tf.zip
# 時刻のタイムゾーンは、起動のときに手元と同じものを渡す（scripts/term-server.mjs）
ENV HOME=/home/learner
RUN mkdir -p /home/learner && chmod 777 /home/learner
COPY bashrc /etc/dd-bashrc
