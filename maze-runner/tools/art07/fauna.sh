set -eu
mkdir -p "${A07:=/tmp/a07}"
node tools/art07/fuentes.mjs "$A07"
blender -t 3 -b --factory-startup --python-exit-code 1 -P tools/art07/tegumento.py
for i in lobo jabali oso lince zorro caiman; do
 gltfpack -i "$A07/$i-b.glb" -o "models/${i}05.glb" -cc -kn -noq -kv
done
for i in nhal ossia urd veyra; do
 for q in h m; do
 gltfpack -i "$A07/$i-$q-b.glb" -o "art05/$i-$q.glb" -cc -kn -noq -kv
 done
done
