// Full data export/import: reads every AsyncStorage key we use, produces a
// portable JSON envelope, and restores it on import (with basic validation).
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_PREFIX = 'starmax_v1:';
const KEYS = ['users', 'session', 'rooms', 'reservations', 'ratePlans', 'houseAccounts', 'reminders', 'initialized'];

export type ExportEnvelope = {
  app: 'StarMax-PMS';
  version: 1;
  exportedAt: string;
  data: Record<string, unknown>;
};

export async function exportAll(): Promise<ExportEnvelope> {
  const entries = await Promise.all(
    KEYS.map(async (k) => {
      const v = await AsyncStorage.getItem(KEY_PREFIX + k);
      return [k, v ? safeParse(v) : null] as const;
    }),
  );
  const data: Record<string, unknown> = {};
  for (const [k, v] of entries) data[k] = v;
  return {
    app: 'StarMax-PMS',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export async function importAll(envelope: ExportEnvelope | string): Promise<{ ok: true } | { ok: false; error: string }> {
  let env: ExportEnvelope;
  try {
    env = typeof envelope === 'string' ? JSON.parse(envelope) : envelope;
  } catch {
    return { ok: false, error: 'Invalid JSON.' };
  }
  if (!env || env.app !== 'StarMax-PMS' || env.version !== 1 || !env.data) {
    return { ok: false, error: 'Not a StarMax-PMS v1 export file.' };
  }
  // Write each key
  const pairs: [string, string][] = [];
  for (const k of KEYS) {
    if (env.data[k] !== undefined && env.data[k] !== null) {
      pairs.push([KEY_PREFIX + k, JSON.stringify(env.data[k])]);
    }
  }
  if (pairs.length === 0) return { ok: false, error: 'Export file is empty.' };
  await AsyncStorage.multiSet(pairs);
  return { ok: true };
}

function safeParse(v: string): unknown {
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}
