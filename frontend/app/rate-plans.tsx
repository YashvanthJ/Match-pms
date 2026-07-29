import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import FormField from '@/src/components/FormField';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, shadow, spacing } from '@/src/theme';
import db, { RatePlan, RatePlanType } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency } from '@/src/utils/date';

export default function RatePlans() {
  const { ratePlans, refresh } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<RatePlan | null>(null);
  const [showForm, setShowForm] = useState(false);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const list = useMemo(() => ratePlans.slice().sort((a, b) => a.name.localeCompare(b.name)), [ratePlans]);

  const open = (r?: RatePlan) => {
    setEditing(r || null);
    setShowForm(true);
  };

  const Btn = (
    <Pressable onPress={() => open()} testID="new-rate-plan-button" style={styles.headerBtn}>
      <Ionicons name="add" size={18} color={colors.onBrandPrimary} />
      <Text style={styles.headerBtnText}>Plan</Text>
    </Pressable>
  );

  return (
    <AppShell title="Rate Plans" subtitle={`${ratePlans.length} plans`} rightAction={Btn}>
      {list.length === 0 ? (
        <EmptyState
          testID="rateplans-empty"
          icon="pricetag-outline"
          title="No rate plans yet"
          subtitle="Create rate plans (e.g., Best Available, Corporate, Weekend Getaway) to price your reservations."
          actionLabel="Create Rate Plan"
          onAction={() => open()}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable testID={`rateplan-${item.id}`} onPress={() => open(item)} style={styles.card}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.code}>{item.code} · {item.type === 'day_use' ? 'Day Use (4h)' : item.type === 'weekly' ? 'Weekly' : 'Walk-In (Nightly)'}</Text>
                </View>
                <StatusBadge status={item.active ? 'active' : 'inactive'} />
              </View>
              {item.description ? <Text style={styles.desc}>{item.description}</Text> : null}
              <View style={styles.rowBot}>
                <Text style={styles.meta}>Base rate</Text>
                <Text style={styles.amount}>{currency(item.baseRate)} / night</Text>
              </View>
            </Pressable>
          )}
        />
      )}

      <RatePlanFormModal
        visible={showForm}
        editing={editing}
        onClose={() => setShowForm(false)}
        onSaved={async () => { await refresh(); setShowForm(false); toast.show(editing ? 'Rate plan updated' : 'Rate plan created', 'success'); }}
        onDeleted={async () => { await refresh(); setShowForm(false); toast.show('Rate plan deleted', 'info'); }}
      />
    </AppShell>
  );
}

