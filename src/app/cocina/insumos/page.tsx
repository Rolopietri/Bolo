import { Header } from "@/components/Header";
import { InsumosTabs, type Vista } from "./InsumosTabs";
import { PasoSiguiente } from "../_PasoSiguiente";
import { PasosCocina } from "../_PasosCocina";
import { AvisosInventario } from "./AvisosInventario";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

const VISTAS: Vista[] = ["catalogo", "panel", "uso", "alertas", "mermas", "auditoria"];

export default async function InsumosPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { vista, insumo } = await searchParams;
  const insumoInicial = typeof insumo === "string" ? insumo : undefined;
  // ?insumo= abre su ficha en el catálogo; con ?vista=uso, su uso diario.
  // ?vista=en-uso es el nombre viejo de la pestaña Panel.
  const vistaPedida = vista === "en-uso" ? "panel" : vista;
  const vistaInicial =
    insumoInicial && vistaPedida !== "uso"
      ? "catalogo"
      : (VISTAS.find((v) => v === vistaPedida) ?? "catalogo");
  return (
    <>
      <Header {...chipNav("cocina", "inventario")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Inventario"
          descripcion="Stock, precios y alertas. El Panel muestra lo que está en uso hoy."
        />
        <PasosCocina actual={2} className="mb-8" />
        <AvisosInventario />
        <InsumosTabs vistaInicial={vistaInicial} insumoInicial={insumoInicial} />
        <PasoSiguiente
          paso={2}
          seguirTexto="seguir cargando insumos"
          siguiente={{ href: "/cocina/recetas", label: "Recetas" }}
        />
      </main>
    </>
  );
}
