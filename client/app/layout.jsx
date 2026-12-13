import { Fraunces, IBM_Plex_Mono, Manrope } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/store";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata = {
  title: "Rompharm",
  description:
    "Rompharm — plateforme de commande en ligne pour les pharmacies et parapharmacies partenaires. Votre stock, sans détour.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body
        className={`${manrope.variable} ${fraunces.variable} ${plexMono.variable}`}
      >
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
