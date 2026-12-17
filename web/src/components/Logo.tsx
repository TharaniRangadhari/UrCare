import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 text-xl font-bold text-teal-800">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="10" fill="#0d5a55" />
        {/* koru-inspired spiral */}
        <path
          d="M16 25c-5 0-8.5-3.6-8.5-8.3S11 8.5 15.6 8.5c3.8 0 6.4 2.7 6.4 6 0 2.8-2 4.8-4.6 4.8-2.1 0-3.6-1.5-3.6-3.3 0-1.5 1.1-2.6 2.5-2.6"
          fill="none"
          stroke="#f7d36b"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <span>
        Ur<span className="text-teal-600">Care</span>
      </span>
    </Link>
  );
}
