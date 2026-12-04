export class ApiError extends Error {
  status: number;
  code: string;
  details?: { field: string; message: string }[];

  constructor(status: number, code: string, message: string, details?: { field: string; message: string }[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Paged<T> = {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload?.error ?? {};
    throw new ApiError(
      response.status,
      error.code ?? "ERROR",
      error.message ?? "Ocurrió un error inesperado",
      error.details,
    );
  }
  return payload as T;
}

export const api = {
  get<T>(path: string): Promise<T> {
    return request<{ data: T }>(path).then((payload) => payload.data);
  },
  getPaged<T>(path: string): Promise<Paged<T>> {
    return request<Paged<T>>(path);
  },
  post<T>(path: string, body?: unknown): Promise<T> {
    return request<{ data: T }>(path, { method: "POST", body: JSON.stringify(body ?? {}) }).then(
      (payload) => payload.data,
    );
  },
  patch<T>(path: string, body?: unknown): Promise<T> {
    return request<{ data: T }>(path, { method: "PATCH", body: JSON.stringify(body ?? {}) }).then(
      (payload) => payload.data,
    );
  },
  delete<T>(path: string): Promise<T> {
    return request<{ data: T }>(path, { method: "DELETE" }).then((payload) => payload.data);
  },
  upload<T>(path: string, formData: FormData): Promise<T> {
    return request<{ data: T }>(path, { method: "POST", body: formData }).then(
      (payload) => payload.data,
    );
  },
};

export async function downloadFile(path: string, filename: string) {
  const response = await fetch(`/api${path}`, { credentials: "include" });
  if (!response.ok) {
    throw new ApiError(response.status, "DOWNLOAD_ERROR", "No se pudo generar el archivo");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : "";
}

export type { Paged };
