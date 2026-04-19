# MediVue — Product Requirements Document

## What it is
**MediVue** is a mobile pill reminder & medication-safety app (Expo / React Native)
built as a school project. It helps users — and their family — schedule, scan, and
track medications so they never miss a dose.

## Core user flows
1. **Onboarding → Sign up / Log in** (email + password, JWT auth)
2. **Today dashboard** — progress bar of today's doses, dose cards with one-tap
   "Mark as Taken" / "Skip", low-stock alert banner.
3. **Add pill** — three methods on one hub:
   - **AI photo scan** → camera or gallery → OpenAI GPT-4o vision returns
     `{name, purpose, dosage, shape, color, imprint, confidence, notes}` which
     pre-fills the form.
   - **Barcode scan** → expo-camera barcode reader (EAN/UPC/QR).
   - **Manual entry** → name, purpose, dosage, shape, color, imprint, schedule
     (times + days), stock, notes.
4. **Pill detail** — hero image, what-it-is, what-it-looks-like, schedule, stock,
   delete.
5. **History (30 days)** — adherence %, taken/skipped stats, per-day log.
6. **Family profiles** — multiple members (Self + family), avatars, colors, pill
   lists isolated per profile.
7. **Local push notifications** — scheduled per reminder time via
   `expo-notifications` (daily repeating).

## Tech stack
- **Frontend**: Expo SDK 54, Expo Router, React Native 0.81, Outfit + Manrope
  fonts, expo-camera, expo-notifications, expo-image-picker,
  @react-native-async-storage/async-storage, axios, date-fns.
- **Backend**: FastAPI, MongoDB (motor), JWT (PyJWT), bcrypt,
  `emergentintegrations` for OpenAI GPT-4o vision.
- **Auth**: JWT Bearer tokens (mobile-friendly, stored in AsyncStorage), 7-day
  expiry, bcrypt password hashing.

## Design system (see `/app/design_guidelines.json`)
- **Theme**: Light, "Organic & Earthy".
- **Primary**: `#2B5341` (deep sage green). **Accent**: `#E07A5F` (terracotta).
- **Background**: `#F7F7F5`. **Surface**: `#FFFFFF`.
- **Fonts**: Outfit (headings), Manrope (body).
- **Icons**: `@expo/vector-icons` Ionicons.
- **Radii**: soft 18/24/32px for cards; 27px for pill buttons.
- **Images**: 3D illustrations for onboarding / empty states.

## Backend API (prefix `/api`)
- `GET /` — health
- `POST /auth/register` `{email,password,name}` → `{access_token,user}`
- `POST /auth/login` `{email,password}` → `{access_token,user}`
- `GET /auth/me` → user
- `GET|POST /profiles`, `DELETE /profiles/{id}`
- `GET|POST /pills`, `GET|PUT|DELETE /pills/{id}`
- `POST /pills/identify` `{image_base64}` → identified pill JSON
- `GET|POST /doses` — adherence logs (upsert by pill+date+time, auto-decrement
  stock on `taken`)

## Data model (MongoDB, `medivue_db`)
- `users` { id, email (unique), name, password_hash, role, created_at }
- `profiles` { id, user_id, name, relation, color, avatar_url, created_at }
- `pills` { id, user_id, profile_id, name, purpose, dosage, shape, color,
  imprint, image_base64, times[], days_of_week[], stock, low_stock_threshold,
  notes, created_at }
- `dose_logs` { id, user_id, pill_id, profile_id, scheduled_date,
  scheduled_time, status (taken|skipped|missed), logged_at }

## Seeded demo accounts
- **Admin**: admin@medivue.com / admin123
- **Demo user**: demo@medivue.com / demo1234 (with Vitamin D3 & Ibuprofen pills)

## Safety / compliance
- Every pill-detail screen ends with: "Always follow your doctor's instructions.
  MediVue is a reminder tool, not medical advice."
- AI identification responses always include a "consult your doctor" note.

## Next enhancements (post-MVP ideas)
- PDF export of adherence reports for doctor visits
- Refill ordering integration with local pharmacy APIs
- Caregiver SMS alerts when a family member misses a dose (drives
  stickiness & word-of-mouth)
