#!/bin/sh
set -eu
dest=$(mktemp -d)
blender -b -t 2 --python-exit-code 1 -P tools/art06/torno.py -- "$dest"
"${GLTFPACK:-gltfpack}" -i "$dest/torno.glb" -o models/oficios/torno.glb -cc -vp 14 -kn -kv -vtf -vt 9
"${GLTFPACK:-gltfpack}" -i "$dest/fardo.glb" -o models/oficios/fardo.glb -cc -vp 14
