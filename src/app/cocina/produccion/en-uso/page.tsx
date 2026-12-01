import { redirect } from "next/navigation";

// El tablero ahora vive como la pestaña Panel dentro de Insumos. Redirigimos
// para no romper enlaces viejos.
export default function Page() {
  redirect("/cocina/insumos?vista=panel");
}
