import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import FormField from '@/src/components/FormField';
import { colors, radius, shadow, spacing } from '@/src/theme';
import db, { DNRGuest } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { fmtDate } from '@/src/utils/date';

export default function DNR() {
  const { dnr, refresh } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<DNRGuest | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [q, setQ] = useState('');

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    let l = dnr;
    if (s) l = l.filter((d) => d.name.toLowerCase().includes(s) || d.reason.toLowerCase().includes(s) || (d.phone || '').includes(s));
    return l.slice().sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  }, [dnr, q]);

  const Btn = (
    <Pressable onPress={() => { setEditing(null); setShowForm(true); }} testID="new-dnr-button" style={styles.headerBtn}>
      <Ionicons name="add" size={18} color={colors.onBrandPrimary} />
      <Text style={styles.headerBtnText}>Add</Text>
    </Pressable>
  );

  return (
    <AppShell title="DNR List" subtitle={`${dnr.filter((d) => d.active).length} active · ${dnr.length} total`} rightAction={Btn}>
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <View style={styles.search}>
          <Ionicons name="search" size={16} color={colors.muted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search name, reason, or phone" placeholderTextColor={colors.muted} style={styles.searchInput} testID="dnr-search" />
        </View>
      </View>
      {list.length === 0 ? (
        <EmptyState
          testID="dnr-empty"
          icon="ban-outline"
          title="No banned guests"
          subtitle="Add guests to your Do-Not-Rent list. Any new reservation matching a DNR name will be flagged automatically."
          actionLabel="Add DNR guest"
          onAction={() => { setEditing(null); setShowForm(true); }}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => { setEditing(item); setShowForm(true); }} testID={`dnr-${item.id}`} style={[styles.card, !item.active && { opacity: 0.6 }]}>
              <View style={styles.rowTop}>
                <View style={[styles.dot, { backgroundColor: item.active ? colors.error : colors.muted }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.reason} numberOfLines={2}>{item.reason || '(no reason recorded)'}</Text>
                  <Text style={styles.meta}>{item.phone ? item.phone + ' · ' : ''}Added {fmtDate(item.createdAt.slice(0, 10))}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
              </View>
            </Pressable>
          )}
        />
      )}

      <DNRForm
        visible={showForm}
        editing={editing}
        onClose={() => setShowForm(false)}
        onSaved={async () => { await refresh(); setShowForm(false); toast.show(editing ? 'Updated' : 'Added to DNR', 'success'); }}
        onDeleted={async () => { await refresh(); setShowForm(false); toast.show('Removed from DNR', 'info'); }}
      />
    </AppShell>
  );
}

function DNRForm({ visible, editing, onClose, onSaved, onDeleted }: {
  visible: boolean; editing: DNRGuest | null; onClose: () => void; onSaved: () => void; onDeleted: () => void;
}) {
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [active, setActive] = useState(true);

  React.useEffect(() => {
    setName(editing?.name || '');
    setReason(editing?.reason || '');
    setPhone(editing?.phone || '');
    setEmail(editing?.email || '');
    setActive(editing?.active !== false);
  }, [editing, visible]);

  const save = async () => {
    if (!name.trim()) return;
    await db.saveDNR({ id: editing?.id, name: name.trim(), reason: reason.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined, active });
    onSaved();
  };
  const del = async () => {
    if (!editing) return;
    await db.deleteDNR(editing.id);
    onDeleted();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit DNR entry' : 'New DNR entry'}</Text>
              <Pressable onPress={onClose} hitSlop={12} testID="dnr-close"><Ionicons name="close" size={22} color={colors.onSurface} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <FormField testID="dnr-name" label="Guest name *" value={name} onChangeText={setName} placeholder="LAST, FIRST" />
              <FormField testID="dnr-reason" label="Reason / notes" value={reason} onChangeText={setReason} multiline numberOfLines={3} placeholder="Damaged room in July 2025 — do not rent." />
              <FormField testID="dnr-phone" label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              <FormField testID="dnr-email" label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Active DNR</Text>
                  <Text style={styles.switchHint}>When enabled, new reservations matching this name will be flagged.</Text>
                </View>
                <Switch value={active} onValueChange={setActive} thumbColor={active ? colors.error : undefined} testID="dnr-active" />
              </View>
              <Pressable onPress={save} style={styles.primary} testID="dnr-save"><Text style={styles.primaryText}>{editing ? 'Save changes' : 'Add to DNR'}</Text></Pressable>
              {editing ? (
                <Pressable onPress={del} style={styles.destructive} testID="dnr-delete">
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                  <Text style={styles.destructiveText}>Remove from DNR</Text>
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
  headerBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.error, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8 },
  headerBtnText: { color: '#FFF', fontWeight: '700', marginLeft: 4, fontSize: 13 },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.border },
  searchInput: { flex: 1, marginLeft: spacing.sm, paddingVertical: 12, color: colors.onSurface, fontSize: 14 },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 12, height: 12, borderRadius: 6 },
  name: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  reason: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  meta: { fontSize: 11, color: colors.muted, marginTop: 4 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, maxHeight: '92%', ...shadow.raised },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  switchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, borderBottomWidth: 1, borderBottomColor: colors.divider, marginBottom: spacing.md },
  switchLabel: { fontSize: 14, color: colors.onSurface, fontWeight: '600' },
  switchHint: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: spacing.md },
  primaryText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
