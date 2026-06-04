import * as SecureStore from "expo-secure-store";
import * as ExpoCrypto from "expo-crypto";
import CryptoJS from "crypto-js";
import { Platform } from "react-native";

const KEY_NAME = "tb_dss_encryption_key";
const ENCRYPTION_PREFIX = "v2";
let memoryKey: string | null = null;

async function getEncryptionKey() {
  if (Platform.OS === "web") {
    const storedKey = getWebValue(KEY_NAME);
    if (storedKey) {
      return storedKey;
    }
    const nextKey = await createEncryptionKey();
    setWebValue(KEY_NAME, nextKey);
    return nextKey;
  }

  const storedKey = await SecureStore.getItemAsync(KEY_NAME);
  if (storedKey) {
    return storedKey;
  }
  const nextKey = await createEncryptionKey();
  await SecureStore.setItemAsync(KEY_NAME, nextKey);
  return nextKey;
}

export async function encryptField(value: string) {
  if (!value) {
    return "";
  }
  const key = await getEncryptionKey();
  const ivHex = await createRandomHex(16);
  const encrypted = CryptoJS.AES.encrypt(value, CryptoJS.enc.Hex.parse(key), {
    iv: CryptoJS.enc.Hex.parse(ivHex),
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });
  return `${ENCRYPTION_PREFIX}:${ivHex}:${encrypted.ciphertext.toString(CryptoJS.enc.Base64)}`;
}

export async function decryptField(value: string) {
  if (!value) {
    return "";
  }
  const key = await getEncryptionKey();
  if (value.startsWith(`${ENCRYPTION_PREFIX}:`)) {
    const [, ivHex, ciphertext] = value.split(":");
    if (!ivHex || !ciphertext) {
      return "";
    }
    try {
      const bytes = CryptoJS.AES.decrypt(
        { ciphertext: CryptoJS.enc.Base64.parse(ciphertext) } as CryptoJS.lib.CipherParams,
        CryptoJS.enc.Hex.parse(key),
        {
          iv: CryptoJS.enc.Hex.parse(ivHex),
          mode: CryptoJS.mode.CBC,
          padding: CryptoJS.pad.Pkcs7,
        }
      );
      return bytes.toString(CryptoJS.enc.Utf8) || "";
    } catch {
      return "";
    }
  }

  try {
    const bytes = CryptoJS.AES.decrypt(value, key);
    return bytes.toString(CryptoJS.enc.Utf8) || "";
  } catch {
    return "";
  }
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

async function createEncryptionKey() {
  return createRandomHex(32);
}

async function createRandomHex(byteCount: number) {
  const bytes = await ExpoCrypto.getRandomBytesAsync(byteCount);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
