"use client";

import type { ReactNode } from "react";
import { useRef } from "react";
import { Icon } from "./icons";

/** Dialog bawaan browser: fokus terkunci di dalam dan Escape menutupnya. Tampil selama komponen ini ada. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  /** Keluar lewat jalan yang sama seperti saat masuk. */
  function leave() {
    if (!dialog.current || dialog.current.dataset.closing) return;
    dialog.current.dataset.closing = "";
    window.setTimeout(onClose, 130);
  }

  return (
    <dialog
      ref={(element) => {
        dialog.current = element;
        if (!element || element.open) return;
        element.showModal();
        // Di layar sentuh isian tidak langsung difokus, supaya keyboard tidak menutupi dialog.
        if (window.matchMedia("(pointer: fine)").matches) {
          element.querySelector<HTMLElement>("[data-autofocus]")?.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      onClose={onClose}
      aria-label={title}
      className="m-auto max-h-[92dvh] w-[min(32rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-line bg-panel p-5 text-ink shadow-[0_40px_90px_-20px_rgb(0_0_0/0.8)]"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" className="btn -mr-2 px-2.5" onClick={leave}>
          <Icon name="close" />
          <span className="sr-only">Tutup</span>
        </button>
      </div>
      {children}
    </dialog>
  );
}
