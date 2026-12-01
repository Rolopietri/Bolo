import { Header } from "@/components/Header";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { chipSuelta } from "@/lib/navegacion.mjs";
import { NegocioForm } from "./NegocioForm";

export const metadata = { title: "Perfil del negocio · bolo" };
export const dynamic = "force-dynamic";

export default function NegocioPage() {
  return (
    <>
      <Header {...chipSuelta("/negocio")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-10">
        <section className="mb-8">
          <EnlaceVolver href="/" label="Inicio" />
          <h1 className="mt-2 font-cinzel text-2xl sm:text-3xl tracking-[0.12em] uppercase text-cacao">
            Perfil del negocio
          </h1>
          <p className="mt-3 font-serif italic text-cacao-soft max-w-2xl">
            Nombre del negocio, de quien maneja la cuenta, y el horario de la jornada.
          </p>
        </section>
        <NegocioForm />
      </main>
    </>
  );
}
