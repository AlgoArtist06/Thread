import { HeroSlider } from "~/app/_components/auth/hero-slider";

export default function AuthLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-8">
      <div className="flex min-h-[640px] w-full max-w-5xl overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(33,30,25,0.06),0_12px_40px_-16px_rgba(33,30,25,0.18)]">
        {/* Hero panel */}
        <div className="relative m-2.5 hidden w-[44%] overflow-hidden rounded-xl bg-accent lg:block">
          <HeroSlider />
          <span className="absolute top-7 left-7 font-serif text-xl text-paper italic">
            thread
          </span>
        </div>

        {/* Form panel */}
        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-12">
          {children}
        </div>
      </div>
    </main>
  );
}
