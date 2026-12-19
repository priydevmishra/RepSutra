export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  apiUrl: ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, ''),
  assetBaseUrl: ((import.meta.env.VITE_ASSET_BASE_URL as string | undefined) ?? '').replace(
    /\/$/,
    '',
  ),
};
export const isConfigured = () => !!(env.supabaseUrl && env.supabaseAnonKey && env.apiUrl);

declare const __APP_VERSION__: string;
declare const __APP_VERSION_CODE__: number;
export const APP_VERSION = __APP_VERSION__;
export const APP_VERSION_CODE = __APP_VERSION_CODE__;

export const assetUrl = (path: string) =>
  /^https?:/.test(path) ? path : `${env.assetBaseUrl}/${path.replace(/^\//, '')}`;
