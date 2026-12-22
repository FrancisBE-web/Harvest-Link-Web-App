const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD
    ? "https://harvest-link-api.onrender.com"
    : "http://localhost:5000")
).replace(/\/$/, "");

const SESSION_KEY = "harvestlink-session";

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function toInternationalPhoneNumber(countryCode, localNumber) {
  const countryDigits = String(countryCode || "").replace(/\D/g, "");
  let nationalDigits = String(localNumber || "").replace(/\D/g, "");

  if (nationalDigits.startsWith("0")) nationalDigits = nationalDigits.slice(1);
  if (!countryDigits || nationalDigits.length < 7) {
    throw new ApiError("Enter a valid phone number.", 400);
  }

  return `+${countryDigits}${nationalDigits}`;
}

export function getStoredSession() {
  try {
    const value = localStorage.getItem(SESSION_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function normalizeUser(user) {
  if (!user) return user;
  return {
    ...user,
    name: user.fullName || user.name || "",
    business: user.businessName || user.business || "",
    phone: user.phoneNumber || user.phone || "",
    zone: user.zone?.name || user.zone || "",
  };
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

async function request(path, { auth = false, body, headers = {}, ...init } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");

  if (body !== undefined) requestHeaders.set("Content-Type", "application/json");

  if (auth) {
    const token = getStoredSession()?.token;
    if (!token) throw new ApiError("Please sign in to continue.", 401);
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: requestHeaders,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError("Could not reach HarvestLink. Check the API URL and connection.");
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success === false) {
    const message = payload?.message || `HarvestLink returned an error (${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return payload;
}

function queryString(values = {}) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });
  const result = query.toString();
  return result ? `?${result}` : "";
}

export async function getHealth() {
  return request("/api/health");
}

export const authApi = {
  async register(details) {
    const result = await request("/api/auth/register", {
      method: "POST",
      body: {
        fullName: details.fullName,
        businessName: details.businessName,
        phoneNumber: details.phoneNumber,
        password: details.password,
        role: details.role,
        ...(details.zoneId ? { zoneId: details.zoneId } : {}),
      },
    });
    return result.data?.user;
  },

  async login(credentials) {
    const result = await request("/api/auth/login", {
      method: "POST",
      body: credentials,
    });
    const responseSession = result.data;
    if (!responseSession?.token || !responseSession?.user) {
      throw new ApiError("The login response did not include a user and access token.");
    }
    const session = { ...responseSession, user: normalizeUser(responseSession.user) };
    saveSession(session);
    return session;
  },

  async logout() {
    try {
      await request("/api/auth/logout", { method: "POST", auth: true });
    } finally {
      clearSession();
    }
  },

  async me() {
    const result = await request("/api/users/me", { auth: true });
    return normalizeUser(result.data?.user);
  },

  async requestVerification({ phoneNumber, code }) {
    return request("/api/auth/verify-phone", {
      method: "POST",
      body: { phoneNumber, code },
    });
  },

  async resendVerification({ phoneNumber }) {
    return request("/api/auth/resend-otp", {
      method: "POST",
      body: { phoneNumber },
    });
  },

  async requestPasswordReset({ phoneNumber }) {
    return request("/api/auth/forgot-password", {
      method: "POST",
      body: { phoneNumber },
    });
  },

  async verifyPasswordReset({ phoneNumber, code }) {
    const result = await request("/api/auth/verify-reset-otp", {
      method: "POST",
      body: { phoneNumber, code },
    });
    return result.data;
  },

  async resetPassword({ phoneNumber, resetToken, password }) {
    return request("/api/auth/reset-password", {
      method: "POST",
      body: { phoneNumber, resetToken, password },
    });
  },

  async acceptCoordinatorInvite(details) {
    const result = await request("/api/auth/accept-invite", {
      method: "POST",
      body: {
        token: details.token,
        fullName: details.fullName,
        businessName: details.businessName || null,
        password: details.password,
        zoneId: details.zoneId || null,
      },
    });
    return result.data?.user;
  },
};

export const locationApi = {
  async listZones() {
    const result = await request("/api/zones");
    return result.data?.zones || [];
  },
};

export const harvestApi = {
  async browse(filters = {}) {
    const result = await request(`/api/batches${queryString(filters)}`);
    return Array.isArray(result.data) ? result.data : result.data?.batches || [];
  },

  async getBatch(batchId) {
    const result = await request(`/api/batches/${encodeURIComponent(batchId)}`);
    return result.data?.batch || result.data;
  },

  async reserve({ batchId, quantity }) {
    const result = await request(`/api/batches/${encodeURIComponent(batchId)}/reservations`, {
      method: "POST",
      auth: true,
      body: { quantity },
    });
    return result.data;
  },

  async listReservations() {
    const result = await request("/api/reservations/me", { auth: true });
    return result.data || [];
  },

  async resolveUnfilledReservation({ reservationId, choice }) {
    if (!reservationId) throw new ApiError("The reservation ID is missing.");
    const action = choice === "next" ? "rollover" : "release";
    const result = await request(
      `/api/reservations/${encodeURIComponent(reservationId)}/${action}`,
      { method: "POST", auth: true },
    );
    return result.data;
  },

  async confirmReceipt(orderId) {
    const result = await request(
      `/api/orders/${encodeURIComponent(orderId)}/confirm-receipt`,
      { method: "POST", auth: true },
    );
    return result.data;
  },

  async reportIssue(orderId, details) {
    const result = await request(`/api/orders/${encodeURIComponent(orderId)}/issues`, {
      method: "POST",
      auth: true,
      body: details,
    });
    return result.data;
  },

  async createListing(details) {
    const result = await request("/api/produce", {
      method: "POST",
      auth: true,
      body: details,
    });
    return result.data?.listing || result.data;
  },

  async createBatch(listingId, details) {
    const result = await request(`/api/${encodeURIComponent(listingId)}/batches`, {
      method: "POST",
      auth: true,
      body: details,
    });
    return result.data;
  },

  async listSupplierBatches() {
    const result = await request("/api/supplier/batches", { auth: true });
    return result.data || [];
  },

  async listOrders(filters = {}) {
    const result = await request(`/api/orders/me${queryString(filters)}`, { auth: true });
    return { orders: result.data || [], pagination: result.pagination || null };
  },
};

export const coordinatorApi = {
  async dashboard() {
    const result = await request("/api/coordinator/dashboard", { auth: true });
    return result.data;
  },
  async batches(filters = {}) {
    const result = await request(`/api/coordinator/batches${queryString(filters)}`, {
      auth: true,
    });
    return result.data || [];
  },
  async updateBatchStatus(batchId, details) {
    const result = await request(
      `/api/coordinator/batches/${encodeURIComponent(batchId)}/status`,
      { method: "PATCH", auth: true, body: details },
    );
    return result.data;
  },
  async issues(filters = {}) {
    const result = await request(`/api/coordinator/issues${queryString(filters)}`, {
      auth: true,
    });
    return result.data || [];
  },
  async updateIssue(issueId, details) {
    const result = await request(`/api/coordinator/issues/${encodeURIComponent(issueId)}`, {
      method: "PATCH",
      auth: true,
      body: details,
    });
    return result.data;
  },
};
