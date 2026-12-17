const tones = [
  "bg-teal-100 text-teal-800",
  "bg-kowhai-300/60 text-ink-900",
  "bg-sand-200 text-ink-900",
  "bg-teal-700 text-white",
];

export function Avatar({
  label,
  size = "md",
  tone = 0,
}: {
  label: string;
  size?: "sm" | "md" | "lg";
  tone?: number;
}) {
  const s = { sm: "h-10 w-10 text-sm", md: "h-14 w-14 text-lg", lg: "h-20 w-20 text-2xl" }[size];
  return (
    <div
      aria-hidden
      className={`${s} ${tones[tone % tones.length]} flex shrink-0 items-center justify-center rounded-full font-bold`}
    >
      {label}
    </div>
  );
}
