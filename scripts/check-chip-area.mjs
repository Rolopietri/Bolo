// El chip del Header (subtitle + subtitleHref) de cada pantalla de Cocina
// debe ser el área a la que pertenece, tomada de src/app/cocina/_areas.ts.
// Se corre solo con `node scripts/check-chip-area.mjs` y también desde
// scripts/check-modulos.mjs.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

const COCINA = new URL("../src/app/cocina/", import.meta.url);

/** Páginas de categoría e internas: el chip es el área, no el nombre de la pantalla. */
const PAGINA_AREA = {
  "insumos/page.tsx": "inventario",
  "proveedores/page.tsx": "inventario",
  "menaje/page.tsx": "inventario",
  "recetas/page.tsx": "recetas",
  "recetas/nuevo/page.tsx": "recetas",
  "recetas/[id]/page.tsx": "recetas",
  "costeo/page.tsx": "recetas",
  "plato/page.tsx": "recetas",
  "produccion/page.tsx": "recetas",
  "produccion/telegram/page.tsx": "recetas",
  "rentabilidad/page.tsx": "recetas",
  "compras/page.tsx": "operacion",
  "ventas/page.tsx": "operacion",
  "ventas/cierre/page.tsx": "operacion",
  "pedido/page.tsx": "operacion",
  "inventario/planes/page.tsx": "operacion",
};

/** Hubs: el chip puede quedarse con el nombre del área y el enlace a sí mismos. */
const HUBS = {
  "catalogo/page.tsx": "inventario",
  "inventario/page.tsx": "operacion",
  "recetario/page.tsx": "recetas",
};

/** Hoja de impresión, a propósito sin el Header de la app. */
const SIN_CHIP = new Set(["produccion/plantilla/page.tsx"]);

function esc(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function paginas(dir, acc = []) {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) paginas(ruta, acc);
    else if (nombre === "page.tsx") acc.push(ruta);
  }
  return acc;
}

function leerAreas(src) {
  const areas = {};
  const re = /(\w+):\s*\{\s*id:\s*"(\w+)",\s*titulo:\s*"([^"]+)",\s*href:\s*"([^"]+)"\s*\}/g;
  for (const m of src.matchAll(re)) {
    areas[m[1]] = { id: m[2], titulo: m[3], href: m[4] };
  }
  return areas;
}

/**
 * Revisa el chip de cada page.tsx de Cocina. Devuelve cuántos casos fallaron.
 * @param {(nombre: string, real: unknown, esperado: unknown) => void} [anotar]
 */
export function revisarChipsArea(anotar) {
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
    if (anotar) anotar(nombre, real, esperado);
  }

  console.log("Chip de área del Header");

  const areasSrc = readFileSync(new URL("./_areas.ts", COCINA), "utf8");
  const areas = leerAreas(areasSrc);
  ok(
    "el mapa tiene Inventario, Recetas y Operación",
    Object.keys(areas).sort(),
    ["inventario", "operacion", "recetas"],
  );
  ok("Inventario enlaza a su hub", areas.inventario, {
    id: "inventario",
    titulo: "Inventario",
    href: "/cocina/catalogo",
  });
  ok("Recetas enlaza a su hub", areas.recetas, {
    id: "recetas",
    titulo: "Recetas",
    href: "/cocina/recetario",
  });
  ok("Operación enlaza a su hub", areas.operacion, {
    id: "operacion",
    titulo: "Operación",
    href: "/cocina/inventario",
  });
  ok(
    "chipArea sale del mismo mapa que la miga",
    /export function chipArea[\s\S]*AREAS_COCINA\[id\][\s\S]*subtitle:\s*area\.titulo[\s\S]*subtitleHref:\s*area\.href/.test(
      areasSrc,
    ),
    true,
  );

  const cocinaDir = new URL(COCINA).pathname;
  const vistas = new Set();
  for (const archivo of paginas(cocinaDir)) {
    const rel = relative(cocinaDir, archivo).split(sep).join("/");
    vistas.add(rel);
    const src = readFileSync(archivo, "utf8");

    if (rel === "page.tsx") {
      ok(
        "Home: el chip sigue siendo Hoy",
        /<Header\s+subtitle="Hoy"\s+subtitleHref="\/cocina"\s*\/>/.test(src),
        true,
      );
      continue;
    }

    if (HUBS[rel]) {
      const area = areas[HUBS[rel]];
      ok(
        `hub ${rel} dice ${area?.titulo ?? HUBS[rel]} y enlaza a su hub`,
        area
          ? new RegExp(
              `<Header\\s+subtitle="${esc(area.titulo)}"\\s+subtitleHref="${esc(area.href)}"\\s*/>`,
            ).test(src)
          : false,
        true,
      );
      continue;
    }

    if (PAGINA_AREA[rel]) {
      const id = PAGINA_AREA[rel];
      const area = areas[id];
      ok(
        `${rel} importa chipArea desde _areas`,
        /import\s*\{[^}]*\bchipArea\b[^}]*\}\s*from\s*"(\.\.\/)+_areas"/.test(src),
        true,
      );
      ok(
        `${rel} el chip es ${area?.titulo ?? id}`,
        new RegExp(`<Header\\s+\\{\\.\\.\\.chipArea\\("${id}"\\)\\}\\s*/>`).test(src),
        true,
      );
      if (src.includes("<CabeceraPagina")) {
        ok(`${rel} la miga es la misma área`, src.includes(`area="${id}"`), true);
        const otras = [...src.matchAll(/\barea="(\w+)"/g)].map((m) => m[1]).filter((x) => x !== id);
        ok(`${rel} no mezcla otra área en la miga`, otras, []);
      }
      continue;
    }

    if (!src.includes("<Header")) {
      ok(
        `${rel} no pinta chip porque redirige o es la plantilla`,
        /\bredirect\(/.test(src) || SIN_CHIP.has(rel),
        true,
      );
      continue;
    }

    ok(`${rel} está clasificada (área, hub o Home)`, false, true);
  }

  for (const rel of Object.keys(PAGINA_AREA)) {
    ok(`existe la página ${rel}`, vistas.has(rel), true);
  }

  return fallos;
}

const esPrincipal =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (esPrincipal) {
  const fallos = revisarChipsArea();
  if (fallos) {
    console.error(`\n${fallos} caso(s) fallaron.`);
    process.exit(1);
  }
  console.log("\nTodo bien.");
}
