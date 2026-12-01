import { Header } from "@/components/Header";
import Link from "next/link";
import { RentabilidadClient } from "./RentabilidadClient";
import { CabeceraPagina } from "../_CabeceraPagina";
import { chipArea } from "../_areas";

export default function RentabilidadPage() {
  return (
    <>
      <Header {...chipArea("recetas")} />
      <main className="flex-1 mx-auto w-full max-w-6xl px-5 py-10">
        <CabeceraPagina
          area="recetas"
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
