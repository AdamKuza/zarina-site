import { gallery } from './scene.js';
import { enableTilt } from './tilt.js';
import { recipient, cards } from '../catalog.js';

document.querySelector('h1').textContent = recipient;
document.title = recipient + ' · Открытки';
const list = document.querySelector('#cards');
const template = document.querySelector('#postcard');

const mount = gallery(document.querySelector('#tide'));

for (const { id, title, cover, wip } of cards) {
  const link = template.content.firstElementChild.cloneNode(true);
  link.href = 'cards/' + id + '/';
  link.querySelector('img').src = link.href + cover;
  link.querySelector('span').textContent = title;
  if (wip) {
    const badge = document.createElement('abbr');
    badge.className = 'wip';
    badge.textContent = 'WiP';
    badge.title = 'Work in Progress';
    link.title = badge.title;
    link.querySelector('.face').append(badge);
  }
  list.append(link);
  enableTilt(link, mount(link));
}
