import { Header } from "@/components/Header";
import { TelegramClient } from "./TelegramClient";
import { CabeceraPagina } from "../../_CabeceraPagina";
import { chipArea } from "../../_areas";

// Ajuste opcional de Producción: conectar el grupo de Telegram del equipo para
// que los registros que se escriben ahí lleguen solos a Bolo, por aprobar.
export default function TelegramPage() {
  return (
    <>
      <Header {...chipArea("recetas")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10">
        <CabeceraPagina
          area="recetas"
          titulo="Grupo de Telegram"
          descripcion="Lo que el equipo escribe en el grupo llega aquí para que lo apruebes."
          atrasHref="/cocina/produccion"
          atrasLabel="← Producción"
        />
        <TelegramClient />
      </main>
    </>
  );
}
