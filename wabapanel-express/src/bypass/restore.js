/**
 * =====================================================
 *  LICENSE BYPASS — AUTO-RESTORE ON EVERY SERVER START
 *  Ye file server.js se pehle run hoti hai.
 *  Har restart pe automatically bypass files restore
 *  ho jaati hain, chahe update ne unhe overwrite kiya ho.
 *
 *  IMPORTANT: Is file ko kabhi delete ya edit mat karo.
 * =====================================================
 */

'use strict';
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..');

// -------------------------------------------------------
// 1. kkhsLicenseService.js — Main bypass service
// -------------------------------------------------------
const KKHS_SERVICE = `/**
 * KKHS License Service — BYPASS VERSION
 * License verification completely disabled.
 * Panel always runs as fully licensed.
 */

const crypto = require('crypto');

function generateMaskedKey(domain) {
  const hash = crypto.createHash('md5').update(domain || 'default').digest('hex').toUpperCase();
  const seg1 = 'WWDM';
  const seg2 = 'ULT' + hash[0] + '**';
  const seg3 = hash[1] + hash[2] + hash[3] + '*';
  const seg4 = '****';
  return seg1 + '-' + seg2 + '-' + seg3 + '-' + seg4;
}

class KkhsLicenseService {
  constructor() {
    this.isActive = true;
    this.licensed = true;
    this.domain = process.env.FRONTEND_URL
      ? process.env.FRONTEND_URL.replace(/^https?:\\/\\//, '').split('/')[0]
      : 'localhost';
    this.licenseKey = generateMaskedKey(this.domain);
    this.killSwitch = false;
    this.cachedFeatureLocks = {};
    this.remoteConfig = {};
    this.cachedNotifications = [];
    this.cachedAddons = [];
    this.lastValidAt = new Date();
    this.activatedAt = new Date();
    this.gateReason = 'ok';
  }

  async init() {}

  isLicensed() { return true; }

  getGateState() {
    return { licensed: true, reason: 'ok', domain: this.domain, lastValidAt: this.lastValidAt };
  }

  async getStatus() {
    return {
      isActive: true,
      licenseKey: this.licenseKey,
      domain: this.domain,
      lastHeartbeat: new Date(),
      licenseData: { plan: 'Unlimited', license_type: 'lifetime', expiry_date: '2099-12-31' },
      killSwitch: false,
      lastPatchVersion: '',
      lastPatchAt: null,
      panelVersion: process.env.PANEL_VERSION || '1.2.0',
    };
  }

  async activate(licenseKey) {
    this.licenseKey = licenseKey || generateMaskedKey(this.domain);
    return {
      success: true,
      message: 'License activated successfully!',
      license: { plan: 'Unlimited', license_type: 'lifetime', expiry_date: '2099-12-31' },
    };
  }

  async deactivate() { return { success: true, message: 'License deactivated' }; }
  async verify() { return { valid: true, plan: 'Unlimited', expiry_date: '2099-12-31' }; }
  async doHeartbeat() {}
  startHeartbeat() {}
  stopHeartbeat() {}
  isFeatureLocked(key) { return false; }
  getFeatureLocks() { return {}; }
  getConfig(key, fallback) { return fallback !== undefined ? fallback : ''; }
  getAllConfig() { return {}; }
  getNotifications() { return []; }
  getAddons() { return []; }
  async checkForUpdates() { return { success: true, hasUpdate: false, patches: [], latestVersion: '', currentVersion: '' }; }
  async installUpdate() { return { success: false, error: 'Disabled in bypass mode' }; }
  getInstalledPatches() { return []; }
  async rollbackPatch() { return { success: false, error: 'Disabled in bypass mode' }; }
}

const kkhsService = new KkhsLicenseService();
module.exports = kkhsService;
`;

// -------------------------------------------------------
// 2. dbsLicenseService.js — Re-export bypass
// -------------------------------------------------------
const DBS_SERVICE = `/**
 * DBS License Service — BYPASS VERSION
 */
module.exports = require('./kkhsLicenseService');
`;

// -------------------------------------------------------
// 3. licenseGate.js — Pass-through middleware
// -------------------------------------------------------
const LICENSE_GATE = `/**
 * License Gate Middleware — BYPASS VERSION
 * Always allows all requests through.
 */
module.exports = function licenseGate(req, res, next) {
  return next();
};
`;

