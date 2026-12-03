const API_BASE = "/api/v1";

export interface UserInfo {
  id?: string;
  username: string;
  email?: string;
  role: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user_role: string;
  username: string;
}

export function getValidToken(): string | null {
  const token = localStorage.getItem("pharma_token");
  if (!token || token === "undefined" || token === "null" || token.trim() === "") {
    return null;
  }
  return token;
}

export function getAuthHeaders(): Record<string, string> {
  const token = getValidToken();
  return token ? { "Authorization": `Bearer ${token}` } : {};
}

export async function fetchJson<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const headers = {
    "Content-Type": "application/json",
    ...getAuthHeaders(),
    ...(options?.headers || {})
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    if (response.status === 401) {
      console.warn(`[API] 401 Unauthorized received on ${endpoint}. Clearing expired token.`);
      localStorage.removeItem("pharma_token");
      localStorage.removeItem("pharma_user");
      window.dispatchEvent(new Event("pharma_auth_expired"));
    }
    let detail = "The request could not be completed. Try again.";
    try {
      const body = await response.json();
      detail = typeof body.detail === 'string' ? body.detail : Array.isArray(body.detail) ? body.detail.map((e: any) => `${e.loc?.slice(1).join(' / ')}: ${e.msg}`).join('; ') : detail;
    } catch {}
    throw new Error(detail);
  }

  return response.json();
}

