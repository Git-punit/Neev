export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-3">
        <div className="skeleton h-7 w-64" />
        <div className="skeleton h-4 w-full max-w-xl" />
      </div>
      <div className="panel space-y-4 p-5">
        <div className="skeleton h-5 w-40" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-4 w-2/3" />
      </div>
      <div className="panel space-y-3 p-5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-9 w-full" />
        ))}
      </div>
    </div>
  );
}
