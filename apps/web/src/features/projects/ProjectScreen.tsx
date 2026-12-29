"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import { Page } from "@mosaic/ui/components/page";
import { useItemTitle } from "@mosaic/ui/lib/page-title";
import { useTranslations } from "next-intl";
import { RelatedBlock } from "@/features/links/RelatedBlock";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { InstructionCard } from "./InstructionCard";
import { KnowledgeCard } from "./KnowledgeCard";
import { MemoryCard } from "./MemoryCard";
import { ProjectChats } from "./ProjectChats";
import { ProjectHeader } from "./ProjectHeader";
import { ProjectSettingsCard } from "./ProjectSettingsCard";
import { RecordsCard } from "./RecordsCard";
import { TelegramTopicCard } from "./TelegramTopicCard";
import { useProject } from "./useProjects.ts";

export function ProjectScreen({ projectId }: { projectId: string }) {
  const common = useTranslations("common");
  const { query } = useProject(projectId);
  const data = query.data;
  useItemTitle(data?.project.title);

  return (
    <Page className="max-sm:px-3 max-sm:py-4">
      {query.isError && (
        <ProblemNotice
          problem={toProblem(query.error)}
          actionLabel={common("retry")}
          onAction={() => void query.refetch()}
        />
      )}
      {data && (
        <>
          <ProjectHeader project={data.project} />
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-4">
              <ProjectChats projectId={projectId} chats={data.chats} />
              <InstructionCard project={data.project} />
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <Card className="shrink-0 p-4 sm:p-5">
                <RelatedBlock record={{ type: "core/project", id: projectId }} />
              </Card>
              <KnowledgeCard project={data.project} files={data.files} />
              <RecordsCard project={data.project} records={data.records} total={data.recordCount} />
              <MemoryCard project={data.project} memory={data.memory} />
              <ProjectSettingsCard project={data.project} />
              <TelegramTopicCard project={data.project} />
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
