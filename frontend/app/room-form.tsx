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

const TYPES: Room['type'][] = ['Single', 'Double', 'Queen', 'King', 'Suite', 'Deluxe'];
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
  const [barRate, setBarRate] = useState(String(editing?.barRate ?? editing?.baseRate ?? 149));
  const [stateTax, setStateTax] = useState(String(editing?.stateTax ?? 6));
  const [cityTax, setCityTax] = useState(String(editing?.cityTax ?? 3));
  const [countyTax, setCountyTax] = useState(String(editing?.countyTax ?? 1));
  const [taxExempt, setTaxExempt] = useState(!!editing?.taxExempt);
  const [status, setStatus] = useState<RoomStatus>(editing?.status || 'clean');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [numberError, setNumberError] = useState<string | null>(null);

  const save = async () => {
    if (!number.trim()) { setNumberError('Room number required'); return; }
    const dup = rooms.find((r) => r.number.trim().toLowerCase() === number.trim().toLowerCase() && r.id !== editing?.id);
    if (dup) { setNumberError('Room number already exists'); return; }
    await db.saveRoom({
      id: editing?.id,
      number: number.trim(),
      type,
      floor: parseInt(floor) || 1,
      baseRate: parseFloat(baseRate) || 0,
      barRate: parseFloat(barRate) || 0,
      stateTax: parseFloat(stateTax) || 0,
      cityTax: parseFloat(cityTax) || 0,
      countyTax: parseFloat(countyTax) || 0,
      taxExempt,
      status,
      notes,
    });
    await refresh();
    toast.show(editing ? 'Room updated' : 'Room added', 'success');
    router.replace("/rooms");
  };

  const remove = async () => {
    if (!editing) return;
    await db.deleteRoom(editing.id);
    await refresh();
    toast.show('Room deleted', 'info');
    router.replace("/rooms");
  };

  const totalTax = taxExempt ? 0 : (parseFloat(stateTax) || 0) + (parseFloat(cityTax) || 0) + (parseFloat(countyTax) || 0);

  return (
    <AppShell title={editing ? 'Edit Room' : 'New Room'}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }} keyboardShouldPersistTaps="handled">
          <FormField testID="room-number-input" label="Room number *" value={number} onChangeText={(v) => { setNumber(v); setNumberError(null); }} error={numberError || undefined} placeholder="101" />

          <Text style={styles.section}>Type</Text>
          <View style={styles.chipRow}>
            {TYPES.map((t) => (
              <Pressable key={t} testID={`room-type-${t}`} onPress={() => setType(t)} style={[styles.chip, type === t && styles.chipActive]}>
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
          <FormField testID="room-barrate-input" label="Bar rate ($) — rack / best available" value={barRate} onChangeText={setBarRate} keyboardType="decimal-pad" />

          <Text style={styles.section}>Taxes</Text>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Tax exempt</Text>
            <Switch value={taxExempt} onValueChange={setTaxExempt} thumbColor={taxExempt ? colors.brandPrimary : undefined} testID="room-tax-exempt" />
          </View>
          {!taxExempt ? (
            <>
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <View style={{ flex: 1 }}>
                  <FormField testID="room-state-tax" label="State tax %" value={stateTax} onChangeText={setStateTax} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <FormField testID="room-city-tax" label="City tax %" value={cityTax} onChangeText={setCityTax} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <FormField testID="room-county-tax" label="County tax %" value={countyTax} onChangeText={setCountyTax} keyboardType="decimal-pad" />
                </View>
              </View>
              <View style={styles.taxSummary}>
                <Text style={styles.taxSummaryLabel}>Combined tax rate</Text>
                <Text style={styles.taxSummaryValue}>{totalTax.toFixed(2)}%</Text>
              </View>
            </>
          ) : (
            <View style={styles.taxExemptBox}>
              <Ionicons name="checkmark-circle" size={16} color={colors.success} />
              <Text style={styles.taxExemptText}>No taxes will be applied to this room.</Text>
            </View>
          )}

          <Text style={styles.section}>Housekeeping status</Text>
          <View style={styles.chipRow}>
            {STATUSES.map((s) => (
              <Pressable key={s} testID={`room-status-${s}`} onPress={() => setStatus(s)} style={[styles.chip, status === s && styles.chipActive]}>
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
  taxSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.brandTertiary, marginTop: spacing.sm },
  taxSummaryLabel: { color: colors.onBrandTertiary, fontSize: 13, fontWeight: '600' },
  taxSummaryValue: { color: colors.brandPrimary, fontSize: 16, fontWeight: '800' },
  taxExemptBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.md, borderRadius: radius.md, backgroundColor: '#E8F1EA' },
  taxExemptText: { color: '#2E5C36', fontSize: 12, fontWeight: '600' },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', marginTop: spacing.lg },
  primaryText: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
