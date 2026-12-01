import { Header } from "@/components/Header";
import { CabeceraPagina } from "@/components/CabeceraPagina";
import { chipNav } from "@/lib/navegacion.mjs";
import { MenuLista, type MenuItem } from "@/components/MenuLista";
import { DocIcon, ClipboardIcon, BoxIcon, UsersIcon } from "@/components/icons";

const modulos: MenuItem[] = [
  {
    href: "/presupuestos/lista",
    label: "Presupuestos",
    desc: "Las cotizaciones que armaste, y crear una nueva.",
    Icon: DocIcon,
  },
  {
    href: "/presupuestos/catalogo",
    label: "Catálogo de servicios",
    desc: "Espacios, personal y servicios propios con sus tarifas.",
    Icon: ClipboardIcon,
  },
  {
    href: "/presupuestos/inventario",
    label: "Inventario de alquiler",
    desc: "Mobiliario y objetos que alquilas en eventos.",
    Icon: BoxIcon,
  },
  {
    href: "/presupuestos/contratistas",
    label: "Contratistas",
    desc: "Servicios de terceros que ofreces al cliente.",
    Icon: UsersIcon,
  },
];

export default function PresupuestosHub() {
  return (
    <>
      <Header {...chipNav("presupuestos")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="presupuestos"
          volver="inicio"
          titulo="Presupuestos"
          descripcion="Cotizaciones de eventos: servicios, alquiler y contratistas."
        />

        <MenuLista items={modulos} />
      </main>
    </>
  );
}
