import { getActiveThemeStyle } from "@mosaic/api-client/sdk";
import { serverCookieHeader } from "@/shared/api/server-session";
import { BrowserThemeColor } from "./BrowserThemeColor";

/** Sent with the page to avoid a flash of the default theme */
export async function ActiveThemeStyle() {
  const { data } = await getActiveThemeStyle({ headers: await serverCookieHeader() });
  if (!data?.css) return null;
  return (
    <>
      <style>{data.css}</style>
      <BrowserThemeColor revision={data.css} />
    </>
  );
}
