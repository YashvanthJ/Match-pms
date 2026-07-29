import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import FormField from '@/src/components/FormField';
import { colors, radius, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';

const HERO = 'https://images.unsplash.com/photo-1637730827702-de34e9ae4ede';

export default function LoginScreen() {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { login } = useStore();
  const router = useRouter();
  const toast = useToast();

  const submit = async () => {
    if (!username.trim() || !password) {
      setErr('Enter username and password.');
      return;
    }
    setBusy(true);
    setErr(null);
    const u = await login(username.trim(), password);
    setBusy(false);
    if (!u) {
      setErr('Invalid credentials. Please try again.');
      return;
    }
    toast.show(`Welcome, ${u.displayName}`, 'success');
    router.replace('/dashboard');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      <StatusBar barStyle="light-content" />
      <View style={styles.hero}>
        <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient
          colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.85)']}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView edges={['top']} style={{ flex: 1, padding: spacing.xl, justifyContent: 'space-between' }}>
          <View style={styles.brandRow}>
            <View style={styles.badge}>
              <Ionicons name="star" size={18} color={colors.onBrandPrimary} />
            </View>
            <Text style={styles.brand}>StarMax-PMS</Text>
          </View>
          <View>
            <Text style={styles.heroTitle}>Front desk,{'\n'}mission control.</Text>
            <Text style={styles.heroSub}>Offline-first property management for boutique operators.</Text>
          </View>
        </SafeAreaView>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.formWrap}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxxl }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Sign in</Text>
          <Text style={styles.sub}>Use your staff credentials to continue.</Text>

          <View style={{ marginTop: spacing.lg }}>
            <FormField
              testID="login-username-input"
              label="Username"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="admin"
            />
            <FormField
              testID="login-password-input"
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
            />

            {err ? (
              <View style={styles.errBanner} testID="login-error-banner">
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={styles.errText}>{err}</Text>
              </View>
            ) : null}

            <Pressable
              testID="login-submit-button"
              onPress={submit}
              disabled={busy}
              style={({ pressed }) => [styles.btn, (pressed || busy) && { opacity: 0.85 }]}
            >
              <Text style={styles.btnText}>{busy ? 'Signing in…' : 'Sign In'}</Text>
            </Pressable>

            <View style={styles.hint} testID="login-default-credentials">
              <Ionicons name="information-circle-outline" size={16} color={colors.onSurfaceTertiary} />
              <Text style={styles.hintText}>
                Default: <Text style={{ fontWeight: '700' }}>admin</Text> /{' '}
                <Text style={{ fontWeight: '700' }}>admin123</Text>
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 260, width: '100%' },
  brandRow: { flexDirection: 'row', alignItems: 'center' },
  badge: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  brand: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  heroTitle: { color: '#FFF', fontSize: 30, fontWeight: '800', lineHeight: 34 },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 14, marginTop: spacing.sm, maxWidth: 320 },
  formWrap: { flex: 1, marginTop: -20, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  title: { fontSize: 24, fontWeight: '800', color: colors.onSurface, marginTop: spacing.md },
  sub: { fontSize: 13, color: colors.onSurfaceTertiary, marginTop: 4 },
  btn: {
    backgroundColor: colors.brandPrimary,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  btnText: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: '700' },
  errBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FBECEC',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errText: { color: colors.error, marginLeft: spacing.sm, fontSize: 13, fontWeight: '600' },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: spacing.lg, gap: 6 },
  hintText: { color: colors.onSurfaceTertiary, fontSize: 12 },
});
