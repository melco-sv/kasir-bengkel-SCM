import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { api, currentUser } from "@/lib/api";
import type { Category } from "@/lib/types";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Tambah produk" };

export default async function NewProductPage() {
  if (!(await currentUser()).can_manage_stock) redirect("/tanpa-izin");
  const categories = await api<Category[]>("/categories");
  return (
    <div className="max-w-3xl">
      <PageHeader title="Tambah produk" note="Foto bisa ditambahkan setelah produk disimpan." />
      <ProductForm categories={categories} />
    </div>
  );
}
