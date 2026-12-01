import { Header } from "@/components/Header";
import { MenajeClient } from "./MenajeClient";
import { CabeceraPagina } from "../_CabeceraPagina";
import { chipArea } from "../_areas";

export default function MenajePage() {
  return (
    <>
      <Header {...chipArea("inventario")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          area="inventario"
          titulo="Menaje"
          descripcion="Vajilla y utensilios. Registra altas, bajas por rotura o pérdida, y compras."
        />
        <MenajeClient />
      </main>
    </>
  );
}
