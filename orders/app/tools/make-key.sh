#!/usr/bin/env bash
# Creates the company's signing key for the Android app. Run it once, on a computer you trust:
#   bash orders/app/tools/make-key.sh ~/立圣签名密钥
# Every later version must carry the same signature. If the key or its password is lost, staff have to
# uninstall the app, and the filing and all store listings have to be changed. Keep two copies offline.
set -euo pipefail
folder="${1:?请写上保存密钥的文件夹，例如 ~/立圣签名密钥}"
if git -C "$(dirname "$folder")" rev-parse --is-inside-work-tree >/dev/null 2>&1; then echo '请换一个不在代码仓库里的文件夹。' >&2; exit 1; fi
if [ -e "$folder/lisheng.p12" ]; then echo '这个文件夹里已经有密钥，没有改动。' >&2; exit 1; fi
umask 077; mkdir -p "$folder"
read -r -s -p '设置密钥密码（至少 12 位）：' password; echo
read -r -s -p '再输入一次：' again; echo
if [ "$password" != "$again" ] || [ "${#password}" -lt 12 ]; then echo '两次不一致，或不足 12 位。' >&2; exit 1; fi

export password
openssl req -x509 -newkey rsa:4096 -sha256 -days 18250 -subj '/C=CN/ST=Sichuan/L=Chengdu/O=Chengdu Lisheng Metal Structure Co., Ltd./CN=Lisheng Business' \
  -passout env:password -keyout "$folder/lisheng.key" -out "$folder/lisheng.crt" 2>/dev/null
openssl pkcs12 -export -name lisheng -inkey "$folder/lisheng.key" -in "$folder/lisheng.crt" -passin env:password -passout env:password -out "$folder/lisheng.p12"

print() { openssl x509 -in "$folder/lisheng.crt" -noout -fingerprint "-$1" | cut -d= -f2; }
{
  echo '备案和各应用商店会用到下面的信息，可以公开。'
  echo "应用名称  立圣业务"
  echo "安卓包名  com.cdlishengmetal.app"
  echo "证书 MD5     $(print md5)"
  echo "证书 SHA-1   $(print sha1)"
  echo "证书 SHA-256 $(print sha256)"
  echo "公钥（十六进制模数） $(openssl x509 -in "$folder/lisheng.crt" -noout -modulus | cut -d= -f2)"
} | tee "$folder/备案信息.txt"
echo
echo "密钥已保存到 $folder/lisheng.p12，别名 lisheng。请立刻复制两份，分开离线保存，密码另外记。"
