#!/bin/sh
set -eu
for animal in "${@:-lobo}"; do
 blender -b -t 3 --python-exit-code 1 -P tools/art05/fauna2.py -- "$animal"
done
