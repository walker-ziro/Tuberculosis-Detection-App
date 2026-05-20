import { getApiKey } from "./secure";
import {
  getMetaValue,
  listPendingScreenings,
  setMetaValue,
  upsertScreeningsFromServer,
  updateScreeningSyncStatus,
} from "./db";

const SYNC_RETRIES = 3;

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
  return (await getMetaValue("serverUrl")) ?? "";
}

export async function setServerUrl(url: string) {
  await setMetaValue("serverUrl", url.trim());
}

export async function getLastSyncAt() {
  return (await getMetaValue("lastSyncAt")) ?? "";
}

export async function runSync() {
  const serverUrl = (await getServerUrl()).trim();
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
  return { ok: true, pushed, pulled };
}
