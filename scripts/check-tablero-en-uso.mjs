// Tablero «En uso»: comprueba el módulo puro. `npm run test:tablero`.
import {
  itemDeFila,
  armarItemsEnUso,
  filaDeSubreceta,
  categoriasEnUso,
  partirPorOrigen,
  tamanioAro,
  armarAlmacen,
  armarMesa,
  resumenMerma,
  resumenVentas,
  ajustarTextoAro,
  anchoTexto,
  R_TEXTO,
} from "../src/lib/tablero-en-uso.ts";

let fallas = 0;
function ok(nombre, cond) {
  if (cond) console.log(`  ✓ ${nombre}`);
  else {
    fallas++;
    console.error(`  ✕ ${nombre}`);
  }
}
const cerca = (a, b) => Math.abs(a - b) < 1e-9;

const fila = (o) => ({
  insumoId: "i1",
  nombre: "Pollo",
  unidadBase: "g",
  stockProcesado: 0,
  vieneDeAnterior: 0,
  habilitadoEsta: 0,
  procesadoHabilitado: 0,
  ...o,
});

console.log("── Aro de una fila ──");
{
  const it = itemDeFila(fila({ stockProcesado: 1000, vieneDeAnterior: 400, habilitadoEsta: 600, procesadoHabilitado: 1000 }), undefined);
  ok("cantidad 1000", it?.cantidad === 1000);
  ok("anterior 400 / hoy 600", it?.anterior === 400 && it?.hoy === 600);
  ok("fracciones 0.2 + 0.3 sobre lo disponible (1400)", it && cerca(it.fillAnterior, 400 / 1400) && cerca(it.fillHoy, 600 / 1400));
}
{
  const it = itemDeFila(fila({ stockProcesado: 300, vieneDeAnterior: 300 }), undefined);
  ok("solo de la jornada anterior: aro verde oscuro", it && it.fillHoy === 0 && it.fillAnterior === 1);
}
{
  const it = itemDeFila(fila({ stockProcesado: 500 }), undefined);
  ok("stock sin saldo de apertura: todo cuenta como de hoy", it && it.anterior === 0 && it.hoy === 500 && cerca(it.fillHoy, 1));
}
{
  const it = itemDeFila(fila({ stockProcesado: 100, vieneDeAnterior: 100, habilitadoEsta: 0, procesadoHabilitado: 400 }), undefined);
  ok("lo consumido deja el aro parcial", it && cerca(it.fillAnterior + it.fillHoy, 100 / 500));
}
ok("sin nada → null", itemDeFila(fila({}), undefined) === null);
ok("lo de antes no supera lo que hay", itemDeFila(fila({ stockProcesado: 50, vieneDeAnterior: 80 }), undefined)?.anterior === 50);
ok("negativos y NaN se tratan como 0", itemDeFila(fila({ stockProcesado: -5, vieneDeAnterior: NaN }), undefined) === null);
ok("se_procesa no marca el aro como subreceta", itemDeFila(fila({ stockProcesado: 10 }), { id: "a", seProcesa: true })?.deProduccion === false);

