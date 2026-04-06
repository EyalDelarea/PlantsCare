export default function Loading() {
  return (
    <div className="space-y-6 md:space-y-8 lg:space-y-10">
      <section className="space-y-4">
        <div className="h-6 w-72 rounded-full bg-surface-low animate-pulse" />
        <div className="h-16 w-[22rem] rounded-full bg-surface-low animate-pulse md:w-[34rem]" />
        <div className="h-6 w-full max-w-2xl rounded-full bg-surface-low animate-pulse" />
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-8 lg:col-span-7">
          <div className="h-[24rem] rounded-[1.45rem] bg-surface-low animate-pulse sm:rounded-[2rem]" />
          <div className="h-[16rem] rounded-[1.45rem] bg-surface-low animate-pulse sm:rounded-[2rem]" />
        </div>
        <div className="min-w-0 space-y-8 lg:col-span-5">
          <div className="h-[22rem] rounded-[1.45rem] bg-surface-low animate-pulse sm:rounded-[2rem]" />
          <div className="h-[18rem] rounded-[1.45rem] bg-surface-low animate-pulse sm:rounded-[2rem]" />
        </div>
        <div className="h-[18rem] rounded-[1.45rem] bg-surface-low animate-pulse sm:rounded-[2rem] lg:col-span-7" />
      </div>
    </div>
  );
}
