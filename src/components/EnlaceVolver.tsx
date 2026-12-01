import Link from "next/link";

/**
 * Enlace de retorno que va arriba del título («← Cocina», «← Inicio»).
 * Es el único retorno de la pantalla: no se repite con otro botón.
 */
export function EnlaceVolver({
  href,
  label,
  className = "",
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-block -my-1.5 py-1.5 font-display text-[11px] tracking-[0.4em] text-cacao-soft hover:text-cacao hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded-sm ${className}`}
    >
      ← {label}
    </Link>
  );
}
