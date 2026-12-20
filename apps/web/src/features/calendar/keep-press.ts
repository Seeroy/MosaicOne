import type { SyntheticEvent } from "react";

// pressing a control must not start a drag, create an event or open the card
export const keep = (event: SyntheticEvent): void => event.stopPropagation();
