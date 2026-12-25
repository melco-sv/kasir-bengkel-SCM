import { Shell } from "@/components/shell";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await api<User>("/me");
  return <Shell userName={user.name}>{children}</Shell>;
}
