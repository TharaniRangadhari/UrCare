import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page max-w-xl py-24 text-center">
      <h1 className="text-4xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-3 text-lg text-ink-700">It may have moved, or the link may be wrong.</p>
      <Link href="/" className="btn-primary mt-8">Back to home</Link>
    </div>
  );
}
