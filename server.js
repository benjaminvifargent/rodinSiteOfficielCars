const express = require('express');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const sharp = require('sharp');
const { ZipArchive } = require('archiver');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getMailConfigSummary, sendMail } = require('./lib/mailer');
const { createDefaultCareerJobs } = require('./lib/default-careers');
const {
  recordConfiguratorTrack,
  computeConfiguratorStats,
  buildConfiguratorCsv,
} = require('./lib/configurator-analytics');
const {
  escapeHtml,
  getDefaultNewsletterContent,
  mergeNewsletterContent,
  renderClientContactEmail,
  renderAdminContactEmail,
  renderClientMediaEmail,
  renderAdminMediaEmail,
  renderPressTokenEmail,
  renderNewsletterEmail,
} = require('./lib/email-templates');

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
        topic: 'product',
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
        topic: 'product',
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
      ...createDefaultTopicModels(),
    ],
    topicsSeeded: true,
    submissions: [],
    newsletterSubscribers: [],
    newsletters: [createDefaultNewsletterDraft()],
    careerJobs: createDefaultCareerJobs(),
  };
}

function createDefaultNewsletterDraft() {
  const now = new Date().toISOString();
  return {
    id: 'nl-chronicles-01',
    subject: 'RODIN Chronicles — Edition No. 01 // Shadow and Matter',
    preheader: 'Secret Revelation • The Rodin Duality: Road vs Track',
    status: 'draft',
    content: getDefaultNewsletterContent(),
    createdAt: now,
    updatedAt: now,
    sentAt: null,
    sentCount: 0,
    failedCount: 0,
    simulatedCount: 0,
  };
}

function createDefaultTopicModels() {
  return [
    {
      id: 'rodin-fzed',
      name: 'RODIN FZED',
      topic: 'motorsport',
      category: 'piste',
      subtitle: '675 HP Cosworth-powered open-wheel track weapon built in New Zealand.',
      summaryStats: '4 HD Photos • Motorsport Archive',
      coverImage: 'assets/images/story/05-not-our-first-try/fzed-track-04.jpg',
      coverAlt: 'RODIN FZED on track',
      badge: 'RODIN FZED • MOTORSPORT ARCHIVE',
      heading: 'Motorsport Media — RODIN FZED',
      status: 'published',
      pressKit: {
        tag: 'MOTORSPORT DOSSIER',
        meta: 'EN • OFFICIAL ARCHIVE',
        title: 'RODIN FZED — Technical Overview & Track Heritage',
        desc: 'Official press documentation for the 2016 RODIN FZED carbon-composite single-seater powered by Cosworth.',
        filename: 'RODIN_FZED_Press_Overview.pdf',
        fileUrl: '',
        basketName: 'RODIN FZED Press Overview',
        weight: '—',
      },
      photos: [
        {
          id: 'fzed-photo-1',
          title: 'RODIN FZED — On Track Motion',
          meta: 'HD • JPG',
          type: 'JPG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/fzed-track-04.jpg',
          downloadSrc: 'assets/images/story/05-not-our-first-try/fzed-track-04.jpg',
          alt: 'RODIN FZED in motion on track',
          downloadName: 'RODIN_FZED_Track.jpg',
          status: 'published',
        },
        {
          id: 'fzed-photo-2',
          title: 'RODIN FZED — Side Profile Studio',
          meta: 'HD • PNG',
          type: 'PNG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/fzed-profile.png',
          downloadSrc: 'assets/images/story/05-not-our-first-try/fzed-profile.png',
          alt: 'RODIN FZED side profile',
          downloadName: 'RODIN_FZED_Profile.png',
          status: 'published',
        },
        {
          id: 'fzed-photo-3',
          title: 'RODIN FZED — Carbon Bodywork Detail',
          meta: 'HD • JPG',
          type: 'JPG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/fzed-static-13.jpg',
          downloadSrc: 'assets/images/story/05-not-our-first-try/fzed-static-13.jpg',
          alt: 'RODIN FZED carbon bodywork detail',
          downloadName: 'RODIN_FZED_Carbon_Detail.jpg',
          status: 'published',
        },
        {
          id: 'fzed-photo-4',
          title: 'RODIN Engineers — FZED & FZERO Chassis',
          meta: 'HD • JPG',
          type: 'JPG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/fzed-fzero-engineers.jpg',
          downloadSrc: 'assets/images/story/05-not-our-first-try/fzed-fzero-engineers.jpg',
          alt: 'RODIN engineers working on FZED and FZERO',
          downloadName: 'RODIN_FZED_Engineers.jpg',
          status: 'published',
        },
      ],
      videos: [],
      telemetry: [],
    },
    {
      id: 'rodin-fzero',
      name: 'RODIN FZERO',
      topic: 'motorsport',
      category: 'piste',
      subtitle: 'Zero-restrictions 1,000+ HP twin-turbo V10 hypercar conceived for ultimate lap times.',
      summaryStats: '4 HD Photos • Motorsport Archive',
      coverImage: 'assets/images/story/05-not-our-first-try/fzero-mt-lyford-16.jpg',
      coverAlt: 'RODIN FZERO testing at Mt Lyford',
      badge: 'RODIN FZERO • MOTORSPORT ARCHIVE',
      heading: 'Motorsport Media — RODIN FZERO',
      status: 'published',
      pressKit: {
        tag: 'MOTORSPORT DOSSIER',
        meta: 'EN • OFFICIAL ARCHIVE',
        title: 'RODIN FZERO — Zero-Restrictions Hypercar Dossier',
        desc: 'Official media dossier for the RODIN FZERO featuring the bespoke RC.TEN twin-turbo V10 engine and extreme ground-effect aerodynamics.',
        filename: 'RODIN_FZERO_Press_Overview.pdf',
        fileUrl: '',
        basketName: 'RODIN FZERO Press Overview',
        weight: '—',
      },
      photos: [
        {
          id: 'fzero-photo-1',
          title: 'RODIN FZERO — Mt Lyford Track Test',
          meta: 'HD • JPG',
          type: 'JPG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/fzero-mt-lyford-16.jpg',
          downloadSrc: 'assets/images/story/05-not-our-first-try/fzero-mt-lyford-16.jpg',
          alt: 'RODIN FZERO testing at Mt Lyford',
          downloadName: 'RODIN_FZERO_Mt_Lyford_16.jpg',
          status: 'published',
        },
        {
          id: 'fzero-photo-2',
          title: 'RODIN FZERO — Circuit Perspective',
          meta: 'HD • JPG',
          type: 'JPG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/fzero-mt-lyford-22.jpg',
          downloadSrc: 'assets/images/story/05-not-our-first-try/fzero-mt-lyford-22.jpg',
          alt: 'RODIN FZERO on Mt Lyford circuit',
          downloadName: 'RODIN_FZERO_Mt_Lyford_22.jpg',
          status: 'published',
        },
        {
          id: 'fzero-photo-3',
          title: 'RODIN FZERO — Hypercar Profile',
          meta: 'HD • JPG',
          type: 'JPG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/fzero-hypercar.jpg',
          downloadSrc: 'assets/images/story/05-not-our-first-try/fzero-hypercar.jpg',
          alt: 'RODIN FZERO hypercar',
          downloadName: 'RODIN_FZERO_Hypercar.jpg',
          status: 'published',
        },
        {
          id: 'fzero-photo-4',
          title: 'RODIN RC.TEN — Twin-Turbo V10 Powertrain',
          meta: 'HD • JPG',
          type: 'JPG',
          weight: 'HD',
          src: 'assets/images/story/05-not-our-first-try/rc-ten-engine.jpg',
          downloadSrc: 'assets/images/story/05-not-our-first-try/rc-ten-engine.jpg',
          alt: 'RODIN RC.TEN V10 engine',
          downloadName: 'RODIN_RC_TEN_Engine.jpg',
          status: 'published',
        },
      ],
      videos: [],
      telemetry: [],
    },
    {
      id: 'rodin-corporate-brand',
      name: 'RODIN BRAND & IDENTITY',
      topic: 'corporate',
      category: 'corporate',
      subtitle: 'Official brand guidelines, RODIN logotypes, and Mt Lyford headquarters photography.',
      summaryStats: '3 Brand Assets • Corporate Press Kit',
      coverImage: 'assets/images/story/02-not-a-common-location/mt-lyford-documentary-13.webp',
      coverAlt: 'RODIN Mt Lyford Headquarters',
      badge: 'RODIN CORPORATE • BRAND & IDENTITY',
      heading: 'Corporate Media — Brand & Identity',
      status: 'published',
      pressKit: {
        tag: 'CORPORATE PRESS KIT',
        meta: 'EN • BRAND GUIDELINES',
        title: 'RODIN Cars — Corporate Profile & Brand Guidelines',
        desc: 'Official corporate overview, brand story, leadership background, and usage guidelines for RODIN trademarks and logotypes.',
        filename: 'RODIN_Corporate_Brand_Kit.pdf',
        fileUrl: '',
        basketName: 'RODIN Corporate Brand Kit',
        weight: '—',
      },
      photos: [
        {
          id: 'corp-asset-1',
          title: 'RODIN Official Logotype (Champagne SVG)',
          meta: 'Vector • SVG',
          type: 'SVG',
          weight: 'Vector',
          src: 'assets/svg/rodin-logo-champagne.svg',
          downloadSrc: 'assets/svg/rodin-logo-champagne.svg',
          alt: 'RODIN official champagne logo SVG',
          downloadName: 'RODIN_Logo_Champagne.svg',
          status: 'published',
        },
        {
          id: 'corp-asset-2',
          title: 'Mt Lyford Headquarters — Southern Alps',
          meta: 'HD • WebP',
          type: 'WebP',
          weight: 'HD',
          src: 'assets/images/story/02-not-a-common-location/mt-lyford-documentary-13.webp',
          downloadSrc: 'assets/images/story/02-not-a-common-location/mt-lyford-documentary-13.webp',
          alt: 'RODIN Mt Lyford headquarters beneath the Southern Alps',
          downloadName: 'RODIN_Mt_Lyford_HQ.webp',
          status: 'published',
        },
        {
          id: 'corp-asset-3',
          title: 'Mt Lyford Facility — Engineering & Manufacturing',
          meta: 'HD • WebP',
          type: 'WebP',
          weight: 'HD',
          src: 'assets/images/story/02-not-a-common-location/mt-lyford-documentary-01.webp',
          downloadSrc: 'assets/images/story/02-not-a-common-location/mt-lyford-documentary-01.webp',
          alt: 'RODIN Mt Lyford manufacturing facility',
          downloadName: 'RODIN_Mt_Lyford_Facility.webp',
          status: 'published',
        },
      ],
      videos: [],
      telemetry: [],
    },
  ];
}

