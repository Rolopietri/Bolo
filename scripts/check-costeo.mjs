// Costeo de recetas: conversiones de unidades, merma de preparación, costo por
// porción, subrecetas y precio por food cost. Casos con las recetas reales de
// QA (precios de la base al 1/12/2026), calculados a mano.
// `npm run test:costeo`.
import {
  costearReceta,
  costoUnitarioInsumo,
  costoPorUnidadSubreceta,
  enlaceCambiarCosteo,
  foodCostDePrecio,
  leerFoodCostParam,
  mermaDeCosto,
  opcionesFoodCost,
  probarFoodCost,
} from "../src/lib/costeo-receta.ts";
import { convert, convertirParaCosto } from "../src/lib/units.ts";
import { calcRentabilidad } from "../src/lib/types.ts";
import {
  contarEstados,
  leerEstadoParam,
  ordenarCosteo,
  queryRedireccionCosteo,
} from "../src/lib/costeo-lista.ts";

let fallas = 0;
function ok(nombre, cond) {
  if (cond) console.log(`  ✓ ${nombre}`);
  else {
    fallas++;
    console.error(`  ✕ ${nombre}`);
  }
}
const cerca = (a, b, tol = 1e-6) => a != null && Math.abs(a - b) <= tol;

console.log("Unidades: conversiones");
ok("1 kg = 1000 g", convert(1, "kg", "g") === 1000);
ok("250 g = 0,25 kg", convert(250, "g", "kg") === 0.25);
ok("1,5 L = 1500 ml", convert(1.5, "L", "ml") === 1500);
ok("500 cc = 0,5 litros", convert(500, "cc", "litros") === 0.5);
ok("1000 mg = 1 g", convert(1000, "mg", "g") === 1);
ok("mayúsculas y acentos: «Kilos» → g", convert(2, "Kilos", "gramos") === 2000);
ok("peso y volumen no se mezclan", convert(1, "kg", "L") === null);
ok("g y unidad no se convierten", convert(1, "g", "unidad") === null);
ok("unidad desconocida («taza») no se convierte", convert(1, "taza", "ml") === null);
ok("misma unidad escrita distinto: «Unidad» = «unidad»", convertirParaCosto(3, "Unidad", "unidad")?.resultado === 3);
const taza = convertirParaCosto(2, "taza", "g");
ok("«taza» contra «g»: cantidad tal cual y marcado sin conversión", taza?.resultado === 2 && taza?.usoFallback === true);

// Insumos y recetas reales (QA) — precio_base_usd de la base.
const LOMITO = { id: "lom", nombre: "QA LOMITO", unidadBase: "g", precioBaseUsd: 0.012065, seProcesa: true, mermaCoccionPorc: 24 };
const CEBOLLA = { id: "ceb", nombre: "QA CEBOLLA", unidadBase: "g", precioBaseUsd: 0.001434, seProcesa: true, mermaCoccionPorc: 12 };
const QUESO = { id: "que", nombre: "QA QUESO BLANCO", unidadBase: "g", precioBaseUsd: 0.008862, seProcesa: false, mermaCoccionPorc: null };
const PAN = { id: "pan", nombre: "QA PAN DE SANDUCHE", unidadBase: "unidad", precioBaseUsd: 0.364167, seProcesa: false, seUsaPorLotes: true, mermaCoccionPorc: null };
const INSUMOS = [LOMITO, CEBOLLA, QUESO, PAN];
const linea = (insumoId, cantidad, unidad, extra = {}) => ({ id: insumoId + cantidad + unidad, insumoId, nombre: insumoId, cantidad, unidad, orden: 0, ...extra });
const receta = (id, ingredientes, extra = {}) => ({ id, nombre: id, porciones: 1, activo: true, createdAt: "", ingredientes, ...extra });
const PLANCHA = receta("plancha", [linea("lom", 215, "g"), linea("ceb", 45, "g")], { precioSugeridoUsd: 13.75 });
const SANDUCHE = receta("sanduche", [linea("lom", 145, "g"), linea("que", 32, "g"), linea("ceb", 28, "g"), linea("pan", 1, "unidad")], { precioSugeridoUsd: 8.5 });

console.log("Costo por unidad del insumo");
ok("lomito listo: 0,012065 ÷ 0,76 = 0,015875 $/g", cerca(costoUnitarioInsumo(LOMITO), 0.012065 / 0.76));
ok("sin la merma (Administración): 0,012065 $/g", costoUnitarioInsumo(LOMITO, { mermaPreparacion: false }) === 0.012065);
ok("queso no se prepara: precio tal cual", costoUnitarioInsumo(QUESO) === 0.008862);
ok("pan por lotes sin preparar: sin merma", mermaDeCosto(PAN) === null);
ok("merma 0 o ≥100 no se aplica", mermaDeCosto({ ...LOMITO, mermaCoccionPorc: 0 }) === null && mermaDeCosto({ ...LOMITO, mermaCoccionPorc: 100 }) === null);
ok("se prepara pero sin merma anotada: precio tal cual", costoUnitarioInsumo({ ...LOMITO, mermaCoccionPorc: null }) === 0.012065);
ok("sin precio: null", costoUnitarioInsumo({ ...LOMITO, precioBaseUsd: null }) === null);

