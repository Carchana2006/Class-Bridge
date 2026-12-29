export function Card({ children, className = '', interactive = false, padding = 'p-6', ...props }) {
  return (
    <div
      className={`${interactive ? 'surface-card-interactive' : 'surface-card'} ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
