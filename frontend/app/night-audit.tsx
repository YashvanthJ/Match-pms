import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import dayjs from 'dayjs';

import AppShell from '@/src/components/AppShell';
import { colors, radius, spacing } from '@/src/theme';
import db, { FolioCharge, NightAuditLog, Reservation } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency, isBetween } from '@/src/utils/date';

// Auto-audit boundary: 5:30 AM local time. An audit is due for business date D
// once local clock is past D+1 05:30.
function businessDateForNow(now = dayjs()) {
  return now.hour() < 5 || (now.hour() === 5 && now.minute() < 30)
    ? now.subtract(1, 'day').format('YYYY-MM-DD')
    : now.subtract(1, 'day').format('YYYY-MM-DD'); // audit for previous day
}
function auditDueDate() {
  // Should have audited "yesterday" once we're past today's 5:30 AM
  return businessDateForNow();
}

export default function NightAudit() {
  const { rooms, reservations, audits, refresh, user } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const dueDate = auditDueDate();
  const lastAudit = useMemo(() => audits.slice().sort((a, b) => b.runAt.localeCompare(a.runAt))[0], [audits]);
  const alreadyRunToday = lastAudit?.date === dueDate;

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const runAudit = useCallback(async (autoRun = false) => {
    setBusy(true);
    const auditDate = dueDate;
    const nextDate = dayjs(auditDate).add(1, 'day').format('YYYY-MM-DD');
    // 1. Post room-rent + tax charges for all in-house reservations on audit date
    const list = await db.getReservations();
    let postedCharges = 0;
    let rolledForward = 0;
    let cashCollected = 0;
    let ccCollected = 0;
    let noShows = 0;
    const inHouseIds = new Set<string>();
    for (const r of list) {
      if (r.status === 'checked_in' && isBetween(auditDate, r.checkIn, r.checkOut)) {
        inHouseIds.add(r.id);
      }
    }
    for (const r of list) {
      // Mark expected-arrivals with no check-in as no-show
      if (r.status === 'booked' && r.checkIn === auditDate) {
        r.status = 'no_show';
        noShows++;
      }
    }
    // Sum payments by method (across all reservations, on audit date)
    for (const r of list) {
      for (const p of r.payments) {
        if (p.date.slice(0, 10) === auditDate) {
          if (p.method === 'CASH') cashCollected += p.amount;
          if (p.method === 'CREDIT_CARD') ccCollected += p.amount;
        }
      }
    }
    // Compute snapshot
    const totalRooms = rooms.length;
    const oo = rooms.filter((r) => r.status === 'out_of_order' || r.status === 'maintenance').length;
    const sold = inHouseIds.size;
    const arrivals = list.filter((r) => r.checkIn === auditDate && (r.status === 'checked_in' || r.status === 'checked_out')).length;
    const departures = list.filter((r) => r.checkOut === auditDate && (r.status === 'checked_out')).length;
    let roomRevenue = 0;
    let taxesTotal = 0;
    // Persist no-show status changes
    for (const r of list) {
      if (r.status === 'no_show') { await db.saveReservation({ id: r.id, status: 'no_show' }); }
    }
    // For each in-house, if the audit date is not the check-in date (i.e. a rollover night),
    // we consider room-rent already posted at reservation creation. To model "night audit posts room+tax nightly",
    // we post a nightly charge on rollovers.
    for (const r of list) {
      if (!inHouseIds.has(r.id)) continue;
      const isRolloverNight = r.checkIn !== auditDate;
      if (isRolloverNight) {
        const now = new Date().toISOString();
        const nightly = r.nightlyRate || 0;
        const newCharges: FolioCharge[] = [...r.charges, { id: db.uuid(), category: 'ROOM_RENT', description: `Room rent · ${auditDate}`, amount: nightly, date: now }];
        // Add per-night taxes if room known
        const room = rooms.find((x) => x.id === r.roomId);
        if (room && !room.taxExempt) {
          if (room.stateTax) newCharges.push({ id: db.uuid(), category: 'TAX_STATE', description: `State tax · ${auditDate}`, amount: Math.round(nightly * room.stateTax) / 100, date: now });
          if (room.cityTax) newCharges.push({ id: db.uuid(), category: 'TAX_CITY', description: `City tax · ${auditDate}`, amount: Math.round(nightly * room.cityTax) / 100, date: now });
          if (room.countyTax) newCharges.push({ id: db.uuid(), category: 'TAX_COUNTY', description: `County tax · ${auditDate}`, amount: Math.round(nightly * room.countyTax) / 100, date: now });
        }
        await db.saveReservation({ id: r.id, charges: newCharges });
        postedCharges++;
        rolledForward++;
      }
    }
    // Refresh totals
    const listFinal = await db.getReservations();
    for (const r of listFinal) {
      if (!inHouseIds.has(r.id)) continue;
      for (const c of r.charges) {
        if (c.date.slice(0, 10) === auditDate) {
          if (c.category === 'ROOM_RENT') roomRevenue += c.amount;
          if (c.category.startsWith('TAX_')) taxesTotal += c.amount;
        }
      }
    }
    const occupancy = totalRooms > 0 ? (sold / totalRooms) * 100 : 0;
    const adr = sold > 0 ? roomRevenue / sold : 0;
    const revpar = totalRooms > 0 ? roomRevenue / totalRooms : 0;
    const log: NightAuditLog = {
      id: db.uuid(),
      date: auditDate,
      runAt: new Date().toISOString(),
      runBy: user?.id || 'system',
      autoRun,
      totalRooms, sold, outOfOrder: oo, arrivals, departures, noShows,
      roomRevenue: Math.round(roomRevenue * 100) / 100,
      taxes: Math.round(taxesTotal * 100) / 100,
      cashCollected: Math.round(cashCollected * 100) / 100,
      ccCollected: Math.round(ccCollected * 100) / 100,
      occupancyPct: Math.round(occupancy * 10) / 10,
      adr: Math.round(adr * 100) / 100,
      revpar: Math.round(revpar * 100) / 100,
      postedCharges, rolledForward,
    };
    await db.saveNightAudit(log);
    await refresh();
    setBusy(false);
    toast.show(`Night audit complete for ${auditDate}`, 'success');
  }, [rooms, dueDate, user?.id, refresh, toast]);

  // Auto-run at 5:30 on first mount if a due date has not been audited yet
  useEffect(() => {
    (async () => {
      if (!alreadyRunToday) {
        // Only auto-fire if now is past 05:30 today
        const now = dayjs();
        if (now.hour() > 5 || (now.hour() === 5 && now.minute() >= 30)) {
          await runAudit(true);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alreadyRunToday]);

  const historyDesc = useMemo(() => audits.slice().sort((a, b) => b.runAt.localeCompare(a.runAt)), [audits]);

  return (
    <AppShell title="Night Audit" subtitle={`Audit boundary: 05:30 local · Due for ${dueDate}`}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
        <View style={[styles.card, alreadyRunToday && { borderColor: colors.success }]}>
          <View style={styles.cardHead}>
            <Ionicons name="moon" size={22} color={alreadyRunToday ? colors.success : colors.brandPrimary} />
            <Text style={styles.cardTitle}>{alreadyRunToday ? 'Audit already run' : 'Run night audit'}</Text>
          </View>
          <Text style={styles.p}>
            Rolls open reservations to the next business day, posts nightly room-rent + tax charges, marks unfulfilled arrivals as no-shows, and snapshots occupancy/ADR/RevPAR for {dueDate}.
          </Text>
          <Text style={styles.smallHint}>Auto-runs on app open once local clock is past 05:30. Manual trigger anytime.</Text>
          <Pressable onPress={() => runAudit(false)} disabled={busy || alreadyRunToday} style={[styles.primary, (busy || alreadyRunToday) && { opacity: 0.5 }]} testID="night-audit-run-button">
            <Ionicons name="play-circle" size={18} color={colors.onBrandPrimary} />
            <Text style={styles.primaryText}>{busy ? 'Running…' : alreadyRunToday ? 'Done for ' + dueDate : 'Run audit for ' + dueDate}</Text>
          </Pressable>
        </View>

        <Text style={styles.section}>History</Text>
        {historyDesc.length === 0 ? (
          <Text style={styles.helper}>No audits recorded yet.</Text>
        ) : (
          <FlatList
            scrollEnabled={false}
            data={historyDesc}
            keyExtractor={(a) => a.id}
            ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
            renderItem={({ item }) => (
              <View style={styles.audit} testID={`audit-${item.id}`}>
                <View style={styles.auditHead}>
                  <View>
                    <Text style={styles.auditDate}>{dayjs(item.date).format('ddd, MMM D, YYYY')}</Text>
                    <Text style={styles.auditRun}>Ran {dayjs(item.runAt).format('MMM D, h:mm A')}{item.autoRun ? ' · auto' : ''}</Text>
                  </View>
                  <View style={styles.auditPill}><Text style={styles.auditPillText}>{item.occupancyPct}% occ</Text></View>
                </View>
                <View style={styles.auditGrid}>
                  <AuditCell label="ADR" value={currency(item.adr)} />
                  <AuditCell label="RevPAR" value={currency(item.revpar)} />
                  <AuditCell label="Room rev." value={currency(item.roomRevenue)} />
                  <AuditCell label="Taxes" value={currency(item.taxes)} />
                  <AuditCell label="Sold" value={String(item.sold)} />
                  <AuditCell label="OOO" value={String(item.outOfOrder)} />
                  <AuditCell label="Arrivals" value={String(item.arrivals)} />
                  <AuditCell label="Departures" value={String(item.departures)} />
                  <AuditCell label="No-shows" value={String(item.noShows)} />
                  <AuditCell label="Cash" value={currency(item.cashCollected)} />
                  <AuditCell label="Card" value={currency(item.ccCollected)} />
                  <AuditCell label="Nights posted" value={String(item.postedCharges)} />
                </View>
              </View>
            )}
          />
        )}
      </ScrollView>
    </AppShell>
  );
}

function AuditCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.auditCell}>
      <Text style={styles.auditCellLabel}>{label}</Text>
      <Text style={styles.auditCellValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.divider },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.onSurface },
  p: { fontSize: 13, color: colors.onSurfaceTertiary, lineHeight: 19, marginBottom: spacing.md },
  smallHint: { fontSize: 11, color: colors.muted, marginBottom: spacing.md },
  primary: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 12 },
  primaryText: { color: colors.onBrandPrimary, fontWeight: '700' },
  section: { fontSize: 12, textTransform: 'uppercase', fontWeight: '700', color: colors.onSurfaceTertiary, letterSpacing: 0.5, marginTop: spacing.xl, marginBottom: spacing.md },
  helper: { color: colors.onSurfaceTertiary, fontSize: 13 },
  audit: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  auditHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  auditDate: { fontSize: 14, fontWeight: '800', color: colors.onSurface },
  auditRun: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  auditPill: { backgroundColor: colors.brandTertiary, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  auditPillText: { color: colors.brandPrimary, fontWeight: '700', fontSize: 11 },
  auditGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  auditCell: { width: '31%', backgroundColor: colors.surfaceTertiary, borderRadius: radius.sm, padding: 8 },
  auditCellLabel: { fontSize: 10, color: colors.onSurfaceTertiary, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  auditCellValue: { fontSize: 13, fontWeight: '700', color: colors.onSurface, marginTop: 2 },
});
