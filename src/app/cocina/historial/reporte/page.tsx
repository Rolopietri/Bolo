import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { ReporteClient } from "./ReporteClient";
import { PERIODOS, esFechaISO, leerSecciones, type Periodo } from "@/lib/historial";

// Vista previa del PDF del Historial: el reporte gráfico de un día (?fecha=)
// o de todo el período, con «Imprimir / Guardar PDF» y «Volver». Los mismos
// parámetros que el Historial (?dias=, ?desde=&hasta=, ?seccion=).
export default async function ReporteHistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const p = await searchParams;
  const uno = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : undefined);
  const periodo: Periodo = PERIODOS.find((x) => String(x) === uno("dias")) ?? 14;
  return (
    <>
      <Header {...chipNav("cocina", "inventario")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Vista previa"
          descripcion="Así sale el reporte. Imprímelo o guárdalo en PDF si lo necesitas."
          volver={{ href: "/cocina/historial", label: "Historial" }}
          className="mb-6 print:hidden"
        />
        <ReporteClient
          fecha={esFechaISO(uno("fecha")) ? uno("fecha") : undefined}
          periodoInicial={periodo}
          desde={esFechaISO(uno("desde")) ? uno("desde") : undefined}
          hasta={esFechaISO(uno("hasta")) ? uno("hasta") : undefined}
          filtro={leerSecciones(uno("seccion"))}
        />
      </main>
    </>
  );
}
