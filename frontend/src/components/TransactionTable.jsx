function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

export default function TransactionTable({ transactions, onSelect }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Transaction ID</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Customer</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Amount</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Payment Method</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Failure Reason</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Recovery Score</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Recommended Action</th>
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {transactions.map((txn) => (
              <tr key={txn.transaction_id} onClick={() => onSelect?.(txn)} className="cursor-pointer hover:bg-slate-50">
                <td className="px-4 py-3 text-sm font-medium text-slate-700">{txn.transaction_id}</td>
                <td className="px-4 py-3 text-sm text-slate-700">{txn.customer_name}</td>
                <td className="px-4 py-3 text-sm text-slate-700">{formatCurrency(txn.amount)}</td>
                <td className="px-4 py-3 text-sm text-slate-700">{txn.payment_method}</td>
                <td className="px-4 py-3 text-sm text-slate-700">{txn.failure_reason}</td>
                <td className="px-4 py-3 text-sm text-slate-700">{txn.recovery_score || 0}%</td>
                <td className="px-4 py-3 text-sm text-slate-700">{txn.recommended_action || 'manual_review'}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${txn.status === 'recoverable' ? 'bg-emerald-100 text-emerald-700' : txn.status === 'Recovery Initiated' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                    {txn.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
