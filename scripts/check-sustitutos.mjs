// Sustitutos sugeridos. `npm run test:sustitutos`.
import {
  antesDe, conMarcaTemporal, faltaParaUnaPorcion, planCambio, planVolver, platosQueUsan,
  puedeReemplazar, quitarMarcaTemporal, recetasConLinea, revisarFaltantes, sinStock,
  sugerirSustitutos, temporalesVigentes,
} from "../src/lib/sustitutos.ts";
import { costearReceta } from "../src/lib/costeo-receta.ts";

let fallas = 0;
function ok(nombre, cond) {
  if (cond) console.log(`  ✓ ${nombre}`);
  else { fallas++; console.error(`  ✕ ${nombre}`); }
}
const ins = (id, nombre, stock, extra = {}) => ({
  id, nombre, activo: true, unidadBase: "g", stockTotal: stock, stockComprometido: 0,
  stockProcesado: 0, seProcesa: false, precioBaseUsd: 0.01, cantidadPorCompra: 1000, unidadCompra: "Kg", ...extra,
});
const lin = (id, insumoId, cantidad = 18, unidad = "g", extra = {}) => ({ id, insumoId, nombre: "x", cantidad, unidad, ...extra });
const rec = (id, nombre, ingredientes, extra = {}) => ({ id, nombre, activo: true, esSubreceta: false, porciones: 1, ingredientes, ...extra });

const cafeA = ins("a", "CAFE PL", 0, { precioBaseUsd: 0.005 });
const cafeB = ins("b", "Café B", 2000, { precioBaseUsd: 0.008 });
const cafeVacio = ins("c", "Café C", 0);
const tostado = ins("t", "Café tostado molido", 900);
const leche = ins("leche", "Leche", 0, { unidadBase: "ml" });
const lecheB = ins("lb", "Leche B", 500, { unidadBase: "ml" });
const azucar = ins("azucar", "Azúcar", 500);
const todos = [cafeA, cafeB, cafeVacio, tostado, leche, lecheB, azucar];
const sirope = rec("sirope", "Sirope", [lin("s1", "a")], { esSubreceta: true });
const recetas = [
  rec("capu", "Capuchino", [lin("l1", "a", 18), lin("l2", "leche", 200, "ml")]),
  rec("frappe", "Frappé", [{ id: "l3", subrecetaId: "sirope", nombre: "Sirope", cantidad: 1, unidad: "porcion" }]),
  rec("jugo", "Jugo", [lin("l4", "azucar", 10)]),
  rec("viejo", "Viejo", [lin("l5", "a")], { activo: false }),
  sirope,
];

console.log("Básico");
ok("sin stock en 0", sinStock(cafeA) && !sinStock(cafeB));
ok("misma unidad", puedeReemplazar(cafeA, cafeB) && !puedeReemplazar(cafeA, leche));
ok("platos directos y por subreceta, sin inactivos ni subrecetas", platosQueUsan("a", recetas).map((r) => r.id).join() === "capu,frappe");
ok("recetas con línea directa (incluye subreceta e inactiva)", recetasConLinea("a", recetas).map((r) => r.id).join() === "capu,sirope,viejo".split(",").sort((x, y) => x.localeCompare(y)).join() || recetasConLinea("a", recetas).length === 3);

console.log("Sugeridos por nombre");
ok("Café B y Café tostado, no Café C (sin stock) ni Azúcar", sugerirSustitutos(cafeA, todos).map((y) => y.id).sort().join() === "b,t");
ok("la leche pide la misma unidad", sugerirSustitutos(leche, todos).map((y) => y.id).join() === "lb");
ok("sin parecidos no sugiere nada", sugerirSustitutos(azucar, todos).length === 0);
ok("inactivo no se sugiere", sugerirSustitutos(cafeA, [cafeA, { ...cafeB, activo: false }]).length === 0);

console.log("Qué mostrar");
const f = revisarFaltantes(todos, recetas);
const fa = f.find((x) => x.insumo.id === "a");
ok("CAFE PL: agotado, con sus platos y recetas", fa && fa.estado === "agotado" && fa.platos.length === 2 && fa.recetas.length === 3);
ok("sugeridos y el resto en el selector", fa.sugeridos.map((y) => y.id).sort().join() === "b,t" && fa.otros.map((y) => y.id).join() === "azucar");
ok("Leche agotada con Leche B", f.find((x) => x.insumo.id === "leche")?.sugeridos[0].id === "lb");
ok("no muestra a los que tienen stock ni sin platos", !f.some((x) => x.insumo.id === "azucar" || x.insumo.id === "c"));
ok("ignorado hoy no se muestra", !revisarFaltantes(todos, recetas, new Set(["a"])).some((x) => x.insumo.id === "a"));
ok("sin equivalentes igual se muestra (selector vacío)", revisarFaltantes([cafeA], recetas)[0].sugeridos.length === 0);

