import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

export type SessionState = {
  session: Session | null;
  // 保存済みのセッションを読み終えるまで true
  isLoading: boolean;
};

export const SessionContext = createContext<SessionState>({ session: null, isLoading: true });

export function useSession(): SessionState {
  return useContext(SessionContext);
}
