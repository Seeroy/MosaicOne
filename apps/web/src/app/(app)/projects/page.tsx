import { Page } from "@mosaic/ui/components/page";
import { ProjectList } from "@/features/projects/ProjectList";

export const dynamic = "force-dynamic";

export default function ProjectsPage() {
  return (
    <Page className="max-sm:px-3 max-sm:py-4">
      <ProjectList limit={Number.POSITIVE_INFINITY} />
    </Page>
  );
}
