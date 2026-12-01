import { Header } from "@/components/Header";
import { notFound } from "next/navigation";
import { funcionActiva } from "@/lib/modulos.mjs";
import { PlanesClient } from "./PlanesClient";
import { CabeceraPagina } from "../../_CabeceraPagina";
import { chipArea } from "../../_areas";

export default function PlanesProduccionPage() {
  // Retirado en Bolo: solo existe si BOLO_MODULOS incluye "planes".
  if (!funcionActiva("planes", process.env.BOLO_MODULOS)) notFound();
  return (
    <>
      <Header {...chipArea("operacion")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          area="operacion"
          titulo="Planes de producción"
          descripcion="Reserva ingredientes para una producción. Al crearlo quedan comprometidos; al completarlo salen del stock."
        />
        <PlanesClient />
      </main>
    </>
  );
}
