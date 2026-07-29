import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import DaySummaryModal from '@/src/components/DaySummaryModal';
import { colors, radius, shadow, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';
import { currency, fmtDateLong, isBetween, today } from '@/src/utils/date';
import { getRecent, RecentEntry } from '@/src/utils/recent';

type MetricProps = {
  label: string;
  value: string;
  hint?: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint?: string;
  onPress?: () => void;
  testID?: string;
};

function Metric({ label, value, hint, icon, tint = colors.brandPrimary, onPress, testID }: MetricProps) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.cardTopRow}>
        <View style={[styles.iconWrap, { backgroundColor: tint + '22' }]}>
          <Ionicons name={icon} size={18} color={tint} />
        </View>
        <Text style={styles.cardLabel} numberOfLines={1}>{label}</Text>
      </View>
      <Text style={styles.cardValue} numberOfLines={1}>{value}</Text>
      {hint ? <Text style={styles.cardHint} numberOfLines={2}>{hint}</Text> : null}
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.xl }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.grid}>{children}</View>
    </View>
  );
}

export default function Dashboard() {
  const { rooms, reservations, houseAccounts, reminders, user, refresh } = useStore();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [recent, setRecent] = useState<RecentEntry[]>([]);

  useFocusEffect(useCallback(() => {
    refresh();
    getRecent().then(setRecent);
  }, [refresh]));

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const stats = useMemo(() => {
    const t = today();
    const totalRooms = rooms.length;
    const oo = rooms.filter((r) => r.status === 'out_of_order' || r.status === 'maintenance').length;
    const dirty = rooms.filter((r) => r.status === 'dirty').length;
    const clean = rooms.filter((r) => r.status === 'clean').length;
    const taxExempt = rooms.filter((r) => r.taxExempt).length;

    const inHouseRes = reservations.filter(
      (r) => r.status === 'checked_in' && isBetween(t, r.checkIn, r.checkOut),
    );
    const stayOvers = inHouseRes.filter((r) => r.checkIn !== t).length;
    const arrivals = reservations.filter((r) => r.checkIn === t && r.status !== 'cancelled' && r.status !== 'no_show');
    const arrivalsCheckedIn = arrivals.filter((r) => r.status === 'checked_in').length;
    const departures = reservations.filter((r) => r.checkOut === t && (r.status === 'checked_in' || r.status === 'checked_out'));
    const checkedOut = departures.filter((r) => r.status === 'checked_out').length;
    const noShow = reservations.filter((r) => r.checkIn === t && r.status === 'no_show').length;

    const sold = inHouseRes.length;
    const available = Math.max(0, totalRooms - sold - oo);

    const bookedToday = reservations.filter((r) => (r.createdAt || '').slice(0, 10) === t).length;
    const advanceDepositsList = reservations.filter((r) => r.depositAmount > 0 && r.status === 'booked');
    const depositsPaid = advanceDepositsList.filter((r) => r.depositPaid).length;
    const depositsPending = advanceDepositsList.length - depositsPaid;

    // Revenue: sum room revenue for in-house today
    const roomRevenue = inHouseRes.reduce((acc, r) => acc + (r.nightlyRate || 0), 0);
    const occupancy = totalRooms > 0 ? (sold / totalRooms) * 100 : 0;
    const occWithoutOOO = totalRooms - oo > 0 ? (sold / (totalRooms - oo)) * 100 : 0;
    const adr = sold > 0 ? roomRevenue / sold : 0;
    const revpar = totalRooms > 0 ? roomRevenue / totalRooms : 0;

    const unreadReminders = reminders.filter((r) => !r.read).length;

    return {
      totalRooms, oo, dirty, clean, taxExempt,
      inHouse: inHouseRes.length, stayOvers, arrivalsTotal: arrivals.length, arrivalsCheckedIn,
      departuresTotal: departures.length, checkedOut,
      sold, available, bookedToday,
      depositsPaid, depositsPending, advanceDepositsTotal: advanceDepositsList.length,
      noShow,
      roomRevenue, occupancy, occWithoutOOO, adr, revpar,
      houseAccountsCount: houseAccounts.length,
      houseAccountRevenue: houseAccounts.reduce((a, x) => a + (x.balance || 0), 0),
      unreadReminders,
      remindersCount: reminders.length,
    };
  }, [rooms, reservations, houseAccounts, reminders]);

  const NewResBtn = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Pressable
        onPress={() => setShowSummary(true)}
        testID="day-summary-open-button"
        style={({ pressed }) => [styles.headerBtnGhost, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="document-text-outline" size={18} color={colors.brandPrimary} />
      </Pressable>
      <Pressable
        onPress={() => router.replace('/reservation-form')}
        testID="new-reservation-header-button"
        style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.85 }]}
      >
        <Ionicons name="add" size={18} color={colors.onBrandPrimary} />
        <Text style={styles.headerBtnText}>New</Text>
      </Pressable>
    </View>
  );

  return (
    <AppShell title="Dashboard" subtitle={fmtDateLong() + ' · Offline-ready'} rightAction={NewResBtn}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brandPrimary} />}
      >
        {/* Hero KPI */}
        <View style={styles.hero} testID="metric-occupancy">
          <Text style={styles.heroLabel}>Occupancy</Text>
          <Text style={styles.heroValue}>{stats.occupancy.toFixed(1)}%</Text>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroSubLabel}>ADR</Text>
              <Text style={styles.heroSubValue}>{currency(stats.adr)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroSubLabel}>RevPAR</Text>
              <Text style={styles.heroSubValue}>{currency(stats.revpar)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroSubLabel}>Room Revenue</Text>
              <Text style={styles.heroSubValue}>{currency(stats.roomRevenue)}</Text>
            </View>
          </View>
        </View>

        {/* Recently Viewed strip */}
        {(() => {
          const recentRes = recent
            .map((e) => reservations.find((r) => r.id === e.id))
            .filter(Boolean)
            .slice(0, 8) as typeof reservations;
          if (recentRes.length === 0) return null;
          return (
            <View style={styles.recentWrap} testID="recent-strip">
              <View style={styles.recentHeader}>
                <Text style={styles.sectionTitle}>Recently Viewed</Text>
                <Pressable onPress={() => router.push('/recently-viewed')} testID="recent-see-all">
                  <Text style={styles.recentLink}>See all</Text>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
                {recentRes.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => router.replace({ pathname: '/reservation-form', params: { id: r.id } })}
                    testID={`recent-chip-${r.id}`}
                    style={styles.recentChip}
                  >
                    <View style={styles.recentChipHead}>
                      <View style={[styles.recentDot, { backgroundColor: r.dnr ? colors.error : '#3B7DDD' }]} />
                      <Text style={styles.recentRoom}>Rm {r.roomNumber || '—'}</Text>
                    </View>
                    <Text style={styles.recentName} numberOfLines={1}>{r.guestName || 'Unnamed'}</Text>
                    <Text style={styles.recentCode}>{r.confirmationCode}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          );
        })()}


        <Section title="House">
          <Metric testID="metric-inhouse" label="In House" value={String(stats.inHouse)} hint={`Stay Overs: ${stats.stayOvers} · Arrivals: ${stats.arrivalsTotal}`} icon="people-outline" onPress={() => router.push('/inhouse')} />
          <Metric testID="metric-departures" label="Departures" value={String(stats.departuresTotal)} hint={`Total: ${stats.departuresTotal} · Checked Out: ${stats.checkedOut}`} icon="log-out-outline" tint={colors.warning} onPress={() => router.push('/departures')} />
          <Metric testID="metric-dirty" label="Dirty Rooms" value={String(stats.dirty)} hint={`Today: ${stats.dirty} · Rollover: 0`} icon="water-outline" tint={colors.error} onPress={() => router.push('/rooms')} />
          <Metric testID="metric-ready" label="Ready Rooms" value={String(stats.clean)} hint={`Total: ${stats.clean} · Clean: ${stats.clean}`} icon="checkmark-done-outline" tint={colors.success} onPress={() => router.push('/rooms')} />
        </Section>

        <Section title="Bookings">
          <Metric testID="metric-arrivals" label="Arrivals" value={String(stats.arrivalsTotal)} hint={`Total: ${stats.arrivalsTotal} · Checked In: ${stats.arrivalsCheckedIn}`} icon="log-in-outline" onPress={() => router.push('/arrivals')} />
          <Metric testID="metric-noshow" label="No Show / Late Cancel" value={String(stats.noShow)} hint={' '} icon="close-circle-outline" tint={colors.error} onPress={() => router.push('/reservations')} />
          <Metric testID="metric-deposits" label="Advance Deposits" value={String(stats.advanceDepositsTotal)} hint={`Paid: ${stats.depositsPaid} · Pending: ${stats.depositsPending}`} icon="cash-outline" tint={colors.warning} onPress={() => router.push('/reservations')} />
          <Metric testID="metric-bookedtoday" label="Booked Today" value={String(stats.bookedToday)} hint={`Today: ${stats.bookedToday}`} icon="calendar-outline" onPress={() => router.push('/reservations')} />
        </Section>

        <Section title="Availability">
          <Metric testID="metric-total" label="Total Rooms" value={String(stats.totalRooms)} icon="bed-outline" onPress={() => router.push('/availability')} />
          <Metric testID="metric-oo" label="Out Of Order" value={String(stats.oo)} icon="construct-outline" tint={colors.warning} onPress={() => router.push('/rooms')} />
          <Metric testID="metric-sold" label="Sold" value={String(stats.sold)} icon="lock-closed-outline" tint={colors.success} onPress={() => router.push('/inhouse')} />
          <Metric testID="metric-available" label="Available" value={String(stats.available)} icon="lock-open-outline" onPress={() => router.push('/availability')} />
        </Section>

        <Section title="Rooms">
          <Metric testID="metric-clean" label="Clean" value={String(stats.clean)} icon="checkmark-done-outline" tint={colors.success} onPress={() => router.push('/rooms')} />
          <Metric testID="metric-dirty2" label="Dirty" value={String(stats.dirty)} icon="water-outline" tint={colors.error} onPress={() => router.push('/rooms')} />
          <Metric testID="metric-taxexempt" label="Tax Exempt" value={String(stats.taxExempt)} icon="ribbon-outline" />
          <Metric testID="metric-maintenance" label="Maintenance / OOO" value={String(stats.oo)} icon="construct-outline" tint={colors.warning} />
        </Section>

        <Section title="Other Activity">
          <Metric testID="metric-ha-revenue" label="House Account Revenue" value={currency(stats.houseAccountRevenue)} icon="wallet-outline" onPress={() => router.push('/house-accounts')} />
          <Metric testID="metric-misc" label="Other Misc Revenue" value={currency(0)} hint="Reservation: $0.00 · Group: $0.00" icon="pie-chart-outline" />
          <Metric testID="metric-ha" label="House Accounts" value={String(stats.houseAccountsCount)} icon="briefcase-outline" onPress={() => router.push('/house-accounts')} />
          <Metric testID="metric-reminders" label="Reminders" value={String(stats.remindersCount)} hint={`Unread: ${stats.unreadReminders}`} icon="notifications-outline" tint={colors.warning} onPress={() => router.push('/reminders')} />
        </Section>

        <Pressable
          onPress={() => setShowSummary(true)}
          testID="day-summary-cta"
          style={styles.summaryCta}
        >
          <View style={styles.summaryCtaIcon}>
            <Ionicons name="document-text" size={20} color={colors.brandPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryCtaTitle}>Generate shift handover</Text>
            <Text style={styles.summaryCtaSub}>Copy, email, or share today's KPIs with owners.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceTertiary} />
        </Pressable>
      </ScrollView>

      <DaySummaryModal
        visible={showSummary}
        onClose={() => setShowSummary(false)}
        rooms={rooms}
        reservations={reservations}
        houseAccounts={houseAccounts}
        reminders={reminders}
        preparedBy={user?.displayName}
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.brandPrimary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadow.raised,
  },
  heroLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  heroValue: { color: '#FFF', fontSize: 44, fontWeight: '800', marginTop: 4 },
  heroRow: { flexDirection: 'row', marginTop: spacing.md, gap: spacing.md },
  heroSubLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  heroSubValue: { color: '#FFF', fontSize: 15, fontWeight: '700', marginTop: 2 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.onSurfaceTertiary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: {
    width: '48%',
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.sm },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: { fontSize: 12, color: colors.onSurfaceTertiary, fontWeight: '600', flex: 1 },
  cardValue: { fontSize: 24, fontWeight: '800', color: colors.onSurface },
  cardHint: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 4 },
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandPrimary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  headerBtnGhost: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnText: { color: colors.onBrandPrimary, fontWeight: '700', marginLeft: 4, fontSize: 13 },
  summaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  summaryCtaIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.brandTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCtaTitle: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  summaryCtaSub: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  recentWrap: { marginTop: spacing.xl },
  recentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  recentLink: { fontSize: 12, fontWeight: '700', color: colors.brandPrimary },
  recentRow: { gap: spacing.sm, paddingRight: spacing.lg },
  recentChip: {
    width: 148,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  recentChipHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  recentDot: { width: 8, height: 8, borderRadius: 4 },
  recentRoom: { fontSize: 11, color: colors.onSurfaceTertiary, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  recentName: { fontSize: 13, fontWeight: '700', color: colors.onSurface },
  recentCode: { fontSize: 10, color: colors.onSurfaceTertiary, marginTop: 2 },
});
