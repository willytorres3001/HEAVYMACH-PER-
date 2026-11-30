import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

export const DEFAULT_API_BASE = 'https://heavymach-backend.onrender.com/api';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const CATEGORY_FILES = Object.freeze({
  excavadoras: 'excavadora', retroexcavadoras: 'retroexcavadora',
  'cargadores-frontales': 'cargador-frontal', bulldozers: 'bulldozer',
  motoniveladoras: 'motoniveladora', 'rodillos-compactadores': 'rodillo',
  gruas: 'grua', minicargadores: 'minicargador',
});
const EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const MANIFEST = '.seed-demo-images.json';
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultImageDir = path.resolve(scriptDir, '../../demo-images');

function safeMessage(message) { return String(message).replace(/[\r\n\t]/g, ' ').slice(0, 240); }
function dataOf(payload) { return payload?.data; }
function isDemo(machine) { return /^DEMO-/i.test(String(machine.code || '')); }
function idOf(item) { return String(item?._id || item?.id || ''); }

async function request(fetchImpl, url, options = {}, { safeRead = false, retries = 2, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= (safeRead ? retries : 0); attempt++) {
    try {
      const response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(90000) });
      if (safeRead && [502, 503, 504].includes(response.status) && attempt < retries) { await sleep(1500 * (attempt + 1)); continue; }
      let body;
      try { body = await response.json(); } catch { body = {}; }
      if (!response.ok || body?.success === false) {
        const error = new Error(`API respondió HTTP ${response.status}${body?.message ? `: ${safeMessage(body.message)}` : ''}`);
        error.status = response.status;
        throw error;
      }
      return body;
    } catch (error) {
      lastError = error;
      if (!safeRead || error.status || attempt >= retries) throw error;
      await sleep(1500 * (attempt + 1));
    }
  }
  throw lastError;
}

async function getAll(fetchImpl, base, resource, token) {
  const all = [];
  let page = 1;
  while (true) {
    const url = new URL(`${base}/${resource}`);
    url.searchParams.set('page', String(page)); url.searchParams.set('limit', '100');
    const body = await request(fetchImpl, url, { headers: token ? { Authorization: `Bearer ${token}` } : {} }, { safeRead: true });
    const rows = Array.isArray(dataOf(body)) ? dataOf(body) : [];
    all.push(...rows);
    const totalPages = Number(body.pagination?.totalPages || 0);
    if ((totalPages && page >= totalPages) || (!totalPages && rows.length < 100) || rows.length === 0) break;
    page++;
    if (page > 1000) throw new Error(`Paginación inválida en ${resource}.`);
  }
  return all;
}

