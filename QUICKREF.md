# ⚡ Quick Reference Card

## Project Structure
```
task-manager/
├── index.html          # Main entry point
├── css/
│   ├── styles.css      # Core styles + responsive
│   └── themes.css      # Neon + Notepad themes
├── js/
│   └── app.js          # Full application logic
├── backend/
│   ├── app.py          # Flask API server
│   ├── requirements.txt
│   └── Procfile
├── firebase.json       # Hosting config
├── firestore.rules     # Security rules
└── README.md
```

## Key Commands
```bash
# Backend local
pip install -r requirements.txt
python app.py

# Frontend deploy
firebase deploy

# Test WhatsApp
curl -X POST http://localhost:5000/api/reminder/test \
  -H "Content-Type: application/json" \
  -d '{"phone":"+1234567890","message":"Test"}'
```

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | / | Health check |
| POST | /api/sync | Sync data to cloud |
| GET | /api/sync/<user_id> | Fetch user data |
| POST | /api/reminder/test | Test WhatsApp |
| POST | /api/user/whatsapp | Update phone |
| POST | /api/export/pdf | Generate PDF |
| POST | /api/tasks/archive | Archive task |

## File Sizes
- index.html: ~10 KB
- styles.css: ~25 KB
- themes.css: ~7 KB
- app.js: ~46 KB
- app.py: ~13 KB
