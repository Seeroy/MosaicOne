import { ImportDone } from "./ImportDone.tsx";
import { ImportFailureNotice } from "./ImportFailureNotice.tsx";
import { fill } from "./import-fill.ts";
import { ImportPicker } from "./ImportPicker.tsx";
import { ImportPreview } from "./ImportPreview.tsx";
import { ImportWorking } from "./ImportWorking.tsx";
import { storedFailure } from "./import-api.ts";
import { strings } from "./strings.ts";
import { useImport } from "./useImport.ts";

/** Pick a source and a file, watch it being read, look at what it holds and say yes */
export function ImportFlow({ onImported }: { onImported?: (() => void) | undefined }) {
  const t = strings();
  const flow = useImport(onImported);
  const { job, percent } = flow;

  if (flow.failure) return <ImportFailureNotice t={t} code={flow.failure} onRetry={flow.reset} />;
  if (flow.unreachable) return <ImportFailureNotice t={t} code="NETWORK" onRetry={flow.reload} />;
  if (percent !== null)
    return <ImportWorking label={fill(t.import.uploading, { percent })} percent={percent} />;
  if (flow.reading) return <ImportWorking label={t.import.reading} />;

  if (job) {
    switch (job.status) {
      case "uploading":
        break;
      case "queued":
        return <ImportWorking label={t.import.reading} />;
      case "applying":
        return <ImportWorking label={t.import.applying} />;
      case "ready":
        return (
          <ImportPreview
            t={t}
            found={job}
            onApply={() => flow.apply(job.id)}
            onCancel={() => flow.cancel(job.id)}
          />
        );
      case "failed":
        return (
          <ImportFailureNotice t={t} code={storedFailure(job.errorCode)} onRetry={flow.reset} />
        );
      case "done":
        return <ImportDone t={t} job={job} onAgain={flow.reset} />;
      default:
        return job.status satisfies never;
    }
  }

  return <ImportPicker t={t} onChoose={flow.send} />;
}
