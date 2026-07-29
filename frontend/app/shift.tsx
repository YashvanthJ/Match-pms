import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import dayjs from 'dayjs';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import FormField from '@/src/components/FormField';
import { colors, radius, shadow, spacing } from '@/src/theme';
import db, { Shift } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency } from '@/src/utils/date';

export default function ShiftScreen() {
  const { user, shifts, currentShift, reservations, refresh } = useStore();
  const toast = useToast();
  const [openShiftVisible, setOpenShiftVisible] = useState(false);
  const [closeShiftVisible, setCloseShiftVisible] = useState(false);
  const [drawer, setDrawer] = useState('0');
  const [notes, setNotes] = useState('');

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  // Live cash txns for the current shift (payments made after startedAt)
  const cashTxns = useMemo(() => {
    if (!currentShift) return 0;
    const since = currentShift.startedAt;
    let total = 0;
    for (const r of reservations) {
      for (const p of r.payments) {
        if (p.method === 'CASH' && p.date >= since && (!currentShift.endedAt || p.date < currentShift.endedAt)) {
          total += p.amount;
        }
      }
    }
    return Math.round(total * 100) / 100;
  }, [reservations, currentShift]);

  const openShift = async () => {
    if (currentShift) { toast.show('Another shift is already open', 'error'); return; }
    if (!user) return;
    await db.saveShift({
      userId: user.id,
      userName: user.displayName,
      openingDrawer: parseFloat(drawer) || 0,
      notes: notes.trim() || undefined,
      cashTransactions: 0,
      startedAt: new Date().toISOString(),
    });
    await refresh();
    setOpenShiftVisible(false);
    setDrawer('0');
    setNotes('');
    toast.show('Shift started', 'success');
  };

  const closeShift = async () => {
    if (!currentShift) return;
    const closing = parseFloat(drawer) || 0;
    const expected = (currentShift.openingDrawer || 0) + cashTxns;
    const variance = Math.round((closing - expected) * 100) / 100;
    await db.saveShift({
      id: currentShift.id,
      endedAt: new Date().toISOString(),
      closingDrawer: closing,
      cashTransactions: cashTxns,
      variance,
      notes: (currentShift.notes || '') + (notes.trim() ? '\n[Close] ' + notes.trim() : ''),
    });
    await refresh();
    setCloseShiftVisible(false);
    setDrawer('0');
    setNotes('');
    toast.show(variance === 0 ? 'Shift closed · drawer balanced' : `Shift closed · variance ${currency(variance)}`, variance === 0 ? 'success' : 'info');
  };

  const historyDesc = useMemo(() => shifts.slice().sort((a, b) => b.startedAt.localeCompare(a.startedAt)), [shifts]);

  return (
    <AppShell title="Shift / Drawer" subtitle={currentShift ? 'Shift open' : 'No open shift'}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Ionicons name="cash" size={22} color={colors.brandPrimary} />
            <Text style={styles.cardTitle}>{currentShift ? 'Current shift' : 'Start a new shift'}</Text>
          </View>
          {currentShift ? (
            <>
              <View style={styles.rowMeta}>
                <Text style={styles.rowLabel}>Cashier</Text>
                <Text style={styles.rowValue}>{currentShift.userName}</Text>
              </View>
              <View style={styles.rowMeta}>
                <Text style={styles.rowLabel}>Started</Text>
                <Text style={styles.rowValue}>{dayjs(currentShift.startedAt).format('MMM D · h:mm A')}</Text>
              </View>
              <View style={styles.rowMeta}>
                <Text style={styles.rowLabel}>Opening drawer</Text>
                <Text style={styles.rowValue}>{currency(currentShift.openingDrawer)}</Text>
              </View>
              <View style={styles.rowMeta}>
                <Text style={styles.rowLabel}>Cash txns so far</Text>
                <Text style={styles.rowValue}>{currency(cashTxns)}</Text>
              </View>
              <View style={[styles.rowMeta, { borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.sm, marginTop: spacing.sm }]}>
                <Text style={[styles.rowLabel, { fontWeight: '700', color: colors.onSurface }]}>Expected in drawer</Text>
                <Text style={[styles.rowValue, { color: colors.brandPrimary, fontSize: 16, fontWeight: '800' }]}>{currency(currentShift.openingDrawer + cashTxns)}</Text>
              </View>
              <Pressable
                onPress={() => { setDrawer(String(currentShift.openingDrawer + cashTxns)); setNotes(''); setCloseShiftVisible(true); }}
                style={styles.primary}
                testID="close-shift-button"
              >
                <Ionicons name="stop-circle" size={16} color={colors.onBrandPrimary} />
                <Text style={styles.primaryText}>Close shift</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.p}>Start your shift with the exact amount of cash currently in the drawer. Any cash payments taken during the shift will be tracked automatically; at close, StarMax will compute your variance.</Text>
              <Pressable onPress={() => { setDrawer('0'); setNotes(''); setOpenShiftVisible(true); }} style={styles.primary} testID="open-shift-button">
                <Ionicons name="play-circle" size={16} color={colors.onBrandPrimary} />
                <Text style={styles.primaryText}>Start shift</Text>
              </Pressable>
            </>
          )}
        </View>

        <Text style={styles.section}>History</Text>
        {historyDesc.length === 0 ? (
          <EmptyState testID="shift-empty" icon="cash-outline" title="No shifts recorded" subtitle="Once you open and close shifts, they'll be listed here with cash variance." />
        ) : (
          <FlatList
            scrollEnabled={false}
            data={historyDesc}
            keyExtractor={(s) => s.id}
            ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
            renderItem={({ item }) => (
              <View style={styles.shiftCard} testID={`shift-${item.id}`}>
                <View style={styles.shiftHead}>
                  <View>
                    <Text style={styles.shiftDate}>{dayjs(item.startedAt).format('MMM D, YYYY · h:mm A')}</Text>
                    <Text style={styles.shiftRun}>{item.userName} · {item.endedAt ? 'Closed ' + dayjs(item.endedAt).format('h:mm A') : 'Open'}</Text>
                  </View>
                  {item.endedAt ? (
                    <View style={[styles.pill, item.variance === 0 ? { backgroundColor: '#E8F1EA' } : { backgroundColor: '#F1E7DA' }]}>
                      <Text style={[styles.pillText, item.variance === 0 ? { color: '#2E5C36' } : { color: '#8B5B1E' }]}>
                        {item.variance === 0 ? 'Balanced' : `Var ${currency(item.variance || 0)}`}
                      </Text>
                    </View>
                  ) : (
                    <View style={[styles.pill, { backgroundColor: colors.brandTertiary }]}><Text style={[styles.pillText, { color: colors.brandPrimary }]}>Open</Text></View>
                  )}
                </View>
                <View style={styles.shiftGrid}>
                  <ShiftCell label="Opening" value={currency(item.openingDrawer)} />
                  <ShiftCell label="Cash txns" value={currency(item.cashTransactions)} />
                  <ShiftCell label="Closing" value={item.closingDrawer != null ? currency(item.closingDrawer) : '—'} />
                </View>
              </View>
            )}
          />
        )}
      </ScrollView>

      <ShiftFormSheet
        visible={openShiftVisible}
        title="Start shift"
        confirmLabel="Start shift"
        drawer={drawer} setDrawer={setDrawer}
        notes={notes} setNotes={setNotes}
        onClose={() => setOpenShiftVisible(false)}
        onConfirm={openShift}
      />
      <ShiftFormSheet
        visible={closeShiftVisible}
        title="Close shift"
        confirmLabel="Close shift"
        drawer={drawer} setDrawer={setDrawer}
        notes={notes} setNotes={setNotes}
        onClose={() => setCloseShiftVisible(false)}
        onConfirm={closeShift}
        hint={`Expected drawer: ${currency((currentShift?.openingDrawer || 0) + cashTxns)}`}
      />
    </AppShell>
  );
}

