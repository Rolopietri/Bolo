// ¿Se puede borrar este insumo de verdad? Puro, con pruebas en
// scripts/check-insumo-eliminar.mjs (`npm run test:eliminar`).
//
// Regla: si el insumo tiene historial (recetas, compras, procesamientos,
// movimientos de stock, ventas o planes de producción) NO se borra: se
// desactiva (sale de listas y selectores, el historial lo sigue mostrando).
// Si no tiene nada de eso, se borra de verdad. Si no pudimos comprobar el uso,
// se trata como «con uso»: ante la duda, nunca se borra.

/** Cuánto usa un insumo cada parte de la app (lo cuenta `usoInsumo`). */
export type UsoInsumo = {
  /** Nombres de las recetas cuyas líneas apuntan a este insumo (sin repetir). */
  recetas: string[];
  compras: number;
  procesamientos: number;
  movimientos: number;
  ventas: number;
  planes: number;
  /** Se borran con él y no cuentan como historial: proveedor vinculado,
   *  equivalencias de factura, avisos, clasificaciones del POS… */
  vinculos: number;
};

export type Bloqueo = { clave: keyof Omit<UsoInsumo, "vinculos">; texto: string };

export type DecisionEliminar =
  | { estado: "libre"; bloqueos: [] }
  | { estado: "con_uso"; bloqueos: Bloqueo[] }
  | { estado: "desconocido"; bloqueos: [] };

function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

export function evaluarEliminar(uso: UsoInsumo | null | undefined): DecisionEliminar {
  if (!uso) return { estado: "desconocido", bloqueos: [] };
  const bloqueos: Bloqueo[] = [];
  const nRecetas = uso.recetas.length;
  if (nRecetas > 0) {
    bloqueos.push({ clave: "recetas", texto: `${plural(nRecetas, "receta", "recetas")}: ${uso.recetas.join(", ")}` });
  }
  if (uso.compras > 0) bloqueos.push({ clave: "compras", texto: plural(uso.compras, "compra", "compras") });
  if (uso.procesamientos > 0) {
    bloqueos.push({ clave: "procesamientos", texto: plural(uso.procesamientos, "procesamiento", "procesamientos") });
  }
  if (uso.movimientos > 0) {
    bloqueos.push({ clave: "movimientos", texto: plural(uso.movimientos, "movimiento de stock", "movimientos de stock") });
  }
  if (uso.ventas > 0) bloqueos.push({ clave: "ventas", texto: plural(uso.ventas, "venta", "ventas") });
  if (uso.planes > 0) {
    bloqueos.push({ clave: "planes", texto: plural(uso.planes, "plan de producción", "planes de producción") });
  }
  return bloqueos.length > 0
    ? { estado: "con_uso", bloqueos }
    : { estado: "libre", bloqueos: [] };
}

/** Une los nombres de receta sin repetir y sin vacíos, en orden alfabético. */
export function nombresRecetasUnicos(nombres: (string | null | undefined)[]): string[] {
  return [...new Set(nombres.map((n) => (n ?? "").trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
}
