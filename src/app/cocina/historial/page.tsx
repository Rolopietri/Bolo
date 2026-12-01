import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { HistorialClient } from "./HistorialClient";
import { PERIODOS, esFechaISO, leerSecciones, type Periodo } from "@/lib/historial";

// Historial (antes «Uso diario», en /cocina/insumos?vista=uso, que ahora
// redirige aquí). ?dias= (7/14/30) o ?desde=&hasta= el período; ?seccion=
// (mermas,compras…) lo que se ve; sin nada, 14 días y todo.
export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const p = await searchParams;
  const uno = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : undefined);
  const periodo: Periodo = PERIODOS.find((x) => String(x) === uno("dias")) ?? 14;
  const desde = esFechaISO(uno("desde")) ? uno("desde") : undefined;
  const hasta = esFechaISO(uno("hasta")) ? uno("hasta") : undefined;
  return (
    <>
      <Header {...chipNav("cocina", "inventario")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Historial"
          descripcion="Cada día en un vistazo: compras, platos, insumos, ventas y mermas."
        />
        <HistorialClient
          periodoInicial={periodo}
          desdeInicial={desde}
          hastaInicial={hasta}
          filtroInicial={leerSecciones(uno("seccion"))}
        />
      </main>
    </>
  );
}
