import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <p>
        This address has no page. <Link href="/">Return to nerathos.com</Link>
      </p>
    </main>
  );
}
