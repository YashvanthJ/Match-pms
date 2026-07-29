// Day summary report generator. Produces plain-text and markdown-flavored
// reports from live in-memory data. Also builds mailto: links.
import dayjs from 'dayjs';
import { HouseAccount, Reservation, Room, Reminder } from '@/src/store/db';
import { currency, isBetween } from '@/src/utils/date';

export type SummaryInput = {
  rooms: Room[];
  reservations: Reservation[];
  houseAccounts: HouseAccount[];
  reminders: Reminder[];
  propertyName?: string;
  preparedBy?: string;
};

export type Summary = {
  header: string;
  text: string; // pretty plain text for copy / email body
  subject: string;
};

export function buildSummary({ rooms, reservations, houseAccounts, reminders, propertyName = 'StarMax Property', preparedBy = 'Front Desk' }: SummaryInput): Summary {
  const today = dayjs().format('YYYY-MM-DD');
  const dateLong = dayjs().format('dddd, MMMM D, YYYY');

  const totalRooms = rooms.length;
  const oo = rooms.filter((r) => r.status === 'out_of_order' || r.status === 'maintenance').length;
  const dirty = rooms.filter((r) => r.status === 'dirty').length;
  const clean = rooms.filter((r) => r.status === 'clean').length;
  const smoking = rooms.filter((r) => r.smoking).length;
  const nonSmoking = rooms.filter((r) => !r.smoking).length;
  const accessible = rooms.filter((r) => r.accessible).length;

  const inHouseRes = reservations.filter((r) => r.status === 'checked_in' && isBetween(today, r.checkIn, r.checkOut));
  const arrivals = reservations.filter((r) => r.checkIn === today && r.status !== 'cancelled' && r.status !== 'no_show');
  const arrivalsCheckedIn = arrivals.filter((r) => r.status === 'checked_in').length;
  const departures = reservations.filter((r) => r.checkOut === today && (r.status === 'checked_in' || r.status === 'checked_out'));
  const departuresChecked = departures.filter((r) => r.status === 'checked_out').length;
  const noShow = reservations.filter((r) => r.checkIn === today && r.status === 'no_show').length;
  const bookedToday = reservations.filter((r) => (r.createdAt || '').slice(0, 10) === today).length;

  const sold = inHouseRes.length;
  const available = Math.max(0, totalRooms - sold - oo);
  const roomRevenue = inHouseRes.reduce((a, r) => a + (r.nightlyRate || 0), 0);
  const occupancy = totalRooms > 0 ? (sold / totalRooms) * 100 : 0;
  const adr = sold > 0 ? roomRevenue / sold : 0;
  const revpar = totalRooms > 0 ? roomRevenue / totalRooms : 0;
  const houseAccountBalance = houseAccounts.reduce((a, x) => a + (x.balance || 0), 0);
  const openReminders = reminders.filter((r) => !r.read).length;

  const pad = (label: string, value: string, w = 26) => `${label.padEnd(w, ' ')}${value}`;

  const arrivalsList = arrivals.length
    ? arrivals
        .map((r) => `  • ${r.guestName || '(no name)'} — Room ${r.roomNumber || '—'} · ${r.status === 'checked_in' ? 'Checked In' : r.status === 'no_show' ? 'No Show' : 'Pending'}`)
        .join('\n')
    : '  (none)';
  const departuresList = departures.length
    ? departures
        .map((r) => `  • ${r.guestName || '(no name)'} — Room ${r.roomNumber || '—'} · ${r.status === 'checked_out' ? 'Checked Out' : 'Pending'}`)
        .join('\n')
    : '  (none)';
  const openRemindersList = reminders.filter((r) => !r.read).length
    ? reminders
        .filter((r) => !r.read)
        .slice(0, 10)
        .map((r) => `  • [${r.priority.toUpperCase()}] ${r.title}${r.dueDate ? ` — due ${r.dueDate}` : ''}`)
        .join('\n')
    : '  (none)';

  const text = [
    `${propertyName} — Daily Operations Summary`,
    `${dateLong}`,
    `Prepared by: ${preparedBy}`,
    ``,
    `── REVENUE ─────────────────────────`,
    pad('Room Revenue', currency(roomRevenue)),
    pad('Occupancy', `${occupancy.toFixed(1)}%`),
    pad('ADR', currency(adr)),
    pad('RevPAR', currency(revpar)),
    ``,
    `── HOUSE ──────────────────────────`,
    pad('In House', String(sold)),
    pad('Arrivals (total / done)', `${arrivals.length} / ${arrivalsCheckedIn}`),
    pad('Departures (total / done)', `${departures.length} / ${departuresChecked}`),
    pad('No Show / Late Cancel', String(noShow)),
    pad('Booked Today', String(bookedToday)),
    ``,
    `── AVAILABILITY ───────────────────`,
    pad('Total Rooms', String(totalRooms)),
    pad('Sold', String(sold)),
    pad('Out of Order', String(oo)),
    pad('Available', String(available)),
    pad('Dirty', String(dirty)),
    pad('Clean / Ready', String(clean)),
    ``,
    `── ROOMS MIX ──────────────────────`,
    pad('Smoking', String(smoking)),
    pad('Non-Smoking', String(nonSmoking)),
    pad('Accessible', String(accessible)),
    ``,
    `── ARRIVALS TODAY ─────────────────`,
    arrivalsList,
    ``,
    `── DEPARTURES TODAY ───────────────`,
    departuresList,
    ``,
    `── OPEN REMINDERS (top 10) ────────`,
    openRemindersList,
    ``,
    `── OTHER ──────────────────────────`,
    pad('House Accounts', `${houseAccounts.length} (${currency(houseAccountBalance)})`),
    pad('Open Reminders', String(openReminders)),
    ``,
    `— Generated by StarMax-PMS`,
  ].join('\n');

  return {
    header: `${propertyName} — Daily Summary — ${dateLong}`,
    subject: `Daily Ops Summary — ${propertyName} — ${today}`,
    text,
  };
}

export function mailtoUrl(subject: string, body: string, to = ''): string {
  const s = encodeURIComponent(subject);
  const b = encodeURIComponent(body);
  return `mailto:${encodeURIComponent(to)}?subject=${s}&body=${b}`;
}
