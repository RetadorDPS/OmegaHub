#!/bin/sh
set -eu
export LOTE=2
node tools/art05/capturas.mjs 'guardian.01/nhal/{"q":2,"yaw":0.4,"zoom":1.2,"pitch":0.13}' 'guardian.02/ossia/{"q":2,"yaw":1.08,"zoom":1.31,"pitch":0.14}' 'guardian.03/urd/{"q":2,"yaw":0.38,"zoom":1.27,"pitch":0.16}' 'guardian.04/veyra/{"q":2,"yaw":0.55,"zoom":1.18,"pitch":0.55}'
node tools/art05/capturas.mjs 'camara.01/sala1/{"q":1,"yaw":0.14,"pitch":0.096,"zoom":0.94}' 'camara.02/sala2/{"q":1,"yaw":-0.16,"pitch":0.096,"zoom":0.94}' 'camara.03/sala3/{"q":1,"yaw":0.17,"pitch":0.096,"zoom":0.94}' 'camara.04/sala4/{"q":1,"yaw":0.1,"pitch":0.096,"zoom":0.94}'
