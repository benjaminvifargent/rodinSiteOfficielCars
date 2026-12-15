const express = require('express');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const sharp = require('sharp');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3000);

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DATA_FILE = path.join(DATA_DIR, 'press-data.json');
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const ORIGINALS_DIR = path.join(UPLOADS_DIR, 'originals');
const PREVIEWS_DIR = path.join(UPLOADS_DIR, 'previews');
const FILES_DIR = path.join(UPLOADS_DIR, 'files');

const SESSION_COOKIE = 'rodin_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Ensure required directories exist
[DATA_DIR, UPLOADS_DIR, ORIGINALS_DIR, PREVIEWS_DIR, FILES_DIR].forEach((dir) => {
  fs.mkdirSync(dir, { recursive: true });
});

function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, 'utf8').trim();
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 });
  return secret;
}

const SESSION_SECRET = getSessionSecret();

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

function sanitizeSlug(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function createInitialData() {
  const defaultEmail = (process.env.ADMIN_EMAIL || 'admin@rodincars.com').toLowerCase();
  const defaultPassword = process.env.ADMIN_PASSWORD || 'RodinAdmin2025!';

  return {
    admins: [
      {
        id: 'admin-1',
        email: defaultEmail,
        name: 'Administrateur RODIN',
        passwordHash: hashPassword(defaultPassword),
        updatedAt: new Date().toISOString(),
      },
    ],
    pressKeys: [
      {
        id: 'key-1',
        code: 'RODIN2025',
        label: 'Accréditation Presse Générale 2025',
        active: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'key-2',
        code: 'RODIN-PRESS-2025',
        label: 'Dossier Presse International',
        active: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'key-3',
        code: 'PRESS2025',
        label: 'Accès Rapide Rédactions',
        active: true,
        createdAt: new Date().toISOString(),
      },
    ],
    models: [
      {
        id: 'sintura-road',
        name: 'RODIN SC410 ROAD',
        category: 'route',
        subtitle: 'Grand touring automotive sculpture. Satin gold livery and carbon monocoque.',
        summaryStats: '24 HD Photos • 4 4K Videos • V10 Audio • PDF Press Kit',
        coverImage: 'assets/images/sc410-road-champagne.webp',
        coverAlt: 'RODIN SINTURA ROAD — Satin Gold Livery',
        badge: 'RODIN SINTURA ROAD • RESSOURCES OFFICIELLES 2025',
        heading: 'Médiathèque Presse — Sintura Road',
        status: 'published',
        pressKit: {
          tag: 'DOSSIER DE PRESSE MONDIAL 2025',
          meta: '84 PAGES • FR / EN • 28 MB',
          title: 'Rodin Sintura Road — Genèse, Livrée Or Satiné & Grand Tourisme',
          desc: 'Document officiel complet : développement aérodynamique route, monocoque carbone T1000, impression 3D titane et déclarations de David Dicker.',
          filename: 'Dossier_de_Presse_Rodin_Sintura_Road_2025.pdf',
          fileUrl: '',
          basketName: 'Dossier de Presse Sintura Road 2025 (PDF 84p)',
          weight: '28 MB',
        },
        photos: [
          {
            id: 'sr-photo-1',
            title: 'Vue Studio Face Avant Dorée GT',
            meta: '42.8 MB • JPG / RAW',
            type: 'JPG / RAW',
            weight: '42.8 MB',
            src: 'assets/images/gallery-road-front.png',
            downloadSrc: 'assets/images/gallery-road-front.png',
            alt: 'Rodin Sintura Road Face Avant Dorée',
            downloadName: 'Rodin_Sintura_Road_Gold_Front.png',
            status: 'published',
          },
          {
            id: 'sr-photo-2',
            title: 'Profil Latéral Route Champagne Bronze',
            meta: '68.2 MB • TIFF 16-bit',
            type: 'TIFF 16-bit',
            weight: '68.2 MB',
            src: 'assets/images/sc410-road-champagne.webp',
            downloadSrc: 'assets/images/sc410-road-champagne.webp',
            alt: 'Profil Latéral Route Champagne Bronze GT',
            downloadName: 'Rodin_Sintura_Road_Profile_Champagne.webp',
            status: 'published',
          },
          {
            id: 'sr-photo-3',
            title: 'Vue Arrière & Signature Lumineuse Road',
            meta: '54.6 MB • RAW DNG',
            type: 'RAW DNG',
            weight: '54.6 MB',
            src: 'assets/images/gallery-road-rear.png',
            downloadSrc: 'assets/images/gallery-road-rear.png',
            alt: 'Vue Arrière Rodin Sintura Road',
            downloadName: 'Rodin_Sintura_Road_Rear.png',
            status: 'published',
          },
          {
            id: 'sr-photo-4',
            title: 'Étude Sculpturale 3/4 Arrière Champagne',
            meta: '49.1 MB • JPG 300 DPI',
            type: 'JPG 300 DPI',
            weight: '49.1 MB',
            src: 'assets/images/hero-gt2-gold.png',
            downloadSrc: 'assets/images/hero-gt2-gold.png',
            alt: 'Rodin Sintura Road 3/4 Champagne',
            downloadName: 'Rodin_Sintura_Road_3Quarter_Gold.png',
            status: 'published',
          },
          {
            id: 'sr-photo-5',
            title: 'Détail Jante Or Forgée & Freinage',
            meta: '46.3 MB • RAW DNG',
            type: 'RAW DNG',
            weight: '46.3 MB',
            src: 'assets/images/Track-35-Dettaglio-Spalla-e-ruota-posteriore.webp',
            downloadSrc: 'assets/images/Track-35-Dettaglio-Spalla-e-ruota-posteriore.webp',
            alt: 'Détail Aile Arrière, Jante Or Forgée & Freinage Carbone',
            downloadName: 'Rodin_Sintura_Road_Wheel_Brake.webp',
            status: 'published',
          },
          {
            id: 'sr-photo-6',
            title: 'Vue Zénithale Architecture Carbone',
            meta: '58.0 MB • TIFF 16-bit',
            type: 'TIFF 16-bit',
            weight: '58.0 MB',
            src: 'assets/images/born-top-car.png',
            downloadSrc: 'assets/images/born-top-car.png',
            alt: 'Vue Zénithale Rodin GT',
            downloadName: 'Rodin_Sintura_Road_Top_Zenith.png',
            status: 'published',
          },
        ],
        videos: [
          {
            id: 'sr-video-1',
            title: 'Atelier & Craftsmanship — Manifesto',
            meta: 'ProRes 422 HQ • 1.84 GB • Audio direct',
            duration: '02:18 • 4K 24FPS',
            poster: 'assets/images/manifesto-uno-poster.webp',
            src: 'assets/videos/manifesto-uno.mp4',
            downloadName: 'Rodin_Sintura_Road_Atelier_4K.mp4',
            status: 'published',
          },
          {
            id: 'sr-video-2',
            title: 'Moteur V10 & Signature LightBlade',
            meta: 'ProRes 422 • 1.42 GB • Prises studio & piste',
            duration: '01:54 • 4K 60FPS',
            poster: 'assets/images/sc410-road-champagne.webp',
            src: 'assets/GT2-Track-67-Motore-LightBlade-4K.mp4',
            downloadName: 'Rodin_Sintura_Road_V10_LightBlade_4K.mp4',
            status: 'published',
          },
        ],
        telemetry: [
          {
            id: 'sr-tel-1',
            icon: 'description',
            doc: 'Homologation & Châssis Monocoque T1000',
            val: '62 000 Nm / degré',
            format: 'PDF • 14.2 MB',
            file: 'Sintura_Road_Chassis_T1000.pdf',
            fileUrl: '',
            status: 'published',
          },
          {
            id: 'sr-tel-2',
            icon: 'speed',
            doc: 'Télémétrie Accélération, V-Max & G-Force',
            val: '0-100 km/h : 2.90 sec',
            format: 'CSV / PDF • 4.8 MB',
            file: 'Sintura_Road_Telemetry_GForce.csv',
            fileUrl: '',
            status: 'published',
          },
          {
            id: 'sr-tel-3',
            icon: 'air',
            doc: 'Rapport Soufflerie & Aérodynamique Route',
            val: '1 450 kg @ 240 km/h',
            format: 'PDF Vectoriel • 21.5 MB',
            file: 'Sintura_Road_Aero_Report.pdf',
            fileUrl: '',
            status: 'published',
          },
        ],
      },
      {
        id: 'fzero-track',
        name: 'RODIN SC410 GT2 TRACK',
        category: 'piste',
        subtitle: 'Pure track hypercar. Exposed carbon fibre and extreme aerodynamics.',
        summaryStats: '32 HD Photos • 6 4K Videos • V10 Audio • Telemetry Sheets',
        coverImage: 'assets/images/sc410-race-carbone.webp',
        coverAlt: 'RODIN FZERO TRACK — Exposed Carbon',
        badge: 'RODIN FZERO TRACK • RESSOURCES OFFICIELLES 2025',
        heading: 'Médiathèque Presse — FZero Track',
        status: 'published',
        pressKit: {
          tag: 'DOSSIER DE PRESSE CIRCUIT 2025',
          meta: '96 PAGES • FR / EN • 34 MB',
          title: 'Rodin FZero Track — Aérodynamique Extrême & Télémétrie Circuit',
          desc: 'Document officiel complet : carbone apparent, package aéro piste haute charge, motorisation V10 atmosphérique et données d’homologation.',
          filename: 'Dossier_de_Presse_Rodin_FZero_Track_2025.pdf',
          fileUrl: '',
          basketName: 'Dossier de Presse FZero Track 2025 (PDF 96p)',
          weight: '34 MB',
        },
        photos: [
          {
            id: 'fz-photo-1',
            title: 'Vue Frontale Carbone & LED Track',
            meta: '51.4 MB • RAW DNG',
            type: 'RAW DNG',
            weight: '51.4 MB',
            src: 'assets/images/gallery-race-front.png',
            downloadSrc: 'assets/images/gallery-race-front.png',
            alt: 'Rodin FZero Track Frontale Carbone & Éclairage LED',
            downloadName: 'Rodin_FZero_Track_Carbon_Front.png',
            status: 'published',
          },
          {
            id: 'fz-photo-2',
            title: 'Profil Course Carbone Brut & Aileron',
            meta: '72.4 MB • JPG 300 DPI',
            type: 'JPG 300 DPI',
            weight: '72.4 MB',
            src: 'assets/images/sc410-race-carbone.webp',
            downloadSrc: 'assets/images/sc410-race-carbone.webp',
            alt: 'Profil Latéral Course Carbone Brut & Aileron',
            downloadName: 'Rodin_FZero_Track_Race_Profile.webp',
            status: 'published',
          },
          {
            id: 'fz-photo-3',
            title: 'Vue Arrière Extracteur & Aileron GT2',
            meta: '61.2 MB • TIFF 16-bit',
            type: 'TIFF 16-bit',
            weight: '61.2 MB',
            src: 'assets/images/gallery-race-rear.webp',
            downloadSrc: 'assets/images/gallery-race-rear.webp',
            alt: 'Vue Arrière Rodin FZero Track',
            downloadName: 'Rodin_FZero_Track_Rear_Aero.webp',
            status: 'published',
          },
          {
            id: 'fz-photo-4',
            title: 'Architecture Châssis Monocoque Haut',
            meta: '56.0 MB • PNG 16-bit',
            type: 'PNG 16-bit',
            weight: '56.0 MB',
            src: 'assets/GT2-Track-63-Telaio-Alto.png',
            downloadSrc: 'assets/GT2-Track-63-Telaio-Alto.png',
            alt: 'Châssis Carbone Haute Rigidité Rodin',
            downloadName: 'Rodin_FZero_Track_Telaio_Alto.png',
            status: 'published',
          },
          {
            id: 'fz-photo-5',
            title: 'Détail Jante Or Forgée & Freinage Carbone',
            meta: '46.3 MB • RAW DNG',
            type: 'RAW DNG',
            weight: '46.3 MB',
            src: 'assets/images/Track-35-Dettaglio-Spalla-e-ruota-posteriore.webp',
            downloadSrc: 'assets/images/Track-35-Dettaglio-Spalla-e-ruota-posteriore.webp',
            alt: 'Détail Jante Or & Freinage Carbone',
            downloadName: 'Rodin_FZero_Track_Wheel_Brake.webp',
            status: 'published',
          },
          {
            id: 'fz-photo-6',
            title: 'Vue Zénithale Aileron & Carbone',
            meta: '58.0 MB • TIFF 16-bit',
            type: 'TIFF 16-bit',
            weight: '58.0 MB',
            src: 'assets/images/born-top-car.png',
            downloadSrc: 'assets/images/born-top-car.png',
            alt: 'Vue Zénithale Aileron Arrière & Carbone',
            downloadName: 'Rodin_FZero_Track_Top_Zenith.png',
            status: 'published',
          },
        ],
        videos: [
          {
            id: 'fz-video-1',
            title: 'B-Roll Piste — Moteur V10 & LightBlade',
            meta: 'ProRes 422 HQ • 1.84 GB • Audio direct',
            duration: '03:42 • 4K 60FPS',
            poster: 'assets/images/sc410-race-carbone.webp',
            src: 'assets/GT2-Track-67-Motore-LightBlade-4K.mp4',
            downloadName: 'Rodin_FZero_Track_Dynamic_4K.mp4',
            status: 'published',
          },
          {
            id: 'fz-video-2',
            title: 'Éclaté 3D Châssis & Impression Titane',
            meta: 'ProRes 422 • 1.15 GB • Ingénierie',
            duration: '01:36 • 4K 24FPS',
            poster: 'assets/images/sc410-exploded-poster.webp',
            src: 'assets/videos/sc410-exploded.mp4',
            downloadName: 'Rodin_FZero_Track_Exploded_3D_4K.mp4',
            status: 'published',
          },
        ],
        telemetry: [
          {
            id: 'fz-tel-1',
            icon: 'description',
            doc: 'Homologation FIA Châssis Monocoque T1000',
            val: '62 000 Nm / degré',
            format: 'PDF • 14.2 MB',
            file: 'FZero_Track_Homologation_T1000.pdf',
            fileUrl: '',
            status: 'published',
          },
          {
            id: 'fz-tel-2',
            icon: 'speed',
            doc: 'Télémétrie Circuit, V-Max & G-Force Latérale',
            val: '0-100 km/h : 2.65 sec • > 360 km/h',
            format: 'CSV / PDF • 5.4 MB',
            file: 'FZero_Track_Telemetry_GForce.csv',
            fileUrl: '',
            status: 'published',
          },
          {
            id: 'fz-tel-3',
            icon: 'air',
            doc: 'Rapport Soufflerie & Appui Aérodynamique',
            val: '2 280 kg @ 240 km/h',
            format: 'PDF Vectoriel • 21.5 MB',
            file: 'FZero_Track_Windtunnel_Report.pdf',
            fileUrl: '',
            status: 'published',
          },
        ],
      },
    ],
  };
}

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = createInitialData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeData(data) {
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

// Initialize data file on startup
readData();

app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());

// Block direct access to private data directory and server source
app.use(['/data', '/server.js', '/package.json', '/package-lock.json'], (_req, res) => {
  res.status(403).json({ error: 'Forbidden' });
});

function getAdminFromReq(req) {
  const token = req.cookies?.[SESSION_COOKIE];
  const session = verifySession(token);
  if (!session) return null;
  const data = readData();
  const admin = data.admins.find((a) => a.id === session.adminId);
  return admin ? { id: admin.id, email: admin.email, name: admin.name } : null;
}

function requireAdmin(req, res, next) {
  const admin = getAdminFromReq(req);
  if (!admin) {
    return res.status(401).json({ error: 'Non authentifié' });
  }
  req.admin = admin;
  return next();
}

// Multer storage for uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const kind = String(req.query.kind || 'file');
    if (kind === 'photo' || kind === 'cover' || kind === 'poster') {
      cb(null, ORIGINALS_DIR);
    } else {
      cb(null, FILES_DIR);
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = sanitizeSlug(path.basename(file.originalname, ext)) || 'media';
    const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    cb(null, `${base}-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500 MB max for server uploads
  },
});

/* ==========================================================================
   AUTH ENDPOINTS
   ========================================================================== */

app.post('/api/admin/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const data = readData();
  const admin = data.admins.find((a) => a.email.toLowerCase() === email);

  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    return res.status(401).json({ error: 'Identifiants invalides' });
  }

  const token = signSession({
    adminId: admin.id,
    email: admin.email,
    exp: Date.now() + SESSION_TTL_MS,
  });

  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });

  return res.json({
    admin: { id: admin.id, email: admin.email, name: admin.name },
  });
});

app.post('/api/admin/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/admin/me', (req, res) => {
  const admin = getAdminFromReq(req);
  if (!admin) return res.status(401).json({ error: 'Non authentifié' });
  return res.json({ admin });
});

app.post('/api/admin/password', requireAdmin, (req, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' });
  }
  const data = readData();
  const admin = data.admins.find((a) => a.id === req.admin.id);
  if (!admin || !verifyPassword(currentPassword, admin.passwordHash)) {
    return res.status(400).json({ error: 'Mot de passe actuel incorrect.' });
  }
  admin.passwordHash = hashPassword(newPassword);
  admin.updatedAt = new Date().toISOString();
  writeData(data);
  return res.json({ ok: true });
});

/* ==========================================================================
   JOURNALIST PRESS AUTH & PUBLIC API
   ========================================================================== */

app.post('/api/press/login', (req, res) => {
  const email = String(req.body?.email || '').trim();
  const code = String(req.body?.key || '').trim().toUpperCase();
  if (!email || !code) {
    return res.status(400).json({ error: 'Email et clé requis.' });
  }
  const data = readData();
  const match = data.pressKeys.find((k) => k.active && k.code.toUpperCase() === code);
  if (!match) {
    return res.status(401).json({ error: 'Clé d’accréditation invalide ou révoquée.' });
  }
  return res.json({ ok: true, label: match.label });
});

function filterModelForPublic(model, includeDrafts) {
  if (!includeDrafts && model.status === 'draft') return null;
  const filterItems = (items = []) =>
    includeDrafts ? items : items.filter((item) => item.status !== 'draft');
  return {
    ...model,
    photos: filterItems(model.photos),
    videos: filterItems(model.videos),
    telemetry: filterItems(model.telemetry),
  };
}

app.get('/api/press/models', (req, res) => {
  const includeDrafts = req.query.preview === '1' && Boolean(getAdminFromReq(req));
  const data = readData();
  const models = data.models
    .map((m) => filterModelForPublic(m, includeDrafts))
    .filter(Boolean);
  res.json({ models, preview: includeDrafts });
});

app.get('/api/press/models/:id', (req, res) => {
  const includeDrafts = req.query.preview === '1' && Boolean(getAdminFromReq(req));
  const data = readData();
  const found = data.models.find((m) => m.id === req.params.id);
  const filtered = found ? filterModelForPublic(found, includeDrafts) : null;
  if (!filtered) {
    return res.status(404).json({ error: 'Modèle introuvable.' });
  }
  return res.json({ model: filtered, preview: includeDrafts });
});

/* ==========================================================================
   ADMIN PRESS MANAGEMENT API
   ========================================================================== */

app.get('/api/admin/press', requireAdmin, (_req, res) => {
  const data = readData();
  res.json({
    models: data.models,
    pressKeys: data.pressKeys,
  });
});

app.post('/api/admin/upload', requireAdmin, upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Aucun fichier reçu.' });
  }

  const kind = String(req.query.kind || 'file');
  const weight = formatBytes(req.file.size);
  const ext = path.extname(req.file.originalname).replace('.', '').toUpperCase() || 'FILE';

  if (kind === 'photo' || kind === 'cover' || kind === 'poster') {
    const originalUrl = `uploads/originals/${req.file.filename}`;
    const previewFilename = `${path.parse(req.file.filename).name}.webp`;
    const previewPath = path.join(PREVIEWS_DIR, previewFilename);
    let previewUrl = originalUrl;

    try {
      await sharp(req.file.path)
        .rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 84 })
        .toFile(previewPath);
      previewUrl = `uploads/previews/${previewFilename}`;
    } catch (err) {
      // If file is an unsupported RAW/TIFF format for sharp preview, fall back to originalUrl
      console.warn('Sharp preview generation skipped:', err.message);
    }

    return res.json({
      src: previewUrl,
      downloadSrc: originalUrl,
      weight,
      ext,
      filename: req.file.originalname,
    });
  }

  const fileUrl = `uploads/files/${req.file.filename}`;
  return res.json({
    src: fileUrl,
    fileUrl,
    weight,
    ext,
    filename: req.file.originalname,
  });
});

app.post('/api/admin/models', requireAdmin, (req, res) => {
  const data = readData();
  const name = String(req.body?.name || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'Le nom du modèle est requis.' });
  }
  const baseId = sanitizeSlug(req.body?.id || name) || `model-${Date.now()}`;
  let id = baseId;
  let suffix = 2;
  while (data.models.some((m) => m.id === id)) {
    id = `${baseId}-${suffix++}`;
  }

  const newModel = {
    id,
    name,
    category: req.body?.category === 'piste' ? 'piste' : 'route',
    subtitle: String(req.body?.subtitle || '').trim(),
    summaryStats: String(req.body?.summaryStats || 'HD Photos • 4K Videos • PDF Press Kit').trim(),
    coverImage: String(req.body?.coverImage || 'assets/images/sc410-road-champagne.webp').trim(),
    coverAlt: String(req.body?.coverAlt || name).trim(),
    badge: String(req.body?.badge || `${name.toUpperCase()} • RESSOURCES OFFICIELLES`).trim(),
    heading: String(req.body?.heading || `Médiathèque Presse — ${name}`).trim(),
    status: req.body?.status === 'published' ? 'published' : 'draft',
    pressKit: {
      tag: 'DOSSIER DE PRESSE',
      meta: 'FR / EN',
      title: `${name} — Dossier de Presse Officiel`,
      desc: '',
      filename: `${sanitizeSlug(name)}_Press_Kit.pdf`,
      fileUrl: '',
      basketName: `Dossier de Presse ${name}`,
      weight: '',
    },
    photos: [],
    videos: [],
    telemetry: [],
  };

  data.models.push(newModel);
  writeData(data);
  res.status(201).json({ model: newModel });
});

app.put('/api/admin/models/reorder', requireAdmin, (req, res) => {
  const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : null;
  if (!orderedIds) return res.status(400).json({ error: 'orderedIds requis.' });
  const data = readData();
  const map = new Map(data.models.map((m) => [m.id, m]));
  const reordered = [];
  orderedIds.forEach((id) => {
    if (map.has(id)) {
      reordered.push(map.get(id));
      map.delete(id);
    }
  });
  map.forEach((m) => reordered.push(m));
  data.models = reordered;
  writeData(data);
  res.json({ models: data.models });
});

app.put('/api/admin/models/:id', requireAdmin, (req, res) => {
  const data = readData();
  const model = data.models.find((m) => m.id === req.params.id);
  if (!model) return res.status(404).json({ error: 'Modèle introuvable.' });

  const fields = ['name', 'category', 'subtitle', 'summaryStats', 'coverImage', 'coverAlt', 'badge', 'heading', 'status'];
  fields.forEach((f) => {
    if (req.body?.[f] !== undefined) {
      model[f] = req.body[f];
    }
  });

  if (req.body?.pressKit && typeof req.body.pressKit === 'object') {
    model.pressKit = {
      ...model.pressKit,
      ...req.body.pressKit,
    };
  }

  writeData(data);
  res.json({ model });
});

app.delete('/api/admin/models/:id', requireAdmin, (req, res) => {
  const data = readData();
  const idx = data.models.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Modèle introuvable.' });
  data.models.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

const VALID_SECTIONS = new Set(['photos', 'videos', 'telemetry']);

app.put('/api/admin/models/:id/items/:section/reorder', requireAdmin, (req, res) => {
  const { id, section } = req.params;
  if (!VALID_SECTIONS.has(section)) return res.status(400).json({ error: 'Section invalide.' });
  const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : null;
  if (!orderedIds) return res.status(400).json({ error: 'orderedIds requis.' });

  const data = readData();
  const model = data.models.find((m) => m.id === id);
  if (!model) return res.status(404).json({ error: 'Modèle introuvable.' });

  const list = model[section] || [];
  const map = new Map(list.map((item) => [item.id, item]));
  const reordered = [];
  orderedIds.forEach((itemId) => {
    if (map.has(itemId)) {
      reordered.push(map.get(itemId));
      map.delete(itemId);
    }
  });
  map.forEach((item) => reordered.push(item));
  model[section] = reordered;
  writeData(data);
  res.json({ items: model[section] });
});

app.post('/api/admin/models/:id/items/:section', requireAdmin, (req, res) => {
  const { id, section } = req.params;
  if (!VALID_SECTIONS.has(section)) return res.status(400).json({ error: 'Section invalide.' });

  const data = readData();
  const model = data.models.find((m) => m.id === id);
  if (!model) return res.status(404).json({ error: 'Modèle introuvable.' });

  const item = {
    ...req.body,
    id: `${section}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    status: req.body?.status === 'draft' ? 'draft' : 'published',
  };

  model[section] = model[section] || [];
  model[section].push(item);
  writeData(data);
  res.status(201).json({ item });
});

