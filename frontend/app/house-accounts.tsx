import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import FormField from '@/src/components/FormField';
import { colors, radius, shadow, spacing } from '@/src/theme';
import db, { HouseAccount } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency } from '@/src/utils/date';

export default function HouseAccounts() {
  const { houseAccounts, refresh } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<HouseAccount | null>(null);
  const [showForm, setShowForm] = useState(false);

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const list = useMemo(() => houseAccounts.slice().sort((a, b) => a.name.localeCompare(b.name)), [houseAccounts]);
  const total = list.reduce((a, x) => a + (x.balance || 0), 0);

  const Btn = (
    <Pressable onPress={() => { setEditing(null); setShowForm(true); }} testID="new-house-account-button" style={styles.headerBtn}>
      <Ionicons name="add" size={18} color={colors.onBrandPrimary} />
      <Text style={styles.headerBtnText}>Account</Text>
    </Pressable>
  );

  return (
    <AppShell title="House Accounts" subtitle={`${houseAccounts.length} accounts · ${currency(total)} balance`} rightAction={Btn}>
      {list.length === 0 ? (
        <EmptyState
          testID="ha-empty"
          icon="wallet-outline"
          title="No house accounts"
          subtitle="Create house accounts for long-stay guests, corporates, or master folios."
          actionLabel="New Account"
          onAction={() => { setEditing(null); setShowForm(true); }}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`house-account-${item.id}`}
              onPress={() => { setEditing(item); setShowForm(true); }}
              style={styles.card}
            >
              <View style={styles.rowTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  {item.company ? <Text style={styles.meta}>{item.company}</Text> : null}
                </View>
                <Text style={styles.balance}>{currency(item.balance)}</Text>
              </View>
              {item.notes ? <Text style={styles.notes} numberOfLines={2}>{item.notes}</Text> : null}
            </Pressable>
          )}
        />
      )}

      <HouseAccountFormModal
        visible={showForm}
        editing={editing}
        onClose={() => setShowForm(false)}
        onSaved={async () => { await refresh(); setShowForm(false); toast.show(editing ? 'Account updated' : 'Account created', 'success'); }}
        onDeleted={async () => { await refresh(); setShowForm(false); toast.show('Account deleted', 'info'); }}
      />
    </AppShell>
  );
}

function HouseAccountFormModal({
  visible, editing, onClose, onSaved, onDeleted,
}: { visible: boolean; editing: HouseAccount | null; onClose: () => void; onSaved: () => void; onDeleted: () => void; }) {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [contact, setContact] = useState('');
  const [balance, setBalance] = useState('0');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    setName(editing?.name || '');
    setCompany(editing?.company || '');
    setContact(editing?.contact || '');
    setBalance(String(editing?.balance ?? 0));
    setNotes(editing?.notes || '');
  }, [editing, visible]);

  const save = async () => {
    if (!name.trim()) return;
    await db.saveHouseAccount({
      id: editing?.id,
      name: name.trim(),
      company: company.trim() || undefined,
      contact: contact.trim() || undefined,
      balance: parseFloat(balance) || 0,
      notes: notes.trim() || undefined,
    });
    onSaved();
  };
  const del = async () => {
    if (!editing) return;
    await db.deleteHouseAccount(editing.id);
    onDeleted();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit Account' : 'New House Account'}</Text>
              <Pressable onPress={onClose} hitSlop={12} testID="ha-close"><Ionicons name="close" size={22} color={colors.onSurface} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <FormField testID="ha-name" label="Account name *" value={name} onChangeText={setName} placeholder="Acme Corp master" />
              <FormField testID="ha-company" label="Company" value={company} onChangeText={setCompany} />
              <FormField testID="ha-contact" label="Contact" value={contact} onChangeText={setContact} />
              <FormField testID="ha-balance" label="Opening balance ($)" value={balance} onChangeText={setBalance} keyboardType="decimal-pad" />
              <FormField testID="ha-notes" label="Notes" value={notes} onChangeText={setNotes} multiline numberOfLines={3} />
              <Pressable onPress={save} style={styles.primary} testID="ha-save"><Text style={styles.primaryText}>{editing ? 'Save changes' : 'Create account'}</Text></Pressable>
              {editing ? (
                <Pressable onPress={del} style={styles.destructive} testID="ha-delete">
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                  <Text style={styles.destructiveText}>Delete account</Text>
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
  avatar: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.brandTertiary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.brandPrimary, fontWeight: '800' },
  name: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  balance: { fontSize: 15, fontWeight: '800', color: colors.brandPrimary },
  notes: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, maxHeight: '92%', ...shadow.raised },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: spacing.md },
  primaryText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
