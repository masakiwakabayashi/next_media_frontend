import { Pressable, Text } from 'react-native';
import { supabase } from '@/external/supabase/client';

export function LogoutButton() {
  return (
    <Pressable onPress={() => supabase.auth.signOut()}>
      <Text className="text-blue-500">ログアウト</Text>
    </Pressable>
  );
}
