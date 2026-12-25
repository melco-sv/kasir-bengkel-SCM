import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-blue-600 text-white">
            <Icon name="bolt" className="size-7" />
          </span>
          <h1 className="text-2xl font-bold">Sinar Cahaya Motor</h1>
          <p className="text-gray-600">Bengkel & Spare Part Kendaraan</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
