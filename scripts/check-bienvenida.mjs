// Prueba de las frases de bienvenida. Se corre con `node scripts/check-bienvenida.mjs`.

import {
  FRASES_BIENVENIDA,
  fraseBienvenida,
  indiceFraseDelDia,
  momentoSaludo,
} from "../src/lib/bienvenida.mjs";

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

console.log("Bienvenida");

ok("hay 10 frases", FRASES_BIENVENIDA.length, 10);

const manana = new Date("2026-12-01T10:00:00-04:00");
const tarde = new Date("2026-12-01T15:00:00-04:00");
const noche = new Date("2026-12-01T21:00:00-04:00");

ok("buenos días antes del mediodía", momentoSaludo(manana).saludo, "Buenos días");
ok("momento mañana", momentoSaludo(manana).momento, "mañana");
ok("buenas tardes", momentoSaludo(tarde).saludo, "Buenas tardes");
ok("buenas noches", momentoSaludo(noche).saludo, "Buenas noches");

ok("índice estable el mismo día", indiceFraseDelDia(manana), indiceFraseDelDia(tarde));
ok(
  "índice cambia al día siguiente",
  indiceFraseDelDia(manana) === indiceFraseDelDia(new Date("2026-12-02T10:00:00-04:00")),
  false,
);

ok(
  "con nombre, frase 0",
  fraseBienvenida("Lucia", manana, 0),
  "Buenos días, Lucia",
);
ok(
  "sin nombre, frase 0",
  fraseBienvenida("  ", manana, 0),
  "Buenos días",
);
ok(
  "con nombre, frase 1 en la tarde",
  fraseBienvenida("Lucia", tarde, 1),
  "Lucia, qué gusto verte esta tarde",
);
ok(
  "sin nombre, frase 1 en la tarde",
  fraseBienvenida(null, tarde, 1),
  "Qué gusto tenerte esta tarde",
);
ok(
  "no inventa un nombre",
  /Lucia|null|undefined/.test(fraseBienvenida(null, noche, 4)),
  false,
);

for (let i = 0; i < FRASES_BIENVENIDA.length; i++) {
  const con = fraseBienvenida("Lucia", manana, i);
  const sin = fraseBienvenida(null, manana, i);
  ok(`frase ${i} con nombre lo incluye`, con.includes("Lucia"), true);
  ok(`frase ${i} sin nombre no deja un hueco`, /\{[snm]\}|, $/.test(sin), false);
}

if (fallos) {
  console.error(`\n${fallos} caso(s) fallaron.`);
  process.exit(1);
}
console.log("\nTodo bien.");
