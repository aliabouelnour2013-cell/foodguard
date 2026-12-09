import type { Metadata } from "next";
import "./globals.css";
import "./foodguard-upgrades.css";

export const metadata: Metadata = {
  title: "FoodGuard | Food Research Workspace",
  description: "Document food samples, compare images, and organize experimental sensor data."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}