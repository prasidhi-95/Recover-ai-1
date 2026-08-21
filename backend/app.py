import os
import json
import hmac
import hashlib
from functools import wraps
from flask import Flask, jsonify, request, session
from flask_cors import CORS
from dotenv import load_dotenv
from werkzeug.security import check_password_hash, generate_password_hash

from database import init_db, get_all_transactions, get_transaction_by_id, get_dashboard_stats, get_analytics, update_transaction_status, seed_database, get_customers, get_derived_metrics, get_audit_events, add_audit_event, get_or_create_demo_workspace, create_workspace, create_user, get_user, get_workspace, record_webhook, upsert_transaction
from agent import analyze_transaction, ALLOWED_ACTIONS
from razorpay_service import create_payment_link

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'recoverai-local-demo-secret-change-me')
CORS(app, resources={r'/api/*': {'origins': os.getenv('FRONTEND_ORIGIN', 'http://localhost:5173')}}, supports_credentials=True)

init_db()
DEMO_WORKSPACE_ID = get_or_create_demo_workspace()
if not get_all_transactions(DEMO_WORKSPACE_ID):
    seed_database()


def workspace_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        workspace_id = session.get('workspace_id')
        if not workspace_id:
            return jsonify({'error': 'Authentication required'}), 401
        if not get_workspace(workspace_id):
            session.clear()
            return jsonify({'error': 'Workspace not found'}), 401
        return view(workspace_id, *args, **kwargs)
    return wrapped


@app.route('/api/auth/demo', methods=['POST'])
def demo_login():
    session['workspace_id'] = DEMO_WORKSPACE_ID
    session['demo_mode'] = True
    return jsonify({'status': 'success', 'user': {'email': 'demo@recoverai.local'}, 'workspace': get_workspace(DEMO_WORKSPACE_ID), 'demo_mode': True})


@app.route('/api/auth/signup', methods=['POST'])
def signup():
    payload = request.get_json(silent=True) or {}
    email = str(payload.get('email', '')).strip().lower()
    password = str(payload.get('password', ''))
    company = str(payload.get('company_name', '')).strip()
    if not email or '@' not in email or len(password) < 8 or not company:
        return jsonify({'error': 'Valid email, company name, and password of at least 8 characters are required'}), 400
    if get_user(email):
        return jsonify({'error': 'An account with this email already exists'}), 409
    workspace_id = create_workspace(company, payload.get('business_type', 'Digital commerce'), payload.get('currency', 'INR'))
    try:
        create_user(email, generate_password_hash(password), workspace_id)
    except Exception:
        return jsonify({'error': 'Unable to create account'}), 409
    session['workspace_id'] = workspace_id
    session['demo_mode'] = False
    return jsonify({'status': 'success', 'user': {'email': email}, 'workspace': get_workspace(workspace_id), 'demo_mode': False}), 201


@app.route('/api/auth/login', methods=['POST'])
def login():
    payload = request.get_json(silent=True) or {}
    user = get_user(str(payload.get('email', '')).strip().lower())
    if not user or not check_password_hash(user['password_hash'], str(payload.get('password', ''))):
        return jsonify({'error': 'Invalid email or password'}), 401
    session['workspace_id'] = user['workspace_id']
    session['demo_mode'] = False
    return jsonify({'status': 'success', 'user': {'email': user['email']}, 'workspace': get_workspace(user['workspace_id']), 'demo_mode': False})


