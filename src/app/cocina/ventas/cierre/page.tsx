import { Header } from "@/components/Header";
import Link from "next/link";
import { CierreCajaPantalla } from "../CierreCajaForm";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";

export default async function CierreCajaPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string | string[] }>;
}) {
  const { fecha } = await searchParams;
  const inicial = typeof fecha === "string" ? fecha : null;
  return (
    <>
      <Header {...chipNav("cocina", "operacion")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Cierre de caja"
          descripcion="Anota lo que entró en el día. Bolo lo compara con las ventas."
          volver={{ href: "/cocina/ventas", label: "Ventas" }}
          acciones={
            <Link
              href="/administracion?seccion=cierre"
              className="text-xs uppercase tracking-widest text-cacao-soft hover:text-cacao"
            >
              Ver el histórico
            </Link>
          }
        />
        <CierreCajaPantalla fechaInicial={inicial} />
      </main>
    </>
  );
}
