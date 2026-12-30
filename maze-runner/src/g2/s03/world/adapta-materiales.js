/* G2 · Sector 3 · adaptador de integración (Claude 1) sobre la vista de Claude 2 (CONTRATO: si hay que cambiar un archivo
   del otro, se adapta desde la carpeta propia y se anota en el registro).
   MazeRunner.html (archivo único) sólo lleva dentro las fotos PBR de 512 (tools/build-single.mjs). Materiales.pbr() de la
   vista pide las de 1K en Alto/Ultra, así que en el archivo único quedaban sin cargar (test-singlefile). Aquí, sólo en el
   archivo único, se piden las de 512, con su mapa de normales. En la web y el APK no cambia nada.
   Retirar cuando view/materiales.js mire window.__mrSingleFile por sí mismo. */
import { Materiales } from '../view/materiales.js';

const original = Materiales.prototype.pbr;
if (!original.__adaptado) {
  const pbr = function (n) {
    if (typeof window === 'undefined' || !window.__mrSingleFile || !this.alto) return original.call(this, n);
    return { map: this.t(`pbr/512/${n}_d`, true), normalMap: this.t(`pbr/512/${n}_n`, false) };
  };
  pbr.__adaptado = true;
  Materiales.prototype.pbr = pbr;
}
