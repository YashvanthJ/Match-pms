import React, { useCallback, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import FormField from '@/src/components/FormField';
import { colors, radius, spacing } from '@/src/theme';
import db, { RatePlan, Reservation, Room } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency, daysBetween, today } from '@/src/utils/date';

type Errors = Partial<Record<'guestName' | 'roomId' | 'checkIn' | 'checkOut' | 'ratePlan', string>>;

export default function ReservationForm() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { rooms, ratePlans, reservations, refresh } = useStore();
  const router = useRouter();
  const toast = useToast();

  const editing: Reservation | undefined = useMemo(
    () => reservations.find((r) => r.id === params.id),
    [reservations, params.id],
  );

  const [guestName, setGuestName] = useState(editing?.guestName || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [roomId, setRoomId] = useState(editing?.roomId || '');
  const [checkIn, setCheckIn] = useState(editing?.checkIn || today());
  const [checkOut, setCheckOut] = useState(editing?.checkOut || '');
  const [adults, setAdults] = useState(String(editing?.adults ?? 1));
  const [children, setChildren] = useState(String(editing?.children ?? 0));
  const [ratePlanId, setRatePlanId] = useState(editing?.ratePlanId || '');
  const [depositAmount, setDepositAmount] = useState(String(editing?.depositAmount ?? 0));
  const [depositPaid, setDepositPaid] = useState(!!editing?.depositPaid);
  const [notes, setNotes] = useState(editing?.notes || '');
  const [errors, setErrors] = useState<Errors>({});

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const room = useMemo(() => rooms.find((r) => r.id === roomId), [rooms, roomId]);
  const ratePlan = useMemo(() => ratePlans.find((r) => r.id === ratePlanId), [ratePlans, ratePlanId]);

  const nightly = ratePlan?.baseRate ?? room?.baseRate ?? 0;
  const nights = checkIn && checkOut ? daysBetween(checkIn, checkOut) : 0;
  const total = nights * nightly;

  const validate = (): boolean => {
    const e: Errors = {};
    if (!guestName.trim()) e.guestName = 'Guest name required';
    if (!roomId) e.roomId = 'Select a room';
    if (!checkIn) e.checkIn = 'Check-in date required';
    if (!checkOut) e.checkOut = 'Check-out date required';
    else if (checkOut < checkIn) e.checkOut = 'Check-out cannot be before check-in';
    if (!ratePlanId) e.ratePlan = 'Select a rate plan';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) {
      toast.show('Please fix the highlighted fields', 'error');
      return;
    }
    await db.saveReservation({
      id: editing?.id,
      guestName: guestName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      roomId,
      roomNumber: room?.number || '',
      checkIn,
      checkOut,
      adults: parseInt(adults) || 1,
      children: parseInt(children) || 0,
      ratePlanId,
      ratePlanName: ratePlan?.name || '',
      nightlyRate: nightly,
      totalAmount: total,
      depositAmount: parseFloat(depositAmount) || 0,
      depositPaid,
      notes,
    });
    await refresh();
    toast.show(editing ? 'Reservation updated' : 'Reservation created', 'success');
    router.back();
  };

  const remove = async () => {
    if (!editing) return;
    await db.deleteReservation(editing.id);
    await refresh();
    toast.show('Reservation deleted', 'info');
    router.back();
  };

  return (
    <AppShell title={editing ? 'Edit Reservation' : 'New Reservation'}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.section}>Guest</Text>
          <FormField
            testID="res-guest-name"
            label="Guest name *"
            value={guestName}
            onChangeText={setGuestName}
            error={errors.guestName}
            placeholder="Jane Doe"
          />
          <FormField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+1 555 0123" testID="res-phone" />
          <FormField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="jane@example.com" testID="res-email" />

          <Text style={styles.section}>Stay</Text>
          <FormField testID="res-checkin" label="Check-in (YYYY-MM-DD) *" value={checkIn} onChangeText={setCheckIn} error={errors.checkIn} placeholder="2026-07-28" />
          <FormField testID="res-checkout" label="Check-out (YYYY-MM-DD) *" value={checkOut} onChangeText={setCheckOut} error={errors.checkOut} placeholder="2026-07-30" />
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <FormField testID="res-adults" label="Adults" value={adults} onChangeText={setAdults} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <FormField testID="res-children" label="Children" value={children} onChangeText={setChildren} keyboardType="number-pad" />
            </View>
          </View>

          <Text style={styles.section}>Room *</Text>
          {rooms.length === 0 ? (
            <Text style={styles.helper}>No rooms configured yet. Add a room first.</Text>
          ) : (
            <View style={styles.pickerList}>
              {rooms.map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => setRoomId(r.id)}
                  testID={`room-option-${r.id}`}
                  style={[styles.pickerRow, roomId === r.id && styles.pickerRowActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerTitle}>Room {r.number} · {r.type}</Text>
                    <Text style={styles.pickerSub}>
                      {r.smoking ? 'Smoking' : 'Non-Smoking'}
                      {r.accessible ? ' · Accessible' : ''} · {currency(r.baseRate)}/night
                    </Text>
                  </View>
                  {roomId === r.id ? <Ionicons name="checkmark-circle" size={20} color={colors.brandPrimary} /> : null}
                </Pressable>
              ))}
            </View>
          )}
          {errors.roomId ? <Text style={styles.errText}>{errors.roomId}</Text> : null}

          <Text style={styles.section}>Rate Plan *</Text>
          {ratePlans.length === 0 ? (
            <Text style={styles.helper}>No rate plans yet. Add one from the Rate Plans module.</Text>
          ) : (
            <View style={styles.pickerList}>
              {ratePlans.filter((r) => r.active).map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => setRatePlanId(r.id)}
                  testID={`rateplan-option-${r.id}`}
                  style={[styles.pickerRow, ratePlanId === r.id && styles.pickerRowActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerTitle}>{r.name}</Text>
                    <Text style={styles.pickerSub}>{r.code} · {currency(r.baseRate)}/night</Text>
                  </View>
                  {ratePlanId === r.id ? <Ionicons name="checkmark-circle" size={20} color={colors.brandPrimary} /> : null}
                </Pressable>
              ))}
            </View>
          )}
          {errors.ratePlan ? <Text style={styles.errText}>{errors.ratePlan}</Text> : null}

          <Text style={styles.section}>Deposit</Text>
          <FormField testID="res-deposit" label="Deposit amount" value={depositAmount} onChangeText={setDepositAmount} keyboardType="decimal-pad" placeholder="0.00" />
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Deposit received</Text>
            <Switch value={depositPaid} onValueChange={setDepositPaid} thumbColor={depositPaid ? colors.brandPrimary : undefined} testID="res-deposit-paid" />
          </View>

          <FormField label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={3} testID="res-notes" />

          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{nights} night{nights !== 1 ? 's' : ''} × {currency(nightly)}</Text>
              <Text style={styles.summaryValue}>{currency(total)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total</Text>
              <Text style={styles.summaryTotal}>{currency(total)}</Text>
            </View>
          </View>

          <Pressable testID="res-save-button" onPress={save} style={styles.primary}>
            <Text style={styles.primaryText}>{editing ? 'Save changes' : 'Create reservation'}</Text>
          </Pressable>

          {editing ? (
            <Pressable testID="res-delete-button" onPress={remove} style={styles.destructive}>
              <Ionicons name="trash-outline" size={18} color={colors.error} />
              <Text style={styles.destructiveText}>Delete reservation</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 12, textTransform: 'uppercase', fontWeight: '700', color: colors.onSurfaceTertiary, letterSpacing: 0.5, marginTop: spacing.md, marginBottom: spacing.sm },
  helper: { color: colors.onSurfaceTertiary, fontSize: 13, marginBottom: spacing.md },
  errText: { color: colors.error, fontSize: 12, marginTop: -spacing.sm, marginBottom: spacing.md },
  pickerList: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginBottom: spacing.md },
  pickerRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  pickerRowActive: { backgroundColor: colors.brandTertiary },
  pickerTitle: { fontSize: 14, fontWeight: '600', color: colors.onSurface },
  pickerSub: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, marginBottom: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, borderBottomWidth: 1, borderBottomColor: colors.divider },
  switchLabel: { fontSize: 14, color: colors.onSurface, fontWeight: '600' },
  summary: { backgroundColor: colors.brandTertiary, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  summaryLabel: { color: colors.onBrandTertiary, fontSize: 13 },
  summaryValue: { color: colors.onBrandTertiary, fontSize: 13, fontWeight: '600' },
  summaryTotal: { color: colors.brandPrimary, fontSize: 20, fontWeight: '800' },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 16, alignItems: 'center', marginTop: spacing.lg },
  primaryText: { color: colors.onBrandPrimary, fontSize: 16, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