function ensureExtendedData(data) {
  let dirty = false;
    if (Array.isArray(data.models)) {
    const validTopics = new Set(['product', 'motorsport', 'corporate']);
    data.models.forEach((m) => {
      if (!validTopics.has(m.topic)) {
        m.topic = 'product';
        dirty = true;
      }
      if (!Array.isArray(m.pressKits)) {
        m.pressKits = m.pressKit && (m.pressKit.title || m.pressKit.fileUrl || m.pressKit.filename)
          ? [{ id: m.pressKit.id || 'kit-1', ...m.pressKit }]
          : [];
        dirty = true;
      }
    });
    if (!data.topicsSeeded) {
      const defaults = createDefaultTopicModels();
      defaults.forEach((def) => {
        if (!data.models.some((m) => m.id === def.id)) {
          data.models.push(def);
          dirty = true;
        }
      });
      data.topicsSeeded = true;
      dirty = true;
    }
  }
  if (!Array.isArray(data.submissions)) {
    data.submissions = [];
    dirty = true;
  }
  if (!Array.isArray(data.newsletterSubscribers)) {
    data.newsletterSubscribers = [];
    dirty = true;
  }
  if (!Array.isArray(data.newsletters) || data.newsletters.length === 0) {
    data.newsletters = [createDefaultNewsletterDraft()];
    dirty = true;
  }
  if (!Array.isArray(data.careerJobs)) {
    data.careerJobs = createDefaultCareerJobs();
    dirty = true;
  }
  if (!Array.isArray(data.pressGrants)) {
    data.pressGrants = [];
    dirty = true;
  }
  return dirty;
}

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    const initial = createInitialData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  if (ensureExtendedData(parsed)) {
    writeData(parsed);
  }
  return parsed;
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

// Block direct access to private data directory, lib and server source
app.use(['/data', '/lib', '/server.js', '/package.json', '/package-lock.json'], (_req, res) => {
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

const uploadCareers = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, FILES_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const base = sanitizeSlug(path.basename(file.originalname, ext)) || 'cv';
      const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      cb(null, `${base}-${unique}${ext}`);
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.pdf' || ext === '.jpg' || ext === '.jpeg' || ext === '.jpe' || ext === '.png') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, JPG/JPEG and PNG files are accepted.'));
    }
  },
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getPublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    return String(process.env.PUBLIC_BASE_URL).trim().replace(/\/+$/, '');
  }
  const host = req?.get?.('host');
  if (host) {
    return `${req.protocol || 'http'}://${host}`;
  }
  return getMailConfigSummary().publicBaseUrl;
}

function generateReference(prefix) {
  const year = new Date().getFullYear();
  const code = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${year}-${code}`;
}

function toCsvRow(cells) {
  return cells
    .map((val) => {
      const s = String(val ?? '').replace(/\r?\n/g, ' ');
      return `"${s.replace(/"/g, '""')}"`;
    })
    .join(',');
}

