import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { HistorialClient } from "./HistorialClient";
import { PERIODOS, SECCIONES, type Filtro, type Periodo } from "@/lib/historial";

// Historial (antes «Uso diario», en /cocina/insumos?vista=uso, que ahora
// redirige aquí). ?seccion= abre una sola parte; ?dias= el período.
export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { seccion, dias } = await searchParams;
  const filtro: Filtro = SECCIONES.find((s) => s.id === seccion)?.id ?? "todo";
  const periodo: Periodo = PERIODOS.find((p) => String(p) === dias) ?? 14;
  return (
    <>
      <Header {...chipNav("cocina", "inventario")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Historial"
          descripcion="Cada día en un vistazo: compras, recetas, insumos, ventas y mermas."
        />
        <HistorialClient periodoInicial={periodo} filtroInicial={filtro} />
      </main>
    </>
  );
}
