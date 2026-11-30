// Draws the app icons from the app's own ball mark: the white ball on the brand
// purple. build/icon.png follows Apple's grid (an 824px rounded square in a
// 1024 canvas, with a soft shadow); build/icon-win.png fills the square almost
// edge to edge, as Windows icons do. Run it again after swapping
// assets/images/ball-mark.png:  npm run icon  (from desktop/)

const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const ball = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'images', 'ball-mark.png'));

const VARIANTS = [
  { file: 'icon.png', body: 824, radius: 185, shadow: true },
  { file: 'icon-win.png', body: 984, radius: 196, shadow: false },
];

const draw = ({ body, radius, shadow }) => `(async () => {
  const size = 1024, body = ${body}, inset = (size - body) / 2, radius = ${radius};
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.save();
  if (${shadow}) {
    ctx.shadowColor = 'rgba(0,0,0,0.30)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
  }
  const fill = ctx.createLinearGradient(0, inset, 0, inset + body);
  fill.addColorStop(0, '#8B5CF6');
  fill.addColorStop(1, '#5B21B6');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(inset, inset, body, body, radius);
  ctx.fill();
  ctx.restore();

  const img = new Image();
  img.src = 'data:image/png;base64,${ball.toString('base64')}';
  await img.decode();
  const mark = body * 0.62;
  ctx.drawImage(img, (size - mark) / 2, (size - mark) / 2, mark, mark);
  return canvas.toDataURL('image/png');
})()`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('about:blank');
  for (const variant of VARIANTS) {
    const dataUrl = await win.webContents.executeJavaScript(draw(variant));
    const out = path.join(__dirname, '..', 'build', variant.file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`Wrote ${out}`);
  }
  app.quit();
});
