"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import { Logo } from "@mosaic/ui/components/logo";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ThemeToggle } from "@/shared/theme/ThemeToggle";
import { MosaicField } from "./MosaicField";
import { useLoginFlow } from "./useLoginFlow";
import { LoginBody } from "./LoginBody";

const EASE = [0.22, 1, 0.36, 1] as const;

export function LoginScreen() {
  const flow = useLoginFlow();
  return (
    <MotionConfig reducedMotion="user">
      <MosaicField />
      <div className="fixed top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      <main className="grid min-h-dvh place-items-center px-4 py-10">
        <div className="flex w-full max-w-[440px] flex-col items-center gap-6">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <Logo />
          </motion.div>
          <motion.div
            className="w-full"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
          >
            <Card>
              <div aria-live="polite">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={flow.state.kind}
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.22, ease: EASE }}
                  >
                    <LoginBody flow={flow} />
                  </motion.div>
                </AnimatePresence>
              </div>
            </Card>
          </motion.div>
        </div>
      </main>
    </MotionConfig>
  );
}
