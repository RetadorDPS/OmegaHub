"""Descarga la base y el objetivo CC0 de MakeHuman desde una revisión fija."""

from pathlib import Path
from urllib.request import urlretrieve
import sys

base = "https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/"
out = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/m3")
out.mkdir(parents=True, exist_ok=True)
for path in [
    "3dobjs/base.obj",
    "targets/macrodetails/caucasian-male-young.target",
    "targets/macrodetails/caucasian-female-young.target",
    "targets/macrodetails/caucasian-male-old.target",
    "targets/macrodetails/african-male-young.target",
    "targets/macrodetails/asian-male-young.target",
]:
    urlretrieve(base + path, out / Path(path).name)
