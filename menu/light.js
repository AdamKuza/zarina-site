// Reuse the same sprites for the gallery and the space behind each cover.
const sprite = (size, paint) => {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  paint(g);
  return c;
};

export const halo = sprite(256, g => {
  const wash = g.createRadialGradient(0,0,0,0,0,128);
  for (const [stop, color] of [[0,'#2baaff'],[.19,'#007bffbb'],[.48,'#005ff05c'],[.8,'#004bc411'],[1,'#003b9f00']]) {
    wash.addColorStop(stop, color);
  }
  g.fillStyle = wash;
  g.fillRect(-128,-128,256,256);
});

const spark = sprite(48, g => {
  g.drawImage(halo,-24,-24,48,48);
  g.fillStyle = '#d9f9ff';
  g.beginPath(); g.arc(0,0,3.8,0,Math.PI*2); g.fill();
});

export const glint = sprite(96, g => {
  g.drawImage(halo,-48,-48,96,96);
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(0,-38);
  g.quadraticCurveTo(2,-2,28,0);
  g.quadraticCurveTo(2,2,0,38);
  g.quadraticCurveTo(-2,2,-28,0);
  g.quadraticCurveTo(-2,-2,0,-38);
  g.fill();
});

export const bubble = sprite(48, g => {
  const rim = g.createRadialGradient(0,0,1,0,0,23);
  for (const [stop, color] of [[0,'#165fe811'],[.54,'#07174f66'],[.82,'#32ceff8a'],[.94,'#b3faffbd'],[1,'#1685ff00']]) {
    rim.addColorStop(stop,color);
  }
  g.fillStyle = rim; g.fillRect(-24,-24,48,48);
  g.lineCap='round';
  g.lineWidth=4;g.strokeStyle='#fff';
  g.beginPath();g.arc(0,0,17,3.63,4.52);g.stroke();
  g.lineWidth=2;g.strokeStyle='#8cffff';
  g.beginPath();g.arc(0,0,17,.42,1.56);g.stroke();
});

// Stable positions on resize. A separate seed prevents identical reflections.
export function points(count, seed) {
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return Array.from({length:count}, (_,i) => ({
    x:random(), y:random(), z:random(), phase:random()*6.28, flare:i%23===1
  }));
}

export function dust(g, p, x, y, t, size, alpha) {
  const flicker = .5 + .5*Math.sin(t*(.7+p.z*1.35)+p.phase);
  const a = alpha*(.12+.88*flicker*flicker);
  if (a<.035) return;
  const r = size*(p.flare ? 5+7*flicker : 2+6*p.z**3);
  g.globalAlpha = Math.min(1,a);
  g.drawImage(p.flare ? glint : spark, x-r, y-r, 2*r, 2*r);
}
