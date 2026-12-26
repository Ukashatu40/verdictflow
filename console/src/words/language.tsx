import { createContext, use, useState, type ReactNode } from 'react';

export type Language = 'en' | 'ha' | 'pcm';

export const LANGUAGES: readonly { id: Language; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'ha', name: 'Hausa' },
  { id: 'pcm', name: 'Pidgin' },
];

const LanguageContext = createContext<{ language: Language; choose: (language: Language) => void }>({ language: 'en', choose: () => undefined });

function stored(): Language {
  try {
    const value = localStorage.getItem('language');
    return LANGUAGES.find((l) => l.id === value)?.id ?? 'en';
  } catch {
    return 'en'; // storage is blocked
  }
}

/** The language of the stories and of the messages to customers. The console itself is in English. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(stored);
  const choose = (next: Language) => {
    setLanguage(next);
    try {
      localStorage.setItem('language', next);
    } catch {
      // storage is blocked: the choice lasts until the page is closed
    }
  };
  return <LanguageContext value={{ language, choose }}>{children}</LanguageContext>;
}

export const useLanguage = () => use(LanguageContext);
