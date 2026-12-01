import { Header } from "@/components/Header";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { chipNav } from "@/lib/navegacion.mjs";
import { CalendarioClient } from "./CalendarioClient";

export default function CalendarioPage() {
  return (
    <>
      <Header {...chipNav("eventos")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-5 py-8">
        <EnlaceVolver href="/eventos" label="Eventos" className="mb-4" />
        <CalendarioClient />
      </main>
    </>
  );
}
