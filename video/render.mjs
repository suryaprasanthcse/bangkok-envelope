/* global Buffer, console, process, URL, window */

import { execFile as execFileCallback, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';

const execFile = promisify(execFileCallback);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const video = join(root, 'video');
const out = join(video, 'out');
const work = join(out, 'frames');
const fps = 30;
const viewport = { width: 1920, height: 1080 };
const demoUrl = 'http://127.0.0.1:4317/';
const actions = process.argv.slice(2);
const localMap = actions.includes('--local-map');
const narrationOnly = actions.includes('--narration-only');
const tamil = actions.includes('--tamil');
if (actions.length > 1 || actions.some((arg) => !['--local-map', '--narration-only', '--tamil'].includes(arg))) {
  throw new Error('Usage: node video/render.mjs [--local-map | --narration-only | --tamil]');
}

function run(command, args, cwd = root) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit', windowsHide: true });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with ${signal ?? code}`));
    });
  });
}

function stamp(seconds) {
  return new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace('.', ',');
}

function readScript(md) {
  const cues = Array.from(md.matchAll(/^\| ([^|]+?) \| (\d+(?:\.\d+)?) \| (\d+(?:\.\d+)?) \| ([\w-]+) \| ([^|]+?) \| ([^|]+?) \|$/gm),
    ([, section, start, end, visual, caption, sources]) => ({
      section, start: Number(start), end: Number(end), visual,
      caption: caption.replaceAll('<br>', '\n'), sources,
    }));
  if (cues.length === 0 || cues[0].start !== 0 || cues.some((cue, i) =>
    cue.start >= cue.end || (i > 0 && cue.start !== cues[i - 1].end))) {
    throw new Error('The script table must contain contiguous, non-empty cues.');
  }
  return cues;
}

function readNarration(md, total) {
  const cues = Array.from(md.matchAll(/^\| (\d+(?:\.\d+)?) \| (\d+(?:\.\d+)?) \| ([^|]+?) \| [^|]+? \|$/gm),
    ([, start, end, caption]) => ({ start: Number(start), end: Number(end), caption }));
  if (!cues.length || cues.at(-1).end !== total || cues.some((cue, i) =>
    cue.start >= cue.end || (i > 0 && cue.start !== cues[i - 1].end))) {
    throw new Error('Narration must have contiguous, non-empty cues ending with the picture.');
  }
  return cues;
}

function writeSubtitles(name, cues) {
  return writeFile(join(video, name), cues.map((cue, index) =>
    `${index + 1}\n${stamp(cue.start)} --> ${stamp(cue.end)}\n${cue.caption}\n`).join('\n'));
}

async function serveScenes() {
  const assets = new Map(await Promise.all([
    ['index.html', 'text/html'], ['style.css', 'text/css'], ['art.js', 'text/javascript'],
  ].map(async ([name, contentType]) => [`/${name}`, {
    contentType, data: await readFile(join(video, 'scenes', name)),
  }])));
  const server = createServer((request, response) => {
    const asset = assets.get(request.url);
    if (!asset) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': `${asset.contentType}; charset=utf-8` }).end(asset.data);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
}

function showScene(page, cue, total, transition = 1) {
  const isDemo = cue.section === 'Live demo';
  return page.evaluate((model) => window.renderScene(model), {
    section: isDemo && localMap ? 'Live demo · local site map' : cue.section,
    visual: cue.visual, caption: cue.caption, progress: cue.end / total, transition,
    demoUrl: isDemo ? demoUrl : null,
  });
}

async function shot(page, name) {
  await page.screenshot({ path: join(work, name), type: 'jpeg', quality: 95 });
}

function durationInFrames(cue) {
  return Math.round(cue.end * fps) - Math.round(cue.start * fps);
}

async function illustrate(page, cue, total) {
  const animated = /^e[1-6]$/.test(cue.visual);
  const samples = animated ? [0, .16, .39, .64, .86, 1] : [1];
  const list = [];
  for (const [index, position] of samples.entries()) {
    await showScene(page, cue, total, position);
    const file = `card-${cue.start}-${index}.jpg`;
    await shot(page, file);
    const frames = index < samples.length - 1 ? 4 : durationInFrames(cue) - 4 * index;
    list.push({ file, frames });
  }
  return list;
}

async function focus(locator) {
  await locator.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'nearest' });
    element.animate(
      [{ outline: '3px solid #126b55', outlineOffset: '3px' },
        { outline: '3px solid transparent', outlineOffset: '3px' }],
      { duration: 2100, easing: 'ease-in' },
    );
  });
}

