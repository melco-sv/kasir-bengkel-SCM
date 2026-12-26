import type { Metadata } from "next";
import { BackupSummary } from "@/components/backup-status";
import { FormDialog, type Field } from "@/components/form-dialog";
import { Badge, PageHeader, Table } from "@/components/ui";
import { api, currentUser } from "@/lib/api";
import type { BackupStatus, User } from "@/lib/types";

export const metadata: Metadata = { title: "Pengguna & password" };

const accessNote =
  "Pemilik bisa membuka semua menu. Kasir selalu bisa berjualan dan mencatat pelanggan; izin lain dipilih di bawah.";

const accessFields: Field[] = [
  {
    name: "role",
    label: "Peran",
    type: "select",
    required: true,
    options: [
      { value: "kasir", label: "Kasir" },
      { value: "pemilik", label: "Pemilik" },
    ],
  },
  { name: "can_manage_stock", label: "Kasir boleh mengelola produk, stok, dan pembelian", type: "checkbox" },
  { name: "can_view_reports", label: "Kasir boleh melihat omzet dan laba", type: "checkbox" },
  { name: "can_refund", label: "Kasir boleh membatalkan dan meretur transaksi", type: "checkbox" },
];

export default async function SettingsPage() {
  const me = await currentUser();
  return (
    <>
      <PageHeader title="Pengguna & password">
        <FormDialog
          title="Ganti password saya"
          label="Ganti password saya"
          fields={[
            { name: "current_password", label: "Password saat ini", type: "password", required: true, autoComplete: "current-password" },
            { name: "password", label: "Password baru, minimal 8 karakter", type: "password", required: true, autoComplete: "new-password" },
          ]}
          method="PUT"
          path="/me/password"
          done="Password sudah diganti. Perangkat lain harus masuk ulang."
        />
        {me.role === "pemilik" && (
          <FormDialog
            title="Tambah pengguna"
            label="Tambah pengguna"
            variant="primary"
            note={accessNote}
            fields={[
              { name: "name", label: "Nama", required: true, maxLength: 255 },
              { name: "email", label: "Email untuk masuk", type: "email", required: true, maxLength: 255 },
              { name: "password", label: "Password, minimal 8 karakter", type: "password", required: true, autoComplete: "new-password" },
              ...accessFields,
            ]}
            values={{ role: "kasir", can_manage_stock: false, can_view_reports: false, can_refund: false }}
            method="POST"
            path="/users"
          />
        )}
      </PageHeader>
      {me.role === "pemilik" ? <OwnerSettings me={me} /> : <p>Masuk sebagai {me.name} ({me.email}).</p>}
    </>
  );
}

async function OwnerSettings({ me }: { me: User }) {
  const [users, backup] = await Promise.all([api<User[]>("/users"), api<BackupStatus>("/backup")]);
  return (
    <>
      <Table
        rows={users}
        empty="Belum ada pengguna."
        columns={[
          {
            title: "Nama",
            cell: (user) => (
              <>
                <span className="font-medium">{user.name}</span>
                <span className="block text-muted">{user.email}</span>
              </>
            ),
          },
          {
            title: "Peran",
            cell: (user) =>
              user.is_active ? (
                <Badge tone={user.role === "pemilik" ? "blue" : "gray"}>{user.role === "pemilik" ? "Pemilik" : "Kasir"}</Badge>
              ) : (
                <Badge tone="red">Nonaktif</Badge>
              ),
          },
          { title: "Izin", cell: describeAccess },
          {
            title: "Tindakan",
            align: "right",
            cell: (user) =>
              user.id === me.id ? (
                "Akun Anda"
              ) : (
                <>
                  <FormDialog
                    title={`Ubah ${user.name}`}
                    label="Ubah"
                    variant="ghost"
                    note={accessNote}
                    fields={[
                      { name: "name", label: "Nama", required: true, maxLength: 255 },
                      ...accessFields,
                      { name: "is_active", label: "Akun aktif dan bisa masuk", type: "checkbox" },
                    ]}
                    values={user}
                    method="PUT"
                    path={`/users/${user.id}`}
                  />
                  <FormDialog
                    title={`Password baru untuk ${user.name}`}
                    label="Password"
                    variant="ghost"
                    note="Semua perangkat yang memakai akun ini harus masuk ulang."
                    fields={[
                      { name: "password", label: "Password baru, minimal 8 karakter", type: "password", required: true, autoComplete: "new-password" },
                    ]}
                    method="PUT"
                    path={`/users/${user.id}/password`}
                  />
                </>
              ),
          },
        ]}
      />
      <BackupSummary status={backup} />
    </>
  );
}

function describeAccess(user: User) {
  if (user.role === "pemilik") return "Semua menu";
  const extra = [
    user.can_manage_stock && "stok dan pembelian",
    user.can_view_reports && "omzet dan laba",
    user.can_refund && "batal dan retur",
  ].filter(Boolean);
  return ["Berjualan", ...extra].join(", ");
}
