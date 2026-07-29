import React, { useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, spacing } from '@/src/theme';
import db from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency, fmtDate, today } from '@/src/utils/date';
import { buildRegCardHtml, buildRegCardText } from '@/src/utils/documents';
import { printDocument } from '@/src/utils/print';

export default function Arrivals() {
  const { reservations, rooms, ratePlans, user, refresh } = useStore();
  const router = useRouter();
  const toast = useToast();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const t = today();
  const list = useMemo(
    () =>
      reservations
        .filter((r) => r.checkIn === t && r.status !== 'cancelled')
        .sort((a, b) => a.guestName.localeCompare(b.guestName)),
    [reservations, t],
  );

  const checkIn = async (id: string) => {
    const r = reservations.find((x) => x.id === id);
    if (!r) return;
    await db.saveReservation({ id, status: 'checked_in', checkedInAt: new Date().toISOString() });
    await refresh();
    toast.show(`${r.guestName} checked in · printing reg card…`, 'success');
    const updated = { ...r, status: 'checked_in' as const, checkedInAt: new Date().toISOString() };
    const room = rooms.find((x) => x.id === r.roomId);
    const ratePlan = ratePlans.find((x) => x.id === r.ratePlanId);
    await printDocument({
      title: 'Registration Card',
      html: buildRegCardHtml({ reservation: updated, room, ratePlan, staff: user?.displayName || 'Front Desk' }),
      text: buildRegCardText({ reservation: updated, room, ratePlan, staff: user?.displayName || 'Front Desk' }),
    });
  };

  const markNoShow = async (id: string) => {
    const r = reservations.find((x) => x.id === id);
    if (!r) return;
    await db.saveReservation({ id, status: 'no_show' });
    await refresh();
    toast.show(`${r.guestName} marked as no-show`, 'info');
  };

  return (
    <AppShell title="Arrivals" subtitle={`${list.length} scheduled today`}>
      {list.length === 0 ? (
        <EmptyState
          testID="arrivals-empty"
          icon="log-in-outline"
          title="No arrivals today"
          subtitle="New reservations arriving today will appear here."
          actionLabel="New Reservation"
          onAction={() => router.replace('/reservation-form')}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <View style={styles.card} testID={`arrival-${item.id}`}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.guestName}</Text>
                  <Text style={styles.code}>{item.confirmationCode} · Room {item.roomNumber}</Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
              <View style={styles.rowMid}>
                <Text style={styles.meta}>{fmtDate(item.checkIn)} → {fmtDate(item.checkOut)}</Text>
                <Text style={styles.amount}>{currency(item.totalAmount)}</Text>
              </View>
              {item.status === 'checked_in' ? (
                <View style={styles.doneRow}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                  <Text style={styles.doneText}>Checked in</Text>
                </View>
              ) : item.status === 'no_show' ? (
                <View style={styles.doneRow}>
                  <Ionicons name="close-circle" size={16} color={colors.error} />
                  <Text style={[styles.doneText, { color: colors.error }]}>Marked no-show</Text>
                </View>
              ) : (
                <View style={styles.actions}>
                  <Pressable
                    testID={`checkin-${item.id}`}
                    onPress={() => checkIn(item.id)}
                    style={styles.primary}
                  >
                    <Ionicons name="log-in" size={16} color={colors.onBrandPrimary} />
                    <Text style={styles.primaryText}>Check In</Text>
                  </Pressable>
                  <Pressable
                    testID={`noshow-${item.id}`}
                    onPress={() => markNoShow(item.id)}
                    style={styles.secondary}
                  >
                    <Text style={styles.secondaryText}>No Show</Text>
                  </Pressable>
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
  code: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  rowMid: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary },
  amount: { fontSize: 15, fontWeight: '700', color: colors.brandPrimary },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  primary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 10 },
  primaryText: { color: colors.onBrandPrimary, fontWeight: '700' },
  secondary: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, paddingVertical: 10, borderWidth: 1, borderColor: colors.border },
  secondaryText: { color: colors.onSurface, fontWeight: '600' },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.sm },
  doneText: { color: colors.success, fontSize: 12, fontWeight: '600' },
});