async function prepareDemo(page, first, total) {
  let basemapResponse = false;
  if (localMap) {
    await page.route('https://tiles.openfreemap.org/**', (route) => route.abort());
  } else {
    page.on('response', (response) => {
      if (new URL(response.url()).hostname === 'tiles.openfreemap.org' &&
          /\.(?:pbf|mvt)(?:\?|$)/i.test(response.url()) && response.ok()) basemapResponse = true;
    });
  }
  await showScene(page, first, total);
  const app = page.frameLocator('iframe');
  const map = app.getByTestId('map');
  await expect(app.getByTestId('gfa-equation')).toContainText('FAR 6 × plot', { timeout: 25_000 });
  await expect(map).toHaveAttribute('data-draw-ready', 'true', { timeout: 25_000 });
  if (!localMap) {
    try {
      await expect(map).toHaveAttribute('data-basemap', 'openfreemap', { timeout: 18_000 });
      await expect.poll(() => basemapResponse, { timeout: 12_000 }).toBe(true);
    } catch {
      throw new Error('OpenFreeMap did not load its vector tiles. Online capture stopped. Use an approved network or explicitly select --local-map.');
    }
  } else {
    await expect(map).toHaveAttribute('data-basemap', 'local');
    console.log('Demo will explicitly show the committed local site map.');
  }
  return app;
}

