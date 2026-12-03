import { fetchJson, getAuthHeaders } from "./api";
export type Module =
  | "events"
  | "deviations"
  | "investigations"
  | "rcas"
  | "capas"
  | "changes"
  | "qbd"
  | "effectiveness"
  | "extensions";
export interface Field {
  key: string;
  label: string;
  type: string;
  required: boolean;
  choices?: string[];
  reference?: Module;
  immutable?: boolean;
  min?: number;
  max?: number;
}
export interface Schema {
  title: string;
  singular: string;
  description: string;
  fields: Field[];
  states: string[];
}
export interface QualityRecord {
  id: string;
  number: string;
  title: string;
  status: string;
  owner: string;
  due_date: string | null;
  is_overdue: boolean;
  version: number;
  values: Record<string, any>;
  created_at: string;
}
export interface WorkspaceConfig {
  modules: Record<Module, Schema>;
  can_edit: boolean;
  editable_modules: Module[];
  can_review: boolean;
  data_mode: string;
}
export const tabModules: Record<string, Module> = {
  "qms-register": "events",
  "qms-deviations": "deviations",
  "qms-investigations": "investigations",
  "qms-rca": "rcas",
  "qms-capas": "capas",
  "qms-changes": "changes",
  "qms-qbd": "qbd",
  "qms-sla": "extensions",
};
export function moduleTab(module: Module) {
  return (
    Object.keys(tabModules).find((t) => tabModules[t] === module) || "qms-sla"
  );
}
export const workspace = {
  config: () => fetchJson<WorkspaceConfig>("/qms/workspace/config"),
  list: (
    module: Module,
    params: Record<string, string | number | boolean> = {},
  ) =>
    fetchJson<{ items: QualityRecord[]; total: number; total_pages: number }>(
      `/qms/workspace/${module}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`,
    ),
  detail: (module: Module, id: string) =>
    fetchJson<any>(`/qms/workspace/${module}/${id}`),
  save: (
    module: Module,
    values: Record<string, any>,
    id?: string,
    version = 1,
    reason = "",
  ) =>
    fetchJson<QualityRecord>(`/qms/workspace/${module}${id ? "/" + id : ""}`, {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify({ values, version, reason }),
    }),
  transition: (
    module: Module,
    id: string,
    status: string,
    reason: string,
    password: string,
    version: number,
  ) =>
    fetchJson<QualityRecord>(`/qms/workspace/${module}/${id}/transition`, {
      method: "POST",
      body: JSON.stringify({ status, reason, password, version }),
    }),
  reviews: () => fetchJson<any[]>("/qms/workspace/reviews"),
  decide: (id: string, decision: string, reason: string, password: string) =>
    fetchJson<any>(`/qms/workspace/reviews/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, reason, password }),
    }),
  summary: (filters: Record<string, string> = {}) =>
    fetchJson<any>(`/qms/workspace/summary?${new URLSearchParams(filters)}`),
};
export async function download(url: string, filename: string) {
  const response = await fetch(url, { headers: getAuthHeaders() });
  if (!response.ok)
    throw new Error(
      "The download could not be completed. Check your access and try again.",
    );
  const blob = await response.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function dateLabel(value?: string | null) {
  return value
    ? new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: value.length === 10 ? "UTC" : "Asia/Kolkata",
      }).format(new Date(value.length === 10 ? value + "T00:00:00Z" : value))
    : "Not recorded";
}