@app.route('/api/auth/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'status': 'success'})


@app.route('/api/auth/me', methods=['GET'])
def me():
    workspace_id = session.get('workspace_id')
    if not workspace_id:
        return jsonify({'authenticated': False})
    return jsonify({'authenticated': True, 'workspace': get_workspace(workspace_id), 'demo_mode': session.get('demo_mode', False)})


@app.route('/api/dashboard', methods=['GET'])
@workspace_required
def dashboard(workspace_id):
    return jsonify(get_dashboard_stats(workspace_id))


@app.route('/api/transactions', methods=['GET'])
@workspace_required
def transactions(workspace_id):
    return jsonify({'transactions': get_all_transactions(workspace_id)})


@app.route('/api/transactions/<transaction_id>', methods=['GET'])
@workspace_required
def transaction_detail(workspace_id, transaction_id):
    transaction = get_transaction_by_id(transaction_id, workspace_id)
    if not transaction:
        return jsonify({'error': 'Transaction not found'}), 404
    return jsonify(transaction)


@app.route('/api/analyze', methods=['POST'])
@workspace_required
def analyze(workspace_id):
    payload = request.get_json(silent=True) or {}
    transaction = payload.get('transaction') or payload
    if not transaction:
        return jsonify({'error': 'No transaction provided'}), 400

    if transaction.get('transaction_id'):
        stored = get_transaction_by_id(transaction['transaction_id'], workspace_id)
        if not stored:
            return jsonify({'error': 'Transaction not found'}), 404
        transaction = stored
    result = analyze_transaction(transaction)
    if transaction.get('transaction_id'):
        add_audit_event(transaction['transaction_id'], 'Recovery probability calculated', result['recommended_action'], result['recovery_score'], result['guardrail'], workspace_id=workspace_id)
    return jsonify({
        'status': 'success',
        'analysis': result,
        'guardrail': result.get('guardrail', 'Human approval required for sensitive financial actions.'),
    })


@app.route('/api/recovery-action', methods=['POST'])
@workspace_required
def recovery_action(workspace_id):
    payload = request.get_json(silent=True) or {}
    transaction_id = payload.get('transaction_id')
    action = payload.get('action')
    approval = payload.get('approval', False)
    if not transaction_id:
        return jsonify({'error': 'transaction_id is required'}), 400

    transaction = get_transaction_by_id(transaction_id, workspace_id)
    if not transaction:
        return jsonify({'error': 'Transaction not found'}), 404
    if action not in ALLOWED_ACTIONS:
        return jsonify({'error': 'Unsupported recovery action'}), 400
    confidence = int(transaction.get('recovery_score') or 0)
    requires_approval = transaction.get('amount', 0) >= 50000 or confidence < 70 or transaction.get('retry_count', 0) >= 3
    if requires_approval and approval is not True:
        add_audit_event(transaction_id, 'Approval required', action, confidence, 'Blocked: human approval required', 'Pending', workspace_id=workspace_id)
        return jsonify({'error': 'Human approval required before this action can execute', 'requires_approval': True}), 409

    payment_link = create_payment_link() if action in (None, 'payment_link') else {'message': f'{action.replace("_", " ").title()} queued for approval'}
    status = 'Recovery Initiated'
    update_transaction_status(
        transaction_id,
        status,
        recommended_action=action or transaction.get('recommended_action') or 'payment_link',
        recovery_score=transaction.get('recovery_score') or 75,
        reason=transaction.get('reason') or 'Recovery action initiated based on AI analysis.',
        customer_message=transaction.get('customer_message') or 'We noticed your recent payment could not be completed.',
        next_step=payment_link.get('message', 'Generate a Razorpay Payment Link'),
        workspace_id=workspace_id,
    )
    add_audit_event(transaction_id, 'Recovery action initiated', action, transaction.get('recovery_score'), 'Passed', 'Approved', status, workspace_id=workspace_id)

    return jsonify({
        'status': 'success',
        'message': payment_link.get('message', 'Test Payment Link Generated'),
        'link': payment_link,
        'transaction': get_transaction_by_id(transaction_id, workspace_id),
    })


@app.route('/api/recovery-action/reject', methods=['POST'])
@workspace_required
def reject_recovery_action(workspace_id):
    payload = request.get_json(silent=True) or {}
    transaction_id = payload.get('transaction_id')
    if not transaction_id:
        return jsonify({'error': 'transaction_id is required'}), 400
    transaction = get_transaction_by_id(transaction_id, workspace_id)
    if not transaction:
        return jsonify({'error': 'Transaction not found'}), 404
    update_transaction_status(transaction_id, 'Recovery Rejected', transaction.get('recommended_action'), transaction.get('recovery_score'), transaction.get('reason'), transaction.get('customer_message'), 'Rejected by merchant', workspace_id=workspace_id)
    add_audit_event(transaction_id, 'Recovery action rejected', transaction.get('recommended_action'), transaction.get('recovery_score'), 'Blocked', 'Rejected', 'Recovery Rejected', workspace_id=workspace_id)
    return jsonify({'status': 'success', 'transaction': get_transaction_by_id(transaction_id, workspace_id)})


@app.route('/api/analytics', methods=['GET'])
@workspace_required
def analytics(workspace_id):
    return jsonify(get_analytics(workspace_id))


@app.route('/api/customers', methods=['GET'])
@workspace_required
def customers(workspace_id):
    return jsonify({'customers': get_customers(workspace_id)})


@app.route('/api/metrics', methods=['GET'])
@workspace_required
def metrics(workspace_id):
    return jsonify(get_derived_metrics(workspace_id))


@app.route('/api/audit', methods=['GET'])
@workspace_required
def audit(workspace_id):
    return jsonify({'events': get_audit_events(workspace_id)})


@app.route('/api/webhooks/razorpay', methods=['POST'])
@workspace_required
def razorpay_webhook(workspace_id):
    signature = request.headers.get('X-Razorpay-Signature', '')
    secret = os.getenv('RAZORPAY_WEBHOOK_SECRET', '')
    expected = hmac.new(secret.encode(), request.get_data(), hashlib.sha256).hexdigest() if secret else signature
    if secret and not hmac.compare_digest(signature, expected):
        return jsonify({'error': 'Invalid webhook signature'}), 401
    payload = request.get_json(silent=True) or {}
    event_id = payload.get('id') or request.headers.get('X-Event-Id')
    event_type = payload.get('event', 'payment.failed')
    if not event_id or event_type not in ('payment.failed', 'payment.success', 'payment.pending'):
        return jsonify({'error': 'Valid event id and supported event type are required'}), 400
    if not record_webhook(workspace_id, event_id, event_type, json.dumps(payload)):
        return jsonify({'status': 'ok', 'duplicate': True})
    entity = payload.get('payload', {}).get('payment', {}).get('entity', {})
    if event_type == 'payment.failed' and entity.get('id'):
        upsert_transaction({'transaction_id': entity['id'], 'customer_name': entity.get('email', 'Webhook Customer'), 'amount': float(entity.get('amount', 0)) / 100, 'payment_method': entity.get('method', 'unknown'), 'failure_reason': entity.get('error', {}).get('reason', 'payment_failed'), 'previous_successful_payments': 0, 'previous_failed_payments': 0, 'retry_count': 0, 'status': 'failed'}, workspace_id)
    return jsonify({'status': 'accepted', 'duplicate': False}), 202


@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok'})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=os.getenv('FLASK_DEBUG', 'false').lower() == 'true')
