// StarMax-PMS local (offline) data store, backed by AsyncStorage.
// All entities are keyed by uuid, all writes replace whole collections
// so reads/writes stay coherent even without a real DB.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_PREFIX = 'starmax_v1:';

const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });

export type User = {
  id: string;
  username: string;
  passwordHash: string; // simple obfuscated (base64) — offline single-tenant
  displayName: string;
  role: 'admin' | 'staff';
};

export type RoomStatus = 'clean' | 'dirty' | 'out_of_order' | 'maintenance';
export type Room = {
  id: string;
  number: string;
  type: 'Single' | 'Double' | 'Suite' | 'Deluxe';
  smoking: boolean;
  accessible: boolean;
  status: RoomStatus;
  baseRate: number;
  floor: number;
  notes?: string;
};

export type ReservationStatus =
  | 'booked'
  | 'checked_in'
  | 'checked_out'
  | 'no_show'
  | 'cancelled';
export type Reservation = {
  id: string;
  confirmationCode: string;
  guestName: string;
  phone: string;
  email: string;
  roomId: string;
  roomNumber: string;
  checkIn: string; // YYYY-MM-DD
  checkOut: string;
  adults: number;
  children: number;
  ratePlanId: string;
  ratePlanName: string;
  nightlyRate: number;
  totalAmount: number;
  depositAmount: number;
  depositPaid: boolean;
  status: ReservationStatus;
  notes?: string;
  createdAt: string; // ISO
  checkedInAt?: string;
  checkedOutAt?: string;
};

export type RatePlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  baseRate: number;
  active: boolean;
  createdAt: string;
};

export type HouseAccount = {
  id: string;
  name: string;
  company?: string;
  contact?: string;
  balance: number;
  notes?: string;
  createdAt: string;
};

export type ReminderPriority = 'low' | 'medium' | 'high';
export type Reminder = {
  id: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD
  read: boolean;
  priority: ReminderPriority;
  createdAt: string;
};

type Store = {
  users: User[];
  rooms: Room[];
  reservations: Reservation[];
  ratePlans: RatePlan[];
  houseAccounts: HouseAccount[];
  reminders: Reminder[];
  session: { userId: string | null };
  initialized: boolean;
};

const emptyStore: Store = {
  users: [],
  rooms: [],
  reservations: [],
  ratePlans: [],
  houseAccounts: [],
  reminders: [],
  session: { userId: null },
  initialized: false,
};

const b64 = (s: string) => {
  // simple base64 for offline "hashing"; not real security
  try {
    // @ts-ignore
    return typeof btoa === 'function' ? btoa(s) : Buffer.from(s).toString('base64');
  } catch {
    return s;
  }
};

async function getRaw<T>(key: string, fallback: T): Promise<T> {
  const v = await AsyncStorage.getItem(KEY_PREFIX + key);
  if (!v) return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
}
async function setRaw<T>(key: string, val: T) {
  await AsyncStorage.setItem(KEY_PREFIX + key, JSON.stringify(val));
}

