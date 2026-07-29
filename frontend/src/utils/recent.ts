// Recently viewed reservations tracker. Persists a list of IDs (most recent
// first, capped at 20) plus a per-id "lastViewedAt" timestamp.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'starmax_v1:recentlyViewed';
const MAX = 20;

export type RecentEntry = { id: string; viewedAt: string };

export async function getRecent(): Promise<RecentEntry[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try { return JSON.parse(raw) as RecentEntry[]; } catch { return []; }
}

export async function pushRecent(id: string): Promise<void> {
  if (!id) return;
  const list = await getRecent();
  const filtered = list.filter((e) => e.id !== id);
  filtered.unshift({ id, viewedAt: new Date().toISOString() });
  await AsyncStorage.setItem(KEY, JSON.stringify(filtered.slice(0, MAX)));
}

export async function clearRecent(): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify([]));
}
