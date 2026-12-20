"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

export default function NotFound() {
  const t = useTranslations("nav");
  const router = useRouter();
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <ProblemNotice
        problem={{ code: "NOT_FOUND" }}
        actionLabel={t("home")}
        onAction={() => router.push("/")}
        className="bg-surface-solid w-full max-w-md"
      />
    </main>
  );
}
