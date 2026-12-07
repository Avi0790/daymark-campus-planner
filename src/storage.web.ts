// Browser storage. The web build keeps everything, including the login token, in localStorage.
const k = (key: string) => "daymark-" + key;

export async function getItem(key: string) {
  try {
    return localStorage.getItem(k(key));
  } catch {
    return null;
  }
}
export async function setItem(key: string, value: string) {
  localStorage.setItem(k(key), value);
}
export async function removeItem(key: string) {
  try {
    localStorage.removeItem(k(key));
  } catch {}
}
export const getSecret = getItem;
export const setSecret = setItem;
export const removeSecret = removeItem;