async function interact(page, app, visual) {
  const width = app.getByTestId('road-width');
  const result = app.getByTestId('envelope-result');
  const binding = app.getByTestId('gfa-binding');
  const concepts = app.getByLabel('Choose a design to inspect').getByRole('button');
  if (visual === 'demo-plot') {
    const map = app.getByTestId('map');
    const before = await result.getAttribute('data-sequence');
    // Read the visible draw geometry only to locate the corner. Edit it with the actual mouse.
    const vector = await map.evaluate(() => {
      const polygon = window.__draw.getSnapshot().find(
        (feature) => feature.geometry.type === 'Polygon' && feature.properties.mode === 'polygon',
      );
      const [longitude, latitude] = polygon.geometry.coordinates[0][2];
      const a = window.__map.project([longitude, latitude]);
      const b = window.__map.project([longitude + 0.000056, latitude]);
      return { from: [a.x, a.y], to: [b.x, b.y] };
    });
    const bounds = await map.boundingBox();
    await page.mouse.move(bounds.x + vector.from[0], bounds.y + vector.from[1]);
    await delay(230);
    await page.mouse.down();
    for (let part = 1; part <= 12; part++) {
      await page.mouse.move(
        bounds.x + vector.from[0] + (vector.to[0] - vector.from[0]) * part / 12,
        bounds.y + vector.from[1] + (vector.to[1] - vector.from[1]) * part / 12,
      );
      await delay(52);
    }
    await page.mouse.up();
    await expect(result).not.toHaveAttribute('data-sequence', before);
    return;
  }
  if (visual === 'demo-road') {
    await focus(width);
    await width.fill('6');
    await expect(app.getByTestId('regime-HR')).toContainText('needs a road');
    await focus(app.getByTestId('regime-HR'));
    return;
  }
  if (visual === 'demo-office') {
    await width.fill('30');
    await app.getByTestId('building-type').selectOption('office');
    await expect(binding).toHaveText('office tier');
    await focus(result.locator('.primary-metric'));
    return;
  }
  if (visual === 'demo-step') {
    const slider = app.getByRole('slider', { name: 'Envelope step' });
    await focus(slider);
    await slider.press('Home');
    await delay(380);
    for (let index = 1; index <= 8; index++) {
      await slider.press('ArrowRight');
      await delay(215);
    }
    await expect(slider).toHaveValue('8');
    return;
  }
  if (visual === 'demo-far') {
    await focus(result.locator('.primary-metric'));
    return;
  }
  if (visual === 'demo-first') {
    await app.getByRole('button', { name: 'Designs', exact: true }).click();
    await expect(concepts.nth(1)).toBeVisible();
    await concepts.first().click();
    await app.getByLabel('Show this design in 3D').check();
    await focus(concepts.first());
    return;
  }
  if (visual === 'demo-second') {
    await concepts.nth(1).click();
    await expect(concepts.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await focus(concepts.nth(1));
    return;
  }
  if (visual === 'demo-checks') {
    const check = app.getByTestId('checklist-item').filter({ hasText: 'Total floor area including parking' });
    await expect(check).toContainText('Inferred');
    await focus(check);
    return;
  }
  throw new Error(`Unknown demo action: ${visual}`);
}

async function recordDemo(page, app, cdp, cue, total) {
  const prefix = cue.visual;
  const initial = `${prefix}-initial.jpg`;
  const final = `${prefix}-final.jpg`;
  const count = durationInFrames(cue);
  await showScene(page, cue, total);
  await shot(page, initial);

  const samples = new Map();
  const start = performance.now();
  const save = ({ data, sessionId }) => {
    void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const frame = 2 * Math.floor((performance.now() - start) * fps / 2000);
    if (frame > 0 && frame < count - 12) samples.set(frame, data);
  };
  cdp.on('Page.screencastFrame', save);
  await cdp.send('Page.startScreencast', {
    format: 'jpeg', quality: 94, maxWidth: viewport.width, maxHeight: viewport.height, everyNthFrame: 1,
  });
  try {
    await delay(400);
    await interact(page, app, cue.visual);
    await delay(Math.max(120, count / fps * 1000 - 550 - (performance.now() - start)));
  } finally {
    await cdp.send('Page.stopScreencast');
    cdp.off('Page.screencastFrame', save);
  }
  await shot(page, final);

  const images = [[0, initial]];
  for (const [frame, data] of [...samples].sort(([left], [right]) => left - right)) {
    const file = `${prefix}-${frame}.jpg`;
    await writeFile(join(work, file), Buffer.from(data, 'base64'));
    images.push([frame, file]);
  }
  images.push([count - 12, final]);
  return images.map(([frame, file], index) => ({ file, frames: (images[index + 1]?.[0] ?? count) - frame }));
}

async function encode(list, total) {
  const entries = list.map(({ file, frames }) =>
    `file '${file}'\noption framerate ${fps}\nduration ${(frames / fps).toFixed(9)}`);
  entries.push(`file '${list.at(-1).file}'\noption framerate ${fps}`);
  const manifest = join(work, 'timeline.ffconcat');
  await writeFile(manifest, `ffconcat version 1.0\n${entries.join('\n')}\n`);
  const target = join(out, 'explainer.mp4');
  await run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', manifest,
    '-an', '-vf', `fps=${fps}`, '-t', String(total), '-c:v', 'libx264', '-preset', 'fast',
    '-crf', '19', '-threads', '4', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target,
  ]);
  const { streams, format } = await probe(target);
  const [stream] = streams;
  if (streams.length !== 1 || stream.codec_name !== 'h264' || stream.avg_frame_rate !== `${fps}/1` ||
      stream.width !== viewport.width || stream.height !== viewport.height ||
      Math.abs(Number(format.duration) - total) > 1 / fps) {
    throw new Error('The exported video did not meet the picture or timing specification.');
  }
  for (const [seconds, name] of [[39, '01-height-plane'], [112, '02-envelope-caps'],
    [138.5, '03-live-far'], [150.5, '04-live-checklist']]) {
    await run('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(seconds), '-i', target,
      '-frames:v', '1', '-threads', '1', join(out, 'stills', `${name}.png`),
    ]);
  }
  console.log(`Rendered ${format.duration} seconds and ${format.size} bytes to ${target}`);
}

