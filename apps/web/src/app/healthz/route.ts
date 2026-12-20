// the Docker probe: the web server is up, whatever the api is doing
export function GET(): Response {
  return Response.json({ status: "ok" });
}
