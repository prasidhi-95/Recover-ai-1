import os
import sqlite3
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), 'recoverai.db')


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    conn.execute('CREATE TABLE IF NOT EXISTS workspaces (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, business_type TEXT, currency TEXT NOT NULL DEFAULT "INR", is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP)')
    conn.execute('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, workspace_id INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP)')
    conn.execute('CREATE TABLE IF NOT EXISTS webhook_events (id INTEGER PRIMARY KEY AUTOINCREMENT, workspace_id INTEGER NOT NULL, provider_event_id TEXT NOT NULL, event_type TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(workspace_id, provider_event_id))')
    conn.execute(
        '''
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            transaction_id TEXT UNIQUE NOT NULL,
            customer_name TEXT NOT NULL,
            amount REAL NOT NULL,
            payment_method TEXT NOT NULL,
            failure_reason TEXT NOT NULL,
            previous_successful_payments INTEGER NOT NULL DEFAULT 0,
            previous_failed_payments INTEGER NOT NULL DEFAULT 0,
            retry_count INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'failed',
            recommended_action TEXT,
            recovery_score INTEGER,
            reason TEXT,
            customer_message TEXT,
            next_step TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
        '''
    )
    for table in ('transactions', 'audit_events'):
        columns = {row['name'] for row in conn.execute(f'PRAGMA table_info({table})').fetchall()}
        if 'workspace_id' not in columns:
            conn.execute(f'ALTER TABLE {table} ADD COLUMN workspace_id INTEGER NOT NULL DEFAULT 1')
    conn.execute(
        '''
        CREATE TABLE IF NOT EXISTS audit_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            transaction_id TEXT NOT NULL,
            event TEXT NOT NULL,
            strategy TEXT,
            confidence INTEGER,
            guardrail TEXT,
            approval TEXT,
            outcome TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
        '''
    )
    conn.commit()
    conn.close()


def serialize_transaction(row):
    if not row:
        return None
    return {
        'id': row['id'],
        'transaction_id': row['transaction_id'],
        'customer_name': row['customer_name'],
        'amount': float(row['amount']),
        'payment_method': row['payment_method'],
        'failure_reason': row['failure_reason'],
        'previous_successful_payments': row['previous_successful_payments'],
        'previous_failed_payments': row['previous_failed_payments'],
        'retry_count': row['retry_count'],
        'status': row['status'],
        'recommended_action': row['recommended_action'],
        'recovery_score': row['recovery_score'],
        'reason': row['reason'],
        'customer_message': row['customer_message'],
        'next_step': row['next_step'],
        'created_at': row['created_at'],
    }


def get_all_transactions(workspace_id=1):
    conn = get_connection()
    rows = conn.execute('SELECT * FROM transactions WHERE workspace_id = ? ORDER BY created_at DESC', (workspace_id,)).fetchall()
    conn.close()
    return [serialize_transaction(row) for row in rows]


def get_transaction_by_id(transaction_id, workspace_id=1):
    conn = get_connection()
    row = conn.execute('SELECT * FROM transactions WHERE transaction_id = ? AND workspace_id = ?', (transaction_id, workspace_id)).fetchone()
    conn.close()
    return serialize_transaction(row)


def upsert_transaction(transaction, workspace_id=1):
    conn = get_connection()
    conn.execute(
        '''
        INSERT INTO transactions (
            transaction_id, customer_name, amount, payment_method, failure_reason,
            previous_successful_payments, previous_failed_payments, retry_count, status,
            recommended_action, recovery_score, reason, customer_message, next_step, workspace_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(transaction_id) DO UPDATE SET
            customer_name=excluded.customer_name,
            amount=excluded.amount,
            payment_method=excluded.payment_method,
            failure_reason=excluded.failure_reason,
            previous_successful_payments=excluded.previous_successful_payments,
            previous_failed_payments=excluded.previous_failed_payments,
            retry_count=excluded.retry_count,
            status=excluded.status,
            recommended_action=excluded.recommended_action,
            recovery_score=excluded.recovery_score,
            reason=excluded.reason,
            customer_message=excluded.customer_message,
            next_step=excluded.next_step,
            workspace_id=excluded.workspace_id
        ''',
        (
            transaction['transaction_id'],
            transaction['customer_name'],
            transaction['amount'],
            transaction['payment_method'],
            transaction['failure_reason'],
            transaction['previous_successful_payments'],
            transaction['previous_failed_payments'],
            transaction['retry_count'],
            transaction.get('status', 'failed'),
            transaction.get('recommended_action'),
            transaction.get('recovery_score'),
            transaction.get('reason'),
            transaction.get('customer_message'),
            transaction.get('next_step'),
            workspace_id,
        ),
    )
    conn.commit()
    conn.close()


