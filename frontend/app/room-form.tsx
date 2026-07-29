import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import FormField from '@/src/components/FormField';
import { colors, radius, spacing } from '@/src/theme';
import db, { Room, RoomStatus } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';

const TYPES: Room['type'][] = ['Single', 'Double', 'Suite', 'Deluxe'];
const STATUSES: RoomStatus[] = ['clean', 'dirty', 'out_of_order', 'maintenance'];

export default function RoomForm() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { rooms, refresh } = useStore();
  const router = useRouter();
  const toast = useToast();

  const editing: Room | undefined = useMemo(() => rooms.find((r) => r.id === params.id), [rooms, params.id]);

  const [number, setNumber] = useState(editing?.number || '');
  const [type, setType] = useState<Room['type']>(editing?.type || 'Single');
  const [floor, setFloor] = useState(String(editing?.floor ?? 1));
  const [baseRate, setBaseRate] = useState(String(editing?.baseRate ?? 100));
  const [smoking, setSmoking] = useState(!!editing?.smoking);
  const [accessible, setAccessible] = useState(!!editing?.accessible);
  const [status, setStatus] = useState<RoomStatus>(editing?.status || 'clean');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [numberError, setNumberError] = useState<string | null>(null);

  const save = async () => {
    if (!number.trim()) {
      setNumberError('Room number required');
      return;
    }
    const dup = rooms.find((r) => r.number.trim().toLowerCase() === number.trim().toLowerCase() && r.id !== editing?.id);
    if (dup) {
      setNumberError('Room number already exists');
      return;
    }
    await db.saveRoom({
      id: editing?.id,
      number: number.trim(),
      type,
      floor: parseInt(floor) || 1,
      baseRate: parseFloat(baseRate) || 0,
      smoking,
      accessible,
      status,
      notes,
    });
    await refresh();
    toast.show(editing ? 'Room updated' : 'Room added', 'success');
    router.back();
  };

  const remove = async () => {
    if (!editing) return;
    await db.deleteRoom(editing.id);
    await refresh();
    toast.show('Room deleted', 'info');
    router.back();
  };

  return (
    <AppShell title={editing ? 'Edit Room' : 'New Room'}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }} keyboardShouldPersistTaps="handled">
          <FormField
            testID="room-number-input"
            label="Room number *"
            value={number}
            onChangeText={(v) => { setNumber(v); setNumberError(null); }}
            error={numberError || undefined}
            placeholder="101"
          />

          <Text style={styles.section}>Type</Text>
          <View style={styles.chipRow}>
            {TYPES.map((t) => (
              <Pressable
                key={t}
                testID={`room-type-${t}`}
                onPress={() => setType(t)}
                style={[styles.chip, type === t && styles.chipActive]}
              >
                <Text style={[styles.chipText, type === t && styles.chipTextActive]}>{t}</Text>
              </Pressable>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.md }}>
            <View style={{ flex: 1 }}>
              <FormField testID="room-floor-input" label="Floor" value={floor} onChangeText={setFloor} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <FormField testID="room-baserate-input" label="Base rate ($)" value={baseRate} onChangeText={setBaseRate} keyboardType="decimal-pad" />
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Smoking</Text>
            <Switch value={smoking} onValueChange={setSmoking} thumbColor={smoking ? colors.brandPrimary : undefined} testID="room-smoking" />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Accessible</Text>
            <Switch value={accessible} onValueChange={setAccessible} thumbColor={accessible ? colors.brandPrimary : undefined} testID="room-accessible" />
          </View>

          <Text style={styles.section}>Housekeeping status</Text>
          <View style={styles.chipRow}>
            {STATUSES.map((s) => (
              <Pressable
                key={s}
                testID={`room-status-${s}`}
                onPress={() => setStatus(s)}
                style={[styles.chip, status === s && styles.chipActive]}
              >
                <Text style={[styles.chipText, status === s && styles.chipTextActive]}>
                  {s === 'out_of_order' ? 'OOO' : s === 'maintenance' ? 'Maintenance' : s === 'clean' ? 'Clean' : 'Dirty'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ marginTop: spacing.md }}>
            <FormField label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={3} testID="room-notes" />
          </View>

          <Pressable testID="room-save-button" onPress={save} style={styles.primary}>
            <Text style={styles.primaryText}>{editing ? 'Save changes' : 'Add room'}</Text>
          </Pressable>
          {editing ? (
            <Pressable testID="room-delete-button" onPress={remove} style={styles.destructive}>
              <Ionicons name="trash-outline" size={18} color={colors.error} />
              <Text style={styles.destructiveText}>Delete room</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 12, textTransform: 'uppercase', fontWeight: '700', color: colors.onSurfaceTertiary, letterSpacing: 0.5, marginTop: spacing.md, marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurfaceTertiary, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: colors.brandPrimary },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider },
  switchLabel: { fontSize: 14, fontWeight: '600', color: colors.onSurface },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', marginTop: spacing.lg },
  primaryText: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
