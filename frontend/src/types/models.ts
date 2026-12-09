export type Priority = "low" | "medium" | "high";
export type ThemeMode = "light" | "dark";
export type UserRole = "user" | "admin";

export interface ThemeConfig {
  mode: ThemeMode | string;
  fontFamily: string;
  accentColor: string;
  bgColor: string;
  surfaceColor: string;
  radius: string;
}

export interface Profile {
  id: string;
  email: string;
  role: UserRole;
  is_banned: boolean;
  theme_config: ThemeConfig;
  created_at: string;
}

export interface Todo {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  is_completed: boolean;
  priority: Priority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface TodoPayload {
  title: string;
  notes?: string | null;
  is_completed?: boolean;
  priority?: Priority;
  due_date?: string | null;
}

export interface Note {
  id: string;
  user_id: string;
  title: string;
  content: string;
  tags: string[];
  is_pinned: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface NotePayload {
  title: string;
  content?: string;
  tags?: string[];
  is_pinned?: boolean;
  is_archived?: boolean;
}

export interface FeatureFlag {
  key: string;
  description: string | null;
  is_enabled: boolean;
  updated_at: string;
}

export interface SyncResponse {
  synced_at: string;
  profile: Profile;
  todos: Todo[];
  notes: Note[];
  feature_flags: FeatureFlag[];
}
