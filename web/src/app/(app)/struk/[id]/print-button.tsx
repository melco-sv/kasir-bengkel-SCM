"use client";

import { Icon } from "@/components/icons";

export function PrintButton() {
  return (
    <button type="button" className="btn btn-primary" onClick={() => window.print()}>
      <Icon name="printer" />
      Cetak struk
    </button>
  );
}