console.log("Recetas reales");
const p = costearReceta(PLANCHA, INSUMOS, [PLANCHA, SANDUCHE]);
// 215/0,76×0,012065 + 45/0,88×0,001434 = 3,413125 + 0,073330 = 3,486455
ok("Lomito a la plancha: $3,4865 por porción (antes $2,6585)", cerca(p.porPorcion, 215 / 0.76 * 0.012065 + 45 / 0.88 * 0.001434));
ok("… sin merma daría $2,6585", cerca(costearReceta(PLANCHA, INSUMOS, [], { mermaPreparacion: false }).porPorcion, 215 * 0.012065 + 45 * 0.001434));
ok("… la línea del lomito dice su merma (24 %)", p.lineas[0].mermaPorc === 24 && p.lineas[0].sinConversion === undefined);
ok("… food cost con su precio $13,75: 25,36 %", cerca(foodCostDePrecio(p.porPorcion, 13.75), 25.3560, 1e-3));
const s = costearReceta(SANDUCHE, INSUMOS, []);
// 145/0,76×0,012065 + 32×0,008862 + 28/0,88×0,001434 + 0,364167 = 2,995256
ok("Sanduche de lomito: $2,9953 por porción (antes $2,4373)", cerca(s.porPorcion, 2.995256, 1e-5));
const rs = calcRentabilidad(s.porPorcion, 8.5, { foodCostObjetivoPorc: 30, gastosOperativosPorc: 0, margenVerdeMin: 70, margenAmarilloMin: 60, ivaPorc: 16, recuperaIvaCompras: true });
ok("… margen 64,76 % → amarillo (sin merma salía 71,33 % verde)", cerca(rs.margenBrutoPorc, 64.762, 1e-2) && rs.semaforo === "amarillo");

console.log("Conversiones dentro de la receta");
const enKg = costearReceta(receta("kg", [linea("que", 0.25, "kg")]), INSUMOS);
ok("0,25 kg de queso (insumo en g) = 250 g × 0,008862 = $2,2155", cerca(enKg.total, 2.2155));
const tazas = costearReceta(receta("tz", [linea("que", 2, "taza")]), INSUMOS);
ok("2 «taza» de queso (insumo en g): se marca sin conversión", tazas.lineas[0].sinConversion === true);
const porciones = costearReceta(receta("p4", [linea("que", 1000, "g")], { porciones: 4 }), INSUMOS);
ok("receta de 4 porciones: total $8,862 y $2,2155 por porción", cerca(porciones.total, 8.862) && cerca(porciones.porPorcion, 2.2155));
const manual = costearReceta(receta("m", [{ id: "x", nombre: "Hielo", cantidad: 3, unidad: "unidad", costoManualUsd: 0.1, orden: 0 }]), INSUMOS);
ok("ingrediente sin catálogo con precio a mano: 3 × $0,10", cerca(manual.total, 0.3));

console.log("Subrecetas (igual que flatten_receta_insumos)");
const SALSA = receta("salsa", [linea("ceb", 500, "g")], { esSubreceta: true, rendimiento: 1, rendimientoUnidad: "kg" });
const CON_SALSA = receta("con-salsa", [{ id: "s", subrecetaId: "salsa", nombre: "Salsa", cantidad: 60, unidad: "g", orden: 0 }]);
const unitSalsa = costoPorUnidadSubreceta("salsa", [SALSA, CON_SALSA], INSUMOS);
ok("salsa: 500 g de cebolla lista ($0,8148) rinde 1 kg → $0,8148/kg", cerca(unitSalsa, 500 / 0.88 * 0.001434));
ok("60 g de salsa (rinde en kg) = 0,06 kg → $0,0489", cerca(costearReceta(CON_SALSA, INSUMOS, [SALSA, CON_SALSA]).total, 0.06 * 500 / 0.88 * 0.001434));
ok("subreceta sin rendimiento: no se costea (como el motor SQL)", costoPorUnidadSubreceta("salsa", [{ ...SALSA, rendimiento: undefined }], INSUMOS) === 0);
const CICLO = receta("ciclo", [{ id: "c", subrecetaId: "ciclo", nombre: "yo", cantidad: 1, unidad: "g", orden: 0 }], { esSubreceta: true, rendimiento: 1, rendimientoUnidad: "g" });
ok("una subreceta que se usa a sí misma no se cuelga", costearReceta(CICLO, INSUMOS, [CICLO]).total === 0);

