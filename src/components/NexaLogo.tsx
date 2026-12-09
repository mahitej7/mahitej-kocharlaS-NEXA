export function NexaLogo({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="7.5"
        fill="#121419"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1.2"
      />
      <path
        d="M9.5 22V10L16 16.5L22.5 10V22"
        stroke="#F4F5F7"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 16.5V22.5"
        stroke="#6D8DFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16" cy="9.5" r="1.4" fill="#6D8DFF" />
    </svg>
  );
}
