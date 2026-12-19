import { Suspense } from "react";

/** Public shareable report. TODO (Day 5): load by id, strip email and company. */
async function ReportBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <h1 className="text-2xl font-semibold">Report {id}</h1>;
}

export default function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-24">
      <Suspense fallback={<p>Loading report…</p>}>
        <ReportBody params={params} />
      </Suspense>
    </main>
  );
}