function validImage(buffer, ext) {
  if (ext === '.jpg' || ext === '.jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (ext === '.png') return buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (ext === '.webp') return buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  return false;
}

async function findImage(dir, basename) {
  const matches = [];
  for (const ext of EXTENSIONS) {
    try { const bytes = await readFile(path.join(dir, basename + ext)); matches.push({ filename: basename + ext, bytes, ext }); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  if (matches.length > 1) return { error: `Hay varias extensiones para ${basename}; deja solo una.` };
  if (!matches.length) return { missing: true };
  const file = matches[0];
  if (file.bytes.length > MAX_IMAGE_BYTES) return { error: `${file.filename} supera el límite de 5 MiB.` };
  if (!validImage(file.bytes, file.ext)) return { error: `${file.filename} no coincide con su formato de imagen.` };
  return { ...file, sha256: createHash('sha256').update(file.bytes).digest('hex'), mime: ({ '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp' })[file.ext] };
}

async function readManifest(dir) {
  try {
    const value = JSON.parse(await readFile(path.join(dir, MANIFEST), 'utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('formato');
    return value;
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw new Error('No se pudo leer el manifiesto local; no se realizará ninguna subida.');
  }
}
async function saveManifest(dir, manifest) {
  const temp = path.join(dir, `${MANIFEST}.tmp`);
  await writeFile(temp, JSON.stringify(manifest, null, 2), { flag: 'w' });
  const { rename } = await import('node:fs/promises');
  await rename(temp, path.join(dir, MANIFEST));
}

function extractMachines(body) { return Array.isArray(body) ? body : Array.isArray(body?.machine) ? body.machine : body; }

export async function runImageSeed({ apply = false, confirm = false, credentials, fetchImpl = globalThis.fetch, base = DEFAULT_API_BASE, imageDir = defaultImageDir, log = console.log, sleep } = {}) {
  const api = new URL(base);
  if (api.protocol !== 'https:' && api.hostname !== 'localhost' && api.hostname !== '127.0.0.1') throw new Error('La API debe usar HTTPS.');
  const root = api.toString().replace(/\/$/, '');
  const categories = await getAll(fetchImpl, root, 'categories');
  const machines = (await getAll(fetchImpl, root, 'machines')).filter(isDemo);
  const filesByCategory = new Map();
  const rows = [];
  const manifest = apply ? await readManifest(imageDir) : {};
  for (const [slug, basename] of Object.entries(CATEGORY_FILES)) {
    const category = categories.find((item) => item.slug === slug);
    const equipment = category ? machines.filter((machine) => String(machine.categoryId?._id || machine.categoryId || '') === idOf(category)) : [];
    const image = await findImage(imageDir, basename);
    filesByCategory.set(slug, image);
    rows.push({ slug, category, machines: equipment, image });
  }
  const eligible = rows.filter((row) => row.category && row.machines.length > 0 && !row.image.missing && !row.image.error);
  if (apply) {
    if (!confirm) throw new Error('La aplicación requiere confirmación explícita (--apply --confirm).');
    if (!credentials?.email || !credentials?.password) throw new Error('Faltan credenciales privadas del administrador.');
    const login = await request(fetchImpl, `${root}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials) });
    const authData = dataOf(login);
    if (authData?.user?.role !== 'ADMIN' || !authData.accessToken) throw new Error('La cuenta autenticada no es ADMIN; no se harán cambios.');
    const token = authData.accessToken;
    for (const row of eligible) {
      const file = row.image;
      let entry = manifest[row.slug];
      if (entry?.status === 'uploading') {
        log(`OMITIDA ${row.slug}: subida anterior de resultado incierto; comprueba Cloudinary antes de editar el manifiesto.`);
        continue;
      }
      if (entry?.sha256 !== file.sha256) {
        entry = undefined;
      }
      if (!entry?.url) {
        manifest[row.slug] = { category: row.slug, sha256: file.sha256, filename: file.filename, status: 'uploading', startedAt: new Date().toISOString() };
        await saveManifest(imageDir, manifest);
        const form = new FormData();
        form.append('image', new Blob([file.bytes], { type: file.mime }), file.filename);
        try {
          const uploaded = await request(fetchImpl, `${root}/uploads/images`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
          const asset = dataOf(uploaded);
          if (!asset?.url || !/^https:\/\//i.test(asset.url)) throw new Error('La respuesta de subida no incluyó URL HTTPS válida.');
          entry = manifest[row.slug] = { category: row.slug, sha256: file.sha256, filename: file.filename, status: 'uploaded', url: asset.url, publicId: asset.publicId, uploadedAt: new Date().toISOString() };
          await saveManifest(imageDir, manifest);
        } catch (error) {
          if (error.status && error.status < 500) { delete manifest[row.slug]; await saveManifest(imageDir, manifest); }
          else log(`RESULTADO DE SUBIDA INCIERTO ${row.slug}: el manifiesto bloquea reintentos; verifica el estado antes de continuar.`);
          log(`Error de subida ${row.slug}: ${safeMessage(error.message)}`);
          continue;
        }
      }
      for (const machine of row.machines) {
        const current = await request(fetchImpl, `${root}/machines/${encodeURIComponent(idOf(machine))}`, { headers: { Authorization: `Bearer ${token}` } }).catch((error) => { log(`No se pudo leer ${machine.code}: ${safeMessage(error.message)}`); return null; });
        if (!current) continue;
        const currentMachine = dataOf(current);
        const images = Array.isArray(currentMachine?.images) ? currentMachine.images : [];
        if (images.includes(entry.url)) { log(`OK ${machine.code}: imagen ya asociada.`); continue; }
        if (images.length >= 12) { log(`OMITIDA ${machine.code}: límite de 12 imágenes.`); continue; }
        try {
          await request(fetchImpl, `${root}/machines/${encodeURIComponent(idOf(machine))}`, { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ images: [...images, entry.url] }) });
          const verified = await request(fetchImpl, `${root}/machines/${encodeURIComponent(idOf(machine))}`, { headers: { Authorization: `Bearer ${token}` } });
          if ((dataOf(verified)?.images || []).includes(entry.url)) log(`OK ${machine.code}: asociación verificada.`);
          else log(`NO VERIFICADA ${machine.code}: GET no devolvió la imagen asociada.`);
        } catch (error) { log(`Error de asociación ${machine.code}: ${safeMessage(error.message)}`); }
      }
    }
  } else {
    const previewManifest = await readManifest(imageDir).catch(() => ({}));
    for (const row of rows) {
      if (!row.category) log(`OMITIDA ${row.slug}: categoría no encontrada.`);
      else if (row.image.missing) log(`FALTA ${CATEGORY_FILES[row.slug]}.jpg/.jpeg/.png/.webp`);
      else if (row.image.error) log(`OMITIDA ${row.slug}: ${row.image.error}`);
      else {
        const knownUrl = previewManifest[row.slug]?.sha256 === row.image.sha256 ? previewManifest[row.slug]?.url : undefined;
        const destinations = row.machines.filter((machine) => !knownUrl || !(machine.images || []).includes(knownUrl)).length;
        log(`PREVIEW ${row.slug}: ${row.machines.length} máquinas DEMO, ${row.image.filename}, ${destinations} asociaciones pendientes${knownUrl ? '' : ' (subida necesaria)'}.`);
      }
    }
    log(`Previsualización: ${eligible.length} categorías con archivo válido; ${eligible.reduce((sum, row) => sum + row.machines.length, 0)} máquinas DEMO candidatas. No se realizaron escrituras.`);
  }
  return { categories, machines, eligible: eligible.length };
}

async function promptPassword(prompt = 'Contraseña del administrador: ') {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') throw new Error('Para aplicar, ejecuta desde una consola PowerShell interactiva.');
  stdout.write(prompt);
  stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
  let value = '';
  try {
    for await (const chunk of stdin) {
      for (const char of chunk) {
        if (char === '\u0003') throw new Error('Cancelado.');
        if (char === '\r' || char === '\n') { stdout.write('\n'); return value; }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    }
  } finally { stdin.setRawMode(false); }
  throw new Error('Entrada de contraseña interrumpida.');
}

async function main() {
  const apply = process.argv.includes('--apply');
  const confirm = process.argv.includes('--confirm');
  const log = (message) => console.log(message);
  let credentials;
  try {
    if (apply) {
      if (!confirm) throw new Error('Confirma explícitamente con --apply --confirm.');
      const rl = readline.createInterface({ input: stdin, output: stdout });
      try { credentials = { email: (await rl.question('Correo del administrador DEMO: ')).trim(), password: await promptPassword() }; }
      finally { rl.close(); }
    }
    await runImageSeed({ apply, confirm, credentials, base: process.env.DEMO_API_BASE_URL || DEFAULT_API_BASE, log });
  } catch (error) { console.error(`Seed de imágenes detenido: ${safeMessage(error.message)}`); process.exitCode = 1; }
  finally { if (credentials) credentials.password = ''; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
