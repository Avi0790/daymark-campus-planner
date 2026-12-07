// Device storage on iOS/Android. Login tokens go in the secure keychain/keystore;
// everything else (cached agenda, offline edits, settings) in small JSON files.
import * as SecureStore from "expo-secure-store";
import { File, Paths } from "expo-file-system";

const fileFor = (key: string) => new File(Paths.document, `daymark-${key.replace(/[^a-z0-9-]/gi, "_")}.json`);

export async function getItem(key: string): Promise<string | null> {
  try {
    const file = fileFor(key);
    return file.exists ? await file.text() : null;
  } catch {
    return null;
  }
}

export async function setItem(key: string, value: string) {
  fileFor(key).write(value);
}

export async function removeItem(key: string) {
  const file = fileFor(key);
  if (file.exists) file.delete();
}

export const getSecret = (key: string) => SecureStore.getItemAsync(key);
export const setSecret = (key: string, value: string) => SecureStore.setItemAsync(key, value);
export const removeSecret = (key: string) => SecureStore.deleteItemAsync(key);
