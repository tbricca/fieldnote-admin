import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="text-sm font-medium text-accent">404</p>
      <h1 className="mt-2 font-display text-2xl font-medium">This page isn&apos;t in the console</h1>
      <p className="mt-2 text-sm text-slate">It may have moved, or the link is from an older demo.</p>
      <Link href="/" className="mt-6 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-white">
        Back to Home
      </Link>
    </div>
  );
}
