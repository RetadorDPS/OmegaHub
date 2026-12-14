#!/usr/bin/env bash
set -eu
out=$(mktemp -d)
node tools/art06/tercera/atlas.mjs
node tools/art06/tercera/fuentes.mjs "$out"
blender -b -t 2 --python-exit-code 1 -P tools/art06/tercera/oficios.py -- "$out"
for key in brann mara teo teo-ew silas silas-ew lonja lonja-ew; do
 gltfpack -i "$out/$key.glb" -o "models/oficios/$key.glb" -cc -vp 14 -kv -vtf -vt 9 -vc 7
done
