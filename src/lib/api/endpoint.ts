// Existing deployments may still have the original Railway URL set explicitly.
export function apiEndpoint(value = process.env.NEXT_PUBLIC_API_URL) {
  const url = value?.replace(/\/+$/, "");
  return !url || url === "https://oqupy-prod.up.railway.app/api/v1"
    ? "https://api.openbee.in/api/v1"
    : url;
}
