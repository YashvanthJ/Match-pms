// StarMax-PMS local (offline) data store, backed by AsyncStorage.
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
  passwordHash: string;
  displayName: string;
  role: 'admin' | 'staff';
};

export type RoomStatus = 'clean' | 'dirty' | 'out_of_order' | 'maintenance';
export type Room = {
  id: string;
  number: string;
  type: 'Single' | 'Double' | 'Suite' | 'Deluxe' | 'King' | 'Queen';
  status: RoomStatus;
  baseRate: number;
  barRate: number;         // Best Available Rate (rack)
  floor: number;
  // Tax percentages (0..100)
  stateTax: number;
  cityTax: number;
  countyTax: number;
  taxExempt: boolean;
  notes?: string;
};

export type RatePlanType = 'day_use' | 'walk_in' | 'weekly';
export type RatePlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  type: RatePlanType;
  baseRate: number;    // for day_use = 4h rate, walk_in = per night, weekly = per week
  active: boolean;
  createdAt: string;
  // Optional per-month overrides for year-wide adjustments (0-index: Jan..Dec)
  monthlyRates?: (number | null)[];
};

export type ReservationStatus =
  | 'booked'
  | 'checked_in'
  | 'checked_out'
  | 'no_show'
  | 'cancelled';

export type DurationType = 'day_use' | 'nightly' | 'weekly';

export type FolioCharge = {
  id: string;
  category: 'ROOM_RENT' | 'MISC' | 'TAX_STATE' | 'TAX_CITY' | 'TAX_COUNTY' | 'REFUND';
  description: string;
  amount: number;     // positive = charge, negative = refund/credit
  date: string;       // ISO
};

export type PaymentMethod = 'CASH' | 'CREDIT_CARD' | 'SPLIT';
export type FolioPayment = {
  id: string;
  method: PaymentMethod;
  amount: number;
  date: string;   // ISO
  note?: string;
};

export type Vehicle = {
  make?: string;
  model?: string;
  color?: string;
  plate?: string;
};

export type AdditionalGuest = {
  id: string;
  name: string;
  isChild?: boolean;
};

export type Reservation = {
  id: string;
  confirmationCode: string;
  // Primary guest
  guestName: string;
  phone: string;
  email: string;
  address1?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  verified?: boolean;
  photoIdRef?: string; // reference/note (real ID capture requires camera perms + build)
  dnr?: boolean;
  // Stay
  roomId: string;
  roomNumber: string;
  checkIn: string;   // YYYY-MM-DD
  checkOut: string;  // YYYY-MM-DD
  checkInTime?: string;  // HH:mm (for day use)
  checkOutTime?: string; // HH:mm
  durationType: DurationType;
  adults: number;
  children: number;
  pets: number;
  needsAssistance?: boolean;
  ratePlanId: string;
  ratePlanName: string;
  nightlyRate: number;
  totalAmount: number;      // room + taxes (before payments)
  taxes: number;            // computed total taxes
  // Guarantee
  company?: string;
  guaranteeMethod?: 'Property Guarantee' | 'Credit Card' | 'Prepaid' | 'None';
  // Extras
  additionalGuests: AdditionalGuest[];
  vehicle?: Vehicle;
  bookingRemarks?: string;
  stayRemarks?: string;
  housekeepingRemarks?: string;
  groupRemarks?: string;
  roomPreferences?: string;
  stayRequests?: string;
  // Folio
  charges: FolioCharge[];
  payments: FolioPayment[];
  // Meta
  depositAmount: number;
  depositPaid: boolean;
  status: ReservationStatus;
  notes?: string;
  createdAt: string;
  checkedInAt?: string;
  checkedOutAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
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
  dueDate: string;
  read: boolean;
  priority: ReminderPriority;
  createdAt: string;
};

export type DNRGuest = {
  id: string;
  name: string;
  reason: string;
  phone?: string;
  email?: string;
  active: boolean;
  createdAt: string;
};

export type Shift = {
  id: string;
  userId: string;
  userName: string;
  startedAt: string;
  endedAt?: string;
  openingDrawer: number;
  closingDrawer?: number;
  cashTransactions: number;      // sum of cash payments during shift
  variance?: number;             // closing - (opening + cash txns)
  notes?: string;
};

export type NightAuditLog = {
  id: string;
  date: string;              // YYYY-MM-DD (the business date being audited)
  runAt: string;             // ISO
  runBy: string;             // user id
  autoRun: boolean;
  // snapshot
  totalRooms: number;
  sold: number;
  outOfOrder: number;
  arrivals: number;
  departures: number;
  noShows: number;
  roomRevenue: number;
  taxes: number;
  cashCollected: number;
  ccCollected: number;
  occupancyPct: number;
  adr: number;
  revpar: number;
  postedCharges: number;      // # of room-rent charges posted
  rolledForward: number;      // # of open reservations rolled to next day
};

const b64 = (s: string) => {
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
  try { return JSON.parse(v) as T; } catch { return fallback; }
}
async function setRaw<T>(key: string, val: T) {
  await AsyncStorage.setItem(KEY_PREFIX + key, JSON.stringify(val));
}