async function synthesize(cues, dir) {
  const tasks = cues.map((cue, index) => ({
    // Guide the English voice on the place names and keep the subtitles the canonical spelling.
    text: cue.caption.replace('Charoen Nakhon', 'Charuhn Nakhon').replace('Khlong San', 'Klong Sahn'),
    path: join(dir, `speech-${index}.wav`),
  }));
  if (process.platform === 'win32') {
    const manifest = join(dir, 'manifest.json');
    await writeFile(manifest, JSON.stringify(tasks));
    try {
      await run('powershell.exe', [
        '-NoLogo', '-NoProfile', '-NonInteractive', '-File', join(video, 'narrate.ps1'), '-Manifest', manifest,
      ]);
      return tasks;
    } catch (error) {
      console.warn(`Windows speech unavailable (${error.message}). Using the FFmpeg flite voice.`);
    }
  }
  console.log('Narration voice: FFmpeg flite slt');
  for (const [index, cue] of tasks.entries()) {
    const textFile = `speech-${index}.txt`;
    await writeFile(join(dir, textFile), cue.text.replaceAll('’', "'"));
    await run('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `flite=textfile=${textFile}:voice=slt`,
      cue.path,
    ], dir);
  }
  return tasks;
}

async function synthesizeTamil(cues, dir) {
  const tasks = cues.map((cue, index) => ({ text: cue.caption, path: join(dir, `speech-${index}.wav`) }));
  const manifest = join(dir, 'manifest.json');
  await writeFile(manifest, JSON.stringify(tasks));
  await run('python', ['-I', join(video, 'narrate-ta.py'), manifest, join(out, 'tamil-voice')]);
  return tasks;
}

