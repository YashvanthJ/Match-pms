import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import dayjs from 'dayjs';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency } from '@/src/utils/date';
import { clearRecent, getRecent, RecentEntry } from '@/src/utils/recent';

export default function RecentlyViewed() {
  const { reservations, refresh } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [recent, setRecent] = useState<RecentEntry[]>([]);

  const load = useCallback(async () => {
    setRecent(await getRecent());
    await refresh();
  }, [refresh]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Resolve entries → full reservations (skip any that were deleted)
  const items = useMemo(() => {
    return recent
      .map((e) => {
        const r = reservations.find((x) => x.id === e.id);
        return r ? { entry: e, res: r } : null;
      })
      .filter(Boolean) as { entry: RecentEntry; res: typeof reservations[number] }[];
  }, [recent, reservations]);

  const doClear = async () => {
    await clearRecent();
    setRecent([]);
    toast.show('Recently viewed cleared', 'info');
  };

  const Clear = items.length > 0 ? (
    <Pressable onPress={doClear} testID="recent-clear-button" style={styles.headerBtn}>
      <Ionicons name="trash-outline" size={16} color={colors.error} />
      <Text style={styles.headerBtnText}>Clear</Text>
    </Pressable>
  ) : null;

  return (
    <AppShell title="Recently Viewed" subtitle={`${items.length} reservation${items.length !== 1 ? 's' : ''}`} rightAction={Clear}>
      {items.length === 0 ? (
        <EmptyState
          testID="recent-empty"
          icon="time-outline"
          title="Nothing viewed yet"
          subtitle="Reservations you open will appear here for one-tap re-access. Perfect for jumping between guests during a busy shift."
          actionLabel="Browse reservations"
          onAction={() => router.replace('/reservations')}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(x) => x.entry.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`recent-${item.res.id}`}
              onPress={() => router.replace({ pathname: '/reservation-form', params: { id: item.res.id } })}
              style={styles.card}
            >
              <View style={styles.rowTop}>
                <View style={[styles.dot, { backgroundColor: item.res.dnr ? colors.error : '#3B7DDD' }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{item.res.guestName || 'Unnamed guest'}</Text>
                  <Text style={styles.code}>{item.res.confirmationCode} · Room {item.res.roomNumber || '—'}</Text>
                </View>
                <StatusBadge status={item.res.status} />
              </View>
              <View style={styles.rowBot}>
                <View style={styles.iconRow}>
                  <Ionicons name="time-outline" size={13} color={colors.onSurfaceTertiary} />
                  <Text style={styles.meta}>Viewed {dayjs(item.entry.viewedAt).format('MMM D, h:mm A')}</Text>
                </View>
                <Text style={styles.amount}>{currency(item.res.totalAmount)}</Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  headerBtn: { flexDirection: 'row', gap: 4, alignItems: 'center', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8, borderWidth: 1, borderColor: colors.error },
  headerBtnText: { color: colors.error, fontWeight: '700', fontSize: 13 },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  code: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  rowBot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary },
  amount: { fontSize: 14, fontWeight: '700', color: colors.brandPrimary },
});
