# RecoverAI

## Autonomous AI Revenue Recovery Platform

RecoverAI is a fast MVP built for the Razorpay Internship 2026 Track 3: AI Revenue Recovery. It helps merchants identify failed payments, analyze customer behavior, score the probability of recovery, and suggest the best recovery action without exposing sensitive financial information or performing unsafe automated actions.

## Problem

Failed payments create revenue leakage. Many merchants simply surface a generic payment error, but they do not intelligently decide the right recovery step. This results in lost sales, poor customer experience, and missed revenue opportunities.

## Solution

RecoverAI analyzes transaction context such as amount, failure reason, payment method, retry count, and prior payment behavior. It calculates a recovery score and recommends a safe, bank-appropriate action such as a payment link, retry, method update, or follow-up.

## Business Flow

```text
Payment Event
      ↓
Transaction Intelligence
      ↓
AI Recovery Agent
      ↓
Recovery Score
      ↓
Decision Engine
      ↓
Recovery Action
      ↓
Analytics
```

## Implemented

- Fintech-style dashboard with KPI cards and charts
- SQLite-backed transaction database
- Deterministic AI scoring engine with safe fallback logic
- Recovery suggestions limited to approved actions
- Mock Razorpay-compatible payment link generation
- Explainable AI scores with positive and negative factors
- Five-strategy comparison with expected recovery and risk
- Server-side action allowlist and human approval guardrail
- Customer intelligence, leakage analysis, recovery funnel, and audit trail
- Demo/Test Mode with mock Razorpay-compatible payment links
- Global transaction search with `Ctrl + K`
- API error handling and derived metrics from the SQLite dataset

The current seed contains 12 demo failed-payment transactions. Dashboard, customers,
analytics, funnel, and audit values are derived from this same database.

## Future Work

- Add scenario presets and a richer notification center
- Add explicit approval workflow roles and authentication
- Integrate Razorpay sandbox APIs instead of the mock payment-link service
- Add pagination and a production WSGI server for larger datasets

## Architecture

- Frontend: React + Vite + Tailwind CSS + Recharts
- Backend: Python + Flask + Flask-CORS + SQLite
- AI Layer: Configurable LLM provider with deterministic local fallback
- Payment Layer: Razorpay-compatible service with test/mock mode

## Tech Stack

- React
- Vite
- Tailwind CSS
- Lucide React
- Recharts
- Python
- Flask
- Flask-CORS
- SQLite

## AI Workflow

The recovery engine evaluates factors such as:

- transaction amount
- failure reason
- previous successful payments
- previous failed payments
- retry count
- payment method
- customer history strength

It outputs a structured response as JSON with:

- recovery_score
- recommended_action
- reason
- customer_message
- next_step
- recommended_strategy
- confidence
- risk_level
- expected_recovery
- guardrail_result

For a production-ready environment, the app can use an LLM when an API key is configured. If no API key is present, it falls back to deterministic logic so the demo remains fully functional at all times.

## Recovery Scoring

The algorithm uses a weighted heuristic:

- returning customer with strong history increases recovery probability
- multiple retries and suspicious patterns reduce the score
- higher amount transactions can reduce probability slightly
- payment method and failure type are also considered

The final score is clamped between 0 and 100.

## Guardrails and Approval

The AI is restricted to the approved action set:

- retry_payment
- payment_link
- update_payment_method
- customer_followup
- manual_review

It cannot:

- transfer money
- refund money automatically
- access real financial data
- perform arbitrary API calls
- execute unrestricted code

Sensitive financial actions require human approval. The server rejects unsupported
strategies and blocks execution when the amount is at least INR 50,000, confidence
is below 70%, or retry count is at least 3. Approved and rejected decisions are
written to the audit trail.

## Razorpay Integration

The backend includes a Razorpay-compatible service layer in `backend/razorpay_service.py`.

Environment variables:

- RAZORPAY_KEY_ID
- RAZORPAY_KEY_SECRET

If these are missing, the app automatically runs in mock/test mode and clearly marks the UI as Demo / Test Mode. No real financial transaction is created.

## Installation

### Backend

