// Drone SmartScout illustration export recipe.
import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const masters = process.argv[2];
if (!masters) throw new Error('Pass the folder containing the SVG masters.');
let browser = await chromium.launch({ channel: 'chrome' });
try {
  let page = await browser.newPage();
  let sizes = { Square: [1440,1440], Shutters: [2160,1080], Arch: [1800,900],
    Skyline: [1440,1310], Glass: [1440,720], Tower: [2160,1080] };
  await fs.mkdir('static/art/atlas-v2',{recursive:true});
  for (const [name,[width,height]] of Object.entries(sizes)) {
    const svg = await fs.readFile(masters+'/'+name+'.svg','utf8');
    const data = await page.evaluate(async ({svg,width,height})=>{
      const artwork=new Image();
      const blob=new Blob([svg],{type:'image/svg+xml'});
      artwork.src=URL.createObjectURL(blob);
      await artwork.decode();
      const canvas=document.createElement('canvas');
      canvas.width=width; canvas.height=height;
      canvas.getContext('2d',{alpha:false}).drawImage(artwork,0,0,width,height);
      URL.revokeObjectURL(artwork.src);
      return canvas.toDataURL('image/webp',0.9).split(',')[1];
    },{svg,width,height});
    await fs.writeFile('static/art/atlas-v2/'+name+'.webp',Buffer.from(data,'base64'));
  }
} finally { await browser.close(); }
