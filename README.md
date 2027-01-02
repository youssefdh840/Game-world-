# World Challenge 🌍✈️

A mobile-first, real-time 1v1 multiplayer cultural trivia & mini-game web app built with **React 19, TypeScript, Tailwind CSS v4, Firebase (Auth + Firestore), and PeerJS**. Players compete globally via quick matchmaking or private 6-character room codes, complete a rotating Daily Challenge, and stamp countries into a virtual passport.

---

## Key Features

- **4 Real-Time Multiplayer Mini-Games** (quick match & private 6-char room codes)
  1. **Country Quiz** — 5 unique, non-repeating visual questions per match (flags, capitals, monuments, food, music, traditions, and national facts) with speed scoring.
  2. **Word Scramble** — 5-round 1v1 speed duel unscrambling geographic and cultural words (20s timer, `+100` base pts + `+5` pts per remaining second, keyboard & tap controls).
  3. **Guess the Number** — 3-round logic duel finding the secret target (1–100) within 6 tries using real-time High/Low hints.
  4. **Memory Match** — 4×4 grid (8 landmark/flag pairs, 50s timer) with deterministic room-seeded board layouts so both players play the exact same grid, combo streaks, and live score sync.
- **Rotating Daily Challenge** — Deterministically rotates across 25 countries daily (00:00 UTC reset), delivering 5 unique questions strictly about today's spotlight country, explanations after every answer, streak tracking, UTC countdown timer, and one-attempt-per-day enforcement.
- **Virtual Passport & Progression** — Unlock country stamps by playing against global opponents or finishing the Daily Challenge; earn XP, coins, levels, and achievement badges (including *Daily Pioneer* for 3-day streaks).
- **Social & Safety** — Live in-game chat with emoji reactions, profanity filtering, player reporting, mute controls, and a role-based Admin Dashboard for questions and moderation reports.
- **Auth & Session Persistence** — One-click Google Sign-In (`browserLocalPersistence`), Email/Password, and Instant Guest Play with country selector.
- **Dual-Layer Sync & Audio** — Firestore real-time listeners (`onSnapshot`) with PeerJS / WebRTC fallback, plus synthesized Web Audio API sound effects and confetti celebrations (no heavy audio files).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Canvas Confetti
- **Backend / Cloud:** Firebase Authentication, Cloud Firestore
- **Realtime Fallback:** PeerJS (WebRTC)
- **Audio:** Web Audio API synthesizer
- **Content Included:** 329 curated cultural questions (25 countries with 12–14 questions each), 34 country catalog entries, 10 achievement badges, and landmark memory match deck

---

## Project Structure

```text
├── src/
│   ├── components/            # Shared UI, Navigation, DailyChallengeModal, AdminPanelModal, AuthModal
│   ├── context/               # AuthContext & ThemeContext (Classic Navy / Pure Black dark themes)
│   ├── services/
│   │   ├── firebase.ts              # Firebase init, local auth persistence & diagnostics
│   │   ├── gameService.ts           # Room sync, scoring, round advancement & in-game chat
│   │   ├── matchmakingService.ts    # Quick match queue & 6-char private room codes
│   │   ├── multiplayerFallback.ts   # PeerJS / WebRTC fallback transport
│   │   ├── dailyChallengeService.ts # UTC country rotation, question picker & reset countdown
│   │   ├── questionService.ts       # Seeded shuffling, deduplication & question fetching
│   │   ├── questionData.ts          # 329 curated cultural questions
│   │   ├── memoryMatchData.ts       # Deterministic 4×4 memory match deck & scoring
│   │   ├── countryData.ts           # 34 countries with capitals, flags & cultural facts
│   │   ├── badgesData.ts            # Achievement badge definitions
│   │   ├── soundEffects.ts          # Web Audio API sound generator
│   │   └── userService.ts           # User profiles, XP, levels, passport stamps & leaderboard
│   ├── views/                 # Home, Play, Explore, GameRoom, Passport, Leaderboard, Profile
│   ├── types/                 # TypeScript interfaces
│   └── utils/                 # Input sanitization & security helpers
├── firestore.rules            # Hardened Firestore security rules
├── firebase-blueprint.json    # Firestore data schema blueprint
├── .env.example               # Environment variable template
├── index.html
├── package.json
└── vite.config.ts
```

---

## Getting Started (Local & Buyer Handoff)

### Prerequisites
- Node.js 18+
- A Firebase project with **Firestore Database** and **Authentication** (Google & Email/Password providers) enabled

### Installation
```bash
npm install
```

### Configuration
1. Create a `.env` file based on `.env.example` (or update `firebase-applet-config.json` with your own Firebase project credentials).
2. Deploy Firestore security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. Update the admin email in `firestore.rules` (or add admin UIDs to the `/admins/{uid}` collection in Firestore).

### Scripts
```bash
npm run dev     # Start dev server on http://localhost:3000
npm run lint    # Type-check with tsc --noEmit
npm run build   # Build production bundle into dist/
npm run preview # Preview production build locally
```

---

## Security & Data Notes

- `firestore.rules` uses a default-deny catch-all, removes unused legacy collections, requires `email_verified == true` for the bootstrapped admin email, enforces strict schema/type/size validation on `users`, `gameRooms`, `messages`, and `reports`, locks finished game rooms against tampering, prevents deletion of active matches, and restricts `/test/connection` health checks strictly to the `connection` document.
- **Demo Leaderboard Fallback:** When fewer than 5 registered users exist in Firestore (or when offline), the leaderboard supplements the list with 5 clearly defined seed profiles (`SEED_LEADERBOARD` in `src/services/userService.ts`) so the UI never looks empty on first launch. Remove this fallback once your real player base grows.
- **Pre-Launch Recommendation:** Before scaling broadly, consider splitting user `email` fields into a private `users/{uid}/private/info` subcollection and requiring Firebase Anonymous Auth for guest matchmaking so `gameRooms` rules can also require `request.auth != null`.

---

## Monetization Opportunities

The architecture already includes **coins**, **levels**, **daily streaks**, and **passport progression**, making it straightforward to add:
- Rewarded video / display ads (AdSense or AdMob via Capacitor wrapper)
- In-app purchases for coin packs, avatars, or ad-free passes (Stripe / RevenueCat)
- Sponsored daily destination challenges for travel & tourism brands
- Mobile app packaging (PWA or iOS/Android via Capacitor)

---

## License

All source code and curated question datasets are ready for exclusive transfer and commercial customization.
