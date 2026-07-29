import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';
import { currency, fmtDate } from '@/src/utils/date';

type Filter = 'all' | 'booked' | 'checked_in' | 'checked_out' | 'no_show' | 'cancelled';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'booked', label: 'Booked' },
  { key: 'checked_in', label: 'In House' },
  { key: 'checked_out', label: 'Departed' },
  { key: 'no_show', label: 'No Show' },
  { key: 'cancelled', label: 'Cancelled' },
];

export default function Reservations() {
  const { reservations, refresh } = useStore();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const list = useMemo(() => {
    let l = reservations;
    if (filter !== 'all') l = l.filter((r) => r.status === filter);
    if (q.trim()) {
      const s = q.toLowerCase();
      l = l.filter(
        (r) =>
          r.guestName.toLowerCase().includes(s) ||
          r.confirmationCode.toLowerCase().includes(s) ||
          r.roomNumber.toLowerCase().includes(s) ||
          (r.phone || '').toLowerCase().includes(s) ||
          (r.email || '').toLowerCase().includes(s),
      );
    }
    return l.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [reservations, filter, q]);

  const New = (
    <Pressable
      onPress={() => router.replace('/reservation-form')}
      testID="new-reservation-button"
      style={styles.headerBtn}
    >
      <Ionicons name="add" size={18} color={colors.onBrandPrimary} />
      <Text style={styles.headerBtnText}>New</Text>
    </Pressable>
  );

  return (
    <AppShell title="Reservations" subtitle={`${reservations.length} total`} rightAction={New}>
      <View style={styles.searchWrap}>
        <View style={styles.search}>
          <Ionicons name="search" size={16} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Guest, room, code, phone, or email"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            testID="reservations-search"
          />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
        style={styles.chipsScroll}
      >
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              testID={`filter-${f.key}`}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {list.length === 0 ? (
        <EmptyState
          testID="reservations-empty"
          icon="calendar-outline"
          title="No reservations yet"
          subtitle="Create your first reservation to get started with StarMax-PMS."
          actionLabel="New Reservation"
          onAction={() => router.replace('/reservation-form')}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.replace({ pathname: '/reservation-form', params: { id: item.id } })}
              testID={`reservation-${item.id}`}
              style={styles.card}
            >
              <View style={styles.rowTop}>
                <View style={[styles.dot, { backgroundColor: item.dnr ? colors.error : '#3B7DDD' }]} testID={item.dnr ? `dot-dnr-${item.id}` : `dot-regular-${item.id}`} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>{item.guestName || 'Unnamed guest'}</Text>
                  <Text style={styles.code}>{item.confirmationCode}{item.phone ? ' · ' + item.phone : ''}</Text>
                </View>
                <StatusBadge status={item.status} />
              </View>
              <View style={styles.rowMid}>
                <View style={styles.iconRow}>
                  <Ionicons name="bed-outline" size={14} color={colors.onSurfaceTertiary} />
                  <Text style={styles.metaText}>Room {item.roomNumber || '—'}</Text>
                </View>
                <View style={styles.iconRow}>
                  <Ionicons name="calendar-outline" size={14} color={colors.onSurfaceTertiary} />
                  <Text style={styles.metaText}>
                    {fmtDate(item.checkIn)} → {fmtDate(item.checkOut)}
                  </Text>
                </View>
              </View>
              <View style={styles.rowBot}>
                <Text style={styles.metaText}>
                  {item.adults} adult{item.adults !== 1 ? 's' : ''}
                  {item.children ? ` · ${item.children} child` : ''}
                </Text>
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
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandPrimary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  headerBtnText: { color: colors.onBrandPrimary, fontWeight: '700', marginLeft: 4, fontSize: 13 },
  searchWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, marginLeft: spacing.sm, paddingVertical: 12, color: colors.onSurface, fontSize: 14 },
  chipsScroll: { maxHeight: 56 },
  chipsRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm, alignItems: 'center' },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurfaceTertiary, fontWeight: '600', fontSize: 12 },
  chipTextActive: { color: colors.brandPrimary },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontSize: 16, fontWeight: '700', color: colors.onSurface },
  code: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2, letterSpacing: 0.5 },
  rowMid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: colors.onSurfaceTertiary },
  rowBot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  amount: { fontSize: 16, fontWeight: '800', color: colors.brandPrimary },
});
