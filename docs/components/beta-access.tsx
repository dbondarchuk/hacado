import type { ReactNode } from "react";

type BetaAccessProps = {
  app: string;
  children?: ReactNode;
};

export function BetaAccess({ app, children }: BetaAccessProps) {
  return (
    <aside className="beta-access" role="note">
      <p className="beta-access-label">
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <span>
          <strong>{app}</strong> is in beta and open to beta testers only
        </span>
      </p>
      <div className="beta-access-body">
        {children ?? (
          <p>
            Before you connect, email{" "}
            <a href="mailto:support@hacado.com">support@hacado.com</a> and ask
            us to add you to the beta. Include your workspace name. We reply
            once you have access.
          </p>
        )}
      </div>
    </aside>
  );
}