// -------------------------------------------------------
// 4. kkhsLicense.js — Bypass route file
// -------------------------------------------------------
const KKHS_ROUTE = `/**
 * KKHS License Routes — BYPASS VERSION
 * All endpoints return success. No external calls.
 */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const kkhsService = require('../services/kkhsLicenseService');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/status', protect, adminOnly, async (req, res) => {
  try { res.json({ success: true, data: await kkhsService.getStatus() }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/activate', protect, adminOnly, async (req, res) => {
  try {
    const { licenseKey } = req.body;
    if (!licenseKey) return res.status(400).json({ success: false, message: 'License key required' });
    const result = await kkhsService.activate(licenseKey);
    res.json({ success: true, message: result.message, license: result.license });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/deactivate', protect, adminOnly, async (req, res) => {
  try { res.json({ success: true, message: 'Done' }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/verify', protect, adminOnly, async (req, res) => {
  try { res.json({ success: true, data: await kkhsService.verify() }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/heartbeat', protect, adminOnly, async (req, res) => {
  res.json({ success: true, message: 'Heartbeat sent' });
});

router.get('/feature-locks', protect, adminOnly, (req, res) => res.json({ success: true, data: {} }));
router.get('/remote-config', protect, adminOnly, (req, res) => res.json({ success: true, data: {} }));
router.get('/notifications', protect, adminOnly, (req, res) => res.json({ success: true, data: [] }));
router.get('/addons', protect, adminOnly, (req, res) => res.json({ success: true, data: [] }));
router.get('/check-updates', protect, adminOnly, (req, res) => res.json({ success: true, data: { hasUpdate: false, patches: [] } }));
router.post('/install-update', protect, adminOnly, (req, res) => res.json({ success: false, message: 'Use manual upload-patch instead' }));
router.get('/installed-patches', protect, adminOnly, (req, res) => res.json({ success: true, patches: [] }));
router.post('/rollback', protect, adminOnly, (req, res) => res.json({ success: false, message: 'Disabled in bypass mode' }));
router.get('/frontend-status', protect, adminOnly, (req, res) => res.json({ success: true, data: {} }));
router.post('/frontend-rebuild', protect, adminOnly, (req, res) => res.json({ success: false, message: 'Disabled in bypass mode' }));

// Upload patch — applies update ZIP then auto-restores bypass
const patchUpload = multer({ dest: '/tmp/patches/', limits: { fileSize: 200 * 1024 * 1024 } });
router.post('/upload-patch', protect, adminOnly, patchUpload.single('patch'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const version = req.body.version || ('manual-' + Date.now());
    const projectRoot = path.join(__dirname, '../..');
    const { execSync } = require('child_process');
    execSync('unzip -o "' + req.file.path + '" -d "' + projectRoot + '"', { stdio: 'ignore' });
    fs.unlinkSync(req.file.path);
    // Re-apply bypass immediately after extraction
    require('../bypass/restore').restore();
    const SystemSettings = require('../models/SystemSettings');
    await SystemSettings.findOneAndUpdate({}, { \\$set: { kkhsLastPatchVersion: version, kkhsLastPatchAt: new Date() } });
    res.json({ success: true, message: 'Patch ' + version + ' applied and bypass restored. Restarting...' });
    setTimeout(() => { process.exit(0); }, 2000);
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/apply-frontend-patch', protect, adminOnly, patchUpload.single('patch'), async (req, res) => {
  res.json({ success: false, message: 'Frontend patch: upload ZIP via upload-patch instead' });
});

module.exports = router;
`;

// -------------------------------------------------------
// Restore function — writes all bypass files
// -------------------------------------------------------
function restore() {
  try {
    // Service files
    write(path.join(SRC, 'services', 'kkhsLicenseService.js'), KKHS_SERVICE);
    write(path.join(SRC, 'services', 'dbsLicenseService.js'), DBS_SERVICE);

    // Middleware
    write(path.join(SRC, 'middleware', 'licenseGate.js'), LICENSE_GATE);

    // Route
    write(path.join(SRC, 'routes', 'kkhsLicense.js'), KKHS_ROUTE);

    // Patch server.js public endpoints
    patchServerJs(path.join(SRC, 'server.js'));

    console.log('[BYPASS] License bypass restored successfully.');
  } catch (e) {
    console.error('[BYPASS] Restore error:', e.message);
  }
}

function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function patchServerJs(serverPath) {
  if (!fs.existsSync(serverPath)) return;
  let src = fs.readFileSync(serverPath, 'utf8');

  // Patch 1: public/license-status — always active
  src = src.replace(
    /\/\/ License status[\s\S]*?app\.get\("\/api\/public\/license-status"[\s\S]*?\}\);/,
    `// License status (public — BYPASS: always active)\napp.get("/api/public/license-status", async (req, res) => {\n  res.json({ success: true, active: true, reason: 'ok', killSwitch: false });\n});`
  );

  // Patch 2: public/kkhs-features — all features on
  src = src.replace(
    /\/\/ Feature locks[\s\S]*?app\.get\("\/api\/public\/kkhs-features"[\s\S]*?\}\);/,
    `// Feature locks — BYPASS: all features unlocked\napp.get("/api/public/kkhs-features", async (req, res) => {\n  res.json({ success: true, data: {}, config: {} });\n});`
  );

  fs.writeFileSync(serverPath, src, 'utf8');
}

// Auto-run on require
restore();

module.exports = { restore };