console.log("No alcanza para una porción");
const pocoCafe = ins("a", "CAFE PL", 10);
ok("10 g de 18 g: no alcanza", faltaParaUnaPorcion(pocoCafe, recetas) === 18);
ok("30 g: alcanza", faltaParaUnaPorcion(ins("a", "CAFE PL", 30), recetas) === null);
ok("sale como no_alcanza", revisarFaltantes([pocoCafe, cafeB], recetas)[0].estado === "no_alcanza");
const porciones = [rec("grande", "Jarra", [lin("g1", "a", 100)], { porciones: 4 })];
ok("divide entre las porciones (100 g / 4 = 25)", faltaParaUnaPorcion(ins("a", "CAFE PL", 20), porciones) === 25);
ok("convierte unidades (0,1 kg = 100 g)", faltaParaUnaPorcion(ins("a", "CAFE PL", 50), [rec("k", "K", [lin("k1", "a", 0.1, "kg")])]) === 100);

console.log("Marca «Temporal: antes X»");
ok("agrega a una observación vacía", conMarcaTemporal(undefined, "CAFE PL") === "Temporal: antes CAFE PL");
ok("agrega a una observación existente", conMarcaTemporal("molido fino", "CAFE PL") === "molido fino · Temporal: antes CAFE PL");
ok("no se duplica", conMarcaTemporal("Temporal: antes CAFE PL", "CAFE PL") === "Temporal: antes CAFE PL");
ok("se lee", antesDe("molido fino · Temporal: antes CAFE PL") === "CAFE PL" && antesDe("molido fino") === null && antesDe(undefined) === null);
ok("se quita", quitarMarcaTemporal("molido fino · Temporal: antes CAFE PL") === "molido fino" && quitarMarcaTemporal("Temporal: antes CAFE PL") === "");

console.log("Cambiar y volver");
const plan = planCambio(cafeA, cafeB, recetas);
ok("una línea por cada línea con CAFE PL (3)", plan.length === 3 && plan.every((c) => c.insumoId === "b" && c.nombre === "Café B"));
ok("deja la marca", plan.every((c) => antesDe(c.observaciones) === "CAFE PL"));
const cambiadas = recetas.map((r) => ({ ...r, ingredientes: r.ingredientes.map((l) => { const c = plan.find((p) => p.lineaId === l.id); return c ? { ...l, insumoId: c.insumoId, nombre: c.nombre, observaciones: c.observaciones } : l; }) }));
ok("el original queda sin líneas y ya no se sugiere", revisarFaltantes(todos, cambiadas).every((x) => x.insumo.id !== "a"));
const tv = temporalesVigentes(todos, cambiadas);
ok("un grupo vigente: CAFE PL → Café B en 3 recetas", tv.length === 1 && tv[0].antes === "CAFE PL" && tv[0].actual.id === "b" && tv[0].recetas.length === 3);
ok("el original sigue sin stock: no se empuja a volver", tv[0].originalConStock === false);
ok("con stock del original lo avisa", temporalesVigentes([ins("a", "CAFE PL", 500), cafeB], cambiadas)[0].originalConStock === true);
const vuelta = planVolver(tv[0], cambiadas);
ok("volver cambia las 3 líneas al original y quita la marca", vuelta.length === 3 && vuelta.every((c) => c.insumoId === "a" && c.nombre === "CAFE PL" && c.observaciones === null));
ok("dos insumos con el mismo nombre: no adivina", planVolver({ ...tv[0], original: null }, cambiadas).length === 0 && temporalesVigentes([cafeA, ins("a2", "CAFE PL", 5), cafeB], cambiadas)[0].original === null);
const dos = planCambio(cafeB, tostado, cambiadas);
ok("cambiar un temporal conserva el original en la marca", dos.length === 3 && dos.every((c) => antesDe(c.observaciones) === "CAFE PL"));

console.log("Costeo y ventas siguen la receta");
const capuYa = { ...cambiadas[0], porciones: 1, ingredientes: cambiadas[0].ingredientes.filter((l) => l.id === "l1").map((l) => ({ ...l, cantidad: 18, unidad: "g" })) };
const antes = costearReceta({ ...recetas[0], ingredientes: [lin("l1", "a", 18)] }, todos, []);
const ahora = costearReceta(capuYa, todos, []);
ok("antes 18 g × 0,005 = 0,09", Math.abs(antes.porPorcion - 0.09) < 1e-9);
ok("después 18 g × 0,008 = 0,144 (precio del sustituto)", Math.abs(ahora.porPorcion - 0.144) < 1e-9);

if (fallas) { console.error(`\n${fallas} fallas`); process.exit(1); }
console.log("\nTodo bien");
