// -------------------------------------------------
// Shared API client & secure PDF opener
// -------------------------------------------------

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export function getAuthToken() {
  return localStorage.getItem("token");
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export async function apiFetch(endpoint, options = {}) {
  const token = getAuthToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

export async function authRequest(endpoint, formData) {
  return apiFetch(`/auth/${endpoint}`, {
    method: "POST",
    body: JSON.stringify(formData),
  });
}

/**
 * Verifies entitlement via /api/materials/:id/access and returns
 * a safe URL (either a Blob URL fetched with Bearer token for local files,
 * or the external PDF URL).
 */
export async function fetchAuthorizedPdfUrl(materialId) {
  const data = await apiFetch(`/materials/${materialId}/access`);
  const mat = data.material;

  if (!mat?.pdfUrl) {
    throw new Error("PDF is not available for this material");
  }

  if (mat.isLocalFile || mat.pdfUrl.startsWith("/api/")) {
    const token = getAuthToken();
    const originBase = API_BASE_URL.replace(/\/api\/?$/, "");
    const fileRes = await fetch(`${originBase}${mat.pdfUrl}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!fileRes.ok) {
      const errData = await fileRes.json().catch(() => ({}));
      throw new Error(errData.message || "Unable to load protected PDF");
    }

    const blob = await fileRes.blob();
    return {
      url: URL.createObjectURL(blob),
      isBlob: true,
      title: mat.title,
    };
  }

  return {
    url: mat.pdfUrl,
    isBlob: false,
    title: mat.title,
  };
}
