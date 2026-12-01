import { Header } from "@/components/Header";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { chipNav } from "@/lib/navegacion.mjs";
import { OperadorClient } from "./OperadorClient";

export default function OperadorPage() {
  return (
    <>
      <Header {...chipNav("operador")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-8">
        <EnlaceVolver href="/" label="Inicio" className="mb-5" />
        <OperadorClient />
      </main>
    </>
  );
}