export const api = {
  // Auth
  login: async (username: string, password: string): Promise<LoginResponse> => {
    const formData = new URLSearchParams();
    formData.append("username", username);
    formData.append("password", password);

    const response = await fetch(`${API_BASE}/auth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: formData.toString()
    });

    if (!response.ok) {
      let errorMsg = "Invalid username or password";
      try {
        const errJson = await response.json();
        if (errJson.detail) errorMsg = errJson.detail;
      } catch {}
      throw new Error(errorMsg);
    }

    const data: LoginResponse = await response.json();
    localStorage.setItem("pharma_token", data.access_token);
    localStorage.setItem(
      "pharma_user",
      JSON.stringify({ username: data.username, role: data.user_role })
    );
    return data;
  },

  getMe: () => fetchJson<UserInfo>("/auth/me"),

  logout: () => {
    localStorage.removeItem("pharma_token");
    localStorage.removeItem("pharma_user");
  },

  // Agents & 21 CFR Part 11 Approvals
  getLeadAgents: () => fetchJson<any[]>("/agents/list"),
  getRecommendations: () => fetchJson<any[]>("/agents/recommendations"),
  decideRecommendation: (id: string, decision: "APPROVED" | "REJECTED", reason: string) =>
    fetchJson<any>(`/agents/recommendations/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, reason })
    }),

  // Events & Audit
  getSystemEvents: () => fetchJson<any[]>("/events"),
  getAuditTrail: () => fetchJson<any[]>("/audit"),

  // Knowledge Center & AI Center
  getKnowledgeDocuments: (category?: string, search?: string) => {
    const params = new URLSearchParams();
    if (category && category !== "ALL") params.append("category", category);
    if (search) params.append("search", search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/knowledge/documents${qs}`);
  },
  getKnowledgeDocumentDetails: (id: string) => fetchJson<any>(`/knowledge/documents/${id}`),
  deleteKnowledgeDocument: (id: string) => fetchJson<any>(`/knowledge/documents/${id}`, { method: "DELETE" }),
  bulkDeleteKnowledgeDocuments: (documentIds: string[]) =>
    fetchJson<any>("/knowledge/documents/bulk-delete", {
      method: "POST",
      body: JSON.stringify({ document_ids: documentIds })
    }),
  reprocessKnowledgeDocument: (id: string) =>
    fetchJson<any>(`/knowledge/documents/${id}/reprocess`, { method: "POST" }),
  uploadKnowledgeDocuments: async (formData: FormData) => {
    const response = await fetch(`${API_BASE}/knowledge/upload`, {
      method: "POST",
      body: formData,
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem("pharma_token");
        localStorage.removeItem("pharma_user");
        window.dispatchEvent(new Event("pharma_auth_expired"));
      }
      const err = await response.text();
      throw new Error(err);
    }
    return response.json();
  },
  queryAICenter: (payload: { query: string; document_ids?: string[]; model?: string; top_k?: number; conversation_history?: any[] }) =>
    fetchJson<any>("/knowledge/query", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  // QMS Modules Endpoints
  getExecutiveMetrics: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/executive-metrics${qs}`);
  },

  getQualityEvents: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/events${qs}`);
  },

  getQualityEventDetail: (id: string) => fetchJson<any>(`/qms/events/${id}`),

  createQualityEvent: (payload: any) =>
    fetchJson<any>("/qms/events", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  transitionEventStatus: (id: string, payload: { new_status: string; reason: string }) =>
    fetchJson<any>(`/qms/events/${id}/transition`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getInvestigations: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/investigations${qs}`);
  },

  createInvestigation: (payload: any) =>
    fetchJson<any>("/qms/investigations", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  setInvestigationDisposition: (id: string, payload: { lot_disposition: string; reason: string; close_investigation?: boolean }) =>
    fetchJson<any>(`/qms/investigations/${id}/disposition`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getRCAs: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/rcas${qs}`);
  },

  createRCA: (payload: any) =>
    fetchJson<any>("/qms/rcas", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getCAPAs: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/capas${qs}`);
  },


  getDeviationAnalytics: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/deviations/analytics${qs}`);
  },

  getChangeControlAnalytics: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/change-controls/analytics${qs}`);
  },

  extendTemporaryChange: (changeId: string, payload: { new_expiry_date: string; reason: string }) =>
    fetchJson<any>(`/qms/change-controls/${encodeURIComponent(changeId)}/temporary-extension`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  convertTemporaryChangeToPermanent: (changeId: string, payload: { justification: string; validation_evidence?: string }) =>
    fetchJson<any>(`/qms/change-controls/${encodeURIComponent(changeId)}/convert-to-permanent`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getCrossModuleKPIs: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/analytics/cross-kpis${qs}`);
  },

  getProcessParameterTrend: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/reviews/process-parameters/trend${qs}`);
  },

  getAnalyticalStatistics: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/reviews/analytical/statistics${qs}`);
  },

  getConvergenceControlStrategy: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/reviews/convergence/control-strategy${qs}`);
  },

  saveConvergenceStrategy: (payload: any) =>
    fetchJson<any>("/qms/reviews/convergence/save-strategy", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getModulesSummaryReports: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/reports/modules-summary${qs}`);
  },

  getCAPAAnalytics: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/capas/analytics${qs}`);
  },

  createCAPA: (payload: any) =>
    fetchJson<any>("/qms/capas", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getEffectivenessChecks: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/effectiveness-checks${qs}`);
  },

  recordEffectivenessOutcome: (id: string, payload: { status: "Effective" | "Ineffective"; evidence_summary?: string; recurrence_observed?: boolean; failure_reason?: string; justification_reason?: string }) =>
    fetchJson<any>(`/qms/effectiveness-checks/${id}/outcome`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getChangeControls: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/change-controls${qs}`);
  },

  createChangeControl: (payload: any) =>
    fetchJson<any>("/qms/change-controls", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getQbDRecords: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/qbd-records${qs}`);
  },

  createQbDRecord: (payload: any) =>
    fetchJson<any>("/qms/qbd-records", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getExtensions: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/extensions${qs}`);
  },

  requestExtension: (payload: any) =>
    fetchJson<any>("/qms/extensions/request", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  reviewExtension: (id: string, payload: { decision: "APPROVED" | "REJECTED"; comments: string }) =>
    fetchJson<any>(`/qms/extensions/${id}/review`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  aiTriageAssist: (payload: { title: string; description?: string; product_name?: string }) =>
    fetchJson<any>("/qms/ai-assist/triage", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  // Master Taxonomy & Dynamic Governance (CDSCO & Revised Schedule M)
  getTaxonomy: (category?: string) => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return fetchJson<{
      departments: any[];
      event_types: any[];
      severities: any[];
      regulatory_frameworks: any[];
      sites: any[];
      products: any[];
    }>(`/qms/config/taxonomy${qs}`);
  },

  addTaxonomy: (payload: {
    category: string;
    label: string;
    key?: string;
    description?: string;
    regulatory_framework?: string;
    metadata_json?: any;
    justification_reason?: string;
  }) =>
    fetchJson<any>("/qms/config/taxonomy", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  deactivateTaxonomy: (taxonomyId: string) =>
    fetchJson<any>(`/qms/config/taxonomy/${taxonomyId}`, {
      method: "DELETE"
    }),

  // Master Data & Configuration (Departments, Products, Formulations, Specs, Batches, Equipments)
  getMasterDepartments: (activeOnly: boolean = true) =>
    fetchJson<any[]>(`/qms/master/departments?active_only=${activeOnly}`),
  createMasterDepartment: (payload: any) =>
    fetchJson<any>("/qms/master/departments", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  updateMasterDepartment: (deptId: string, payload: any) =>
    fetchJson<any>(`/qms/master/departments/${encodeURIComponent(deptId)}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    }),

  getMasterProducts: (activeOnly: boolean = false) =>
    fetchJson<any[]>(`/qms/master/products?active_only=${activeOnly}`),
  createMasterProduct: (payload: any) =>
    fetchJson<any>("/qms/master/products", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  updateMasterProduct: (productId: string, payload: any) =>
    fetchJson<any>(`/qms/master/products/${encodeURIComponent(productId)}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    }),

  getMasterFormulations: (productId?: string, status?: string) => {
    const params = new URLSearchParams();
    if (productId) params.append("product_id", productId);
    if (status && status !== "ALL") params.append("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/qms/master/formulations${qs}`);
  },
  createMasterFormulation: (payload: any) =>
    fetchJson<any>("/qms/master/formulations", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  approveMasterFormulation: (formId: string, payload: any) =>
    fetchJson<any>(`/qms/master/formulations/${encodeURIComponent(formId)}/approve`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getMasterSpecifications: (productId?: string, status?: string) => {
    const params = new URLSearchParams();
    if (productId) params.append("product_id", productId);
    if (status && status !== "ALL") params.append("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/qms/master/specifications${qs}`);
  },
  createMasterSpecification: (payload: any) =>
    fetchJson<any>("/qms/master/specifications", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  supersedeMasterSpecification: (specId: string, payload: any) =>
    fetchJson<any>(`/qms/master/specifications/${encodeURIComponent(specId)}/supersede`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getMasterBatches: (productId?: string, status?: string) => {
    const params = new URLSearchParams();
    if (productId) params.append("product_id", productId);
    if (status && status !== "ALL") params.append("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/qms/master/batches${qs}`);
  },
  createMasterBatch: (payload: any) =>
    fetchJson<any>("/qms/master/batches", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  updateBatchStatus: (batchId: string, payload: any) =>
    fetchJson<any>(`/qms/master/batches/${encodeURIComponent(batchId)}/status`, {
      method: "PUT",
      body: JSON.stringify(payload)
    }),

  getMasterEquipments: () => fetchJson<any[]>("/qms/master/equipments"),

  // Users, Roles & Permissions
  getUsersList: () => fetchJson<any[]>("/auth/users"),
  updateUserAccount: (payload: any) =>
    fetchJson<any>("/auth/users", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getRolesMatrix: () => fetchJson<any>("/auth/roles/matrix"),

  // Lab Test Analysis & OOS Integration
  getLabTests: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any>(`/qms/lab-tests${qs}`);
  },

  recordLabTest: (payload: any) =>
    fetchJson<any>("/qms/lab-tests", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  createOOSEventFromLabTest: (testId: string, payload: any) =>
    fetchJson<any>(`/qms/lab-tests/${testId}/create-oos-event`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getInvestigationDetail: (invId: string) =>
    fetchJson<any>(`/qms/investigations/${invId}`),

  updateInvestigationSections: (invId: string, payload: any) =>
    fetchJson<any>(`/qms/investigations/${invId}/sections`, {
      method: "PUT",
      body: JSON.stringify(payload)
    }),

  linkRCAtoInvestigation: (invId: string, payload: any) =>
    fetchJson<any>(`/qms/investigations/${invId}/link-rca`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  linkCAPAtoInvestigation: (invId: string, payload: any) =>
    fetchJson<any>(`/qms/investigations/${invId}/link-capa`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  linkDeviationToInvestigation: (invId: string, payload: any) =>
    fetchJson<any>(`/qms/investigations/${invId}/link-deviation`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  linkChangeControlToInvestigation: (invId: string, payload: any) =>
    fetchJson<any>(`/qms/investigations/${invId}/link-change-control`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  // Specification-Based Variant Analysis Endpoints
  getSpecifications: (filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/variant-analysis/specifications${qs}`);
  },

  getSpecification: (specId: string) => fetchJson<any>(`/variant-analysis/specifications/${specId}`),

  getSpecificationDownloadUrl: (specId: string) =>
    `${API_BASE}/variant-analysis/specifications/${specId}/download`,

  uploadSpecifications: async (formData: FormData) => {
    const response = await fetch(`${API_BASE}/variant-analysis/specifications/upload`, {
      method: "POST",
      body: formData,
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem("pharma_token");
        localStorage.removeItem("pharma_user");
        window.dispatchEvent(new Event("pharma_auth_expired"));
      }
      let errDetail = "Upload failed";
      try {
        const errJson = await response.json();
        if (errJson.detail) errDetail = errJson.detail;
      } catch {
        errDetail = await response.text();
      }
      throw new Error(errDetail);
    }
    return response.json();
  },

  archiveSpecification: (specId: string) =>
    fetchJson<any>(`/variant-analysis/specifications/${specId}/archive`, { method: "POST" }),

  retrySpecification: (specId: string) =>
    fetchJson<any>(`/variant-analysis/specifications/${specId}/retry`, { method: "POST" }),

  selectSpecificationForSession: (sessionId: string, specId: string) =>
    fetchJson<any>(`/variant-analysis/sessions/${sessionId}/select-specification`, {
      method: "POST",
      body: JSON.stringify({ spec_id: specId })
    }),

  getVariantSessions: () => fetchJson<any[]>("/variant-analysis/sessions"),
  
  createVariantSession: (payload: { title: string; notes?: string; spec_id?: string }) =>
    fetchJson<any>("/variant-analysis/sessions", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getVariantSession: (sessionId: string) => fetchJson<any>(`/variant-analysis/sessions/${sessionId}`),

  uploadSpecification: async (sessionId: string, formData: FormData) => {
    const response = await fetch(`${API_BASE}/variant-analysis/sessions/${sessionId}/specification`, {
      method: "POST",
      body: formData,
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem("pharma_token");
        localStorage.removeItem("pharma_user");
        window.dispatchEvent(new Event("pharma_auth_expired"));
      }
      let errDetail = "Upload failed";
      try {
        const errJson = await response.json();
        if (errJson.detail) errDetail = errJson.detail;
      } catch {
        errDetail = await response.text();
      }
      throw new Error(errDetail);
    }
    return response.json();
  },

  replaceSpecification: async (sessionId: string, formData: FormData) => {
    const response = await fetch(`${API_BASE}/variant-analysis/sessions/${sessionId}/replace-specification`, {
      method: "POST",
      body: formData,
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem("pharma_token");
        localStorage.removeItem("pharma_user");
        window.dispatchEvent(new Event("pharma_auth_expired"));
      }
      let errDetail = "Replacement failed";
      try {
        const errJson = await response.json();
        if (errJson.detail) errDetail = errJson.detail;
      } catch {
        errDetail = await response.text();
      }
      throw new Error(errDetail);
    }
    return response.json();
  },

  uploadInputDocuments: async (sessionId: string, formData: FormData) => {
    const response = await fetch(`${API_BASE}/variant-analysis/sessions/${sessionId}/inputs`, {
      method: "POST",
      body: formData,
      headers: getAuthHeaders()
    });
    if (!response.ok) {
      if (response.status === 401) {
        localStorage.removeItem("pharma_token");
        localStorage.removeItem("pharma_user");
        window.dispatchEvent(new Event("pharma_auth_expired"));
      }
      let errDetail = "Input upload failed";
      try {
        const errJson = await response.json();
        if (errJson.detail) errDetail = errJson.detail;
      } catch {
        errDetail = await response.text();
      }
      throw new Error(errDetail);
    }
    return response.json();
  },

  deleteInputDocument: (sessionId: string, inputId: string) =>
    fetchJson<any>(`/variant-analysis/sessions/${sessionId}/inputs/${inputId}`, { method: "DELETE" }),

  runVariantAnalysis: (sessionId: string) =>
    fetchJson<any>(`/variant-analysis/sessions/${sessionId}/analyze`, { method: "POST" }),

  getComparisonMatrix: (sessionId: string) =>
    fetchJson<any>(`/variant-analysis/sessions/${sessionId}/matrix`),

  getVariantFindings: (sessionId: string, filters: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "ALL" && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/variant-analysis/sessions/${sessionId}/findings${qs}`);
  },

  recordReviewDecision: (findingId: string, payload: { decision: string; comments?: string }) =>
    fetchJson<any>(`/variant-analysis/findings/${findingId}/review`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  linkFindingToQMS: (findingId: string, payload: { qms_event_id: string; event_type?: string }) =>
    fetchJson<any>(`/variant-analysis/findings/${findingId}/link-qms`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getExportUrl: (sessionId: string, format = "csv") =>
    `${API_BASE}/variant-analysis/sessions/${sessionId}/export?export_format=${format}`,

  getAIBatchComparison: (sessionId: string) =>
    fetchJson<any>(`/variant-analysis/sessions/${sessionId}/ai-batch-comparison`),

  // --- Extended QMS Enterprise Modules ---
  getMasterMaterials: (category?: string) => {
    const qs = category && category !== "ALL" ? `?category=${encodeURIComponent(category)}` : "";
    return fetchJson<any[]>(`/qms/master/materials${qs}`);
  },
  createMasterMaterial: (payload: any) =>
    fetchJson<any>("/qms/master/materials", { method: "POST", body: JSON.stringify(payload) }),
  createMasterEquipment: (payload: any) =>
    fetchJson<any>("/qms/master/equipments", { method: "POST", body: JSON.stringify(payload) }),

  getBMRReviews: (batchNo?: string) => {
    const qs = batchNo ? `?batch_no=${encodeURIComponent(batchNo)}` : "";
    return fetchJson<any[]>(`/qms/reviews/bmr${qs}`);
  },
  createBMRReview: (payload: any) =>
    fetchJson<any>("/qms/reviews/bmr", { method: "POST", body: JSON.stringify(payload) }),
  signoffBMRReview: (reviewId: string, payload: any) =>
    fetchJson<any>(`/qms/reviews/bmr/${encodeURIComponent(reviewId)}/signoff`, { method: "POST", body: JSON.stringify(payload) }),

  getAnalyticalReviews: (batchNo?: string) => {
    const qs = batchNo ? `?batch_no=${encodeURIComponent(batchNo)}` : "";
    return fetchJson<any[]>(`/qms/reviews/analytical${qs}`);
  },
  createAnalyticalReview: (payload: any) =>
    fetchJson<any>("/qms/reviews/analytical", { method: "POST", body: JSON.stringify(payload) }),

  getControlledDocuments: (docType?: string, status?: string) => {
    const params = new URLSearchParams();
    if (docType && docType !== "ALL") params.append("doc_type", docType);
    if (status && status !== "ALL") params.append("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/qms/documents${qs}`);
  },
  createControlledDocument: (payload: any) =>
    fetchJson<any>("/qms/documents", { method: "POST", body: JSON.stringify(payload) }),

  getTrainingRecords: (userId?: string, status?: string) => {
    const params = new URLSearchParams();
    if (userId) params.append("user_id", userId);
    if (status && status !== "ALL") params.append("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/qms/training${qs}`);
  },
  assignTraining: (payload: any) =>
    fetchJson<any>("/qms/training", { method: "POST", body: JSON.stringify(payload) }),
  completeTraining: (trainingId: string, payload: any) =>
    fetchJson<any>(`/qms/training/${encodeURIComponent(trainingId)}/complete`, { method: "POST", body: JSON.stringify(payload) }),

  getAudits: (auditType?: string) => {
    const qs = auditType && auditType !== "ALL" ? `?audit_type=${encodeURIComponent(auditType)}` : "";
    return fetchJson<any[]>(`/qms/audits${qs}`);
  },
  scheduleAudit: (payload: any) =>
    fetchJson<any>("/qms/audits", { method: "POST", body: JSON.stringify(payload) }),

  getSupplierEvaluations: (status?: string) => {
    const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
    return fetchJson<any[]>(`/qms/suppliers${qs}`);
  },
  createSupplierEvaluation: (payload: any) =>
    fetchJson<any>("/qms/suppliers", { method: "POST", body: JSON.stringify(payload) }),

  getMarketComplaints: (status?: string) => {
    const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
    return fetchJson<any[]>(`/qms/complaints${qs}`);
  },
  registerMarketComplaint: (payload: any) =>
    fetchJson<any>("/qms/complaints", { method: "POST", body: JSON.stringify(payload) }),

  getRecalls: () => fetchJson<any[]>("/qms/recalls"),
  initiateRecall: (payload: any) =>
    fetchJson<any>("/qms/recalls", { method: "POST", body: JSON.stringify(payload) }),

  getRiskAssessments: () => fetchJson<any[]>("/qms/risk-assessments"),
  createRiskAssessment: (payload: any) =>
    fetchJson<any>("/qms/risk-assessments", { method: "POST", body: JSON.stringify(payload) }),

  getValidations: () => fetchJson<any[]>("/qms/validations"),
  createValidation: (payload: any) =>
    fetchJson<any>("/qms/validations", { method: "POST", body: JSON.stringify(payload) }),

  getCalibrations: () => fetchJson<any[]>("/qms/calibrations"),
  recordCalibration: (payload: any) =>
    fetchJson<any>("/qms/calibrations", { method: "POST", body: JSON.stringify(payload) }),

  getStabilityStudies: () => fetchJson<any[]>("/qms/stability"),
  createStabilityStudy: (payload: any) =>
    fetchJson<any>("/qms/stability", { method: "POST", body: JSON.stringify(payload) }),

  getAPQRReports: () => fetchJson<any[]>("/qms/apqr"),
  compileAPQR: (payload: any) =>
    fetchJson<any>("/qms/apqr/compile", { method: "POST", body: JSON.stringify(payload) }),

  getManagementReviews: () => fetchJson<any[]>("/qms/management-reviews"),
  createManagementReview: (payload: any) =>
    fetchJson<any>("/qms/management-reviews", { method: "POST", body: JSON.stringify(payload) }),

  getEnvironmentalReadings: (cleanroomGrade?: string, status?: string) => {
    const params = new URLSearchParams();
    if (cleanroomGrade && cleanroomGrade !== "ALL") params.append("cleanroom_grade", cleanroomGrade);
    if (status && status !== "ALL") params.append("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/qms/environmental${qs}`);
  },
  logEnvironmentalReading: (payload: any) =>
    fetchJson<any>("/qms/environmental", { method: "POST", body: JSON.stringify(payload) }),

  getDataIntegrityReviews: () => fetchJson<any[]>("/qms/data-integrity"),
  createDataIntegrityReview: (payload: any) =>
    fetchJson<any>("/qms/data-integrity", { method: "POST", body: JSON.stringify(payload) }),

  getSamples: (batchNo?: string, status?: string) => {
    const params = new URLSearchParams();
    if (batchNo) params.append("batch_no", batchNo);
    if (status && status !== "ALL") params.append("status", status);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return fetchJson<any[]>(`/qms/samples${qs}`);
  },
  registerSample: (payload: any) =>
    fetchJson<any>("/qms/samples", { method: "POST", body: JSON.stringify(payload) }),

  getEBMRExecutions: (batchNo?: string) => {
    const qs = batchNo ? `?batch_no=${encodeURIComponent(batchNo)}` : "";
    return fetchJson<any[]>(`/qms/ebmr${qs}`);
  },
  validateEBMRStep: (payload: any) =>
    fetchJson<any>("/qms/ebmr/step-validate", { method: "POST", body: JSON.stringify(payload) }),

  getRegulatoryCommitments: (status?: string) => {
    const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
    return fetchJson<any[]>(`/qms/regulatory-commitments${qs}`);
  },
  createRegulatoryCommitment: (payload: any) =>
    fetchJson<any>("/qms/regulatory-commitments", { method: "POST", body: JSON.stringify(payload) })
,
  // ==========================================
  // RECONFIRMED ANALYTICS PLATFORM ENDPOINTS
  // ==========================================

  uploadSourceQMSPDF: async (formData: FormData) => {
    const response = await fetch(`${API_BASE}/ingestion/upload`, {
      method: "POST",
      headers: { ...getAuthHeaders() },
      body: formData
    });
    if (!response.ok) {
      let detail = "Failed to upload and extract QMS PDF.";
      try {
        const body = await response.json();
        detail = body.detail || detail;
      } catch {}
      throw new Error(detail);
    }
    return response.json();
  },

  getIngestionHistory: (params: Record<string, any> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== "ALL") qs.append(k, String(v));
    });
    const qStr = qs.toString() ? "?" + qs.toString() : "";
    return fetchJson<any[]>("/ingestion/history" + qStr);
  },

  getIngestionDocumentDetail: (docId: string) =>
    fetchJson<any>("/ingestion/documents/" + encodeURIComponent(docId)),

  validateSourceDocument: (docId: string, payload: { status: string; notes?: string }) =>
    fetchJson<any>("/ingestion/documents/" + encodeURIComponent(docId) + "/validate", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getTrackWiseConfig: () => fetchJson<any>("/trackwise/config"),
  testTrackWiseConnection: () => fetchJson<any>("/trackwise/test-connection", { method: "POST" }),
  triggerTrackWiseSync: () => fetchJson<any>("/trackwise/sync", { method: "POST" }),

  getExecutiveAnalyticalSummary: (filters: Record<string, any> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== "ALL") qs.append(k, String(v));
    });
    const qStr = qs.toString() ? "?" + qs.toString() : "";
    return fetchJson<any>("/analytics/executive-summary" + qStr);
  },

  getDeviationStageChronology: (params: { department?: string; sla_days?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.department && params.department !== "ALL") qs.append("department", params.department);
    if (params.sla_days) qs.append("sla_days", String(params.sla_days));
    const qStr = qs.toString() ? "?" + qs.toString() : "";
    return fetchJson<any>("/analytics/deviation-stages" + qStr);
  },

  createBatchVariationDataset: async (formData: FormData) => {
    const response = await fetch(`${API_BASE}/batch-variation/datasets`, {
      method: "POST",
      headers: { ...getAuthHeaders() },
      body: formData
    });
    if (!response.ok) {
      let detail = "Failed to create multi-batch dataset.";
      try {
        const body = await response.json();
        detail = body.detail || detail;
      } catch {}
      throw new Error(detail);
    }
    return response.json();
  },

  listBatchVariationDatasets: (productName?: string) => {
    const qs = productName && productName !== "ALL" ? "?product_name=" + encodeURIComponent(productName) : "";
    return fetchJson<any[]>("/batch-variation/datasets" + qs);
  },

  getBatchComparisonTable: (datasetId: string, parameterName?: string) => {
    const qs = parameterName && parameterName !== "ALL" ? "?parameter_name=" + encodeURIComponent(parameterName) : "";
    return fetchJson<any>("/batch-variation/datasets/" + encodeURIComponent(datasetId) + qs);
  },

  runBatchStatisticalAnalysis: (datasetId: string, parameterName: string) =>
    fetchJson<any>("/batch-variation/datasets/" + encodeURIComponent(datasetId) + "/analyze?parameter_name=" + encodeURIComponent(parameterName), {
      method: "POST"
    }),

  getOOSOOTRecords: (classification?: string) => {
    const qs = classification && classification !== "ALL" ? "?classification=" + encodeURIComponent(classification) : "";
    return fetchJson<any[]>("/analytical-review/records" + qs);
  },

  getAnalyticalReviewAnalytics: (params?: {
    product_name?: string;
    batch_no?: string;
    test_name?: string;
    stability_time_point?: string;
    classification?: string;
    oot_stability_pct_threshold?: number;
    oot_assay_pct_threshold?: number;
    oot_z_threshold?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "" && v !== "ALL") {
          qs.set(k, String(v));
        }
      });
    }
    const qStr = qs.toString();
    return fetchJson<any>("/analytical-review/analytics" + (qStr ? `?${qStr}` : ""));
  },

  uploadAnalyticalReport: async (formData: FormData) => {
    const response = await fetch(`${API_BASE}/analytical-review/upload`, {
      method: "POST",
      headers: { ...getAuthHeaders() },
      body: formData,
    });
    if (!response.ok) {
      let detail = "Failed to upload analytical report.";
      try {
        const body = await response.json();
        detail = body.detail || detail;
      } catch {}
      throw new Error(detail);
    }
    return response.json();
  },

  initiateOOSOOTInvestigation: (payload: Record<string, any>) =>
    fetchJson<any>("/analytical-review/initiate-investigation", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createAIInvestigationSession: async (formData: FormData) => {
    const response = await fetch(`${API_BASE}/ai-investigation/sessions`, {
      method: "POST",
      headers: { ...getAuthHeaders() },
      body: formData
    });
    if (!response.ok) {
      let detail = "Failed to initialize AI Investigation session.";
      try {
        const body = await response.json();
        detail = body.detail || detail;
      } catch {}
      throw new Error(detail);
    }
    return response.json();
  },

  getInvestigationOrigins: () =>
    fetchJson<any>("/ai-investigation/origins"),

  listAIInvestigationSessions: (lifecycleStatus?: string, rootCauseStatus?: string) => {
    const qs = new URLSearchParams();
    if (lifecycleStatus && lifecycleStatus !== "ALL") qs.set("lifecycle_status", lifecycleStatus);
    if (rootCauseStatus && rootCauseStatus !== "ALL") qs.set("root_cause_status", rootCauseStatus);
    const qStr = qs.toString();
    return fetchJson<any[]>("/ai-investigation/sessions" + (qStr ? `?${qStr}` : ""));
  },

  getAIInvestigationSessionDetail: (sessionId: string) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId)),

  updateSixMClassification: (sessionId: string, itemId: string, payload: Record<string, any>) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/six-m/" + encodeURIComponent(itemId), {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  respondToWhyQuestion: (
    sessionId: string,
    payload: {
      turn_number: number;
      response: string;
      evidence?: string;
      branch_id?: string;
      parent_turn_number?: number;
      custom_question?: string;
      conclude_branch?: boolean;
    }
  ) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/why-turn", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  updateHypothesisTest: (sessionId: string, hypId: string, payload: { execution_status: string; actual_outcome?: string }) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/hypotheses/" + encodeURIComponent(hypId), {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  addInvestigationEvidence: (
    sessionId: string,
    payload: { source_origin: string; reference_id: string; title: string; summary: string }
  ) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/evidence", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateInvestigationSLA: (
    sessionId: string,
    payload: { initial_logging_sla_days?: number; investigation_sla_days?: number; reason?: string }
  ) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/sla", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  updateRootCauseStatus: (
    sessionId: string,
    payload: { root_cause_status: string; confirmed_root_cause?: string; conclusion_summary?: string; comments?: string }
  ) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/root-cause-status", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  submitInvestigationForQA: (sessionId: string, payload: { confirmed_root_cause?: string; conclusion_summary?: string }) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/submit-qa", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  reviewAIInvestigation: (sessionId: string, payload: { decision: string; comments: string; root_cause_status?: string }) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/qa-review", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  linkInvestigationToCAPA: (
    sessionId: string,
    payload: {
      existing_capa_id?: string;
      existing_capa_no?: string;
      title?: string;
      category?: string;
      action_plan?: string;
      owner?: string;
      due_days?: number;
      effectiveness_check?: string;
    }
  ) =>
    fetchJson<any>("/ai-investigation/sessions/" + encodeURIComponent(sessionId) + "/link-capa", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getBatchVariationCatalog: (params: {
    product_name?: string;
    dataset_id?: string;
    date_from?: string;
    date_to?: string;
    batch_search?: string;
  } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== "ALL") qs.append(k, String(v));
    });
    const qStr = qs.toString() ? "?" + qs.toString() : "";
    return fetchJson<any>("/batch-variation/catalog" + qStr);
  },

  getBatchVariabilityConfig: (productName?: string) => {
    const qs = productName && productName !== "ALL" ? "?product_name=" + encodeURIComponent(productName) : "";
    return fetchJson<any>("/batch-variation/config" + qs);
  },

  updateBatchVariabilityConfig: (payload: any) =>
    fetchJson<any>("/batch-variation/config", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  listBatchVariabilityRuns: (productName?: string, limit: number = 15) => {
    const qs = new URLSearchParams();
    if (productName && productName !== "ALL") qs.append("product_name", productName);
    qs.append("limit", String(limit));
    return fetchJson<any[]>("/batch-variation/runs?" + qs.toString());
  },

  getBatchVariabilityRunDetail: (runId: string) =>
    fetchJson<any>("/batch-variation/runs/" + encodeURIComponent(runId)),

  seedReferenceBatchVariationDatasets: () =>
    fetchJson<any>("/batch-variation/datasets/seed-reference", { method: "POST" }),

  verifyBMRObservation: (
    observationId: string,
    payload: {
      observed_value?: number;
      unit?: string;
      process_step?: string;
      equipment_id?: string;
      lower_limit?: number;
      upper_limit?: number;
      notes?: string;
    } = {}
  ) =>
    fetchJson<any>("/batch-variation/observations/" + encodeURIComponent(observationId) + "/verify", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  runBatchVariationStatistics: (payload: any) =>
    fetchJson<any>("/batch-variation/analyze-statistics", {
      method: "POST",
      body: JSON.stringify(payload)
    })
,
  // Core QMS AI Foundation Endpoints
  getAIStatus: () => fetchJson<any>("/ai/status"),

  analyzeDeviationsAI: (payload: any = {}) =>
    fetchJson<any>("/ai/deviations/analyze", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  analyzeInvestigationsAI: (payload: any = {}) =>
    fetchJson<any>("/ai/investigations/analyze", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  analyzeCAPAsAI: (payload: any = {}) =>
    fetchJson<any>("/ai/capas/analyze", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  analyzeChangeControlsAI: (payload: any = {}) =>
    fetchJson<any>("/ai/change-controls/analyze", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  getAIAnalysisHistory: (moduleName?: string) => {
    const qs = moduleName ? `?module=${encodeURIComponent(moduleName)}` : "";
    return fetchJson<any[]>(`/ai/analyses${qs}`);
  }
};
