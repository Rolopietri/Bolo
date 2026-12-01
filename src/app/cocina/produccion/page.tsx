import { Header } from "@/components/Header";
import { ProduccionClient } from "./ProduccionClient";
import { CabeceraPagina } from "../_CabeceraPagina";
import { chipArea } from "../_areas";

// Producción: abre directo el registro de lotes (recibido, útil, desecho) y,
// debajo, las comparaciones de merma y de cuadre con las ventas.
export default function ProduccionPage() {
  return (
    <>
      <Header {...chipArea("recetas")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10">
        <CabeceraPagina
          area="recetas"
          titulo="Producción"
          descripcion="Lo que entra, lo que queda listo y lo que se descarta."
        />
        <ProduccionClient />
      </main>
    </>
  );
}
