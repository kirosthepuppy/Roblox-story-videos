export const api = async (url, method = 'GET', body) => {
  let r;
  try {
    r = await fetch(url, {method, headers: body ? {'content-type': 'application/json'} : {}, body: body && JSON.stringify(body)});
  } catch { throw new Error('Cannot reach the studio. Check that your Codespace is running.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(j?.error || 'The studio did not answer. Reload the page.');
  return j;
};
