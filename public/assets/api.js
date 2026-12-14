export async function requestJson(path, payload, { token, method = 'POST' } = {}) {
  const headers = { Accept: 'application/json' };
  if (payload) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
    });
  } catch {
    throw new Error('Connection failed. Please try again.');
  }
  if (!response.headers.get('Content-Type')?.includes('application/json')) {
    throw new Error('Live order storage is unavailable on this deployment.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The request could not be completed.');
  return data;
}