console.log("── Clasificación (la de Inventario) ──");
const insumos = [
  { id: "a", categoriaCompra: "Carnes", seProcesa: true },
  { id: "b", categoriaCompra: "Lácteos", seProcesa: false },
  { id: "c", categoriaCompra: "Frutas y verduras", seProcesa: false },
  { id: "d", categoriaCompra: null, seProcesa: false },
];
const filas = [
  fila({ insumoId: "d", nombre: "Zeta", stockProcesado: 1, vieneDeAnterior: 1 }),
  fila({ insumoId: "a", nombre: "Pollo desmechado", stockProcesado: 2, habilitadoEsta: 2, procesadoHabilitado: 2 }),
  fila({ insumoId: "b", nombre: "Queso", stockProcesado: 3, vieneDeAnterior: 3 }),
  fila({ insumoId: "c", nombre: "Cebolla", stockProcesado: 4, habilitadoEsta: 4, procesadoHabilitado: 4 }),
  fila({ insumoId: "x", nombre: "Vacío" }),
];
const items = armarItemsEnUso(filas, insumos);
ok("descarta lo que no tiene nada en uso", items.length === 4);
ok("ordena por nombre", items.map((i) => i.nombre).join("|") === "Cebolla|Pollo desmechado|Queso|Zeta");
ok("Carnes → Proteínas", items.find((i) => i.insumoId === "a")?.categoria === "Proteínas");
ok("Frutas y verduras → Vegetales y frutas", items.find((i) => i.insumoId === "c")?.categoria === "Vegetales y frutas");
ok("sin categoría → Sin categoría", items.find((i) => i.insumoId === "d")?.categoria === "Sin categoría");
ok("categorías en el orden de Inventario", categoriasEnUso(items).join("|") === "Proteínas|Lácteos|Vegetales y frutas|Sin categoría");
const { subrecetas, directo } = partirPorOrigen(items);
ok("se_procesa no arma el grupo Subrecetas", subrecetas.length === 0);
ok("sin subrecetas reales, todo entra del Almacén", directo.length === 4 && directo.every((i) => !i.deProduccion));
ok("insumo desconocido no rompe", armarItemsEnUso([filas[0]], [])[0]?.categoria === "Sin categoría");

console.log("── Subrecetas reales (es_subreceta con saldo) ──");
ok("sin saldo no hay fila", filaDeSubreceta({ id: "s", nombre: "Salsa", esSubreceta: true }) === null);
ok("es_subreceta false no entra", filaDeSubreceta({ id: "s", nombre: "Salsa", esSubreceta: false, cantidadEnUso: 80 }) === null);
ok("inactiva no entra", filaDeSubreceta({ id: "s", nombre: "Salsa", esSubreceta: true, activo: false, cantidadEnUso: 80 }) === null);
const marcado = armarItemsEnUso(filas, insumos, [
  { id: "s1", nombre: "Salsa pesto", esSubreceta: true, rendimientoUnidad: "g", cantidadEnUso: 250, vieneDeAnterior: 100, habilitadoEsta: 150, procesadoHabilitado: 150 },
  { id: "s2", nombre: "Plato", esSubreceta: false, cantidadEnUso: 80 },
  { id: "s3", nombre: "Sin saldo", esSubreceta: true, cantidadEnUso: 0 },
  { id: "s4", nombre: "Sin dato", esSubreceta: true },
]);
const partes = partirPorOrigen(marcado);
ok("solo la subreceta con saldo", partes.subrecetas.length === 1 && partes.subrecetas[0].insumoId === "s1" && partes.subrecetas[0].deProduccion);
ok("el resto sigue del Almacén", partes.directo.length === 4);
ok("la subreceta conserva el saldo", partes.subrecetas[0].cantidad === 250 && partes.subrecetas[0].anterior === 100 && partes.subrecetas[0].hoy === 150);
ok("usa la unidad de rendimiento", partes.subrecetas[0].unidadBase === "g");
ok("recetas sin saldo no agregan aros", armarItemsEnUso(filas, insumos, [
  { id: "r1", nombre: "Pesto", esSubreceta: true, activo: true },
  { id: "r2", nombre: "Sandwich", esSubreceta: false },
]).length === 4);

console.log("── Tamaño del aro ──");
ok("uno solo: llega al máximo", tamanioAro(360, 1, 112, 44, 4) === 112);
ok("más aros → más chicos", tamanioAro(360, 5, 112, 44, 4) < tamanioAro(360, 2, 112, 44, 4));
ok("nunca baja del mínimo", tamanioAro(360, 40, 112, 44, 4) >= 44);
ok("cabe en el ancho en una fila", cerca(tamanioAro(300, 4, 148, 40, 4) * 4 + 12, 300));