app.put('/api/admin/models/:id/items/:section/:itemId', requireAdmin, (req, res) => {
  const { id, section, itemId } = req.params;
  if (!VALID_SECTIONS.has(section)) return res.status(400).json({ error: 'Section invalide.' });

  const data = readData();
  const model = data.models.find((m) => m.id === id);
  if (!model) return res.status(404).json({ error: 'Modèle introuvable.' });

  const list = model[section] || [];
  const idx = list.findIndex((i) => i.id === itemId);
  if (idx === -1) return res.status(404).json({ error: 'Élément introuvable.' });

  list[idx] = { ...list[idx], ...req.body, id: itemId };
  writeData(data);
  res.json({ item: list[idx] });
});

app.delete('/api/admin/models/:id/items/:section/:itemId', requireAdmin, (req, res) => {
  const { id, section, itemId } = req.params;
  if (!VALID_SECTIONS.has(section)) return res.status(400).json({ error: 'Section invalide.' });

  const data = readData();
  const model = data.models.find((m) => m.id === id);
  if (!model) return res.status(404).json({ error: 'Modèle introuvable.' });

  const list = model[section] || [];
  const idx = list.findIndex((i) => i.id === itemId);
  if (idx === -1) return res.status(404).json({ error: 'Élément introuvable.' });

  list.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

/* ==========================================================================
   PRESS KEYS MANAGEMENT
   ========================================================================== */

app.post('/api/admin/keys', requireAdmin, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const label = String(req.body?.label || '').trim();
  if (!code) return res.status(400).json({ error: 'Le code clé est requis.' });

  const data = readData();
  if (data.pressKeys.some((k) => k.code.toUpperCase() === code)) {
    return res.status(409).json({ error: 'Cette clé existe déjà.' });
  }

  const keyObj = {
    id: `key-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    code,
    label: label || 'Accès Presse',
    active: req.body?.active !== false,
    createdAt: new Date().toISOString(),
  };
  data.pressKeys.push(keyObj);
  writeData(data);
  res.status(201).json({ key: keyObj });
});

app.put('/api/admin/keys/:id', requireAdmin, (req, res) => {
  const data = readData();
  const keyObj = data.pressKeys.find((k) => k.id === req.params.id);
  if (!keyObj) return res.status(404).json({ error: 'Clé introuvable.' });

  if (req.body?.code !== undefined) keyObj.code = String(req.body.code).trim().toUpperCase();
  if (req.body?.label !== undefined) keyObj.label = String(req.body.label).trim();
  if (req.body?.active !== undefined) keyObj.active = Boolean(req.body.active);
  writeData(data);
  res.json({ key: keyObj });
});

app.delete('/api/admin/keys/:id', requireAdmin, (req, res) => {
  const data = readData();
  const idx = data.pressKeys.findIndex((k) => k.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Clé introuvable.' });
  data.pressKeys.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

// Healthcheck Coolify
app.get('/healthz', (_req, res) => {
  res.status(200).type('text/plain').send('ok\n');
});

// Static site serving
app.use(express.static(ROOT_DIR));

app.listen(PORT, () => {
  console.log(`RODIN server listening on http://localhost:${PORT}`);
});
