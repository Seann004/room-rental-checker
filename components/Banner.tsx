export function Banner({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-b border-ink bg-banner px-4 py-5 sm:px-8">
      <h1 id="step-title" tabIndex={-1} className="text-4xl leading-[38px] break-words sm:text-[52px] sm:leading-[52px]">
        {children}
      </h1>
    </div>
  );
}
