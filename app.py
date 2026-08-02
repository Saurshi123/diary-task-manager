"""
Diary Task Manager — Python Backend
Handles: WhatsApp reminders, PDF export, data sync bridge, scheduled tasks
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime, timedelta
import firebase_admin
from firebase_admin import credentials, firestore
from twilio.rest import Client as TwilioClient
from apscheduler.schedulers.background import BackgroundScheduler
import json
import os
import logging

# ============================================
# CONFIGURATION
# ============================================
app = Flask(__name__)
CORS(app)

# Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Firebase Admin SDK (download service account key from Firebase Console)
# Place the JSON key file in backend/ directory as firebase-key.json
FIREBASE_KEY_PATH = os.path.join(os.path.dirname(__file__), 'firebase-key.json')

try:
    if os.path.exists(FIREBASE_KEY_PATH):
        cred = credentials.Certificate(FIREBASE_KEY_PATH)
        firebase_admin.initialize_app(cred)
        db = firestore.client()
        logger.info("Firebase initialized successfully")
    else:
        logger.warning("Firebase key not found. Running in local-only mode.")
        db = None
except Exception as e:
    logger.error(f"Firebase init failed: {e}")
    db = None

# Twilio (for WhatsApp)
TWILIO_SID = os.environ.get('TWILIO_SID', '')
TWILIO_TOKEN = os.environ.get('TWILIO_TOKEN', '')
TWILIO_WHATSAPP_NUMBER = os.environ.get('TWILIO_WHATSAPP_NUMBER', 'whatsapp:+14155238886')  # Twilio sandbox

twilio_client = None
if TWILIO_SID and TWILIO_TOKEN:
    try:
        twilio_client = TwilioClient(TWILIO_SID, TWILIO_TOKEN)
        logger.info("Twilio initialized")
    except Exception as e:
        logger.error(f"Twilio init failed: {e}")

# ============================================
# SCHEDULER — Daily 9 AM Reminders
# ============================================
scheduler = BackgroundScheduler()


def send_daily_reminders():
    """
    Runs every day at 9:00 AM.
    Fetches all users, compiles their top 3 tasks per category,
    and sends WhatsApp message.
    """
    if not db or not twilio_client:
        logger.warning("Skipping reminders — Firebase or Twilio not configured")
        return

    logger.info(f"Sending daily reminders at {datetime.now()}")

    try:
        users = db.collection('users').stream()

        for user_doc in users:
            user_data = user_doc.to_dict()
            user_id = user_doc.id

            # Get user's WhatsApp number from settings
            settings = user_data.get('settings', {})
            phone = settings.get('whatsapp_number', '')

            if not phone:
                continue

            tasks = user_data.get('tasks', [])
            categories = user_data.get('categories', [])

            # Filter active (non-archived) tasks
            active_tasks = [t for t in tasks if not t.get('archived', False)]

            # Group by category, take top 3
            message_lines = ["📖 *Your Diary Tasks for Today*", ""]

            for cat in categories:
                cat_tasks = [t for t in active_tasks if t.get('category') == cat.get('id')]
                cat_tasks = sorted(cat_tasks, key=lambda x: x.get('deadline') or '9999')[:3]

                if cat_tasks:
                    message_lines.append(f"*{cat.get('name', 'Tasks')}*")
                    for t in cat_tasks:
                        status_emoji = {
                            'complete': '✅',
                            'started': '🔄',
                            'partially_done': '⏳',
                            'to_be_initiated': '⏸',
                            'purged': '🗑'
                        }.get(t.get('status', ''), '•')
                        message_lines.append(f"  {status_emoji} {t.get('name', 'Untitled')}")
                    message_lines.append("")

            if len(message_lines) > 2:
                message = "\n".join(message_lines)

                try:
                    twilio_client.messages.create(
                        from_=TWILIO_WHATSAPP_NUMBER,
                        body=message,
                        to=f"whatsapp:{phone}"
                    )
                    logger.info(f"Reminder sent to {phone}")
                except Exception as e:
                    logger.error(f"Failed to send to {phone}: {e}")

    except Exception as e:
        logger.error(f"Reminder job failed: {e}")


# Schedule: Every day at 9:00 AM
scheduler.add_job(
    send_daily_reminders,
    'cron',
    hour=9,
    minute=0,
    id='daily_reminders',
    replace_existing=True
)
scheduler.start()

# ============================================
# API ROUTES
# ============================================

@app.route('/')
def health():
    return jsonify({
        'status': 'ok',
        'service': 'Diary Task Manager Backend',
        'firebase': 'connected' if db else 'disconnected',
        'twilio': 'connected' if twilio_client else 'disconnected',
        'scheduler': 'running' if scheduler.running else 'stopped'
    })


@app.route('/api/sync', methods=['POST'])
def sync_data():
    """
    Receive data from frontend and sync to Firebase.
    Also used as a bridge for guest users to eventually sync.
    """
    if not db:
        return jsonify({'error': 'Firebase not configured'}), 503

    data = request.json
    user_id = data.get('userId')

    if not user_id:
        return jsonify({'error': 'userId required'}), 400

    try:
        user_ref = db.collection('users').document(user_id)
        user_ref.set({
            'tasks': data.get('tasks', []),
            'categories': data.get('categories', []),
            'settings': data.get('settings', {}),
            'lastUpdated': firestore.SERVER_TIMESTAMP,
            'lastSyncFrom': 'web_app',
            'deviceInfo': request.headers.get('User-Agent', '')
        }, merge=True)

        return jsonify({'success': True, 'syncedAt': datetime.now().isoformat()})
    except Exception as e:
        logger.error(f"Sync error: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/sync/<user_id>', methods=['GET'])
def get_synced_data(user_id):
    """Fetch user's data for a new device login."""
    if not db:
        return jsonify({'error': 'Firebase not configured'}), 503

    try:
        doc = db.collection('users').document(user_id).get()
        if doc.exists:
            return jsonify(doc.to_dict())
        return jsonify({'error': 'User not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/reminder/test', methods=['POST'])
def test_reminder():
    """Test WhatsApp reminder immediately."""
    if not twilio_client:
        return jsonify({'error': 'Twilio not configured'}), 503

    data = request.json
    phone = data.get('phone')
    message = data.get('message', '📖 Test reminder from your Diary Task Manager!')

    if not phone:
        return jsonify({'error': 'phone required'}), 400

    try:
        msg = twilio_client.messages.create(
            from_=TWILIO_WHATSAPP_NUMBER,
            body=message,
            to=f"whatsapp:{phone}"
        )
        return jsonify({'success': True, 'sid': msg.sid})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/user/whatsapp', methods=['POST'])
def update_whatsapp():
    """Update user's WhatsApp number for reminders."""
    if not db:
        return jsonify({'error': 'Firebase not configured'}), 503

    data = request.json
    user_id = data.get('userId')
    phone = data.get('phone')

    if not user_id or not phone:
        return jsonify({'error': 'userId and phone required'}), 400

    try:
        db.collection('users').document(user_id).set({
            'settings': {
                'whatsapp_number': phone
            }
        }, merge=True)
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/export/pdf', methods=['POST'])
def generate_pdf():
    """
    Server-side PDF generation (alternative to client-side).
    Uses ReportLab for better formatting.
    """
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import inch
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib import colors
        from io import BytesIO

        data = request.json
        tasks = data.get('tasks', [])
        categories = data.get('categories', [])

        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=1*inch, bottomMargin=0.5*inch)

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle('Title', parent=styles['Heading1'], fontSize=24, spaceAfter=20, textColor=colors.HexColor('#2c3e50'))
        cat_style = ParagraphStyle('Category', parent=styles['Heading2'], fontSize=16, spaceAfter=10, spaceBefore=15)
        task_style = ParagraphStyle('Task', parent=styles['Normal'], fontSize=11, leftIndent=20, spaceAfter=6)

        story = []
        story.append(Paragraph("My Task Diary", title_style))
        story.append(Paragraph(f"Exported: {datetime.now().strftime('%B %d, %Y')}", styles['Normal']))
        story.append(Spacer(1, 20))

        for cat in categories:
            cat_tasks = [t for t in tasks if t.get('category') == cat.get('id') and not t.get('archived')]
            if not cat_tasks:
                continue

            story.append(Paragraph(f"{cat.get('name', 'Tasks')}", cat_style))

            for task in cat_tasks:
                status = task.get('status', '').replace('_', ' ').title()
                deadline = task.get('deadline', '')
                deadline_str = f" (Due: {deadline[:10]})" if deadline else ""
                done = sum(1 for s in task.get('subtasks', []) if s.get('completed'))
                total = len(task.get('subtasks', []))

                task_text = f"• <b>{task.get('name', 'Untitled')}</b> [{status}]{deadline_str} — {done}/{total} subtasks"
                story.append(Paragraph(task_text, task_style))

            story.append(Spacer(1, 10))

        doc.build(story)
        buffer.seek(0)

        from flask import send_file
        return send_file(
            buffer,
            mimetype='application/pdf',
            as_attachment=True,
            download_name=f"diary-{datetime.now().strftime('%Y-%m-%d')}.pdf"
        )

    except ImportError:
        return jsonify({'error': 'ReportLab not installed. Run: pip install reportlab'}), 500
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/api/tasks/archive', methods=['POST'])
def archive_task():
    """Archive a task (never delete)."""
    if not db:
        return jsonify({'error': 'Firebase not configured'}), 503

    data = request.json
    user_id = data.get('userId')
    task_id = data.get('taskId')

    if not user_id or not task_id:
        return jsonify({'error': 'userId and taskId required'}), 400

    try:
        user_ref = db.collection('users').document(user_id)
        user_doc = user_ref.get()

        if not user_doc.exists:
            return jsonify({'error': 'User not found'}), 404

        user_data = user_doc.to_dict()
        tasks = user_data.get('tasks', [])

        for task in tasks:
            if task.get('id') == task_id:
                task['archived'] = True
                task['archivedAt'] = datetime.now().isoformat()
                task['status'] = 'purged'
                break

        user_ref.update({'tasks': tasks, 'lastUpdated': firestore.SERVER_TIMESTAMP})
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/debug/export', methods=['GET'])
def debug_export():
    """Debug endpoint to export all data as JSON."""
    if not db:
        return jsonify({'error': 'Firebase not configured'}), 503

    try:
        users = db.collection('users').stream()
        data = {}
        for user in users:
            data[user.id] = user.to_dict()
        return jsonify(data)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ============================================
# MAIN
# ============================================
if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)
