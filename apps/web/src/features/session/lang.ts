import { useState } from 'react';
import type { Lang } from './guide.ts';

const KEY = 'repsutra-guide-lang';

/** English/Hindi choice for exercise steps, remembered on this device. */
export function useGuideLang() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en'));
  return [
    lang,
    (l: Lang) => {
      localStorage.setItem(KEY, l);
      setLang(l);
    },
  ] as const;
}
