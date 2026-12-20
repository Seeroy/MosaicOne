import { type Problem, toProblem } from "../api/problem.ts";

export interface FailedUpload {
  /** tells two files of one name apart */
  key: string;
  name: string;
  problem: Problem;
}

export interface Uploaded<Sent> {
  sent: Sent[];
  failed: FailedUpload[];
}

/** One by one, so a batch never holds every file in memory; a failure does not stop the rest */
export async function uploadEach<Sent>(
  files: readonly File[],
  send: (file: File) => Promise<Sent>,
  refuse: (file: File) => Problem | null = () => null,
): Promise<Uploaded<Sent>> {
  const result: Uploaded<Sent> = { sent: [], failed: [] };
  for (const file of files) {
    const fail = (problem: Problem): void => {
      result.failed.push({ key: crypto.randomUUID(), name: file.name, problem });
    };
    const refused = refuse(file);
    if (refused !== null) {
      fail(refused);
      continue;
    }
    try {
      result.sent.push(await send(file));
    } catch (error: unknown) {
      fail(toProblem(error));
    }
  }
  return result;
}
