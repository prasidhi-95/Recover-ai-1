export default function AgentActivity({ steps, loading }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-slate-50 shadow-soft">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">AI Recovery Agent</h3>
          <p className="text-sm text-slate-300">Decision pipeline and action tracking</p>
        </div>
        <div className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-xs text-emerald-300">Live</div>
      </div>

      <div className="space-y-3">
        {steps.map((step, index) => (
          <div key={index} className="flex items-start gap-3 rounded-xl border border-slate-700 bg-slate-800/80 p-3">
            <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-semibold text-emerald-300">
              ✓
            </div>
            <div className="text-sm text-slate-200">{step}</div>
          </div>
        ))}
      </div>

      {loading && (
        <div className="mt-5 rounded-xl border border-blue-400/30 bg-blue-500/10 p-3 text-sm text-blue-200">
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-blue-300" />
            Agent analyzing transaction...
          </span>
        </div>
      )}
    </div>
  );
}
