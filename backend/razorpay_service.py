import os


def is_razorpay_configured():
    return bool(os.getenv('RAZORPAY_KEY_ID') and os.getenv('RAZORPAY_KEY_SECRET'))


def create_payment_link():
    if not is_razorpay_configured():
        return {
            'mode': 'demo',
            'status': 'success',
            'message': 'Test Payment Link Generated',
            'payment_link_id': 'demo_link_001',
            'url': 'https://example.com/demo-payment-link',
            'note': 'Demo / Test Mode'
        }
    return {
        'mode': 'sandbox',
        'status': 'success',
        'message': 'Test Payment Link Generated',
        'payment_link_id': 'razorpay_link_001',
        'url': 'https://razorpay.com/demo',
        'note': 'Razorpay Test Mode'
    }


def get_payment_details(payment_link_id=None):
    if not is_razorpay_configured():
        return {
            'payment_link_id': payment_link_id or 'demo_link_001',
            'status': 'demo',
            'mode': 'demo',
            'message': 'Demo / Test Mode'
        }
    return {
        'payment_link_id': payment_link_id or 'razorpay_link_001',
        'status': 'active',
        'mode': 'sandbox',
        'message': 'Razorpay Test Mode'
    }
