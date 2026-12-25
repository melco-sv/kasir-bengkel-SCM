"use client";

import type { ReactNode } from "react";
import { Icon } from "./icons";

/** Dialog bawaan browser: fokus terkunci di dalam dan Escape menutupnya. Tampil selama komponen ini ada. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <dialog
      ref={(element) => {
        if (!element || element.open) return;
        element.showModal();
        // Di layar sentuh isian tidak langsung difokus, supaya keyboard tidak menutupi dialog.
        if (window.matchMedia("(pointer: fine)").matches) {
          element.querySelector<HTMLElement>("[data-autofocus]")?.focus();
        }
      }}
      onClose={onClose}
      aria-label={title}
      className="m-auto max-h-[92dvh] w-[min(32rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-white p-5 text-gray-900 shadow-xl backdrop:bg-black/40"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" className="btn -mr-2 px-2.5" onClick={onClose}>
          <Icon name="close" />
          <span className="sr-only">Tutup</span>
        </button>
      </div>
      {children}
    </dialog>
  );
}
