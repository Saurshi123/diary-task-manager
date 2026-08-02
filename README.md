# 📖 Diary Task Manager

A digital diary that respects cognitive limits — focus on only 3 things at a time per category. Nothing is ever permanently deleted.

## Features

- **Rule of 3**: Each category highlights only 3 active tasks. Everything else goes to the pipeline.
- **Never Delete**: Tasks are archived, never purged from existence.
- **Voice Input**: Speak naturally to add or find tasks.
- **Firebase Sync**: Real-time sync across all devices.
- **WhatsApp Reminders**: Daily 9 AM digest of your top tasks.
- **QR Sharing**: Share access instantly via QR code.
- **3 Themes**: Device (auto dark/light), Neon, Notepad.
- **PDF Export**: Generate beautiful printable reports.

## Quick Start

### Frontend (Firebase Hosting)

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable Authentication (Google) and Firestore Database
3. Replace `YOUR_API_KEY` etc. in `js/app.js` with your Firebase config
4. Install Firebase CLI: `npm install -g firebase-tools`
5. Run:
```bash
cd task-manager
firebase login
firebase init hosting
firebase deploy
```

### Backend (Python)

1. Install dependencies:
```bash
cd backend
pip install -r requirements.txt
```

2. Download your Firebase Admin SDK service account key:
   - Firebase Console → Project Settings → Service Accounts → Generate New Private Key
   - Save as `backend/firebase-key.json`

3. Set environment variables:
```bash
export TWILIO_SID="your_twilio_sid"
export TWILIO_TOKEN="your_twilio_token"
export TWILIO_WHATSAPP_NUMBER="whatsapp:+14155238886"
```

4. Run locally:
```bash
python app.py
```

5. Deploy (choose one):
   - **Heroku**: `git push heroku main`
   - **Railway**: Connect GitHub repo
   - **Render**: Use the provided `Procfile`

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Browser   │────▶│  Firebase    │◀────│  Python API │
│  (PWA/Diary)│     │  Auth/Store  │     │ (Reminders) │
└─────────────┘     └──────────────┘     └─────────────┘
        │                                    │
        └────────────── WhatsApp ────────────┘
```

## Voice Commands

- *"Add task review quarterly report under work by tomorrow"*
- *"Add call dentist under family"*
- *"Edit task review quarterly report"*

## Category Colors

| Category | Color |
|----------|-------|
| Work | 🔴 #e74c3c |
| unn.space | 🟣 #9b59b6 |
| Home | 🔵 #3498db |
| Family | 🟢 #2ecc71 |
| Finance | 🟡 #f39c12 |
| Long Term | 🩵 #1abc9c |

## License

MIT
