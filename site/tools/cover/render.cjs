'use strict';
// Draws the US cover in a headless browser. Needs Playwright, nothing else, and takes a few minutes.
//   node site/tools/cover/render.cjs cover.png [width height samples]
// The published files were then graded a little lighter and saved as WebP and AVIF.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [, , out, width = '2200', height = '920', samples = '4'] = process.argv;
const camera = { CAM: 'vec3(-12.,6.,-56.)', PITCH: '.41', YAW: '.115', FOC: '1.10', SHIFT: '0.01' };
let source = fs.readFileSync(path.join(__dirname, 'scene.glsl'), 'utf8');
for (const [key, value] of Object.entries(camera)) source = source.replace(new RegExp('\\b' + key + '\\b'), value);

(async () => {
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  });
  const page = await browser.newPage();
  await page.setContent('<canvas id="tile"></canvas><canvas id="whole"></canvas>');
  await page.evaluate(
    ({ source, W, H }) => {
      const T = 256;
      const tile = document.getElementById('tile');
      tile.width = tile.height = T;
      const gl = tile.getContext('webgl2', { preserveDrawingBuffer: true });
      const compile = (kind, text) => {
        const shader = gl.createShader(kind);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        return shader;
      };
      const corner =
        '#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}';
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, corner));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, source));
      gl.linkProgram(program);
      gl.useProgram(program);
      const at = name => gl.getUniformLocation(program, name);
      const whole = document.getElementById('whole');
      whole.width = W;
      whole.height = H;
      const paper = whole.getContext('2d');
      window.draw = (x, y, S) => {
        gl.viewport(0, 0, T, T);
        gl.uniform2f(at('res'), W, H);
        gl.uniform2f(at('off'), x, H - y - T);
        gl.uniform1f(at('samples'), S);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.finish();
        paper.drawImage(tile, x, y);
      };
    },
    { source, W: Number(width), H: Number(height) }
  );
  for (let y = 0; y < Number(height); y += 256)
    for (let x = 0; x < Number(width); x += 256)
      await page.evaluate(([x, y, S]) => window.draw(x, y, S), [x, y, Number(samples)]);
  const data = await page.evaluate(() => document.getElementById('whole').toDataURL('image/png'));
  fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
  await browser.close();
})().catch(error => {
  console.error(error.message);
  process.exit(1);
});
