import { Header } from "@/components/Header";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { chipNav } from "@/lib/navegacion.mjs";
import { SistemaOperativoClient } from "./SistemaOperativoClient";

export default function TareasPage() {
  return (
    <>
      <Header {...chipNav("tareas")} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-8">
        <EnlaceVolver href="/" label="Inicio" className="mb-4" />
        <SistemaOperativoClient />
      </main>
    </>
  );
}