def update_transaction_status(transaction_id, status, recommended_action=None, recovery_score=None, reason=None, customer_message=None, next_step=None, workspace_id=1):
    conn = get_connection()
    conn.execute(
        '''
        UPDATE transactions
        SET status = ?, recommended_action = ?, recovery_score = ?, reason = ?, customer_message = ?, next_step = ?
        WHERE transaction_id = ? AND workspace_id = ?
        ''',
        (status, recommended_action, recovery_score, reason, customer_message, next_step, transaction_id, workspace_id),
    )
    conn.commit()
    conn.close()


def get_dashboard_stats(workspace_id=1):
    transactions = get_all_transactions(workspace_id)
    failed_count = len([t for t in transactions if t['status'] in ('failed', 'pending', 'recoverable')])
    revenue_at_risk = round(sum(t['amount'] for t in transactions if t['status'] in ('failed', 'pending', 'recoverable')))
    potentially_recoverable = round(sum(t['amount'] for t in transactions if t['status'] in ('recoverable', 'pending')))
    recovery_rate = round((potentially_recoverable / revenue_at_risk) * 100, 1) if revenue_at_risk else 0
    return {
        'revenue_at_risk': revenue_at_risk,
        'potentially_recoverable': potentially_recoverable,
        'failed_payments': failed_count,
        'recovery_rate': recovery_rate,
        'demo_mode': True,
    }


def get_analytics(workspace_id=1):
    transactions = get_all_transactions(workspace_id)
    grouped = {}
    for transaction in transactions:
        day = datetime.fromisoformat(transaction['created_at'].replace('Z', '')).strftime('%a')
        bucket = grouped.setdefault(day, {'day': day, 'revenue_at_risk': 0, 'recovered_revenue': 0})
        if transaction['status'] in ('failed', 'pending', 'recoverable'):
            bucket['revenue_at_risk'] += transaction['amount']
        if transaction['status'] in ('Recovery Initiated', 'recovered'):
            bucket['recovered_revenue'] += transaction['amount']
    return {'data': list(grouped.values()) or [{'day': 'Today', 'revenue_at_risk': 0, 'recovered_revenue': 0}]}


def get_customers(workspace_id=1):
    transactions = get_all_transactions(workspace_id)
    customers = {}
    for transaction in transactions:
        customer = customers.setdefault(transaction['customer_name'], {'customer': transaction['customer_name'], 'transactions': []})
        customer['transactions'].append(transaction)
    result = []
    for customer in customers.values():
        rows = customer['transactions']
        successes = max(row['previous_successful_payments'] for row in rows)
        failures = sum(1 for row in rows if row['status'] not in ('recovered',))
        spend = round(sum(row['amount'] for row in rows) * (successes / max(successes + failures, 1)))
        probability = round(sum(row['recovery_score'] or 0 for row in rows) / len(rows))
        segment = 'High Value' if spend >= 5000 else 'Loyal' if successes >= 6 else 'At Risk' if failures >= 2 else 'New' if successes <= 2 else 'Inactive'
        result.append({'customer': customer['customer'], 'total_payments': successes + failures, 'successful_payments': successes, 'failed_payments': failures, 'total_spend': spend, 'average_transaction': round(spend / max(successes, 1)), 'recovery_probability': probability, 'segment': segment, 'transactions': rows})
    return result


