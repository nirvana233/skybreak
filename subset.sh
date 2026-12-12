#!/bin/sh
set -e
cat index.html src/*js > /tmp/sky-type.txt
pyftsubset node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-900-normal.woff --text-file=/tmp/sky-type.txt --flavor=woff --output-file=public/type.woff
