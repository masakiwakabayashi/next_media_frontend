import { StyleSheet, Text, View } from 'react-native';
import type { PostSummary } from 'shared/types/post';
// shared の型を mobile から読めることの確認用。画面はステップ 4 で作る
const sample: Pick<PostSummary, 'title'> = { title: 'next_media' };

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text>{sample.title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
