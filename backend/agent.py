import os
import json
import requests

ALLOWED_ACTIONS = {
    'retry_payment',
    'payment_link',
    'update_payment_method',
    'customer_followup',
    'manual_review',
}


def build_fallback_recommendation(transaction):
    amount = float(transaction.get('amount', 0) or 0)
    failure_reason = transaction.get('failure_reason', 'unknown')
    prev_success = int(transaction.get('previous_successful_payments', 0) or 0)
    prev_failed = int(transaction.get('previous_failed_payments', 0) or 0)
    retry_count = int(transaction.get('retry_count', 0) or 0)
    payment_method = transaction.get('payment_method', 'unknown')

    score = 50
    score += min(prev_success * 6, 25)
    score -= min(prev_failed * 5, 20)
    score -= min(retry_count * 7, 15)

    if amount >= 5000:
        score -= 8
    elif amount <= 999:
        score += 5

    if failure_reason in ('network_error', 'payment_timeout'):
        score += 8
    elif failure_reason in ('expired_card', 'authentication_failed'):
        score += 4
    elif failure_reason == 'bank_decline':
        score += 6
    elif failure_reason == 'insufficient_funds':
        score -= 6

    if payment_method == 'UPI':
        score += 6
    elif payment_method == 'Card':
        score += 2

    score = max(0, min(100, int(score)))

    if score >= 80:
        recommended_action = 'payment_link'
    elif score >= 65:
        recommended_action = 'retry_payment'
    elif score >= 50:
        recommended_action = 'update_payment_method'
    elif score >= 35:
        recommended_action = 'customer_followup'
    else:
        recommended_action = 'manual_review'

    if recommended_action not in ALLOWED_ACTIONS:
        recommended_action = 'manual_review'

    reason = (
        'Returning customer with strong payment history and low retry count.'
        if score >= 80 else
        'Moderate customer history with a recoverable failure pattern.'
        if score >= 65 else
        'Payment issue requires a safer remediation path based on method and history.'
        if score >= 50 else
        'Multiple failure signals and weak history make this a cautious intervention case.'
    )

    customer_message = {
        'payment_link': 'We noticed your recent payment could not be completed. You can securely complete your payment using the recovery link below.',
        'retry_payment': 'We were unable to complete your payment. We can retry the transaction once using the same secure method.',
        'update_payment_method': 'Your payment method may need an update before we can complete this transaction.',
        'customer_followup': 'We need a quick verification to complete your payment safely and securely.',
        'manual_review': 'We could not complete this payment automatically. Our team will review the case and follow up with you.'
    }[recommended_action]

    next_step = {
        'payment_link': 'Generate a Razorpay Payment Link',
        'retry_payment': 'Retry secure payment once',
        'update_payment_method': 'Request updated payment method',
        'customer_followup': 'Request customer verification',
        'manual_review': 'Escalate for manual review',
    }[recommended_action]

    return {
        'recovery_score': score,
        'recommended_action': recommended_action,
        'reason': reason,
        'customer_message': customer_message,
        'next_step': next_step,
    }


