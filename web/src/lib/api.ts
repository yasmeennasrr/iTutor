export class ApiRequestError extends Error {
  constructor(public readonly status: number) { super(`API request failed (${status}).`); }
}

export const API_BASE_URL = (process.env.NEXT_PUBLIC_ILEARN_API_URL ?? "https://ilearn-api-omega.vercel.app").replace(/\/$/, "");

export type PublishedCourse = {
  id: string;
  teacher_id: string;
  title: string;
  subject: string;
  curriculum: string;
  grade: string;
  delivery_type: "recorded" | "live_only" | "hybrid";
  course_price: number;
};

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { accessToken?: string } = {},
): Promise<T> {
  const { accessToken, headers, ...requestOptions } = options;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestOptions,
    headers: {
      Accept: "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    throw new ApiRequestError(response.status);
  }

  return response.json() as Promise<T>;
}

export function getPublishedCourses(): Promise<{ data: PublishedCourse[]; count: number; limit: number; offset: number }> {
  return apiRequest("/api/v1/courses?limit=50");
}
