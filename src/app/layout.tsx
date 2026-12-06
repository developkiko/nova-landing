import type { Metadata } from "next";
import { preload } from "react-dom";
import "./globals.css";

export const metadata: Metadata = {
  title: "NOVA — Intelligence, given form",
  description:
    "One cloud of ninety thousand particles becomes an orb, a strand of DNA, a landscape, a black hole and a galaxy — as you scroll. A SmartDuke Studio template.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // the two faces the first screen is set in; the other subsets load on demand
  preload("/fonts/inter-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  preload("/fonts/instrument-serif-italic-latin.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <html lang="en">
      <body className="vignette">{children}</body>
    </html>
  );
}
