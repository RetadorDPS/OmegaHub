#!/bin/sh
# Desde maze-runner. Blender 4.3.2 y gltfpack 0.22.
set -eu
dest=$(mktemp -d)
blender -b -t 2 --python-exit-code 1 -P tools/art06/taller.py -- "$dest"
mkdir -p models/oficios
for name in lonja brann mara teo silas lateral; do
  "${GLTFPACK:-gltfpack}" -i "$dest/$name.glb" -o "models/oficios/$name.glb" -cc -vp 14
done