console.log("Calculadora de food cost");
const cfg = { ivaPorc: 16, gastosOperativosPorc: 0 };
const a35 = probarFoodCost(p.porPorcion, 35, cfg);
// 3,486455 ÷ 0,35 = 9,9613 → $9,96; con IVA 11,5536; gana 6,4735
ok("Lomito a 35 %: $9,96, con IVA $11,55, ganas $6,47, margen 65 %", a35.precio === 9.96 && cerca(a35.precioConIva, 11.5536, 1e-4) && cerca(a35.ganancia, 9.96 - p.porPorcion) && a35.margenBrutoPorc === 65);
ok("a 30 % (objetivo): $11,62", probarFoodCost(p.porPorcion, 30, cfg).precio === 11.62);
ok("margen neto resta los gastos operativos", probarFoodCost(3, 30, { ivaPorc: 16, gastosOperativosPorc: 15 }).margenNetoPorc === 55);
ok("sin costo o food cost fuera de rango: null", probarFoodCost(0, 30, cfg) === null && probarFoodCost(3, 0, cfg) === null && probarFoodCost(3, 100, cfg) === null);
ok("opciones: 25/30/35/40", JSON.stringify(opcionesFoodCost(30)) === "[25,30,35,40]");
ok("objetivo fuera de la lista también se puede tocar (28 %)", JSON.stringify(opcionesFoodCost(28)) === "[25,28,30,35,40]");
ok("food cost de un precio: 3 / 10 = 30 %", foodCostDePrecio(3, 10) === 30 && foodCostDePrecio(3, null) === null);
ok("?fc=35 vale; ?fc=0, ?fc=150 y ?fc=abc no", leerFoodCostParam("35") === 35 && leerFoodCostParam("32,5") === 32.5 && leerFoodCostParam("0") === null && leerFoodCostParam("150") === null && leerFoodCostParam("abc") === null);
ok("enlace a Costeo con la receta y el %", enlaceCambiarCosteo("abc-1", 35) === "/cocina/costeo?receta=abc-1&fc=35");

console.log("Costeo unificado: lista, colores y redirección de Rentabilidad");
const CFG = { foodCostObjetivoPorc: 30, gastosOperativosPorc: 0, margenVerdeMin: 70, margenAmarilloMin: 60, ivaPorc: 16, recuperaIvaCompras: true };
const filas = [
  { receta: { nombre: "Sanduche" }, rent: calcRentabilidad(s.porPorcion, 8.5, CFG) },
  { receta: { nombre: "Plancha" }, rent: calcRentabilidad(p.porPorcion, 13.75, CFG) },
  { receta: { nombre: "Arepa" }, rent: calcRentabilidad(1, null, CFG) },
  { receta: { nombre: "Caro" }, rent: calcRentabilidad(5, 10, CFG) },
];
const c = contarEstados(filas.map((f) => f.rent));
ok("conteos: 1 verde, 1 amarillo, 1 rojo, 1 sin precio", c.verde === 1 && c.amarillo === 1 && c.rojo === 1 && c.sin_precio === 1);
const nombres = (o) => ordenarCosteo(filas, o).map((f) => f.receta.nombre).join(",");
ok("por defecto, menor margen primero y sin precio al final", nombres("margen_asc") === "Caro,Sanduche,Plancha,Arepa");
ok("mayor margen primero", nombres("margen_desc") === "Plancha,Sanduche,Caro,Arepa");
ok("mayor costo primero", nombres("costo_desc") === "Caro,Plancha,Sanduche,Arepa");
ok("mayor precio primero, sin precio al final", nombres("precio_desc") === "Plancha,Caro,Sanduche,Arepa");
ok("A → Z", nombres("nombre") === "Arepa,Caro,Plancha,Sanduche");
ok("ordenar no cambia la lista original", filas[0].receta.nombre === "Sanduche");
ok("?estado=rojo y ?estado=sin-precio valen; ?estado=azul no", leerEstadoParam("rojo") === "rojo" && leerEstadoParam("sin-precio") === "sin_precio" && leerEstadoParam("azul") === null && leerEstadoParam(undefined) === null);
ok("/cocina/rentabilidad conserva receta, fc y estado", queryRedireccionCosteo({ receta: "abc", fc: "35", estado: "rojo", otro: "x" }) === "?receta=abc&fc=35&estado=rojo");
ok("/cocina/rentabilidad sin parámetros → /cocina/costeo", queryRedireccionCosteo({}) === "");

if (fallas) {
  console.error(`\n${fallas} prueba(s) fallaron.`);
  process.exit(1);
}
console.log("\nCosteo: todo bien.");
