type Listener = (token: string | null) => void;

let accessToken: string | null = null;
let expiresAt = 0;
const listeners = new Set<Listener>();

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },
  set(token: string, expiresInSeconds: number): void {
    accessToken = token;
    expiresAt = Date.now() + expiresInSeconds * 1000;
    listeners.forEach((l) => l(token));
  },
  clear(): void {
    if (accessToken === null) return;
    accessToken = null;
    expiresAt = 0;
    listeners.forEach((l) => l(null));
  },
  expiresWithin(ms: number): boolean {
    return accessToken !== null && expiresAt - Date.now() < ms;
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
