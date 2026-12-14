#!/bin/sh
set -eu
dest=$(mktemp -d)
blender -b -t 2 --python-exit-code 1 -P tools/art06/torno.py -- "$dest"
"${GLTFPACK:-gltfpack}" -i "$dest/torno.glb" -o models/oficios/torno.glb -cc -vp 14 -kn -kv -vtf -vt 9
"${GLTFPACK:-gltfpack}" -i "$dest/fardo.glb" -o models/oficios/fardo.glb -cc -vp 14 -kn
blender -b -t 2 --python-exit-code 1 -P tools/art06/tercera/muestras.py -- "$dest"
node --input-type=module - "$dest" <<'JS'
import sharp from "sharp"
const parts=await Promise.all(['food','medkit','battery'].map(async(key,i)=>({
 input:await sharp(process.argv[2]+'/'+key+'.png').resize(256).png().toBuffer(),left:i*256,top:0
})))
await sharp({create:{width:768,height:256,channels:4,background:'#0000'}}).composite(parts).webp({quality:91}).toFile('textures/suministros06.webp')
JS
