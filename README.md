# Floor Plan Creator by Chettriz

Android-friendly floor plan creator app with **2D drawing** and **3D preview**.

## Features
- 2D floor plan editor (drag to draw rooms/walls)
- Add rooms with labels and dimensions
- Move/select/delete items
- 3D view generated from the 2D plan (Three.js)
- Save/load plan to browser local storage
- Export plan as JSON
- Works on mobile browsers (Android) and desktop

## Run locally
Just open `index.html` in a browser.

Or serve it:
```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

## Project files
- `index.html` — app UI
- `styles.css` — styles
- `app.js` — 2D editor + 3D renderer logic

## Notes
This is a lightweight web app that can be wrapped as an Android app (WebView/Capacitor) if needed.
