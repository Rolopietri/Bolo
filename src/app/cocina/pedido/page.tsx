import { Header } from "@/components/Header";
import { funcionActiva } from "@/lib/modulos.mjs";
import { PedidoCliente } from "./PedidoCliente";
import { CabeceraPagina } from "../_CabeceraPagina";
import { chipArea } from "../_areas";

export default async function PedidoSugeridoPage() {
  return (
    <>
      <Header {...chipArea("operacion")} />
      <main className="flex-1 mx-auto w-full max-w-5xl px-5 py-10">
        <CabeceraPagina
          area="operacion"
          titulo="Pedido sugerido"
          descripcion="Qué comprar o procesar, según el stock y lo que vendes. También lo puedes armar a mano."
        />
        <PedidoCliente
          planesActivos={funcionActiva("planes", process.env.BOLO_MODULOS)}
        />
      </main>
    </>
  );
}
