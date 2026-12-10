# 📱 CONGO LIFE — Android APK Export & Build Guide

Your **CONGO LIFE** web game has been packaged with **Capacitor (`com.congolife.game`)** and a complete native Android Studio project has been generated inside the `android/` folder — **without modifying or deleting any of your existing web game, saves, Firebase config, or multiplayer server.**

---

## ⚠️ Important Architecture Note (Online Multiplayer & Saves)

CONGO LIFE is a **full-stack game**:
- **Frontend (`dist/`)**: React, Three.js 3D world, and in-game CongoPhone UI.
- **Backend (`server.ts`)**: Player accounts, `/api/*` gameplay actions, `/ws` live multiplayer WebSockets, and saving.

Because an APK runs on a player's phone rather than localhost, choose **one** of these two setups before building the final `.apk`:

1. **Recommended (Live Published Server):**
   - Publish/deploy CONGO LIFE from AI Studio (or Cloud Run / Node host) so you have a live HTTPS server URL (e.g. `https://your-congo-life-app.run.app`).
   - Open `capacitor.config.json` and add your live URL inside `"server"`:
     ```json
     "server": {
       "androidScheme": "https",
       "url": "https://your-published-congo-life-url.run.app"
     }
     ```
   - Run `npm run android:sync` so `android/` receives the updated config. Every API route, account login, Football Prediction, and WebSocket multiplayer feature will work on Android phones immediately!
   - *Firebase Google Sign-In tip:* Add your live domain (and `localhost`) under **Firebase Console → Authentication → Settings → Authorized domains** if needed, or ensure Android WebView redirect works on your live HTTPS domain.

2. **Alternative (Trusted Web Activity / PWABuilder APK from Published URL):**
   - Since CONGO LIFE already includes a valid PWA manifest (`vite-plugin-pwa`) and icons in `public/`, you can also paste your published HTTPS game URL into **PWABuilder** (`https://www.pwabuilder.com`) or **Bubblewrap CLI** to generate a signed Android `.apk` / `.aab` in minutes.

---

## 🛠️ Step-by-Step: Generate the `.apk` on Your Computer

AI Studio's cloud container runs Node.js (not Android SDK / Java / Gradle), so the final `.apk` binary is compiled locally on your computer or GitHub Actions using the generated `android/` project:

### Step 1: Export / Download the Project
1. Export your project from Google AI Studio (Download ZIP or Push to GitHub, then `git clone`).
2. Extract or open the project folder on your computer.

### Step 2: Configure Live Server URL (Recommended)
1. If connecting to your published CONGO LIFE server, add `"url": "https://YOUR_PUBLISHED_URL"` inside `"server"` in `capacitor.config.json`.
2. In your terminal inside the project folder, run:
   ```bash
   npm install
   npm run android:sync
   ```

### Step 3: Build the Installable APK in Android Studio
1. Install **Android Studio** (includes Android SDK & Java JDK 17+).
2. Open the **`android/`** folder inside Android Studio (`File → Open → select the android folder`).
3. Wait for Gradle Sync to finish.
4. To create a **Debug APK** (ready to install directly on Android phones):
   - Menu: **Build → Build Bundle(s) / APK(s) → Build APK(s)**
   - Output APK path:
     `android/app/build/outputs/apk/debug/app-debug.apk`
5. Or via command line inside `android/`:
   - **macOS/Linux:** `./gradlew assembleDebug`
   - **Windows:** `gradlew.bat assembleDebug`

### Step 4: Release APK (For Sharing Widely or Google Play)
1. In Android Studio: **Build → Generate Signed Bundle / APK...**
2. Choose **APK** (for direct phone installs) or **Android App Bundle (AAB)** (for Google Play Store).
3. Create/select a `.jks` keystore, keep its password backed up safely, and build `release`.
4. Output path: `android/app/build/outputs/apk/release/app-release.apk`.

### Step 5: Install on Your Android Phone
- Copy `app-debug.apk` (or signed `app-release.apk`) to your Android phone, tap it, and allow **"Install from this source"** when prompted, OR run `adb install android/app/build/outputs/apk/debug/app-debug.apk` via USB debugging.

---

## 📁 What Was Added (Existing Game Untouched)
- `capacitor.config.json` — Capacitor Android configuration (`com.congolife.game`, `CONGO LIFE`, `dist`).
- `android/` — Full native Android Studio Gradle project (`MainActivity`, `AndroidManifest.xml` with `INTERNET` & `hardwareAccelerated="true"`, launcher icons from `public/`).
- `package.json` — Added `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, and `npm run android:sync`.
