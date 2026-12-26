import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { User } from "./types";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8081";

type Params = Record<string, string | number | undefined>;

async function request(path: string, params: Params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const response = await fetch(`${API_URL}/api${path}?${query}`, {
    headers: { cookie: (await cookies()).toString() },
    cache: "no-store",
  });
  if (response.status === 401) redirect("/login");
  if (response.status === 403) redirect("/tanpa-izin");
  // 400: id atau nomor halaman di alamat bukan angka.
  if (response.status === 404 || response.status === 400) notFound();
  return response;
}

/** Membaca data dari API atas nama pengguna yang login. Hanya untuk Server Component. */
export async function api<T>(path: string, params: Params = {}): Promise<T> {
  const response = await request(path, params);
  if (!response.ok) throw new Error(`API ${path} menjawab ${response.status}`);
  return response.json();
}

/** Pengguna yang login, dibaca sekali per halaman. Izin sebenarnya selalu diperiksa API. */
export const currentUser = cache(() => api<User>("/me"));

/** Seperti `api`, tetapi filter yang ditolak API dikembalikan sebagai pesan untuk ditampilkan. */
export async function apiWithFilter<T>(
  path: string,
  params: Params,
): Promise<{ data: T; error?: never } | { data?: never; error: string }> {
  const response = await request(path, params);
  if (response.status >= 400 && response.status < 500) {
    const body = await response.json().catch(() => null);
    return { error: body?.message ?? "Filter tidak valid." };
  }
  if (!response.ok) throw new Error(`API ${path} menjawab ${response.status}`);
  return { data: await response.json() };
}

/** Parameter alamat bisa muncul berkali-kali; yang dipakai hanya yang pertama. */
export function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
