import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { supabase } from '@/external/supabase/client';

const webUrl = process.env.EXPO_PUBLIC_WEB_URL;

const inputClassName =
  'rounded-lg border border-zinc-300 p-3 text-base text-zinc-900 dark:border-zinc-700 dark:text-zinc-100';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    setError(null);
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setSubmitting(false);
    // 成功すると SessionProvider がセッションを受け取り、画面が切り替わる。
    // BAN 中のユーザーも、メールやパスワードの間違いと同じ扱いにして理由は出さない。
    if (error) setError('メールアドレスまたはパスワードが正しくありません');
  }

  const disabled = submitting || !email || !password;

  return (
    <View className="flex-1 justify-center gap-3 p-6">
      <Text className="mb-3 text-2xl font-bold text-zinc-900 dark:text-zinc-100">ログイン</Text>
      <TextInput
        className={inputClassName}
        placeholder="メールアドレス"
        placeholderTextColor="#9ca3af"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="username"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        className={inputClassName}
        placeholder="パスワード"
        placeholderTextColor="#9ca3af"
        autoCapitalize="none"
        autoComplete="current-password"
        secureTextEntry
        textContentType="password"
        value={password}
        onChangeText={setPassword}
        onSubmitEditing={handleLogin}
      />
      {error && <Text className="text-red-600">{error}</Text>}
      <Pressable
        className={`items-center rounded-lg bg-blue-500 p-3.5 ${disabled ? 'opacity-50' : ''}`}
        disabled={disabled}
        onPress={handleLogin}
      >
        {submitting ? <ActivityIndicator color="#fff" /> : <Text className="text-base font-semibold text-white">ログイン</Text>}
      </Pressable>
      {webUrl && (
        <Pressable onPress={() => Linking.openURL(`${webUrl}/forgot-password`)}>
          <Text className="mt-2 text-center text-blue-500">パスワードを忘れた方</Text>
        </Pressable>
      )}
    </View>
  );
}
