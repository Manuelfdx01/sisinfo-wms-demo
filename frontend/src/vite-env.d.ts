/// <reference types="vite/client" />

declare module '@types' {
  export * from './types';
}

declare module '@components/*' {
  export * from './components/*';
}

declare module '@pages/*' {
  export * from './pages/*';
}

declare module '@hooks/*' {
  export * from './hooks/*';
}

declare module '@context/*' {
  export * from './context/*';
}

declare module '@services/*' {
  export * from './services/*';
}

declare module '@utils/*' {
  export * from './utils/*';
}

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_WS_URL: string;
  readonly VITE_APP_VERSION: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}