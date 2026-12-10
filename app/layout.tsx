import type { Metadata } from "next";
import Script from "next/script";
import { Chakra_Petch, Barlow } from "next/font/google";
import "./globals.css";
import ClickFx from "@/components/ClickFx";

const display = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--nf-display",
});
const body = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--nf-body",
});

export const metadata: Metadata = {
  title: "Kelompok 7 Gaming and TopUp Store — Top Up Game & Gaming Gear",
  description:
    "Top up game instan dan perlengkapan gaming pilihan. Pembayaran non-tunai terintegrasi Midtrans Sandbox.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? "";

  return (
    <html lang="id" className={`${display.variable} ${body.variable}`}>
      <body className="font-body antialiased selection:bg-hot selection:text-white">
        {children}
        <ClickFx />
        {clientKey && (
          <Script
            src="https://app.sandbox.midtrans.com/snap/snap.js"
            data-client-key={clientKey}
            strategy="afterInteractive"
          />
        )}
      </body>
    </html>
  );
}
