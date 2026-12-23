export function fail(status: number, code: string, message: string, extra: object = {}) {
  return Response.json({ error: { code, message, ...extra } }, { status });
}
