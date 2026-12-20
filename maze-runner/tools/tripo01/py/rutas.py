"""Rutas del proceso Tripo 01 (relativas al repositorio). TRIPO01_TRABAJO cambia la carpeta de trabajo."""
import os
AQUI = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.normpath(os.path.join(AQUI, '..'))                       # tools/tripo01
MODELOS = os.environ.get('TRIPO01_MODELOS', os.path.normpath(os.path.join(BASE, '..', '..', 'models', 'tripo01'))).rstrip(os.sep) + os.sep
DATOS = os.path.join(BASE, 'datos') + os.sep
TRABAJO = os.environ.get('TRIPO01_TRABAJO', os.path.join(os.environ.get('TMPDIR', '/tmp'), 'tripo01')) + os.sep
os.makedirs(TRABAJO, exist_ok=True)
