import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { EditarPresupuestoForm } from "./EditarPresupuestoForm";

export default async function EditarPresupuestoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="presupuestos"
          volver={{ href: `/presupuestos/${id}`, label: "Presupuesto" }}
          titulo="Editar"
          descripcion="Al guardar, la versión anterior queda en el historial."
        />
        <EditarPresupuestoForm id={id} />
      </main>
    </>
  );
}
