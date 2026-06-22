// Files API — multipart uploads, downloads, deletion
// Uses ofetch for consistent error handling and retry on transient failures
import { ofetch } from './client.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const filesApi = {
  upload: async (file: File, documentId?: string, description?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (documentId) formData.append('documentId', documentId);
    if (description) formData.append('description', description);

    // CSRF token from cookie (double-submit pattern)
    const csrfMatch = document.cookie.match(/__Host-csrf=([^;]+)/);
    const headers: Record<string, string> = {};
    if (csrfMatch) {
      headers['x-csrf-token'] = decodeURIComponent(csrfMatch[1]);
    }

    // Use ofetch for consistent error handling + retry
    // ofetch handles JSON parsing, error throwing, and retry automatically
    return ofetch('/api/v1/files/upload', {
      baseURL: API_URL,
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
      // No retry on file uploads (not idempotent)
      retry: 0,
      // Longer timeout for large files
      timeout: 120_000,
    });
  },

  getDownloadUrl: (id: string) => {
    return `${API_URL}/api/v1/files/${id}/download`;
  },

  delete: async (id: string) => {
    const csrfMatch = document.cookie.match(/__Host-csrf=([^;]+)/);
    const headers: Record<string, string> = {};
    if (csrfMatch) {
      headers['x-csrf-token'] = decodeURIComponent(csrfMatch[1]);
    }

    return ofetch(`/api/v1/files/${id}`, {
      baseURL: API_URL,
      method: 'DELETE',
      headers,
      credentials: 'include',
      retry: 0, // No retry on DELETE
    });
  },
};
