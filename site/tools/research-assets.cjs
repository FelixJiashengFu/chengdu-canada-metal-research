// Web delivery variants for the existing, approved panoramic illustration.
// Uses the same pinned development-only encoder as the company home page.
'use strict';
const path = require('node:path');
const sharp = require('../tests/node_modules/sharp');
const dir = path.join(__dirname, '../assets');
(async () => {
  for (const [stem, width, quality] of [
    ['toronto-small', 1200, 46],
    ['toronto-wide', 2172, 55]
  ]) {
    const result = await sharp(path.join(dir, 'toronto.webp'))
      .resize({ width, withoutEnlargement: true })
      .avif({ quality, effort: 5, chromaSubsampling: '4:2:0' })
      .toFile(path.join(dir, stem + '.avif'));
    console.log(stem, result.width, result.height, result.size, 'bytes');
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
