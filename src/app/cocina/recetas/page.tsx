import { Header } from "@/components/Header";
import Link from "next/link";
import { Suspense } from "react";
import { RecetasList } from "./RecetasList";
import { PasoSiguiente } from "../_PasoSiguiente";
import { PasosCocina } from "../_PasosCocina";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default function RecetasPage() {
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Recetas"
          descripcion="Ingredientes, pasos y costo. Las puedes imprimir."
          acciones={
            <Link
              href="/cocina/recetas/nuevo"
              className="rounded-xl bg-cacao text-white px-5 py-2.5 font-medium hover:bg-terracotta transition-colors"
            >
              + Nueva receta
            </Link>
          }
        />
        <PasosCocina actual={3} className="mb-8" />
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white ring-1 ring-marfil p-8 text-center text-cacao-soft">
              Cargando recetas...
            </div>
          }
        >
          <RecetasList />
        </Suspense>
        <PasoSiguiente
          paso={3}
          seguirTexto="seguir creando recetas"
          siguiente={{ href: "/cocina/compras", label: "Compras" }}
        />
      </main>
    </>
  );
}
