#!/bin/sh
# Ejecutar en maze-runner. Antes, generar fauna2.py y retratos originales en models/.
set -eu
dest=$(mktemp -d)
blender -b -t 2 --python-exit-code 1 -P tools/art05/lod053.py -- "$dest"
for spec in mara brann silas teo lobo jabali caiman oso zorro lince; do
 name=${spec}05.glb
 source=models/$name
 if [ -f "$dest/$name" ]; then source=$dest/$name; fi
 "${GLTFPACK:-gltfpack}" -i "$source" -o "$dest/pack.glb" -cc -kn -noq
 cp "$dest/pack.glb" "models/$name"
done
