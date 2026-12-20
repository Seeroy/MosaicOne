import type { ProviderModel } from "@mosaic/sdk";
import { z } from "zod";

// the /models of OpenRouter, which many other routers copy; every field past the id is optional
const ModelListSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      architecture: z.object({ input_modalities: z.array(z.string()).catch([]) }).optional(),
      supported_parameters: z.array(z.string()).optional(),
      context_length: z.number().int().positive().optional().catch(undefined),
    }),
  ),
});

/** What a list says about each model wins over the guess by name; what it does not say stays guessed */
export function modelsFromList(
  body: unknown,
  guess: (id: string) => ProviderModel,
): ProviderModel[] {
  return ModelListSchema.parse(body)
    .data.map((model) => {
      const guessed = guess(model.id);
      const input = model.architecture?.input_modalities;
      const parameters = model.supported_parameters;
      return {
        ...guessed,
        ...(input && { vision: input.includes("image"), audio: input.includes("audio") }),
        ...(parameters && {
          tools: parameters.includes("tools"),
          reasoning: parameters.includes("reasoning"),
        }),
        ...(model.context_length !== undefined && { contextTokens: model.context_length }),
      };
    })
    .toSorted((a, b) => a.id.localeCompare(b.id));
}
