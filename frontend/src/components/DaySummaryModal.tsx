import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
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

import { colors, radius, shadow, spacing } from '@/src/theme';
import { HouseAccount, Reminder, Reservation, Room } from '@/src/store/db';
import { buildSummary, mailtoUrl } from '@/src/utils/summary';
import { useToast } from '@/src/components/Toast';

export default function DaySummaryModal({
  visible,
  onClose,
  rooms,
  reservations,
  houseAccounts,
  reminders,
  preparedBy,
}: {
  visible: boolean;
  onClose: () => void;
  rooms: Room[];
  reservations: Reservation[];
  houseAccounts: HouseAccount[];
  reminders: Reminder[];
  preparedBy?: string;
}) {
  const toast = useToast();
  const [propertyName, setPropertyName] = useState('StarMax Property');
  const [emailTo, setEmailTo] = useState('');

  const summary = useMemo(
    () => buildSummary({ rooms, reservations, houseAccounts, reminders, propertyName, preparedBy }),
    [rooms, reservations, houseAccounts, reminders, propertyName, preparedBy],
  );

  const copy = async () => {
    await Clipboard.setStringAsync(summary.text);
    toast.show('Summary copied to clipboard', 'success');
  };

  const share = async () => {
    if (Platform.OS === 'web') {
      // @ts-ignore navigator.share exists on web/mobile Safari
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          // @ts-ignore
          await navigator.share({ title: summary.subject, text: summary.text });
          return;
        } catch {
          // fall through to clipboard
        }
      }
      await copy();
      return;
    }
    try {
      await Share.share({ title: summary.subject, message: summary.text });
    } catch {
      /* dismissed */
    }
  };

  const email = async () => {
    const url = mailtoUrl(summary.subject, summary.text, emailTo);
    const ok = await Linking.canOpenURL(url).catch(() => true);
    if (ok || Platform.OS === 'web') {
      Linking.openURL(url).catch(() => toast.show('Could not open email app', 'error'));
    } else {
      toast.show('No mail app available', 'error');
    }
  };

  const download = () => {
    if (Platform.OS !== 'web') return;
    try {
      // @ts-ignore
      const blob = new Blob([summary.text], { type: 'text/plain;charset=utf-8' });
      // @ts-ignore
      const url = URL.createObjectURL(blob);
      // @ts-ignore
      const a = document.createElement('a');
      a.href = url;
      a.download = `starmax-daily-summary-${new Date().toISOString().slice(0, 10)}.txt`;
      // @ts-ignore
      document.body.appendChild(a);
      a.click();
      // @ts-ignore
      document.body.removeChild(a);
      // @ts-ignore
      URL.revokeObjectURL(url);
      toast.show('Summary downloaded', 'success');
    } catch (e) {
      toast.show('Download failed', 'error');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
          <View style={styles.sheet} testID="day-summary-modal">
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Daily Summary</Text>
                <Text style={styles.sub}>Shift handover · shareable to owners</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={12} testID="day-summary-close">
                <Ionicons name="close" size={22} color={colors.onSurface} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: '76%' }}>
              <View style={{ paddingHorizontal: spacing.lg }}>
                <Text style={styles.field}>Property name</Text>
                <TextInput
                  value={propertyName}
                  onChangeText={setPropertyName}
                  style={styles.input}
                  placeholder="StarMax Property"
                  placeholderTextColor={colors.muted}
                  testID="summary-property-name"
                />
                <Text style={styles.field}>Email recipient (optional)</Text>
                <TextInput
                  value={emailTo}
                  onChangeText={setEmailTo}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                  placeholder="owner@example.com"
                  placeholderTextColor={colors.muted}
                  testID="summary-email-to"
                />
              </View>

              <View style={styles.preview} testID="day-summary-preview">
                <Text selectable style={styles.previewText}>{summary.text}</Text>
              </View>
            </ScrollView>

            <View style={styles.actions}>
              <Pressable onPress={copy} style={styles.btnSecondary} testID="day-summary-copy">
                <Ionicons name="copy-outline" size={18} color={colors.onSurface} />
                <Text style={styles.btnSecondaryText}>Copy</Text>
              </Pressable>
              <Pressable onPress={email} style={styles.btnSecondary} testID="day-summary-email">
                <Ionicons name="mail-outline" size={18} color={colors.onSurface} />
                <Text style={styles.btnSecondaryText}>Email</Text>
              </Pressable>
              {Platform.OS === 'web' ? (
                <Pressable onPress={download} style={styles.btnSecondary} testID="day-summary-download">
                  <Ionicons name="download-outline" size={18} color={colors.onSurface} />
                  <Text style={styles.btnSecondaryText}>Save</Text>
                </Pressable>
              ) : (
                <Pressable onPress={share} style={styles.btnSecondary} testID="day-summary-share">
                  <Ionicons name="share-outline" size={18} color={colors.onSurface} />
                  <Text style={styles.btnSecondaryText}>Share</Text>
                </Pressable>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: spacing.md, maxHeight: '92%', ...shadow.raised },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.divider },
  title: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  sub: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  field: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: spacing.md, marginBottom: 6, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.onSurface,
    backgroundColor: colors.surfaceSecondary,
  },
  preview: {
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceInverse,
  },
  previewText: {
    color: colors.onSurfaceInverse,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 11,
    lineHeight: 16,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.divider },
  btnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSecondary,
  },
  btnSecondaryText: { color: colors.onSurface, fontWeight: '700', fontSize: 13 },
});
