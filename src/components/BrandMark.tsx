interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandMark({ size = 'md', className = '' }: BrandMarkProps) {
  const dimension = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-12 w-12' : 'h-8 w-8';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-[#0B57D0] text-white ${dimension} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-4.5 w-4.5'}
      >
        <path
          d="M6.5 8.25C6.5 6.73 7.73 5.5 9.25 5.5h5.5c1.52 0 2.75 1.23 2.75 2.75v4c0 1.52-1.23 2.75-2.75 2.75h-3.6l-3.15 2.65a.5.5 0 0 1-.82-.38V15a2.75 2.75 0 0 1-.68-1.82V8.25Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M10 10.25h4"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
