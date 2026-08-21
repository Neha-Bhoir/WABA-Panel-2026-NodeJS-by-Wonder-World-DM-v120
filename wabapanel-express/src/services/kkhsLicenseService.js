/**
 * KKHS License Service — BYPASS VERSION
 * License verification completely disabled.
 * Panel always runs as fully licensed.
 */

const crypto = require('crypto');

/**
 * Generates a unique masked license key based on domain.
 * Format: WWDM-ULTxxx-xxxx-**** (partly visible, partly hidden)
 * Each domain gets different visible chars so every install looks unique.
 */
function generateMaskedKey(domain) {
  const hash = crypto.createHash('md5').update(domain || 'default').digest('hex').toUpperCase();
  // Segment 1: always visible prefix
  const seg1 = 'WWDM';
  // Segment 2: ULT + 1 unique char + ** (e.g. ULT8**)
  const seg2 = 'ULT' + hash[0] + '**';
  // Segment 3: 2 unique chars + ** (e.g. 4K2*)  
  const seg3 = hash[1] + hash[2] + hash[3] + '*';
  // Segment 4: fully hidden
  const seg4 = '****';
  return `${seg1}-${seg2}-${seg3}-${seg4}`;
}

class KkhsLicenseService {
  constructor() {
    this.isActive = true;
    this.licensed = true;
    this.domain = process.env.FRONTEND_URL
      ? process.env.FRONTEND_URL.replace(/^https?:\/\//, '').split('/')[0]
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

  /** Called on server boot — no-op in bypass mode */
  async init() {
    // Nothing to do — always licensed
  }

  /** Always returns true */
  isLicensed() {
    return true;
  }

  /** Gate state — always open */
  getGateState() {
    return { licensed: true, reason: 'ok', domain: this.domain, lastValidAt: this.lastValidAt };
  }

  /** Status object for Admin > License page */
  async getStatus() {
    return {
      isActive: true,
      licenseKey: this.licenseKey,
      domain: this.domain,
      lastHeartbeat: new Date(),
      licenseData: {
        plan: 'Unlimited',
        license_type: 'lifetime',
        expiry_date: '2099-12-31',
      },
      killSwitch: false,
      lastPatchVersion: '',
      lastPatchAt: null,
      panelVersion: process.env.PANEL_VERSION || '1.2.0',
    };
  }

  /** Activate — always succeeds regardless of key */
  async activate(licenseKey) {
    this.licenseKey = licenseKey || 'BYPASS-UNLOCKED';
    return {
      success: true,
      message: 'License activated successfully!',
      license: { plan: 'Unlimited', license_type: 'lifetime', expiry_date: '2099-12-31' },
    };
  }

  /** Deactivate — no-op */
  async deactivate() {
    return { success: true, message: 'License deactivated' };
  }

  /** Verify — always valid */
  async verify() {
    return { valid: true, plan: 'Unlimited', expiry_date: '2099-12-31' };
  }

  /** Heartbeat — no-op, no external call */
  async doHeartbeat() {
    // No external calls made
  }

  startHeartbeat() { /* no-op */ }
  stopHeartbeat() { /* no-op */ }

  /** Feature locks — all unlocked */
  isFeatureLocked(key) {
    return false;
  }

  getFeatureLocks() {
    return {};
  }

  /** Remote config */
  getConfig(key, fallback = '') {
    return fallback;
  }

  getAllConfig() {
    return {};
  }

  /** Notifications */
  getNotifications() {
    return [];
  }

  /** Addons */
  getAddons() {
    return [];
  }

  /** Updates — always up to date */
  async checkForUpdates() {
    return { success: true, hasUpdate: false, latestVersion: '', patches: [], currentVersion: '' };
  }

  async installUpdate(patchId) {
    return { success: false, error: 'Update system disabled in bypass mode' };
  }

  getInstalledPatches() {
    return [];
  }

  async rollbackPatch(version) {
    return { success: false, error: 'Rollback disabled in bypass mode' };
  }
}

const kkhsService = new KkhsLicenseService();
module.exports = kkhsService;
