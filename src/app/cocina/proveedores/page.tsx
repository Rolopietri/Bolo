import { Header } from "@/components/Header";
import { ProveedoresClient } from "./ProveedoresClient";
import { PasoSiguiente } from "../_PasoSiguiente";
import { PasosCocina } from "../_PasosCocina";
import { CabeceraPagina } from "../_CabeceraPagina";
import { chipArea } from "../_areas";

export default function ProveedoresPage() {
  return (
    <>
      <Header {...chipArea("inventario")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          area="inventario"
          titulo="Proveedores"
          descripcion="Nombre, contacto y cómo les pagas."
        />
        <PasosCocina actual={1} className="mb-8" />
        <ProveedoresClient />
        <PasoSiguiente
          paso={1}
          seguirTexto="seguir agregando proveedores"
          siguiente={{ href: "/cocina/insumos", label: "Insumos" }}
        />
      </main>
    </>
  );
}
