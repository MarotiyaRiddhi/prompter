# Prompter

A macOS-style teleprompter that runs in your browser. It has a translucent sidebar for your scripts, a black prompting screen, voice-follow scrolling, and a floating notch window that stays on top of Zoom, Meet or OBS.

## Features

- **Script library:** create, search, import (.txt / .md, or drag and drop), export and copy scripts. Everything autosaves in your browser.
- **Smooth auto-scroll:** you set the speed (0.25–10), and it shows elapsed and remaining time. A 3 or 5 second countdown is optional.
- **Voice follow:** the text scrolls along as you speak and dims the words you've already said. Works in English (US/India/UK), Hindi, Spanish, French and German.
- **Notch mode:** the prompter hangs from the top of the screen as a black notch, right under your webcam.
- **Float:** pops the prompter into an always-on-top window over other apps (Chrome/Edge desktop).
- **Mirror:** flip horizontally and/or vertically for teleprompter glass.
- **Styling:** Sans, Rounded, Serif or Mono fonts; text size, line spacing, width and alignment; Dark, Light or Amber colors; a reading-line guide; and fade edges.
- **Cues:** anything in `[square brackets]` shows small and orange, so you see it without reading it out.
- **Installable:** you can install it as a desktop app (PWA), and it works offline.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Ctrl/⌘ + Enter | Start prompting |
| Space | Play / pause |
| ↑ / ↓ | Faster / slower |
| ← / → | Jump back / forward |
| + / − | Bigger / smaller text |
| R | Back to start |
| V | Voice follow |
| M | Mirror |
| N | Notch mode |
| P | Float on top |
| F | Full screen |
| S | Settings |
| Esc | Close |

## Deploy to GitHub Pages

### Option A: in the browser (no Git needed)

1. Go to https://github.com/new, name the repo `prompter`, make it **Public**, and click **Create repository**.
2. Click **uploading an existing file** and drag in every file from this folder (`index.html`, `sw.js`, `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png`, `README.md`). Click **Commit changes**.
3. Open **Settings → Pages**. Under *Build and deployment*, set **Source** to *Deploy from a branch*, **Branch** to `main` and the folder to `/ (root)`, then click **Save**.
4. Wait about a minute. Your app will be live at `https://<your-username>.github.io/prompter/`.

### Option B: from the terminal

```bash
cd prompter
git init
git add .
git commit -m "Prompter: macOS-style teleprompter"
git branch -M main
git remote add origin https://github.com/<your-username>/prompter.git
git push -u origin main
```

Then turn on Pages as in step 3 above.

## Install it as an app

Open your GitHub Pages link in Chrome or Edge, then click the install icon in the address bar (or ⋮ → *Cast, save and share* → *Install page as app*). Prompter gets its own window, a dock/taskbar icon, and works offline.

## Notes

- Voice follow and Float need the page to be opened directly, for example from your GitHub Pages link. They don't work inside embedded previews. Voice follow uses the browser's speech recognition (Chrome, Edge, Safari) and asks for microphone permission the first time.
- Scripts are stored in your browser's local storage, so they stay on the computer and browser you use.
