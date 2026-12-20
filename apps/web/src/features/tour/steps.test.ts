import { Cube } from "@phosphor-icons/react";
import { describe, expect, test } from "bun:test";
import { resumeAt, stepAt, type TourFacts, type TourModule, tourSteps } from "./steps.ts";

const bare: TourFacts = { miniApp: false, ai: false, bot: false, miniAppOn: false, modules: [] };
const notes: TourModule = {
  slug: "notes",
  icon: Cube,
  color: "notes",
  sections: true,
  step: { title: "Notes", text: "Thoughts", path: "/", target: "add" },
};
const quiet: TourModule = { ...notes, slug: "quiet", sections: false, step: null };
const ids = (facts: TourFacts): string[] => tourSteps(facts).map((step) => step.id);

describe("tourSteps", () => {
  test("a hub without a model, modules and bot shows only what works", () => {
    expect(ids(bare)).toEqual([
      "home",
      "chat",
      "calendar",
      "memory",
      "artifacts",
      "search",
      "settings",
      "done",
    ]);
  });

  test("a model, the bot and the Mini App bring their steps", () => {
    const all = ids({ ...bare, ai: true, bot: true, miniAppOn: true });
    for (const id of ["chats", "confirm", "jobs", "telegram", "miniapp"]) expect(all).toContain(id);
    expect(ids({ ...bare, bot: true })).not.toContain("miniapp");
  });

  test("inside the Mini App there is no palette and the tabs are shown", () => {
    const steps = tourSteps({ ...bare, miniApp: true });
    expect(steps.map((step) => step.id)).not.toContain("search");
    expect(steps.find((step) => step.id === "miniapp")?.targets).toEqual(["miniapp-tabs"]);
  });

  test("modules add their steps after the common ones", () => {
    const all = ids({ ...bare, modules: [quiet, notes] });
    expect(all.slice(2, 5)).toEqual(["modules", "sections", "module:notes"]);
    expect(all).not.toContain("module:quiet");
    expect(ids({ ...bare, modules: [quiet] })).not.toContain("sections");
  });

  test("the step of a module opens its screen and falls back to its tile", () => {
    const step = tourSteps({ ...bare, modules: [notes] }).find(
      (item) => item.id === "module:notes",
    );
    expect(step?.href).toBe("/m/notes");
    expect(step?.targets).toEqual(["notes.add", "module:notes", "module-screen"]);
  });
});

describe("where the owner stands", () => {
  const steps = tourSteps(bare);

  test("a tour goes on after what was passed", () => {
    expect(resumeAt(steps, [])).toBe("home");
    expect(resumeAt(steps, ["home", "chat"])).toBe("calendar");
    expect(
      resumeAt(
        steps,
        steps.map((step) => step.id),
      ),
    ).toBe("done");
  });

  test("a step whose part went away gives way to the next one not passed", () => {
    expect(stepAt(steps, "memory", [])?.id).toBe("memory");
    expect(stepAt(steps, "module:gone", ["home"])?.id).toBe("chat");
  });
});
