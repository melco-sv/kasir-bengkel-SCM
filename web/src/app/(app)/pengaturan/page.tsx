import type { Metadata } from "next";
import { FormDialog } from "@/components/form-dialog";
import { PageHeader, Table } from "@/components/ui";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

export const metadata: Metadata = { title: "Pengguna & password" };

export default async function SettingsPage() {
  const users = await api<User[]>("/users");
  return (
    <>
      <PageHeader title="Pengguna & password" note="Setiap pengguna bisa membuka semua menu, termasuk laporan laba.">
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
        <FormDialog
          title="Tambah pengguna"
          label="Tambah pengguna"
          variant="primary"
          fields={[
            { name: "name", label: "Nama", required: true, maxLength: 255 },
            { name: "email", label: "Email untuk masuk", type: "email", required: true, maxLength: 255 },
            { name: "password", label: "Password, minimal 8 karakter", type: "password", required: true, autoComplete: "new-password" },
          ]}
          method="POST"
          path="/users"
        />
      </PageHeader>
      <Table
        rows={users}
        empty="Belum ada pengguna."
        columns={[
          { title: "Nama", cell: (user) => <span className="font-medium">{user.name}</span> },
          { title: "Email", cell: (user) => user.email },
        ]}
      />
    </>
  );
}
