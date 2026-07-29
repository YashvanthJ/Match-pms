import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, usePathname } from 'expo-router';
import { colors, radius, spacing } from '@/src/theme';
import { useStore } from '@/src/store/context';

type Nav = { label: string; route: string; icon: keyof typeof Ionicons.glyphMap };

const NAV: Nav[] = [
  { label: 'Dashboard', route: '/dashboard', icon: 'grid-outline' },
  { label: 'Reservations', route: '/reservations', icon: 'calendar-outline' },
  { label: 'Arrivals', route: '/arrivals', icon: 'log-in-outline' },
  { label: 'In House', route: '/inhouse', icon: 'people-outline' },
  { label: 'Departures', route: '/departures', icon: 'log-out-outline' },
  { label: 'Recently Viewed', route: '/recently-viewed', icon: 'time-outline' },
  { label: 'Availability', route: '/availability', icon: 'bed-outline' },
  { label: 'Rooms', route: '/rooms', icon: 'key-outline' },
  { label: 'Rate Plans', route: '/rate-plans', icon: 'pricetag-outline' },
  { label: 'DNR List', route: '/dnr', icon: 'ban-outline' },
  { label: 'Night Audit', route: '/night-audit', icon: 'moon-outline' },
  { label: 'Shift / Drawer', route: '/shift', icon: 'cash-outline' },
  { label: 'House Accounts', route: '/house-accounts', icon: 'wallet-outline' },
  { label: 'Reminders', route: '/reminders', icon: 'notifications-outline' },
  { label: 'Data Backup', route: '/backup', icon: 'cloud-outline' },
];

export default function AppShell({
  title,
  subtitle,
  children,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  rightAction?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { user, logout } = useStore();

  const go = (route: string) => {
    setOpen(false);
    router.replace(route as any);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.surface} />
      <View style={styles.header}>
        <Pressable
          testID="open-sidebar-button"
          onPress={() => setOpen(true)}
          hitSlop={12}
          style={styles.iconBtn}
        >
          <Ionicons name="menu" size={26} color={colors.onSurface} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: spacing.sm }}>
          <Text numberOfLines={1} style={styles.title} testID="screen-title">
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {rightAction}
      </View>

      <View style={styles.body}>{children}</View>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={[styles.drawer, { paddingTop: insets.top + spacing.md }]} testID="sidebar-drawer">
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <Ionicons name="star" size={18} color={colors.onBrandPrimary} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              <Text style={styles.brand}>StarMax-PMS</Text>
              <Text style={styles.brandSub}>Offline-first</Text>
            </View>
            <Pressable onPress={() => setOpen(false)} hitSlop={12} testID="close-sidebar-button">
              <Ionicons name="close" size={22} color={colors.onSurface} />
            </Pressable>
          </View>

          <View style={styles.userChip}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(user?.displayName || 'S').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ marginLeft: spacing.sm, flex: 1 }}>
              <Text style={styles.userName} numberOfLines={1}>
                {user?.displayName || 'Staff'}
              </Text>
              <Text style={styles.userRole}>{user?.role === 'admin' ? 'Administrator' : 'Staff'}</Text>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {NAV.map((n) => {
              const active = pathname?.startsWith(n.route);
              return (
                <Pressable
                  key={n.route}
                  onPress={() => go(n.route)}
                  testID={`nav-${n.route.replace('/', '')}`}
                  style={[styles.navItem, active && styles.navItemActive]}
                >
                  <Ionicons
                    name={n.icon}
                    size={20}
                    color={active ? colors.brandPrimary : colors.onSurfaceTertiary}
                  />
                  <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                    {n.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            style={styles.logout}
            testID="logout-button"
            onPress={async () => {
              await logout();
              setOpen(false);
              router.replace('/login');
            }}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  iconBtn: { padding: 4 },
  title: { fontSize: 20, fontWeight: '700', color: colors.onSurface },
  subtitle: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  body: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  drawer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 300,
    backgroundColor: colors.surfaceSecondary,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    borderRightWidth: 1,
    borderRightColor: colors.divider,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { fontSize: 16, fontWeight: '800', color: colors.onSurface },
  brandSub: { fontSize: 11, color: colors.onSurfaceTertiary },
  userChip: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.onBrandPrimary, fontWeight: '700' },
  userName: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  userRole: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    marginBottom: 2,
  },
  navItemActive: { backgroundColor: colors.brandTertiary },
  navLabel: { fontSize: 14, color: colors.onSurfaceTertiary, marginLeft: spacing.md, fontWeight: '500' },
  navLabelActive: { color: colors.brandPrimary, fontWeight: '700' },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    marginTop: spacing.md,
  },
  logoutText: { color: colors.error, fontWeight: '700', marginLeft: spacing.sm },
});
