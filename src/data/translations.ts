export type Language = 'EN' | 'VI' | 'ZH';

interface TranslationDictionary {
  appName: string;
  languageLabel: string;
}

export const translations: Record<Language, TranslationDictionary> = {
  EN: {
    appName: 'Vyrith Studio',
    languageLabel: 'Language',
  },
  VI: {
    appName: 'Vyrith Studio',
    languageLabel: 'Ngôn ngữ',
  },
  ZH: {
    appName: 'Vyrith Studio',
    languageLabel: '语言',
  },
};
