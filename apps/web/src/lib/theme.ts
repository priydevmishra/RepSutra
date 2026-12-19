export type Theme = 'system' | 'light' | 'dark';
const KEY = 'repsutra-theme';

export const getTheme = (): Theme => (localStorage.getItem(KEY) as Theme | null) ?? 'system';
export function applyTheme(t: Theme = getTheme()): void {
  if (t === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
}
export function setTheme(t: Theme): void {
  localStorage.setItem(KEY, t);
  applyTheme(t);
}
