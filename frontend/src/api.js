const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000"
).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function getHealth() {
  return request("/api/health", { capability: "The HarvestLink service" });
}

async function request(path, { capability = "The requested service", ...init } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new ApiError(`${capability} could not be reached.`, 0);
  }

  if (!response.ok) {
    throw new ApiError(`${capability} could not be reached.`, response.status);
  }

  return response.json();
}

export function missingBackendCapability(capability) {
  return new ApiError(
    `${capability} is not available yet. The backend currently exposes only its health check.`,
    501,
  );
}

// Auth and domain requests are intentionally not guessed. Add them when the backend
// publishes its routes, payloads, and session contract.
export const authApi = {
  login: async () => {
    throw missingBackendCapability("Sign in");
  },
  register: async () => {
    throw missingBackendCapability("Account creation");
  },
  requestVerification: async () => {
    throw missingBackendCapability("Phone verification");
  },
  requestPasswordReset: async () => {
    throw missingBackendCapability("Password recovery");
  },
  resetPassword: async () => {
    throw missingBackendCapability("Password reset");
  },
  acceptCoordinatorInvite: async () => {
    throw missingBackendCapability("Coordinator invite acceptance");
  },
};

export const harvestApi = {
  browse: async () => {
    throw missingBackendCapability("Live marketplace data");
  },
  reserve: async () => {
    throw missingBackendCapability("Reservations");
  },
  resolveUnfilledReservation: async () => {
    throw missingBackendCapability("Batch rollover and reservation release");
  },
  confirmReceipt: async () => {
    throw missingBackendCapability("Delivery receipt confirmation");
  },
  createListing: async () => {
    throw missingBackendCapability("Produce listings");
  },
};

// The Zone model exists, but no route currently exposes available zones.
// Keep the capability at this service boundary until the backend publishes its contract.
export const locationApi = {
  listZones: async () => {
    throw missingBackendCapability("Delivery location lookup");
  },
};