def call_llm(transaction):
    provider = os.getenv('AI_PROVIDER', 'fallback').lower()
    if provider == 'fallback':
        return build_fallback_recommendation(transaction)

    if provider == 'openai' and os.getenv('OPENAI_API_KEY'):
        try:
            payload = {
                'model': 'gpt-4o-mini',
                'messages': [
                    {'role': 'system', 'content': 'Return only valid JSON with fields recovery_score, recommended_action, reason, customer_message, next_step. recommended_action must be one of retry_payment, payment_link, update_payment_method, customer_followup, manual_review.'},
                    {'role': 'user', 'content': json.dumps(transaction)}
                ],
                'response_format': {'type': 'json_object'}
            }
            headers = {'Authorization': f"Bearer {os.getenv('OPENAI_API_KEY')}", 'Content-Type': 'application/json'}
            resp = requests.post('https://api.openai.com/v1/chat/completions', headers=headers, json=payload, timeout=20)
            resp.raise_for_status()
            content = resp.json()['choices'][0]['message']['content']
            data = json.loads(content)
            if data.get('recommended_action') not in ALLOWED_ACTIONS:
                raise ValueError('Unsafe action')
            return {
                'recovery_score': int(data.get('recovery_score', 50)),
                'recommended_action': data['recommended_action'],
                'reason': data.get('reason', 'Based on transaction history risk assessment.'),
                'customer_message': data.get('customer_message', 'Please use the secure recovery link to complete your payment.'),
                'next_step': data.get('next_step', 'Generate a recovery action'),
            }
        except Exception:
            pass

    if provider == 'gemini' and os.getenv('GEMINI_API_KEY'):
        try:
            payload = {
                'contents': [{
                    'parts': [{
                        'text': f"Return only valid JSON with keys recovery_score, recommended_action, reason, customer_message, next_step. recommended_action must be one of retry_payment, payment_link, update_payment_method, customer_followup, manual_review. Transaction: {json.dumps(transaction)}"
                    }]
                }]
            }
            headers = {'Content-Type': 'application/json'}
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={os.getenv('GEMINI_API_KEY')}"
            resp = requests.post(url, headers=headers, json=payload, timeout=20)
            resp.raise_for_status()
            text = resp.json()['candidates'][0]['content']['parts'][0]['text']
            json_text = text.strip()
            if json_text.startswith('```'):
                json_text = json_text.strip('`').replace('json\n', '').replace('json', '').strip()
            data = json.loads(json_text)
            if data.get('recommended_action') not in ALLOWED_ACTIONS:
                raise ValueError('Unsafe action')
            return {
                'recovery_score': int(data.get('recovery_score', 50)),
                'recommended_action': data['recommended_action'],
                'reason': data.get('reason', 'Based on transaction history risk assessment.'),
                'customer_message': data.get('customer_message', 'Please use the secure recovery link to complete your payment.'),
                'next_step': data.get('next_step', 'Generate a recovery action'),
            }
        except Exception:
            pass

    return build_fallback_recommendation(transaction)


def analyze_transaction(transaction):
    result = call_llm(transaction)
    score = int(result.get('recovery_score', 50))
    amount = float(transaction.get('amount', 0) or 0)
    prev_success = int(transaction.get('previous_successful_payments', 0) or 0)
    retry_count = int(transaction.get('retry_count', 0) or 0)
    failure_reason = transaction.get('failure_reason', '')
    factors = {'positive': [], 'negative': []}
    if transaction.get('previous_successful_payments', 0): factors['positive'].append(f"+ {transaction['previous_successful_payments']} previous successful payments")
    if transaction.get('previous_successful_payments', 0) >= 2: factors['positive'].append('+ Returning customer')
    if transaction.get('retry_count', 0) <= 1: factors['positive'].append('+ Only 1 failed attempt')
    if amount < 5000: factors['positive'].append('+ Moderate transaction value')
    if failure_reason: factors['negative'].append(f"- {failure_reason.replace('_', ' ').title()}")
    strategies = []
    strategy_offsets = {'payment_link': 0, 'retry_payment': -12, 'update_payment_method': -5, 'customer_followup': -8, 'manual_review': -20}
    for action, offset in strategy_offsets.items():
        probability = max(5, min(98, score + offset))
        strategies.append({'action': action, 'probability': probability, 'expected_recovery': round(amount * probability / 100), 'risk': 'Low' if action in ('payment_link', 'customer_followup') else 'High' if action == 'manual_review' else 'Medium', 'reason': 'Best balance of recovery likelihood and customer friction.' if action == result.get('recommended_action') else 'Alternative path evaluated against transaction context.'})
    recommended_strategy = result.get('recommended_action', 'manual_review')
    confidence = max(0, min(100, round(score - min(retry_count * 3, 15) + (8 if prev_success >= 5 else 0))))
    risk_level = 'high' if amount >= 50000 or confidence < 70 or retry_count >= 3 else 'medium' if score < 80 else 'low'
    return {
        'recovery_score': score,
        'recommended_action': recommended_strategy,
        'recommended_strategy': recommended_strategy,
        'confidence': confidence,
        'risk_level': risk_level,
        'expected_recovery': round(amount * score / 100),
        'reason': result.get('reason', 'Based on payment history and failure context.'),
        'reasoning': result.get('reason', 'Based on payment history and failure context.'),
        'customer_message': result.get('customer_message', 'Please use the secure recovery link to complete your payment.'),
        'next_step': result.get('next_step', 'Generate a recovery action'),
        'guardrail': 'Human approval required for high-value or sensitive actions.' if amount >= 50000 or confidence < 70 or retry_count >= 3 else 'Guardrail passed. Action can proceed.',
        'guardrail_result': 'Human approval required for high-value or sensitive actions.' if amount >= 50000 or confidence < 70 or retry_count >= 3 else 'Guardrail passed. Action can proceed.',
        'positive_factors': factors['positive'],
        'negative_factors': factors['negative'],
        'strategies': strategies,
    }
