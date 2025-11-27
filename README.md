# 📘 Chronicle — AI-Assisted Text Editor
*A Frontend Engineer Assignment Implementation*

A fully-functional, production-quality AI-assisted rich text editor built using **React**, **ProseMirror**, **XState**, and **Gemini AI** (with dev proxy support). Designed for professional, minimal UX and predictable async behavior.

---

## 🚀 Features

- ✍️ **Rich text editing** powered by ProseMirror  
- 🤖 **“Continue Writing” AI assistant** (Gemini or mock)  
- 🔄 **XState state machine** for deterministic behavior  
- ⚡ **Local dev proxy** for AI calls (avoids CORS, protects API key)  
- 🛡️ **Robust AI response parser** + duplicate-prefix trimming  
- ➕ **Safe ProseMirror command** for appending AI-generated text  
- 🧩 Clean architecture: Editor ↔ XState ↔ AI Services  
- 🎨 Responsive & minimal UI with dark mode support  
- 🧪 Well-structured, debuggable, extensible codebase  

---

## 📂 Project Structure

```
chronicle-editor/
├── src/
│   ├── components/
│   │   ├── App.tsx
│   │   ├── Editor.tsx
│   │   ├── ContinueButton.tsx
│   │   └── StatusBar.tsx
│   ├── editor/
│   │   ├── schema.ts
│   │   ├── setup.ts
│   │   ├── plugins.ts
│   │   ├── commands.ts
│   │   └── utils.ts
│   ├── state/
│   │   ├── editorMachine.ts
│   │   └── types.ts
│   ├── services/
│       ├── ai.ts
│       └── gemini.ts (optional)
│   ├── styles/
│   │   └── editor.css
│   ├── App.css
│   └── main.tsx
├── server/
│   └── proxy.js     # Dev proxy for Gemini API
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 🛠️ Installation & Setup

### 1. Clone and install
```bash
git clone <repo-url> chronicle-editor
cd chronicle-editor
npm install
```

### 2. Optional: Run the local dev proxy  
This eliminates CORS issues and hides your API key.

```bash
cd server
npm install
node proxy.js
```

Proxy defaults:
```
http://localhost:8787
```

### 3. Start the frontend  
```bash
cd ..
npm run dev
```

Open:  
👉 http://localhost:3000

---

## 🔑 Environment Variables

Create `.env` at project root:

```
# Required only if using real Gemini instead of mock
VITE_GEMINI_API_KEY=YOUR_GOOGLE_KEY_HERE

# Optional (default: models/gemini-2.5-pro)
VITE_GEMINI_MODEL=models/gemini-2.5-pro

# Dev proxy base URL
VITE_PROXY_BASE=http://localhost:8787
```

**Note:**  
If `VITE_GEMINI_API_KEY` is missing in **dev**, the app automatically uses a **mock AI service**.

---

## 🧠 How It Works (Architecture)

### 🔹 React  
Handles UI components and mounts the ProseMirror editor.

### 🔹 ProseMirror  
Provides:
- Document schema  
- Controlled editing  
- Transaction model  
- Plugins for tracking content changes  
- Commands for safe AI insertion  

### 🔹 XState  
Orchestrates the editor through states:

```
initializing → empty → idle → requesting → inserting → idle
                                  ↓
                                 error
```

Manages:
- AI calling lifecycle  
- Retry logic  
- Error handling  
- Context updates  
- Clean React bindings  

### 🔹 AI Layer  
`src/services/ai.ts` handles:

- Mock AI (dev fallback)  
- Gemini AI via dev proxy  
- Defensive parsing of responses  
- Duplicate prefix trimming  
- Rejecting bad/suspicious responses  

---

## 🧪 Dev Proxy Endpoints

### `POST /api/generate`
```
{
  "model": "models/gemini-2.5-pro",
  "prompt": "...",
  "generationConfig": { ... }
}
```

### `GET /api/list-models`
Returns full model list from Google.

---

## 🎨 UI/UX Specs

- Minimalist Chronicle-like interface  
- Clean typography (system fonts)  
- Smooth hover/active states  
- Keyboard accessibility  
- Focus-visible outlines  
- Responsive layout  
- Dark mode via `prefers-color-scheme`  

---

## 🐞 Troubleshooting

### **Model path becomes `models%2Fgemini...`**
Fix: never pass model through `encodeURIComponent` as it encodes the `/`.

### **CORS errors from Gemini**
Solution: use local proxy (`server/proxy.js`).

### **“No text returned by proxy/Gemini”**
Likely the proxy is wrapping results – ensure you return:
```
{ ok: true, data: <upstream_response> }
```

### **Repeated input text (echo)**
Fixed by:
- prefix-deduplication function  
- prompt instructing "do NOT repeat the input"  

### **Position X out of range**
Ensure ProseMirror insert command clamps to:
```
0 → doc.content.size
```

---

## 🧪 Testing Checklist

- Typing detects content updates  
- Continue button enables/disables correctly  
- AI call transitions: idle → requesting → inserting → idle  
- Errors show StatusBar with Retry/Dismiss  
- Cursor stays after inserted text  
- Undo/redo works  
- Works both with:
  - Mock AI  
  - Dev proxy AI  

---

## 🔮 Future Enhancements

- Streamed generation (token streaming)  
- Document history & autosave  
- Model selector UI  
- Collaborative editing (Yjs + WebRTC)  
- Markdown export  
- Custom toolbar text formatting  
- Theme switcher (light/dark)  

---

## 🤝 Contributing

1. Fork repo  
2. Create feature branch  
3. Submit PR with clear description  
4. Ensure linting passes  

---

## 📄 License

MIT License — use freely for research, assignments, and prototyping.

---

If you want, I can also:
✅ Generate this README.md as a downloadable file  
✅ Generate a matching `CONTRIBUTING.md`  
✅ Create a full design system specification  
Just tell me!
