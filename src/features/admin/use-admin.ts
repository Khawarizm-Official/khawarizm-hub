import { createContext, useContext, type ReactNode } from 'react';
import type { AdminApi } from './api/admin-api';
import type { AdminView } from './lib/admin-text';

export interface AdminContextValue {
  api: AdminApi;
  /** True when no server is reachable and the in-memory demo data is used. */
  preview: boolean;
  toast: (message: string, bad?: boolean) => void;
  /** Shows a toast for an error; a 401 sends the user back to the login screen. */
  handleError: (error: unknown) => void;
  refreshBadges: () => void;
  go: (view: AdminView, options?: { openNew?: boolean }) => void;
  openDrawer: (content: ReactNode) => void;
  closeDrawer: () => void;
}

export const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const context = useContext(AdminContext);
  if (!context) throw new Error('useAdmin must be used inside <AdminApp>');
  return context;
}