function RatePlanFormModal({
  visible, editing, onClose, onSaved, onDeleted,
}: {
  visible: boolean; editing: RatePlan | null; onClose: () => void; onSaved: () => void; onDeleted: () => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<RatePlanType>('walk_in');
  const [baseRate, setBaseRate] = useState('0');
  const [active, setActive] = useState(true);
  const [monthlyRates, setMonthlyRates] = useState<string[]>(Array(12).fill(''));
  const [showMonthly, setShowMonthly] = useState(false);

  React.useEffect(() => {
    setName(editing?.name || '');
    setCode(editing?.code || '');
    setDescription(editing?.description || '');
    setType(editing?.type || 'walk_in');
    setBaseRate(String(editing?.baseRate ?? 0));
    setActive(editing?.active !== false);
    setMonthlyRates((editing?.monthlyRates || Array(12).fill(null)).map((v) => (v == null ? '' : String(v))));
    setShowMonthly(!!editing?.monthlyRates?.some((v) => v != null));
  }, [editing, visible]);

  const save = async () => {
    if (!name.trim()) return;
    const mr = monthlyRates.map((s) => (s.trim() ? parseFloat(s) : null));
    await db.saveRatePlan({
      id: editing?.id,
      name: name.trim(),
      code: code.trim() || undefined,
      description: description.trim(),
      type,
      baseRate: parseFloat(baseRate) || 0,
      active,
      monthlyRates: showMonthly ? mr : undefined,
    });
    onSaved();
  };

  const del = async () => {
    if (!editing) return;
    await db.deleteRatePlan(editing.id);
    onDeleted();
  };

  const rateLabel = type === 'day_use' ? 'Rate ($/4h day use) *' : type === 'weekly' ? 'Rate ($/week) *' : 'Rate ($/night) *';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit Rate Plan' : 'New Rate Plan'}</Text>
              <Pressable onPress={onClose} hitSlop={12} testID="rateplan-close">
                <Ionicons name="close" size={22} color={colors.onSurface} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <FormField testID="rate-plan-name-input" label="Name *" value={name} onChangeText={setName} placeholder="Best Available" />
              <FormField testID="rate-plan-code-input" label="Code" value={code} onChangeText={setCode} autoCapitalize="characters" placeholder="BAR" />

              <Text style={styles.pickerLabel}>Rate type *</Text>
              <View style={styles.typeRow}>
                {(['day_use', 'walk_in', 'weekly'] as RatePlanType[]).map((t) => {
                  const active = type === t;
                  const label = t === 'day_use' ? 'Day Use (4h)' : t === 'walk_in' ? 'Walk-In (Nightly)' : 'Weekly';
                  return (
                    <Pressable
                      key={t}
                      onPress={() => setType(t)}
                      testID={`rate-plan-type-${t}`}
                      style={[styles.typeChip, active && styles.typeChipActive]}
                    >
                      <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <FormField testID="rateplan-desc" label="Description" value={description} onChangeText={setDescription} multiline numberOfLines={2} />
              <FormField testID="rate-plan-baserate-input" label={rateLabel} value={baseRate} onChangeText={setBaseRate} keyboardType="decimal-pad" />

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Per-month rate overrides</Text>
                  <Text style={styles.switchHint}>Enable to change rate for specific months of the year.</Text>
                </View>
                <Switch value={showMonthly} onValueChange={setShowMonthly} thumbColor={showMonthly ? colors.brandPrimary : undefined} testID="rateplan-monthly-toggle" />
              </View>
              {showMonthly ? (
                <View style={styles.monthlyGrid}>
                  {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m, i) => (
                    <View key={m} style={styles.monthCell}>
                      <Text style={styles.monthLabel}>{m}</Text>
                      <FormField
                        testID={`rateplan-month-${i}`}
                        label=""
                        value={monthlyRates[i]}
                        onChangeText={(v) => {
                          const next = [...monthlyRates];
                          next[i] = v;
                          setMonthlyRates(next);
                        }}
                        keyboardType="decimal-pad"
                        placeholder={baseRate}
                      />
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Active</Text>
                <Switch value={active} onValueChange={setActive} thumbColor={active ? colors.brandPrimary : undefined} testID="rateplan-active" />
              </View>
              <Pressable onPress={save} style={styles.primary} testID="rate-plan-save-button">
                <Text style={styles.primaryText}>{editing ? 'Save changes' : 'Create plan'}</Text>
              </Pressable>
              {editing ? (
                <Pressable onPress={del} style={styles.destructive} testID="rateplan-delete">
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                  <Text style={styles.destructiveText}>Delete plan</Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headerBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.brandPrimary, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8 },
  headerBtnText: { color: colors.onBrandPrimary, fontWeight: '700', marginLeft: 4, fontSize: 13 },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  code: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2, letterSpacing: 0.5 },
  desc: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: spacing.sm },
  rowBot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary },
  amount: { fontSize: 15, fontWeight: '700', color: colors.brandPrimary },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, maxHeight: '92%', ...shadow.raised },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, borderBottomWidth: 1, borderBottomColor: colors.divider },
  switchLabel: { fontSize: 14, fontWeight: '600', color: colors.onSurface },
  switchHint: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  pickerLabel: { fontSize: 12, color: colors.onSurfaceTertiary, marginBottom: 6, marginTop: spacing.sm, fontWeight: '600' },
  typeRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  typeChip: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  typeChipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  typeChipText: { fontSize: 12, fontWeight: '700', color: colors.onSurfaceTertiary },
  typeChipTextActive: { color: colors.brandPrimary },
  monthlyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: spacing.md },
  monthCell: { width: '30.5%' },
  monthLabel: { fontSize: 11, fontWeight: '700', color: colors.onSurfaceTertiary, marginBottom: 2 },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: spacing.md },
  primaryText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
