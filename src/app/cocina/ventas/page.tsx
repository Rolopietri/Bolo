import { Header } from "@/components/Header";
import { VentasClient } from "./VentasClient";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default function VentasPage() {
  return (
    <>
      <Header {...chipNav("cocina", "operacion")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Ventas del día"
          descripcion="Anota los platos del día o sube el cierre del POS. El stock se descuenta solo."
        />
        <VentasClient />
      </main>
    </>
  );
}
