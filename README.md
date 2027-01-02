# Prompter

A teleprompter that keeps your place when you go off script. It follows your voice and runs in the browser, with no signup or install.

**Try it:** https://marotiyariddhi.github.io/prompter/

![Prompter](og.png)

## Features

- **Voice follow:** the script moves as you speak. It tolerates misheard words and ad-libs, and lets you restart a sentence or skip ahead.
- **Voice check:** before your first take, it shows the words your browser actually recognises, so you know it works. You can skip it.
- **Easy to recover:** with voice on, scroll or tap any line and carry on from there. If you jump far ahead, it finds you again after a line or so.
- **Float:** a small window that stays on top of Zoom, Meet or OBS (Chrome/Edge on a computer).
- **Finish in 2:00:** type a time and the pace is set for you. With voice follow on, it shows whether you're ahead or behind.
- **Take report:** time, words per minute and extra filler words after each voice take, compared with your last one.
- **Share by link:** the script is packed inside the link itself. Anyone with the link can read it.
- **Real pauses:** `[pause]` holds auto-scroll for 2 seconds, `[pause 5]` for 5.
- **Back up:** save every script to one file, and restore it on any computer with Import.
- **Undo:** if you press Back to start by mistake, one click returns you to your place.
- **Also:** mirror for teleprompter glass, `[cues]`, colors and fonts, notch view, import/export, installable as an app.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| Ctrl/⌘ + Enter | Start with voice |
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

## Put it online

Upload every file to a public GitHub repo, then open **Settings → Pages** and deploy from the `main` branch, `/ (root)` folder.

When you change `app.js`, raise the version number in three places so visitors get the new copy: `app.js?v=13` in `index.html`, and both `v13` and `?v=13` in `sw.js`.

## Count visitors

Make a free site at [goatcounter.com](https://www.goatcounter.com), then put its code in `index.html`: `<meta name="goatcounter" content="your-code">`. Counting stays off until you do. Add `?ref=linkedin` (or any word) to links you share to see where visitors come from. See [privacy.html](privacy.html) for what is counted.

## Install it as an app

Open your GitHub Pages link in Chrome or Edge, then click the install icon in the address bar (or ⋮ → *Cast, save and share* → *Install page as app*). Prompter gets its own window, a dock/taskbar icon, and works offline (voice follow usually still needs internet).

## Notes

- Voice follow and Float need the page to be opened directly, for example from your GitHub Pages link. They don't work inside embedded previews. Voice follow uses the browser's speech recognition (Chrome, Edge, Safari) and asks for microphone permission the first time.
- Scripts are stored in your browser's local storage, so they stay on the computer and browser you use.
- Hindi and Hinglish voice follow are in beta; pick them in Settings.
- Prompter never receives your audio or scripts. Your browser does the speech recognition and may use its maker's online service, so voice follow can need internet.
- If you share your whole screen, others may see the floating window. Share a single window or tab instead.

## Tests

`node engine.test.js app.js` checks the voice matching.