def get_audit_events(workspace_id=1):
    conn = get_connection()
    rows = conn.execute('SELECT * FROM audit_events WHERE workspace_id = ? ORDER BY created_at DESC, id DESC', (workspace_id,)).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def add_audit_event(transaction_id, event, strategy=None, confidence=None, guardrail=None, approval=None, outcome=None, workspace_id=1):
    conn = get_connection()
    conn.execute('INSERT INTO audit_events (transaction_id, event, strategy, confidence, guardrail, approval, outcome, workspace_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', (transaction_id, event, strategy, confidence, guardrail, approval, outcome, workspace_id))
    conn.commit()
    conn.close()


def get_derived_metrics(workspace_id=1):
    transactions = get_all_transactions(workspace_id)
    categories = {}
    for transaction in transactions:
        category = transaction['failure_reason'].replace('_', ' ').title()
        bucket = categories.setdefault(category, {'category': category, 'failures': 0, 'revenue_at_risk': 0, 'recovered': 0, 'best_strategy': transaction.get('recommended_action') or 'manual_review'})
        bucket['failures'] += 1
        bucket['revenue_at_risk'] += transaction['amount']
        if transaction['status'] in ('recovered', 'Recovery Initiated'):
            bucket['recovered'] += transaction['amount']
    leakage = [{**item, 'recovery_rate': round(item['recovered'] / item['revenue_at_risk'] * 100, 1) if item['revenue_at_risk'] else 0} for item in categories.values()]
    failed = len(transactions)
    analyzed = sum(1 for transaction in transactions if transaction.get('recovery_score') is not None)
    recoverable = sum(1 for transaction in transactions if (transaction.get('recovery_score') or 0) >= 65)
    initiated = sum(1 for transaction in transactions if transaction['status'] in ('Recovery Initiated', 'recovered'))
    recovered = sum(1 for transaction in transactions if transaction['status'] == 'recovered')
    return {'leakage': leakage, 'funnel': [{'label': 'Failed Payments', 'value': failed}, {'label': 'Analyzed', 'value': analyzed}, {'label': 'Recoverable', 'value': recoverable}, {'label': 'Action Initiated', 'value': initiated}, {'label': 'Recovered', 'value': recovered}], 'approvals': [transaction for transaction in transactions if transaction['status'] in ('recoverable', 'pending') and (transaction.get('recovery_score') or 0) >= 65]}


def get_or_create_demo_workspace():
    conn = get_connection()
    row = conn.execute('SELECT id FROM workspaces WHERE is_demo = 1').fetchone()
    if row:
        workspace_id = row['id']
    else:
        cursor = conn.execute('INSERT INTO workspaces (name, business_type, is_demo) VALUES (?, ?, 1)', ('RecoverAI Demo', 'Digital commerce'))
        workspace_id = cursor.lastrowid
        conn.execute('UPDATE transactions SET workspace_id = ? WHERE workspace_id = 1', (workspace_id,))
    conn.commit()
    conn.close()
    return workspace_id


def create_workspace(name, business_type, currency='INR'):
    conn = get_connection()
    cursor = conn.execute('INSERT INTO workspaces (name, business_type, currency) VALUES (?, ?, ?)', (name, business_type, currency))
    conn.commit()
    workspace_id = cursor.lastrowid
    conn.close()
    return workspace_id


def create_user(email, password_hash, workspace_id):
    conn = get_connection()
    cursor = conn.execute('INSERT INTO users (email, password_hash, workspace_id) VALUES (?, ?, ?)', (email, password_hash, workspace_id))
    conn.commit()
    user_id = cursor.lastrowid
    conn.close()
    return user_id


def get_user(email):
    conn = get_connection()
    row = conn.execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
    conn.close()
    return dict(row) if row else None


def get_workspace(workspace_id):
    conn = get_connection()
    row = conn.execute('SELECT * FROM workspaces WHERE id = ?', (workspace_id,)).fetchone()
    conn.close()
    return dict(row) if row else None


def record_webhook(workspace_id, provider_event_id, event_type, payload):
    conn = get_connection()
    try:
        conn.execute('INSERT INTO webhook_events (workspace_id, provider_event_id, event_type, payload) VALUES (?, ?, ?, ?)', (workspace_id, provider_event_id, event_type, payload))
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        return False
    finally:
        conn.close()