function renderSubmissionEmailHtml(submission, kind, baseUrl) {
  const isMedia = submission.channel === 'media';
  if (kind === 'admin') {
    return isMedia
      ? renderAdminMediaEmail(submission, { baseUrl })
      : renderAdminContactEmail(submission, { baseUrl });
  }
  return isMedia
    ? renderClientMediaEmail(submission, { baseUrl })
    : renderClientContactEmail(submission, { baseUrl });
}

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
  // Sliding timeout: refresh session cookie while the admin navigates between storefront and admin
  const refreshedToken = signSession({
    adminId: admin.id,
    email: admin.email,
    exp: Date.now() + SESSION_TTL_MS,
  });
  res.cookie(SESSION_COOKIE, refreshedToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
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

function computePressExpiryIso(validity, rawExpiresAt) {
  const validityText = String(validity || '').trim().toLowerCase();
  if (rawExpiresAt === null || validityText.includes('no expiration') || validityText.includes('unlimited')) {
    return null;
  }
  if (rawExpiresAt) {
    const dt = new Date(rawExpiresAt);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString();
    }
  }
  const match = validityText.match(/^(\d+)\s*hours?/i);
  if (match) {
    const hours = Number(match[1]);
    if (Number.isFinite(hours) && hours > 0) {
      return new Date(Date.now() + hours * 3600 * 1000).toISOString();
    }
  }
  return null;
}

function verifyPressCredentials(data, email, code) {
  const normEmail = String(email || '').trim().toLowerCase();
  const normCode = String(code || '').trim().toUpperCase();
  if (!normEmail || !normCode) {
    return { ok: false, status: 400, error: 'Email et clé requis.' };
  }
  const match = (data.pressKeys || []).find((k) => k.active && k.code.toUpperCase() === normCode);
  if (!match) {
    return { ok: false, status: 401, error: 'Clé d’accréditation invalide ou révoquée.' };
  }
  const grant = (data.pressGrants || []).find(
    (g) => g.email === normEmail && g.tokenCode === normCode
  );
  if (grant && grant.expiresAt) {
    const expMs = new Date(grant.expiresAt).getTime();
    if (Number.isFinite(expMs) && Date.now() > expMs) {
      return {
        ok: false,
        status: 401,
        expired: true,
        error: 'Your media access duration has expired. Please request a new accreditation key.',
      };
    }
  }
  return {
    ok: true,
    label: match.label,
    expiresAt: grant ? grant.expiresAt || null : null,
  };
}

app.post('/api/press/login', (req, res) => {
  const data = readData();
  const check = verifyPressCredentials(data, req.body?.email, req.body?.key);
  if (!check.ok) {
    return res.status(check.status).json({ error: check.error, expired: Boolean(check.expired) });
  }
  return res.json({ ok: true, label: check.label, expiresAt: check.expiresAt });
});

app.post('/api/press/verify', (req, res) => {
  const data = readData();
  const check = verifyPressCredentials(data, req.body?.email, req.body?.key);
  if (!check.ok) {
    return res.status(check.status).json({ error: check.error, expired: Boolean(check.expired) });
  }
  return res.json({ ok: true, expiresAt: check.expiresAt });
});

function filterModelForPublic(model, includeDrafts) {
  if (!includeDrafts && model.status === 'draft') return null;
  const filterItems = (items = []) =>
    includeDrafts ? items : items.filter((item) => item.status !== 'draft');
  const photos = filterItems(model.photos);
  const videos = filterItems(model.videos);
  const telemetry = filterItems(model.telemetry);
  const pressKits = Array.isArray(model.pressKits) && model.pressKits.length > 0
    ? model.pressKits
    : (model.pressKit && (model.pressKit.title || model.pressKit.fileUrl || model.pressKit.filename) ? [model.pressKit] : []);

  const statsParts = [];
  if (photos.length > 0) statsParts.push(`${photos.length} HD ${photos.length === 1 ? 'Photo' : 'Photos'}`);
  if (videos.length > 0) statsParts.push(`${videos.length} ${videos.length === 1 ? 'Video' : 'Videos'}`);
  if (pressKits.length > 0) statsParts.push(`${pressKits.length} PDF Press ${pressKits.length === 1 ? 'Kit' : 'Kits'}`);
  if (telemetry.length > 0) statsParts.push(`${telemetry.length} Telemetry ${telemetry.length === 1 ? 'Sheet' : 'Sheets'}`);

  return {
    ...model,
    summaryStats: statsParts.join(' • ') || 'Official Press Resources',
    pressKits,
    pressKit: pressKits[pressKits.length - 1] || model.pressKit || {},
    photos,
    videos,
    telemetry,
  };
}

