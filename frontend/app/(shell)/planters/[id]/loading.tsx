export default function Loading() {
  return (
    <div className="space-y-6 md:space-y-8">
      <section className="space-y-4">
        <div className="h-4 w-52 rounded-full bg-surface-low animate-pulse" />
        <div className="h-12 w-72 rounded-full bg-surface-low animate-pulse md:w-[28rem]" />
        <div className="h-6 w-full max-w-3xl rounded-full bg-surface-low animate-pulse" />
      </section>

      <section className="h-[30rem] rounded-[1.45rem] bg-surface-low animate-pulse sm:rounded-[2rem]" />
      <section className="h-64 rounded-[1.45rem] bg-surface-low animate-pulse sm:rounded-[2rem]" />
    </div>
  );
}
