const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

async function request(path, options) {
  const res = await fetch(`${API_BASE}${path}`, { credentials: 'include', ...options });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export async function fetchDashboard() {
  return request('/dashboard');
}

export async function fetchCampaigns() {
  return request('/campaigns');
}

export async function createCampaign(payload) {
  return request('/campaigns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function updateCampaignStatus(campaignId, status) {
  return request(`/campaigns/${campaignId}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}

export async function fetchGuardrails() {
  return request('/guardrails');
}

export async function saveGuardrails(payload) {
  return request('/guardrails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchSimulation() {
  return request('/simulation');
}

export async function fetchStrategyAnalytics() {
  return request('/strategy-analytics');
}

export async function fetchNotifications() {
  return request('/notifications');
}

export async function fetchWebhookActivity() {
  return request('/webhooks/activity');
}

export async function fetchTransactions() {
  return request('/transactions');
}

export async function analyzeTransaction(transaction) {
  return request('/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transaction }),
  });
}

export async function createRecoveryAction(transactionId, action, approval = false) {
  return request('/recovery-action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transaction_id: transactionId, action, approval }),
  });
}

export async function rejectRecoveryAction(transactionId) {
  return request('/recovery-action/reject', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transaction_id: transactionId }),
  });
}

export async function fetchAnalytics() {
  return request('/analytics');
}

export const fetchCustomers = () => request('/customers');
export const fetchMetrics = () => request('/metrics');
export const fetchAudit = () => request('/audit');
export const getCurrentUser = () => request('/auth/me');
export const login = (email, password) => request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
export const signup = (payload) => request('/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
export const loginDemo = () => request('/auth/demo', { method: 'POST' });
export const logout = () => request('/auth/logout', { method: 'POST' });