console.log("── Almacén (todas las categorías de Inventario) ──");
{
  const ins = (o) => ({ id: "x", nombre: "X", unidadBase: "g", stockTotal: 0, stockComprometido: 0, stockMinimo: null, activo: true, categoriaCompra: "Proteínas", ...o });
  const alm = armarAlmacen([
    ins({ id: "a", nombre: "QA LOMITO", stockTotal: 288, stockMinimo: 1000 }),
    ins({ id: "b", nombre: "Pollo", stockTotal: 5000, stockMinimo: 1000 }),
    ins({ id: "c", nombre: "Atún", stockTotal: 0, stockMinimo: 500 }),
    ins({ id: "d", nombre: "QA QUESO BLANCO", stockTotal: 2358, categoriaCompra: "Lácteos" }),
    ins({ id: "e", nombre: "Cebolla", stockTotal: 10, categoriaCompra: "Vegetales" }),
    ins({ id: "f", nombre: "Sin grupo", stockTotal: 1, categoriaCompra: null }),
    ins({ id: "g", nombre: "Inactivo", stockTotal: 9, activo: false }),
  ]);
  ok("categorías en el orden de Inventario", alm.map((c) => c.nombre).join("|") === "Proteínas|Lácteos|Vegetales y frutas|Sin categoría");
  ok("no cuenta los insumos inactivos", alm[0].n === 3);
  ok("por pedir = agotados + bajo mínimo", alm[0].porPedir === 2 && alm[1].porPedir === 0);
  ok("lo más urgente primero", alm[0].items.map((i) => i.nombre).join("|") === "Atún|QA LOMITO|Pollo");
  ok("la cantidad es la del almacén", alm[0].items.find((i) => i.insumoId === "a")?.cantidad === 288);
  ok("sin insumos → sin categorías (estado vacío)", armarAlmacen([]).length === 0);
}

console.log("── Mesa de Producción ──");
{
  const insumos = [{ id: "l", nombre: "QA LOMITO", unidadBase: "g" }, { id: "c", nombre: "QA CEBOLLA", unidadBase: "g" }];
  const mesa = armarMesa([{ insumoId: "l", crudo: 1000 }, { insumoId: "l", crudo: 350 }, { insumoId: "c", crudo: 800 }, { insumoId: "z", crudo: 5 }, { insumoId: "c", crudo: 0 }], insumos);
  ok("suma los lotes abiertos de un insumo", mesa.find((m) => m.insumoId === "l")?.cantidad === 1350 && mesa.find((m) => m.insumoId === "l")?.lotes === 2);
  ok("ignora insumos desconocidos y lotes en cero", mesa.length === 2);
  ok("ordena por nombre", mesa.map((m) => m.nombre).join("|") === "QA CEBOLLA|QA LOMITO");
  ok("sin lotes → mesa vacía", armarMesa([], insumos).length === 0);
}

console.log("── Merma de la jornada ──");
{
  const insumos = [{ id: "l", unidadBase: "g" }, { id: "k", unidadBase: "kg" }, { id: "u", unidadBase: "unidad" }];
  const m = resumenMerma([
    { insumoId: "l", crudo: 1350, procesado: 970 },
    { insumoId: "l", crudo: 1500, procesado: 1200 },
    { insumoId: "k", crudo: 1, procesado: 0.75 },
    { insumoId: "u", crudo: 10, procesado: 8 },
  ], insumos);
  ok("cuenta solo insumos por peso (en gramos)", m.n === 3 && cerca(m.crudo, 3850) && cerca(m.procesado, 2920));
  ok("merma = crudo − procesado", cerca(m.merma, 930));
  ok("porcentaje de lo procesado", m.porc !== null && Math.abs(m.porc - (930 / 3850) * 100) < 1e-9);
  const v = resumenMerma([], insumos);
  ok("sin procesos: porcentaje nulo", v.porc === null && v.merma === 0 && v.n === 0);
  ok("el procesado nunca supera el crudo", resumenMerma([{ insumoId: "l", crudo: 100, procesado: 150 }], insumos).merma === 0);
}

