import { Header } from "@/components/Header";
import Link from "next/link";
import { RentabilidadClient } from "./RentabilidadClient";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default function RentabilidadPage() {
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Rentabilidad"
          descripcion={
            <>
              Margen y food cost de cada receta. El precio de venta se fija en{" "}
              <Link href="/cocina/costeo" className="underline hover:text-cacao">
                Costeo
              </Link>
              .
            </>
          }
        />
        <RentabilidadClient />
      </main>
    </>
  );
}
