import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/src/theme';

const PRESETS: Record<string, { bg: string; fg: string; label?: string }> = {
  clean: { bg: '#E8F1EA', fg: '#2E5C36', label: 'Clean' },
  dirty: { bg: '#FBECEC', fg: '#8A2E2E', label: 'Dirty' },
  out_of_order: { bg: '#F1E7DA', fg: '#8B5B1E', label: 'Out of Order' },
  maintenance: { bg: '#F1E7DA', fg: '#8B5B1E', label: 'Maintenance' },
  booked: { bg: '#E4EBF3', fg: '#2A466E', label: 'Booked' },
  checked_in: { bg: '#E8F1EA', fg: '#2E5C36', label: 'Checked In' },
  checked_out: { bg: '#EFEFEE', fg: '#4A4A4A', label: 'Checked Out' },
  no_show: { bg: '#FBECEC', fg: '#8A2E2E', label: 'No Show' },
  cancelled: { bg: '#FBECEC', fg: '#8A2E2E', label: 'Cancelled' },
  low: { bg: '#EFEFEE', fg: '#4A4A4A', label: 'Low' },
  medium: { bg: '#E4EBF3', fg: '#2A466E', label: 'Medium' },
  high: { bg: '#FBECEC', fg: '#8A2E2E', label: 'High' },
  active: { bg: '#E8F1EA', fg: '#2E5C36', label: 'Active' },
  inactive: { bg: '#EFEFEE', fg: '#4A4A4A', label: 'Inactive' },
};

export default function StatusBadge({ status, label }: { status: string; label?: string }) {
  const p = PRESETS[status] || { bg: colors.surfaceTertiary, fg: colors.onSurfaceTertiary };
  return (
    <View style={[styles.pill, { backgroundColor: p.bg }]}>
      <Text style={[styles.text, { color: p.fg }]}>{label || p.label || status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  text: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
});
