import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import dayjs from 'dayjs';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import { colors, radius, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';

// Availability: 7-day grid, rows = rooms, cols = days. Shows sold/OOO/available per cell.
export default function Availability() {
  const { rooms, reservations, refresh } = useStore();
  const router = useRouter();
  const [offset, setOffset] = useState(0); // day offset
  const [sortBy, setSortBy] = useState<'number' | 'floor' | 'type'>('number');

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const start = dayjs().add(offset, 'day').startOf('day');
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => start.add(i, 'day')), [start]);

  const sortedRooms = useMemo(() => {
    const copy = rooms.slice();
    if (sortBy === 'floor') copy.sort((a, b) => a.floor - b.floor || a.number.localeCompare(b.number, undefined, { numeric: true }));
    else if (sortBy === 'type') copy.sort((a, b) => a.type.localeCompare(b.type) || a.number.localeCompare(b.number, undefined, { numeric: true }));
    else copy.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));
    return copy;
  }, [rooms, sortBy]);

  const cellStatus = (roomId: string, day: dayjs.Dayjs) => {
    const room = rooms.find((r) => r.id === roomId);
    if (!room) return 'available' as const;
    if (room.status === 'out_of_order' || room.status === 'maintenance') return 'oo' as const;
    const d = day.format('YYYY-MM-DD');
    const res = reservations.find((r) => {
      if (r.roomId !== roomId) return false;
      if (r.status === 'cancelled' || r.status === 'no_show') return false;
      return r.checkIn <= d && r.checkOut > d;
    });
    if (res) return 'sold' as const;
    return 'available' as const;
  };

  const summary = useMemo(() => {
    const dayStr = start.format('YYYY-MM-DD');
    let sold = 0, oo = 0, avail = 0;
    for (const r of rooms) {
      const s = cellStatus(r.id, start);
      if (s === 'sold') sold++;
      else if (s === 'oo') oo++;
      else avail++;
    }
    return { sold, oo, avail, total: rooms.length, dayStr };
  }, [rooms, reservations, start]);

  return (
    <AppShell title="Availability" subtitle={`Week of ${start.format('MMM D')}`}>
      {rooms.length === 0 ? (
        <EmptyState
          testID="availability-empty"
          icon="bed-outline"
          title="No rooms configured"
          subtitle="Add rooms first to see availability."
          actionLabel="Add Room"
          onAction={() => router.replace('/room-form')}
        />
      ) : (
        <View style={{ flex: 1 }}>
          <View style={styles.summaryRow}>
            <View style={styles.pill}><Text style={styles.pillLabel}>Total</Text><Text style={styles.pillValue}>{summary.total}</Text></View>
            <View style={[styles.pill, { backgroundColor: '#E8F1EA' }]}><Text style={styles.pillLabel}>Available</Text><Text style={[styles.pillValue, { color: '#2E5C36' }]}>{summary.avail}</Text></View>
            <View style={[styles.pill, { backgroundColor: '#E4EBF3' }]}><Text style={styles.pillLabel}>Sold</Text><Text style={[styles.pillValue, { color: '#2A466E' }]}>{summary.sold}</Text></View>
            <View style={[styles.pill, { backgroundColor: '#F1E7DA' }]}><Text style={styles.pillLabel}>OOO</Text><Text style={[styles.pillValue, { color: '#8B5B1E' }]}>{summary.oo}</Text></View>
          </View>

          <View style={styles.navRow}>
            <Pressable testID="prev-week" onPress={() => setOffset((o) => o - 7)} style={styles.navBtn}>
              <Ionicons name="chevron-back" size={18} color={colors.onSurface} />
              <Text style={styles.navText}>Prev</Text>
            </Pressable>
            <Pressable testID="today-week" onPress={() => setOffset(0)} style={styles.navBtn}>
              <Text style={styles.navText}>Today</Text>
            </Pressable>
            <Pressable testID="next-week" onPress={() => setOffset((o) => o + 7)} style={styles.navBtn}>
              <Text style={styles.navText}>Next</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurface} />
            </Pressable>
          </View>

          <View style={styles.sortRow}>
            <Text style={styles.sortLabel}>Sort by</Text>
            {(['number', 'floor', 'type'] as const).map((k) => (
              <Pressable
                key={k}
                onPress={() => setSortBy(k)}
                testID={`sort-${k}`}
                style={[styles.sortChip, sortBy === k && styles.sortChipActive]}
              >
                <Text style={[styles.sortChipText, sortBy === k && styles.sortChipTextActive]}>
                  {k === 'number' ? 'Room #' : k === 'floor' ? 'Floor' : 'Type'}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={styles.headerRow}>
                <View style={[styles.roomHeader, styles.stickyLeft]}>
                  <Text style={styles.roomHeaderText}>Room</Text>
                </View>
                {days.map((d) => (
                  <View key={d.toString()} style={styles.dayHeader}>
                    <Text style={styles.dayHeaderDow}>{d.format('ddd')}</Text>
                    <Text style={styles.dayHeaderNum}>{d.format('D')}</Text>
                  </View>
                ))}
              </View>
              <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl }} showsVerticalScrollIndicator={false}>
                {sortedRooms.map((r) => (
                  <View key={r.id} style={styles.row}>
                    <View style={[styles.roomCell, styles.stickyLeft]}>
                      <Text style={styles.roomNum}>{r.number}</Text>
                      <Text style={styles.roomType}>{r.type} · F{r.floor}</Text>
                    </View>
                    {days.map((d) => {
                      const st = cellStatus(r.id, d);
                      const bg = st === 'sold' ? '#E4EBF3' : st === 'oo' ? '#F1E7DA' : '#E8F1EA';
                      const fg = st === 'sold' ? '#2A466E' : st === 'oo' ? '#8B5B1E' : '#2E5C36';
                      return (
                        <View key={d.toString()} style={[styles.cell, { backgroundColor: bg }]}>
                          <Text style={[styles.cellText, { color: fg }]}>
                            {st === 'sold' ? '●' : st === 'oo' ? '◌' : '○'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                ))}
              </ScrollView>
            </View>
          </ScrollView>
        </View>
      )}
    </AppShell>
  );
}

const CELL_W = 52;
const ROOM_W = 84;

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg, paddingBottom: spacing.sm },
  pill: { flex: 1, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', borderWidth: 1, borderColor: colors.divider },
  pillLabel: { fontSize: 10, color: colors.onSurfaceTertiary, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  pillValue: { fontSize: 18, fontWeight: '800', color: colors.onSurface, marginTop: 2 },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  navBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 8 },
  navText: { fontSize: 13, fontWeight: '600', color: colors.onSurface },
  headerRow: { flexDirection: 'row', paddingHorizontal: spacing.lg },
  roomHeader: { width: ROOM_W, paddingVertical: spacing.sm, backgroundColor: colors.surfaceTertiary },
  stickyLeft: { borderRightWidth: 1, borderRightColor: colors.divider },
  roomHeaderText: { fontSize: 11, fontWeight: '700', color: colors.onSurfaceTertiary, textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: 8 },
  dayHeader: { width: CELL_W, paddingVertical: 6, alignItems: 'center', backgroundColor: colors.surfaceTertiary },
  dayHeaderDow: { fontSize: 10, color: colors.onSurfaceTertiary, fontWeight: '700', textTransform: 'uppercase' },
  dayHeaderNum: { fontSize: 15, fontWeight: '800', color: colors.onSurface, marginTop: 2 },
  row: { flexDirection: 'row', paddingHorizontal: spacing.lg, marginTop: 4 },
  roomCell: { width: ROOM_W, paddingHorizontal: 8, paddingVertical: 8, justifyContent: 'center', backgroundColor: colors.surfaceSecondary },
  roomNum: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  roomType: { fontSize: 10, color: colors.onSurfaceTertiary, marginTop: 2 },
  cell: { width: CELL_W, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: 2, borderRadius: 6 },
  cellText: { fontSize: 16, fontWeight: '700' },
  sortRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm, flexWrap: 'wrap' },
  sortLabel: { fontSize: 11, fontWeight: '700', color: colors.onSurfaceTertiary, textTransform: 'uppercase', letterSpacing: 0.5, marginRight: 4 },
  sortChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  sortChipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  sortChipText: { fontSize: 11, fontWeight: '700', color: colors.onSurfaceTertiary },
  sortChipTextActive: { color: colors.brandPrimary },
});
