/** the `:params` of the screen path and the query string */
export interface ScreenProps {
  /** the path of the screen as the manifest declares it, so one component can serve several of them */
  path: string;
  params: Readonly<Record<string, string>>;
  query: Readonly<Record<string, string>>;
}
