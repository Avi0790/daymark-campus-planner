/// <reference types="vite/client" />

/** True when the app runs its own API in the browser (vite --mode demo, and in tests). */
declare const __DEMO__: boolean;

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
}
