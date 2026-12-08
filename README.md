# Floor Plan Creator by Chettriz

Android floor plan creator app with **2D drawing** and **3D preview**.

This repo now includes:
- A **web app** (`index.html`, `styles.css`, `app.js`) for the 2D/3D floor plan editor
- An **Android APK project** (WebView wrapper) that loads the same app from local assets
- A **GitHub Actions workflow** to build a debug APK

## Features
- 2D floor plan editor (drag to draw rooms/walls)
- Add rooms with labels and dimensions
- Move/select/delete items
- 3D view generated from the 2D plan (Three.js)
- Save/load plan to browser/local storage
- Export plan as JSON

## Android app (APK)
The Android app is a simple WebView app (`com.chettriz.floorplancreator`) that opens `app/src/main/assets/www/index.html`.

### Build APK via GitHub Actions (recommended)
1. Push this repo to GitHub (already done).
2. Open the **Actions** tab in GitHub.
3. Run **Build Android APK** (or push to `main`).
4. Download the `floor-plan-creator-debug-apk` artifact.

### Build locally (Android Studio / Gradle)
- Open the project in Android Studio and run/build APK.
- Or use Gradle if you have Android SDK configured:
```bash
gradle assembleDebug
```
APK output: `app/build/outputs/apk/debug/app-debug.apk`

## Run web version locally
```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Project structure
- `app/` — Android app (WebView)
- `app/src/main/assets/www/` — web app bundled into the APK
- `index.html`, `styles.css`, `app.js` — web source copies
- `.github/workflows/android.yml` — GitHub Actions APK build
