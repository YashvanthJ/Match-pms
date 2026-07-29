// Pricing computation for a reservation: base rate × quantity + taxes.
import dayjs from 'dayjs';
import { RatePlan, Reservation, Room, DurationType } from '@/src/store/db';

export type PricingBreakdown = {
  nightlyRate: number;      // per-unit rate used
  units: number;            // # of nights (or 1 for day-use / 7 for weekly)
  unitLabel: string;
  roomSubtotal: number;
  stateTax: number;
  cityTax: number;
  countyTax: number;
  totalTax: number;
  grandTotal: number;
};

export function ratePlanRateForMonth(rp: RatePlan | undefined, monthIndex: number): number {
  if (!rp) return 0;
  const monthly = rp.monthlyRates?.[monthIndex];
  return typeof monthly === 'number' && monthly > 0 ? monthly : rp.baseRate;
}

export function computeStayUnits(durationType: DurationType, checkIn: string, checkOut: string): { units: number; unitLabel: string } {
  if (durationType === 'day_use') return { units: 1, unitLabel: 'day use (4h)' };
  if (durationType === 'weekly') {
    const nights = Math.max(1, dayjs(checkOut).diff(dayjs(checkIn), 'day'));
    const weeks = Math.max(1, Math.ceil(nights / 7));
    return { units: weeks, unitLabel: weeks === 1 ? 'week' : 'weeks' };
  }
  const nights = Math.max(1, dayjs(checkOut).diff(dayjs(checkIn), 'day'));
  return { units: nights, unitLabel: nights === 1 ? 'night' : 'nights' };
}

export function computePricing({
  room,
  ratePlan,
  durationType,
  checkIn,
  checkOut,
}: {
  room?: Room;
  ratePlan?: RatePlan;
  durationType: DurationType;
  checkIn: string;
  checkOut: string;
}): PricingBreakdown {
  const monthIndex = checkIn ? dayjs(checkIn).month() : dayjs().month();
  const rate = ratePlanRateForMonth(ratePlan, monthIndex) || room?.baseRate || 0;
  const { units, unitLabel } = computeStayUnits(durationType, checkIn, checkOut);
  const roomSubtotal = rate * units;
  if (!room || room.taxExempt) {
    return {
      nightlyRate: rate,
      units,
      unitLabel,
      roomSubtotal,
      stateTax: 0,
      cityTax: 0,
      countyTax: 0,
      totalTax: 0,
      grandTotal: roomSubtotal,
    };
  }
  const stateTax = round2((roomSubtotal * (room.stateTax || 0)) / 100);
  const cityTax = round2((roomSubtotal * (room.cityTax || 0)) / 100);
  const countyTax = round2((roomSubtotal * (room.countyTax || 0)) / 100);
  const totalTax = round2(stateTax + cityTax + countyTax);
  return {
    nightlyRate: rate,
    units,
    unitLabel,
    roomSubtotal: round2(roomSubtotal),
    stateTax,
    cityTax,
    countyTax,
    totalTax,
    grandTotal: round2(roomSubtotal + totalTax),
  };
}

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function folioBalance(r: Reservation): {
  charges: number;
  payments: number;
  balance: number;
} {
  const charges = r.charges.reduce((a, c) => a + c.amount, 0);
  const payments = r.payments.reduce((a, p) => a + p.amount, 0);
  return {
    charges: round2(charges),
    payments: round2(payments),
    balance: round2(charges - payments),
  };
}
