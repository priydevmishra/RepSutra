import type { AppVersion } from '@repsutra/shared/schemas';
import { env, APP_VERSION_CODE } from './env.ts';

const KEY = 'repsutra-update-check';

/** At most once a day (unless forced): returns the newer version if one is available. */
export async function checkForUpdate(force = false): Promise<AppVersion | null> {
  const last = Number(localStorage.getItem(KEY) ?? 0);
  if (!force && Date.now() - last < 24 * 3_600_000) {
    const cached = localStorage.getItem(`${KEY}-result`);
    return cached ? (JSON.parse(cached) as AppVersion) : null;
  }
  try {
    const res = await fetch(`${env.apiUrl}/v1/app/version`);
    if (!res.ok) return null;
    const v = (await res.json()) as AppVersion;
    localStorage.setItem(KEY, String(Date.now()));
    const newer = v.versionCode > APP_VERSION_CODE && v.apkUrl ? v : null;
    if (newer) localStorage.setItem(`${KEY}-result`, JSON.stringify(newer));
    else localStorage.removeItem(`${KEY}-result`);
    return newer;
  } catch {
    return null;
  }
}
