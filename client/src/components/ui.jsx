export function StatCard({ icon: Icon, label, value, sub, color='bg-brand-800' }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-xl sm:text-2xl font-bold text-gray-800 mt-1 break-words">{value}</p>
          {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
        </div>
        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-lg ${color} text-white flex items-center justify-center shrink-0`}>
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ title='No data found', description='Try adjusting filters or add a new record.' }) {
  return (
    <div className="py-12 text-center">
      <div className="mx-auto w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-3">
        <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M7 12h10M9 17h6"/></svg>
      </div>
      <h3 className="text-sm font-semibold text-gray-700">{title}</h3>
      <p className="text-sm text-gray-500 mt-1">{description}</p>
    </div>
  );
}

export function Loading() {
  return <div className="py-10 text-center text-gray-500 text-sm">Loading...</div>;
}
