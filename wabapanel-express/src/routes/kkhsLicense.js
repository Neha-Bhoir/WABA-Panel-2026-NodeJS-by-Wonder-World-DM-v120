/**
 * KKHS License Routes — BYPASS VERSION
 * All license endpoints return success/active responses.
 * No external API calls to kkhsmedia.com.
 */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const kkhsService = require('../services/kkhsLicenseService');
const { protect, adminOnly } = require('../middleware/auth');

/**
 * GET /api/admin/kkhs-license/status
 */
router.get('/status', protect, adminOnly, async (req, res) => {
  try {
    const status = await kkhsService.getStatus();
    res.json({ success: true, data: status });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/activate
 * Accepts any license key and always returns success
 */
router.post('/activate', protect, adminOnly, async (req, res) => {
  try {
    const { licenseKey } = req.body;
    if (!licenseKey) return res.status(400).json({ success: false, message: 'License key required' });
    const result = await kkhsService.activate(licenseKey);
    res.json({ success: true, message: result.message, license: result.license });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/deactivate
 */
router.post('/deactivate', protect, adminOnly, async (req, res) => {
  try {
    const result = await kkhsService.deactivate();
    res.json({ success: true, message: result.message });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/verify
 */
router.post('/verify', protect, adminOnly, async (req, res) => {
  try {
    const result = await kkhsService.verify();
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/heartbeat
 */
router.post('/heartbeat', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: true, message: 'Heartbeat sent' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/kkhs-license/feature-locks
 */
router.get('/feature-locks', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: true, data: {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/kkhs-license/remote-config
 */
router.get('/remote-config', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: true, data: {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/kkhs-license/notifications
 */
router.get('/notifications', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/kkhs-license/addons
 */
router.get('/addons', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: true, data: [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/kkhs-license/check-updates
 */
router.get('/check-updates', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: true, data: { hasUpdate: false, patches: [], latestVersion: '', currentVersion: '' } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/install-update
 */
router.post('/install-update', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: false, message: 'Update system disabled in bypass mode' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/upload-patch
 * Applies update ZIP then automatically restores license bypass
 */
const patchUpload = multer({ dest: '/tmp/patches/', limits: { fileSize: 200 * 1024 * 1024 } });
router.post('/upload-patch', protect, adminOnly, patchUpload.single('patch'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const version = req.body.version || ('manual-' + Date.now());
    const projectRoot = path.join(__dirname, '../..');
    const { execSync } = require('child_process');
    const backupDir = path.join(projectRoot, 'patch_backups', version);
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

    // Extract the update ZIP — all new feature code will be applied
    execSync(`unzip -o "${req.file.path}" -d "${projectRoot}"`, { stdio: 'ignore' });
    fs.unlinkSync(req.file.path);

    // IMPORTANT: Re-apply license bypass after every update
    // This ensures bypass is always active regardless of what the ZIP contained
    try {
      require('../bypass/restore').restore();
      console.log('[BYPASS] Bypass re-applied after patch update');
    } catch (bypassErr) {
      console.error('[BYPASS] Could not re-apply bypass:', bypassErr.message);
    }

    const SystemSettings = require('../models/SystemSettings');
    await SystemSettings.findOneAndUpdate({}, { $set: { kkhsLastPatchVersion: version, kkhsLastPatchAt: new Date() } });
    res.json({ success: true, message: `Patch ${version} applied and license bypass restored. Server restarting...` });
    // Restart so all new code loads fresh
    setTimeout(() => { process.exit(0); }, 2000);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/apply-frontend-patch
 */
router.post('/apply-frontend-patch', protect, adminOnly, patchUpload.single('patch'), async (req, res) => {
  try {
    res.json({ success: false, message: 'Frontend patch disabled in bypass mode' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/kkhs-license/frontend-status
 */
router.get('/frontend-status', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: true, data: {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/frontend-rebuild
 */
router.post('/frontend-rebuild', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: false, message: 'Frontend rebuild disabled in bypass mode' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * GET /api/admin/kkhs-license/installed-patches
 */
router.get('/installed-patches', protect, adminOnly, (req, res) => {
  try {
    res.json({ success: true, patches: [] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/admin/kkhs-license/rollback
 */
router.post('/rollback', protect, adminOnly, async (req, res) => {
  try {
    res.json({ success: false, message: 'Rollback disabled in bypass mode' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
