/** Called only on the profile returned by the configured OIDC provider. */
export function hasRequiredClaim(
  profile: Record<string, unknown>,
  name: string,
  requiredValue: string,
): boolean {
  if (!name || !requiredValue) return false;

  const value = profile[name];
  return (
    value === requiredValue ||
    (Array.isArray(value) && value.includes(requiredValue))
  );
}
