// Language Switcher — Mantine Select dropdown in the header
import { Select } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LOCALES, LOCALE_LABELS, type SupportedLocale } from '@qms/i18n';

const localeData = SUPPORTED_LOCALES.map((lng) => ({
  value: lng,
  label: LOCALE_LABELS[lng],
}));

export function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const handleChange = (value: string | null) => {
    if (value && SUPPORTED_LOCALES.includes(value as SupportedLocale)) {
      i18n.changeLanguage(value);
      // LanguageDetector will persist to localStorage/cookie via its cache config
    }
  };

  return (
    <Select
      size="xs"
      data={localeData}
      value={i18n.language?.split('-')[0] || 'en'}
      onChange={handleChange}
      style={{ width: 130 }}
      aria-label="Language"
    />
  );
}
