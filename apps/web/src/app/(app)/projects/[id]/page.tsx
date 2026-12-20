import { z } from "zod";
import { notFound } from "next/navigation";
import { ProjectScreen } from "@/features/projects/ProjectScreen";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // a malformed id is not a project; an unknown one gets the error state of the screen itself
  if (!z.uuid().safeParse(id).success) notFound();
  return <ProjectScreen key={id} projectId={id} />;
}