console.log("── Ventas de la jornada ──");
{
  const v = resumenVentas([
    { recetaNombre: "Pepito", cantidad: 3 },
    { recetaNombre: "Pepito ", cantidad: 2 },
    { recetaNombre: "Arepa", cantidad: 9 },
    { recetaNombre: "Merma", cantidad: 4, esMerma: true },
    { recetaNombre: "Cero", cantidad: 0 },
  ]);
  ok("suma por plato y ordena de más a menos", v.map((x) => `${x.nombre}:${x.cantidad}`).join("|") === "Arepa:9|Pepito:5");
  ok("sin ventas → lista vacía (estado vacío)", resumenVentas([]).length === 0);
}

console.log("── Texto dentro del aro ──");
{
  const nombres = [
    "QA Pandasan", "QA PAN DE SANDUCHE", "QA LOMITO", "QA CEBOLLA", "QA QUESO BLANCO", "Pechuga de pollo deshuesada",
    "Jugo de naranja natural", "Aderezo de ajo", "A", "Pseudoanticonstitucionalmente", "Pan de hamburguesa con ajonjolí",
  ];
  const cantidades = ["25,00 unidad", "22,06 kg", "10.597,00 unidad", "0,50 g"];
  let casos = 0;
  let fuera = 0;
  let chico = 0;
  let sinTitulo = 0;
  for (const n of nombres) {
    for (const q of cantidades) {
      for (const size of [76, 84, 96, 112, 148]) {
        const t = ajustarTextoAro(n, q, size);
        casos += 1;
        const lineas = [...t.nombre.map((l, j) => [l, t.fsNombre, t.yNombre[j]]), [t.cantidad, t.fsCantidad, t.yCantidad]];
        for (const [txt, fs, y] of lineas) {
          const dy = Math.abs(y - 70) + fs * 0.5;
          if (anchoTexto(txt, fs) > 2 * Math.sqrt(Math.max(0, R_TEXTO * R_TEXTO - dy * dy)) + 1e-6) fuera += 1;
          if (fs < 5) chico += 1;
        }
        const completo = t.nombre.join(" ").replace(/…$/, "");
        if (!t.recortado && t.nombre.join("").replace(/\s/g, "") !== n.replace(/\s/g, "")) sinTitulo += 1;
        if (t.recortado && !t.nombre.some((l) => l.endsWith("…"))) sinTitulo += 1;
        void completo;
      }
    }
  }
  ok(`${casos} combinaciones: ninguna línea se sale del círculo`, fuera === 0);
  ok("ninguna letra por debajo de 5 unidades", chico === 0);
  ok("sin recorte, el nombre sale completo; con recorte, termina en «…»", sinTitulo === 0);
  const p = ajustarTextoAro("QA Pandasan", "700,00 unidad", 96);
  ok("«QA Pandasan» en dos líneas, sin recortar", p.nombre.join("|") === "QA|Pandasan" && !p.recortado);
  const largo = ajustarTextoAro("QA PAN DE SANDUCHE", "20,00 unidad", 84);
  ok("nombre largo: parte por palabras, no por letras", largo.nombre.join("|") === "QA PAN DE|SANDUCHE" && !largo.recortado);
  const rarisimo = ajustarTextoAro("Pseudoanticonstitucionalmente largo", "1,00 kg", 76);
  ok("palabra gigante en aro chico: recorta con «…» como último recurso", rarisimo.recortado && rarisimo.nombre.at(-1).endsWith("…"));
  ok("sin nombre: la cantidad sola, grande y centrada", (() => { const t = ajustarTextoAro("X", "22,06 kg", 96, false); return t.nombre.length === 0 && t.fsCantidad > 14 && t.yCantidad === 70; })());
  ok("un aro más chico lleva letra más chica o igual", ajustarTextoAro("QA PAN DE SANDUCHE", "20,00 unidad", 76).fsNombre <= ajustarTextoAro("QA PAN DE SANDUCHE", "20,00 unidad", 148).fsNombre);
}

if (fallas) {
  console.error(`\n${fallas} falla(s)`);
  process.exit(1);
}
console.log("\nTodo en orden.");
