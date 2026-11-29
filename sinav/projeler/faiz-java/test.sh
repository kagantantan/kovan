#!/bin/sh
# Bağımlılıksız test koşucusu: derler ve faiz.Testler'i çalıştırır. Çıkış kodu 0 değilse testler kırmızıdır.
set -e
rm -rf out
mkdir -p out
find src -name '*.java' > out/kaynaklar.txt
javac -encoding UTF-8 -d out @out/kaynaklar.txt
java -cp out faiz.Testler
