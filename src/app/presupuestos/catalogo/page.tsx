import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { ServiciosClient } from "./ServiciosClient";

export default function CatalogoServiciosPage() {
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="presupuestos"
          titulo="Catálogo de servicios"
          descripcion="Espacios, personal y servicios propios con su tarifa."
        />
        <ServiciosClient />
      </main>
    </>
  );
}
