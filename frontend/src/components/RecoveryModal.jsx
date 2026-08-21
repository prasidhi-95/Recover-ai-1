import { X } from 'lucide-react';

export default function RecoveryModal({ isOpen, result, onClose, onCreateAction }) {
  if (!isOpen || !result) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Recovery Recommendation</p>
            <h3 className="mt-1 text-2xl font-bold text-slate-900">AI Recovery Outcome</h3>
          </div>
          <button onClick={onClose} className="rounded-full border border-slate-200 p-2 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Recovery Score</p>
            <p className="mt-2 text-3xl font-bold text-blue-600">{result.recovery_score}%</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Recommended</p>
            <p className="mt-2 text-xl font-semibold text-slate-900">{String(result.recommended_action).replace(/_/g, ' ')}</p>
          </div>
        </div>

        <div className="mt-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reason</p>
            <p className="mt-1 text-sm text-slate-700">{result.reason}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer Message</p>
            <p className="mt-1 text-sm text-slate-700">{result.customer_message}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Next Step</p>
            <p className="mt-1 text-sm text-slate-700">{result.next_step}</p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Human approval required for sensitive financial actions.
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 font-medium text-slate-700 hover:bg-slate-100">Close</button>
          <button onClick={onCreateAction} className="rounded-xl bg-blue-600 px-4 py-2.5 font-medium text-white hover:bg-blue-700">Create Recovery Action</button>
        </div>
      </div>
    </div>
  );
}
