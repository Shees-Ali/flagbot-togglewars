// Asks Flagsmith whether one flag is on, using the same public flags endpoint an SDK uses.
export async function readFlag({ apiUrl, environmentKey, flagName }) {
  const response = await fetch(`${apiUrl}/flags/`, {
    headers: { 'X-Environment-Key': environmentKey },
  });
  if (!response.ok) throw new Error(`Flagsmith answered ${response.status}`);
  const flags = await response.json();
  const flag = flags.find((item) => item.feature.name === flagName);
  if (!flag) throw new Error(`No flag named ${flagName} in this environment`);
  return flag.enabled;
}
