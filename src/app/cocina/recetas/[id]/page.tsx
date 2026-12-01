import { Header } from "@/components/Header";
import { chipNav } from "@/lib/navegacion.mjs";
import { funcionActiva } from "@/lib/modulos.mjs";
import { RecetaDetail } from "./RecetaDetail";

export default async function RecetaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <RecetaDetail
          id={id}
          planesActivos={funcionActiva("planes", process.env.BOLO_MODULOS)}
        />
      </main>
    </>
  );
}
