export function Title({ children }: { children: React.ReactNode }) {
  return (
    <h1 id="step-title" tabIndex={-1} className="text-[42px] leading-[0.98] text-balance break-words sm:text-[60px]">
      {children}
    </h1>
  );
}
