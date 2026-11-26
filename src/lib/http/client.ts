import type { ApiResponse } from "@/types/api";

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }
}

export async function apiFetch<T>(
  input: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const json = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !json.ok) {
    const err = !json.ok
      ? json.error
      : { code: "HTTP_ERROR", message: `Request failed with status ${response.status}` };
    throw new ApiClientError(err.code, err.message, response.status);
  }

  return json.data;
}
