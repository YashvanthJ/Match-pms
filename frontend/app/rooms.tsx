import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, spacing } from '@/src/theme';
import db, { RoomStatus } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency } from '@/src/utils/date';

type StatusFilter = 'all' | RoomStatus;
const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'clean', label: 'Clean' },
  { key: 'dirty', label: 'Dirty' },
  { key: 'out_of_order', label: 'Out of Order' },
  { key: 'maintenance', label: 'Maintenance' },
];

export default function Rooms() {
  const { rooms, refresh } = useStore();
  const router = useRouter();
  const toast = useToast();
  const [filter, setFilter] = useState<StatusFilter>('all');

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const list = useMemo(() => {
    let l = rooms;
    if (filter !== 'all') l = l.filter((r) => r.status === filter);
    return l.slice().sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
  }, [rooms, filter]);

  const setStatus = async (id: string, status: RoomStatus) => {
    await db.saveRoom({ id, status });
    await refresh();
    toast.show('Room status updated', 'success');
  };

  const Btn = (
    <Pressable onPress={() => router.replace('/room-form')} testID="new-room-button" style={styles.headerBtn}>
      <Ionicons name="add" size={18} color={colors.onBrandPrimary} />
      <Text style={styles.headerBtnText}>Room</Text>
    </Pressable>
  );

  return (
    <AppShell title="Rooms" subtitle={`${rooms.length} rooms configured`} rightAction={Btn}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 56 }}
        contentContainerStyle={styles.chipsRow}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              testID={`rooms-filter-${f.key}`}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {list.length === 0 ? (
        <EmptyState
          testID="rooms-empty"
          icon="bed-outline"
          title={rooms.length === 0 ? 'No rooms configured' : 'No rooms match filter'}
          subtitle={rooms.length === 0 ? 'Add your first room to start taking reservations.' : 'Try a different filter.'}
          actionLabel={rooms.length === 0 ? 'Add Room' : undefined}
          onAction={rooms.length === 0 ? () => router.replace('/room-form') : undefined}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`room-${item.id}`}
              onPress={() => router.replace({ pathname: '/room-form', params: { id: item.id } })}
              style={styles.card}
            >
              <View style={styles.rowTop}>
                <View style={styles.numBadge}>
                  <Text style={styles.numText}>{item.number}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.type}>{item.type}</Text>
                  <Text style={styles.meta}>
                    Floor {item.floor}
                    {item.taxExempt ? ' · Tax Exempt' : ` · Tax ${(item.stateTax + item.cityTax + item.countyTax).toFixed(1)}%`}
                    {item.barRate ? ` · BAR $${item.barRate.toFixed(0)}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <StatusBadge status={item.status} />
                  <Text style={styles.rate}>{currency(item.baseRate)}</Text>
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm }}>
                <View style={styles.actions}>
                  {(['clean', 'dirty', 'out_of_order', 'maintenance'] as RoomStatus[]).map((s) => (
                    <Pressable
                      key={s}
                      testID={`room-${item.id}-status-${s}`}
                      onPress={() => setStatus(item.id, s)}
                      style={[styles.actionBtn, item.status === s && styles.actionBtnActive]}
                    >
                      <Text style={[styles.actionText, item.status === s && styles.actionTextActive]}>
                        {s === 'out_of_order' ? 'OOO' : s === 'maintenance' ? 'Maint.' : s === 'clean' ? 'Clean' : 'Dirty'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </Pressable>
          )}
        />
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  headerBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brandPrimary, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8 },
  headerBtnText: { color: colors.onBrandPrimary, fontWeight: '700', marginLeft: 4, fontSize: 13 },
  chipsRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm, alignItems: 'center' },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurfaceTertiary, fontWeight: '600', fontSize: 12 },
  chipTextActive: { color: colors.brandPrimary },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  rowTop: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  numBadge: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.brandPrimary, fontWeight: '800', fontSize: 16 },
  type: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  rate: { fontSize: 13, fontWeight: '700', color: colors.brandPrimary, marginTop: 4 },
  actions: { flexDirection: 'row', gap: spacing.xs },
  actionBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceTertiary },
  actionBtnActive: { backgroundColor: colors.brandPrimary },
  actionText: { fontSize: 11, fontWeight: '700', color: colors.onSurfaceTertiary },
  actionTextActive: { color: colors.onBrandPrimary },
});
