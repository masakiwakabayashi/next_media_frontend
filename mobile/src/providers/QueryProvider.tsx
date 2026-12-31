import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

// Web の revalidatePath はモバイルに効かない。
// 記事の更新は、アプリを前面に戻したときの再取得と、staleTime の経過で拾う。
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Web で公開・編集してから、モバイルに出るまでの許容時間
      staleTime: 60 * 1000,
    },
  },
});

// アプリが前面に戻ったら、古いクエリを再取得する
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    focusManager.setFocused(state === 'active');
  });
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
