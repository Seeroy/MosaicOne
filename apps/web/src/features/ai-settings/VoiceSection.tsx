"use client";

import {
  getVoiceRepliesOptions,
  getVoiceRepliesQueryKey,
  setVoiceRepliesMutation,
  type VoiceReplies,
} from "@mosaic/api-client";
import { ListCard } from "@mosaic/ui/components/list-card";
import { PageSection } from "@mosaic/ui/components/page-section";
import { Segmented } from "@mosaic/ui/components/segmented";
import { SettingLine } from "@mosaic/ui/components/setting-line";
import {
  Gauge,
  Microphone,
  SpeakerHigh,
  SpeakerSlash,
  TerminalWindow,
  UserSound,
  Waveform,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { AutosaveInput } from "@/shared/forms/AutosaveInput";

const MODES = [
  { value: "never", icon: SpeakerSlash },
  { value: "command", icon: TerminalWindow },
  { value: "voice", icon: Microphone },
  { value: "always", icon: SpeakerHigh },
] as const;

// a comma works as a decimal point
const toSpeed = (typed: string): number => Number(typed.replace(",", "."));
const fitsSpeed = (typed: string): boolean => toSpeed(typed) >= 0.5 && toSpeed(typed) <= 2;

export function VoiceSection() {
  const t = useTranslations("aiSettings.behaviour.voice");
  const queryClient = useQueryClient();
  const stored = useQuery(getVoiceRepliesOptions());
  const save = useMutation({
    ...setVoiceRepliesMutation(),
    // one after another, or a slower early answer would undo a later choice
    scope: { id: "voice-replies" },
    meta: QUIET_SUCCESS,
    onSuccess: (saved) => queryClient.setQueryData(getVoiceRepliesQueryKey(), saved),
  });
  if (!stored.data) return <FailureNotice error={stored.error} />;
  const shown: VoiceReplies = save.isPending ? save.variables.body : stored.data;
  const change = (patch: Partial<VoiceReplies>): void =>
    save.mutate({ body: { ...shown, ...patch } });

  return (
    <PageSection id="voice-replies" title={t("title")} hint={t("hint")}>
      <ListCard>
        <SettingLine icon={Waveform} title={t("mode")} note={t("modeHint")}>
          <Segmented
            label={t("mode")}
            value={shown.mode}
            onChange={(mode) => change({ mode })}
            options={MODES.map((mode) => ({ ...mode, label: t(`modes.${mode.value}`) }))}
          />
        </SettingLine>
        {shown.mode !== "never" && (
          <>
            <SettingLine
              icon={UserSound}
              title={t("voice")}
              note={t("voiceHint")}
              htmlFor="voice-name"
            >
              <AutosaveInput
                id="voice-name"
                className="w-40"
                maxLength={60}
                value={shown.voice}
                fits={(typed) => typed.trim() !== ""}
                onSave={(typed) => change({ voice: typed.trim() })}
              />
            </SettingLine>
            <SettingLine icon={Gauge} title={t("speed")} htmlFor="voice-speed">
              <AutosaveInput
                id="voice-speed"
                inputMode="decimal"
                className="w-24 font-mono"
                value={String(shown.speed)}
                fits={fitsSpeed}
                onSave={(typed) => change({ speed: toSpeed(typed) })}
              />
            </SettingLine>
          </>
        )}
      </ListCard>
    </PageSection>
  );
}
