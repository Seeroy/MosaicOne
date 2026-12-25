// outlives the frame, which is mounted anew between the screens of the Mini App and of the web
let opened = false;

/** True until a screen of this launch has been shown */
export const isLaunch = (): boolean => !opened;

export function markOpened(): void {
  opened = true;
}
