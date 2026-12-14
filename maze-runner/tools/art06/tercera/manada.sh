#!/usr/bin/env bash
set -eu
dest=$(mktemp -d)
node tools/art06/tercera/fuentes.mjs "$dest"
blender -b -t 2 --python-exit-code 1 -P tools/art06/tercera/fauna.py -- "$dest"
for spec in lobo jabali caiman oso zorro lince; do
 gltfpack -i "$dest/${spec}05.glb" -o "models/${spec}05.glb" -cc -kn -noq
done
