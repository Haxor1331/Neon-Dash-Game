# 🚀 NEON DASH — Play Store Publishing Guide

## About the Game
**Neon DASH** is a mobile arcade survival game where you dodge red blocks and collect stars across 5 lanes. Tap left/right to move your ship. Includes a lives system, combo multipliers, score tracking, and a high score. Built with pure HTML5 Canvas.

---

## How to Package for Google Play Store

### Method 1: Capacitor (Recommended — Free & Easy)

**Prerequisites:** Node.js installed

```bash
# 1. Install Capacitor CLI
npm install -g @capacitor/cli

# 2. Create a new project
mkdir neon-dash && cd neon-dash
npm init -y
npm install @capacitor/core @capacitor/android

# 3. Initialize Capacitor
npx cap init "Neon Dash" "com.yourname.neondash" --web-dir www

# 4. Copy your game file
mkdir www
cp neon_dash_game.html www/index.html

# 5. Add Android platform
npx cap add android

# 6. Copy web assets to Android
npx cap sync android

# 7. Open in Android Studio
npx cap open android
```

Then in Android Studio:
- Go to **Build → Generate Signed Bundle / APK**
- Choose **Android App Bundle (.aab)**
- Create a keystore (save the password!)
- Build → upload the `.aab` to Google Play Console

---

### Method 2: PWA Builder (Easiest — No Code)
1. Host your HTML file on GitHub Pages (free) or Netlify
2. Go to **https://www.pwabuilder.com**
3. Enter your hosted URL → it generates an APK automatically
4. Download and upload to Play Store

---

### Method 3: Cordova
```bash
npm install -g cordova
cordova create neondash com.yourname.neondash "Neon Dash"
cd neondash
cp neon_dash_game.html www/index.html
cordova platform add android
cordova build android --release
```

---

## Google Play Store Checklist
- [ ] Google Play Console account ($25 one-time fee)
- [ ] App icon: 512×512 PNG
- [ ] Feature graphic: 1024×500 PNG
- [ ] Screenshots: at least 2 phone screenshots
- [ ] Short description (80 chars max)
- [ ] Full description
- [ ] Privacy Policy URL (required — use freeprivacypolicy.com)
- [ ] Content rating questionnaire
- [ ] Target SDK 33+ (Android Studio handles this)

## Suggested App Store Details
- **Title:** Neon Dash — Arcade Dodge
- **Category:** Casual / Arcade
- **Content Rating:** Everyone
- **Tags:** arcade, dodge, neon, survival, casual

---

## Customization Ideas
- Change `C.lanes` (default 5) for easier/harder gameplay
- Change `C.baseSpeed` for initial difficulty  
- Change `C.lives` for number of lives
- Add sound effects using the Web Audio API
- Add AdMob ads via Capacitor AdMob plugin for monetization

---

## File Structure
```
neon_dash_game.html   ← Single file, self-contained game
README.md             ← This guide
```
