// Historial de Cocina: resumen por día y comparativa contra el promedio.
// `npm run test:historial`.
import {
  armarDias,
  armarSubrecetas,
  compararDia,
  consumoSubrecetas,
  leerSecciones,
  mermaProduccion,
  queryHistorial,
  textoComparacion,
  textoRango,
  textoSecciones,
  tonoComparacion,
  validarRango,
} from "../src/lib/historial.ts";

let fallas = 0;
function ok(nombre, cond) {
  if (cond) console.log(`  ✓ ${nombre}`);
  else {
    fallas++;
    console.error(`  ✕ ${nombre}`);
  }
}

console.log("Historial: días");
const fechas = ["2026-11-20", "2026-11-21", "2026-11-22"];
const dias = armarDias({
  fechas,
  ventas: [
    { fecha: "2026-11-20", producto: "Sanduche", cantidad: 6, usd: 51, esMerma: false },
    { fecha: "2026-11-20", producto: "Lomito", cantidad: 3, usd: 41.25, esMerma: false },
    { fecha: "2026-11-20", producto: "Sanduche", cantidad: 1, usd: 0, esMerma: true },
    { fecha: "2026-11-22", producto: "Sanduche", cantidad: 5, usd: 42.5, esMerma: false },
    { fecha: "2026-11-30", producto: "Fuera", cantidad: 5, usd: 99, esMerma: false },
  ],
  compras: [{ fecha: "2026-11-21", insumoId: "pan", cantidadBase: 20, usd: 10 }],
  procesamientos: [
    { fecha: "2026-11-20", insumoId: "lomito", crudo: 1000, procesado: 750 },
    { fecha: "2026-11-20", insumoId: "lomito", crudo: 1000, procesado: 800 },
  ],
  perdidas: [{ fecha: "2026-11-22", insumoId: "queso", cantidad: -200 }],
});
ok("del más nuevo al más viejo", dias.map((d) => d.fecha).join() === "2026-11-22,2026-11-21,2026-11-20");
const d20 = dias[2];
ok("ventas del día en USD, sin la merma", d20.ventasUsd === 92.25 && d20.platos === 9);
ok("platos ordenados por USD", d20.porPlato[0].nombre === "Sanduche");
ok("merma de receta aparte", d20.mermasReceta.length === 1 && d20.mermasReceta[0].unidades === 1);
ok("producción suma lotes del mismo insumo", d20.produccion[0].crudo === 2000 && d20.produccion[0].lotes === 2);
ok("compras del día", dias[1].comprasUsd === 10 && dias[1].compras[0].cantidad === 20);
ok("pérdida en positivo", dias[0].perdidas[0].cantidad === 200);
ok("fuera del período no entra", dias.every((d) => d.ventasUsd !== 99));
ok("hay movimiento", dias.every((d) => d.hayMovimiento));

console.log("Historial: merma de producción");
const m = mermaProduccion(d20.produccion);
ok("crudo − útil", m.merma === 450 && m.crudo === 2000);
ok("% de lo procesado", Math.abs((m.porc ?? 0) - 22.5) < 1e-9);
ok("sin procesar: sin %", mermaProduccion([]).porc === null);

console.log("Historial: comparativa");
// Los datos reales de QA: 4 días parecidos. Antes la etiqueta solo salía con ±50 % y nunca se veía.
const reales = [92.25, 104, 97.5, 114.5];
const c = compararDia(114.5, reales);
ok("promedio de los días con dato", Math.abs(c.promedio - 102.0625) < 1e-9 && c.dias === 4);
ok("diferencia chica también se informa", c.estado === "normal" && textoComparacion(c) === "+12 % vs promedio");
ok("días sin ventas no bajan el promedio", compararDia(10, [10, 0, 0, 30]).promedio === 20);
ok("+25 % o más: alto", compararDia(13, [10, 10]).estado === "alto");
ok("−25 % o menos: bajo", compararDia(7, [10, 10]).estado === "bajo");
ok("con un solo día no hay promedio", compararDia(10, [10, 0]).estado === "sin_promedio");
ok("día sin dato frente a un promedio", compararDia(0, [10, 12]).estado === "sin_dato");
ok("igual al promedio", textoComparacion(compararDia(10, [10, 10])) === "igual al promedio");
ok("menos lleva signo menos", textoComparacion(compararDia(5, [10, 10])) === "−50 % vs promedio");

console.log("Historial: colores (umbral ±25 %)");
const alto = compararDia(13, [10, 10]);
const bajo = compararDia(7, [10, 10]);
const normal = compararDia(11, [10, 10]);
ok("justo ±25 % ya se marca", compararDia(12.5, [10, 10]).estado === "alto" && compararDia(7.5, [10, 10]).estado === "bajo");
ok("24 % sigue normal", compararDia(12.4, [10, 10]).estado === "normal" && compararDia(7.6, [10, 10]).estado === "normal");
ok("ventas/platos: normal azul, alto verde, flojo rojo", tonoComparacion(normal, "mas_mejor") === "normal" && tonoComparacion(alto, "mas_mejor") === "bueno" && tonoComparacion(bajo, "mas_mejor") === "malo");
ok("mermas: más es malo", tonoComparacion(alto, "mas_peor") === "malo" && tonoComparacion(bajo, "mas_peor") === "bueno");
ok("insumos/compras: cualquier desvío es atención", tonoComparacion(alto, "neutra") === "atencion" && tonoComparacion(bajo, "neutra") === "atencion" && tonoComparacion(normal, "neutra") === "normal");
ok("sin promedio no tiene color de comparación", tonoComparacion(compararDia(10, [10, 0]), "mas_mejor") === "ninguno");

