import { Header } from "@/components/Header";
import { funcionActiva } from "@/lib/modulos.mjs";
import { RecetaForm } from "../RecetaForm";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default function NuevaRecetaPage() {
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Nueva receta"
          descripcion="Elige ingredientes y cantidades. El costo se calcula solo."
          volver={{ href: "/cocina/recetas", label: "Recetas" }}
        />
        <RecetaForm
          planesActivos={funcionActiva("planes", process.env.BOLO_MODULOS)}
        />
      </main>
    </>
  );
}