```bash
cd recover-ai/backend
python -m venv .venv
source .venv/bin/activate  # Linux/macOS
# On Windows PowerShell:
# .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

### Frontend

```bash
cd recover-ai/frontend
npm install
npm run dev -- --host 0.0.0.0
```

## Deploy to Vercel

This repository is configured as a Vercel monorepo deployment. Import the repository in Vercel with the repository root as the project root; `vercel.json` builds the Vite frontend and routes `/api/*` to the Flask function.

Set these Vercel environment variables when needed:

- `SECRET_KEY` - a long random value
- `FRONTEND_ORIGIN` - the deployed frontend URL, for example `https://your-project.vercel.app`
- `AI_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` as applicable

The Vercel deployment uses SQLite in `/tmp`, which is temporary and may be reset between function instances. It is suitable for the seeded demo only. Use an external database and update `backend/database.py` before using persistent merchant data in production.

### Deploy the Backend on Render

Deploy the backend as a separate Render Web Service. The included `render.yaml` uses Gunicorn, sets `/health` as the health check, and deploys from `backend/`.

After the Render service is live, copy its URL and set this Vercel environment variable:

```env
VITE_API_BASE_URL=https://your-render-service.onrender.com/api
```

Set this Render environment variable to the Vercel URL:

```env
FRONTEND_ORIGIN=https://your-project.vercel.app
```

The Render Blueprint also enables secure cross-site Flask sessions for the Vercel frontend.

Render also uses an ephemeral filesystem by default. Add a persistent disk mounted at `/var/data` and set `DB_PATH=/var/data/recoverai.db` if you need SQLite data to survive restarts. For production scale, use a managed PostgreSQL database instead.

## How to Use RecoverAI

RecoverAI is a revenue recovery workspace for online merchants. It identifies failed payments, estimates how likely each payment is to be recovered, recommends a safe strategy, and records the decision. The product UI includes a Getting Started guide and a Help & Guide page for first-time users.

### Demo Mode

Demo Mode is a safe Demo/Test Environment using seeded transactions. Recovery actions are simulated; no real customer money is moved.

1. Start the backend with `python app.py` from `recover-ai/backend`.
2. Start the frontend with `npm run dev -- --host 0.0.0.0` from `recover-ai/frontend`.
3. Open the local frontend URL, usually `http://localhost:5173`.
4. Select **Start Demo** or **Launch Interactive Demo**.
5. Open **Dashboard** and review Revenue at Risk.
6. Open **Transactions** and select a failed transaction.
7. Run **AI Recovery Analysis**.
8. Review the Recovery Score, Confidence, Recommended Strategy, Reasoning, Risk, and Guardrail result.
9. Approve or reject the action when merchant approval is required.
10. Execute the simulated recovery action.
11. Review the recovery outcome in the dashboard, Audit Trail, and Analytics.

### Merchant Mode

1. Select **Create merchant account** and sign up.
2. Enter the new workspace.
3. Configure recovery strategies and financial limits in **Guardrails**.
4. Connect a test payment provider or send test webhook events.
5. Analyze failed payments from **Transactions**.
6. Create and manage targeted **Recovery Campaigns**.
7. Review actions in **Approvals** when explicit approval is required.
8. Monitor recovery outcomes in **Analytics** and decisions in **Audit**.

Merchant Mode currently uses the local SQLite workspace and mock/test payment service unless provider credentials are configured. A future production integration will replace the simulated payment action with a provider sandbox or approved live workflow.

## Environment Variables

Create a `.env` file inside `backend/` based on `.env.example`.

```env
AI_PROVIDER=fallback
OPENAI_API_KEY=
GEMINI_API_KEY=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
FLASK_ENV=development
```

## Demo Instructions

1. Start the backend.
2. Start the frontend.
3. Open the dashboard.
4. Click `Run Recovery Demo`.
5. Observe the failed payment detection, customer analysis, score calculation, recommended action, and recovery initiation flow.
6. Click `Run AI Recovery` on a specific transaction to test the manual analysis flow.

## API Structure

- `GET /api/dashboard`
- `GET /api/transactions`
- `POST /api/analyze`
- `POST /api/recovery-action`
- `POST /api/recovery-action/reject`
- `GET /api/customers`
- `GET /api/analytics`
- `GET /api/metrics`
- `GET /api/audit`
- `GET /health`

## Portfolio Architecture

```text
Payment Event
      -> Transaction Analysis
      -> Customer Intelligence
      -> AI Recovery Prediction
      -> Strategy Selection
      -> Guardrail Engine
      -> Human Approval
      -> Recovery Action
      -> Audit Trail
      -> Analytics
```

## Security Considerations

- `.env`, the local SQLite database, virtual environments, and build output are ignored by Git.
- Provider and Razorpay secrets stay in the backend environment and are never sent to the frontend.
- Recovery actions are limited to a fixed allowlist and high-risk actions require approval.
- This is a demo application without authentication; it is not a production banking system.

## Screenshots

Run the frontend locally to view the live dashboard and portfolio UI.

## Future Work

Scenario presets, notifications, forecast views, authentication/roles, audit filters,
pagination, and real Razorpay sandbox calls are intentionally future work.

## Notes

This is an internship/hackathon MVP, not a production banking system. The goal is to prove capability, user experience, and business value in a realistic demo environment.
