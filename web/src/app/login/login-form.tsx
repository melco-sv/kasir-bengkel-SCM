"use client";

import { useState } from "react";
import { Alert, Labeled } from "@/components/ui";
import { errorMessage, openFresh, send } from "@/lib/send";

export function LoginForm() {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(form: FormData) {
    setPending(true);
    setError(undefined);
    try {
      await send("POST", "/login", { email: form.get("email"), password: form.get("password") });
      openFresh("/");
    } catch (problem) {
      setError(errorMessage(problem));
      setPending(false);
    }
  }

  return (
    <form
      // POST agar password tidak pernah masuk ke alamat bila JavaScript belum termuat.
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
      className="card space-y-4 p-6"
    >
      {error && <Alert>{error}</Alert>}
      <Labeled label="Email">
        <input className="field" type="email" name="email" autoComplete="username" required autoFocus />
      </Labeled>
      <Labeled label="Password">
        <input className="field" type="password" name="password" autoComplete="current-password" required />
      </Labeled>
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Memeriksa…" : "Masuk"}
      </button>
    </form>
  );
}
