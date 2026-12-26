"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState, ViewTransition } from "react";
import { openFresh, send } from "@/lib/send";
import type { User } from "@/lib/types";
import { Icon, WheelSpinner, type IconName } from "./icons";

type Item = { href: string; label: string; icon: IconName; needs?: "can_manage_stock" | "can_view_reports" | "owner" };

const groups: { title?: string; items: Item[] }[] = [
  { items: [{ href: "/", label: "Dashboard", icon: "home", needs: "can_view_reports" }] },
  {
    title: "Kasir",
    items: [
      { href: "/kasir", label: "Kasir", icon: "cart" },
      { href: "/penjualan", label: "Riwayat transaksi", icon: "receipt" },
    ],
  },
  {
    title: "Inventori",
    items: [
      { href: "/produk", label: "Produk", icon: "box", needs: "can_manage_stock" },
      { href: "/jasa", label: "Jasa", icon: "wrench", needs: "can_manage_stock" },
      { href: "/pembelian", label: "Pembelian", icon: "truck", needs: "can_manage_stock" },
    ],
  },
  {
    title: "Kontak",
    items: [
      { href: "/pelanggan", label: "Pelanggan", icon: "users" },
      { href: "/supplier", label: "Supplier", icon: "store", needs: "can_manage_stock" },
    ],
  },
  {
    title: "Laporan",
    items: [
      { href: "/laporan/penjualan", label: "Penjualan", icon: "chart", needs: "can_view_reports" },
      { href: "/laporan/laba-rugi", label: "Laba rugi", icon: "coins", needs: "can_view_reports" },
      { href: "/laporan/arus-kas", label: "Arus kas", icon: "swap", needs: "can_view_reports" },
      { href: "/laporan/stok", label: "Stok", icon: "layers", needs: "can_manage_stock" },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/printer", label: "Printer struk", icon: "printer", needs: "owner" },
      { href: "/pengaturan", label: "Pengguna & password", icon: "gear" },
    ],
  },
];

export function Shell({ user, children }: { user: User; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const may = (needs: NonNullable<Item["needs"]>) => (needs === "owner" ? user.role === "pemilik" : user[needs]);
  const allowed = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.needs || may(item.needs)) }))
    .filter((group) => group.items.length > 0);

  const nav = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  // Lampu penanda meluncur ke menu yang aktif.
  useLayoutEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (!marker.current) return;
    marker.current.style.opacity = active ? "1" : "0";
    if (active) {
      marker.current.style.transform = `translateY(${active.offsetTop}px)`;
      marker.current.style.height = `${active.offsetHeight}px`;
    }
  }, [path]);

  async function logout() {
    // Apa pun jawabannya, halaman login adalah tujuan yang benar.
    await send("POST", "/logout").catch(() => undefined);
    openFresh("/login");
  }

  return (
    <div className="garage min-h-dvh xl:pl-60 print:pl-0">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-panel px-3 [view-transition-name:shell-bar] xl:hidden print:hidden">
        <button className="btn px-2.5" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="menu">
          <Icon name="menu" />
          <span className="sr-only">Buka menu</span>
        </button>
        <Icon name="headlight" className="size-6 text-lamp" />
        <span className="font-semibold [font-stretch:115%]">Sinar Cahaya Motor</span>
      </header>

      <div
        className={`fixed inset-0 z-30 bg-black/65 transition-opacity duration-300 xl:hidden print:hidden ${open ? "" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
      />
      <aside
        id="menu"
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-panel transition-[translate,visibility] duration-400 ease-out [view-transition-name:shell-menu] xl:visible xl:translate-x-0 print:hidden ${
          open ? "" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex items-center gap-3 p-4">
          <Icon name="headlight" className="size-9 text-lamp drop-shadow-[0_0_10px_rgb(255_195_77/0.45)]" />
          <span className="flex-1 leading-tight">
            <strong className="block tracking-tight">Sinar Cahaya</strong>
            <span className="text-sm text-muted">Motor</span>
          </span>
          <button className="btn px-2.5 xl:hidden" onClick={() => setOpen(false)}>
            <Icon name="close" />
            <span className="sr-only">Tutup menu</span>
          </button>
        </div>

        <nav ref={nav} className="relative flex-1 overflow-y-auto px-3 pb-3 [scrollbar-width:thin]">
          <span
            ref={marker}
            aria-hidden="true"
            className="absolute top-0 left-0 w-1 rounded-r bg-lamp opacity-0 shadow-[0_0_14px_1px_rgb(255_195_77/0.6)] transition-[transform,opacity] duration-500 ease-out"
          />
          {allowed.map((group, index) => (
            <div key={index} className="mb-2">
              {group.title && <p className="px-3 pb-1 text-xs font-medium text-muted">{group.title}</p>}
              {group.items.map((item) => {
                const active = item.href === "/" ? path === "/" : path.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors duration-200 xl:min-h-9 ${
                      active ? "bg-raised text-lamp" : "text-soft hover:bg-raised/60 hover:text-ink"
                    }`}
                  >
                    <NavIcon name={item.icon} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-3 border-t border-line p-3 text-sm">
          <span className="min-w-0 flex-1 truncate font-medium">{user.name}</span>
          <button className="btn btn-secondary" onClick={logout}>
            Keluar
          </button>
        </div>
      </aside>

      <ViewTransition key={path} enter="page-enter" exit="page-exit" default="none">
        <main className="mx-auto max-w-7xl p-4 sm:p-6 print:p-0">{children}</main>
      </ViewTransition>
    </div>
  );
}

/** Ikon menu berubah menjadi roda berputar selama halamannya dimuat. */
function NavIcon({ name }: { name: IconName }) {
  const { pending } = useLinkStatus();
  return pending ? <WheelSpinner /> : <Icon name={name} />;
}
