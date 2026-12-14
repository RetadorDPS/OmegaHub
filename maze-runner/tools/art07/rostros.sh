set -eu
mkdir -p "${A07:=/tmp/a07}"
node tools/art07/telar.mjs
node tools/art07/fuentes.mjs "$A07"
blender -t 3 -b --factory-startup --python-exit-code 1 -P tools/art07/viajero.py
for i in viajero brann silas; do
  file=${i}05
  if test "$i" = viajero; then file=viajero07; fi
  gltfpack -i "$A07/${i}07.glb" -o "models/$file.glb" -cc -kn -noq -kv
done
