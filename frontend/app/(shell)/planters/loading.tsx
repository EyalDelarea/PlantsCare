export default function Loading() {
  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="h-4 w-44 rounded-full bg-surface-low animate-pulse" />
        <div className="h-12 w-64 rounded-full bg-surface-low animate-pulse md:w-96" />
        <div className="h-6 w-full max-w-3xl rounded-full bg-surface-low animate-pulse" />
      </section>

      <section className="space-y-6">
        <div className="h-[19rem] rounded-[2rem] bg-surface-low animate-pulse" />
        <div className="h-[19rem] rounded-[2rem] bg-surface-low animate-pulse" />
        <div className="h-[19rem] rounded-[2rem] bg-surface-low animate-pulse" />
      </section>
    </div>
  );
}
