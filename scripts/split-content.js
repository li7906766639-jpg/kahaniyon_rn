/* content.json ko chhota karne wali script.

   creator.html se jo content.json aati hai usme saari photos (avatar, images, openImage) text ke roop me
   andar bhari hoti hain, isliye wo 17 MB tak ho jati hai aur app ko download karne me 5-6 second lagte hain.
   Ye script har photo ko alag file me nikaal kar website ke "content-img" folder me rakhti hai, aur
   content.json me sirf us photo ka link chhodti hai. Isse content.json bahut chhoti ho jati hai,
   app khulte hi turant characters dikhte hain, aur wo phone me save bhi ho jate hain.

   Ye script build ke time (GitHub Actions) apne aap chalti hai. Tumhe kuch nahi karna.

   Use:  node scripts/split-content.js <content.json> <output folder> <src/config.ts>
*/
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const src = process.argv[2];
const outDir = process.argv[3];
const cfgPath = process.argv[4];

if (!src || !outDir || !cfgPath) {
  console.error('Use: node split-content.js <content.json> <outDir> <config.ts>');
  process.exit(1);
}

// Website ka link src/config.ts se padho (siteUrl)
const cfg = fs.readFileSync(cfgPath, 'utf8');
const m = /siteUrl\s*:\s*['"]([^'"]+)['"]/.exec(cfg);
if (!m) {
  console.error('siteUrl config.ts me nahi mila');
  process.exit(1);
}
const base = m[1].endsWith('/') ? m[1] : m[1] + '/';

const raw = fs.readFileSync(src, 'utf8');
const j = JSON.parse(raw);

const imgDir = path.join(outDir, 'content-img');
fs.mkdirSync(imgDir, { recursive: true });

const EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

let count = 0;
let bytes = 0;

/// data:image/...;base64,.... ko file bana kar uska link do. Aur kuch ho to waisa hi lauta do.
function split(v, tag) {
  if (typeof v !== 'string' || v.indexOf('data:image/') !== 0) return v;
  const i = v.indexOf(';base64,');
  if (i < 0) return v;
  const mime = v.slice(5, i).toLowerCase();
  const buf = Buffer.from(v.slice(i + 8), 'base64');
  if (!buf.length) return v;
  const ext = EXT[mime] || 'jpg';
  const hash = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
  const name = String(tag).replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + hash + '.' + ext;
  fs.writeFileSync(path.join(imgDir, name), buf);
  count++;
  bytes += buf.length;
  return base + 'content-img/' + name;
}

function fixStory(s, id) {
  if (!s || typeof s !== 'object') return;
  if (s.avatar) s.avatar = split(s.avatar, id + '-avatar');
  if (s.openImage) s.openImage = split(s.openImage, id + '-open');
  if (Array.isArray(s.images)) {
    s.images = s.images.map((x, k) => split(x, id + '-img' + k));
  }
  // faceRef (chehre ki reference photo) jaisi hai waisi rehne do: photo banane ke liye wo seedha chahiye
}

if (j.edits && typeof j.edits === 'object') {
  Object.keys(j.edits).forEach((id) => fixStory(j.edits[id], id));
}
if (Array.isArray(j.custom)) {
  j.custom.forEach((s, k) => fixStory(s, (s && s.id) || 'c' + k));
}

const out = JSON.stringify(j);
fs.writeFileSync(path.join(outDir, 'content.json'), out);

const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
console.log(
  'content.json: ' + mb(Buffer.byteLength(raw)) + ' -> ' + mb(Buffer.byteLength(out)) +
    ' | ' + count + ' photos alag files me (' + mb(bytes) + ')',
);