export const db = {
  uuid,
  hash: b64,

  async init() {
    const init = await getRaw<boolean>('initialized', false);
    if (!init) {
      const users: User[] = [
        {
          id: uuid(),
          username: 'admin',
          passwordHash: b64('admin123'),
          displayName: 'Front Desk Admin',
          role: 'admin',
        },
      ];
      await setRaw('users', users);
      await setRaw('rooms', []);
      await setRaw('reservations', []);
      await setRaw('ratePlans', []);
      await setRaw('houseAccounts', []);
      await setRaw('reminders', []);
      await setRaw('initialized', true);
    }
  },

  // Users / session
  async getUsers(): Promise<User[]> {
    return getRaw<User[]>('users', []);
  },
  async setUsers(users: User[]) {
    await setRaw('users', users);
  },
  async login(username: string, password: string): Promise<User | null> {
    const users = await this.getUsers();
    const u = users.find(
      (x) => x.username.toLowerCase() === username.toLowerCase() && x.passwordHash === b64(password),
    );
    if (!u) return null;
    await setRaw('session', { userId: u.id });
    return u;
  },
  async logout() {
    await setRaw('session', { userId: null });
  },
  async currentUser(): Promise<User | null> {
    const s = await getRaw<{ userId: string | null }>('session', { userId: null });
    if (!s.userId) return null;
    const users = await this.getUsers();
    return users.find((u) => u.id === s.userId) || null;
  },

  // Rooms
  async getRooms(): Promise<Room[]> {
    return getRaw<Room[]>('rooms', []);
  },
  async saveRoom(r: Partial<Room> & { id?: string }): Promise<Room> {
    const rooms = await this.getRooms();
    if (r.id) {
      const idx = rooms.findIndex((x) => x.id === r.id);
      if (idx >= 0) {
        rooms[idx] = { ...rooms[idx], ...r } as Room;
        await setRaw('rooms', rooms);
        return rooms[idx];
      }
    }
    const created: Room = {
      id: uuid(),
      number: r.number || '',
      type: r.type || 'Single',
      smoking: !!r.smoking,
      accessible: !!r.accessible,
      status: r.status || 'clean',
      baseRate: r.baseRate ?? 100,
      floor: r.floor ?? 1,
      notes: r.notes,
    };
    rooms.push(created);
    await setRaw('rooms', rooms);
    return created;
  },
  async deleteRoom(id: string) {
    const rooms = (await this.getRooms()).filter((x) => x.id !== id);
    await setRaw('rooms', rooms);
  },

  // Reservations
  async getReservations(): Promise<Reservation[]> {
    return getRaw<Reservation[]>('reservations', []);
  },
  async saveReservation(r: Partial<Reservation> & { id?: string }): Promise<Reservation> {
    const list = await this.getReservations();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...r } as Reservation;
        await setRaw('reservations', list);
        return list[idx];
      }
    }
    const created: Reservation = {
      id: uuid(),
      confirmationCode: 'SMX-' + Math.floor(100000 + Math.random() * 900000),
      guestName: r.guestName || '',
      phone: r.phone || '',
      email: r.email || '',
      roomId: r.roomId || '',
      roomNumber: r.roomNumber || '',
      checkIn: r.checkIn || '',
      checkOut: r.checkOut || '',
      adults: r.adults ?? 1,
      children: r.children ?? 0,
      ratePlanId: r.ratePlanId || '',
      ratePlanName: r.ratePlanName || '',
      nightlyRate: r.nightlyRate ?? 0,
      totalAmount: r.totalAmount ?? 0,
      depositAmount: r.depositAmount ?? 0,
      depositPaid: !!r.depositPaid,
      status: r.status || 'booked',
      notes: r.notes,
      createdAt: new Date().toISOString(),
    };
    list.push(created);
    await setRaw('reservations', list);
    return created;
  },
  async deleteReservation(id: string) {
    const list = (await this.getReservations()).filter((x) => x.id !== id);
    await setRaw('reservations', list);
  },

  // Rate plans
  async getRatePlans(): Promise<RatePlan[]> {
    return getRaw<RatePlan[]>('ratePlans', []);
  },
  async saveRatePlan(r: Partial<RatePlan> & { id?: string }): Promise<RatePlan> {
    const list = await this.getRatePlans();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...r } as RatePlan;
        await setRaw('ratePlans', list);
        return list[idx];
      }
    }
    const created: RatePlan = {
      id: uuid(),
      code: r.code || 'RP-' + Math.floor(1000 + Math.random() * 9000),
      name: r.name || '',
      description: r.description || '',
      baseRate: r.baseRate ?? 0,
      active: r.active !== false,
      createdAt: new Date().toISOString(),
    };
    list.push(created);
    await setRaw('ratePlans', list);
    return created;
  },
  async deleteRatePlan(id: string) {
    const list = (await this.getRatePlans()).filter((x) => x.id !== id);
    await setRaw('ratePlans', list);
  },

  // House accounts
  async getHouseAccounts(): Promise<HouseAccount[]> {
    return getRaw<HouseAccount[]>('houseAccounts', []);
  },
  async saveHouseAccount(r: Partial<HouseAccount> & { id?: string }): Promise<HouseAccount> {
    const list = await this.getHouseAccounts();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...r } as HouseAccount;
        await setRaw('houseAccounts', list);
        return list[idx];
      }
    }
    const created: HouseAccount = {
      id: uuid(),
      name: r.name || '',
      company: r.company,
      contact: r.contact,
      balance: r.balance ?? 0,
      notes: r.notes,
      createdAt: new Date().toISOString(),
    };
    list.push(created);
    await setRaw('houseAccounts', list);
    return created;
  },
  async deleteHouseAccount(id: string) {
    const list = (await this.getHouseAccounts()).filter((x) => x.id !== id);
    await setRaw('houseAccounts', list);
  },

  // Reminders
  async getReminders(): Promise<Reminder[]> {
    return getRaw<Reminder[]>('reminders', []);
  },
  async saveReminder(r: Partial<Reminder> & { id?: string }): Promise<Reminder> {
    const list = await this.getReminders();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...r } as Reminder;
        await setRaw('reminders', list);
        return list[idx];
      }
    }
    const created: Reminder = {
      id: uuid(),
      title: r.title || '',
      description: r.description || '',
      dueDate: r.dueDate || '',
      read: !!r.read,
      priority: r.priority || 'medium',
      createdAt: new Date().toISOString(),
    };
    list.push(created);
    await setRaw('reminders', list);
    return created;
  },
  async deleteReminder(id: string) {
    const list = (await this.getReminders()).filter((x) => x.id !== id);
    await setRaw('reminders', list);
  },
  async markReminderRead(id: string, read = true) {
    const list = await this.getReminders();
    const idx = list.findIndex((x) => x.id === id);
    if (idx >= 0) {
      list[idx].read = read;
      await setRaw('reminders', list);
    }
  },
};

export default db;
