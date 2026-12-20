import { createModelGateway, type RoleClient, type UsageMeter } from "@mosaic/ai";
import { fitImage } from "./images.ts";
import type { LoadedAttachment } from "./prepare.ts";

const DESCRIBE_PROMPT =
  "Describe this image for someone who cannot see it. Transcribe all visible text and numbers exactly, keep the layout of tables and receipts, then say briefly what the picture shows. Do not guess what is not visible.";

/** Describes an image with the vision role, for a chat model that has no vision of its own */
export async function describeImage(
  role: RoleClient,
  meter: UsageMeter,
  attachment: Pick<LoadedAttachment, "bytes" | "mime">,
  signal: AbortSignal,
  redact?: (text: string) => string,
): Promise<string> {
  const picture = await fitImage(attachment.bytes, attachment.mime);
  const answer = await createModelGateway(role, redact).complete(
    {
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: DESCRIBE_PROMPT },
            {
              type: "image_url",
              image_url: {
                url: `data:${picture.mime};base64,${Buffer.from(picture.bytes).toString("base64")}`,
              },
            },
          ],
        },
      ],
      meter,
    },
    signal,
  );
  if (answer.usage) await meter.add(role, answer.usage);
  else await meter.recordUnknown(role);
  return answer.content.trim() || "(the model described nothing)";
}
