import { Button } from "@mosaic/ui/components/ui/button";
import { useState } from "react";

function PingScreen() {
  const [answer, setAnswer] = useState<string>("");
  return (
    <section className="flex flex-col items-start gap-3 p-6">
      <h1 className="text-xl font-semibold">Ping</h1>
      <Button
        variant="primary"
        onClick={() => {
          setAnswer("pong");
        }}
      >
        Ping
      </Button>
      <p className="text-muted-foreground" data-testid="ping-answer">
        {answer}
      </p>
    </section>
  );
}

function PingBadge() {
  return <span className="text-accent-text text-sm">ping</span>;
}

export const components = { PingScreen, PingBadge };
