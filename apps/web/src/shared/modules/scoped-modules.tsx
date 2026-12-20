import { PackageArea } from "@mosaic/ui/components/package-area";
import * as Modals from "@mosaic/ui/modals";
import * as ReactDom from "react-dom";

/** a portal of its own and a window of the modal stack leave the screen of a package, so both are wrapped in its area */
export function scopedModules(slug: string): Record<string, unknown> {
  const createPortal: typeof ReactDom.createPortal = (children, container, key) =>
    ReactDom.createPortal(<PackageArea slug={slug}>{children}</PackageArea>, container, key);
  const defineModal: typeof Modals.defineModal = ({ component: Window, ...options }) =>
    Modals.defineModal({
      ...options,
      component: (props) => (
        <PackageArea slug={slug}>
          <Window {...props} />
        </PackageArea>
      ),
    });
  const reactDom = { ...ReactDom, createPortal };
  return {
    // a bundle takes `default` when there is one, so it has to be the wrapped object too
    "react-dom": { ...reactDom, default: reactDom },
    "@mosaic/ui/modals": { ...Modals, defineModal },
  };
}
