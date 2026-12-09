import type {
  FeatureFlag,
  Note,
  NotePayload,
  Profile,
  SyncResponse,
  ThemeConfig,
  Todo,
  TodoPayload,
  UserRole,
} from "../types/models";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") || "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

async function apiRequest<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`;
    try {
      const data = await response.json();
      if (data?.detail) {
        message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore json parse error
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const syncApi = {
  pull(token: string, since?: string | null): Promise<SyncResponse> {
    const query = since ? `?since=${encodeURIComponent(since)}` : "";
    return apiRequest<SyncResponse>(`/api/sync${query}`, token);
  },
};

export const todosApi = {
  list(token: string): Promise<Todo[]> {
    return apiRequest<Todo[]>("/api/todos", token);
  },
  create(token: string, payload: TodoPayload): Promise<Todo> {
    return apiRequest<Todo>("/api/todos", token, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(token: string, id: string, payload: Partial<TodoPayload>): Promise<Todo> {
    return apiRequest<Todo>(`/api/todos/${id}`, token, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(token: string, id: string): Promise<{ deleted: boolean; id: string }> {
    return apiRequest(`/api/todos/${id}`, token, {
      method: "DELETE",
    });
  },
};

export const notesApi = {
  list(token: string): Promise<Note[]> {
    return apiRequest<Note[]>("/api/notes", token);
  },
  create(token: string, payload: NotePayload): Promise<Note> {
    return apiRequest<Note>("/api/notes", token, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(token: string, id: string, payload: Partial<NotePayload>): Promise<Note> {
    return apiRequest<Note>(`/api/notes/${id}`, token, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(token: string, id: string): Promise<{ deleted: boolean; id: string }> {
    return apiRequest(`/api/notes/${id}`, token, {
      method: "DELETE",
    });
  },
};

export const themeApi = {
  get(token: string): Promise<ThemeConfig> {
    return apiRequest<ThemeConfig>("/api/theme", token);
  },
  save(token: string, payload: Partial<ThemeConfig>): Promise<ThemeConfig> {
    return apiRequest<ThemeConfig>("/api/theme", token, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};

export const adminApi = {
  listUsers(token: string): Promise<Profile[]> {
    return apiRequest<Profile[]>("/api/admin/users", token);
  },
  updateUser(
    token: string,
    userId: string,
    payload: { role?: UserRole; is_banned?: boolean }
  ): Promise<Profile> {
    return apiRequest<Profile>(`/api/admin/users/${userId}`, token, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  banUser(token: string, userId: string): Promise<Profile> {
    return apiRequest<Profile>(`/api/admin/users/${userId}/ban`, token, {
      method: "POST",
    });
  },
  unbanUser(token: string, userId: string): Promise<Profile> {
    return apiRequest<Profile>(`/api/admin/users/${userId}/unban`, token, {
      method: "POST",
    });
  },
  deleteUser(token: string, userId: string): Promise<{ deleted: boolean; id: string }> {
    return apiRequest(`/api/admin/users/${userId}`, token, {
      method: "DELETE",
    });
  },
  listFlags(token: string): Promise<FeatureFlag[]> {
    return apiRequest<FeatureFlag[]>("/api/admin/feature-flags", token);
  },
  updateFlag(
    token: string,
    key: string,
    payload: { is_enabled?: boolean; description?: string | null }
  ): Promise<FeatureFlag> {
    return apiRequest<FeatureFlag>(`/api/admin/feature-flags/${encodeURIComponent(key)}`, token, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};
