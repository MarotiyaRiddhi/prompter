# Prompter

A teleprompter that follows your voice, in English, Hindi and Hinglish. It runs in the browser, with no signup or install.

**Try it:** https://marotiyariddhi.github.io/prompter/

![Prompter](og.png)

## Features

- **Voice follow:** the script moves as you speak. It tolerates misheard words and ad-libs, and lets you restart a sentence or skip ahead.
- **Hinglish:** write in Roman letters ("aap kaise ho") and speak normally. Speech heard in Devanagari is matched to your Roman script by sound.
- **Float:** a small window that stays on top of Zoom, Meet or OBS (Chrome/Edge on a computer).
- **Finish in 2:00:** type a time and the pace is set for you. With voice follow on, it shows whether you're ahead or behind.
- **Take report:** time, words per minute and extra filler words after each voice take, compared with your last one.
- **Share by link:** the script is packed inside the link itself. Anyone with the link can read it.
- **Real pauses:** `[pause]` holds auto-scroll for 2 seconds, `[pause 5]` for 5.
- **Also:** mirror for teleprompter glass, `[cues]`, themes and fonts, notch view, import/export, installable as an app.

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
| N | Notch view (inside the tab) |
| P | Float on top |
| F | Full screen |
| S | Settings |
| Esc | Close |

## Deploy to GitHub Pages

### Option A: in the browser (no Git needed)

1. Go to https://github.com/new, name the repo `prompter`, make it **Public**, and click **Create repository**.
2. Click **uploading an existing file** and drag in every file from this folder (`index.html`, `sw.js`, `manifest.webmanifest`, `icon.svg`, `icon-192.png`, `icon-512.png`, `og.png`, `README.md`). Click **Commit changes**.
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

Open your GitHub Pages link in Chrome or Edge, then click the install icon in the address bar (or ⋮ → *Cast, save and share* → *Install page as app*). Prompter gets its own window, a dock/taskbar icon, and works offline (voice follow usually still needs internet).

## Notes

- Voice follow and Float need the page to be opened directly, for example from your GitHub Pages link. They don't work inside embedded previews. Voice follow uses the browser's speech recognition (Chrome, Edge, Safari) and asks for microphone permission the first time.
- Scripts are stored in your browser's local storage, so they stay on the computer and browser you use.
- Prompter never receives your audio or scripts. Your browser does the speech recognition and may use its maker's online service, so voice follow can need internet.
- If you share your whole screen, others may see the floating window. Share a single window or tab instead.

## Tests

`node engine.test.js index.html` checks the voice matching.