async function probe(path) {
  const { stdout } = await execFile('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path]);
  return JSON.parse(stdout);
}

async function addNarration(cues, total, language = 'eng') {
  const source = join(out, 'explainer.mp4');
  const target = language === 'tam' ? join(out, 'explainer-tamil.mp4') : source;
  const original = await probe(source);
  const picture = original.streams.find((stream) => stream.codec_type === 'video');
  if (picture?.codec_name !== 'h264' || Math.abs(Number(original.format.duration) - total) > 1 / fps) {
    throw new Error('Existing explainer picture does not match the narration timeline. Run the full render.');
  }

  const dir = await mkdtemp(join(out, 'narration-'));
  if (dirname(dir) !== out) throw new Error('Narration directory must be inside video/out.');
  try {
    const tracks = await (language === 'tam' ? synthesizeTamil : synthesize)(cues, dir);
    const lengths = await Promise.all(tracks.map(async ({ path }) => Number((await probe(path)).format.duration)));
    const labels = cues.map((_, index) => `[voice${index}]`);
    const clips = cues.map((cue, index) => {
      const duration = cue.end - cue.start;
      const speed = Math.max(1, lengths[index] / (duration - 0.18));
      if (!Number.isFinite(speed) || speed > 1.55) {
        throw new Error(`Narration cue at ${stamp(cue.start)} does not fit at a clear speaking speed.`);
      }
      return `[${index + 1}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=mono,` +
        `atempo=${speed.toFixed(5)},apad=whole_dur=${duration},atrim=duration=${duration},` +
        `asetpts=PTS-STARTPTS${labels[index]}`;
    });
    const lead = 'anullsrc=r=48000:cl=mono,aformat=sample_fmts=fltp,' +
      `atrim=duration=${cues[0].start}[lead]`;
    const assemble = `[lead]${labels.join('')}concat=n=${cues.length + 1}:v=0:a=1,` +
      'loudnorm=I=-16:TP=-1.5:LRA=7[narration]';
    const result = join(dir, 'explainer.mp4');
    await run('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
      ...tracks.flatMap(({ path }) => ['-i', path]),
      '-filter_complex', [lead, ...clips, assemble].join(';'),
      '-map', '0:v:0', '-map', '[narration]', '-c:v', 'copy', '-c:a', 'aac',
      '-ar', '48000', '-b:a', '96k', '-metadata:s:a:0', `language=${language}`,
      '-t', String(total), '-movflags', '+faststart', result,
    ]);
    const voiced = await probe(result);
    const [image, voice] = voiced.streams;
    if (voiced.streams.length !== 2 || voice.codec_name !== 'aac' ||
        image.nb_frames !== picture.nb_frames || Math.abs(Number(voice.duration) - total) > 0.06) {
      throw new Error('Narration output is missing the full voice track or original picture frames.');
    }
    await rename(result, target);
    console.log(`Narrated video: ${voiced.format.duration} seconds, ${voiced.format.size} bytes.`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function renderPicture(cues, total) {
  await mkdir(work, { recursive: true });
  await mkdir(join(out, 'stills'), { recursive: true });
  const previewDir = await mkdtemp(join(out, 'preview-'));
  if (dirname(previewDir) !== out) throw new Error('Preview directory must be inside video/out.');
  let previewServer;
  let sceneServer;
  let browser;
  const allFrames = new Map();
  try {
    const buildArgs = ['run', 'build', '--', '--base', '/', '--outDir', relative(root, previewDir)];
    if (process.platform === 'win32') {
      await run('cmd.exe', ['/d', '/c', 'npm.cmd', ...buildArgs]);
    } else {
      await run('npm', buildArgs);
    }
    previewServer = await preview({
      root, base: '/', build: { outDir: previewDir },
      preview: { host: '127.0.0.1', port: 4317, strictPort: true },
    });
    sceneServer = await serveScenes();
    browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
    const context = await browser.newContext({ viewport });
    const sceneUrl = `http://127.0.0.1:${sceneServer.address().port}/index.html`;
    const demo = await context.newPage();
    await demo.goto(sceneUrl);
    await demo.waitForFunction(() => typeof window.renderScene === 'function');
    const demoCues = cues.filter(({ section }) => section === 'Live demo');
    const app = await prepareDemo(demo, demoCues[0], total);
    const cdp = await context.newCDPSession(demo);
    for (const cue of demoCues) {
      console.log(`Capturing ${cue.visual}`);
      allFrames.set(cue, await recordDemo(demo, app, cdp, cue, total));
    }
    if (!localMap) await expect(app.getByTestId('map')).toHaveAttribute('data-basemap', 'openfreemap');
    await demo.close();

    const slides = await context.newPage();
    await slides.goto(sceneUrl);
    await slides.waitForFunction(() => typeof window.renderScene === 'function');
    for (const cue of cues.filter((item) => !allFrames.has(item))) {
      allFrames.set(cue, await illustrate(slides, cue, total));
    }
  } finally {
    await browser?.close();
    sceneServer?.close();
    await previewServer?.close();
    await rm(previewDir, { recursive: true, force: true });
  }
  await encode(cues.flatMap((cue) => allFrames.get(cue)), total);
}

const script = await readFile(join(video, 'script.md'), 'utf8');
const cues = readScript(script);
const total = cues.at(-1).end;
if (tamil) {
  const narration = readNarration(await readFile(join(video, 'narration-ta.md'), 'utf8'), total);
  await addNarration(narration, total, 'tam');
} else {
  const narration = readNarration(script, total);
  await writeSubtitles('explainer.srt', cues);
  await writeSubtitles('narration.srt', narration);
  if (!narrationOnly) await renderPicture(cues, total);
  await addNarration(narration, total);
}
