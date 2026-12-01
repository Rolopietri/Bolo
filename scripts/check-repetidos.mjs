// Aviso de insumos repetidos. `npm run test:repetidos`.
import { buscarParecidos, cercaniaParaSustituir, claveNombre, detalleInsumo, sonParecidos } from "../src/lib/insumo-repetidos.ts";

let fallas = 0;
function ok(nombre, cond) {
  if (cond) console.log(`  ✓ ${nombre}`);
  else { fallas++; console.error(`  ✕ ${nombre}`); }
}
console.log("Clave");
ok("tildes, mayúsculas y signos", claveNombre("  Café  P.L. ") === "cafe p l");
ok("plural suelto", claveNombre("Tomates") === "tomate");
ok("palabras cortas sin tocar", claveNombre("Gas") === "gas");

console.log("Iguales");
ok("CAFE PL = Café PL", sonParecidos("CAFE PL", "Café PL") === "igual");
ok("CAFE PL = CAFEPL", sonParecidos("CAFE PL", "CAFEPL") === "igual");
ok("Tomate = Tomates", sonParecidos("Tomate", "TOMATES") === "igual");

console.log("Parecidos");
ok("una letra (Lomito/Lomitto)", sonParecidos("Lomito", "Lomitto") === "parecido");
ok("contenido (Café / Café PL)", sonParecidos("Cafe", "CAFE PL") === "parecido");
ok("contenido con prefijo (Queso blanco / QA QUESO BLANCO duro)", sonParecidos("Queso blanco", "QA QUESO BLANCO duro") === "parecido");
ok("QA QUESO BLANCO / Queso blanco llanero", sonParecidos("Queso blanco", "Queso blanco llanero") === "parecido");

console.log("Distintos");
ok("Sal / Salsa", sonParecidos("Sal", "Salsa") === null);
ok("Cebolla / Cebollín", sonParecidos("Cebolla", "Cebollín") === null);
ok("Pan / Pan de sanduche (pan tiene 3 letras, contenido)", sonParecidos("Pan", "Pan de sanduche") === "parecido");
ok("Leche / Lechuga", sonParecidos("Leche", "Lechuga") === null);
ok("nombre muy corto no avisa", buscarParecidos("ca", [{ id: "1", nombre: "Café" }]).length === 0);

console.log("Búsqueda");
const ins = [
  { id: "a", nombre: "CAFE PL" },
  { id: "b", nombre: "Café" },
  { id: "c", nombre: "Leche" },
];
const r = buscarParecidos("café pl", ins);
ok("iguales primero", r[0].insumo.id === "a" && r[0].motivo === "igual");
ok("parecidos después", r[1]?.insumo.id === "b" && r[1].motivo === "parecido");
ok("no incluye distintos", r.length === 2);
ok("excluye el que se edita", buscarParecidos("CAFE PL", ins, { excluirId: "a" }).every((p) => p.insumo.id !== "a"));

console.log("Detalle");
const provs = [{ id: "p", nombre: "Distribuidora Andes" }];
ok("proveedor y presentación", detalleInsumo({ unidadCompra: "Bulto 10 kg", proveedorId: "p", activo: true }, provs) === "Distribuidora Andes · Bulto 10 kg");
ok("sin proveedor", detalleInsumo({ unidadCompra: "Bulto 10 kg", activo: true }, provs) === "Bulto 10 kg");
ok("inactivo", detalleInsumo({ unidadCompra: "Kg", activo: false }, []) === "Kg · inactivo");

console.log("Cercanía para sustituir");
ok("cafe A / cafe B: parecido", cercaniaParaSustituir("Café A", "Café B") === 1);
ok("CAFE PL / Café B: mismo producto base", cercaniaParaSustituir("CAFE PL", "Café B") === 2);
ok("Café PL / CAFE PL: igual", cercaniaParaSustituir("Café PL", "CAFE PL") === 0);
ok("Café / Leche: nada", cercaniaParaSustituir("Café", "Leche") === null);
ok("palabra base corta no cuenta (Pan / Pan árabe cae en contenido, Ají / Ají2)", cercaniaParaSustituir("Té", "Té verde") !== 2);

if (fallas) { console.error(`\n${fallas} fallas`); process.exit(1); }
console.log("\nTodo bien");
