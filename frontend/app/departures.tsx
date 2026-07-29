import React, { useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, spacing } from '@/src/theme';
import db from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency, fmtDate, today } from '@/src/utils/date';

export default function Departures() {
  const { reservations, rooms, refresh } = useStore();
  const toast = useToast();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const t = today();
  const list = useMemo(
    () =>
      reservations
        .filter((r) => r.checkOut === t && (r.status === 'checked_in' || r.status === 'checked_out'))
        .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber)),
    [reservations, t],
  );

  const checkOut = async (id: string) => {
    const r = reservations.find((x) => x.id === id);
    if (!r) return;
    await db.saveReservation({ id, status: 'checked_out', checkedOutAt: new Date().toISOString() });
    // Mark room dirty for housekeeping
    const room = rooms.find((x) => x.id === r.roomId);
    if (room) await db.saveRoom({ id: room.id, status: 'dirty' });
    await refresh();
    toast.show(`${r.guestName} checked out · room set to Dirty`, 'success');
  };

  return (
    <AppShell title="Departures" subtitle={`${list.length} scheduled today`}>
      {list.length === 0 ? (
        <EmptyState testID="departures-empty" icon="log-out-outline" title="No departures today" subtitle="Guests scheduled to check out today will appear here." />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <View testID={`departure-${item.id}`} style={styles.card}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.guestName}</Text>
                  <Text style={styles.meta}>Room {item.roomNumber} · Departs {fmtDate(item.checkOut)}</Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
              <View style={styles.rowBot}>
                <Text style={styles.metaSm}>{item.confirmationCode}</Text>
                <Text style={styles.amount}>{currency(item.totalAmount)}</Text>
              </View>
              {item.status === 'checked_in' ? (
                <Pressable
                  testID={`checkout-${item.id}`}
                  onPress={() => checkOut(item.id)}
                  style={styles.primary}
                >
                  <Ionicons name="log-out" size={16} color={colors.onBrandPrimary} />
                  <Text style={styles.primaryText}>Check Out</Text>
                </Pressable>
              ) : (
                <View style={styles.doneRow}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                  <Text style={styles.doneText}>Checked out</Text>
                </View>
              )}
            </View>
          )}
        />
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  rowBot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  metaSm: { fontSize: 12, color: colors.onSurfaceTertiary },
  amount: { fontSize: 15, fontWeight: '700', color: colors.brandPrimary },
  primary: { flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 12, marginTop: spacing.md },
  primaryText: { color: colors.onBrandPrimary, fontWeight: '700' },
  doneRow: { flexDirection: 'row', gap: 4, alignItems: 'center', marginTop: spacing.sm },
  doneText: { color: colors.success, fontSize: 12, fontWeight: '600' },
});
