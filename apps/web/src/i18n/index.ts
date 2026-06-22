// Frontend i18n — react-i18next configuration
// Loads translations from the shared @qms/i18n package at build time
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Import all translation files via the workspace package
// @qms/i18n is a workspace dependency — Vite resolves it through node_modules symlink
import enCommon from '@qms/i18n/locales/en/common.json';
import enAuth from '@qms/i18n/locales/en/auth.json';
import enDocuments from '@qms/i18n/locales/en/documents.json';
import enProjects from '@qms/i18n/locales/en/projects.json';
import enTasks from '@qms/i18n/locales/en/tasks.json';
import enQuality from '@qms/i18n/locales/en/quality.json';
import enTraining from '@qms/i18n/locales/en/training.json';
import enKnowledge from '@qms/i18n/locales/en/knowledge.json';
import enWorkflows from '@qms/i18n/locales/en/workflows.json';
import enNotifications from '@qms/i18n/locales/en/notifications.json';
import enAudit from '@qms/i18n/locales/en/audit.json';
import enErrors from '@qms/i18n/locales/en/errors.json';

import viCommon from '@qms/i18n/locales/vi/common.json';
import viAuth from '@qms/i18n/locales/vi/auth.json';
import viDocuments from '@qms/i18n/locales/vi/documents.json';
import viProjects from '@qms/i18n/locales/vi/projects.json';
import viTasks from '@qms/i18n/locales/vi/tasks.json';
import viQuality from '@qms/i18n/locales/vi/quality.json';
import viTraining from '@qms/i18n/locales/vi/training.json';
import viKnowledge from '@qms/i18n/locales/vi/knowledge.json';
import viWorkflows from '@qms/i18n/locales/vi/workflows.json';
import viNotifications from '@qms/i18n/locales/vi/notifications.json';
import viAudit from '@qms/i18n/locales/vi/audit.json';
import viErrors from '@qms/i18n/locales/vi/errors.json';

import jaCommon from '@qms/i18n/locales/ja/common.json';
import jaAuth from '@qms/i18n/locales/ja/auth.json';
import jaDocuments from '@qms/i18n/locales/ja/documents.json';
import jaProjects from '@qms/i18n/locales/ja/projects.json';
import jaTasks from '@qms/i18n/locales/ja/tasks.json';
import jaQuality from '@qms/i18n/locales/ja/quality.json';
import jaTraining from '@qms/i18n/locales/ja/training.json';
import jaKnowledge from '@qms/i18n/locales/ja/knowledge.json';
import jaWorkflows from '@qms/i18n/locales/ja/workflows.json';
import jaNotifications from '@qms/i18n/locales/ja/notifications.json';
import jaAudit from '@qms/i18n/locales/ja/audit.json';
import jaErrors from '@qms/i18n/locales/ja/errors.json';

import deCommon from '@qms/i18n/locales/de/common.json';
import deAuth from '@qms/i18n/locales/de/auth.json';
import deDocuments from '@qms/i18n/locales/de/documents.json';
import deProjects from '@qms/i18n/locales/de/projects.json';
import deTasks from '@qms/i18n/locales/de/tasks.json';
import deQuality from '@qms/i18n/locales/de/quality.json';
import deTraining from '@qms/i18n/locales/de/training.json';
import deKnowledge from '@qms/i18n/locales/de/knowledge.json';
import deWorkflows from '@qms/i18n/locales/de/workflows.json';
import deNotifications from '@qms/i18n/locales/de/notifications.json';
import deAudit from '@qms/i18n/locales/de/audit.json';
import deErrors from '@qms/i18n/locales/de/errors.json';

const resources = {
  en: {
    common: enCommon,
    auth: enAuth,
    documents: enDocuments,
    projects: enProjects,
    tasks: enTasks,
    quality: enQuality,
    training: enTraining,
    knowledge: enKnowledge,
    workflows: enWorkflows,
    notifications: enNotifications,
    audit: enAudit,
    errors: enErrors,
  },
  vi: {
    common: viCommon,
    auth: viAuth,
    documents: viDocuments,
    projects: viProjects,
    tasks: viTasks,
    quality: viQuality,
    training: viTraining,
    knowledge: viKnowledge,
    workflows: viWorkflows,
    notifications: viNotifications,
    audit: viAudit,
    errors: viErrors,
  },
  ja: {
    common: jaCommon,
    auth: jaAuth,
    documents: jaDocuments,
    projects: jaProjects,
    tasks: jaTasks,
    quality: jaQuality,
    training: jaTraining,
    knowledge: jaKnowledge,
    workflows: jaWorkflows,
    notifications: jaNotifications,
    audit: jaAudit,
    errors: jaErrors,
  },
  de: {
    common: deCommon,
    auth: deAuth,
    documents: deDocuments,
    projects: deProjects,
    tasks: deTasks,
    quality: deQuality,
    training: deTraining,
    knowledge: deKnowledge,
    workflows: deWorkflows,
    notifications: deNotifications,
    audit: deAudit,
    errors: deErrors,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    supportedLngs: ['en', 'vi', 'ja', 'de'],

    ns: [
      'common', 'auth', 'documents', 'projects', 'tasks',
      'quality', 'training', 'knowledge', 'workflows',
      'notifications', 'audit', 'errors',
    ],
    defaultNS: 'common',

    interpolation: {
      escapeValue: false, // React already escapes
    },

    detection: {
      // Check: localStorage → cookie → navigator → htmlTag
      order: ['localStorage', 'cookie', 'navigator'],
      lookupLocalStorage: 'qms-locale',
      lookupCookie: 'qms-locale',
      cache: ['localStorage', 'cookie'],
      cookieMinutes: 60 * 24 * 365, // 1 year
    },

    react: {
      useSuspense: true,
    },
  });

export default i18n;
