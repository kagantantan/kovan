#!/bin/sh
# Hakemin koşucusu: uygulama kodunu ve gizli testleri derler, faiz.GizliTestler çalışır.
set -e
rm -rf out-gizli
mkdir -p out-gizli
find src/main gizli -name "*.java" > out-gizli/kaynaklar.txt
javac -encoding UTF-8 -d out-gizli @out-gizli/kaynaklar.txt
java -cp out-gizli faiz.GizliTestler
