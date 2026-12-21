/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WARGAMING_APPLICATION_ID?: string
  readonly VITE_WARGAMING_API_ENDPOINT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
