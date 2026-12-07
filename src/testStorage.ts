// In-memory stand-in for ./storage, used by tests: jest.mock("./storage", () => require("./testStorage")).
const data = new Map<string, string>();
export const store = data;
export const getItem = async (k: string) => data.get(k) ?? null;
export const setItem = async (k: string, v: string) => void data.set(k, v);
export const removeItem = async (k: string) => void data.delete(k);
export const getSecret = getItem;
export const setSecret = setItem;
export const removeSecret = removeItem;
