import './site.js';
import { requestJson } from './api.js';

const form = document.querySelector('#order-form');
const track = document.querySelector('#track-form');
const steps = [...form.querySelectorAll('[data-step]')];
const back = document.querySelector('#back');
const next = document.querySelector('#next');
const message = document.querySelector('#order-message');
const address = document.querySelector('#address-fields');
let step = 0;
let submitting = false;
const requestId = crypto.randomUUID();

const phonePattern = /^(?:\+628|628|08)[0-9]{7,11}$/;
const cleanPhone = value => value.replace(/[\s()-]/g, '');
const labels = {
  quantity: 'Quantity', orderType: 'Order type', brand: 'Motorcycle brand', model: 'Model',
  vehicleType: 'Vehicle type', year: 'Model year', fullName: 'Full name', email: 'Email',
  phone: 'WhatsApp', organization: 'Organization', installation: 'Installation', delivery: 'Fulfillment',
  province: 'Province', city: 'City or regency', district: 'District', postalCode: 'Postal code',
  address: 'Address', notes: 'Notes',
};

function getOrder() {
  const order = {};
  for (const name of Object.keys(labels)) order[name] = form.elements[name].value.trim();
  if (order.delivery !== 'Deliver to address') {
    for (const name of ['province', 'city', 'district', 'postalCode', 'address']) order[name] = '';
  }
  order.consent = form.elements.consent.checked;
  order.quantity = Number(order.quantity);
  order.phone = cleanPhone(order.phone);
  return order;
}

function showStep(focus) {
  for (const [index, fields] of steps.entries()) {
    fields.hidden = index !== step;
    fields.disabled = index !== step;
  }
  document.querySelector('#step-count').textContent = 'Step ' + (step + 1) + ' of ' + steps.length;
  back.hidden = step === 0;
  next.textContent = step === steps.length - 1 ? 'Submit request' : 'Continue';
  if (step === steps.length - 1) {
    const review = document.querySelector('#order-review');
    review.replaceChildren();
    const data = getOrder();
    for (const [name, label] of Object.entries(labels)) {
      if (!data[name]) continue;
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const value = document.createElement('dd');
      term.textContent = label;
      value.textContent = data[name];
      row.append(term, value);
      review.append(row);
    }
  }
  if (focus) {
    const legend = steps[step].querySelector('legend');
    legend.tabIndex = -1;
    legend.focus();
  }
}

function syncAddress() {
  const show = form.elements.delivery.value === 'Deliver to address';
  address.hidden = !show;
  for (const input of address.querySelectorAll('input, textarea')) {
    input.disabled = !show;
    input.required = show && input.name !== 'district';
  }
}
function validateContact() {
  const phone = form.elements.phone;
  phone.setCustomValidity(phonePattern.test(cleanPhone(phone.value)) ? '' : 'Enter a valid Indonesian WhatsApp number.');
  const organization = form.elements.organization;
  organization.required = form.elements.orderType.value !== 'Personal rider';
  organization.setCustomValidity(organization.required && !organization.value.trim() ? 'Enter your organization.' : '');
}

form.elements.orderType.addEventListener('change', validateContact);
form.elements.phone.addEventListener('input', validateContact);
form.elements.organization.addEventListener('input', validateContact);
form.elements.delivery.addEventListener('change', syncAddress);
back.addEventListener('click', () => { step -= 1; message.textContent = ''; showStep(true); });
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitting) return;
  message.textContent = '';
  if (step === 1) validateContact();
  if (step < steps.length - 1) {
    if (form.reportValidity()) {
      step += 1;
      showStep(true);
    }
    return;
  }
  const order = getOrder();
  submitting = next.disabled = back.disabled = true;
  try {
    const result = await requestJson('/api/orders', { ...order, requestId });
    const confirmation = document.createElement('p');
    confirmation.setAttribute('role', 'status');
    confirmation.textContent = 'Request received. Your reference is ' + result.reference + '. Save it to check your status.';
    document.querySelector('#step-count').replaceWith(confirmation);
    form.hidden = true;
    track.elements.reference.value = result.reference;
    track.elements.email.value = order.email;
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submitting = next.disabled = back.disabled = false;
  }
});
track.addEventListener('submit', async event => {
  event.preventDefault();
  const output = document.querySelector('#track-message');
  const button = track.querySelector('button');
  button.disabled = true;
  output.textContent = 'Checking status…';
  try {
    const result = await requestJson('/api/orders/track', Object.fromEntries(new FormData(track)));
    output.textContent = result.reference + ' · ' + result.status;
  } catch (error) {
    output.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
syncAddress();
showStep(false);
