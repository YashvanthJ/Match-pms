import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';

import AppShell from '@/src/components/AppShell';
import { useToast } from '@/src/components/Toast';
import { colors, radius, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';
import { exportAll, importAll } from '@/src/utils/backup';

export default function Backup() {
  const toast = useToast();
  const { refresh, refreshUser } = useStore();
  const [payload, setPayload] = useState<string>('');
  const [importText, setImportText] = useState<string>('');
  const [busy, setBusy] = useState<'export' | 'import' | null>(null);

  const doExport = async () => {
    setBusy('export');
    const env = await exportAll();
    const json = JSON.stringify(env, null, 2);
    setPayload(json);
    await Clipboard.setStringAsync(json);
    toast.show('Backup created & copied to clipboard', 'success');
    setBusy(null);
  };

  const doShare = async () => {
    if (!payload) {
      toast.show('Create a backup first', 'error');
      return;
    }
    if (Platform.OS === 'web') {
      // @ts-ignore
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          // @ts-ignore
          await navigator.share({ title: 'StarMax-PMS Backup', text: payload });
          return;
        } catch {}
      }
      await Clipboard.setStringAsync(payload);
      toast.show('Backup copied to clipboard', 'info');
      return;
    }
    try {
      await Share.share({ title: 'StarMax-PMS Backup', message: payload });
    } catch {}
  };

  const doDownload = () => {
    if (Platform.OS !== 'web' || !payload) return;
    try {
      // @ts-ignore
      const blob = new Blob([payload], { type: 'application/json' });
      // @ts-ignore
      const url = URL.createObjectURL(blob);
      // @ts-ignore
      const a = document.createElement('a');
      a.href = url;
      a.download = `starmax-backup-${new Date().toISOString().slice(0, 10)}.json`;
      // @ts-ignore
      document.body.appendChild(a);
      a.click();
      // @ts-ignore
      document.body.removeChild(a);
      // @ts-ignore
      URL.revokeObjectURL(url);
      toast.show('Backup file downloaded', 'success');
    } catch {
      toast.show('Download failed', 'error');
    }
  };

  const doEmail = () => {
    if (!payload) {
      toast.show('Create a backup first', 'error');
      return;
    }
    const subject = encodeURIComponent('StarMax-PMS Backup');
    const body = encodeURIComponent(payload.length > 45000 ? payload.slice(0, 45000) + '\n\n[Truncated — attach the .json file if possible]' : payload);
    Linking.openURL(`mailto:?subject=${subject}&body=${body}`).catch(() => toast.show('Could not open mail app', 'error'));
  };

  const doPickFile = () => {
    if (Platform.OS !== 'web') {
      toast.show('Paste JSON below to import', 'info');
      return;
    }
    // @ts-ignore
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    // @ts-ignore
    input.onchange = async (e: any) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        setImportText(text);
        toast.show('File loaded — tap Import to restore', 'info');
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const doImport = async () => {
    if (!importText.trim()) {
      toast.show('Paste or load a backup file first', 'error');
      return;
    }
    setBusy('import');
    const res = await importAll(importText.trim());
    setBusy(null);
    if (!res.ok) {
      toast.show(res.error, 'error');
      return;
    }
    await refresh();
    await refreshUser();
    toast.show('Backup restored', 'success');
    setImportText('');
  };

  return (
    <AppShell title="Data Backup" subtitle="Move your data between devices">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Ionicons name="cloud-upload-outline" size={22} color={colors.brandPrimary} />
              <Text style={styles.cardTitle}>Export</Text>
            </View>
            <Text style={styles.p}>
              Bundle every reservation, room, rate plan, house account, reminder, and user into a portable JSON file. Move it to another device to continue where you left off.
            </Text>
            <Pressable onPress={doExport} disabled={busy === 'export'} style={styles.primary} testID="backup-create-button">
              <Ionicons name="download" size={16} color={colors.onBrandPrimary} />
              <Text style={styles.primaryText}>{busy === 'export' ? 'Creating…' : 'Create backup'}</Text>
            </Pressable>

            {payload ? (
              <>
                <View style={styles.actionsRow}>
                  {Platform.OS === 'web' ? (
                    <Pressable onPress={doDownload} style={styles.secondary} testID="backup-download-button">
                      <Ionicons name="save-outline" size={16} color={colors.onSurface} />
                      <Text style={styles.secondaryText}>Save .json</Text>
                    </Pressable>
                  ) : (
                    <Pressable onPress={doShare} style={styles.secondary} testID="backup-share-button">
                      <Ionicons name="share-outline" size={16} color={colors.onSurface} />
                      <Text style={styles.secondaryText}>Share</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={doEmail} style={styles.secondary} testID="backup-email-button">
                    <Ionicons name="mail-outline" size={16} color={colors.onSurface} />
                    <Text style={styles.secondaryText}>Email</Text>
                  </Pressable>
                  <Pressable
                    onPress={async () => { await Clipboard.setStringAsync(payload); toast.show('Copied', 'success'); }}
                    style={styles.secondary}
                    testID="backup-copy-button"
                  >
                    <Ionicons name="copy-outline" size={16} color={colors.onSurface} />
                    <Text style={styles.secondaryText}>Copy</Text>
                  </Pressable>
                </View>

                <View style={styles.preview}>
                  <Text style={styles.previewLabel}>{Math.round(payload.length / 1024)} KB · {payload.length.toLocaleString()} chars</Text>
                  <Text selectable style={styles.previewText} numberOfLines={8}>{payload}</Text>
                </View>
              </>
            ) : null}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Ionicons name="cloud-download-outline" size={22} color={colors.brandPrimary} />
              <Text style={styles.cardTitle}>Import</Text>
            </View>
            <Text style={styles.p}>
              Restore from a StarMax-PMS backup. This <Text style={{ fontWeight: '700' }}>replaces</Text> the data currently on this device with the contents of the backup.
            </Text>
            <View style={styles.actionsRow}>
              {Platform.OS === 'web' ? (
                <Pressable onPress={doPickFile} style={styles.secondary} testID="backup-pick-file-button">
                  <Ionicons name="folder-open-outline" size={16} color={colors.onSurface} />
                  <Text style={styles.secondaryText}>Load .json file</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={async () => { const t = await Clipboard.getStringAsync(); setImportText(t || ''); toast.show('Pasted from clipboard', 'info'); }}
                  style={styles.secondary}
                  testID="backup-paste-button"
                >
                  <Ionicons name="clipboard-outline" size={16} color={colors.onSurface} />
                  <Text style={styles.secondaryText}>Paste from clipboard</Text>
                </Pressable>
              )}
            </View>
            <TextInput
              value={importText}
              onChangeText={setImportText}
              multiline
              placeholder='Paste backup JSON here… ({"app":"StarMax-PMS","version":1,…})'
              placeholderTextColor={colors.muted}
              style={styles.importInput}
              testID="backup-import-input"
            />
            <Pressable onPress={doImport} disabled={busy === 'import'} style={styles.primary} testID="backup-restore-button">
              <Ionicons name="cloud-download" size={16} color={colors.onBrandPrimary} />
              <Text style={styles.primaryText}>{busy === 'import' ? 'Restoring…' : 'Restore backup'}</Text>
            </Pressable>
          </View>

          <View style={styles.helpCard}>
            <Ionicons name="information-circle-outline" size={18} color={colors.brandPrimary} />
            <Text style={styles.helpText}>
              StarMax-PMS runs entirely on-device. Backups let you move data between mobile devices and the Windows/Mac/Linux web version. Keep a copy off-device (email/cloud drive) as a safety net.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.divider,
    marginBottom: spacing.lg,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.onSurface },
  p: { fontSize: 13, color: colors.onSurfaceTertiary, lineHeight: 19, marginBottom: spacing.md },
  primary: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandPrimary,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  primaryText: { color: colors.onBrandPrimary, fontWeight: '700' },
  actionsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  secondary: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexGrow: 1,
  },
  secondaryText: { color: colors.onSurface, fontWeight: '600', fontSize: 13 },
  preview: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInverse,
  },
  previewLabel: { color: colors.brandSecondary, fontSize: 11, fontWeight: '700', marginBottom: 6, letterSpacing: 0.5, textTransform: 'uppercase' },
  previewText: {
    color: colors.onSurfaceInverse,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 10,
    lineHeight: 14,
  },
  importInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 12,
    minHeight: 120,
    textAlignVertical: 'top',
    color: colors.onSurface,
    backgroundColor: colors.surface,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  helpCard: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brandTertiary,
  },
  helpText: { flex: 1, color: colors.onBrandTertiary, fontSize: 12, lineHeight: 17 },
});