// Migration helper: fill missing fields on old rooms/reservations/rate-plans
function migrateRoom(r: any): Room {
  return {
    id: r.id || 'legacy-' + Math.random().toString(36).slice(2, 10),
    number: r.number || '',
    type: r.type || 'Single',
    status: r.status || 'clean',
    baseRate: r.baseRate ?? 100,
    barRate: r.barRate ?? r.baseRate ?? 100,
    floor: r.floor ?? 1,
    stateTax: r.stateTax ?? 6,
    cityTax: r.cityTax ?? 3,
    countyTax: r.countyTax ?? 1,
    taxExempt: !!r.taxExempt,
    notes: r.notes,
  };
}
function migrateRatePlan(r: any): RatePlan {
  return {
    id: r.id || 'legacy-' + Math.random().toString(36).slice(2, 10),
    code: r.code || '',
    name: r.name || '',
    description: r.description || '',
    type: r.type || 'walk_in',
    baseRate: r.baseRate ?? 0,
    active: r.active !== false,
    createdAt: r.createdAt || new Date().toISOString(),
    monthlyRates: r.monthlyRates,
  };
}
function migrateReservation(r: any): Reservation {
  return {
    id: r.id || 'legacy-' + Math.random().toString(36).slice(2, 10),
    confirmationCode: r.confirmationCode || 'SMX-' + Math.floor(100000 + Math.random() * 900000),
    guestName: r.guestName || '',
    phone: r.phone || '',
    email: r.email || '',
    address1: r.address1,
    city: r.city,
    state: r.state,
    zip: r.zip,
    country: r.country,
    verified: !!r.verified,
    photoIdRef: r.photoIdRef,
    dnr: !!r.dnr,
    roomId: r.roomId || '',
    roomNumber: r.roomNumber || '',
    checkIn: r.checkIn || '',
    checkOut: r.checkOut || '',
    checkInTime: r.checkInTime,
    checkOutTime: r.checkOutTime,
    durationType: r.durationType || 'nightly',
    adults: r.adults ?? 1,
    children: r.children ?? 0,
    pets: r.pets ?? 0,
    needsAssistance: !!r.needsAssistance,
    ratePlanId: r.ratePlanId || '',
    ratePlanName: r.ratePlanName || '',
    nightlyRate: r.nightlyRate ?? 0,
    totalAmount: r.totalAmount ?? 0,
    taxes: r.taxes ?? 0,
    company: r.company,
    guaranteeMethod: r.guaranteeMethod || 'Property Guarantee',
    additionalGuests: r.additionalGuests || [],
    vehicle: r.vehicle,
    bookingRemarks: r.bookingRemarks,
    stayRemarks: r.stayRemarks,
    housekeepingRemarks: r.housekeepingRemarks,
    groupRemarks: r.groupRemarks,
    roomPreferences: r.roomPreferences,
    stayRequests: r.stayRequests,
    charges: r.charges || [],
    payments: r.payments || [],
    depositAmount: r.depositAmount ?? 0,
    depositPaid: !!r.depositPaid,
    status: r.status || 'booked',
    notes: r.notes,
    createdAt: r.createdAt || new Date().toISOString(),
    checkedInAt: r.checkedInAt,
    checkedOutAt: r.checkedOutAt,
    cancelledAt: r.cancelledAt,
    cancellationReason: r.cancellationReason,
  };
}

