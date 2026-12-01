import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { NuevoPresupuestoForm } from "./NuevoPresupuestoForm";

export default function NuevoPresupuestoPage() {
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="presupuestos"
          volver={{ href: "/presupuestos/lista", label: "Presupuestos" }}
          titulo="Nuevo presupuesto"
          descripcion="Cliente, evento y servicios. El PDF sale al guardar."
        />
        <NuevoPresupuestoForm />
      </main>
    </>
  );
}
