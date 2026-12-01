import { redirect } from "next/navigation";
import { queryRedireccionCosteo } from "@/lib/costeo-lista";

// Rentabilidad se unió con Costeo: márgenes, colores, parámetros, historial y
// calculadora de gastos viven ahora en /cocina/costeo. Redirigimos para no
// romper enlaces viejos, conservando ?receta=, ?fc= y ?estado=.
export default async function RentabilidadPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(`/cocina/costeo${queryRedireccionCosteo(await searchParams)}`);
}
