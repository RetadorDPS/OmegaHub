/* M6B-2 §21 — Catálogo de diagnóstico del contenido real (sólo lee tablas).
   Uso: node tools/catalog.mjs [--json] */
import { contentCatalog, catalogText } from '../src/catalog.js';
const C = contentCatalog();
console.log(process.argv.includes('--json') ? JSON.stringify(C, null, 2) : catalogText(C));