def seed_database():
    sample_transactions = [
        {
            'transaction_id': 'TXN_1001', 'customer_name': 'Customer 001', 'amount': 2499, 'payment_method': 'UPI',
            'failure_reason': 'bank_decline', 'previous_successful_payments': 7, 'previous_failed_payments': 1, 'retry_count': 1,
            'status': 'recoverable', 'recommended_action': 'payment_link', 'recovery_score': 87,
            'reason': 'Returning customer with strong payment history and only one failed attempt.',
            'customer_message': 'We noticed your recent payment could not be completed. Please use the secure payment link to complete your transaction.',
            'next_step': 'Generate a Razorpay Payment Link',
        },
        {
            'transaction_id': 'TXN_1002', 'customer_name': 'Customer 002', 'amount': 5999, 'payment_method': 'Card',
            'failure_reason': 'insufficient_funds', 'previous_successful_payments': 3, 'previous_failed_payments': 2, 'retry_count': 2,
            'status': 'pending', 'recommended_action': 'retry_payment', 'recovery_score': 72,
            'reason': 'Moderate history with multiple retries; a staged retry is the safest choice.',
            'customer_message': 'Your payment was unsuccessful. We can retry the transaction once more using the same secure method.',
            'next_step': 'Retry secure payment once',
        },
        {
            'transaction_id': 'TXN_1003', 'customer_name': 'Customer 003', 'amount': 1299, 'payment_method': 'Card',
            'failure_reason': 'expired_card', 'previous_successful_payments': 5, 'previous_failed_payments': 0, 'retry_count': 1,
            'status': 'recoverable', 'recommended_action': 'update_payment_method', 'recovery_score': 81,
            'reason': 'Card expiry is the main issue and the customer has a healthy history.',
            'customer_message': 'Your card appears expired. Please update your payment method to complete this transaction.',
            'next_step': 'Request updated payment method',
        },
        {
            'transaction_id': 'TXN_1004', 'customer_name': 'Customer 004', 'amount': 499, 'payment_method': 'Wallet',
            'failure_reason': 'network_error', 'previous_successful_payments': 2, 'previous_failed_payments': 0, 'retry_count': 1,
            'status': 'recoverable', 'recommended_action': 'retry_payment', 'recovery_score': 78,
            'reason': 'Low amount and a single network issue make retry viable.',
            'customer_message': 'There was a temporary network issue while processing your payment. Please retry once to complete it securely.',
            'next_step': 'Retry payment after network stabilization',
        },
        {
            'transaction_id': 'TXN_1005', 'customer_name': 'Customer 005', 'amount': 999, 'payment_method': 'UPI',
            'failure_reason': 'authentication_failed', 'previous_successful_payments': 6, 'previous_failed_payments': 1, 'retry_count': 1,
            'status': 'failed', 'recommended_action': 'customer_followup', 'recovery_score': 66,
            'reason': 'The customer has good payment history but there was an authentication challenge.',
            'customer_message': 'We need to verify a recent authentication issue before reprocessing. Please confirm your account details.',
            'next_step': 'Request customer verification',
        },
        {
            'transaction_id': 'TXN_1006', 'customer_name': 'Customer 006', 'amount': 4999, 'payment_method': 'Netbanking',
            'failure_reason': 'payment_timeout', 'previous_successful_payments': 4, 'previous_failed_payments': 2, 'retry_count': 2,
            'status': 'pending', 'recommended_action': 'payment_link', 'recovery_score': 69,
            'reason': 'Timeout issue paired with moderate history suggests a safer payment-link recovery.',
            'customer_message': 'Your payment request timed out. Please use this secure link to complete the transaction without repeating the issue.',
            'next_step': 'Generate fresh payment link',
        },
        {
            'transaction_id': 'TXN_1007', 'customer_name': 'Customer 007', 'amount': 9999, 'payment_method': 'Card',
            'failure_reason': 'insufficient_funds', 'previous_successful_payments': 1, 'previous_failed_payments': 3, 'retry_count': 3,
            'status': 'failed', 'recommended_action': 'manual_review', 'recovery_score': 35,
            'reason': 'Multiple failed attempts and low customer history make this a manual review case.',
            'customer_message': 'We were unable to complete your payment. Our team will review this transaction and contact you if needed.',
            'next_step': 'Escalate for manual review',
        },
        {
            'transaction_id': 'TXN_1008', 'customer_name': 'Customer 008', 'amount': 2499, 'payment_method': 'UPI',
            'failure_reason': 'bank_decline', 'previous_successful_payments': 8, 'previous_failed_payments': 1, 'retry_count': 1,
            'status': 'recoverable', 'recommended_action': 'payment_link', 'recovery_score': 89,
            'reason': 'Strong returning customer with only one decline and a single retry attempt.',
            'customer_message': 'Your bank declined the transaction. Please use the secure payment link below to complete it.',
            'next_step': 'Generate a payment link for immediate retry',
        },
        {
            'transaction_id': 'TXN_1009', 'customer_name': 'Customer 009', 'amount': 1299, 'payment_method': 'Card',
            'failure_reason': 'expired_card', 'previous_successful_payments': 2, 'previous_failed_payments': 1, 'retry_count': 1,
            'status': 'recoverable', 'recommended_action': 'update_payment_method', 'recovery_score': 74,
            'reason': 'Card expiry is fixable and the customer is still relatively active.',
            'customer_message': 'We have detected an expired card on file. Please update your payment details to continue.',
            'next_step': 'Request updated card details',
        },
        {
            'transaction_id': 'TXN_1010', 'customer_name': 'Customer 010', 'amount': 5999, 'payment_method': 'Card',
            'failure_reason': 'authentication_failed', 'previous_successful_payments': 9, 'previous_failed_payments': 0, 'retry_count': 1,
            'status': 'recoverable', 'recommended_action': 'payment_link', 'recovery_score': 83,
            'reason': 'Excellent payment history with only one authentication challenge makes recovery highly likely.',
            'customer_message': 'Verification failed while processing your payment. Please complete the secure payment link to continue.',
            'next_step': 'Generate recovery link and verify customer',
        },
        {
            'transaction_id': 'TXN_1011', 'customer_name': 'Customer 011', 'amount': 499, 'payment_method': 'Wallet',
            'failure_reason': 'network_error', 'previous_successful_payments': 3, 'previous_failed_payments': 0, 'retry_count': 1,
            'status': 'recoverable', 'recommended_action': 'retry_payment', 'recovery_score': 76,
            'reason': 'Low value and a clean payment history make retry the most efficient solution.',
            'customer_message': 'There was a temporary issue with the transaction network. Please retry once using the secure channel.',
            'next_step': 'Retry the same wallet payment',
        },
        {
            'transaction_id': 'TXN_1012', 'customer_name': 'Customer 012', 'amount': 2499, 'payment_method': 'UPI',
            'failure_reason': 'payment_timeout', 'previous_successful_payments': 6, 'previous_failed_payments': 1, 'retry_count': 2,
            'status': 'pending', 'recommended_action': 'payment_link', 'recovery_score': 71,
            'reason': 'The customer has decent history, and a timeout suggests a safer payment link option.',
            'customer_message': 'Your payment request timed out. We can securely complete the transaction through a recovery link.',
            'next_step': 'Generate payment link for retry',
        },
    ]

    conn = get_connection()
    existing = conn.execute('SELECT COUNT(*) FROM transactions').fetchone()[0]
    if existing == 0:
        for transaction in sample_transactions:
            conn.execute(
                '''
                INSERT INTO transactions (
                    transaction_id, customer_name, amount, payment_method, failure_reason,
                    previous_successful_payments, previous_failed_payments, retry_count, status,
                    recommended_action, recovery_score, reason, customer_message, next_step
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''',
                (
                    transaction['transaction_id'],
                    transaction['customer_name'],
                    transaction['amount'],
                    transaction['payment_method'],
                    transaction['failure_reason'],
                    transaction['previous_successful_payments'],
                    transaction['previous_failed_payments'],
                    transaction['retry_count'],
                    transaction['status'],
                    transaction.get('recommended_action'),
                    transaction.get('recovery_score'),
                    transaction.get('reason'),
                    transaction.get('customer_message'),
                    transaction.get('next_step'),
                ),
            )
        conn.commit()
    conn.close()


if __name__ == '__main__':
    init_db()
    seed_database()
    print('Database initialized and seeded.')
