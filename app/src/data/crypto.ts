import * as SecureStore from "expo-secure-store";
import CryptoJS from "crypto-js";
import { Platform } from "react-native";

const KEY_NAME = "tb_dss_encryption_key";
let memoryKey: string | null = null;

async function getEncryptionKey() {
  if (Platform.OS === "web") {
    const storedKey = getWebValue(KEY_NAME);
    if (storedKey) {
      return storedKey;
    }
    const nextKey = CryptoJS.lib.WordArray.random(32).toString();
    setWebValue(KEY_NAME, nextKey);
    return nextKey;
  }

  const storedKey = await SecureStore.getItemAsync(KEY_NAME);
  if (storedKey) {
    return storedKey;
  }
  const nextKey = CryptoJS.lib.WordArray.random(32).toString();
  await SecureStore.setItemAsync(KEY_NAME, nextKey);
  return nextKey;
}

export async function encryptField(value: string) {
  if (!value) {
    return "";
  }
  const key = await getEncryptionKey();
  return CryptoJS.AES.encrypt(value, key).toString();
}

export async function decryptField(value: string) {
  if (!value) {
    return "";
  }
  const key = await getEncryptionKey();
  const bytes = CryptoJS.AES.decrypt(value, key);
  return bytes.toString(CryptoJS.enc.Utf8) || "";
}

function getWebValue(key: string) {
  try {
    return globalThis.localStorage?.getItem(key) ?? memoryKey;
  } catch {
    return memoryKey;
  }
}

function setWebValue(key: string, value: string) {
  memoryKey = value;
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // In private browsing or locked-down webviews, memory storage keeps the session working.
  }
}
