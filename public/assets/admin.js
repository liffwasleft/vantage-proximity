import './site.js';
import { requestJson } from './api.js';

const form = document.querySelector('#admin-login');
const message = document.querySelector('#admin-message');
const orders = document.querySelector('#admin-orders');

form.addEventListener('submit', async event => {
  event.preventDefault();
  const token = form.elements.token.value.trim();
  form.reset();
  const load = form.querySelector('button');
  load.disabled = true;
  orders.replaceChildren();
  message.textContent = 'Loading requests…';
  try {
    const result = await requestJson('/api/admin/orders', null, { method: 'GET', token });
    message.textContent = result.orders.length ? 'Latest requests' : 'No requests yet.';
    for (const order of result.orders) {
      const card = document.createElement('article');
      card.className = 'panel';
      const heading = document.createElement('h2');
      heading.textContent = order.reference + ' · ' + order.fullName;
      const contact = document.createElement('p');
      contact.textContent = order.email + ' · ' + order.phone;
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = order.quantity + ' kit(s) · ' + order.brand + ' ' + order.model;
      details.append(summary);
      const values = document.createElement('dl');
      values.className = 'specs';
      for (const [label, value] of Object.entries(order)) {
        if (!value) continue;
        const row = values.insertBefore(document.createElement('div'), null);
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label.replace(/([A-Z])/g, ' $1');
        description.textContent = value;
        row.append(term, description);
      }
      details.append(values);
      const edit = document.createElement('form');
      const status = document.createElement('select');
      status.setAttribute('aria-label', 'Status for ' + order.reference);
      for (const value of result.statuses) status.add(new Option(value, value));
      status.value = order.status;
      const save = document.createElement('button');
      save.textContent = 'Update status';
      edit.append(status, save);
      edit.addEventListener('submit', async event => {
        event.preventDefault();
        save.disabled = status.disabled = true;
        try {
          await requestJson('/api/admin/orders', { reference: order.reference, status: status.value }, { token, method: 'PATCH' });
          message.textContent = order.reference + ' updated.';
          order.status = status.value;
          for (const term of values.querySelectorAll('dt')) {
            if (term.textContent === 'status') term.nextElementSibling.textContent = status.value;
          }
        } catch (error) {
          message.textContent = error.message;
          status.value = order.status;
        } finally {
          save.disabled = status.disabled = false;
        }
      });
      card.append(heading, contact, details, edit);
      orders.append(card);
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    load.disabled = false;
  }
});
