import type { Metadata } from "next";
import { Josefin_Sans } from "next/font/google";
import "./globals.css";

const josefin = Josefin_Sans({ subsets: ["latin"], variable: "--font-josefin" });

export const metadata: Metadata = {
  metadataBase: new URL("https://room-rental-checker.vercel.app"),
  title: "Room Rental Checker",
  description: "Check a Klang Valley room ad before you pay.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={josefin.variable}>
      <body>{children}</body>
    </html>
  );
}
