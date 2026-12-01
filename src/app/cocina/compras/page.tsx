import { Header } from "@/components/Header";
import Link from "next/link";
import { ComprasClient } from "./ComprasClient";
import { PasoSiguiente } from "../_PasoSiguiente";
import { PasosCocina } from "../_PasosCocina";
import { CabeceraPagina } from "../_CabeceraPagina";
import { chipArea } from "../_areas";

export default function ComprasPage() {
  return (
    <>
      <Header {...chipArea("operacion")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          area="operacion"
          titulo="Compras"
          descripcion="Registra lo que llega. El stock y el precio se actualizan solos."
        >
          <p className="mt-2 text-sm text-cacao-soft">
            <Link href="/cocina/pedido" className="font-semibold text-terracotta hover:underline">
              Ver qué pedir
            </Link>{" "}
            según el stock y el mínimo, antes de anotar la compra.
          </p>
        </CabeceraPagina>
        <PasosCocina actual={4} className="mb-8" />
        <ComprasClient />
        <PasoSiguiente paso={4} seguirTexto="seguir registrando compras" />
      </main>
    </>
  );
}
