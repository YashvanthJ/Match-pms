# StarMax-PMS — Product Requirements

## Product
Offline-first hotel Property Management System (PMS) built with React Native +
Expo Router. Runs entirely on-device (AsyncStorage) with no backend
dependencies. Designed for boutique hotel front-desk staff.

## Stack
- Expo SDK 54, expo-router, TypeScript
- AsyncStorage as the source of truth (single-tenant offline data)
- Ionicons via @expo/vector-icons
- expo-image, expo-linear-gradient
- Design: iOS-native clean personality, sage green (`#4A6051`) brand color

## Modules
1. **Login** — seeded admin account (admin / admin123)
2. **Dashboard** — occupancy hero, ADR/RevPAR/Room Revenue, In House / Departures / Dirty Rooms / Ready Rooms, Bookings, Availability, Rooms breakdown, Other Activity
3. **Reservations** — list, search, status filters, create/edit form
4. **Arrivals** — today's expected arrivals with Check-In and No-Show actions
5. **In House** — currently checked-in guests
6. **Departures** — today's departures with Check-Out (auto sets room to Dirty)
7. **Availability** — 7-day room × day grid, navigable by week
8. **Rooms** — CRUD, status filters, inline housekeeping status change
9. **Rate Plans** — CRUD via bottom-sheet modal
10. **House Accounts** — CRUD via bottom-sheet modal
11. **Reminders** — CRUD, priority, read/unread toggle

## Data Model (AsyncStorage keys, prefixed `starmax_v1:`)
- `users` — [User]
- `session` — { userId }
- `rooms` — [Room]
- `reservations` — [Reservation]
- `ratePlans` — [RatePlan]
- `houseAccounts` — [HouseAccount]
- `reminders` — [Reminder]

## Business Enhancement
The dashboard occupancy/ADR/RevPAR are computed live from stored data, giving
operators immediate revenue visibility — this is the primary revenue-facing
enhancement that converts raw data into actionable KPIs.

## Auth
Simple local login (base64-encoded password compare). No JWT — offline single-
tenant use case only. Seeded on first launch.

## Next Enhancements
- Multi-user staff management
- Guest history / repeat guest tags
- Reservation channel manager sync (future online mode)
- Export folios / reports to PDF