function ShiftFormSheet({
  visible, title, confirmLabel, drawer, setDrawer, notes, setNotes, onClose, onConfirm, hint,
}: {
  visible: boolean; title: string; confirmLabel: string; drawer: string; setDrawer: (v: string) => void;
  notes: string; setNotes: (v: string) => void; onClose: () => void; onConfirm: () => void; hint?: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{title}</Text>
              <Pressable onPress={onClose} hitSlop={12} testID="shift-close"><Ionicons name="close" size={22} color={colors.onSurface} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <FormField testID="shift-drawer-input" label="Drawer amount ($) — count all cash" value={drawer} onChangeText={setDrawer} keyboardType="decimal-pad" hint={hint} />
              <FormField testID="shift-notes-input" label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={3} />
              <Pressable onPress={onConfirm} style={styles.primary} testID="shift-confirm-button">
                <Text style={styles.primaryText}>{confirmLabel}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function ShiftCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.shiftCell}>
      <Text style={styles.shiftCellLabel}>{label}</Text>
      <Text style={styles.shiftCellValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.divider },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.onSurface },
  p: { fontSize: 13, color: colors.onSurfaceTertiary, lineHeight: 19, marginBottom: spacing.md },
  rowMeta: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  rowLabel: { color: colors.onSurfaceTertiary, fontSize: 13 },
  rowValue: { color: colors.onSurface, fontSize: 13, fontWeight: '600' },
  primary: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 12, marginTop: spacing.md },
  primaryText: { color: colors.onBrandPrimary, fontWeight: '700' },
  section: { fontSize: 12, textTransform: 'uppercase', fontWeight: '700', color: colors.onSurfaceTertiary, letterSpacing: 0.5, marginTop: spacing.xl, marginBottom: spacing.md },
  shiftCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  shiftHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  shiftDate: { fontSize: 13, fontWeight: '700', color: colors.onSurface },
  shiftRun: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '700' },
  shiftGrid: { flexDirection: 'row', gap: spacing.sm },
  shiftCell: { flex: 1, backgroundColor: colors.surfaceTertiary, borderRadius: radius.sm, padding: 8 },
  shiftCellLabel: { fontSize: 10, color: colors.onSurfaceTertiary, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  shiftCellValue: { fontSize: 13, fontWeight: '700', color: colors.onSurface, marginTop: 2 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, maxHeight: '90%', ...shadow.raised },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
});
