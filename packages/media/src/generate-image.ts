import { type ImageSize, type RoleClient, toAiError, type UsageMeter } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import { z } from "zod";
import { MediaErrors } from "./errors.ts";
import { billedUsage, meterMedia } from "./media-meter.ts";

const ImageResponseSchema = z.object({
  data: z.array(z.object({ b64_json: z.string().optional(), url: z.string().optional() })).min(1),
  usage: z.unknown().optional(),
});

export interface GeneratedImage {
  bytes: Uint8Array;
}

/** One image from the `image` role: providers answer with base64 or with an address, both are handled */
export async function generateImage(
  role: RoleClient,
  meter: UsageMeter,
  options: { prompt: string; size: ImageSize },
  signal: AbortSignal,
): Promise<GeneratedImage> {
  try {
    const body = role.adapter.imageRequest?.(options) ?? {
      prompt: options.prompt,
      n: 1,
      size: options.size,
    };
    const answered = await role.client.images
      .generate({ ...body, model: role.model }, { signal })
      .withResponse();
    const response = ImageResponseSchema.parse(answered.data);
    await meterMedia(role, meter, billedUsage(role, answered.response, response.usage));
    const first = response.data[0];
    if (first?.b64_json) return { bytes: new Uint8Array(Buffer.from(first.b64_json, "base64")) };
    if (first?.url) {
      // the address is the provider's: it goes through the guarded fetch like any request of ours
      const download = await role.connection.fetch(first.url, { signal });
      if (!download.ok) throw new AppError(MediaErrors.ATTACHMENT_UNREADABLE);
      return { bytes: new Uint8Array(await download.arrayBuffer()) };
    }
    throw new AppError(MediaErrors.ATTACHMENT_UNREADABLE);
  } catch (error: unknown) {
    if (signal.aborted || error instanceof AppError) throw error;
    throw toAiError(error);
  }
}
