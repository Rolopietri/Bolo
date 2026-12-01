import { Header } from "@/components/Header";
import { MenajeClient } from "./MenajeClient";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default function MenajePage() {
  return (
    <>
      <Header {...chipNav("cocina", "inventario")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Menaje"
          descripcion="Vajilla y utensilios. Registra altas, bajas por rotura o pérdida, y compras."
        />
        <MenajeClient />
      </main>
    </>
  );
}
