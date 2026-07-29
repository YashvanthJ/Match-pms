import React, { useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';
import { currency, fmtDate, isBetween, today } from '@/src/utils/date';

export default function InHouse() {
  const { reservations, refresh } = useStore();
  const router = useRouter();

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const t = today();
  const list = useMemo(
    () =>
      reservations
        .filter((r) => r.status === 'checked_in' && isBetween(t, r.checkIn, r.checkOut))
        .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber)),
    [reservations, t],
  );

  return (
    <AppShell title="In House" subtitle={`${list.length} guest${list.length !== 1 ? 's' : ''} in-house`}>
      {list.length === 0 ? (
        <EmptyState testID="inhouse-empty" icon="people-outline" title="No guests in-house" subtitle="Guests currently checked in will appear here." />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`inhouse-${item.id}`}
              onPress={() => router.replace({ pathname: '/reservation-form', params: { id: item.id } })}
              style={styles.card}
            >
              <View style={styles.rowTop}>
                <View style={styles.roomBadge}>
                  <Text style={styles.roomBadgeText}>{item.roomNumber || '—'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.guestName}</Text>
                  <Text style={styles.meta}>Departs {fmtDate(item.checkOut)}</Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
              <View style={styles.rowBot}>
                <View style={styles.iconRow}>
                  <Ionicons name="people-outline" size={13} color={colors.onSurfaceTertiary} />
                  <Text style={styles.metaSm}>{item.adults + item.children} guest{item.adults + item.children !== 1 ? 's' : ''}</Text>
                </View>
                <Text style={styles.amount}>{currency(item.totalAmount)}</Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  roomBadge: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  roomBadgeText: { color: colors.brandPrimary, fontWeight: '800', fontSize: 15 },
  name: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  rowBot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  iconRow: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  metaSm: { fontSize: 12, color: colors.onSurfaceTertiary },
  amount: { fontSize: 15, fontWeight: '700', color: colors.brandPrimary },
});
