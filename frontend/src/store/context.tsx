import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import db, {
  DNRGuest,
  HouseAccount,
  NightAuditLog,
  RatePlan,
  Reminder,
  Reservation,
  Room,
  Shift,
  User,
} from './db';

type Ctx = {
  ready: boolean;
  user: User | null;
  rooms: Room[];
  reservations: Reservation[];
  ratePlans: RatePlan[];
  houseAccounts: HouseAccount[];
  reminders: Reminder[];
  dnr: DNRGuest[];
  shifts: Shift[];
  currentShift: Shift | null;
  audits: NightAuditLog[];
  refresh: () => Promise<void>;
  refreshUser: () => Promise<void>;
  login: (username: string, password: string) => Promise<User | null>;
  logout: () => Promise<void>;
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [ratePlans, setRatePlans] = useState<RatePlan[]>([]);
  const [houseAccounts, setHouseAccounts] = useState<HouseAccount[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [dnr, setDnr] = useState<DNRGuest[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);
  const [audits, setAudits] = useState<NightAuditLog[]>([]);

  const refresh = useCallback(async () => {
    const [r, res, rp, ha, rm, dn, sh, cs, au] = await Promise.all([
      db.getRooms(),
      db.getReservations(),
      db.getRatePlans(),
      db.getHouseAccounts(),
      db.getReminders(),
      db.getDNR(),
      db.getShifts(),
      db.currentOpenShift(),
      db.getNightAudits(),
    ]);
    setRooms(r);
    setReservations(res);
    setRatePlans(rp);
    setHouseAccounts(ha);
    setReminders(rm);
    setDnr(dn);
    setShifts(sh);
    setCurrentShift(cs);
    setAudits(au);
  }, []);

  const refreshUser = useCallback(async () => {
    setUser(await db.currentUser());
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const u = await db.login(username, password);
    setUser(u);
    await refresh();
    return u;
  }, [refresh]);

  const logout = useCallback(async () => {
    await db.logout();
    setUser(null);
  }, []);

  useEffect(() => {
    (async () => {
      await db.init();
      await refreshUser();
      await refresh();
      setReady(true);
    })();
  }, [refresh, refreshUser]);

  return (
    <StoreContext.Provider
      value={{ ready, user, rooms, reservations, ratePlans, houseAccounts, reminders, dnr, shifts, currentShift, audits, refresh, refreshUser, login, logout }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const c = useContext(StoreContext);
  if (!c) throw new Error('useStore must be used inside StoreProvider');
  return c;
}
