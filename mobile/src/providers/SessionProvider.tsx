import { useEffect, useState, type ReactNode } from 'react';
import { SessionContext, type SessionState } from '@/contexts/SessionContext';
import { supabase } from '@/external/supabase/client';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, isLoading: true });

  useEffect(() => {
    // onAuthStateChange は登録直後に INITIAL_SESSION を返すので、getSession は不要
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, isLoading: false });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}
