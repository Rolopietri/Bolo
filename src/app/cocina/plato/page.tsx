import { Header } from "@/components/Header";
import { PlatoClient } from "./PlatoClient";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default function PlatoPage() {
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-2xl px-5 py-8">
        <CabeceraPagina
          modulo="cocina"
          titulo="Crear un plato"
          descripcion="Arma un plato, mira su costo y guárdalo como receta."
        />
        <PlatoClient ocultarTitulo />
      </main>
    </>
  );
}
