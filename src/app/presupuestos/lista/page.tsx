import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import Link from "next/link";
import { PresupuestosList } from "../PresupuestosList";

export default function PresupuestosListaPage() {
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="presupuestos"
          titulo="Presupuestos"
          descripcion="Las cotizaciones que ya armaste."
          acciones={
            <Link
              href="/presupuestos/nuevo"
              className="rounded-xl bg-cacao text-white px-5 py-2.5 font-medium hover:bg-terracotta transition-colors"
            >
              + Nuevo presupuesto
            </Link>
          }
        />

        <PresupuestosList />
      </main>
    </>
  );
}
