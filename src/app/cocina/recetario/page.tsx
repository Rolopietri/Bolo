import { Header } from "@/components/Header";
import { MenuLista, type MenuItem } from "@/components/MenuLista";
import { BalanzaIcon, BookIcon, CalculatorIcon, PlusIcon } from "@/components/icons";
import { chipNav } from "@/lib/navegacion.mjs";
import { CabeceraPagina } from "@/components/CabeceraPagina";

const SUBMODULOS: MenuItem[] = [
  {
    href: "/cocina/recetas",
    label: "Recetas",
    Icon: BookIcon,
    desc: "Ingredientes, pasos y costo. Las puedes imprimir.",
  },
  {
    href: "/cocina/costeo",
    label: "Costeo",
    Icon: CalculatorIcon,
    desc: "Costo de cada receta y su precio de venta, con o sin IVA.",
  },
  {
    href: "/cocina/plato",
    label: "Crear un plato",
    Icon: PlusIcon,
    desc: "Arma un plato, mira su costo y guárdalo como receta.",
  },
  {
    href: "/cocina/produccion",
    label: "Producción",
    Icon: BalanzaIcon,
    desc: "Lo que entra, lo que queda listo y lo que se descarta.",
  },
];

export default function RecetarioHubPage() {
  return (
    <>
      <Header {...chipNav("cocina", "recetas")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Recetas"
          descripcion="Recetas, costos, un plato nuevo y la producción del día."
        />
        <MenuLista items={SUBMODULOS} />
      </main>
    </>
  );
}
