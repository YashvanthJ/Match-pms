import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import dayjs from 'dayjs';

import AppShell from '@/src/components/AppShell';
import FormField from '@/src/components/FormField';
import StatusBadge from '@/src/components/StatusBadge';
import { colors, radius, shadow, spacing } from '@/src/theme';
import db, {
  AdditionalGuest,
  DurationType,
  FolioCharge,
  FolioPayment,
  PaymentMethod,
  RatePlan,
  RatePlanType,
  Reservation,
  Room,
} from '@/src/store/db';
import { useStore } from '@/src/store/context';
import { useToast } from '@/src/components/Toast';
import { currency, today as todayStr } from '@/src/utils/date';
import { computePricing, folioBalance } from '@/src/utils/pricing';
import { printDocument } from '@/src/utils/print';
import { pushRecent } from '@/src/utils/recent';
import { buildFolioHtml, buildFolioText, buildRegCardHtml, buildRegCardText } from '@/src/utils/documents';

type Tab = 'guest' | 'stay' | 'folio';

const DURATIONS: { id: DurationType; label: string; icon: keyof typeof Ionicons.glyphMap; hint: string }[] = [
  { id: 'day_use', label: '4-Hour Day Use', icon: 'time-outline', hint: 'Same-day check-in and check-out' },
  { id: 'nightly', label: '1 Night', icon: 'moon-outline', hint: 'Standard overnight stay' },
  { id: 'weekly', label: '1 Week', icon: 'calendar-outline', hint: '7-night stay, weekly rate applies' },
];

