import { Header } from "@/components/Header";
import { TelegramClient } from "./TelegramClient";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

// Ajuste opcional de Producción: conectar el grupo de Telegram del equipo para
// que los registros que se escriben ahí lleguen solos a Bolo, por aprobar.
export default function TelegramPage() {
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Grupo de Telegram"
          descripcion="Lo que el equipo escribe en el grupo llega aquí para que lo apruebes."
          volver={{ href: "/cocina/produccion", label: "Producción" }}
        />
        <TelegramClient />
      </main>
    </>
  );
}
