import dayjs from 'dayjs';

export const today = () => dayjs().format('YYYY-MM-DD');
export const fmtDate = (s?: string) => (s ? dayjs(s).format('MMM D, YYYY') : '');
export const fmtDay = (s?: string) => (s ? dayjs(s).format('ddd, MMM D') : '');
export const fmtDateLong = () => dayjs().format('dddd, MMMM D, YYYY');
export const daysBetween = (a: string, b: string) => Math.max(0, dayjs(b).diff(dayjs(a), 'day'));
export const isBetween = (target: string, start: string, end: string) => {
  const t = dayjs(target).startOf('day');
  const s = dayjs(start).startOf('day');
  const e = dayjs(end).startOf('day');
  return (t.isSame(s) || t.isAfter(s)) && t.isBefore(e);
};
export const currency = (n: number) =>
  '$' + (n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
