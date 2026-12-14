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
  mimo: ['mimo', 'MIMO EV side layout', 'Three zones around the bike',
    'Left, right, and rear sensors monitor traffic from 20 to 100 cm. Both dashboard indicators respond to a rear alert.'],
  box: ['control-box', 'Black ABS control box', 'Concealed control box',
    'The black ABS enclosure houses the ESP32 and wiring. Its sliding covers provide access to the electronics.'],
  dash: ['dashboard', 'Two yellow MIMO EV dashboard indicators', 'Two yellow dashboard signs',
    'The indicators show the direction of nearby traffic. As it gets closer, the signs flash faster and with greater brightness.'],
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
