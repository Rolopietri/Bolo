import { Header } from "@/components/Header";
import { MenuLista, type MenuItem } from "@/components/MenuLista";
import { BoxIcon, TruckIcon, UtensilsIcon } from "@/components/icons";
import { chipNav } from "@/lib/navegacion.mjs";
import { CabeceraPagina } from "@/components/CabeceraPagina";

const SUBMODULOS: MenuItem[] = [
  {
    href: "/cocina/insumos",
    label: "Inventario",
    Icon: BoxIcon,
    desc: "Stock, precios y alertas de cada insumo. También el Panel de lo que está en uso.",
  },
  {
    href: "/cocina/proveedores",
    label: "Proveedores",
    Icon: TruckIcon,
    desc: "Nombre, contacto y cómo les pagas.",
  },
  {
    href: "/cocina/menaje",
    label: "Menaje",
    Icon: UtensilsIcon,
    desc: "Vajilla y utensilios: altas, bajas y compras.",
  },
];

export default function CatalogoMateriasPrimasPage() {
  return (
    <>
      <Header {...chipNav("cocina", "inventario")} />
      <main className="flex-1 mx-auto w-full max-w-4xl px-5 py-10">
        <CabeceraPagina
          modulo="cocina"
          titulo="Inventario"
          descripcion="Ingredientes, proveedores y menaje. El Panel muestra lo que está en uso hoy."
        />
        <MenuLista items={SUBMODULOS} />
      </main>
    </>
  );
}
