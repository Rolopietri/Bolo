// Historial de Cocina: resumen por día y comparativa contra el promedio.
// `npm run test:historial`.
import {
  armarDias,
  compararDia,
  consolidarCompras,
  consolidarInsumos,
  consolidarMermas,
  consolidarPlatos,
  ejeY,
  usdCompacto,
  leerSecciones,
  mermaProduccion,
  queryHistorial,
  textoComparacion,
  textoRango,
  textoSecciones,
  textoGanancia,
  tonoComparacion,
  validarRango,
  gananciaBruta,
  verGanancia,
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
ok("costos/compras: cualquier desvío es atención", tonoComparacion(alto, "neutra") === "atencion" && tonoComparacion(bajo, "neutra") === "atencion" && tonoComparacion(normal, "neutra") === "normal");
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
ok("insumos ahora es costos (el enlace viejo sigue valiendo)", leerSecciones("insumos").join() === "costos" && leerSecciones("ventas,costos").join() === "costos,ventas");
ok("la parte se llama Costos", textoSecciones(["costos"]) === "Costos");
ok("lo desconocido se ignora", leerSecciones("x,ventas").join() === "ventas");
ok("texto de la combinación", textoSecciones(["compras", "mermas"]) === "Compras + Mermas");

console.log("Historial: ganancia bruta");
const g = gananciaBruta(408.25, [100.37]);
ok("ventas menos costos", Math.abs((g.ganancia ?? 0) - 307.88) < 1e-9 && Math.abs((g.margen ?? 0) - 307.88 / 408.25) < 1e-9);
ok("texto con margen", textoGanancia(g) === "ventas menos costos · 75 % de margen");
ok("sin ventas: sin %", textoGanancia(gananciaBruta(0, [10])) === "ventas menos costos" && gananciaBruta(0, [10]).ganancia === -10);
ok("sin ventas ni costos", textoGanancia(gananciaBruta(0, [])) === "sin ventas ni costos" && gananciaBruta(0, []).ganancia === 0);
ok("ventas sin insumos: 100 %", textoGanancia(gananciaBruta(50, [])) === "ventas menos costos · 100 % de margen");
const falta = gananciaBruta(100, [20, null, 10]);
ok("si falta un costo no se inventa", falta.ganancia === null && falta.costo === null && falta.sinCosto === 1);
ok("texto si falta 1", textoGanancia(falta) === "falta el costo de 1 insumo");
ok("texto si faltan varios", textoGanancia(gananciaBruta(100, [null, null])) === "falta el costo de 2 insumos");
ok("margen negativo se redondea", textoGanancia(gananciaBruta(80, [100])) === "ventas menos costos · −25 % de margen");
ok("se ve con todo, ventas o costos", verGanancia([]) && verGanancia(["ventas"]) && verGanancia(["costos"]) && verGanancia(["compras", "ventas"]));
ok("no se ve solo con compras, platos o mermas", !verGanancia(["compras"]) && !verGanancia(["platos", "mermas"]));

console.log("Historial: reporte consolidado del período");
const platosP = consolidarPlatos(dias);
ok("platos del período: total por receta, más vendido primero", platosP.length === 2 && platosP[0].nombre === "Sanduche" && platosP[0].unidades === 11 && Math.abs(platosP[0].usd - 93.5) < 1e-9);
ok("el total de platos coincide con los días", platosP.reduce((s, p) => s + p.unidades, 0) === dias.reduce((s, d) => s + d.platos, 0));
const comprasP = consolidarCompras([...dias, { ...dias[1], fecha: "2026-11-23" }]);
ok("compras del período: por insumo, con cuántas veces", comprasP.length === 1 && comprasP[0].usd === 20 && comprasP[0].cantidad === 40 && comprasP[0].veces === 2);
const mermasP = consolidarMermas(dias);
ok("merma de producción por insumo", mermasP.produccion.length === 1 && mermasP.produccion[0].merma === 450 && mermasP.produccion[0].crudo === 2000);
ok("merma de receta y pérdidas del período", mermasP.mermasReceta[0].unidades === 1 && mermasP.perdidas[0].cantidad === 200);
const insP = consolidarInsumos([
  [{ insumoId: "pollo", usado: 2000, usd: 8 }, { insumoId: "pan", usado: 10, usd: 2 }],
  [{ insumoId: "pollo", usado: 1000, usd: 4 }],
  [],
]);
ok("costos del período: suma y promedio diario por días con uso", insP[0].insumoId === "pollo" && insP[0].usado === 3000 && insP[0].usd === 12 && insP[0].dias === 2 && insP[0].promedioDiario === 1500);
ok("el de mayor costo va primero", insP.map((i) => i.insumoId).join() === "pollo,pan");
ok("sin precio en un día, el costo del período no se inventa", consolidarInsumos([[{ insumoId: "x", usado: 1, usd: 3 }], [{ insumoId: "x", usado: 1, usd: null }]])[0].usd === null);

console.log("Historial: ejes del gráfico");
ok("tope redondo y marcas 0, medio, tope", ejeY(114.5).tope === 200 && ejeY(114.5).marcas.join() === "0,100,200");
ok("tope 2,5", ejeY(230).tope === 250 && ejeY(1100).tope === 2000);
ok("sin datos no rompe", ejeY(0).tope === 1);
ok("montos compactos", usdCompacto(0) === "$0" && usdCompacto(850) === "$850" && usdCompacto(1200) === "$1.2k" && usdCompacto(12400) === "$12k");

if (fallas) {
  console.error(`\n${fallas} prueba(s) fallaron.`);
  process.exit(1);
}
console.log("\nTodo bien.");
