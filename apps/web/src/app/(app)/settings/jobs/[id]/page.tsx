import { notFound } from "next/navigation";
import { z } from "zod";
import { JobPage } from "@/features/jobs/JobPage";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ run?: string }>;
}) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const run = z.uuid().safeParse((await searchParams).run);
  return <JobPage jobId={id.data} openRunId={run.success ? run.data : null} />;
}
