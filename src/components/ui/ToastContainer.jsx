export function ToastContainer({ toasts }) {
  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[65] flex flex-col gap-2 pointer-events-none max-w-[calc(100vw-2rem)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium ${
            t.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-950'
              : t.type === 'error'
                ? 'bg-red-700 text-white border-red-900'
                : 'bg-zinc-900 text-white border-zinc-950'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
