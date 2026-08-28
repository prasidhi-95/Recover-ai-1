import { useEffect, useMemo, useState } from 'react';
import { Bell, BookOpen, Check, CheckCircle2, ChevronRight, CircleHelp, Info, Search, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  analyzeTransaction,
  createCampaign,
  createRecoveryAction,
  fetchAnalytics,
  fetchAudit,
  fetchCampaigns,
  fetchCustomers,
  fetchDashboard,
  fetchGuardrails,
  fetchMetrics,
  fetchNotifications,
  fetchSimulation,
  fetchStrategyAnalytics,
  fetchTransactions,
  fetchWebhookActivity,
  getCurrentUser,
  login,
  signup,
  loginDemo,
  logout,
  rejectRecoveryAction,
  saveGuardrails,
  updateCampaignStatus,
} from './api';
import StatCard from './components/StatCard';
import RevenueChart from './components/RevenueChart';
import TransactionTable from './components/TransactionTable';

const nav = ['Dashboard', 'Transactions', 'AI Agent', 'Customers', 'Analytics', 'Campaigns', 'Guardrails', 'Approvals', 'Audit', 'Webhooks', 'Notifications', 'Help & Guide'];
const steps = ['Payment failure detected', 'Transaction classified', 'Customer history analyzed', 'Recovery probability calculated', 'Strategies evaluated', 'Guardrail check', 'Action selected', 'Recovery initiated', 'Outcome recorded'];
const pageDescriptions = {
  Dashboard: 'Monitor failed payments, revenue at risk, recovery opportunities, and overall recovery performance.',
  Transactions: 'Review failed payments and inspect individual recovery opportunities.',
  'AI Agent': 'Analyze payment and customer context to generate a recovery recommendation.',
  Customers: 'Understand customer payment history and recovery behavior.',
  Analytics: 'Measure recovery performance across strategies, customers, and failure types.',
  Campaigns: 'Create targeted campaigns to recover groups of failed payments.',
  Guardrails: 'Configure recovery strategies and financial safety limits.',
  Approvals: 'Review recovery actions that require explicit merchant approval.',
  Audit: 'Track decisions, recovery actions, approvals, and system events.',
  Webhooks: 'Monitor payment events received from connected providers.',
  Notifications: 'Review alerts about recovery opportunities and system activity.',
};
const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
const title = (value) => String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

function Panel({ heading, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">{heading}</h2>
      {children}
    </section>
  );
}

function PageIntro({ page, icon: Icon = Info }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 rounded-lg bg-cyan-400/10 p-2 text-cyan-300"><Icon size={18} /></span>
      <div>
        <h1 className="text-2xl font-bold text-white">{page}</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-400">{pageDescriptions[page]}</p>
      </div>
    </div>
  );
}

const gettingStartedSteps = [
  ['Create or enter your workspace.', 'Use Demo Mode for instant access, or create a merchant account.'],
  ['Review failed payments and revenue at risk.', 'The Dashboard surfaces the opportunities most likely to recover.'],
  ['Open a transaction.', 'Inspect the customer history, failure reason, amount, and payment method.'],
  ['Run AI Recovery Analysis.', 'The agent scores the opportunity and compares recovery strategies.'],
  ['Review the recommendation.', 'Check score, confidence, strategy, reasoning, risk, and the guardrail result.'],
  ['Approve or reject when required.', 'Higher-value or lower-confidence actions stay under merchant control.'],
  ['Run the simulated recovery.', 'Demo/Test Mode creates a safe simulated outcome with no real money movement.'],
  ['Review Audit Trail and Analytics.', 'Track the decision, outcome, recovery rate, and strategy performance.'],
  ['Create or manage Recovery Campaigns.', 'Target groups of failed payments with controlled strategies and limits.'],
];

function GettingStarted({ onDemo, onView, compact = false }) {
  const visibleSteps = compact ? gettingStartedSteps.slice(0, 4) : gettingStartedSteps;
  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-slate-900/70 p-5 shadow-soft">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">First-time user guide</p>
          <h2 className="mt-1 text-xl font-bold text-white">Getting Started with RecoverAI</h2>
          <p className="mt-1 text-sm text-slate-400">Follow the recovery workflow from a failed payment to a measured outcome.</p>
        </div>
        {onDemo && <button onClick={onDemo} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950"><Sparkles size={16} /> Start Demo</button>}
      </div>
      <div className={`mt-5 grid gap-3 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-4'}`}>
        {visibleSteps.map(([heading, detail], index) => (
          <div key={heading} className="flex gap-3 rounded-xl border border-slate-700 bg-slate-800/70 p-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-xs font-bold text-slate-950">{index + 1}</span>
            <div><strong className="block text-sm text-white">{heading}</strong><span className="mt-1 block text-xs leading-5 text-slate-400">{detail}</span></div>
          </div>
        ))}
      </div>
      {compact && <button onClick={() => onView?.('Help & Guide')} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cyan-300">View the complete guide <ChevronRight size={15} /></button>}
    </section>
  );
}

function HowItWorks() {
  const items = [
    ['Detect', 'Identify failed payment events.'], ['Understand', 'Analyze customer and transaction context.'], ['Predict', 'Calculate recovery probability.'], ['Decide', 'Recommend the safest recovery strategy.'], ['Approve', 'Apply guardrails and human approval when required.'], ['Recover', 'Execute the workflow in the appropriate environment.'], ['Learn', 'Track outcomes through analytics and audit history.'],
  ];
  return <Panel heading="How RecoverAI works"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.map(([heading, detail], index) => <div key={heading} className="rounded-xl border border-slate-700 bg-slate-900/50 p-4"><div className="text-xs font-bold text-cyan-300">0{index + 1}</div><strong className="mt-2 block text-white">{heading}</strong><p className="mt-1 text-sm text-slate-400">{detail}</p></div>)}</div></Panel>;
}

