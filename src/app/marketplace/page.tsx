import { Header } from "@/components/Header";
import { EnlaceVolver } from "@/components/EnlaceVolver";
import { chipNav } from "@/lib/navegacion.mjs";
import { MarketplaceClient } from "./MarketplaceClient";

export default function MarketplacePage() {
  return (
    <>
      <Header {...chipNav("marketplace")} />
      <main className="flex-1 mx-auto w-full max-w-3xl px-5 py-8">
        <EnlaceVolver href="/" label="Inicio" className="mb-5" />
        <MarketplaceClient />
      </main>
    </>
  );
}
