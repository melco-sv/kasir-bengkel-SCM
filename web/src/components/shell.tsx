"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { openFresh, send } from "@/lib/send";
import { Icon, type IconName } from "./icons";

const groups: { title?: string; items: { href: string; label: string; icon: IconName }[] }[] = [
  { items: [{ href: "/", label: "Dashboard", icon: "home" }] },
  { title: "Kasir", items: [{ href: "/kasir", label: "Kasir", icon: "cart" }] },
  {
    title: "Inventori",
    items: [
      { href: "/produk", label: "Produk", icon: "box" },
      { href: "/jasa", label: "Jasa", icon: "wrench" },
      { href: "/pembelian", label: "Pembelian", icon: "truck" },
    ],
  },
  {
    title: "Kontak",
    items: [
      { href: "/pelanggan", label: "Pelanggan", icon: "users" },
      { href: "/supplier", label: "Supplier", icon: "store" },
    ],
  },
  {
    title: "Laporan",
    items: [
      { href: "/laporan/penjualan", label: "Penjualan", icon: "chart" },
      { href: "/laporan/laba-rugi", label: "Laba rugi", icon: "coins" },
      { href: "/laporan/arus-kas", label: "Arus kas", icon: "swap" },
      { href: "/laporan/stok", label: "Stok", icon: "layers" },
    ],
  },
  { title: "Sistem", items: [{ href: "/pengaturan", label: "Pengguna & password", icon: "gear" }] },
];

export function Shell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  async function logout() {
    // Apa pun jawabannya, halaman login adalah tujuan yang benar.
    await send("POST", "/logout").catch(() => undefined);
    openFresh("/login");
  }

  return (
    <div className="xl:pl-60 print:pl-0">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-gray-200 bg-white px-3 xl:hidden print:hidden">
        <button className="btn px-2.5" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="menu">
          <Icon name="menu" />
          <span className="sr-only">Buka menu</span>
        </button>
        <span className="font-semibold">Sinar Cahaya Motor</span>
      </header>

      {open && <div className="fixed inset-0 z-30 bg-black/40 xl:hidden" onClick={() => setOpen(false)} />}
      <aside
        id="menu"
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-gray-200 bg-white xl:visible xl:translate-x-0 print:hidden ${
          open ? "" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 p-4">
          <span className="grid size-10 place-items-center rounded-xl bg-blue-600 text-white">
            <Icon name="bolt" />
          </span>
          <span className="flex-1 leading-tight">
            <strong className="block">Sinar Cahaya</strong>
            <span className="text-sm text-gray-600">Motor</span>
          </span>
          <button className="btn px-2.5 xl:hidden" onClick={() => setOpen(false)}>
            <Icon name="close" />
            <span className="sr-only">Tutup menu</span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3 [scrollbar-width:thin]">
          {groups.map((group, index) => (
            <div key={index} className="mb-2">
              {group.title && <p className="px-3 pb-1 text-xs font-medium text-gray-600">{group.title}</p>}
              {group.items.map((item) => {
                const active = item.href === "/" ? path === "/" : path.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-xl xl:min-h-9 px-3 text-sm font-medium ${
                      active ? "bg-blue-50 text-blue-700" : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    <Icon name={item.icon} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-3 border-t border-gray-200 p-3 text-sm">
          <span className="min-w-0 flex-1 truncate font-medium">{userName}</span>
          <button className="btn btn-secondary" onClick={logout}>
            Keluar
          </button>
        </div>
      </aside>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 print:p-0">{children}</main>
    </div>
  );
}
