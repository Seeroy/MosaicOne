import { getSystemInfo } from "@mosaic/api-client/sdk";

/** A proxy before a stopped api answers 500 and above */
export async function reachHub(): Promise<boolean> {
  const { response } = await getSystemInfo({ retry: 0, timeout: 5_000 });
  return response !== undefined && response.status < 500;
}
