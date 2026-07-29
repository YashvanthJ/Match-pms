import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import db, {
  HouseAccount,
  RatePlan,
  Reminder,
  Reservation,
  Room,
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

  const refresh = useCallback(async () => {
    const [r, res, rp, ha, rm] = await Promise.all([
      db.getRooms(),
      db.getReservations(),
      db.getRatePlans(),
      db.getHouseAccounts(),
      db.getReminders(),
    ]);
    setRooms(r);
    setReservations(res);
    setRatePlans(rp);
    setHouseAccounts(ha);
    setReminders(rm);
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
      value={{ ready, user, rooms, reservations, ratePlans, houseAccounts, reminders, refresh, refreshUser, login, logout }}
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
