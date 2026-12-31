import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import type { Database } from 'shared/external/database/database.types';
import { EncryptedStorage } from './encryptedStorage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL と EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY を設定してください（mobile/.env.example を参照）',
  );
}

// アプリに入れてよいのは publishable key だけ。secret / service role キーは入れない。
export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    storage: new EncryptedStorage(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// フォアグラウンドのときだけトークンを自動更新する
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
