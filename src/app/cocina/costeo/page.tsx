import { Header } from "@/components/Header";
import { CosteoClient } from "./CosteoClient";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default function CosteoPage() {
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Costeo"
          descripcion="Costo de cada receta y su precio de venta, con o sin IVA."
        />
        <CosteoClient />
      </main>
    </>
  );
}
