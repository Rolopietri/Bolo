import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { ContratistasClient } from "./ContratistasClient";

export default function ContratistasPage() {
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          modulo="presupuestos"
          titulo="Contratistas"
          descripcion="Servicios de terceros que ofreces al cliente."
        />
        <ContratistasClient />
      </main>
    </>
  );
}