function AgentPage({ transactions, audit }) {
  return (
    <div className="space-y-6">
      <PageIntro page="AI Agent" icon={Sparkles} />
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard label="AI Agent" value="Online" accent="bg-emerald-500" helper="Guardrails active" />
        <StatCard label="Transactions Analyzed" value={transactions.length} accent="bg-blue-500" helper="Shared dataset" />
        <StatCard label="Actions Initiated" value={transactions.filter((item) => item.status === 'Recovery Initiated').length} accent="bg-amber-500" helper="Approval-aware" />
        <StatCard label="Revenue Recovered" value={money(transactions.filter((item) => item.status === 'recovered').reduce((sum, item) => sum + item.amount, 0))} accent="bg-emerald-500" helper="Recorded outcomes" />
      </div>

      <Panel heading="Live agent activity">
        <div className="space-y-1">
          {steps.map((step, index) => (
            <div key={step} className="flex items-center gap-3 border-l-2 border-blue-200 py-2 pl-4 text-sm text-slate-700">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{index + 1}</span>
              <span>{step}</span>
              {index < audit.length && <Check size={15} className="ml-auto text-emerald-600" />}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function CustomersPage({ customers, onSelect }) {
  return (
    <div className="space-y-6"><PageIntro page="Customers" /><Panel heading="Customer intelligence">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs uppercase text-slate-500">
              <th className="px-3 py-3">Customer</th>
              <th className="px-3 py-3">Payments</th>
              <th className="px-3 py-3">Spend</th>
              <th className="px-3 py-3">Recovery probability</th>
              <th className="px-3 py-3">Segment</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={customer.customer} onClick={() => onSelect(customer.transactions[0])} className="cursor-pointer border-b hover:bg-slate-50">
                <td className="px-3 py-4 font-medium text-slate-900">{customer.customer}</td>
                <td className="px-3 py-4 text-slate-700">{customer.successful_payments} successful / {customer.failed_payments} failed</td>
                <td className="px-3 py-4 text-slate-700">{money(customer.total_spend)}</td>
                <td className="px-3 py-4 font-semibold text-blue-700">{customer.recovery_probability}%</td>
                <td className="px-3 py-4">
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{customer.segment}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel></div>
  );
}

function AnalyticsPage({ analytics, metrics, strategyAnalytics }) {
  return (
    <div className="space-y-6">
      <PageIntro page="Analytics" />
      <RevenueChart data={analytics.data || []} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel heading="Revenue leakage">
          <div className="space-y-3">
            {(metrics.leakage || []).map((item) => (
              <div key={item.category} className="grid grid-cols-[1fr_auto_auto] gap-3 border-b border-slate-100 pb-3 text-sm">
                <span className="font-medium text-slate-700">{item.category}</span>
                <span className="text-slate-600">{item.failures} / {money(item.revenue_at_risk)}</span>
                <span className="font-semibold text-emerald-700">{item.recovery_rate}%</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel heading="Recovery funnel">
          <div className="space-y-2">
            {(metrics.funnel || []).map((item, index) => (
              <div key={item.label} className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-slate-700">
                <span>{item.label}</span>
                <strong className="text-blue-700">{item.value}</strong>
                {index < metrics.funnel.length - 1 && <ChevronRight size={15} className="text-slate-400" />}
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel heading="Recovery strategy analytics">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b text-xs uppercase text-slate-500">
                <th className="px-3 py-3">Strategy</th>
                <th className="px-3 py-3">Attempts</th>
                <th className="px-3 py-3">Recovered</th>
                <th className="px-3 py-3">Recovery rate</th>
              </tr>
            </thead>
            <tbody>
              {(strategyAnalytics || []).map((item) => (
                <tr key={item.strategy} className="border-b">
                  <td className="px-3 py-3 font-medium text-slate-900">{title(item.strategy)}</td>
                  <td className="px-3 py-3 text-slate-700">{item.attempts}</td>
                  <td className="px-3 py-3 text-slate-700">{money(item.recovered)}</td>
                  <td className="px-3 py-3 font-semibold text-emerald-700">{item.recovery_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function ApprovalPage({ transactions, onSelect, onReject }) {
  const queue = transactions.filter((item) => item.status === 'recoverable' || item.status === 'pending');
  return (
    <Panel heading="Human approval center">
      <div className="space-y-3">
        {queue.length ? queue.map((item) => (
          <div key={item.transaction_id} className="grid gap-3 rounded-xl border border-slate-200 p-4 md:grid-cols-[1fr_auto_auto_auto]">
            <div>
              <p className="font-semibold text-slate-900">{item.transaction_id} · {item.customer_name}</p>
              <p className="text-sm text-slate-500">{money(item.amount)} · {title(item.recommended_action)}</p>
            </div>
            <span className="self-center text-sm font-semibold text-blue-700">{item.recovery_score}% confidence</span>
            <button onClick={() => onSelect(item)} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Review</button>
            <button onClick={() => onReject(item)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700">Reject</button>
          </div>
        )) : <p className="text-sm text-slate-500">No recovery actions require approval.</p>}
      </div>
    </Panel>
  );
}

function CampaignsPage({ campaigns, metrics, onCreate, onStatusChange }) {
  const [form, setForm] = useState({
    name: 'High Value Card Recovery',
    target_failure_type: 'bank_decline',
    customer_segment: 'High Value',
    min_amount: '2000',
    max_amount: '25000',
    recovery_strategy: 'payment_link',
    max_retry_count: '2',
    approval_required: true,
    status: 'draft',
    start_date: '',
    end_date: '',
  });

  const submit = (event) => {
    event.preventDefault();
    onCreate({
      ...form,
      min_amount: Number(form.min_amount || 0),
      max_amount: Number(form.max_amount || 0),
      max_retry_count: Number(form.max_retry_count || 2),
      approval_required: Boolean(form.approval_required),
    });
  };

  return (
    <div className="space-y-6">
      <PageIntro page="Campaigns" />
      <Panel heading="Recovery campaigns">
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Campaign name" className="rounded-lg border border-slate-200 p-3 text-sm" />
          <select value={form.target_failure_type} onChange={(e) => setForm({ ...form, target_failure_type: e.target.value })} className="rounded-lg border border-slate-200 p-3 text-sm">
            <option value="bank_decline">Bank decline</option>
            <option value="insufficient_funds">Insufficient funds</option>
            <option value="expired_card">Expired card</option>
            <option value="authentication_failed">Authentication failed</option>
            <option value="network_error">Network error</option>
            <option value="payment_timeout">Payment timeout</option>
          </select>
          <select value={form.customer_segment} onChange={(e) => setForm({ ...form, customer_segment: e.target.value })} className="rounded-lg border border-slate-200 p-3 text-sm">
            <option>High Value</option>
            <option>Loyal</option>
            <option>At Risk</option>
            <option>New</option>
          </select>
          <select value={form.recovery_strategy} onChange={(e) => setForm({ ...form, recovery_strategy: e.target.value })} className="rounded-lg border border-slate-200 p-3 text-sm">
            <option value="payment_link">Payment Link</option>
            <option value="retry_payment">Retry Payment</option>
            <option value="update_payment_method">Update Payment Method</option>
            <option value="customer_followup">Customer Followup</option>
            <option value="manual_review">Manual Review</option>
          </select>
          <input type="number" value={form.min_amount} onChange={(e) => setForm({ ...form, min_amount: e.target.value })} placeholder="Min amount" className="rounded-lg border border-slate-200 p-3 text-sm" />
          <input type="number" value={form.max_amount} onChange={(e) => setForm({ ...form, max_amount: e.target.value })} placeholder="Max amount" className="rounded-lg border border-slate-200 p-3 text-sm" />
          <input type="number" value={form.max_retry_count} onChange={(e) => setForm({ ...form, max_retry_count: e.target.value })} placeholder="Max retry count" className="rounded-lg border border-slate-200 p-3 text-sm" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-lg border border-slate-200 p-3 text-sm">
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="completed">Completed</option>
          </select>
          <input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} className="rounded-lg border border-slate-200 p-3 text-sm" />
          <input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} className="rounded-lg border border-slate-200 p-3 text-sm" />
          <label className="flex items-center gap-2 text-sm text-slate-700 md:col-span-2">
            <input type="checkbox" checked={form.approval_required} onChange={(e) => setForm({ ...form, approval_required: e.target.checked })} />
            Approval required before execution
          </label>
          <button type="submit" className="rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white md:col-span-2">Create campaign</button>
        </form>
      </Panel>

      <Panel heading="Campaign performance">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(metrics || []).map((metric) => (
            <div key={metric.campaign_id || metric.name} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-slate-900">{metric.name}</strong>
                <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-semibold uppercase text-blue-700">{metric.status}</span>
              </div>
              <div className="mt-3 space-y-2 text-sm text-slate-600">
                <div className="flex justify-between"><span>Customers targeted</span><strong>{metric.customers_targeted}</strong></div>
                <div className="flex justify-between"><span>Transactions targeted</span><strong>{metric.transactions_targeted}</strong></div>
                <div className="flex justify-between"><span>Revenue at risk</span><strong>{money(metric.revenue_at_risk)}</strong></div>
                <div className="flex justify-between"><span>Potentially recoverable</span><strong>{money(metric.potentially_recoverable)}</strong></div>
                <div className="flex justify-between"><span>Recovered revenue</span><strong>{money(metric.recovered_revenue)}</strong></div>
                <div className="flex justify-between"><span>Recovery rate</span><strong>{metric.recovery_rate}%</strong></div>
              </div>

              <div className="mt-3 flex gap-2">
                <button onClick={() => onStatusChange(metric.campaign_id, 'active')} className="rounded border border-slate-200 px-2 py-1 text-xs">Activate</button>
                <button onClick={() => onStatusChange(metric.campaign_id, 'paused')} className="rounded border border-slate-200 px-2 py-1 text-xs">Pause</button>
                <button onClick={() => onStatusChange(metric.campaign_id, 'completed')} className="rounded border border-slate-200 px-2 py-1 text-xs">Complete</button>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

function SimulationPage({ simulation }) {
  return (
    <Panel heading="Recovery simulator">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
        <div className="mb-2 text-xs font-semibold uppercase tracking-[0.2em]">SIMULATION</div>
        <div className="text-sm font-semibold">NO REAL PAYMENT PROCESSED</div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        <StatCard label="Transactions analyzed" value={simulation.transactions_analyzed || 0} accent="bg-blue-500" helper="Recovered from failed payments" />
        <StatCard label="Revenue at risk" value={money(simulation.revenue_at_risk || 0)} accent="bg-amber-500" helper="Simulated exposure" />
        <StatCard label="Potential recovery" value={money(simulation.potential_recovery || 0)} accent="bg-emerald-500" helper="Expected recoverable amount" />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="text-sm text-slate-500">Expected recovery rate</div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{simulation.expected_recovery_rate || 0}%</div>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="text-sm text-slate-500">High confidence opportunities</div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{simulation.high_confidence_opportunities || 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="text-sm text-slate-500">Manual approvals required</div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{simulation.manual_approvals_required || 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="text-sm text-slate-500">Blocked by guardrails</div>
          <div className="mt-2 text-3xl font-bold text-slate-900">{simulation.blocked_by_guardrails || 0}</div>
        </div>
      </div>
    </Panel>
  );
}

function GuardrailsPage({ guardrails, onSave }) {
  const [form, setForm] = useState({
    max_automatic_amount: 10000,
    max_retry_attempts: 2,
    min_confidence: 75,
    approval_above_amount: 25000,
    allowed_strategies: ['payment_link', 'retry_payment', 'update_payment_method', 'customer_followup', 'manual_review'],
  });

  useEffect(() => {
    if (guardrails) {
      setForm({
        max_automatic_amount: guardrails.max_automatic_amount ?? 10000,
        max_retry_attempts: guardrails.max_retry_attempts ?? 2,
        min_confidence: guardrails.min_confidence ?? 75,
        approval_above_amount: guardrails.approval_above_amount ?? 25000,
        allowed_strategies: guardrails.allowed_strategies || ['payment_link', 'retry_payment', 'update_payment_method', 'customer_followup', 'manual_review'],
      });
    }
  }, [guardrails]);

  const toggleStrategy = (strategy) => {
    setForm((current) => ({
      ...current,
      allowed_strategies: current.allowed_strategies.includes(strategy)
        ? current.allowed_strategies.filter((item) => item !== strategy)
        : [...current.allowed_strategies, strategy],
    }));
  };

  return (
    <div className="space-y-6"><PageIntro page="Guardrails" icon={ShieldCheck} /><Panel heading="Merchant settings · Recovery guardrails">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <label className="block text-sm font-medium text-slate-700">
            Maximum automatic recovery amount
            <input type="number" value={form.max_automatic_amount} onChange={(e) => setForm({ ...form, max_automatic_amount: Number(e.target.value) })} className="mt-2 w-full rounded-lg border border-slate-200 p-3" />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Maximum retry attempts
            <input type="number" value={form.max_retry_attempts} onChange={(e) => setForm({ ...form, max_retry_attempts: Number(e.target.value) })} className="mt-2 w-full rounded-lg border border-slate-200 p-3" />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Minimum AI confidence
            <input type="number" value={form.min_confidence} onChange={(e) => setForm({ ...form, min_confidence: Number(e.target.value) })} className="mt-2 w-full rounded-lg border border-slate-200 p-3" />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Require approval above amount
            <input type="number" value={form.approval_above_amount} onChange={(e) => setForm({ ...form, approval_above_amount: Number(e.target.value) })} className="mt-2 w-full rounded-lg border border-slate-200 p-3" />
          </label>
        </div>

        <div>
          <div className="mb-3 text-sm font-semibold text-slate-700">Allowed recovery strategies</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {['payment_link', 'retry_payment', 'update_payment_method', 'customer_followup', 'manual_review'].map((strategy) => (
              <label key={strategy} className="flex items-center gap-2 rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
                <input type="checkbox" checked={form.allowed_strategies.includes(strategy)} onChange={() => toggleStrategy(strategy)} />
                {title(strategy)}
              </label>
            ))}
          </div>

          <button onClick={() => onSave(form)} className="mt-6 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white">Save guardrails</button>
        </div>
      </div>
    </Panel></div>
  );
}

function NotificationCenter({ notifications }) {
  return (
    <Panel heading="Notification center">
      <div className="space-y-3">
        {(notifications || []).map((item) => (
          <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex justify-between gap-2">
              <strong className="text-slate-900">{item.title}</strong>
              <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] uppercase tracking-wide text-blue-700">{item.type}</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{item.message}</p>
            <div className="mt-2 text-xs text-slate-500">{new Date(item.created_at).toLocaleString()}</div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function WebhookPage({ events }) {
  return (
    <Panel heading="Webhook activity">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="border-b text-xs uppercase text-slate-500">
              <th className="px-3 py-3">Event ID</th>
              <th className="px-3 py-3">Type</th>
              <th className="px-3 py-3">Received</th>
              <th className="px-3 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {(events || []).map((item) => (
              <tr key={item.id} className="border-b">
                <td className="px-3 py-3 font-medium text-slate-900">{item.provider_event_id}</td>
                <td className="px-3 py-3 text-slate-700">{item.event_type}</td>
                <td className="px-3 py-3 text-slate-700">{new Date(item.created_at).toLocaleString()}</td>
                <td className="px-3 py-3">
                  <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700">Processed</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function AboutPage() {
  const layers = ['Payment provider', 'Webhook', 'Transaction service', 'Customer intelligence', 'AI recovery engine', 'Recovery score', 'Strategy selection', 'Financial guardrails', 'Human approval', 'Recovery action', 'Audit trail', 'Analytics'];
  const faqs = [
    ['What is RecoverAI?', 'A revenue recovery command center for merchants. It finds failed payments, explains their recovery potential, and recommends a safe next step.'],
    ['Who is it for?', 'Online merchants, payment operations teams, and support teams that want to reduce revenue leakage without giving an AI unrestricted financial access.'],
    ['How does AI recovery work?', 'The local recovery engine weighs amount, failure reason, payment method, retries, and customer history to produce a score, strategy, reasoning, confidence, and risk level.'],
    ['What are financial guardrails?', 'Configurable safety limits for amount, retry count, confidence, allowed strategies, and approval thresholds. They decide whether an action can run or needs a human.'],
    ['What is Demo Mode?', 'A seeded Demo/Test Environment. Recovery actions are simulated and no real customer money is moved.'],
    ['How do campaigns work?', 'Campaigns group failed payments by failure type, customer segment, amount, and retry limits so merchants can manage targeted recovery at scale.'],
    ['How do webhooks work?', 'Payment providers send events to the backend. RecoverAI records and processes those events into transaction intelligence and recovery workflows.'],
    ['How is customer data isolated?', 'Each signed-in merchant works inside a workspace. API routes require that workspace session before returning transactions or changing settings.'],
    ['What do the metrics mean?', 'Revenue at Risk is the total value of failed payments needing recovery. Recovery Score estimates recoverability. Confidence measures trust in the strategy. Recovery Rate is successful recoveries divided by recovery attempts.'],
  ];

  return (
    <div className="space-y-6">
      <PageIntro page="Help & Guide" icon={BookOpen} />
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-8 text-white shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">Portfolio architecture</p>
        <h1 className="mt-3 text-4xl font-bold">RecoverAI</h1>
        <p className="mt-2 text-lg text-slate-300">Autonomous AI Revenue Recovery</p>
        <p className="mt-6 max-w-3xl text-sm leading-6 text-slate-300">RecoverAI turns failed payments into recoverable revenue using explainable scoring, customer intelligence, strategy selection, and human-safe guardrails.</p>
        <div className="mt-6 rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-4 text-sm text-cyan-100"><strong>Demo / Test Environment:</strong> All recovery actions in Demo Mode are simulated. No real customer money is moved.</div>
      </section>

      <GettingStarted />
      <HowItWorks />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        <Panel heading="Recovery architecture">
          <div className="space-y-2">
            {layers.map((layer, index) => (
              <div key={layer} className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500/15 text-xs font-bold text-cyan-700">{index + 1}</span>
                <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">{layer}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel heading="Engineering stack">
          <div className="grid gap-3 sm:grid-cols-2">
            {[['Frontend', 'React + Vite + Tailwind'], ['Backend', 'Python + Flask'], ['Database', 'SQLite'], ['AI', 'Deterministic recovery engine with optional LLM providers'], ['Payments', 'Razorpay-compatible Demo/Test Mode'], ['Trust', 'Allowlisted actions, guardrails, approvals, audit trail']].map(([key, value]) => (
              <div key={key} className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">{key}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{value}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel heading="Help & guide"><div className="grid gap-3 md:grid-cols-2">{faqs.map(([question, answer]) => <details key={question} className="rounded-xl border border-slate-700 bg-slate-900/50 p-4"><summary className="cursor-pointer font-semibold text-white">{question}</summary><p className="mt-2 text-sm leading-6 text-slate-400">{answer}</p></details>)}</div></Panel>
    </div>
  );
}

function Drawer({ transaction, analysis, customer, onClose, onAnalyze, onAction }) {
  if (!transaction) return null;

  return (
    <aside aria-label="Transaction details" className="fixed inset-y-0 right-0 z-50 w-full max-w-xl overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-2xl">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Transaction detail</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">{transaction.transaction_id}</h2>
          <p className="text-sm text-slate-500">{transaction.customer_name} · {money(transaction.amount)}</p>
        </div>
        <button aria-label="Close transaction details" onClick={onClose} className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-slate-50 p-3">
          <span className="text-slate-500">Failure</span>
          <strong className="mt-1 block text-slate-900">{title(transaction.failure_reason)}</strong>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <span className="text-slate-500">Method</span>
          <strong className="mt-1 block text-slate-900">{transaction.payment_method}</strong>
        </div>
      </div>

      {analysis ? (
        <>
          <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4">
            <p className="text-sm text-blue-800">Recovery score</p>
            <strong title="AI-generated estimate of how likely this payment is to be recovered." className="text-4xl text-blue-700">{analysis.recovery_score}%</strong>
            <p className="mt-2 text-sm text-slate-700">{analysis.reason}</p>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-semibold text-slate-900">Why this score?</h3>
              <ul className="mt-2 space-y-1 text-sm text-emerald-700">
                {(analysis.positive_factors || []).map((item) => <li key={item}>{item}</li>)}
              </ul>
              <ul className="mt-2 space-y-1 text-sm text-rose-700">
                {(analysis.negative_factors || []).map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Guardrail</h3>
              <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{analysis.guardrail}</p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Recommended action</p>
            <div className="mt-2 text-lg font-semibold text-slate-900">{title(analysis.recommended_action)}</div>
            <div title="Confidence measures trust in the recommended recovery strategy." className="mt-2 text-sm text-slate-600">Confidence: {analysis.confidence}% · Risk: {analysis.risk_level}</div>
            <div className="mt-2 text-sm text-slate-600">{analysis.reason}</div>
          </div>
        </>
      ) : (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          No AI analysis has been run yet.
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button onClick={onAnalyze} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Run AI analysis</button>
        <button onClick={onAction} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">Approve recovery</button>
      </div>
    </aside>
  );
}

function PublicAccess({ onDemo, onAuth }) {
  const [mode, setMode] = useState(null);
  const [form, setForm] = useState({ email: '', password: '', company_name: '', business_type: 'Digital commerce', currency: 'INR' });
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await (mode === 'login' ? login(form.email, form.password) : signup(form));
      onAuth();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-blue-600 p-2"><Sparkles size={20} /></span>
          <div>
            <strong className="text-xl">RecoverAI</strong>
            <p className="text-xs text-slate-400">Autonomous AI Revenue Recovery</p>
          </div>
        </div>

        <div className="grid gap-12 py-20 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-300">AI fintech command center</p>
            <h1 className="mt-5 text-5xl font-bold leading-tight text-white">Turn failed payments into recoverable revenue.</h1>
            <p className="mt-6 max-w-xl text-lg text-slate-300">RecoverAI analyzes failed transactions, predicts the safest recovery strategy, enforces financial guardrails, and shows the merchant exactly why a decision was made.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={onDemo} className="rounded-xl bg-blue-500 px-5 py-3 font-semibold text-white">Launch Interactive Demo</button>
              <button onClick={() => setMode('signup')} className="rounded-xl border border-slate-600 px-5 py-3 font-semibold text-white">Get Started</button>
            </div>
            <div className="mt-10 grid gap-3 text-sm text-slate-300 sm:grid-cols-4">
              <span>Detect</span>
              <span>Analyze</span>
              <span>Predict</span>
              <span>Recover</span>
            </div>
          </div>

          {mode ? (
            <form onSubmit={submit} className="rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-white">{mode === 'login' ? 'Sign in' : 'Create workspace'}</h2>
                <button type="button" onClick={() => setMode(null)} className="text-sm text-slate-300">Back</button>
              </div>
              <div className="mt-5 space-y-3">
                {mode === 'signup' && (
                  <input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} placeholder="Company name" className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white" />
                )}
                <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email" className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white" />
                <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Password" className="w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white" />
                {mode === 'signup' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input value={form.business_type} onChange={(e) => setForm({ ...form, business_type: e.target.value })} placeholder="Business type" className="rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white" />
                    <input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} placeholder="Currency" className="rounded-lg border border-slate-700 bg-slate-800 p-3 text-sm text-white" />
                  </div>
                )}
              </div>
              {error && <div className="mt-4 rounded-lg border border-rose-600 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</div>}
              <button type="submit" className="mt-5 w-full rounded-lg bg-blue-500 px-4 py-3 font-semibold text-white">{mode === 'login' ? 'Login' : 'Create account'}</button>
              <button type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="mt-3 text-sm text-cyan-300">{mode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Login'}</button>
            </form>
          ) : (
            <div className="rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
              <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 text-center">
                <div className="text-sm uppercase tracking-[0.25em] text-cyan-300">Demo mode</div>
                <div className="mt-3 text-2xl font-bold text-white">DEMO / TEST MODE</div>
                <div className="mt-2 text-sm text-slate-300">No real money is processed.</div>
              </div>
              <div className="mt-5 rounded-xl border border-slate-700 p-4">
                <div className="flex items-center gap-2 font-semibold text-white"><CircleHelp size={16} className="text-cyan-300" /> Explore RecoverAI in 3 steps</div>
                <ol className="mt-3 space-y-2 text-sm text-slate-300"><li><span className="mr-2 font-bold text-cyan-300">1.</span>Select a failed payment</li><li><span className="mr-2 font-bold text-cyan-300">2.</span>Run AI Recovery Analysis</li><li><span className="mr-2 font-bold text-cyan-300">3.</span>Review and execute the simulated recovery</li></ol>
              </div>
              <div className="mt-5 space-y-3">
                <button onClick={onDemo} className="w-full rounded-lg bg-cyan-400 px-4 py-3 font-bold text-slate-950">Start Demo</button>
                <button onClick={() => setMode('login')} className="w-full rounded-lg border border-slate-600 px-4 py-3 font-semibold text-white">Login to workspace</button>
                <button onClick={() => setMode('signup')} className="w-full rounded-lg border border-slate-600 px-4 py-3 font-semibold text-white">Create merchant account</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState('Dashboard');
  const [stats, setStats] = useState({});
  const [transactions, setTransactions] = useState([]);
  const [analytics, setAnalytics] = useState({ data: [] });
  const [customers, setCustomers] = useState([]);
  const [metrics, setMetrics] = useState({ leakage: [], funnel: [] });
  const [audit, setAudit] = useState([]);
  const [selected, setSelected] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [auth, setAuth] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignMetrics, setCampaignMetrics] = useState([]);
  const [guardrails, setGuardrails] = useState({
    max_automatic_amount: 10000,
    max_retry_attempts: 2,
    min_confidence: 75,
    approval_above_amount: 25000,
    allowed_strategies: ['payment_link', 'retry_payment', 'update_payment_method', 'customer_followup', 'manual_review'],
  });
  const [strategyAnalytics, setStrategyAnalytics] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [simulation, setSimulation] = useState({
    transactions_analyzed: 0,
    revenue_at_risk: 0,
    potential_recovery: 0,
    expected_recovery_rate: 0,
    high_confidence_opportunities: 0,
    manual_approvals_required: 0,
    blocked_by_guardrails: 0,
  });

  const load = async () => {
    setLoading(true);
    try {
      const responses = await Promise.allSettled([
        fetchDashboard(),
        fetchTransactions(),
        fetchAnalytics(),
        fetchCustomers(),
        fetchMetrics(),
        fetchAudit(),
        fetchCampaigns(),
        fetchGuardrails(),
        fetchStrategyAnalytics(),
        fetchNotifications(),
        fetchWebhookActivity(),
        fetchSimulation(),
      ]);

      const valueOr = (index, fallback) => responses[index].status === 'fulfilled' ? responses[index].value : fallback;
      const dashboard = valueOr(0, {});
      const txns = valueOr(1, { transactions: [] });
      const chart = valueOr(2, { data: [] });
      const customerData = valueOr(3, { customers: [] });
      const derived = valueOr(4, { leakage: [], funnel: [] });
      const auditData = valueOr(5, { events: [] });
      const campaignData = valueOr(6, { campaigns: [], metrics: [] });
      const guardrailData = valueOr(7, guardrails);
      const strategyData = valueOr(8, { strategies: [] });
      const notificationsData = valueOr(9, { notifications: [] });
      const webhookData = valueOr(10, { events: [] });
      const simulationData = valueOr(11, simulation);

      setStats(dashboard);
      setTransactions(txns.transactions || []);
      setAnalytics(chart);
      setCustomers(customerData.customers || []);
      setMetrics(derived);
      setAudit(auditData.events || []);
      setCampaigns(campaignData.campaigns || []);
      setCampaignMetrics(campaignData.metrics || []);
      setGuardrails(guardrailData || {});
      setStrategyAnalytics(strategyData.strategies || []);
      setNotifications(notificationsData.notifications || []);
      setWebhooks(webhookData.events || []);
      setSimulation(simulationData || {});
      setNotice(responses.some((response) => response.status === 'rejected')
        ? 'Some optional workspace data is unavailable. Core dashboard data is still live.'
        : '');
    } catch {
      setNotice('Unable to connect to RecoveryAI backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getCurrentUser().then((user) => {
      setAuth(user.authenticated ? user : false);
      if (user.authenticated) load();
      else setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    setSelected(null);
    setAnalysis(null);
  }, [view]);

  useEffect(() => {
    const listener = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        document.querySelector('#global-search')?.focus();
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const enterDemo = async () => {
    await loginDemo();
    setAuth({ authenticated: true, demo_mode: true });
    setLoading(true);
    await load();
  };

  const handleAuth = async () => {
    const user = await getCurrentUser();
    setAuth(user);
    setLoading(true);
    await load();
  };

  const handleLogout = async () => {
    await logout();
    setAuth(false);
    setTransactions([]);
    setSelected(null);
  };

  const select = (transaction) => {
    setSelected(transaction);
    setAnalysis(null);
  };

  const analyze = async (transaction) => {
    try {
      const response = await analyzeTransaction(transaction);
      setAnalysis(response.analysis);
      setNotice('AI analysis complete. Guardrail result recorded.');
      await load();
    } catch {
      setNotice('Analysis failed. Check that the backend is running.');
    }
  };

  const action = async (transaction) => {
    try {
      await createRecoveryAction(transaction.transaction_id, analysis?.recommended_action || transaction.recommended_action, true);
      setNotice('Recovery action approved and initiated.');
      setSelected(null);
      await load();
    } catch {
      setNotice('Recovery action failed.');
    }
  };

  const reject = async (transaction) => {
    try {
      await rejectRecoveryAction(transaction.transaction_id);
      setNotice('Recovery action rejected and recorded.');
      setSelected(null);
      await load();
    } catch {
      setNotice('Unable to reject recovery action.');
    }
  };

  const createNewCampaign = async (payload) => {
    try {
      await createCampaign(payload);
      setNotice('Campaign created.');
      await load();
    } catch {
      setNotice('Unable to create campaign.');
    }
  };

  const updateCampaignStatusAction = async (campaignId, status) => {
    try {
      await updateCampaignStatus(campaignId, status);
      setNotice(`Campaign status updated to ${status}.`);
      await load();
    } catch {
      setNotice('Unable to update campaign status.');
    }
  };

  const saveGuardrailsAction = async (payload) => {
    try {
      await saveGuardrails(payload);
      setNotice('Guardrail settings updated.');
      await load();
    } catch {
      setNotice('Unable to save guardrails.');
    }
  };

  const visible = useMemo(() => transactions.filter((item) => `${item.transaction_id} ${item.customer_name} ${item.amount} ${item.failure_reason}`.toLowerCase().includes(query.toLowerCase())), [transactions, query]);

  if (auth === null || (auth && loading && !transactions.length)) {
    return (
      <div className="app-shell flex min-h-screen items-center justify-center text-slate-300">
        <div className="animate-pulse text-sm">Connecting to RecoveryAI agent...</div>
      </div>
    );
  }

  if (!auth) return <PublicAccess onDemo={enterDemo} onAuth={handleAuth} />;

  return (
    <div className="app-shell min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <button onClick={() => setView('Dashboard')} aria-label="Open RecoverAI dashboard" className="flex items-center gap-3 text-left">
            <span className="rounded-xl bg-blue-600 p-2 text-white"><Sparkles size={18} /></span>
            <span>
              <strong className="block text-xl">RecoverAI</strong>
              <small className="text-slate-500">Autonomous Revenue Recovery</small>
            </span>
          </button>

          <nav className="hidden gap-5 text-sm font-medium lg:flex">
            {nav.map((item) => (
              <button key={item} onClick={() => setView(item)} className={view === item ? 'text-blue-600' : 'text-slate-600 hover:text-slate-900'}>{item}</button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <select aria-label="Navigate RecoverAI" value={view} onChange={(event) => setView(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs lg:hidden">
              {nav.map((item) => <option key={item}>{item}</option>)}
            </select>

            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 px-2 md:flex">
              <Search size={15} className="text-slate-400" />
              <input id="global-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search / Ctrl K" aria-label="Search transactions" className="w-28 py-1.5 text-xs outline-none" />
            </div>

            <button title="Notifications" aria-label="Notifications" className="rounded-lg border border-slate-200 p-2">
              <Bell size={17} />
            </button>

            <button onClick={handleLogout} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Logout</button>
            <span className="hidden rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 sm:block">{auth?.demo_mode ? 'Demo / Test Mode' : 'Workspace Active'}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-6 py-8">
        {notice && <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">{notice}<button onClick={load} className="ml-3 font-semibold underline">Retry</button></div>}

        {view === 'Dashboard' && (
          <>
            <section className="flex flex-col gap-6 rounded-3xl bg-gradient-to-r from-slate-900 via-blue-900 to-slate-800 p-6 text-white shadow-soft">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">Recovery command center</p>
                  <h1 className="mt-2 text-3xl font-bold text-white">Revenue Intelligence Dashboard</h1>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => setView('Campaigns')} className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-slate-900">Launch campaign</button>
                  <button onClick={() => setView('Guardrails')} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white">Guardrails</button>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-4">
                <StatCard label="Revenue at risk" value={money(stats.revenue_at_risk)} accent="bg-amber-500" helper="Total value of failed payments that may require recovery." />
                <StatCard label="Potential recovery" value={money(stats.potentially_recoverable)} accent="bg-emerald-500" helper="High-probability actions" />
                <StatCard label="Recovered revenue" value={money(stats.recovered_revenue || 0)} accent="bg-blue-500" helper="Recorded outcomes" />
                <StatCard label="Recovery rate" value={`${stats.recovery_rate || 0}%`} accent="bg-cyan-500" helper="Percentage of attempts resulting in successful recovery." />
              </div>
            </section>

            <GettingStarted compact onDemo={enterDemo} onView={setView} />
            <HowItWorks />

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <Panel heading="High-value opportunities">
                  <div className="space-y-3">
                    {(visible.slice(0, 5) || []).map((item) => (
                      <div key={item.transaction_id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                        <div>
                          <div className="font-semibold text-slate-900">{item.customer_name}</div>
                          <div className="text-sm text-slate-500">{item.transaction_id} · {title(item.failure_reason)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-slate-900">{money(item.amount)}</div>
                          <button onClick={() => select(item)} className="text-xs font-semibold text-blue-600">Review</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>

              <div>
                <Panel heading="Active campaigns">
                  <div className="space-y-3">
                    {(campaigns || []).slice(0, 4).map((campaign) => (
                      <div key={campaign.id} className="rounded-xl border border-slate-200 p-3">
                        <div className="font-semibold text-slate-900">{campaign.name}</div>
                        <div className="text-sm text-slate-500">{campaign.target_failure_type}</div>
                        <div className="mt-2 text-xs font-semibold uppercase tracking-wide text-blue-700">{campaign.status}</div>
                      </div>
                    ))}
                  </div>
                </Panel>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Panel heading="Recovery strategy performance">
                <div className="space-y-3">
                  {(strategyAnalytics || []).slice(0, 5).map((item) => (
                    <div key={item.strategy} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                      <span className="font-medium text-slate-700">{title(item.strategy)}</span>
                      <span className="text-sm text-slate-600">{item.recovery_rate}%</span>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel heading="Pending approvals">
                <div className="space-y-3">
                  {(transactions.filter((item) => item.status === 'recoverable' || item.status === 'pending') || []).slice(0, 4).map((item) => (
                    <div key={item.transaction_id} className="rounded-xl border border-slate-200 p-3">
                      <div className="font-medium text-slate-900">{item.customer_name}</div>
                      <div className="text-sm text-slate-500">{money(item.amount)} · {item.recovery_score}% confidence</div>
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          </>
        )}

        {view === 'Transactions' && <div className="space-y-6"><PageIntro page="Transactions" /><Panel heading="Transaction ledger"><TransactionTable transactions={visible} onSelect={select} /></Panel></div>}
        {view === 'AI Agent' && <AgentPage transactions={transactions} audit={audit} />}
        {view === 'Customers' && <CustomersPage customers={customers} onSelect={select} />}
        {view === 'Analytics' && <AnalyticsPage analytics={analytics} metrics={metrics} strategyAnalytics={strategyAnalytics} />}
        {view === 'Campaigns' && <CampaignsPage campaigns={campaigns} metrics={campaignMetrics} onCreate={createNewCampaign} onStatusChange={updateCampaignStatusAction} />}
        {view === 'Guardrails' && <GuardrailsPage guardrails={guardrails} onSave={saveGuardrailsAction} />}
        {view === 'Approvals' && <div className="space-y-6"><PageIntro page="Approvals" /><ApprovalPage transactions={transactions} onSelect={select} onReject={reject} /></div>}
        {view === 'Audit' && <div className="space-y-6"><PageIntro page="Audit" /><Panel heading="Audit trail"><div className="space-y-3">{(audit || []).map((item) => <div key={item.id} className="rounded-xl border border-slate-200 p-3"><div className="font-medium text-slate-900">{item.event}</div><div className="mt-1 text-sm text-slate-500">{item.strategy} · {item.outcome} · {item.guardrail}</div></div>)}</div></Panel></div>}
        {view === 'Webhooks' && <div className="space-y-6"><PageIntro page="Webhooks" /><WebhookPage events={webhooks} /></div>}
        {view === 'Notifications' && <div className="space-y-6"><PageIntro page="Notifications" /><NotificationCenter notifications={notifications} /></div>}
        {view === 'Help & Guide' && <AboutPage />}
      </main>

      <Drawer
        transaction={selected}
        analysis={analysis}
        customer={customers.find((item) => item.customer === selected?.customer_name)}
        onClose={() => setSelected(null)}
        onAnalyze={() => selected && analyze(selected)}
        onAction={() => selected && action(selected)}
      />
    </div>
  );
}
