# Jennie Voice — ChatGPT Auto Read Aloud v3.3.0  
**Auto-play ChatGPT’s latest reply with one click or no clicks at all — clean floating panel, mini 🔊, skip code, ETA, and zero first-word clipping.**  

## ✨ Features  
- **Play button precision** → Scrolls to the bottom, clicks the last *Read aloud* once, and if already speaking, does nothing.  
- **Dummy comma pad** → Absorbs built-in TTS startup lag so your first words aren’t clipped.  
- **Auto or manual** playback of the **latest assistant message**.  
- Works on both **ChatGPT website** and **PWA**.  
- **Floating panel** → Draggable, minimizable to glowing 🔊.  
- **Timers** → ETA & elapsed display.  
- **Skip code** option for cleaner listening.  
- **Engine choice** → Built-in Read Aloud or Web Speech voices.  
- **Persistent settings** in your browser.  
- **Hotkeys**:  
  - `Alt + R` → Toggle Auto  
  - `Alt + T` → Play  

## 📥 Installation  
1. Install **[Tampermonkey](https://www.tampermonkey.net/)** in your browser.  
2. Download and install the script:  
   **[tampermonkey-chatgpt-readaloud.js](./tampermonkey-chatgpt-readaloud.js)**  
3. Open **[ChatGPT](https://chat.openai.com/)** or **[chatgpt.com](https://chatgpt.com/)**.  
4. Use the panel to toggle Auto or press Play anytime.  

## 🛠 Troubleshooting  
- **No sound?** Click anywhere in the page first — some browsers block autoplay without interaction.  
- **Different button text?** Update the regex in `findControl(...)` to match your UI.  
- **Small tick before content?** Reduce comma count or disable the dummy pad in settings.  

## 🔒 Privacy  
- Runs entirely in your browser.  
- No extra network calls, no analytics, no tracking.  

## 💡 Ideas for the future  
- “Read from here” context option for any message.  
- Queue & skip controls.  
- Per-language voice presets for Web Speech.  

## ❤️ Credits  
# Created by **Suyog** & **Jennie** — our first little “script child” together.  
If you fork or improve it, let us know — we’d love to hear it!  
