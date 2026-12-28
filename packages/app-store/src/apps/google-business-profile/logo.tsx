import type { AppLogoProps } from "@hacado/types/apps";

export function GoogleBusinessProfileLogo({ className }: AppLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden
    >
      <path
        d="M12 2.5c-3.6 0-6.5 2.8-6.5 6.3 0 4.7 6.5 12.7 6.5 12.7s6.5-8 6.5-12.7c0-3.5-2.9-6.3-6.5-6.3Z"
        fill="#4285F4"
      />
      <circle cx="12" cy="8.8" r="2.4" fill="#fff" />
    </svg>
  );
}
