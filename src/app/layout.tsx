import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AsistentePlataforma } from "./_AsistentePlataforma";
import { AlertaCierreJornada } from "@/components/AlertaCierreJornada";
import { JornadaProvider } from "@/components/JornadaProvider";
import { CompletarPerfil } from "@/components/CompletarPerfil";

export const metadata: Metadata = {
  title: "bolo",
  description: "Todo para tu cocina — simple, accesible y confiable.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "bolo",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&family=Nunito:ital,wght@0,400;0,600;0,700;0,800;1,400;1,600&display=swap"
          rel="stylesheet"
        />
        <JornadaProvider>
        {children}
        <CompletarPerfil />
        <AlertaCierreJornada />
        <AsistentePlataforma />
        </JornadaProvider>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})});}",
          }}
        />
      </body>
    </html>
  );
}
