import { StyleSheet, Text, Pressable, View } from 'react-native';
import { useSession } from '@/contexts/SessionContext';
import { supabase } from '@/external/supabase/client';

// ログイン後の仮の画面。記事一覧はステップ 4 で作る
export default function HomeScreen() {
  const { session } = useSession();

  return (
    <View style={styles.container}>
      <Text>ログイン中：{session?.user.email}</Text>
      <Pressable onPress={() => supabase.auth.signOut()}>
        <Text style={styles.link}>ログアウト</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  link: { color: '#208AEF' },
});
