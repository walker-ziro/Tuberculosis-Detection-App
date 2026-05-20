import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const API_KEY_STORAGE = "tb_dss_api_key";
let memoryApiKey: string | null = null;

export async function getApiKey() {
  if (Platform.OS === "web") {
    return getWebValue(API_KEY_STORAGE);
  }
  return SecureStore.getItemAsync(API_KEY_STORAGE);
}

export async function setApiKey(value: string) {
  if (Platform.OS === "web") {
    setWebValue(API_KEY_STORAGE, value);
    return;
  }

  if (!value) {
    await SecureStore.deleteItemAsync(API_KEY_STORAGE);
    return;
  }
  await SecureStore.setItemAsync(API_KEY_STORAGE, value);
}

function getWebValue(key: string) {
  try {
    return globalThis.localStorage?.getItem(key) ?? memoryApiKey;
  } catch {
    return memoryApiKey;
  }
}

function setWebValue(key: string, value: string) {
  memoryApiKey = value || null;
  try {
    if (!value) {
      globalThis.localStorage?.removeItem(key);
      return;
    }
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // In private browsing or locked-down webviews, memory storage keeps the session working.
  }
}
