// Auth hook — reads user from /auth/me endpoint, not localStorage
// Fixes: P0-1.5 (JWT no longer in localStorage)
// i18n: Error codes from API are translated via errors namespace
import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { client } from '../api/client.js';
import { getLocalizedErrorMessage } from '../api/errors.js';

interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  department?: string;
  jobTitle?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  login: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: userData, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      try {
        const res = await client.api.v1.auth.me.$get();
        const result = await res.json();
        if (result.success) {
          return (result as any).data.user as AuthUser;
        }
        return null;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const res = await client.api.v1.auth.login.$post({
        json: { email, password },
      });
      const result = await res.json();
      if (!result.success) {
        // Translate error code from API response
        const error = (result as any).error;
        throw new Error(getLocalizedErrorMessage({ data: { error } }));
      }
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await client.api.v1.auth.logout.$post();
    },
    onSuccess: () => {
      queryClient.clear();
    },
  });

  const value: AuthContextValue = {
    user: userData || null,
    isLoading,
    isAuthenticated: !!userData,
    login: async (email, password) => {
      await loginMutation.mutateAsync({ email, password });
    },
    logout: async () => {
      await logoutMutation.mutateAsync();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
