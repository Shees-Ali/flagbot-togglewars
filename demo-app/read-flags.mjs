// Reads every flag in one environment from Flagsmith's public flags endpoint, the one SDKs use.
export async function readFlags({ apiUrl, environmentKey }) {
  const response = await fetch(`${apiUrl}/flags/`, {
    headers: { 'X-Environment-Key': environmentKey },
  });
  if (response.status >= 400 && response.status < 500) {
    throw new Error(
      `Flagsmith refused DEMO_ENVIRONMENT_KEY (HTTP ${response.status}). Copy it again from Environment settings > Keys.`,
    );
  }
  if (!response.ok) throw new Error(`Flagsmith answered HTTP ${response.status}`);
  return response.json();
}
