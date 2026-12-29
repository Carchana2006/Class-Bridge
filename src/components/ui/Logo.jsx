export function Logo({ variant = 'dark', size = 'md', showWordmark = true }) {
  const dimensions = {
    sm: { box: 'h-7 w-7', text: 'text-base' },
    md: { box: 'h-9 w-9', text: 'text-lg' },
    lg: { box: 'h-10 w-10', text: 'text-xl' },
  }[size] || { box: 'h-9 w-9', text: 'text-lg' };

  const isLight = variant === 'light';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/icons/icon-192.png"
        alt="ClassBridge logo"
        className={`${dimensions.box} shrink-0 rounded-md object-cover ${
          isLight ? 'ring-1 ring-white/25' : ''
        }`}
      />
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
