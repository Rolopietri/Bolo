import { Header } from "@/components/Header";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { chipNav } from "@/lib/navegacion.mjs";
import { PresupuestoDetail } from "./PresupuestoDetail";

export default async function PresupuestoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <EnlaceVolver href="/presupuestos/lista" label="Presupuestos" className="mb-4" />
        <PresupuestoDetail id={id} />
      </main>
    </>
  );
}
