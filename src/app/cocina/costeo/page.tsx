import { Header } from "@/components/Header";
import { CosteoClient } from "./CosteoClient";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { leerFoodCostParam } from "@/lib/costeo-receta";
import { leerEstadoParam } from "@/lib/costeo-lista";

export default async function CosteoPage({
  searchParams,
}: {
  searchParams: Promise<{ receta?: string | string[]; fc?: string | string[]; estado?: string | string[] }>;
}) {
  const sp = await searchParams;
  const receta = Array.isArray(sp.receta) ? sp.receta[0] : sp.receta;
  const fc = leerFoodCostParam(sp.fc);
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Costeo"
          descripcion={
            receta
              ? undefined
              : "Costo, precio y ganancia de cada plato."
          }
          volver={receta ? { href: `/cocina/recetas/${receta}`, label: "Receta" } : undefined}
          className={receta ? "mb-4" : "mb-8"}
        />
        <CosteoClient recetaFoco={receta} foodCostFoco={fc} estadoInicial={leerEstadoParam(sp.estado)} />
      </main>
    </>
  );
}
