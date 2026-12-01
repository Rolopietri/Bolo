// Navegación de toda la plataforma: cada pantalla de cada módulo debe tener
// en el Header el chip del módulo (o del área) que le toca, tomado de
// src/lib/navegacion.mjs, y un único enlace de retorno arriba del título.
// Se corre solo con `node scripts/check-navegacion.mjs` y también desde
// scripts/check-modulos.mjs.
//
// Falla si:
//   • una pantalla con Header no está registrada en el mapa de navegación,
//   • el Header de una pantalla no es el de su módulo/área,
//   • una CabeceraPagina declara otro módulo o vuelve a traer el botón de
//     retorno de la derecha,
//   • el mapa se contradice (rutas repetidas, módulos que no están en el menú…).

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import {
  NAVEGACION,
  PANTALLAS_SUELTAS,
  SIN_HEADER,
  rutasRegistradas,
} from "../src/lib/navegacion.mjs";
import { MODULOS } from "../src/lib/modulos.mjs";

const RAIZ = new URL("../", import.meta.url).pathname;
const APP = join(RAIZ, "src/app");

function paginas(dir, acc = []) {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) paginas(ruta, acc);
    else if (nombre === "page.tsx") acc.push(ruta);
  }
  return acc;
}

/** src/app/cocina/recetas/[id]/page.tsx → /cocina/recetas/[id] */
function rutaDe(archivo) {
  const rel = relative(APP, archivo).split(sep).slice(0, -1);
  return "/" + rel.filter((s) => !/^\(.*\)$/.test(s)).join("/");
}

/**
 * Revisa todas las pantallas. Devuelve cuántos casos fallaron.
 * @param {{ app?: string }} [opciones]  solo para pruebas
 */
export function revisarNavegacion(opciones = {}) {
  let fallos = 0;
  function ok(nombre, real, esperado) {
    const a = JSON.stringify(real);
    const b = JSON.stringify(esperado);
    if (a === b) {
      console.log(`  ✓ ${nombre}`);
    } else {
      fallos++;
      console.error(`  ✗ ${nombre}\n      esperado: ${b}\n      obtenido: ${a}`);
    }
  }

  console.log("Navegación: mapa");

  const registradas = rutasRegistradas();
  const conteo = new Map();
  for (const r of registradas) conteo.set(r.ruta, (conteo.get(r.ruta) ?? 0) + 1);
  ok("ninguna ruta está registrada dos veces", [...conteo].filter(([, n]) => n > 1).map(([r]) => r), []);

  for (const m of NAVEGACION) {
    ok(`${m.id}: su Home está entre sus rutas`, m.rutas.includes(m.href), true);
    for (const a of m.areas) {
      ok(`${m.id}/${a.id}: su hub está entre sus rutas`, a.rutas.includes(a.href), true);
    }
  }
  for (const m of MODULOS) {
    const n = NAVEGACION.find((x) => x.id === m.id);
    ok(`${m.id}: está en el mapa con el mismo nombre y Home que el menú`, n ? [n.titulo, n.href] : null, [
      m.title,
      m.href,
    ]);
  }

  console.log("Navegación: pantallas");

  const dirApp = opciones.app ?? APP;
  const porRuta = new Map(registradas.map((r) => [r.ruta, r]));
  const sueltas = new Set(PANTALLAS_SUELTAS.map((s) => s.ruta));
  const vistas = new Set();

  for (const archivo of paginas(dirApp)) {
    const ruta = rutaDe(archivo);
    vistas.add(ruta);
    const src = readFileSync(archivo, "utf8");
    const tieneHeader = src.includes("<Header");
    const reg = porRuta.get(ruta);

    if (ruta === "/") {
      ok("/ : Header de la portada, sin chip", /<Header\s*\/>/.test(src), true);
      continue;
    }

    if (reg) {
      const args = reg.area ? `"${reg.modulo}",\\s*"${reg.area}"` : `"${reg.modulo}"`;
      ok(
        `${ruta} : Header de ${reg.modulo}${reg.area ? "/" + reg.area : ""}`,
        new RegExp(`<Header\\s+\\{\\.\\.\\.chipNav\\(${args}\\)\\}\\s*/>`).test(src),
        true,
      );
      for (const bloque of src.matchAll(/<CabeceraPagina\b[\s\S]*?\/>/g)) {
        const propios = [...bloque[0].matchAll(/\bmodulo="(\w+)"/g)].map((x) => x[1]);
        ok(`${ruta} : su CabeceraPagina es del módulo ${reg.modulo}`, propios, [reg.modulo]);
        ok(`${ruta} : su CabeceraPagina no trae botón de retorno aparte`, /\batras\w*=/.test(bloque[0]), false);
      }
      continue;
    }

    if (sueltas.has(ruta)) {
      ok(
        `${ruta} : pantalla suelta con su propio chip`,
        new RegExp(`<Header\\s+\\{\\.\\.\\.chipSuelta\\("${ruta}"\\)\\}\\s*/>`).test(src),
        true,
      );
      continue;
    }

    if (!tieneHeader) {
      ok(
        `${ruta} : sin Header porque redirige o está en SIN_HEADER`,
        /\bredirect\(|\bpermanentRedirect\(/.test(src) || SIN_HEADER.includes(ruta),
        true,
      );
      continue;
    }

    ok(`${ruta} : está registrada en src/lib/navegacion.mjs`, false, true);
  }

  for (const r of registradas) {
    ok(`existe la página ${r.ruta}`, vistas.has(r.ruta), true);
  }

  console.log("Navegación: componentes");
  const cabecera = readFileSync(join(RAIZ, "src/components/CabeceraPagina.tsx"), "utf8");
  ok("CabeceraPagina no tiene botón de retorno a la derecha", /atras(Href|Label)/.test(cabecera), false);
  ok("CabeceraPagina pone el retorno arriba del título", /<EnlaceVolver[\s\S]*<h1/.test(cabecera), true);
  for (const viejo of ["src/app/cocina/_areas.ts", "src/app/cocina/_CabeceraPagina.tsx"]) {
    ok(`${viejo} ya no existe (todo vive en navegacion.mjs)`, existsSync(join(RAIZ, viejo)), false);
  }

  return fallos;
}

const esPrincipal = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (esPrincipal) {
  const fallos = revisarNavegacion();
  if (fallos) {
    console.error(`\n${fallos} caso(s) fallaron.`);
    process.exit(1);
  }
  console.log("\nTodo bien.");
}
