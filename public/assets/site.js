const menu = document.querySelector('.menu');
const nav = document.querySelector('#nav');
const mobile = matchMedia('(max-width: 760px)');

function syncMenu() {
  menu.hidden = !mobile.matches;
  menu.setAttribute('aria-expanded', 'false');
  nav.hidden = mobile.matches;
}
mobile.addEventListener('change', syncMenu);
menu.addEventListener('click', () => {
  nav.hidden = !nav.hidden;
  menu.setAttribute('aria-expanded', String(!nav.hidden));
});
syncMenu();

const hardware = {
  box: ['control-box', 'Final Beta ABS control box', 'Control box', 'Behind the front panel, the ABS box connects all three sensors to the ESP32.'],
  right: ['sensor-right', 'Round right ultrasonic sensor', 'Right sensor', 'Mounted on the right side panel, this sensor picks up vehicles approaching the rider from the right.'],
  left: ['sensor-left', 'Round left ultrasonic sensor', 'Left sensor', 'On the left side panel, this sensor measures the gap to traffic alongside the bike.'],
  rear: ['sensor-rear', 'Round rear ultrasonic sensor', 'Rear sensor', 'Facing back from the tail, this sensor monitors traffic directly behind the rider.'],
};
const tourButtons = [...document.querySelectorAll('[data-hardware]')];
for (const button of tourButtons) {
  button.addEventListener('click', () => {
    const [image, alt, title, description] = hardware[button.dataset.hardware];
    const preview = document.querySelector('#tour-image');
    preview.src = '/assets/' + image + '.webp';
    preview.alt = alt;
    document.querySelector('#tour-detail h3').textContent = title;
    document.querySelector('#tour-detail p').textContent = description;
    for (const tab of tourButtons) tab.setAttribute('aria-pressed', String(tab === button));
  });
}
