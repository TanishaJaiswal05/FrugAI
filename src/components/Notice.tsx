import Link from "next/link";
import { primaryButton } from "@/components/ui";

/** Full-page message with one way forward: empty, invalid and 404 states. */
export default function Notice({
  title,
  body,
  href = "/",
  action,
}: {
  title: string;
  body: string;
  href?: string;
  action: string;
}) {
  return (
    <section className="mx-auto flex min-h-[60svh] max-w-md flex-col items-center justify-center text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 text-base leading-relaxed text-ink-soft">{body}</p>
      <Link href={href} className={`${primaryButton} mt-7`}>
        {action}
      </Link>
    </section>
  );
}