console.log("Historial: rango libre");
const hoy = "2026-11-27";
ok("rango válido", validarRango("2026-11-01", "2026-11-27", hoy) === null);
ok("un solo día es válido", validarRango("2026-11-20", "2026-11-20", hoy) === null);
ok("desde después de hasta", validarRango("2026-11-21", "2026-11-20", hoy) !== null);
ok("hasta en el futuro", validarRango("2026-11-01", "2026-11-28", hoy) !== null);
ok("fecha vacía o mala", validarRango("", "2026-11-20", hoy) !== null && validarRango("2026-13-45", "2026-11-20", hoy) !== null);
ok("rango largo (1 año) válido", validarRango("2025-11-27", "2026-11-27", hoy) === null);
ok("más de 3 años no", validarRango("2020-01-01", "2026-11-27", hoy) !== null);
ok("texto de período", textoRango({ desde: "2026-11-14", hasta: hoy }, 14) === "los últimos 14 días");
ok("texto de rango libre", /^del 3 .* al 10 /.test(textoRango({ desde: "2026-11-03", hasta: "2026-11-10" }, null)));
ok("texto de un día", textoRango({ desde: "2026-11-03", hasta: "2026-11-03" }, null).startsWith("el 3"));
ok("query: 14 días no se escribe", queryHistorial({ periodo: 14, rango: { desde: "a", hasta: "b" }, filtro: [] }) === "");
ok("query: 7 días", queryHistorial({ periodo: 7, rango: { desde: "a", hasta: "b" }, filtro: [] }) === "?dias=7");
ok("query: rango libre y secciones", queryHistorial({ periodo: null, rango: { desde: "2026-11-01", hasta: "2026-11-10" }, filtro: ["compras", "mermas"] }) === "?desde=2026-11-01&hasta=2026-11-10&seccion=compras%2Cmermas");
ok("query: día con su período", queryHistorial({ periodo: 14, rango: { desde: "a", hasta: "b" }, filtro: [], fecha: "2026-11-20" }) === "?fecha=2026-11-20&dias=14");

console.log("Historial: filtro múltiple");
ok("vacío = todo", leerSecciones(null).length === 0 && leerSecciones("").length === 0 && textoSecciones([]) === "Todo");
ok("combinación en orden de flujo", leerSecciones("mermas,compras").join() === "compras,mermas");
ok("recetas era platos", leerSecciones("recetas").join() === "platos");
ok("lo desconocido se ignora", leerSecciones("x,ventas").join() === "ventas");
ok("texto de la combinación", textoSecciones(["compras", "mermas"]) === "Compras + Mermas");

console.log("Historial: subrecetas");
const recetas = [
  { id: "plato", nombre: "Sanduche", porciones: 1, esSubreceta: false, ingredientes: [{ insumoId: "pan", cantidad: 1, unidad: "unidad" }, { subrecetaId: "salsa", cantidad: 50, unidad: "g" }] },
  { id: "salsa", nombre: "Salsa de la casa", porciones: 1, esSubreceta: true, rendimiento: 1000, rendimientoUnidad: "g", ingredientes: [{ insumoId: "cebolla", cantidad: 400, unidad: "g" }, { subrecetaId: "base", cantidad: 100, unidad: "g" }] },
  { id: "base", nombre: "Base", porciones: 1, esSubreceta: true, rendimiento: 500, rendimientoUnidad: "g", ingredientes: [{ insumoId: "tomate", cantidad: 500, unidad: "g" }] },
  { id: "sinrend", nombre: "Sin rendimiento", porciones: 1, esSubreceta: true, ingredientes: [] },
];
const igual = (c, d, h) => (d === h ? c : null);
const cs = consumoSubrecetas("plato", 20, recetas, igual);
ok("20 sanduches piden 1.000 g de salsa", cs.get("salsa") === 1000);
ok("y la salsa pide a su vez 100 g de base por tanda", cs.get("base") === 100);
const subs = armarSubrecetas({
  fechas: ["2026-11-20", "2026-11-21"],
  ventas: [
    { fecha: "2026-11-20", producto: "Sanduche", recetaId: "plato", cantidad: 20, usd: 170, esMerma: false },
    { fecha: "2026-11-20", producto: "Sanduche", recetaId: "plato", cantidad: 5, usd: 0, esMerma: true },
    { fecha: "2026-11-21", producto: "Otro", recetaId: "otra", cantidad: 3, usd: 9, esMerma: false },
  ],
  recetas,
  procesamientos: [{ fecha: "2026-11-20", insumoId: "cebolla", crudo: 1000, procesado: 800 }],
  convertir: igual,
});
const salsa = subs.find((x) => x.recetaId === "salsa");
ok("la merma de receta no pide subrecetas", salsa.cantidad === 1000);
ok("tandas = pedido ÷ rendimiento", salsa.tandas === 1);
ok("merma de preparación de sus insumos", salsa.mermaPorc === 20);
ok("sin procesamientos, sin merma", subs.find((x) => x.recetaId === "base").mermaPorc === null);
ok("receta que no existe no rompe", subs.every((x) => x.fecha === "2026-11-20"));
const d2 = armarDias({ fechas: ["2026-11-20"], ventas: [], compras: [], procesamientos: [], perdidas: [], subrecetas: subs });
ok("las subrecetas cuentan como movimiento del día", d2[0].subrecetas.length === 2 && d2[0].hayMovimiento);

if (fallas) {
  console.error(`\n${fallas} prueba(s) fallaron.`);
  process.exit(1);
}
console.log("\nTodo bien.");
