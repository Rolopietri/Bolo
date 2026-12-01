import { Header } from "@/components/Header";
import { funcionActiva } from "@/lib/modulos.mjs";
import { MenuLista, type MenuItem } from "@/components/MenuLista";
import { CalendarIcon, CartIcon, ReceiptIcon, ClipboardIcon } from "@/components/icons";
import { InventarioVacio } from "./InventarioVacio";
import { chipNav } from "@/lib/navegacion.mjs";
import { CabeceraPagina } from "@/components/CabeceraPagina";

const PLANES: MenuItem = {
  href: "/cocina/inventario/planes",
  label: "Planes de producción",
  Icon: CalendarIcon,
  desc: "Reserva ingredientes para una producción planificada.",
};

const SUBMODULOS: MenuItem[] = [
  {
    href: "/cocina/compras",
    label: "Compras",
    Icon: CartIcon,
    desc: "Registra lo que llega. El stock y el precio se actualizan solos.",
  },
  {
    href: "/cocina/ventas",
    label: "Ventas",
    Icon: ReceiptIcon,
    desc: "Anota los platos del día o sube el cierre del POS. El stock se descuenta solo.",
  },
  {
    href: "/cocina/pedido",
    label: "Pedido sugerido",
    Icon: ClipboardIcon,
    desc: "Qué comprar o procesar, según el stock y lo que vendes.",
  },
];

export default function InventarioHubPage() {
  // Planes de producción: retirados en Bolo salvo que BOLO_MODULOS incluya "planes".
  const planes = funcionActiva("planes", process.env.BOLO_MODULOS);
  const modulos = planes ? [PLANES, ...SUBMODULOS] : SUBMODULOS;
  return (
    <>
      <Header {...chipNav("cocina", "operacion")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Operación"
          descripcion={
            planes
              ? "Planes, compras, ventas y lo que conviene pedir."
              : "Compras, ventas y lo que conviene pedir."
          }
        />
        <InventarioVacio />
        <MenuLista items={modulos} />
      </main>
    </>
  );
}
