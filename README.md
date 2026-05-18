# ⏱️ ChronoFlow — High-Precision Background Stopwatch & Timer

ChronoFlow is a premium, cross-platform React Native & Expo mobile application designed for athletes, developers, and productivity enthusiasts. Built with a bespoke **Deep Space Dark Theme**, ChronoFlow merges glassmorphic aesthetics with bulletproof execution.

By leveraging **Delta-Time Reconstruction**, ChronoFlow achieves **100% clock precision** even when the application is minimized, closed, or suspended by the operating system, all while consuming near-zero battery.

---

## ✨ Features Checklist

*   **⏱️ High-Precision Stopwatch**:
    *   Sub-second accuracy updating at $30\text{ FPS}$ (~33ms intervals) for highly fluid dial animations.
    *   High-fidelity rotating and scaling central ticks.
    *   Tactile Lap splitting.
*   **⌛ Interactive Countdown Timer**:
    *   Tactile adjusters for Hours, Minutes, and Seconds.
    *   Grid of one-tap custom presets (1m, 3m, 5m, 10m, 15m, 30m) for immediate launches.
    *   Contracting circular radial progress bar.
    *   Glassmorphic pulsing alarm screen overlay with continuous looping haptic feedback.
*   **🛡️ Absolute Background Continuity**:
    *   Mathematical delta-reconstruction using system epochs (`Date.now()`).
    *   State persistent caching (`AsyncStorage`). The clock resumes perfectly even if the phone restarts!
*   **📈 Live Performance Analytics**:
    *   Instantly identifies and highlights your **Fastest Lap** split.
    *   Dynamic calculation of average lap time.
    *   Scrollable workout history database supporting custom names, session dates, and delete logs.
*   **🔓 Integrated Screen Keep-Awake**:
    *   Screen sleep prevention toggle using native hooks (`expo-keep-awake`).
    *   Allows long workout/coding sessions without auto-locking.
*   **📳 Tactile Haptic Feedbacks**:
    *   Satisfying native vibrations using `expo-haptics` for button presses, laps, reset actions, and alarm rings.
*   **🎨 Premium Glassmorphism Theme**:
    *   Curated dark and light mode tokens (Emerald green, active blue, Rose alerts, and glowing drop-shadows).

---

## 🏗️ Background Tracking Architecture

Because mobile operating systems (iOS and Android) aggressively suspend JavaScript execution threads shortly after an app is minimized, traditional `setInterval` hooks will drift or freeze. 

ChronoFlow solves this by reconstructing active time intervals mathematically upon return:

```
[ Active App ] ────► User Minimizes ───► [ OS Suspends JS ]
      │                                         │
      ▼ (Starts Session)                        ▼ (Record End Epoch)
Store Date.now() Epoch ──────────────────► AsyncStorage Cache
      │                                         │
      ▲ (AppState: active)                      ▼ (AppState: background)
Re-calculate Time Delta ◄──────────────── App Restored by User
  (Date.now() - startTime)
```

### Mathematical Model

*   **Stopwatch Time**:
    $$\text{Time}_{\text{elapsed}} = \text{Time}_{\text{accumulated}} + (\text{Epoch}_{\text{current}} - \text{Epoch}_{\text{session\_start}})$$
*   **Timer Time**:
    $$\text{Time}_{\text{remaining}} = \text{Epoch}_{\text{target\_end}} - \text{Epoch}_{\text{current}}$$

---

## 📂 Codebase Mappings

The primary features are organized cleanly across these high-fidelity modules:

*   **⚙️ Custom Hook Engine**: [use-stopwatch.ts](file:///e:/Github%20Projects/Mobile%20Apps/stopwatch-app/src/hooks/use-stopwatch.ts) — Handles reactive stopwatch cycles, split calculators, haptics triggering, and screen lock toggles.
*   **⏱️ Formatting Engine**: [time.ts](file:///e:/Github%20Projects/Mobile%20Apps/stopwatch-app/src/utils/time.ts) — Formats epoch values into precise tabular clock units (`HH:MM:SS.cc`).
*   **🎨 Styling Tokens**: [theme.ts](file:///e:/Github%20Projects/Mobile%20Apps/stopwatch-app/src/constants/theme.ts) — Custom glassmorphism, HSL tailwinds, responsive screen diameters, and tab inset values.
*   **📱 Home Screen (Stopwatch)**: [index.tsx](file:///e:/Github%20Projects/Mobile%20Apps/stopwatch-app/src/app/index.tsx) — Handles the stopwatch dashboard, visual rings, and workout logs.
*   **⌛ Explore Screen (Timer)**: [explore.tsx](file:///e:/Github%20Projects/Mobile%20Apps/stopwatch-app/src/app/explore.tsx) — Handles countdowns, presets, and fullscreen glass alarm triggers.
*   **🧭 Tab Layouts**: [app-tabs.tsx](file:///e:/Github%20Projects/Mobile%20Apps/stopwatch-app/src/components/app-tabs.tsx) / [app-tabs.web.tsx](file:///e:/Github%20Projects/Mobile%20Apps/stopwatch-app/src/components/app-tabs.web.tsx) — Keeps tab triggers beautifully synced across mobile and web platforms.

---

## ⚡ Setup & Commands

### 1. Installation
Clone the repository and install the standard dependencies:
```bash
npm install
```

### 2. Development Scripts
Start your Metro Bundler using our new shortcut:
```bash
npm run dev
# OR
npm run start
```

Press these hotkeys in your terminal to open ChronoFlow:
*   Press **`a`** to load the app in an **Android Emulator** (or run `npm run android`).
*   Press **`i`** to load the app in an **iOS Simulator** (or run `npm run ios`).
*   Press **`w`** to load the app in a **Web Browser** (or run `npm run web`).

### 3. Verification & Code Compliance
Run our configured ESLint check to verify formatting:
```bash
npm run lint
```

### 4. Build Production Bundle
Export optimized native bundles into the `/dist` directory:
```bash
npx expo export
```
