import { getApiKey } from "./secure";
import {
  getMetaValue,
  listPendingScreenings,
  setMetaValue,
  upsertScreeningsFromServer,
  updateScreeningSyncStatus,
} from "./db";

const SYNC_RETRIES = 3;
const DEFAULT_SERVER_URL = process.env.EXPO_PUBLIC_SYNC_SERVER_URL?.trim() || "";
const FALLBACK_SERVER_URLS = ["http://192.168.18.14:4000", "http://localhost:4000"];
let autoSyncPromise: ReturnType<typeof runSync> | null = null;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetries<T>(fn: () => Promise<T>, retries = SYNC_RETRIES) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await sleep(1000 * attempt);
      }
    }
  }
  throw lastError;
}

export async function getServerUrl() {
  return (await getMetaValue("serverUrl")) || DEFAULT_SERVER_URL || getWebServerUrl() || FALLBACK_SERVER_URLS[0];
}

export async function setServerUrl(url: string) {
  await setMetaValue("serverUrl", url.trim());
}

export async function getLastSyncAt() {
  return (await getMetaValue("lastSyncAt")) ?? "";
}

export async function runSync() {
  const serverUrl = await resolveServerUrl();
  if (!serverUrl) {
    return { ok: false, message: "Server URL is not configured." };
  }

  const apiKey = await getApiKey();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers["x-api-key"] = apiKey;
  }

  const pending = await listPendingScreenings();
  let pushed = 0;

  if (pending.length > 0) {
    try {
      await withRetries(async () => {
        const response = await fetch(`${serverUrl}/screenings`, {
          method: "POST",
          headers,
          body: JSON.stringify(pending),
        });
        if (!response.ok) {
          throw new Error("Sync push failed");
        }
      });
      pushed = pending.length;
      await updateScreeningSyncStatus(
        pending.map((item) => item.clientId),
        "synced"
      );
    } catch (error) {
      await updateScreeningSyncStatus(
        pending.map((item) => item.clientId),
        "failed"
      );
      return { ok: false, message: "Unable to push pending records." };
    }
  }

  const lastSyncAt = await getLastSyncAt();
  let pulled = 0;

  try {
    const response = await withRetries(async () => {
      const url = lastSyncAt
        ? `${serverUrl}/screenings?since=${encodeURIComponent(lastSyncAt)}`
        : `${serverUrl}/screenings`;
      const res = await fetch(url, { headers });
      if (!res.ok) {
        throw new Error("Sync pull failed");
      }
      return res;
    });

    const payload = (await response.json()) as { data?: unknown[] };
    const rows = Array.isArray(payload.data) ? payload.data : [];
    if (rows.length > 0) {
      await upsertScreeningsFromServer(rows);
      pulled = rows.length;
    }
  } catch {
    return { ok: false, message: "Unable to pull latest records." };
  }

  await setMetaValue("lastSyncAt", new Date().toISOString());
  await setMetaValue("lastSyncError", "");
  return { ok: true, pushed, pulled };
}

export function requestAutoSync() {
  if (!autoSyncPromise) {
    autoSyncPromise = runSync().finally(() => {
      autoSyncPromise = null;
    });
  }
  autoSyncPromise.catch(() => {
    // Automatic sync should never interrupt screening workflows.
  });
  return autoSyncPromise;
}

async function resolveServerUrl() {
  const storedUrl = ((await getMetaValue("serverUrl")) || "").trim();
  const candidates = uniqueValues([
    storedUrl,
    DEFAULT_SERVER_URL,
    getWebServerUrl(),
    ...FALLBACK_SERVER_URLS,
  ]).filter(Boolean);

  for (const candidate of candidates) {
    if (await canReachServer(candidate)) {
      if (candidate !== storedUrl) {
        await setServerUrl(candidate);
      }
      return candidate;
    }
  }

  await setMetaValue("lastSyncError", "No sync server could be reached.");
  return storedUrl || candidates[0] || "";
}

async function canReachServer(serverUrl: string) {
  try {
    const response = await fetchWithTimeout(`${serverUrl}/health`, { method: "GET" }, 4000);
    return response.ok;
  } catch {
    return false;
  }
}

function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
}

function getWebServerUrl() {
  const location = globalThis.location;
  if (!location?.hostname) {
    return "";
  }
  return `${location.protocol}//${location.hostname}:4000`;
}

function uniqueValues(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}
