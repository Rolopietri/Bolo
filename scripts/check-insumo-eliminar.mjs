// ¿Se puede borrar un insumo? Libre → borra; con historial → solo desactivar;
// sin poder comprobar → no borra. `npm run test:eliminar`.
import { evaluarEliminar, nombresRecetasUnicos } from "../src/lib/insumo-eliminar.ts";

let fallas = 0;
function ok(nombre, cond) {
  if (cond) console.log(`  ✓ ${nombre}`);
  else { fallas++; console.error(`  ✕ ${nombre}`); }
}
const vacio = { recetas: [], compras: 0, procesamientos: 0, movimientos: 0, ventas: 0, planes: 0, vinculos: 0 };

console.log("Sin uso (CAFE PL hoy: solo su alta y su proveedor)");
ok("libre", evaluarEliminar({ ...vacio, vinculos: 1 }).estado === "libre");
ok("libre sin vínculos", evaluarEliminar(vacio).estado === "libre");

console.log("Con uso");
const caso = (patch) => evaluarEliminar({ ...vacio, ...patch });
for (const [clave, valor] of [
  ["recetas", ["Pasta"]], ["compras", 1], ["procesamientos", 2],
  ["movimientos", 1], ["ventas", 3], ["planes", 1],
]) {
  const d = caso({ [clave]: valor });
  ok(`${clave} bloquea`, d.estado === "con_uso" && d.bloqueos.length === 1 && d.bloqueos[0].clave === clave);
}
const varios = caso({ recetas: ["Pasta", "Sopa"], compras: 1, ventas: 4 });
ok("junta todos los motivos", varios.bloqueos.length === 3);
ok("recetas con nombre y plural", varios.bloqueos[0].texto === "2 recetas: Pasta, Sopa");
ok("1 compra en singular", varios.bloqueos[1].texto === "1 compra");
ok("4 ventas en plural", varios.bloqueos[2].texto === "4 ventas");
ok("1 receta en singular", caso({ recetas: ["Pasta"] }).bloqueos[0].texto === "1 receta: Pasta");
ok("solo vínculos no bloquea", caso({ vinculos: 9 }).estado === "libre");

console.log("Ante la duda, no se borra");
ok("null → desconocido", evaluarEliminar(null).estado === "desconocido");
ok("undefined → desconocido", evaluarEliminar(undefined).estado === "desconocido");

console.log("Nombres de recetas");
const n = nombresRecetasUnicos(["Sopa", " Pasta ", "Sopa", "", null, undefined]);
ok("sin repetir, sin vacíos, ordenados", JSON.stringify(n) === '["Pasta","Sopa"]');

if (fallas) { console.error(`\n${fallas} fallas`); process.exit(1); }
console.log("\nTodo bien");
