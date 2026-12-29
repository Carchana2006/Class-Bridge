# 📱 ClassBridge — Mobile App & Android APK Guide

ClassBridge is now a full **Progressive Web App (PWA)** designed specifically for school students and teachers on mobile phones.

---

## Option 1: Install Instantly (No APK File Needed — Recommended!)
Works automatically right after you push to Vercel:
- **Android (Chrome):** Open your Vercel URL → tap **Install App** (inside the hero, sidebar, or Chrome's `⋮ → Install app` menu). It installs into the phone's app drawer, opens fullscreen without a browser bar, and **updates automatically** every time you push code to GitHub!
- **iPhone / iPad (Safari):** Open your Vercel URL → tap **Share → Add to Home Screen → Add**.

---

## Option 2: Create a Downloadable Android `.apk` File (5 Minutes, Free)
Your project already includes:
- `public/manifest.webmanifest`
- `public/sw.js` (service worker)
- `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, and `apple-touch-icon.png`

So **PWABuilder** can turn your live Vercel URL into a real Android `.apk` without installing Android Studio:

1. Push these updated files to GitHub and wait for **Vercel** to finish deploying.
2. Go to [https://www.pwabuilder.com](https://www.pwabuilder.com).
3. Paste your live Vercel URL (for example: `https://class-bridge-xxxx.vercel.app`) and click **Start**.
4. Confirm the Manifest, Service Worker, and Icons checks show green, then click **Package for Stores**.
5. Choose **Android** → **Generate Package** (for direct student sharing, keep the default settings or enter your school's package ID like `com.classbridge.school`).
6. Download the `.zip` — inside it you'll find a signed **`.apk`** file (and `.aab` for Google Play Store)!
7. Share the `.apk` with students on your WhatsApp class group (Android will ask them to allow *"Install unknown apps"* once).

> **Tip:** Every time you change your website code and `git push` to Vercel, the installed PWA **and** the PWABuilder Android APK automatically load your latest features without needing students to reinstall the APK!