export default function ReservationForm() {
  const params = useLocalSearchParams<{ id?: string; tab?: Tab }>();
  const { rooms, ratePlans, reservations, dnr, user, refresh } = useStore();
  const router = useRouter();
  const toast = useToast();

  const editing: Reservation | undefined = useMemo(() => reservations.find((r) => r.id === params.id), [reservations, params.id]);
  const [tab, setTab] = useState<Tab>((params.tab as Tab) || 'guest');
  useEffect(() => { if (params.tab) setTab(params.tab as Tab); }, [params.tab]);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  // Track "Recently Viewed" whenever we open an existing reservation
  useEffect(() => {
    if (params.id) { pushRecent(String(params.id)); }
  }, [params.id]);

  // Guest fields
  const [guestName, setGuestName] = useState(editing?.guestName || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [address1, setAddress1] = useState(editing?.address1 || '');
  const [city, setCity] = useState(editing?.city || '');
  const [state, setState] = useState(editing?.state || '');
  const [zip, setZip] = useState(editing?.zip || '');
  const [country, setCountry] = useState(editing?.country || 'US');
  const [verified, setVerified] = useState(!!editing?.verified);
  const [dnrFlag, setDnrFlag] = useState(!!editing?.dnr);
  const [photoIdRef, setPhotoIdRef] = useState(editing?.photoIdRef || '');
  const [company, setCompany] = useState(editing?.company || '');
  const [guaranteeMethod, setGuaranteeMethod] = useState<Reservation['guaranteeMethod']>(editing?.guaranteeMethod || 'Property Guarantee');
  const [additionalGuests, setAdditionalGuests] = useState<AdditionalGuest[]>(editing?.additionalGuests || []);
  const [vehicleMake, setVehicleMake] = useState(editing?.vehicle?.make || '');
  const [vehicleModel, setVehicleModel] = useState(editing?.vehicle?.model || '');
  const [vehicleColor, setVehicleColor] = useState(editing?.vehicle?.color || '');
  const [vehiclePlate, setVehiclePlate] = useState(editing?.vehicle?.plate || '');

  // Stay fields
  const [durationType, setDurationType] = useState<DurationType>(editing?.durationType || 'nightly');
  const [checkIn, setCheckIn] = useState(editing?.checkIn || todayStr());
  const [checkOut, setCheckOut] = useState(editing?.checkOut || dayjs().add(1, 'day').format('YYYY-MM-DD'));
  const [checkInTime, setCheckInTime] = useState(editing?.checkInTime || '15:00');
  const [checkOutTime, setCheckOutTime] = useState(editing?.checkOutTime || '11:00');
  const [adults, setAdults] = useState(String(editing?.adults ?? 1));
  const [children, setChildren] = useState(String(editing?.children ?? 0));
  const [pets, setPets] = useState(String(editing?.pets ?? 0));
  const [needsAssistance, setNeedsAssistance] = useState(!!editing?.needsAssistance);
  const [roomId, setRoomId] = useState(editing?.roomId || '');
  const [ratePlanId, setRatePlanId] = useState(editing?.ratePlanId || '');
  const [roomPreferences, setRoomPreferences] = useState(editing?.roomPreferences || '');
  const [stayRequests, setStayRequests] = useState(editing?.stayRequests || '');
  const [bookingRemarks, setBookingRemarks] = useState(editing?.bookingRemarks || '');
  const [stayRemarks, setStayRemarks] = useState(editing?.stayRemarks || '');
  const [housekeepingRemarks, setHousekeepingRemarks] = useState(editing?.housekeepingRemarks || '');
  const [groupRemarks, setGroupRemarks] = useState(editing?.groupRemarks || '');

  // Folio
  const [payVisible, setPayVisible] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');

  const room = useMemo(() => rooms.find((r) => r.id === roomId), [rooms, roomId]);
  const ratePlan = useMemo(() => ratePlans.find((r) => r.id === ratePlanId), [ratePlans, ratePlanId]);

  // Refs guarantee save() reads the LATEST state even if the closure it was
  // bound to on the sticky Save button is stale for any reason.
  const roomIdRef = useRef(roomId);
  const ratePlanIdRef = useRef(ratePlanId);
  const guestNameRef = useRef(guestName);
  const checkInRef = useRef(checkIn);
  const checkOutRef = useRef(checkOut);
  useEffect(() => { roomIdRef.current = roomId; }, [roomId]);
  useEffect(() => { ratePlanIdRef.current = ratePlanId; }, [ratePlanId]);
  useEffect(() => { guestNameRef.current = guestName; }, [guestName]);
  useEffect(() => { checkInRef.current = checkIn; }, [checkIn]);
  useEffect(() => { checkOutRef.current = checkOut; }, [checkOut]);

  // Auto-adjust checkOut when duration changes
  useEffect(() => {
    if (!checkIn) return;
    if (durationType === 'day_use') setCheckOut(checkIn);
    else if (durationType === 'weekly') setCheckOut(dayjs(checkIn).add(7, 'day').format('YYYY-MM-DD'));
    else if (durationType === 'nightly' && checkOut <= checkIn) setCheckOut(dayjs(checkIn).add(1, 'day').format('YYYY-MM-DD'));
  }, [durationType, checkIn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter rate plans by matching type (nightly reservations use walk_in rate plans)
  const targetRatePlanType: RatePlanType = durationType === 'nightly' ? 'walk_in' : durationType;
  const compatibleRatePlans = useMemo(
    () => ratePlans.filter((r) => r.active && r.type === targetRatePlanType),
    [ratePlans, targetRatePlanType],
  );

  // Pricing
  const pricing = useMemo(
    () => computePricing({ room, ratePlan, durationType, checkIn, checkOut }),
    [room, ratePlan, durationType, checkIn, checkOut],
  );

  // Check DNR match on guest name change
  const dnrMatch = useMemo(() => {
    const n = guestName.trim().toLowerCase();
    if (!n) return null;
    return dnr.find((d) => d.active && d.name.trim().toLowerCase() === n) || null;
  }, [guestName, dnr]);
  useEffect(() => { if (dnrMatch) setDnrFlag(true); }, [dnrMatch]);

  const validate = (): string | null => {
    const gn = (guestNameRef.current || '').trim();
    const rid = roomIdRef.current;
    const rpid = ratePlanIdRef.current;
    const ci = checkInRef.current;
    const co = checkOutRef.current;
    if (!gn) return 'Guest name required';
    if (!rid) return 'Select a room';
    if (!rpid) return 'Select a rate plan';
    if (!ci) return 'Check-in date required';
    if (durationType !== 'day_use' && !co) return 'Check-out date required';
    if (durationType === 'nightly' && co <= ci) return 'Check-out must be after check-in';
    return null;
  };

  const buildPayload = (): Partial<Reservation> => ({
    id: editing?.id,
    guestName: (guestNameRef.current || '').trim(),
    phone: phone.trim(),
    email: email.trim(),
    address1, city, state, zip, country,
    verified,
    dnr: dnrFlag,
    photoIdRef,
    company: company.trim() || undefined,
    guaranteeMethod,
    additionalGuests,
    vehicle: (vehicleMake || vehicleModel || vehiclePlate) ? { make: vehicleMake, model: vehicleModel, color: vehicleColor, plate: vehiclePlate } : undefined,
    roomId: roomIdRef.current,
    roomNumber: rooms.find((r) => r.id === roomIdRef.current)?.number || '',
    durationType,
    checkIn: checkInRef.current,
    checkOut: checkOutRef.current,
    checkInTime,
    checkOutTime,
    adults: parseInt(adults) || 1,
    children: parseInt(children) || 0,
    pets: parseInt(pets) || 0,
    needsAssistance,
    ratePlanId: ratePlanIdRef.current,
    ratePlanName: ratePlans.find((r) => r.id === ratePlanIdRef.current)?.name || '',
    nightlyRate: pricing.nightlyRate,
    totalAmount: pricing.grandTotal,
    taxes: pricing.totalTax,
    roomPreferences, stayRequests, bookingRemarks, stayRemarks, housekeepingRemarks, groupRemarks,
  });

  const save = async () => {
    const err = validate();
    if (err) { toast.show(err, 'error'); return; }
    const payload = buildPayload();
    // If creating, seed initial folio charge
    if (!editing) {
      const now = new Date().toISOString();
      const charges: FolioCharge[] = [
        { id: db.uuid(), category: 'ROOM_RENT', description: `${pricing.units} ${pricing.unitLabel} × ${currency(pricing.nightlyRate)}`, amount: pricing.roomSubtotal, date: now },
      ];
      if (pricing.stateTax) charges.push({ id: db.uuid(), category: 'TAX_STATE', description: `State tax`, amount: pricing.stateTax, date: now });
      if (pricing.cityTax) charges.push({ id: db.uuid(), category: 'TAX_CITY', description: `City tax`, amount: pricing.cityTax, date: now });
      if (pricing.countyTax) charges.push({ id: db.uuid(), category: 'TAX_COUNTY', description: `County tax`, amount: pricing.countyTax, date: now });
      payload.charges = charges;
      payload.payments = [];
    }
    const saved = await db.saveReservation(payload);
    await refresh();
    toast.show(editing ? 'Reservation updated' : 'Reservation created', 'success');
    if (!editing) router.replace({ pathname: '/reservation-form', params: { id: saved.id, tab: 'folio' } });
  };

  const checkIn_ = async () => {
    if (!editing) return;
    await db.saveReservation({ id: editing.id, status: 'checked_in', checkedInAt: new Date().toISOString() });
    await refresh();
    toast.show('Guest checked in · printing reg card…', 'success');
    // Auto-print registration card immediately after check-in
    const updated = { ...editing, status: 'checked_in' as const, checkedInAt: new Date().toISOString() };
    const p = { reservation: updated, room, ratePlan, staff: user?.displayName || 'Front Desk' };
    await printDocument({ title: 'Registration Card', html: buildRegCardHtml(p), text: buildRegCardText(p) });
  };
  const checkOut_ = async () => {
    if (!editing) return;
    const bal = folioBalance(editing);
    if (bal.balance > 0.01) {
      toast.show(`Balance ${currency(bal.balance)} due before check-out`, 'error');
      setTab('folio');
      return;
    }
    await db.saveReservation({ id: editing.id, status: 'checked_out', checkedOutAt: new Date().toISOString() });
    if (room) await db.saveRoom({ id: room.id, status: 'dirty' });
    await refresh();
    toast.show('Guest checked out · room set to Dirty', 'success');
  };
  const cancel_ = async () => {
    if (!editing) return;
    await db.saveReservation({ id: editing.id, status: 'cancelled', cancelledAt: new Date().toISOString(), cancellationReason });
    await refresh();
    setCancelVisible(false);
    toast.show('Reservation cancelled', 'info');
  };
  const refund_ = async () => {
    if (!editing) return;
    const bal = folioBalance(editing);
    if (bal.payments <= 0) { toast.show('No payments to refund', 'error'); return; }
    // Refund equal to net payments (payments - previous refunds)
    const refundAmount = Math.max(0, bal.payments - Math.abs(editing.charges.filter((c) => c.category === 'REFUND').reduce((a, c) => a + c.amount, 0)));
    if (refundAmount <= 0.01) { toast.show('Nothing to refund', 'info'); return; }
    const newCharges: FolioCharge[] = [
      ...editing.charges,
      { id: db.uuid(), category: 'REFUND', description: 'Refund to guest', amount: -refundAmount, date: new Date().toISOString() },
    ];
    await db.saveReservation({ id: editing.id, charges: newCharges });
    await refresh();
    toast.show(`${currency(refundAmount)} refunded`, 'success');
  };

  const printRegCard = async () => {
    if (!editing) { toast.show('Save reservation first', 'error'); return; }
    const p = { reservation: editing, room, ratePlan, staff: user?.displayName || 'Front Desk' };
    await printDocument({ title: 'Registration Card', html: buildRegCardHtml(p), text: buildRegCardText(p) });
  };
  const printFolio = async () => {
    if (!editing) return;
    const p = { reservation: editing, room, ratePlan, staff: user?.displayName || 'Front Desk' };
    await printDocument({ title: `Folio ${editing.confirmationCode}`, html: buildFolioHtml(p), text: buildFolioText(p) });
  };

  const balance = editing ? folioBalance(editing) : { charges: pricing.grandTotal, payments: 0, balance: pricing.grandTotal };

  // ---- render helpers -------------------------------------------------------
  const HeaderStrip = editing ? (
    <View style={styles.strip}>
      <View style={{ flex: 1 }}>
        <Text style={styles.stripCode}>{editing.confirmationCode} · Room {editing.roomNumber || '—'}</Text>
        <Text style={styles.stripName} numberOfLines={1}>
          {editing.guestName || '(no name)'} {dnrFlag ? '· DNR' : ''}
        </Text>
      </View>
      <StatusBadge status={editing.status} />
    </View>
  ) : null;

  const TabBar = (
    <View style={styles.tabBar}>
      {(['guest', 'stay', 'folio'] as Tab[]).map((t) => {
        const active = tab === t;
        return (
          <Pressable key={t} onPress={() => setTab(t)} testID={`res-tab-${t}`} style={[styles.tab, active && styles.tabActive]}>
            <Text style={[styles.tabText, active && styles.tabTextActive]}>
              {t === 'guest' ? 'Guest' : t === 'stay' ? 'Stay' : 'Folio'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const GuestTab = (
    <View>
      {dnrMatch ? (
        <View style={styles.dnrBanner} testID="dnr-banner">
          <Ionicons name="warning" size={18} color={colors.error} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dnrTitle}>Do-Not-Rent match</Text>
            <Text style={styles.dnrSub}>Reason: {dnrMatch.reason || '(no reason on file)'}</Text>
          </View>
        </View>
      ) : null}

      <Text style={styles.section}>Primary guest</Text>
      <FormField testID="res-guest-name" label="Full name *" value={guestName} onChangeText={setGuestName} placeholder="MCGHEE, ERIC" />
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <FormField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+1 224 415 5772" testID="res-phone" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="s@j.com" testID="res-email" />
        </View>
      </View>
      <FormField label="Address" value={address1} onChangeText={setAddress1} placeholder="1217 PARK AVE" testID="res-address" />
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 2 }}>
          <FormField label="City" value={city} onChangeText={setCity} placeholder="CHICAGO HEIGHTS" testID="res-city" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField label="State" value={state} onChangeText={setState} autoCapitalize="characters" placeholder="IL" testID="res-state" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <FormField label="ZIP" value={zip} onChangeText={setZip} keyboardType="number-pad" placeholder="60411" testID="res-zip" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField label="Country" value={country} onChangeText={setCountry} autoCapitalize="characters" placeholder="US" testID="res-country" />
        </View>
      </View>

      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.switchLabel}>Verified</Text>
          <Text style={styles.switchHint}>Photo ID confirmed at check-in.</Text>
        </View>
        <Switch value={verified} onValueChange={setVerified} thumbColor={verified ? colors.brandPrimary : undefined} testID="res-verified" />
      </View>
      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.switchLabel}>Do Not Rent</Text>
          <Text style={styles.switchHint}>Flag this guest to prevent future bookings.</Text>
        </View>
        <Switch value={dnrFlag} onValueChange={setDnrFlag} thumbColor={dnrFlag ? colors.error : undefined} testID="res-dnr" />
      </View>
      <FormField label="Photo ID reference / note" value={photoIdRef} onChangeText={setPhotoIdRef} placeholder="e.g. IL DL A123-4567-8901" testID="res-photoid" />

      <Text style={styles.section}>Company & guarantee</Text>
      <FormField label="Company" value={company} onChangeText={setCompany} placeholder="(optional)" testID="res-company" />
      <Text style={styles.pickerLabel}>Guarantee method</Text>
      <View style={styles.chipRow}>
        {(['Property Guarantee', 'Credit Card', 'Prepaid', 'None'] as const).map((g) => {
          const active = guaranteeMethod === g;
          return (
            <Pressable key={g} onPress={() => setGuaranteeMethod(g)} style={[styles.chip, active && styles.chipActive]} testID={`res-guarantee-${g}`}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{g}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>Additional guests ({additionalGuests.length})</Text>
      {additionalGuests.map((g, i) => (
        <View key={g.id} style={styles.guestRow}>
          <FormField
            label={`Guest ${i + 2}`}
            value={g.name}
            onChangeText={(v) => {
              const next = [...additionalGuests];
              next[i] = { ...next[i], name: v };
              setAdditionalGuests(next);
            }}
            testID={`res-additional-guest-${i}`}
          />
          <Pressable onPress={() => setAdditionalGuests(additionalGuests.filter((_, idx) => idx !== i))} style={styles.removeBtn} testID={`res-additional-guest-remove-${i}`}>
            <Ionicons name="close" size={16} color={colors.error} />
          </Pressable>
        </View>
      ))}
      <Pressable
        onPress={() => setAdditionalGuests([...additionalGuests, { id: db.uuid(), name: '' }])}
        style={styles.addRow}
        testID="res-additional-guest-add"
      >
        <Ionicons name="add" size={18} color={colors.brandPrimary} />
        <Text style={styles.addRowText}>Add guest</Text>
      </Pressable>

      <Text style={styles.section}>Vehicle</Text>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <FormField label="Make" value={vehicleMake} onChangeText={setVehicleMake} testID="res-vehicle-make" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField label="Model" value={vehicleModel} onChangeText={setVehicleModel} testID="res-vehicle-model" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <FormField label="Color" value={vehicleColor} onChangeText={setVehicleColor} testID="res-vehicle-color" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField label="Plate" value={vehiclePlate} onChangeText={setVehiclePlate} autoCapitalize="characters" testID="res-vehicle-plate" />
        </View>
      </View>
    </View>
  );

  const StayTab = (
    <View>
      <Text style={styles.section}>Duration</Text>
      <View style={{ gap: spacing.sm }}>
        {DURATIONS.map((d) => {
          const active = durationType === d.id;
          return (
            <Pressable
              key={d.id}
              onPress={() => setDurationType(d.id)}
              testID={`res-duration-${d.id}`}
              style={[styles.durationRow, active && styles.durationRowActive]}
            >
              <View style={[styles.durationIcon, active && { backgroundColor: colors.brandPrimary }]}>
                <Ionicons name={d.icon} size={18} color={active ? colors.onBrandPrimary : colors.brandPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.durationLabel, active && { color: colors.brandPrimary }]}>{d.label}</Text>
                <Text style={styles.durationHint}>{d.hint}</Text>
              </View>
              {active ? <Ionicons name="checkmark-circle" size={20} color={colors.brandPrimary} /> : null}
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>Dates</Text>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <FormField label="Check-in date *" value={checkIn} onChangeText={setCheckIn} placeholder="YYYY-MM-DD" testID="res-checkin" />
        </View>
        {durationType === 'day_use' ? (
          <View style={{ flex: 1 }}>
            <FormField label="Check-in time" value={checkInTime} onChangeText={setCheckInTime} placeholder="15:00" testID="res-checkin-time" />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <FormField label="Check-out date *" value={checkOut} onChangeText={setCheckOut} placeholder="YYYY-MM-DD" testID="res-checkout" />
          </View>
        )}
      </View>
      {durationType === 'day_use' ? (
        <FormField label="Check-out time" value={checkOutTime} onChangeText={setCheckOutTime} placeholder="19:00" testID="res-checkout-time" />
      ) : null}

      <Text style={styles.section}>Guests</Text>
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <View style={{ flex: 1 }}>
          <FormField testID="res-adults" label="Adults" value={adults} onChangeText={setAdults} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField testID="res-children" label="Children" value={children} onChangeText={setChildren} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <FormField testID="res-pets" label="Pets" value={pets} onChangeText={setPets} keyboardType="number-pad" />
        </View>
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Requires assistance</Text>
        <Switch value={needsAssistance} onValueChange={setNeedsAssistance} thumbColor={needsAssistance ? colors.brandPrimary : undefined} testID="res-assistance" />
      </View>

      <Text style={styles.section}>Room *</Text>
      {rooms.length === 0 ? (
        <Text style={styles.helper}>No rooms configured yet. Add a room first.</Text>
      ) : (
        <View style={styles.pickerList}>
          {rooms.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => setRoomId(r.id)}
              testID={`room-option-${r.id}`}
              style={[styles.pickerRow, roomId === r.id && styles.pickerRowActive]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.pickerTitle}>Room {r.number} · {r.type}</Text>
                <Text style={styles.pickerSub}>
                  Base {currency(r.baseRate)} · BAR {currency(r.barRate)}
                  {r.taxExempt ? ' · Tax Exempt' : ` · Tax ${(r.stateTax + r.cityTax + r.countyTax).toFixed(1)}%`}
                </Text>
              </View>
              {roomId === r.id ? <Ionicons name="checkmark-circle" size={20} color={colors.brandPrimary} /> : null}
            </Pressable>
          ))}
        </View>
      )}

      <Text style={styles.section}>Rate plan * <Text style={styles.sectionHint}>({durationType === 'day_use' ? 'Day Use' : durationType === 'weekly' ? 'Weekly' : 'Walk-In / Nightly'} plans)</Text></Text>
      {compatibleRatePlans.length === 0 ? (
        <Text style={styles.helper}>No {targetRatePlanType === 'day_use' ? 'Day Use' : targetRatePlanType === 'weekly' ? 'Weekly' : 'Walk-In'} rate plans yet. Add one under Rate Plans.</Text>
      ) : (
        <View style={styles.pickerList}>
          {compatibleRatePlans.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => setRatePlanId(r.id)}
              testID={`rateplan-option-${r.id}`}
              style={[styles.pickerRow, ratePlanId === r.id && styles.pickerRowActive]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.pickerTitle}>{r.name}</Text>
                <Text style={styles.pickerSub}>{r.code} · {currency(r.baseRate)} {r.type === 'day_use' ? '/day-use' : r.type === 'weekly' ? '/week' : '/night'}</Text>
              </View>
              {ratePlanId === r.id ? <Ionicons name="checkmark-circle" size={20} color={colors.brandPrimary} /> : null}
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.summary} testID="stay-pricing-summary">
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{pricing.units} × {currency(pricing.nightlyRate)} ({pricing.unitLabel})</Text>
          <Text style={styles.summaryValue}>{currency(pricing.roomSubtotal)}</Text>
        </View>
        {!room?.taxExempt ? (
          <>
            {pricing.stateTax > 0 ? (
              <View style={styles.summaryRow}><Text style={styles.summaryLabel}>State tax ({room?.stateTax}%)</Text><Text style={styles.summaryValue}>{currency(pricing.stateTax)}</Text></View>
            ) : null}
            {pricing.cityTax > 0 ? (
              <View style={styles.summaryRow}><Text style={styles.summaryLabel}>City tax ({room?.cityTax}%)</Text><Text style={styles.summaryValue}>{currency(pricing.cityTax)}</Text></View>
            ) : null}
            {pricing.countyTax > 0 ? (
              <View style={styles.summaryRow}><Text style={styles.summaryLabel}>County tax ({room?.countyTax}%)</Text><Text style={styles.summaryValue}>{currency(pricing.countyTax)}</Text></View>
            ) : null}
          </>
        ) : (
          <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Tax</Text><Text style={styles.summaryValue}>Exempt</Text></View>
        )}
        <View style={[styles.summaryRow, { marginTop: spacing.sm, borderTopWidth: 1, borderTopColor: 'rgba(46,58,50,0.2)', paddingTop: spacing.sm }]}>
          <Text style={[styles.summaryLabel, { fontWeight: '700' }]}>Total for stay</Text>
          <Text style={styles.summaryTotal}>{currency(pricing.grandTotal)}</Text>
        </View>
      </View>

      <Text style={styles.section}>Preferences & remarks</Text>
      <FormField label="Room preferences" value={roomPreferences} onChangeText={setRoomPreferences} multiline numberOfLines={2} testID="res-room-prefs" />
      <FormField label="Stay requests" value={stayRequests} onChangeText={setStayRequests} multiline numberOfLines={2} testID="res-stay-requests" />
      <FormField label="Housekeeping remarks" value={housekeepingRemarks} onChangeText={setHousekeepingRemarks} multiline numberOfLines={2} testID="res-hk-remarks" />
      <FormField label="Booking remarks" value={bookingRemarks} onChangeText={setBookingRemarks} multiline numberOfLines={2} testID="res-booking-remarks" />
      <FormField label="Stay remarks" value={stayRemarks} onChangeText={setStayRemarks} multiline numberOfLines={2} testID="res-stay-remarks" />
      <FormField label="Group remarks" value={groupRemarks} onChangeText={setGroupRemarks} multiline numberOfLines={2} testID="res-group-remarks" />
    </View>
  );

  const FolioTab = editing ? (
    <View>
      <View style={styles.folioSummary}>
        <View style={styles.folioSummaryRow}>
          <Text style={styles.folioSummaryLabel}>Charges</Text>
          <Text style={styles.folioSummaryValue}>{currency(balance.charges)}</Text>
        </View>
        <View style={styles.folioSummaryRow}>
          <Text style={styles.folioSummaryLabel}>Payments</Text>
          <Text style={styles.folioSummaryValue}>-{currency(balance.payments)}</Text>
        </View>
        <View style={[styles.folioSummaryRow, { borderTopWidth: 1, borderTopColor: 'rgba(46,58,50,0.15)', paddingTop: 8, marginTop: 4 }]}>
          <Text style={[styles.folioSummaryLabel, { fontWeight: '700' }]}>Folio balance</Text>
          <Text style={styles.folioBalance} testID="folio-balance">{currency(balance.balance)}</Text>
        </View>
      </View>

      <View style={styles.payRow}>
        <Pressable onPress={() => setPayVisible(true)} style={styles.payBtn} testID="folio-pay-button">
          <Ionicons name="card" size={18} color={colors.onBrandPrimary} />
          <Text style={styles.payBtnText}>Take payment</Text>
        </Pressable>
        <Pressable onPress={refund_} style={styles.refundBtn} testID="folio-refund-button">
          <Ionicons name="return-up-back" size={18} color={colors.warning} />
          <Text style={styles.refundBtnText}>Refund</Text>
        </Pressable>
      </View>

      <Text style={styles.section}>Ledger</Text>
      {editing.charges.length === 0 && editing.payments.length === 0 ? (
        <Text style={styles.helper}>No transactions yet.</Text>
      ) : (
        <View style={styles.ledger}>
          {[...editing.charges.map((c) => ({ ...c, kind: 'charge' as const })),
            ...editing.payments.map((p) => ({ ...p, kind: 'payment' as const })),
          ]
            .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
            .map((row) => (
              <View key={row.id} style={styles.ledgerRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ledgerTitle}>
                    {row.kind === 'charge' ? (row as FolioCharge).category.replace('_', ' ') : (row as FolioPayment).method}
                  </Text>
                  <Text style={styles.ledgerSub}>
                    {row.kind === 'charge' ? (row as FolioCharge).description : `Payment ${(row as FolioPayment).note ? '· ' + (row as FolioPayment).note : ''}`}
                  </Text>
                  <Text style={styles.ledgerDate}>{dayjs((row as any).date).format('MMM D, YYYY h:mm A')}</Text>
                </View>
                <Text style={[styles.ledgerAmount, row.kind === 'payment' && { color: colors.success }]}>
                  {row.kind === 'payment' ? '-' : ''}{currency(Math.abs((row as any).amount))}
                </Text>
              </View>
            ))}
        </View>
      )}

      <View style={styles.printRow}>
        <Pressable onPress={printFolio} style={styles.secondaryBtn} testID="folio-print-button">
          <Ionicons name="print-outline" size={16} color={colors.onSurface} />
          <Text style={styles.secondaryBtnText}>Print folio</Text>
        </Pressable>
        <Pressable onPress={printRegCard} style={styles.secondaryBtn} testID="reg-card-print-button">
          <Ionicons name="document-text-outline" size={16} color={colors.onSurface} />
          <Text style={styles.secondaryBtnText}>Print reg card</Text>
        </Pressable>
      </View>
    </View>
  ) : (
    <View style={{ padding: spacing.xl, alignItems: 'center' }}>
      <Ionicons name="receipt-outline" size={48} color={colors.brandSecondary} />
      <Text style={styles.emptyTitle}>No folio yet</Text>
      <Text style={styles.emptySub}>Save the reservation on the Guest tab to open its folio.</Text>
    </View>
  );

  return (
    <AppShell title={editing ? 'Reservation' : 'New Reservation'}>
      {HeaderStrip}
      {TabBar}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          {tab === 'guest' ? GuestTab : tab === 'stay' ? StayTab : FolioTab}
        </ScrollView>

        {/* Sticky action bar */}
        <View style={styles.actionBar}>
          <Pressable onPress={save} style={styles.saveBtn} testID="res-save-button">
            <Ionicons name="save-outline" size={16} color={colors.onBrandPrimary} />
            <Text style={styles.saveBtnText}>{editing ? 'Save' : 'Create'}</Text>
          </Pressable>
          {editing ? (
            <>
              {editing.status === 'booked' ? (
                <Pressable onPress={checkIn_} style={styles.altBtn} testID="res-checkin-button">
                  <Ionicons name="log-in-outline" size={16} color={colors.brandPrimary} />
                  <Text style={styles.altBtnText}>Check In</Text>
                </Pressable>
              ) : null}
              {editing.status === 'checked_in' ? (
                <Pressable onPress={checkOut_} style={styles.altBtn} testID="res-checkout-button">
                  <Ionicons name="log-out-outline" size={16} color={colors.brandPrimary} />
                  <Text style={styles.altBtnText}>Check Out</Text>
                </Pressable>
              ) : null}
              {editing.status !== 'cancelled' && editing.status !== 'checked_out' ? (
                <Pressable onPress={() => setCancelVisible(true)} style={styles.altBtnDanger} testID="res-cancel-button">
                  <Ionicons name="close-circle-outline" size={16} color={colors.error} />
                </Pressable>
              ) : null}
            </>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      {editing ? (
        <PaymentSheet
          visible={payVisible}
          onClose={() => setPayVisible(false)}
          reservation={editing}
          onPaid={async (payment) => {
            const nextPayments = [...editing.payments, payment];
            await db.saveReservation({ id: editing.id, payments: nextPayments });
            await refresh();
            setPayVisible(false);
            toast.show(`${currency(payment.amount)} recorded`, 'success');
          }}
        />
      ) : null}

      <CancelSheet
        visible={cancelVisible}
        reason={cancellationReason}
        onReasonChange={setCancellationReason}
        onClose={() => setCancelVisible(false)}
        onConfirm={cancel_}
      />
    </AppShell>
  );
}

// ---------- Payment sheet ------------------------------------------------
function PaymentSheet({
  visible, onClose, reservation, onPaid,
}: {
  visible: boolean; onClose: () => void; reservation: Reservation; onPaid: (p: FolioPayment) => void;
}) {
  const bal = folioBalance(reservation);
  const minDue = Math.max(0, Math.min(bal.balance, reservation.totalAmount * 0.25));
  const [option, setOption] = useState<'min' | 'total' | 'custom' | 'split'>('total');
  const [custom, setCustom] = useState('0');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [splitCash, setSplitCash] = useState('0');
  const [splitCard, setSplitCard] = useState('0');

  React.useEffect(() => {
    if (visible) {
      setOption('total');
      setCustom(bal.balance.toFixed(2));
      setMethod('CASH');
      setSplitCash('0');
      setSplitCard('0');
    }
  }, [visible, bal.balance]);

  const amount =
    option === 'min' ? minDue :
    option === 'total' ? bal.balance :
    option === 'split' ? (parseFloat(splitCash) || 0) + (parseFloat(splitCard) || 0) :
    parseFloat(custom) || 0;

  const submit = () => {
    if (amount <= 0) return;
    if (option === 'split') {
      const cash = parseFloat(splitCash) || 0;
      const card = parseFloat(splitCard) || 0;
      if (cash > 0) onPaid({ id: db.uuid(), method: 'CASH', amount: cash, date: new Date().toISOString(), note: 'Split payment' });
      if (card > 0) onPaid({ id: db.uuid(), method: 'CREDIT_CARD', amount: card, date: new Date().toISOString(), note: 'Split payment' });
      return;
    }
    onPaid({ id: db.uuid(), method, amount, date: new Date().toISOString() });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%' }}>
          <View style={styles.sheet} testID="payment-sheet">
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Take payment</Text>
              <Pressable onPress={onClose} hitSlop={12} testID="payment-close"><Ionicons name="close" size={22} color={colors.onSurface} /></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.section}>Amount</Text>
              {[
                { id: 'min', label: 'Minimum due', value: minDue, hint: 'Room, taxes, incidentals minimum' },
                { id: 'total', label: 'Full balance', value: bal.balance, hint: 'All nights + taxes + incidentals' },
                { id: 'custom', label: 'Custom amount', value: null, hint: 'Enter any amount' },
                { id: 'split', label: 'Split payment', value: null, hint: 'Cash + Credit Card in one go' },
              ].map((o: any) => (
                <Pressable
                  key={o.id}
                  onPress={() => setOption(o.id)}
                  testID={`payment-option-${o.id}`}
                  style={[styles.payOption, option === o.id && styles.payOptionActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.payOptionLabel}>{o.label}</Text>
                    <Text style={styles.payOptionHint}>{o.hint}</Text>
                  </View>
                  {o.value != null ? <Text style={styles.payOptionValue}>{currency(o.value)}</Text> : null}
                  {option === o.id ? <Ionicons name="checkmark-circle" size={20} color={colors.brandPrimary} style={{ marginLeft: 8 }} /> : null}
                </Pressable>
              ))}

              {option === 'custom' ? (
                <FormField testID="payment-custom-amount" label="Custom amount ($)" value={custom} onChangeText={setCustom} keyboardType="decimal-pad" />
              ) : null}

              {option !== 'split' ? (
                <>
                  <Text style={styles.section}>Method</Text>
                  <View style={styles.methodRow}>
                    <Pressable onPress={() => setMethod('CASH')} testID="payment-method-cash" style={[styles.methodBtn, method === 'CASH' && styles.methodBtnActive]}>
                      <Ionicons name="cash-outline" size={22} color={method === 'CASH' ? colors.brandPrimary : colors.onSurfaceTertiary} />
                      <Text style={[styles.methodText, method === 'CASH' && { color: colors.brandPrimary }]}>Cash</Text>
                    </Pressable>
                    <Pressable onPress={() => setMethod('CREDIT_CARD')} testID="payment-method-card" style={[styles.methodBtn, method === 'CREDIT_CARD' && styles.methodBtnActive]}>
                      <Ionicons name="card-outline" size={22} color={method === 'CREDIT_CARD' ? colors.brandPrimary : colors.onSurfaceTertiary} />
                      <Text style={[styles.methodText, method === 'CREDIT_CARD' && { color: colors.brandPrimary }]}>Credit Card</Text>
                      <Text style={styles.methodHint}>Activate CC Terminal (offline mock)</Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <View style={{ flexDirection: 'row', gap: spacing.md }}>
                  <View style={{ flex: 1 }}>
                    <FormField testID="payment-split-cash" label="Cash ($)" value={splitCash} onChangeText={setSplitCash} keyboardType="decimal-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FormField testID="payment-split-card" label="Card ($)" value={splitCard} onChangeText={setSplitCard} keyboardType="decimal-pad" />
                  </View>
                </View>
              )}

              <View style={styles.paySummary}>
                <Text style={styles.paySummaryLabel}>You'll charge</Text>
                <Text style={styles.paySummaryValue}>{currency(amount)}</Text>
              </View>
              <Pressable onPress={submit} disabled={amount <= 0} style={[styles.primary, amount <= 0 && { opacity: 0.5 }]} testID="payment-confirm-button">
                <Text style={styles.primaryText}>Confirm payment</Text>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function CancelSheet({
  visible, reason, onReasonChange, onClose, onConfirm,
}: {
  visible: boolean; reason: string; onReasonChange: (v: string) => void; onClose: () => void; onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.sheet, { maxHeight: '60%' }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Cancel reservation</Text>
            <Pressable onPress={onClose} hitSlop={12} testID="cancel-close"><Ionicons name="close" size={22} color={colors.onSurface} /></Pressable>
          </View>
          <ScrollView>
            <Text style={styles.helper}>This will mark the reservation as cancelled. Payments are not refunded automatically — use the Refund button on the folio if you need to return money.</Text>
            <FormField label="Cancellation reason" value={reason} onChangeText={onReasonChange} multiline numberOfLines={3} placeholder="Guest changed plans" testID="cancel-reason" />
            <Pressable onPress={onConfirm} style={styles.destructive} testID="cancel-confirm-button">
              <Ionicons name="close-circle" size={18} color={colors.error} />
              <Text style={styles.destructiveText}>Cancel reservation</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, backgroundColor: colors.surfaceTertiary, borderBottomWidth: 1, borderBottomColor: colors.divider },
  stripCode: { fontSize: 11, color: colors.onSurfaceTertiary, fontWeight: '600', letterSpacing: 0.5 },
  stripName: { fontSize: 15, fontWeight: '700', color: colors.onSurface, marginTop: 2 },
  tabBar: { flexDirection: 'row', backgroundColor: colors.surface, paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: colors.brandPrimary },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.onSurfaceTertiary },
  tabTextActive: { color: colors.brandPrimary },
  section: { fontSize: 12, textTransform: 'uppercase', fontWeight: '700', color: colors.onSurfaceTertiary, letterSpacing: 0.5, marginTop: spacing.md, marginBottom: spacing.sm },
  sectionHint: { fontSize: 10, fontWeight: '600', color: colors.onSurfaceTertiary, textTransform: 'none', letterSpacing: 0 },
  helper: { color: colors.onSurfaceTertiary, fontSize: 13, marginBottom: spacing.md, lineHeight: 18 },
  pickerLabel: { fontSize: 12, color: colors.onSurfaceTertiary, marginBottom: 6, fontWeight: '600' },
  pickerList: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', marginBottom: spacing.md },
  pickerRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider },
  pickerRowActive: { backgroundColor: colors.brandTertiary },
  pickerTitle: { fontSize: 14, fontWeight: '600', color: colors.onSurface },
  pickerSub: { fontSize: 12, color: colors.onSurfaceTertiary, marginTop: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, marginBottom: spacing.md, gap: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider },
  switchLabel: { fontSize: 14, color: colors.onSurface, fontWeight: '600' },
  switchHint: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brandPrimary },
  chipText: { color: colors.onSurfaceTertiary, fontWeight: '600', fontSize: 12 },
  chipTextActive: { color: colors.brandPrimary },
  guestRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  removeBtn: { width: 32, height: 32, borderRadius: radius.md, borderWidth: 1, borderColor: colors.error, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md + 4 },
  addRow: { flexDirection: 'row', gap: 6, alignItems: 'center', padding: spacing.sm, alignSelf: 'flex-start', borderRadius: radius.md, borderWidth: 1, borderColor: colors.brandPrimary, borderStyle: 'dashed' },
  addRowText: { color: colors.brandPrimary, fontWeight: '600', fontSize: 13 },
  durationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border },
  durationRowActive: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  durationIcon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary, alignItems: 'center', justifyContent: 'center' },
  durationLabel: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  durationHint: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  dnrBanner: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, backgroundColor: '#FBECEC', borderRadius: radius.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.error, alignItems: 'center' },
  dnrTitle: { color: colors.error, fontWeight: '800', fontSize: 13 },
  dnrSub: { color: '#8A2E2E', fontSize: 12, marginTop: 2 },
  summary: { backgroundColor: colors.brandTertiary, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  summaryLabel: { color: colors.onBrandTertiary, fontSize: 13 },
  summaryValue: { color: colors.onBrandTertiary, fontSize: 13, fontWeight: '600' },
  summaryTotal: { color: colors.brandPrimary, fontSize: 20, fontWeight: '800' },
  folioSummary: { backgroundColor: colors.brandTertiary, borderRadius: radius.md, padding: spacing.md },
  folioSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  folioSummaryLabel: { color: colors.onBrandTertiary, fontSize: 13 },
  folioSummaryValue: { color: colors.onBrandTertiary, fontSize: 13, fontWeight: '600' },
  folioBalance: { color: colors.brandPrimary, fontSize: 22, fontWeight: '800' },
  payRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  payBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 12 },
  payBtnText: { color: colors.onBrandPrimary, fontWeight: '700' },
  refundBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.warning },
  refundBtnText: { color: colors.warning, fontWeight: '700' },
  ledger: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderWidth: 1, borderColor: colors.divider, overflow: 'hidden' },
  ledgerRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.divider, gap: spacing.md },
  ledgerTitle: { fontSize: 12, fontWeight: '800', color: colors.onSurface, textTransform: 'uppercase', letterSpacing: 0.4 },
  ledgerSub: { fontSize: 12, color: colors.onSurface, marginTop: 2 },
  ledgerDate: { fontSize: 10, color: colors.onSurfaceTertiary, marginTop: 2 },
  ledgerAmount: { fontSize: 15, fontWeight: '800', color: colors.onSurface },
  printRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  secondaryBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, paddingVertical: 12, backgroundColor: colors.surfaceTertiary },
  secondaryBtnText: { color: colors.onSurface, fontWeight: '600', fontSize: 13 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: colors.onSurface, marginTop: spacing.md },
  emptySub: { fontSize: 12, color: colors.onSurfaceTertiary, textAlign: 'center', marginTop: 4 },
  actionBar: { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surfaceSecondary, borderTopWidth: 1, borderTopColor: colors.divider },
  saveBtn: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 12 },
  saveBtnText: { color: colors.onBrandPrimary, fontWeight: '700' },
  altBtn: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.brandPrimary },
  altBtnText: { color: colors.brandPrimary, fontWeight: '700' },
  altBtnDanger: { width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.error },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.lg, maxHeight: '92%', ...shadow.raised },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.onSurface },
  payOption: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary, marginBottom: spacing.sm },
  payOptionActive: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  payOptionLabel: { fontSize: 14, fontWeight: '700', color: colors.onSurface },
  payOptionHint: { fontSize: 11, color: colors.onSurfaceTertiary, marginTop: 2 },
  payOptionValue: { fontSize: 14, fontWeight: '800', color: colors.brandPrimary },
  methodRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  methodBtn: { flex: 1, padding: spacing.md, alignItems: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSecondary },
  methodBtnActive: { borderColor: colors.brandPrimary, backgroundColor: colors.brandTertiary },
  methodText: { fontSize: 13, fontWeight: '700', color: colors.onSurface, marginTop: 6 },
  methodHint: { fontSize: 10, color: colors.onSurfaceTertiary, marginTop: 2, textAlign: 'center' },
  paySummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.brandTertiary, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.sm, marginBottom: spacing.md },
  paySummaryLabel: { color: colors.onBrandTertiary, fontWeight: '600' },
  paySummaryValue: { color: colors.brandPrimary, fontSize: 22, fontWeight: '800' },
  primary: { backgroundColor: colors.brandPrimary, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.onBrandPrimary, fontSize: 15, fontWeight: '700' },
  destructive: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.error, borderRadius: radius.md },
  destructiveText: { color: colors.error, fontWeight: '700' },
});
