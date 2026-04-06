export default function Loading() {
  return (
    <div className="space-y-8 md:space-y-10">
      <section className="space-y-4">
        <div className="h-4 w-56 rounded-full bg-surface-low animate-pulse" />
        <div className="h-14 w-80 rounded-full bg-surface-low animate-pulse md:h-20 md:w-[32rem]" />
        <div className="h-6 w-full max-w-3xl rounded-full bg-surface-low animate-pulse" />
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="h-32 rounded-[1.7rem] bg-surface-low animate-pulse" />
        <div className="h-32 rounded-[1.7rem] bg-surface-low animate-pulse" />
        <div className="h-32 rounded-[1.7rem] bg-surface-low animate-pulse" />
      </section>

      <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="h-[34rem] rounded-[2rem] bg-surface-low animate-pulse" />
        <div className="h-[34rem] rounded-[2rem] bg-surface-low animate-pulse" />
      </section>
    </div>
  );
}
