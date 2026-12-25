import type { Metadata } from "next";
import { api } from "@/lib/api";
import type { Catalog } from "@/lib/types";
import { Pos } from "./pos";

export const metadata: Metadata = { title: "Kasir" };

export default async function PosPage() {
  return <Pos catalog={await api<Catalog>("/catalog")} />;
}
