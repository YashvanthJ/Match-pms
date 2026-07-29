import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { colors } from '@/src/theme';
import { useStore } from '@/src/store/context';

export default function Index() {
  const { ready, user } = useStore();
  if (!ready) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={colors.brandPrimary} size="large" />
      </View>
    );
  }
  return user ? <Redirect href="/dashboard" /> : <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
});
