export function Logo({ variant = 'dark', size = 'md', showWordmark = true }) {
  const dimensions = {
    sm: { box: 'h-7 w-7', icon: 'h-4 w-4', text: 'text-base' },
    md: { box: 'h-9 w-9', icon: 'h-5 w-5', text: 'text-lg' },
    lg: { box: 'h-10 w-10', icon: 'h-5 w-5', text: 'text-xl' },
  }[size] || { box: 'h-9 w-9', icon: 'h-5 w-5', text: 'text-lg' };

  const isLight = variant === 'light';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`flex ${dimensions.box} shrink-0 items-center justify-center rounded-md ${
          isLight ? 'bg-teal-500 text-white' : 'bg-navy-800 text-white'
        }`}
        aria-hidden="true"
      >
        <svg
          className={dimensions.icon}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          <path d="M8 7h8" />
          <path d="M8 11h5" />
        </svg>
      </span>
      {showWordmark && (
        <span
          className={`font-display ${dimensions.text} font-bold tracking-tight ${
            isLight ? 'text-white' : 'text-navy-900'
          }`}
        >
          Class<span className={isLight ? 'text-teal-300' : 'text-teal-600'}>Bridge</span>
        </span>
      )}
    </span>
  );
}
