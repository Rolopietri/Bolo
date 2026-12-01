import { Header } from "@/components/Header";
import { funcionActiva } from "@/lib/modulos.mjs";
import { RecetaForm } from "../RecetaForm";
import { CabeceraPagina } from "../../_CabeceraPagina";
import { chipArea } from "../../_areas";

export default function NuevaRecetaPage() {
  return (
    <>
      <Header {...chipArea("recetas")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          area="recetas"
          titulo="Nueva receta"
          descripcion="Elige ingredientes y cantidades. El costo se calcula solo."
          atrasHref="/cocina/recetas"
          atrasLabel="← Recetas"
        />
        <RecetaForm
          planesActivos={funcionActiva("planes", process.env.BOLO_MODULOS)}
        />
      </main>
    </>
  );
}
