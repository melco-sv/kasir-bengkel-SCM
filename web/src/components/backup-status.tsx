import { dateTime } from "@/lib/format";
import type { BackupStatus } from "@/lib/types";
import { Alert } from "./ui";

/** Hanya muncul bila pemilik perlu bertindak. */
export function BackupWarning({ status }: { status: BackupStatus }) {
  const message = status.backup_late
    ? status.last_backup
      ? `Data terakhir dicadangkan ${dateTime(status.last_backup)}. Jalankan Cadangkan Data.cmd di komputer kasir.`
      : "Data belum pernah dicadangkan. Jalankan Cadangkan Data.cmd di komputer kasir."
    : status.copy_late
      ? "Cadangan data hanya ada di komputer ini. Colokkan flashdisk yang punya folder Cadangan Kasir."
      : status.error;
  if (!message) return null;
  return (
    <div className="mb-5">
      <Alert tone="warning">{message}</Alert>
    </div>
  );
}

export function BackupSummary({ status }: { status: BackupStatus }) {
  const when = (time: string | null) => (time ? dateTime(time) : "Belum pernah");
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-semibold">Cadangan data</h2>
      <BackupWarning status={status} />
      <dl className="card grid gap-4 p-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-muted">Cadangan terakhir di komputer kasir</dt>
          <dd className="font-medium">{when(status.last_backup)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Salinan terakhir di drive lain</dt>
          <dd className="font-medium">{when(status.last_copy)}</dd>
        </div>
      </dl>
    </section>
  );
}
