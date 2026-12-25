export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Pindah halaman dengan memuat ulang, supaya data pengguna sebelumnya tidak tertinggal di memori browser. */
export function openFresh(path: "/" | "/login") {
  window.location.assign(path);
}

/** Mengirim perubahan ke API dari browser. Kesalahan selalu berupa pesan yang bisa ditampilkan. */
export async function send<T = void>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<{ status: number; data: T }> {
  const isFile = body instanceof Blob;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined || isFile ? undefined : { "Content-Type": "application/json" },
      body: body === undefined || isFile ? body : JSON.stringify(body),
    });
  } catch {
    throw new RequestError("Tidak ada jawaban dari server. Periksa jaringan lalu coba lagi.", 0);
  }
  const data = await response.json().catch(() => null);
  if (response.status === 401 && path !== "/login") {
    openFresh("/login");
  }
  if (!response.ok) {
    throw new RequestError(data?.message ?? "Server sedang bermasalah. Coba lagi sebentar.", response.status);
  }
  return { status: response.status, data };
}

export function errorMessage(error: unknown) {
  return error instanceof RequestError ? error.message : "Terjadi kesalahan. Coba lagi.";
}
