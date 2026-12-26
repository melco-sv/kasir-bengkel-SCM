import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Huruf ikut disimpan di aplikasi, jadi tetap tampil tanpa internet.
const saira = localFont({
  src: "../../node_modules/@fontsource-variable/saira/files/saira-latin-wdth-normal.woff2",
  variable: "--font-saira",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 125%" }],
});

export const metadata: Metadata = {
  title: { default: "Sinar Cahaya Motor", template: "%s | Sinar Cahaya Motor" },
  description: "Kasir dan stok bengkel Sinar Cahaya Motor",
};

export const viewport: Viewport = { themeColor: "#0f1215" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={saira.variable}>
      <body className="min-h-dvh bg-ground text-ink antialiased">{children}</body>
    </html>
  );
}
