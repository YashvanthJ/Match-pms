// Printable documents (folio, registration card) — text + HTML variants.
import dayjs from 'dayjs';
import { RatePlan, Reservation, Room } from '@/src/store/db';
import { folioBalance } from '@/src/utils/pricing';
import { currency } from '@/src/utils/date';

type Ctx = { reservation: Reservation; room?: Room; ratePlan?: RatePlan; staff?: string };

// ---------- Registration Card --------------------------------------------
export function buildRegCardHtml(c: Ctx): string {
  const r = c.reservation;
  const address = [r.address1, r.city, r.state, r.zip, r.country].filter(Boolean).join(', ');
  const veh = r.vehicle ? [r.vehicle.color, r.vehicle.make, r.vehicle.model, r.vehicle.plate ? `[${r.vehicle.plate}]` : ''].filter(Boolean).join(' ') : '';
  return `
    <h1 class="brand">Registration Card</h1>
    <p class="muted">Confirmation ${escapeHtml(r.confirmationCode)} · Prepared by ${escapeHtml(c.staff || 'Front Desk')} · ${dayjs().format('MMM D, YYYY h:mm A')}</p>

    <h2>Guest</h2>
    <div class="row"><span class="label">Name</span><span class="value">${escapeHtml(r.guestName)}${r.verified ? ' ✓' : ''}${r.dnr ? ' · DNR' : ''}</span></div>
    <div class="row"><span class="label">Phone</span><span class="value">${escapeHtml(r.phone || '')}</span></div>
    <div class="row"><span class="label">Email</span><span class="value">${escapeHtml(r.email || '')}</span></div>
    <div class="row"><span class="label">Address</span><span class="value">${escapeHtml(address || '(none)')}</span></div>
    ${r.company ? `<div class="row"><span class="label">Company</span><span class="value">${escapeHtml(r.company)}</span></div>` : ''}
    <div class="row"><span class="label">Photo ID</span><span class="value">${escapeHtml(r.photoIdRef || '(pending)')}</span></div>
    <div class="row"><span class="label">Additional guests</span><span class="value">${r.additionalGuests.length ? r.additionalGuests.map((g) => escapeHtml(g.name)).join(', ') : '—'}</span></div>
    <div class="row"><span class="label">Vehicle</span><span class="value">${escapeHtml(veh || '—')}</span></div>

    <h2>Stay</h2>
    <div class="row"><span class="label">Room</span><span class="value">${escapeHtml(r.roomNumber || '—')} · ${escapeHtml(c.room?.type || '')}</span></div>
    <div class="row"><span class="label">Rate plan</span><span class="value">${escapeHtml(r.ratePlanName || '—')}</span></div>
    <div class="row"><span class="label">Duration</span><span class="value">${labelDuration(r.durationType)}</span></div>
    <div class="row"><span class="label">Check-in</span><span class="value">${escapeHtml(dayjs(r.checkIn).format('ddd, MMM D, YYYY'))}${r.checkInTime ? ' · ' + escapeHtml(r.checkInTime) : ''}</span></div>
    <div class="row"><span class="label">Check-out</span><span class="value">${escapeHtml(r.checkOut ? dayjs(r.checkOut).format('ddd, MMM D, YYYY') : '—')}${r.checkOutTime ? ' · ' + escapeHtml(r.checkOutTime) : ''}</span></div>
    <div class="row"><span class="label">Guests</span><span class="value">${r.adults} adult${r.adults !== 1 ? 's' : ''}${r.children ? `, ${r.children} child${r.children !== 1 ? 'ren' : ''}` : ''}${r.pets ? `, ${r.pets} pet${r.pets !== 1 ? 's' : ''}` : ''}</span></div>
    <div class="row"><span class="label">Guarantee</span><span class="value">${escapeHtml(r.guaranteeMethod || 'Property Guarantee')}</span></div>
    <div class="row total"><span class="label">Total for stay</span><span class="value">${currency(r.totalAmount)}</span></div>

    <h2>Signature</h2>
    <p>Guest agrees to the terms and conditions of the property. Photo ID is required at check-in. Damages, incidentals, and any additional charges will be posted to this reservation.</p>
    <div style="display:flex; gap: 32px; margin-top: 24px;">
      <div style="flex:1"><div style="border-bottom:1px solid #333; height:32px;"></div><div class="muted">Guest signature · Date</div></div>
      <div style="flex:1"><div style="border-bottom:1px solid #333; height:32px;"></div><div class="muted">Staff signature · Date</div></div>
    </div>
  `;
}

