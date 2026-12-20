/** El token de `Authorization: Bearer <token>`, si la request lo trae. */
export function extractBearerToken(request: {
  headers: { authorization?: string };
}): string | undefined {
  const [type, token] = request.headers.authorization?.split(' ') ?? [];

  return type === 'Bearer' && token ? token : undefined;
}