export const db = {
  uuid,
  hash: b64,

  async init() {
    const init = await getRaw<boolean>('initialized', false);
    if (!init) {
      const users: User[] = [{
        id: uuid(),
        username: 'admin',
        passwordHash: b64('admin123'),
        displayName: 'Front Desk Admin',
        role: 'admin',
      }];
      await setRaw('users', users);
      await setRaw('rooms', []);
      await setRaw('reservations', []);
      await setRaw('ratePlans', []);
      await setRaw('houseAccounts', []);
      await setRaw('reminders', []);
      await setRaw('dnr', []);
      await setRaw('shifts', []);
      await setRaw('nightAudits', []);
      await setRaw('initialized', true);
    }
  },

  // Users / session
  async getUsers(): Promise<User[]> { return getRaw<User[]>('users', []); },
  async setUsers(users: User[]) { await setRaw('users', users); },
  async login(username: string, password: string): Promise<User | null> {
    const users = await this.getUsers();
    const u = users.find((x) => x.username.toLowerCase() === username.toLowerCase() && x.passwordHash === b64(password));
    if (!u) return null;
    await setRaw('session', { userId: u.id });
    return u;
  },
  async logout() { await setRaw('session', { userId: null }); },
  async currentUser(): Promise<User | null> {
    const s = await getRaw<{ userId: string | null }>('session', { userId: null });
    if (!s.userId) return null;
    const users = await this.getUsers();
    return users.find((u) => u.id === s.userId) || null;
  },

  // Rooms
  async getRooms(): Promise<Room[]> {
    const raw = await getRaw<any[]>('rooms', []);
    return raw.map(migrateRoom);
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
    const created: Room = migrateRoom({ ...r, id: r.id || uuid() });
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
    const raw = await getRaw<any[]>('reservations', []);
    return raw.map(migrateReservation);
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
    const created: Reservation = migrateReservation({
      ...r,
      id: r.id || uuid(),
      confirmationCode: r.confirmationCode || 'SMX-' + Math.floor(100000 + Math.random() * 900000),
      createdAt: r.createdAt || new Date().toISOString(),
    });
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
    const raw = await getRaw<any[]>('ratePlans', []);
    return raw.map(migrateRatePlan);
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
    const created: RatePlan = migrateRatePlan({
      ...r,
      id: r.id || uuid(),
      code: r.code || 'RP-' + Math.floor(1000 + Math.random() * 9000),
      createdAt: r.createdAt || new Date().toISOString(),
    });
    list.push(created);
    await setRaw('ratePlans', list);
    return created;
  },
  async deleteRatePlan(id: string) {
    const list = (await this.getRatePlans()).filter((x) => x.id !== id);
    await setRaw('ratePlans', list);
  },

  // House accounts
  async getHouseAccounts(): Promise<HouseAccount[]> { return getRaw<HouseAccount[]>('houseAccounts', []); },
  async saveHouseAccount(r: Partial<HouseAccount> & { id?: string }): Promise<HouseAccount> {
    const list = await this.getHouseAccounts();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) { list[idx] = { ...list[idx], ...r } as HouseAccount; await setRaw('houseAccounts', list); return list[idx]; }
    }
    const created: HouseAccount = { id: r.id || uuid(), name: r.name || '', company: r.company, contact: r.contact, balance: r.balance ?? 0, notes: r.notes, createdAt: new Date().toISOString() };
    list.push(created);
    await setRaw('houseAccounts', list);
    return created;
  },
  async deleteHouseAccount(id: string) { await setRaw('houseAccounts', (await this.getHouseAccounts()).filter((x) => x.id !== id)); },

  // Reminders
  async getReminders(): Promise<Reminder[]> { return getRaw<Reminder[]>('reminders', []); },
  async saveReminder(r: Partial<Reminder> & { id?: string }): Promise<Reminder> {
    const list = await this.getReminders();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) { list[idx] = { ...list[idx], ...r } as Reminder; await setRaw('reminders', list); return list[idx]; }
    }
    const created: Reminder = { id: r.id || uuid(), title: r.title || '', description: r.description || '', dueDate: r.dueDate || '', read: !!r.read, priority: r.priority || 'medium', createdAt: new Date().toISOString() };
    list.push(created);
    await setRaw('reminders', list);
    return created;
  },
  async deleteReminder(id: string) { await setRaw('reminders', (await this.getReminders()).filter((x) => x.id !== id)); },
  async markReminderRead(id: string, read = true) {
    const list = await this.getReminders();
    const idx = list.findIndex((x) => x.id === id);
    if (idx >= 0) { list[idx].read = read; await setRaw('reminders', list); }
  },

  // DNR
  async getDNR(): Promise<DNRGuest[]> { return getRaw<DNRGuest[]>('dnr', []); },
  async saveDNR(r: Partial<DNRGuest> & { id?: string }): Promise<DNRGuest> {
    const list = await this.getDNR();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) { list[idx] = { ...list[idx], ...r } as DNRGuest; await setRaw('dnr', list); return list[idx]; }
    }
    const created: DNRGuest = { id: r.id || uuid(), name: r.name || '', reason: r.reason || '', phone: r.phone, email: r.email, active: r.active !== false, createdAt: new Date().toISOString() };
    list.push(created);
    await setRaw('dnr', list);
    return created;
  },
  async deleteDNR(id: string) { await setRaw('dnr', (await this.getDNR()).filter((x) => x.id !== id)); },

  // Shifts
  async getShifts(): Promise<Shift[]> { return getRaw<Shift[]>('shifts', []); },
  async saveShift(r: Partial<Shift> & { id?: string }): Promise<Shift> {
    const list = await this.getShifts();
    if (r.id) {
      const idx = list.findIndex((x) => x.id === r.id);
      if (idx >= 0) { list[idx] = { ...list[idx], ...r } as Shift; await setRaw('shifts', list); return list[idx]; }
    }
    const created: Shift = {
      userId: '', userName: '', openingDrawer: 0, cashTransactions: 0,
      ...r,
      id: r.id || uuid(),
      startedAt: r.startedAt || new Date().toISOString(),
    } as Shift;
    list.push(created);
    await setRaw('shifts', list);
    return created;
  },
  async currentOpenShift(): Promise<Shift | null> {
    const list = await this.getShifts();
    return list.find((s) => !s.endedAt) || null;
  },

  // Night audits
  async getNightAudits(): Promise<NightAuditLog[]> { return getRaw<NightAuditLog[]>('nightAudits', []); },
  async saveNightAudit(a: NightAuditLog) {
    const list = await this.getNightAudits();
    list.push(a);
    await setRaw('nightAudits', list);
  },
};

export default db;
