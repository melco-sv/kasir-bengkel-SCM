import { rupiah } from "@/lib/format";
import { Badge } from "./ui";

export function SaleStatus({ status, refunded = "0" }: { status: string; refunded?: string }) {
  if (status === "cancelled") return <Badge tone="red">Dibatalkan</Badge>;
  if (Number(refunded) > 0) return <Badge tone="blue">Retur {rupiah(refunded)}</Badge>;
  return <Badge tone="green">Selesai</Badge>;
}
