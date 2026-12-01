import { Header } from "@/components/Header";
import { CosteoClient } from "./CosteoClient";
import { CabeceraPagina } from "../_CabeceraPagina";
import { chipArea } from "../_areas";

export default function CosteoPage() {
  return (
    <>
      <Header {...chipArea("recetas")} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10">
        <CabeceraPagina
          area="recetas"
          titulo="Costeo"
          descripcion="Costo de cada receta y su precio de venta, con o sin IVA."
        />
        <CosteoClient />
      </main>
    </>
  );
}
