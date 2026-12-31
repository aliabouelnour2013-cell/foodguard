import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppProvider } from "@/components/app";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = { title: { default: "FoodGuard", template: "%s | FoodGuard" }, description: "A student science project that identifies food with AI, barcodes, food databases and sensors." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f7f9f6" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><AppProvider><Shell>{children}</Shell></AppProvider></body></html>;
}
