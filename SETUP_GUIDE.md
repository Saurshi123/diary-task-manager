# 🚀 Setup & Deployment Guide
# Diary Task Manager — Complete Walkthrough

## TABLE OF CONTENTS
1. [Prerequisites](#prerequisites)
2. [Firebase Setup](#firebase-setup)
3. [Frontend Deployment](#frontend-deployment)
4. [Backend Deployment](#backend-deployment)
5. [WhatsApp Integration](#whatsapp-integration)
6. [Environment Variables](#environment-variables)
7. [Testing Checklist](#testing-checklist)
8. [Troubleshooting](#troubleshooting)

---

## PREREQUISITES

- Node.js 18+ (for Firebase CLI)
- Python 3.10+ (for backend)
- Git
- A Google account
- A Twilio account (for WhatsApp)

---

## FIREBASE SETUP

### Step 1: Create Project
1. Go to https://console.firebase.google.com
2. Click "Add project" → Name it "diary-task-manager"
3. Disable Google Analytics (or enable if you want analytics)
4. Click "Create project"

### Step 2: Enable Authentication
1. Go to "Build" → "Authentication"
2. Click "Get started"
3. Enable "Google" provider
4. Add your support email
5. Save

### Step 3: Create Firestore Database
1. Go to "Build" → "Firestore Database"
2. Click "Create database"
3. Choose "Start in production mode"
4. Select region closest to your users (e.g., us-central)
5. Create

### Step 4: Get Firebase Config
1. Go to Project Settings (gear icon)
2. Under "Your apps", click the web icon (</>)
3. Register app name: "diary-web"
4. Copy the firebaseConfig object
5. Replace the placeholder in `js/app.js`:

```javascript
const FIREBASE_CONFIG = {
    apiKey: "AIzaSy...",
    authDomain: "diary-task-manager.firebaseapp.com",
    projectId: "diary-task-manager",
    storageBucket: "diary-task-manager.appspot.com",
    messagingSenderId: "123456789",
    appId: "1:123456789:web:abcdef123456"
};
```

### Step 5: Get Admin SDK Key (for Backend)
1. Project Settings → Service accounts
2. Click "Generate new private key"
3. Save the JSON file
4. Rename it to `firebase-key.json`
5. Place it in `backend/` directory

---

## FRONTEND DEPLOYMENT

### Option A: Firebase Hosting (Recommended)

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login
firebase login

# Initialize (run from project root)
firebase init hosting
# Select your project
# Public directory: . (current directory)
# Configure as SPA: Yes

# Deploy
firebase deploy
```

Your app will be live at: `https://your-project.web.app`

### Option B: Vercel/Netlify

Simply drag & drop the project folder, or connect your GitHub repo.

---

## BACKEND DEPLOYMENT

### Local Development

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# Mac/Linux
source venv/bin/activate

pip install -r requirements.txt

# Set environment variables
export TWILIO_SID="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
export TWILIO_TOKEN="your_auth_token"
export TWILIO_WHATSAPP_NUMBER="whatsapp:+14155238886"

python app.py
# Server runs on http://localhost:5000
```

### Deploy to Render (Free Tier)

1. Push code to GitHub
2. Go to https://render.com
3. Click "New Web Service"
4. Connect your GitHub repo
5. Settings:
   - Name: diary-backend
   - Root Directory: backend
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `gunicorn app:app`
   - Environment Variables: Add all required vars
6. Create Web Service

### Deploy to Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Initialize
railway init

# Deploy
railway up
```

---

## WHATSAPP INTEGRATION

### Step 1: Twilio Setup
1. Sign up at https://www.twilio.com/try-twilio
2. Get your Account SID and Auth Token from Console Dashboard
3. Get a WhatsApp-enabled number or use the sandbox

### Step 2: WhatsApp Sandbox (Free)
1. Twilio Console → Messaging → Try it out → Send a WhatsApp message
2. Join the sandbox by sending the join code to the provided number
3. Note the sandbox number (usually +1 415 523 8886)

### Step 3: Configure Backend
Add to environment variables:
```bash
TWILIO_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TOKEN=your_auth_token_here
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
```

### Step 4: User Setup
In the app Settings, users add their WhatsApp number.
The backend uses this to send daily 9 AM reminders.

---

## ENVIRONMENT VARIABLES

### Backend (.env file)
```
TWILIO_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
PORT=5000
```

### Frontend (NO secrets in frontend!)
Firebase config is public by design — it's safe to include in JS.

---

## TESTING CHECKLIST

### Authentication
- [ ] Sign in with Google works
- [ ] Guest mode works
- [ ] Logout works
- [ ] Data persists after refresh (guest)

### Tasks
- [ ] Add task via button
- [ ] Add task via voice
- [ ] Edit task (name, deadline, status, subtasks)
- [ ] Complete task moves to archive
- [ ] Purge task moves to archive
- [ ] Archive shows struck-through tasks
- [ ] Rule of 3 enforced (only 3 highlighted)
- [ ] Pipeline tasks visible but greyed

### Navigation
- [ ] Swipe left/right changes pages
- [ ] Click dots changes pages
- [ ] Category tabs work
- [ ] Page turn animation visible

### Sync
- [ ] Data syncs to Firebase (signed in)
- [ ] Real-time updates across devices
- [ ] Offline mode works
- [ ] Conflict resolution works

### Themes
- [ ] Device theme follows OS
- [ ] Neon theme renders correctly
- [ ] Notepad theme renders correctly

### Settings
- [ ] Export JSON works
- [ ] Export PDF works
- [ ] Import JSON works
- [ ] QR code generates
- [ ] Force sync works

### Reminders
- [ ] Test reminder endpoint works
- [ ] Daily cron scheduled
- [ ] WhatsApp message received

---

## TROUBLESHOOTING

### "Firebase not configured" error
→ Check `firebase-key.json` exists in backend/
→ Verify Firebase project ID matches

### WhatsApp not sending
→ Verify Twilio credentials
→ Check if user has joined the sandbox
→ Verify phone number format (+1234567890)

### Sync not working
→ Check browser console for errors
→ Verify Firestore rules allow user access
→ Check network tab for failed requests

### Voice input not working
→ Ensure HTTPS (required for mic access)
→ Check browser permissions
→ Use Chrome/Edge (best Web Speech API support)

### CORS errors
→ Ensure `flask-cors` is installed
→ Check backend URL in frontend matches deployed URL

---

## VERSION CONTROL

```bash
git init
git add .
git commit -m "Initial commit: Diary Task Manager v1.0"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/diary-task-manager.git
git push -u origin main
```

## NEXT STEPS / ENHANCEMENTS

- [ ] Add push notifications via Firebase Cloud Messaging
- [ ] Add recurring tasks
- [ ] Add task templates
- [ ] Add collaboration (share categories)
- [ ] Add AI task suggestions
- [ ] Add habit tracking integration
- [ ] Add calendar view (monthly/weekly)
- [ ] Add Pomodoro timer per task

---

Built with ❤️ for focused minds.