app.get('/api/press/models', (req, res) => {
  const includeDrafts = req.query.preview === '1' && Boolean(getAdminFromReq(req));
  const topicFilter = ['product', 'motorsport', 'corporate'].includes(req.query.topic)
    ? req.query.topic
    : null;
  const data = readData();
  const models = data.models
    .map((m) => filterModelForPublic(m, includeDrafts))
    .filter((m) => Boolean(m) && (!topicFilter || (m.topic || 'product') === topicFilter));
  res.json({ models, preview: includeDrafts, topic: topicFilter });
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

function resolveSafeMediaPath(rawSrc) {
  const clean = String(rawSrc || '').trim().split(/[?#]/)[0].replace(/^\/+/, '');
  if (!clean) return null;
  const resolved = path.resolve(ROOT_DIR, clean);
  const allowedRoots = [
    path.join(ROOT_DIR, 'assets') + path.sep,
    path.join(ROOT_DIR, 'uploads') + path.sep,
  ];
  if (!allowedRoots.some((root) => resolved.startsWith(root))) return null;
  try {
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
  } catch {
    return null;
  }
  return resolved;
}

app.post('/api/press/batch-download', (req, res) => {
  const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 100) : [];
  if (rawItems.length === 0) {
    return res.status(400).json({ error: 'Selection is empty.' });
  }

  const usedNames = new Set();
  const entries = [];
  for (const item of rawItems) {
    const filePath = resolveSafeMediaPath(item?.src);
    if (!filePath) continue;
    const rawName = path.basename(String(item?.downloadName || path.basename(filePath)).trim()) || path.basename(filePath);
    const safeBase = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = path.extname(safeBase);
    const stem = path.basename(safeBase, ext) || 'asset';
    let entryName = `${stem}${ext}`;
    let counter = 2;
    while (usedNames.has(entryName.toLowerCase())) {
      entryName = `${stem}_${counter++}${ext}`;
    }
    usedNames.add(entryName.toLowerCase());
    entries.push({ filePath, entryName });
  }

  if (entries.length === 0) {
    return res.status(400).json({ error: 'No valid files found for batch download.' });
  }

  const modelSlug = sanitizeSlug(req.body?.modelName || 'rodin') || 'rodin';
  const zipFilename = `RODIN_${modelSlug}_press_selection.zip`;

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);

  const archive = new ZipArchive({ zlib: { level: 1 } });
  archive.on('error', (err) => {
    console.error('Batch ZIP error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate ZIP archive.' });
    } else {
      res.end();
    }
  });

  archive.pipe(res);
  entries.forEach(({ filePath, entryName }) => {
    archive.file(filePath, { name: entryName });
  });
  archive.finalize();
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

  const validTopics = new Set(['product', 'motorsport', 'corporate']);
  const validCategories = new Set(['route', 'piste', 'corporate']);
  const topic = validTopics.has(req.body?.topic) ? req.body.topic : 'product';
  const category = validCategories.has(req.body?.category)
    ? req.body.category
    : topic === 'corporate'
      ? 'corporate'
      : topic === 'motorsport'
        ? 'piste'
        : 'route';

  const defaultKit = {
    id: 'kit-1',
    title: `${name} — Official Press Kit`,
    desc: '',
    filename: `${sanitizeSlug(name)}_Press_Kit.pdf`,
    fileUrl: '',
  };

  const newModel = {
    id,
    name,
    topic,
    category,
    subtitle: String(req.body?.subtitle || '').trim(),
    summaryStats: '',
    coverImage: String(req.body?.coverImage || 'assets/images/sc410-road-champagne.webp').trim(),
    coverAlt: String(req.body?.coverAlt || name).trim(),
    badge: String(req.body?.badge || `${name.toUpperCase()} • RESSOURCES OFFICIELLES`).trim(),
    heading: name,
    status: req.body?.status === 'published' ? 'published' : 'draft',
    pressKit: defaultKit,
    pressKits: [defaultKit],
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

  const fields = ['name', 'topic', 'category', 'subtitle', 'coverImage', 'coverAlt', 'badge', 'status'];
  fields.forEach((f) => {
    if (req.body?.[f] !== undefined) {
      model[f] = req.body[f];
    }
  });
  if (req.body?.name !== undefined) {
    model.heading = model.name;
  }

  if (Array.isArray(req.body?.pressKits)) {
    model.pressKits = req.body.pressKits.map((k, idx) => ({
      id: String(k?.id || `kit-${Date.now()}-${idx + 1}`),
      title: String(k?.title || '').trim(),
      desc: String(k?.desc || '').trim(),
      filename: String(k?.filename || '').trim(),
      fileUrl: String(k?.fileUrl || '').trim(),
    }));
    const latest = model.pressKits[model.pressKits.length - 1] || {};
    model.pressKit = {
      ...(model.pressKit || {}),
      ...latest,
    };
  } else if (req.body?.pressKit && typeof req.body.pressKit === 'object') {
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

/* ==========================================================================
   PUBLIC CONTACT, CAREERS, PRESS TRACK REQUEST & NEWSLETTER API
   ========================================================================== */

app.post('/api/contact', async (req, res) => {
  const title = String(req.body?.title || '').trim();
  const givenName = String(req.body?.givenName || '').trim();
  const lastName = String(req.body?.lastName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const countryCode = String(req.body?.countryCode || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const contactMode = String(req.body?.contactMode || '').trim();
  const reason = String(req.body?.reason || '').trim();
  const message = String(req.body?.message || '').trim();
  const source = String(req.body?.source || 'homepage').trim();

  if (!givenName || !lastName || !EMAIL_REGEX.test(email) || !contactMode || !reason) {
    return res.status(400).json({ error: 'Veuillez renseigner tous les champs obligatoires.' });
  }

  const isMedia = reason === 'media';
  const channel = isMedia ? 'media' : 'site';
  const now = new Date().toISOString();
  const reference = generateReference(isMedia ? 'PRESS' : 'RODIN');

  const submission = {
    id: `sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    reference,
    channel,
    source: source === 'contact' ? 'contact' : 'homepage',
    status: 'new',
    title,
    givenName,
    lastName,
    fullName: [title, givenName, lastName].filter(Boolean).join(' '),
    email,
    countryCode,
    phone,
    contactMode,
    reason,
    message,
    notes: '',
    createdAt: now,
    updatedAt: now,
    emails: {},
  };

  const baseUrl = getPublicBaseUrl(req);
  const mailCfg = getMailConfigSummary();

  const clientHtml = renderSubmissionEmailHtml(submission, 'client', baseUrl);
  const adminHtml = renderSubmissionEmailHtml(submission, 'admin', baseUrl);

  const clientSubject = isMedia
    ? `RODIN Press Office — Acknowledgment (${reference})`
    : `RODIN — Acknowledgment of Your Request (${reference})`;
  const adminSubject = isMedia
    ? `[SLA <12H] New Media Inquiry — ${submission.fullName} (${reference})`
    : `New RODIN Inquiry — ${submission.fullName} (${reference})`;
  const adminRecipient = isMedia ? mailCfg.pressNotifyEmail : mailCfg.adminNotifyEmail;

  const [clientResult, adminResult] = await Promise.all([
    sendMail({ to: email, subject: clientSubject, html: clientHtml }),
    sendMail({ to: adminRecipient, subject: adminSubject, html: adminHtml, replyTo: email }),
  ]);

  submission.emails = { client: clientResult, admin: adminResult };

  const data = readData();
  data.submissions.unshift(submission);
  writeData(data);

  return res.status(201).json({
    ok: true,
    id: submission.id,
    reference: submission.reference,
  });
});

app.post('/api/press/track-request', async (req, res) => {
  const publication = String(req.body?.publication || '').trim();
  const journalistName = String(req.body?.journalistName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const circuit = String(req.body?.circuit || '').trim();
  const modelId = String(req.body?.modelId || '').trim();

  if (!publication || !journalistName || !circuit) {
    return res.status(400).json({ error: 'Média, nom du journaliste et circuit requis.' });
  }
  if (email && !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Adresse email invalide.' });
  }

  const now = new Date().toISOString();
  const reference = generateReference('PRESS');
  const submission = {
    id: `sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    reference,
    channel: 'media',
    source: 'press-media',
    status: 'new',
    fullName: journalistName,
    publication,
    email,
    circuit,
    modelId,
    contactMode: 'email',
    reason: 'track-test',
    message: `Demande d'accréditation essai circuit (${circuit})${modelId ? ` — Modèle: ${modelId}` : ''}.`,
    notes: '',
    createdAt: now,
    updatedAt: now,
    emails: {},
  };

  const baseUrl = getPublicBaseUrl(req);
  const mailCfg = getMailConfigSummary();

  const adminHtml = renderSubmissionEmailHtml(submission, 'admin', baseUrl);
  const adminResult = await sendMail({
    to: mailCfg.pressNotifyEmail,
    subject: `[SLA <12H] Track Test Request — ${publication} (${reference})`,
    html: adminHtml,
    ...(email ? { replyTo: email } : {}),
  });

  let clientResult = null;
  if (email) {
    const clientHtml = renderSubmissionEmailHtml(submission, 'client', baseUrl);
    clientResult = await sendMail({
      to: email,
      subject: `RODIN Press Office — Track Test Request Received (${reference})`,
      html: clientHtml,
    });
  }

  submission.emails = {
    admin: adminResult,
    ...(clientResult ? { client: clientResult } : {}),
  };

  const data = readData();
  data.submissions.unshift(submission);
  writeData(data);

  return res.status(201).json({
    ok: true,
    id: submission.id,
    reference: submission.reference,
  });
});

app.post('/api/careers', (req, res) => {
  uploadCareers.array('attachments', 10)(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Erreur lors du téléversement des pièces jointes.' });
    }

    const fullName = String(req.body?.fullName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const role = String(req.body?.role || '').trim();
    const portfolio = String(req.body?.portfolio || '').trim();
    const rawMessage = String(req.body?.message || '').trim();

    if (!fullName || !EMAIL_REGEX.test(email) || !phone || !role) {
      return res.status(400).json({ error: 'Please complete all required fields.' });
    }

    const message = rawMessage || `Expression of Interest — ${role}`;

    const attachments = (req.files || []).map((f) => ({
      filename: f.originalname,
      url: `uploads/files/${f.filename}`,
      path: f.path,
      weight: formatBytes(f.size),
    }));

    const now = new Date().toISOString();
    const reference = generateReference('CAREER');
    const submission = {
      id: `sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      reference,
      channel: 'careers',
      source: 'careers',
      status: 'new',
      fullName,
      email,
      phone,
      role,
      portfolio,
      contactMode: 'email',
      reason: 'recruitment-interest',
      message,
      attachments: attachments.map(({ filename, url, weight }) => ({ filename, url, weight })),
      notes: '',
      createdAt: now,
      updatedAt: now,
      emails: {},
    };

    const baseUrl = getPublicBaseUrl(req);
    const mailCfg = getMailConfigSummary();

    const clientHtml = renderSubmissionEmailHtml(submission, 'client', baseUrl);
    const adminHtml = renderSubmissionEmailHtml(submission, 'admin', baseUrl);

    const [clientResult, adminResult] = await Promise.all([
      sendMail({
        to: email,
        subject: `RODIN Motorsport — Application Received (${reference})`,
        html: clientHtml,
      }),
      sendMail({
        to: mailCfg.careersNotifyEmail,
        subject: `New Careers Application — ${role} / ${fullName} (${reference})`,
        html: adminHtml,
        replyTo: email,
        attachments: attachments.map((a) => ({ filename: a.filename, path: a.path })),
      }),
    ]);

    submission.emails = { client: clientResult, admin: adminResult };

    const data = readData();
    data.submissions.unshift(submission);
    writeData(data);

    return res.status(201).json({
      ok: true,
      id: submission.id,
      reference: submission.reference,
    });
  });
});

app.post('/api/newsletter/subscribe', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const source = String(req.body?.source || '/').trim() || '/';

  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const data = readData();
  const now = new Date().toISOString();
  const existing = data.newsletterSubscribers.find((s) => s.email.toLowerCase() === email);

  if (existing) {
    if (existing.status === 'active') {
      return res.json({ ok: true, alreadySubscribed: true, subscriber: { id: existing.id, email: existing.email } });
    }
    existing.status = 'active';
    existing.source = source;
    existing.subscribedAt = now;
    existing.unsubscribedAt = null;
    if (!existing.unsubscribeToken) {
      existing.unsubscribeToken = crypto.randomBytes(20).toString('hex');
    }
    writeData(data);
    return res.json({ ok: true, alreadySubscribed: false, reactivated: true });
  }

  const subscriber = {
    id: `subnl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    email,
    source,
    status: 'active',
    unsubscribeToken: crypto.randomBytes(20).toString('hex'),
    subscribedAt: now,
    unsubscribedAt: null,
  };

  data.newsletterSubscribers.unshift(subscriber);
  writeData(data);
  return res.status(201).json({ ok: true, alreadySubscribed: false });
});

app.get('/api/newsletter/unsubscribe', (req, res) => {
  const token = String(req.query?.token || '').trim();
  const data = readData();
  const sub = token ? data.newsletterSubscribers.find((s) => s.unsubscribeToken === token) : null;

  if (sub && sub.status !== 'unsubscribed') {
    sub.status = 'unsubscribed';
    sub.unsubscribedAt = new Date().toISOString();
    writeData(data);
  }

  const message = sub
    ? `L'adresse <strong>${escapeHtml(sub.email)}</strong> a bien été désinscrite de la newsletter RODIN Chronicles.`
    : `Ce lien de désinscription est invalide ou déjà traité.`;

  res.status(200).type('text/html').send(`<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
<title>RODIN — Désinscription Newsletter</title></head>
<body style="margin:0;min-height:100vh;background:#070707;color:#e5e5e5;font-family:Montserrat,Arial,sans-serif;display:grid;place-items:center;padding:24px;">
  <div style="max-width:520px;width:100%;background:#111;border:1px solid rgba(162,141,91,0.35);padding:40px 32px;text-align:center;">
    <div style="font-size:22px;font-weight:900;letter-spacing:0.35em;color:#fff;margin-bottom:8px;">RODIN</div>
    <div style="font-size:10px;letter-spacing:0.25em;color:#A28D5B;text-transform:uppercase;margin-bottom:24px;">RODIN Chronicles</div>
    <p style="font-size:14px;line-height:1.65;color:#ccc;margin:0 0 28px;">${message}</p>
    <a href="/" style="display:inline-block;padding:12px 26px;background:#A28D5B;color:#000;font-weight:700;font-size:11px;letter-spacing:0.2em;text-transform:uppercase;text-decoration:none;">Retour au site RODIN</a>
  </div>
</body></html>`);
});

app.get('/api/newsletter/view/:id', (req, res) => {
  const data = readData();
  const nl = data.newsletters.find((n) => n.id === req.params.id);
  if (!nl) {
    return res.status(404).type('text/plain').send('Newsletter introuvable.');
  }
  const baseUrl = getPublicBaseUrl(req);
  const html = renderNewsletterEmail(nl, {
    baseUrl,
    viewOnlineUrl: `${baseUrl}/api/newsletter/view/${encodeURIComponent(nl.id)}`,
    unsubscribeUrl: `${baseUrl}/contact.html`,
  });
  return res.status(200).type('text/html').send(html);
});

/* ==========================================================================
   ADMIN CRM, EMAILING, NEWSLETTER & SUBSCRIBERS API
   ========================================================================== */

app.get('/api/admin/mail-status', requireAdmin, (_req, res) => {
  res.json(getMailConfigSummary());
});

app.get('/api/admin/submissions', requireAdmin, (_req, res) => {
  const data = readData();
  const submissions = [...data.submissions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  res.json({ submissions });
});

app.get('/api/admin/submissions/export.csv', requireAdmin, (_req, res) => {
  const data = readData();
  const rows = [
    toCsvRow(['Référence', 'Date', 'Canal', 'Source', 'Statut', 'Nom', 'Média / Rôle', 'Email', 'Téléphone', 'Canal préféré', 'Motif', 'Message', 'Notes']),
    ...data.submissions.map((s) =>
      toCsvRow([
        s.reference,
        s.createdAt,
        s.channel,
        s.source,
        s.status,
        s.fullName || `${s.givenName || ''} ${s.lastName || ''}`.trim(),
        s.publication || s.role || '',
        s.email || '',
        formatPhoneString(s),
        s.contactMode || '',
        s.reason || '',
        s.message || '',
        s.notes || '',
      ])
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rodin-submissions.csv"');
  res.send(`\uFEFF${rows.join('\n')}`);
});

function formatPhoneString(s) {
  if (!s || !s.phone) return '';
  return [s.countryCode, s.phone].filter(Boolean).join(' ');
}

app.patch('/api/admin/submissions/:id', requireAdmin, (req, res) => {
  const data = readData();
  const sub = data.submissions.find((s) => s.id === req.params.id);
  if (!sub) return res.status(404).json({ error: 'Soumission introuvable.' });

  const validStatuses = new Set(['new', 'in_progress', 'handled', 'archived']);
  if (req.body?.status !== undefined) {
    if (!validStatuses.has(req.body.status)) {
      return res.status(400).json({ error: 'Statut invalide.' });
    }
    sub.status = req.body.status;
  }
  if (req.body?.notes !== undefined) {
    sub.notes = String(req.body.notes);
  }
  sub.updatedAt = new Date().toISOString();
  writeData(data);
  res.json({ submission: sub });
});

app.delete('/api/admin/submissions/:id', requireAdmin, (req, res) => {
  const data = readData();
  const idx = data.submissions.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Soumission introuvable.' });
  data.submissions.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

app.get('/api/admin/submissions/:id/email/:kind', requireAdmin, (req, res) => {
  const { id, kind } = req.params;
  if (kind !== 'client' && kind !== 'admin') {
    return res.status(400).json({ error: 'Type email invalide.' });
  }
  const data = readData();
  const sub = data.submissions.find((s) => s.id === id);
  if (!sub) return res.status(404).json({ error: 'Soumission introuvable.' });

  const html = renderSubmissionEmailHtml(sub, kind, getPublicBaseUrl(req));
  res.status(200).type('text/html').send(html);
});

app.post('/api/admin/press-token/preview', requireAdmin, (req, res) => {
  const baseUrl = getPublicBaseUrl(req);
  const html = renderPressTokenEmail(
    {
      recipientName: String(req.body?.recipientName || 'Dear Colleague').trim(),
      recipientEmail: String(req.body?.recipientEmail || 'editorial@media.com').trim(),
      tokenCode: String(req.body?.tokenCode || 'RODIN2025').trim().toUpperCase(),
      scopeLabel: String(req.body?.scopeLabel || 'Full Master 8K + Press Kits').trim(),
      validity: String(req.body?.validity || '72 hours').trim(),
      portalUrl: '/log-press.html',
    },
    { baseUrl }
  );
  res.json({ html });
});

app.post('/api/admin/press-token/send', requireAdmin, async (req, res) => {
  const recipientName = String(req.body?.recipientName || '').trim();
  const recipientEmail = String(req.body?.recipientEmail || '').trim().toLowerCase();
  const tokenCode = String(req.body?.tokenCode || '').trim().toUpperCase();
  const scopeLabel = String(req.body?.scopeLabel || 'Full Master 8K + Press Kits').trim();
  const validity = String(req.body?.validity || '72 hours').trim();
  const submissionId = req.body?.submissionId ? String(req.body.submissionId) : null;

  if (!EMAIL_REGEX.test(recipientEmail) || !tokenCode) {
    return res.status(400).json({ error: 'Recipient email and token key required.' });
  }

  const baseUrl = getPublicBaseUrl(req);
  const html = renderPressTokenEmail(
    {
      recipientName: recipientName || 'Dear Colleague',
      recipientEmail,
      tokenCode,
      scopeLabel,
      validity,
      portalUrl: '/log-press.html',
    },
    { baseUrl }
  );

  const result = await sendMail({
    to: recipientEmail,
    subject: 'RODIN — Your Confidential Access & Press Accreditation Token Key',
    html,
  });

  const expiresAt = computePressExpiryIso(validity, req.body?.expiresAt);
  const data = readData();
  const existingIdx = data.pressGrants.findIndex(
    (g) => g.email === recipientEmail && g.tokenCode === tokenCode
  );
  const grantRecord = {
    id: existingIdx >= 0 ? data.pressGrants[existingIdx].id : `grant-${Date.now()}`,
    email: recipientEmail,
    tokenCode,
    scopeLabel,
    validity,
    expiresAt,
    sentAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) {
    data.pressGrants[existingIdx] = grantRecord;
  } else {
    data.pressGrants.push(grantRecord);
  }

  if (submissionId) {
    const sub = data.submissions.find((s) => s.id === submissionId);
    if (sub) {
      sub.emails = sub.emails || {};
      sub.emails.token = { ...result, tokenCode, expiresAt };
      if (sub.status === 'new') sub.status = 'handled';
      sub.updatedAt = new Date().toISOString();
    }
  }
  writeData(data);

  res.json({ ok: true, result, expiresAt });
});

/* Subscribers */

app.get('/api/admin/subscribers', requireAdmin, (_req, res) => {
  const data = readData();
  const subscribers = [...data.newsletterSubscribers].sort(
    (a, b) => new Date(b.subscribedAt).getTime() - new Date(a.subscribedAt).getTime()
  );
  res.json({ subscribers });
});

app.post('/api/admin/subscribers', requireAdmin, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ error: 'Adresse email invalide.' });
  }
  const data = readData();
  const existing = data.newsletterSubscribers.find((s) => s.email.toLowerCase() === email);
  if (existing) {
    return res.status(409).json({ error: 'Cette adresse est déjà enregistrée.' });
  }

  const subscriber = {
    id: `subnl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    email,
    source: 'admin',
    status: 'active',
    unsubscribeToken: crypto.randomBytes(20).toString('hex'),
    subscribedAt: new Date().toISOString(),
    unsubscribedAt: null,
  };
  data.newsletterSubscribers.unshift(subscriber);
  writeData(data);
  res.status(201).json({ subscriber });
});

app.patch('/api/admin/subscribers/:id', requireAdmin, (req, res) => {
  const data = readData();
  const sub = data.newsletterSubscribers.find((s) => s.id === req.params.id);
  if (!sub) return res.status(404).json({ error: 'Abonné introuvable.' });

  const nextStatus = req.body?.status === 'unsubscribed' ? 'unsubscribed' : 'active';
  sub.status = nextStatus;
  if (nextStatus === 'unsubscribed') {
    sub.unsubscribedAt = new Date().toISOString();
  } else {
    sub.unsubscribedAt = null;
  }
  writeData(data);
  res.json({ subscriber: sub });
});

app.delete('/api/admin/subscribers/:id', requireAdmin, (req, res) => {
  const data = readData();
  const idx = data.newsletterSubscribers.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Abonné introuvable.' });
  data.newsletterSubscribers.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

app.get('/api/admin/subscribers/export.csv', requireAdmin, (_req, res) => {
  const data = readData();
  const rows = [
    toCsvRow(['Email', 'Statut', 'Source', 'Date inscription', 'Date désinscription']),
    ...data.newsletterSubscribers.map((s) =>
      toCsvRow([s.email, s.status, s.source, s.subscribedAt, s.unsubscribedAt || ''])
    ),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rodin-newsletter-subscribers.csv"');
  res.send(`\uFEFF${rows.join('\n')}`);
});

/* Newsletters */

app.get('/api/admin/newsletters', requireAdmin, (_req, res) => {
  const data = readData();
  const newsletters = [...data.newsletters].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
  );
  res.json({ newsletters });
});

app.post('/api/admin/newsletters', requireAdmin, (req, res) => {
  const data = readData();
  const now = new Date().toISOString();
  let baseContent = getDefaultNewsletterContent();
  let subject = `RODIN Chronicles — Edition No. ${String(data.newsletters.length + 1).padStart(2, '0')}`;
  let preheader = 'Secret Revelation • Atelier & Track Engineering';

  if (req.body?.sourceId) {
    const src = data.newsletters.find((n) => n.id === req.body.sourceId);
    if (src) {
      baseContent = mergeNewsletterContent(JSON.parse(JSON.stringify(src.content)));
      subject = `${src.subject} (Copie)`;
      preheader = src.preheader || preheader;
    }
  }

  const newsletter = {
    id: `nl-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    subject: String(req.body?.subject || subject).trim(),
    preheader: String(req.body?.preheader || preheader).trim(),
    status: 'draft',
    content: baseContent,
    createdAt: now,
    updatedAt: now,
    sentAt: null,
    sentCount: 0,
    failedCount: 0,
    simulatedCount: 0,
  };

  data.newsletters.unshift(newsletter);
  writeData(data);
  res.status(201).json({ newsletter });
});

app.put('/api/admin/newsletters/:id', requireAdmin, (req, res) => {
  const data = readData();
  const nl = data.newsletters.find((n) => n.id === req.params.id);
  if (!nl) return res.status(404).json({ error: 'Newsletter introuvable.' });

  if (req.body?.subject !== undefined) nl.subject = String(req.body.subject).trim();
  if (req.body?.preheader !== undefined) nl.preheader = String(req.body.preheader).trim();
  if (req.body?.content !== undefined) nl.content = mergeNewsletterContent(req.body.content);
  nl.updatedAt = new Date().toISOString();

  writeData(data);
  res.json({ newsletter: nl });
});

app.delete('/api/admin/newsletters/:id', requireAdmin, (req, res) => {
  const data = readData();
  const idx = data.newsletters.findIndex((n) => n.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Newsletter introuvable.' });
  data.newsletters.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

app.post('/api/admin/newsletters/:id/preview', requireAdmin, (req, res) => {
  const data = readData();
  const nl = data.newsletters.find((n) => n.id === req.params.id);
  if (!nl) return res.status(404).json({ error: 'Newsletter introuvable.' });

  const candidate = {
    ...nl,
    ...(req.body?.subject !== undefined ? { subject: String(req.body.subject) } : {}),
    ...(req.body?.preheader !== undefined ? { preheader: String(req.body.preheader) } : {}),
    ...(req.body?.content !== undefined ? { content: mergeNewsletterContent(req.body.content) } : {}),
  };

  const baseUrl = getPublicBaseUrl(req);
  const html = renderNewsletterEmail(candidate, {
    baseUrl,
    viewOnlineUrl: `${baseUrl}/api/newsletter/view/${encodeURIComponent(nl.id)}`,
    unsubscribeUrl: `${baseUrl}/api/newsletter/unsubscribe?token=preview`,
  });

  res.json({ html });
});

app.post('/api/admin/newsletters/:id/send-test', requireAdmin, async (req, res) => {
  const testEmail = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL_REGEX.test(testEmail)) {
    return res.status(400).json({ error: 'Adresse email de test invalide.' });
  }

  const data = readData();
  const nl = data.newsletters.find((n) => n.id === req.params.id);
  if (!nl) return res.status(404).json({ error: 'Newsletter introuvable.' });

  const baseUrl = getPublicBaseUrl(req);
  const html = renderNewsletterEmail(nl, {
    baseUrl,
    viewOnlineUrl: `${baseUrl}/api/newsletter/view/${encodeURIComponent(nl.id)}`,
    unsubscribeUrl: `${baseUrl}/api/newsletter/unsubscribe?token=test`,
  });

  const result = await sendMail({
    to: testEmail,
    subject: `[TEST] ${nl.subject || 'RODIN Chronicles'}`,
    html,
  });

  res.json({ ok: true, result });
});

app.post('/api/admin/newsletters/:id/send', requireAdmin, async (req, res) => {
  const data = readData();
  const nl = data.newsletters.find((n) => n.id === req.params.id);
  if (!nl) return res.status(404).json({ error: 'Newsletter introuvable.' });

  const activeSubscribers = data.newsletterSubscribers.filter((s) => s.status === 'active');
  if (activeSubscribers.length === 0) {
    return res.status(400).json({ error: 'Aucun abonné actif dans la liste de diffusion.' });
  }

  const baseUrl = getPublicBaseUrl(req);
  let sentCount = 0;
  let failedCount = 0;
  let simulatedCount = 0;

  for (const sub of activeSubscribers) {
    const html = renderNewsletterEmail(nl, {
      baseUrl,
      viewOnlineUrl: `${baseUrl}/api/newsletter/view/${encodeURIComponent(nl.id)}`,
      unsubscribeUrl: `${baseUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(sub.unsubscribeToken || '')}`,
    });
    const result = await sendMail({
      to: sub.email,
      subject: nl.subject || 'RODIN Chronicles',
      html,
    });
    if (result.status === 'sent') sentCount += 1;
    else if (result.status === 'simulated') simulatedCount += 1;
    else failedCount += 1;
  }

  nl.status = 'sent';
  nl.sentAt = new Date().toISOString();
  nl.updatedAt = nl.sentAt;
  nl.sentCount = sentCount;
  nl.simulatedCount = simulatedCount;
  nl.failedCount = failedCount;
  writeData(data);

  res.json({
    ok: true,
    newsletter: nl,
    summary: {
      total: activeSubscribers.length,
      sentCount,
      simulatedCount,
      failedCount,
    },
  });
});

/* ==========================================================================
   CAREERS JOBS & INTERNSHIPS (PUBLIC + ADMIN)
   ========================================================================== */

function sanitizeCareerSections(rawSections) {
  if (!Array.isArray(rawSections)) return [];
  return rawSections
    .map((sec) => {
      const heading = String(sec?.heading || '').trim();
      const body = String(sec?.body || '').trim();
      const rawBullets = Array.isArray(sec?.bullets)
        ? sec.bullets
        : String(sec?.bullets || '').split(/\r?\n/);
      const bullets = rawBullets.map((b) => String(b || '').trim()).filter(Boolean);
      if (!heading && !body && bullets.length === 0) return null;
      return { heading, body, bullets };
    })
    .filter(Boolean);
}

function normalizeCareerJobPayload(body, existing = null) {
  const title = body?.title !== undefined ? String(body.title).trim() : existing?.title || '';
  const type =
    body?.type !== undefined
      ? body.type === 'internship'
        ? 'internship'
        : 'job'
      : existing?.type === 'internship'
      ? 'internship'
      : 'job';
  const location =
    body?.location !== undefined
      ? String(body.location).trim()
      : existing?.location || 'HQ IN NEW ZEALAND';
  const status =
    body?.status !== undefined
      ? body.status === 'draft'
        ? 'draft'
        : 'published'
      : existing?.status === 'draft'
      ? 'draft'
      : 'published';
  const intro = body?.intro !== undefined ? String(body.intro).trim() : existing?.intro || '';
  const sections =
    body?.sections !== undefined
      ? sanitizeCareerSections(body.sections)
      : existing?.sections || [];
  const closing = body?.closing !== undefined ? String(body.closing).trim() : existing?.closing || '';
  const applyLabel =
    body?.applyLabel !== undefined
      ? String(body.applyLabel).trim() || 'REGISTER YOUR INTEREST'
      : existing?.applyLabel || 'REGISTER YOUR INTEREST';

  let externalUrl =
    body?.externalUrl !== undefined ? String(body.externalUrl).trim() : existing?.externalUrl || '';
  if (externalUrl && !/^https?:\/\//i.test(externalUrl)) {
    externalUrl = '';
  }

  return {
    title,
    type,
    location: location || 'HQ IN NEW ZEALAND',
    status,
    intro,
    sections,
    closing,
    applyLabel,
    externalUrl,
  };
}

app.get('/api/careers/jobs', (req, res) => {
  const includeDrafts = req.query.preview === '1' && Boolean(getAdminFromReq(req));
  const data = readData();
  const jobs = includeDrafts
    ? data.careerJobs
    : data.careerJobs.filter((j) => j.status === 'published');
  res.json({ jobs, preview: includeDrafts });
});

app.get('/api/admin/careers', requireAdmin, (_req, res) => {
  const data = readData();
  res.json({ jobs: data.careerJobs });
});

app.post('/api/admin/careers', requireAdmin, (req, res) => {
  const data = readData();
  const now = new Date().toISOString();

  if (req.body?.sourceId) {
    const src = data.careerJobs.find((j) => j.id === req.body.sourceId);
    if (!src) return res.status(404).json({ error: 'Offre source introuvable.' });
    const copy = {
      ...JSON.parse(JSON.stringify(src)),
      id: `job-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      title: `${src.title} (Copie)`,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    data.careerJobs.push(copy);
    writeData(data);
    return res.status(201).json({ job: copy });
  }

  const normalized = normalizeCareerJobPayload(req.body);
  if (!normalized.title) {
    return res.status(400).json({ error: 'Le titre de l’offre est requis.' });
  }

  const baseSlug = sanitizeSlug(normalized.title) || 'position';
  let id = `job-${baseSlug}`;
  let suffix = 2;
  while (data.careerJobs.some((j) => j.id === id)) {
    id = `job-${baseSlug}-${suffix++}`;
  }

  const job = {
    id,
    ...normalized,
    createdAt: now,
    updatedAt: now,
  };

  data.careerJobs.push(job);
  writeData(data);
  return res.status(201).json({ job });
});

app.put('/api/admin/careers/reorder', requireAdmin, (req, res) => {
  const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : null;
  if (!orderedIds) return res.status(400).json({ error: 'orderedIds requis.' });

  const data = readData();
  const map = new Map(data.careerJobs.map((j) => [j.id, j]));
  const reordered = [];
  orderedIds.forEach((id) => {
    if (map.has(id)) {
      reordered.push(map.get(id));
      map.delete(id);
    }
  });
  map.forEach((j) => reordered.push(j));
  data.careerJobs = reordered;
  writeData(data);
  res.json({ jobs: data.careerJobs });
});

app.put('/api/admin/careers/:id', requireAdmin, (req, res) => {
  const data = readData();
  const job = data.careerJobs.find((j) => j.id === req.params.id);
  if (!job) return res.status(404).json({ error: 'Offre introuvable.' });

  const normalized = normalizeCareerJobPayload(req.body, job);
  if (!normalized.title) {
    return res.status(400).json({ error: 'Le titre de l’offre est requis.' });
  }

  Object.assign(job, normalized, { updatedAt: new Date().toISOString() });
  writeData(data);
  res.json({ job });
});

app.delete('/api/admin/careers/:id', requireAdmin, (req, res) => {
  const data = readData();
  const idx = data.careerJobs.findIndex((j) => j.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Offre introuvable.' });
  data.careerJobs.splice(idx, 1);
  writeData(data);
  res.json({ ok: true });
});

/* ==========================================================================
   SC410 CONFIGURATOR ANALYTICS (PUBLIC TRACKING + ADMIN DASHBOARD)
   ========================================================================== */

app.post('/api/configurator/track', (req, res) => {
  const result = recordConfiguratorTrack(req.body);
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true });
});

app.get('/api/admin/configurator/stats', requireAdmin, (req, res) => {
  const period = ['7d', '30d', 'all'].includes(req.query?.period) ? req.query.period : 'all';
  res.json(computeConfiguratorStats(period));
});

app.get('/api/admin/configurator/export.csv', requireAdmin, (req, res) => {
  const period = ['7d', '30d', 'all'].includes(req.query?.period) ? req.query.period : 'all';
  const csv = buildConfiguratorCsv(period);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="rodin-configurator-analytics-${period}.csv"`);
  res.send(csv);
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
