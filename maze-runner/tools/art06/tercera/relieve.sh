#!/usr/bin/env bash
set -eu
dest=$(mktemp -d)
for id in nhal ossia urd veyra; do
 git show "9b60b5b:maze-runner/art05/$id-h.glb" > "$dest/$id.glb"
done
blender -b -t 2 --python-exit-code 1 -P tools/art06/tercera/relieve.py -- "$dest"
for id in nhal ossia urd veyra; do
 for v in m h; do
  gltfpack -i "$dest/$id-$v.glb" -o "art05/$id-$v.glb" -kn -noq -cc
 done
done
