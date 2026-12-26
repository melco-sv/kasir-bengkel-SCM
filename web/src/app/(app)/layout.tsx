import { Shell } from "@/components/shell";
import { currentUser } from "@/lib/api";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  return <Shell user={await currentUser()}>{children}</Shell>;
}
