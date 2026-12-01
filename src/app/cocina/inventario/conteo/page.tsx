import { redirect } from "next/navigation";

// El conteo físico se retiró: el control de stock ahora sale del Historial
// (ventas del día → recetas → insumos). Redirigimos los enlaces viejos ahí.
export default function ConteoFisicoPage() {
  redirect("/cocina/historial");
}
