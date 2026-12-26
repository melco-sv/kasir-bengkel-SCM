"use client";

import { useEffect, useRef, useState } from "react";
import { WheelSpinner } from "@/components/icons";
import { Alert, Labeled } from "@/components/ui";
import { errorMessage, openFresh, send } from "@/lib/send";
import type { createWheelScene } from "./wheel-scene";

export function LoginScreen() {
  const [error, setError] = useState<string>();
  const [phase, setPhase] = useState<"idle" | "busy" | "go">("idle");
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createWheelScene>>(undefined);

  useEffect(() => {
    let cancelled = false;
    // Dimuat terpisah, supaya formulir sudah bisa diisi sebelum roda 3D siap.
    Promise.all([import("./wheel-scene"), document.fonts.ready])
      .then(([module]) => {
        const element = canvas.current;
        if (cancelled || !element) return;
        scene.current = module.createWheelScene(element, () => (element.style.opacity = "1"));
      })
      // Tanpa WebGL, halaman masuk tetap berfungsi dengan latar polos.
      .catch(() => undefined);
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = undefined;
    };
  }, []);

  async function submit(form: FormData) {
    setPhase("busy");
    setError(undefined);
    scene.current?.setMood("busy");
    try {
      await send("POST", "/login", { email: form.get("email"), password: form.get("password") });
      setPhase("go");
      scene.current?.setMood("go");
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.setTimeout(() => openFresh("/"), still ? 0 : 420);
    } catch (problem) {
      setError(errorMessage(problem));
      setPhase("idle");
      scene.current?.setMood("brake");
    }
  }

  return (
    <main data-phase={phase} className="relative isolate min-h-dvh overflow-hidden">
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="absolute inset-0 -z-20 size-full cursor-grab touch-pan-y opacity-0 transition-opacity duration-700 active:cursor-grabbing"
      />
      <div className="login-beam pointer-events-none absolute inset-0 -z-10" />
      <div className="login-panel pointer-events-none mx-auto flex min-h-dvh max-w-7xl flex-col justify-end gap-6 p-5 sm:p-10 landscape:justify-center">
        <h1 className="text-[clamp(2.25rem,6vw,4.75rem)] leading-[0.95] font-bold tracking-[-0.03em] [font-stretch:125%]">
          Sinar Cahaya
          <span className="block font-light">Motor</span>
        </h1>
        <div className="pointer-events-auto w-full max-w-sm">
          <form
            // POST agar password tidak pernah masuk ke alamat bila JavaScript belum termuat.
            method="post"
            onSubmit={(event) => {
              event.preventDefault();
              if (phase === "idle") void submit(new FormData(event.currentTarget));
            }}
            className="space-y-4 rounded-2xl border border-line bg-panel/92 p-5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9)]"
          >
            {error && <Alert>{error}</Alert>}
            <Labeled label="Email">
              <input className="field" type="email" name="email" autoComplete="username" required autoFocus />
            </Labeled>
            <Labeled label="Password">
              <input className="field" type="password" name="password" autoComplete="current-password" required />
            </Labeled>
            <button className="btn btn-primary w-full text-base" disabled={phase !== "idle"}>
              {phase !== "idle" && <WheelSpinner />}
              {phase === "idle" ? "Masuk" : phase === "busy" ? "Memeriksa…" : "Membuka kasir…"}
            </button>
          </form>
        </div>
      </div>
      <div className="login-flood absolute inset-0" />
    </main>
  );
}
