const statuses = ['Received', 'Fitment review', 'Awaiting confirmation', 'In production',
  'QA check', 'Ready', 'Completed', 'Cancelled'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^(?:\+628|628|08)[0-9]{7,11}$/;
const referencePattern = /^VTG-[0-9A-F]{24}$/;
const requestIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const required = { fullName: 120, email: 254, phone: 24, brand: 80, model: 80 };
const optional = { organization: 120, year: 4, province: 80, city: 80, district: 80,
  postalCode: 5, address: 400, notes: 1000 };
const options = {
  orderType: ['Personal rider', 'Fleet or business', 'OEM or pilot partner'],
  vehicleType: ['Electric motorcycle', 'Conventional motorcycle', 'Other'],
  installation: ['Discuss with the team', 'Request installation', 'Kit only'],
  delivery: ['Confirm delivery later', 'Deliver to address'],
};

class InvalidRequest extends Error {}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

async function readBody(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) {
    throw new InvalidRequest('Send a JSON request.');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new InvalidRequest('Enter request details.');
  const decoder = new TextDecoder();
  let size = 0;
  let raw = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 12000) {
      await reader.cancel();
      throw new InvalidRequest('Request is too large.');
    }
    raw += decoder.decode(value, { stream: true });
  }
  let data;
  try {
    data = JSON.parse(raw + decoder.decode());
  } catch {
    throw new InvalidRequest('Send valid JSON.');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new InvalidRequest('Enter request details.');
  return data;
}

function stringField(value, max, field, mandatory = false) {
  if (value == null && !mandatory) return '';
  if (typeof value !== 'string' || value.length > max || (mandatory && !value.trim())) {
    throw new InvalidRequest('Check the value for ' + field + '.');
  }
  return value.trim();
}

function validateOrder(body) {
  const order = {};
  for (const [key, max] of Object.entries(required)) order[key] = stringField(body[key], max, key, true);
  for (const [key, max] of Object.entries(optional)) order[key] = stringField(body[key], max, key);
  for (const [key, values] of Object.entries(options)) {
    if (!values.includes(body[key])) throw new InvalidRequest('Choose a valid ' + key + '.');
    order[key] = body[key];
  }
  if (!Number.isInteger(body.quantity) || body.quantity < 1 || body.quantity > 500) {
    throw new InvalidRequest('Quantity must be between 1 and 500.');
  }
  order.quantity = body.quantity;
  order.email = order.email.toLowerCase();
  if (!emailPattern.test(order.email) || !phonePattern.test(order.phone)) {
    throw new InvalidRequest('Enter a valid email address and Indonesian WhatsApp number.');
  }
  if (order.year && !/^\d{4}$/.test(order.year)) throw new InvalidRequest('Enter a four-digit model year.');
  if (order.orderType !== 'Personal rider' && !order.organization) throw new InvalidRequest('Enter your organization.');
  if (order.delivery === 'Deliver to address') {
    if (!(order.province && order.city && order.address && /^\d{5}$/.test(order.postalCode))) {
      throw new InvalidRequest('Complete the delivery address and five-digit postal code.');
    }
  } else {
    for (const key of ['province', 'city', 'district', 'postalCode', 'address']) order[key] = '';
  }
  if (body.consent !== true) throw new InvalidRequest('Privacy consent is required.');
  order.consent = true;
  return order;
}

async function submit(request, db) {
  const body = await readBody(request);
  const requestId = stringField(body.requestId, 36, 'request ID', true);
  if (!requestIdPattern.test(requestId)) throw new InvalidRequest('Invalid request ID.');
  const order = validateOrder(body);
  const details = JSON.stringify(order);
  const reference = 'VTG-' + crypto.randomUUID().replaceAll('-', '').slice(0, 24).toUpperCase();
  await db.prepare('INSERT INTO orders (request_id, reference, email, details) VALUES (?, ?, ?, ?) ON CONFLICT (request_id) DO NOTHING')
    .bind(requestId, reference, order.email, details).run();
  const stored = await db.prepare('SELECT reference, details, status FROM orders WHERE request_id = ?').bind(requestId).first();
  if (stored.details !== details) return json({ error: 'The request changed after submission. Refresh to start a new request.' }, 409);
  return json({ reference: stored.reference, status: stored.status }, stored.reference === reference ? 201 : 200);
}

function readReference(body) {
  const reference = stringField(body.reference, 32, 'reference', true).toUpperCase();
  if (!referencePattern.test(reference)) throw new InvalidRequest('Enter a valid Vantage reference.');
  return reference;
}

async function track(request, db) {
  const body = await readBody(request);
  const reference = readReference(body);
  const email = stringField(body.email, 254, 'email', true).toLowerCase();
  if (!emailPattern.test(email)) throw new InvalidRequest('Enter a valid email address.');
  const order = await db.prepare('SELECT reference, status FROM orders WHERE reference = ? AND email = ?')
    .bind(reference, email).first();
  return order ? json(order) : json({ error: 'No request matched that reference and email.' }, 404);
}

async function allowed(request, secret) {
  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ') || auth.length > 512 || !secret) return false;
  const encoder = new TextEncoder();
  const [expected, received] = await Promise.all(
    [secret, auth.slice(7)].map(value => crypto.subtle.digest('SHA-256', encoder.encode(value))),
  );
  const expectedBytes = new Uint8Array(expected);
  const receivedBytes = new Uint8Array(received);
  let difference = 0;
  for (let index = 0; index < expectedBytes.length; index += 1) {
    difference |= expectedBytes[index] ^ receivedBytes[index];
  }
  return difference === 0;
}

async function admin(request, env) {
  if (!await allowed(request, env.ORDER_ADMIN_TOKEN)) return json({ error: 'Admin authentication required.' }, 401);
  if (request.method === 'GET') {
    const { results } = await env.ORDERS.prepare('SELECT reference, status, details, created_at AS createdAt FROM orders ORDER BY created_at DESC LIMIT 100').all();
    return json({ statuses, orders: results.map(({ details, ...order }) => ({ ...JSON.parse(details), ...order })) });
  }
  const body = await readBody(request);
  const reference = readReference(body);
  if (!statuses.includes(body.status)) throw new InvalidRequest('Choose a valid status.');
  const result = await env.ORDERS.prepare("UPDATE orders SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE reference = ?")
    .bind(body.status, reference).run();
  return result.meta.changes ? json({ reference, status: body.status }) : json({ error: 'Request not found.' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.headers.get('Origin') && request.headers.get('Origin') !== url.origin) {
      return json({ error: 'This request must come from the Vantage site.' }, 403);
    }
    if (!env.ORDERS) return json({ error: 'Live order storage is unavailable on this deployment.' }, 503);
    try {
      if (url.pathname === '/api/orders' && request.method === 'POST') return await submit(request, env.ORDERS);
      if (url.pathname === '/api/orders/track' && request.method === 'POST') return await track(request, env.ORDERS);
      if (url.pathname === '/api/admin/orders' && ['GET', 'PATCH'].includes(request.method)) return await admin(request, env);
      return json({ error: 'Unknown order API route or method.' }, 404);
    } catch (error) {
      if (error instanceof InvalidRequest) return json({ error: error.message }, 400);
      return json({ error: 'The order service is temporarily unavailable. Please try again.' }, 503);
    }
  },
};
