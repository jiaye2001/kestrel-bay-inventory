// A vendor's phone and email as tap-to-call / tap-to-email links, each with its icon (D51, D78).
// `stacked`: one per line (Vendors panel); otherwise side by side (item page header).
import { telHref } from "@/views/shared/format";

const icon = "h-4 w-4 shrink-0 text-navy-600";

function PhoneIcon() {
  return (
    <svg
      className={icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"
      />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg
      className={icon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m3 7 9 6 9-6" />
    </svg>
  );
}

export default function ContactLinks({
  phone,
  email,
  stacked = false,
}: {
  phone: string | null;
  email: string | null;
  stacked?: boolean;
}) {
  const link =
    "inline-flex min-w-0 items-center gap-1.5 text-navy-600 hover:underline";
  return (
    <span
      className={
        stacked ? "mt-1 flex flex-col gap-1" : "flex flex-wrap gap-x-4 gap-y-1"
      }
    >
      {phone && (
        <a href={telHref(phone)} className={link}>
          <PhoneIcon />
          <span>{phone}</span>
        </a>
      )}
      {email && (
        <a href={`mailto:${email}`} className={link}>
          <MailIcon />
          <span className="truncate">{email}</span>
        </a>
      )}
    </span>
  );
}
