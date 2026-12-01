import { Header } from "@/components/Header";
import { PlatoClient } from "./PlatoClient";
import { CabeceraPagina } from "../_CabeceraPagina";

export default function PlatoPage() {
  return (
    <>
      <Header subtitle="Crear un plato" subtitleHref="/cocina/plato" />
      <main className="flex-1 mx-auto w-full max-w-2xl px-5 py-8">
        <CabeceraPagina
          area="recetas"
          titulo="Crear un plato"
          descripcion="Arma un plato, mira su costo y guárdalo como receta."
        />
        <PlatoClient ocultarTitulo />
      </main>
    </>
  );
}
