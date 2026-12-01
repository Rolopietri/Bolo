import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { InventarioClient } from "./InventarioClient";

export default function InventarioPage() {
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          modulo="presupuestos"
          titulo="Inventario de alquiler"
          descripcion="Mobiliario y objetos que alquilas en eventos."
        />
        <InventarioClient />
      </main>
    </>
  );
}
