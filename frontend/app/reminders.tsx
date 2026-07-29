import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';

import AppShell from '@/src/components/AppShell';
import EmptyState from '@/src/components/EmptyState';
import FormField from '@/src/components/FormField';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, shadow, spacing } from '@/src/theme';
import db, { Reminder, ReminderPriority } from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { fmtDay, today } from '@/src/utils/date';

const PRIORITIES: ReminderPriority[] = ['low', 'medium', 'high'];

export default function Reminders() {
  const { reminders, refresh } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const list = useMemo(() => {
    let l = reminders;
    if (filter === 'unread') l = l.filter((r) => !r.read);
    if (filter === 'read') l = l.filter((r) => r.read);
    const rank: Record<ReminderPriority, number> = { high: 0, medium: 1, low: 2 };
    return l.slice().sort((a, b) => {
      if (rank[a.priority] !== rank[b.priority]) return rank[a.priority] - rank[b.priority];
      return (a.dueDate || '').localeCompare(b.dueDate || '');
    });
  }, [reminders, filter]);

  const unread = reminders.filter((r) => !r.read).length;

  const toggle = async (r: Reminder) => {
    await db.markReminderRead(r.id, !r.read);
    await refresh();
  };

  const Btn = (
    <Pressable onPress={() => { setEditing(null); setShowForm(true); }} testID="new-reminder-button" style={styles.headerBtn}>
      <Ionicons name="add" size={18} color={colors.onBrandPrimary} />
      <Text style={styles.headerBtnText}>Reminder</Text>
    </Pressable>
  );

  return (
    <AppShell title="Reminders" subtitle={`${reminders.length} total · ${unread} unread`} rightAction={Btn}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 56 }}
        contentContainerStyle={styles.chipsRow}
      >
        {(['all', 'unread', 'read'] as const).map((k) => {
          const active = filter === k;
          return (
            <Pressable key={k} onPress={() => setFilter(k)} testID={`reminders-filter-${k}`} style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{k === 'all' ? 'All' : k === 'unread' ? 'Unread' : 'Read'}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {list.length === 0 ? (
        <EmptyState
          testID="reminders-empty"
          icon="notifications-outline"
          title="You're all caught up"
          subtitle="Create reminders for pending tasks, follow-ups, or maintenance requests."
          actionLabel="New Reminder"
          onAction={() => { setEditing(null); setShowForm(true); }}
        />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxxl }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <Pressable
              testID={`reminder-${item.id}`}
              onPress={() => { setEditing(item); setShowForm(true); }}
              style={[styles.card, !item.read && styles.cardUnread]}
            >
              <View style={styles.rowTop}>
                <Pressable
                  hitSlop={12}
                  onPress={(e) => { e.stopPropagation?.(); toggle(item); }}
                  testID={`reminder-toggle-${item.id}`}
                >
                  <Ionicons
                    name={item.read ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={item.read ? colors.success : colors.onSurfaceTertiary}
                  />
                </Pressable>
                <View style={{ flex: 1, marginLeft: spacing.md }}>
                  <Text style={[styles.title, item.read && styles.titleRead]}>{item.title}</Text>
                  {item.description ? <Text style={styles.desc} numberOfLines={2}>{item.description}</Text> : null}
                </View>
                <StatusBadge status={item.priority} />
              </View>
              <View style={styles.rowBot}>
                <Ionicons name="calendar-outline" size={12} color={colors.onSurfaceTertiary} />
                <Text style={styles.meta}>{fmtDay(item.dueDate) || 'No due date'}</Text>
              </View>
            </Pressable>
          )}
        />
      )}

      <ReminderFormModal
        visible={showForm}
        editing={editing}
        onClose={() => setShowForm(false)}
        onSaved={async () => { await refresh(); setShowForm(false); toast.show(editing ? 'Reminder updated' : 'Reminder created', 'success'); }}
        onDeleted={async () => { await refresh(); setShowForm(false); toast.show('Reminder deleted', 'info'); }}
      />
    </AppShell>
  );
}

function ReminderFormModal({
  visible, editing, onClose, onSaved, onDeleted,
}: { visible: boolean; editing: Reminder | null; onClose: () => void; onSaved: () => void; onDeleted: () => void; }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<ReminderPriority>('medium');

  React.useEffect(() => {
    setTitle(editing?.title || '');
    setDescription(editing?.description || '');
    setDueDate(editing?.dueDate || today());
    setPriority(editing?.priority || 'medium');
  }, [editing, visible]);

  const save = async () => {
    if (!title.trim()) return;
    await db.saveReminder({
      id: editing?.id,
      title: title.trim(),
      description: description.trim(),
      dueDate,
      priority,
      read: editing?.read || false,
    });
    onSaved();
  };
  const del = async () => {
    if (!editing) return;
    await db.deleteReminder(editing.id);
    onDeleted();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editing ? 'Edit Reminder' : 'New Reminder'}</Text>
              <Pressable onPress={onClose} hitSlop={12} testID="reminder-close"><Ionicons name="close" size={22} color={colors.onSurface} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <FormField testID="reminder-title" label="Title *" value={title} onChangeText={setTitle} placeholder="Call VIP about upgrade" />
              <FormField testID="reminder-desc" label="Description" value={description} onChangeText={setDescription} multiline numberOfLines={3} />
              <FormField testID="reminder-due" label="Due date (YYYY-MM-DD)" value={dueDate} onChangeText={setDueDate} />
              <Text style={styles.section}>Priority</Text>
              <View style={styles.chipRow}>
                {PRIORITIES.map((p) => (
                  <Pressable
                    key={p}
                    testID={`reminder-priority-${p}`}
                    onPress={() => setPriority(p)}
                    style={[styles.chip, priority === p && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, priority === p && styles.chipTextActive]}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={save} style={styles.primary} testID="reminder-save"><Text style={styles.primaryText}>{editing ? 'Save changes' : 'Create reminder'}</Text></Pressable>
              {editing ? (
                <Pressable onPress={del} style={styles.destructive} testID="reminder-delete">
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                  <Text style={styles.destructiveText}>Delete reminder</Text>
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
  chipsRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm, alignItems: 'center' },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  chipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurfaceTertiary, fontWeight: '600', fontSize: 12 },
  chipTextActive: { color: colors.brandPrimary },
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: colors.divider },
  cardUnread: { borderLeftWidth: 3, borderLeftColor: colors.brandPrimary },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: 15, fontWeight: '700', color: colors.onSurface },
  titleRead: { color: colors.onSurfaceTertiary, textDecorationLine: 'line-through' },
  desc: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  rowBot: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  meta: { fontSize: 12, color: colors.onSurfaceTertiary },
  chipRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  section: { fontSize: 12, textTransform: 'uppercase', fontWeight: '700', color: colors.onSurfaceTertiary, letterSpacing: 0.5, marginTop: spacing.sm, marginBottom: spacing.sm },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, maxHeight: '92%', ...shadow.raised },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center', marginTop: spacing.md },
  primaryText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
