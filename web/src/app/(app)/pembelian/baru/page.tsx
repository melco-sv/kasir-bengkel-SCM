import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { today } from "@/lib/format";
import type { Catalog, Page, Supplier } from "@/lib/types";
import { PurchaseForm } from "./purchase-form";

export const metadata: Metadata = { title: "Catat pembelian" };

export default async function NewPurchasePage() {
  const [catalog, suppliers] = await Promise.all([api<Catalog>("/catalog"), allSuppliers()]);
  return (
    <>
      <PageHeader title="Catat pembelian" note="Stok dan harga beli produk diperbarui begitu pembelian disimpan." />
      <PurchaseForm
        products={catalog.products}
        categories={catalog.categories}
        suppliers={suppliers.map(({ id, name }) => ({ id, name }))}
        today={today()}
      />
    </>
  );
}

async function allSuppliers() {
  const first = await api<Page<Supplier>>("/suppliers");
  const pages = Math.ceil(first.total / first.per_page);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) => api<Page<Supplier>>("/suppliers", { page: index + 2 })),
  );
  return [first, ...rest].flatMap((page) => page.items).sort((a, b) => a.name.localeCompare(b.name, "id"));
}