export function buildRegCardText(c: Ctx): string {
  const r = c.reservation;
  const address = [r.address1, r.city, r.state, r.zip, r.country].filter(Boolean).join(', ');
  return [
    `REGISTRATION CARD — ${r.confirmationCode}`,
    `Prepared by ${c.staff || 'Front Desk'} on ${dayjs().format('MMM D, YYYY h:mm A')}`,
    ``,
    `Guest:  ${r.guestName}${r.verified ? ' (verified)' : ''}${r.dnr ? ' [DNR]' : ''}`,
    `Phone:  ${r.phone || '—'}`,
    `Email:  ${r.email || '—'}`,
    `Address: ${address || '—'}`,
    ...(r.company ? [`Company: ${r.company}`] : []),
    `Additional guests: ${r.additionalGuests.length ? r.additionalGuests.map((g) => g.name).join(', ') : '—'}`,
    ``,
    `Room:   ${r.roomNumber} (${c.room?.type || ''})`,
    `Rate:   ${r.ratePlanName} — ${currency(r.nightlyRate)}`,
    `Stay:   ${labelDuration(r.durationType)}`,
    `From:   ${dayjs(r.checkIn).format('ddd, MMM D')}${r.checkInTime ? ' ' + r.checkInTime : ''}`,
    `To:     ${r.checkOut ? dayjs(r.checkOut).format('ddd, MMM D') : '—'}${r.checkOutTime ? ' ' + r.checkOutTime : ''}`,
    `Total:  ${currency(r.totalAmount)}`,
    ``,
    `Guest signature: __________________________________`,
    `Staff signature: __________________________________`,
  ].join('\n');
}

// ---------- Folio --------------------------------------------------------
export function buildFolioHtml(c: Ctx): string {
  const r = c.reservation;
  const bal = folioBalance(r);
  const rows = [
    ...r.charges.map((ch) => ({ date: ch.date, type: ch.category.replace('_', ' '), desc: ch.description, amount: ch.amount })),
    ...r.payments.map((p) => ({ date: p.date, type: `PAYMENT ${p.method}`, desc: p.note || '', amount: -p.amount })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const body = rows
    .map((row) => `<tr><td>${escapeHtml(dayjs(row.date).format('MMM D, h:mm A'))}</td><td>${escapeHtml(row.type)}</td><td>${escapeHtml(row.desc)}</td><td style="text-align:right;">${row.amount < 0 ? '-' : ''}${currency(Math.abs(row.amount))}</td></tr>`)
    .join('');
  return `
    <h1 class="brand">Folio ${escapeHtml(r.confirmationCode)}</h1>
    <p class="muted">${escapeHtml(r.guestName)} · Room ${escapeHtml(r.roomNumber || '—')} · Prepared by ${escapeHtml(c.staff || 'Front Desk')} · ${dayjs().format('MMM D, YYYY h:mm A')}</p>

    <h2>Guest</h2>
    <div class="row"><span class="label">Name</span><span class="value">${escapeHtml(r.guestName)}</span></div>
    <div class="row"><span class="label">Email</span><span class="value">${escapeHtml(r.email || '')}</span></div>
    <div class="row"><span class="label">Phone</span><span class="value">${escapeHtml(r.phone || '')}</span></div>

    <h2>Stay</h2>
    <div class="row"><span class="label">Room / Rate plan</span><span class="value">${escapeHtml(r.roomNumber || '—')} · ${escapeHtml(r.ratePlanName || '—')}</span></div>
    <div class="row"><span class="label">Check-in / out</span><span class="value">${escapeHtml(dayjs(r.checkIn).format('MMM D'))} → ${escapeHtml(r.checkOut ? dayjs(r.checkOut).format('MMM D, YYYY') : '—')}</span></div>

    <h2>Ledger</h2>
    <table>
      <thead><tr><th>Date</th><th>Type</th><th>Description</th><th style="text-align:right;">Amount</th></tr></thead>
      <tbody>${body || '<tr><td colspan="4" class="muted">No transactions</td></tr>'}</tbody>
    </table>

    <div style="margin-top:24px;">
      <div class="row"><span class="label">Charges</span><span class="value">${currency(bal.charges)}</span></div>
      <div class="row"><span class="label">Payments</span><span class="value">-${currency(bal.payments)}</span></div>
      <div class="row total"><span class="label">Folio balance</span><span class="value">${currency(bal.balance)}</span></div>
    </div>

    <p class="muted" style="margin-top:32px;">Thank you for staying with us — Generated by StarMax-PMS.</p>
  `;
}

export function buildFolioText(c: Ctx): string {
  const r = c.reservation;
  const bal = folioBalance(r);
  const rows = [
    ...r.charges.map((ch) => ({ date: ch.date, type: ch.category.replace('_', ' '), desc: ch.description, amount: ch.amount })),
    ...r.payments.map((p) => ({ date: p.date, type: `PAY ${p.method}`, desc: p.note || '', amount: -p.amount })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return [
    `FOLIO ${r.confirmationCode}`,
    `${r.guestName} · Room ${r.roomNumber || '—'}`,
    `${dayjs(r.checkIn).format('MMM D')} → ${r.checkOut ? dayjs(r.checkOut).format('MMM D, YYYY') : '—'}`,
    ``,
    ...rows.map((row) => `${dayjs(row.date).format('MMM D, h:mm A')} ${row.type.padEnd(14, ' ')} ${(row.desc || '').padEnd(30, ' ')} ${row.amount < 0 ? '-' : ' '}${currency(Math.abs(row.amount))}`),
    ``,
    `Charges: ${currency(bal.charges)}`,
    `Payments: -${currency(bal.payments)}`,
    `Balance:  ${currency(bal.balance)}`,
  ].join('\n');
}

function labelDuration(d: string) {
  return d === 'day_use' ? '4-hour day use' : d === 'weekly' ? '1 week' : '1 night (or more)';
}

function escapeHtml(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
