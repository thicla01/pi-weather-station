const fs = require("fs");
const path = require("path");

const SETTINGS_FILE = "../settings.json";
const DEFAULT_FILE_PATH = path.join(`${__dirname}/${SETTINGS_FILE}`);
const ENCODING = "utf8";

// The settings.json path every reader and writer below resolves AT CALL TIME
// (the `= settingsFilePath` parameter defaults included). It is a `let` for a
// single reason: the HTTP handlers take (req, res) and no path argument, so a
// test can only drive one end to end — without touching the real file — by
// pointing this at a temp path through __test.setSettingsPathForTest.
// Production code never reassigns it.
let settingsFilePath = DEFAULT_FILE_PATH;

/**
 * Test-only: redirect every settings reader/writer to `p`. Surfaced only
 * through `__test`, never routed. Returns the path that was in effect so the
 * caller can restore it in a `finally`.
 *
 * @param {String} p path to use as settings.json
 * @returns {String} the previously active path
 * @private
 */
function setSettingsPathForTest(p) {
  const previous = settingsFilePath;
  settingsFilePath = p;
  return previous;
}

// settings.json holds the six API keys plus the indoorTemperature block
// (Homebridge host + credentials), so it must never be world-readable.
// Every write below passes this mode so a freshly CREATED file is 0600 from
// the start; ensureSecurePermissions() re-tightens a file that already
// exists with looser bits (a fleet install created 0644 before this guard).
// Mirrors the index.js chmod of the TLS key files.
const FILE_MODE = 0o600;

/**
 * Tighten settings.json to owner-only (0600). New files are created 0600 by
 * the `mode` option on each write; this additionally fixes a pre-existing
 * file with looser permissions (e.g. an install created 0644 before this
 * guard shipped — it gets tightened on the next service restart). No-op when
 * the file is absent (a fresh install creates it 0600). Best-effort: a chmod
 * failure is logged, not fatal. The `filePath` parameter exists for tests;
 * production callers pass nothing and tighten the real settings file.
 *
 * @param {String} [filePath] path to tighten (defaults to the settings file)
 */
function ensureSecurePermissions(filePath = settingsFilePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.chmodSync(filePath, FILE_MODE);
    }
  } catch (err) {
    console.error(`[settings] could not chmod ${filePath} to 0600: ${err.message}`);
  }
}

const ALLOWED_KEYS = new Set([
  "weatherApiKey", "mapApiKey", "reverseGeoApiKey", "anthropicApiKey", "airNowApiKey", "openAqApiKey",
  "startingLat", "startingLon",
  // Indoor temperature integration via Homebridge — opaque sub-object
  // (homebridgeUrl, username, password, sensorName, enabled). Stripped from
  // remote /settings responses to avoid leaking the password.
  "indoorTemperature",
  // Advanced settings — opaque sub-object grouped by feature area, e.g.
  // advanced.ai.{extendedRadius, showSamplingPoints}. Default behavior when
  // absent matches the v2.6 baseline.
  "advanced",
  // Favorite locations — bounded array of {id, label, lat, lon}.
  // NOT opaque like the two above: its shape is validated by
  // sanitizeFavorites below (see VALUE_SANITIZERS).
  "favorites",
]);

const API_KEY_FIELDS = new Set([
  "weatherApiKey", "mapApiKey", "reverseGeoApiKey", "anthropicApiKey", "airNowApiKey", "openAqApiKey",
]);

// The unfilled-key placeholder settings.example.json ships for every API key
// (install.sh also writes it for the three required keys on a fresh file).
const API_KEY_PLACEHOLDER = "key";

// API key fields whose consuming controller treats API_KEY_PLACEHOLDER exactly
// like a missing key, so the remote mask must report it as not configured.
// Today that is only the Anthropic key: aiSummaryCtrl answers its no-key 503
// for it, through isApiKeyConfigured below, so the mask and that gate share
// one rule and can't drift. Every other controller sends the stored value
// upstream as-is (the placeholder included, where it fails as an invalid
// key), and remote clients gate on those booleans (no weather key → the
// Settings panel opens, no map key → no map). Masking the placeholder `false`
// there would contradict what the server actually does and what the local
// kiosk reads, so a field joins this set only together with the controller
// change that makes it treat the placeholder as unset.
const PLACEHOLDER_MEANS_UNSET_FIELDS = new Set(["anthropicApiKey"]);

/**
 * Whether a stored API key value counts as "configured": the one rule behind
 * the remote mask's boolean (maskForRemote) and aiSummaryCtrl's no-key 503.
 *
 * Empty / missing is never configured. The `"key"` placeholder is not
 * configured for the fields in PLACEHOLDER_MEANS_UNSET_FIELDS. The comparison
 * is exact (no trimming, no case folding): a stricter rule would report "not
 * configured" for a value the server still tries to use, hiding a real key
 * error behind a missing feature.
 *
 * @param {string} field API key field name (one of API_KEY_FIELDS)
 * @param {*} value the value stored in settings.json
 * @returns {boolean} true when the server would use the key
 */
function isApiKeyConfigured(field, value) {
  if (!value) return false;
  return !(PLACEHOLDER_MEANS_UNSET_FIELDS.has(field) && value === API_KEY_PLACEHOLDER);
}

// Top-level keys whose value is a structured sub-object that may contain
// secrets (passwords, etc.) — entirely stripped from /settings responses to
// remote clients. Local clients still see the full content.
const REMOTE_HIDDEN_KEYS = new Set([
  "indoorTemperature",
]);

// Favorite-locations bounds. MAX_FAVORITES is enforced here as well as in the
// client hook: the client cap is the UX affordance ("list full"), this one is
// the guarantee — a buggy or hand-rolled client can never grow the list past
// it. MAX_LABEL_LEN keeps a pathological label from bloating settings.json.
//
// Seven, not six, since 2026-08-17: the client's rule is a ROW budget of 7 in
// the Places popover, and the `⌂` home pseudo-row only occupies a row when no
// favorite sits on the home coordinates — so a list holding its own home may
// legitimately carry 7 entries. The server cannot evaluate that condition
// (it depends on browserGeo, which blends settings.json with the IP
// geolocation cache) and has no business trying: bounding the resource is its
// job, the display rule is the client's. A hand-crafted PATCH could therefore
// store 7 arbitrary places; the only consequence is a Places popover that
// scrolls, which it does gracefully.
const MAX_FAVORITES = 7;
const MAX_LABEL_LEN = 40;

/**
 * Round a coordinate to 4 decimals.
 *
 * Not cosmetic: the weather proxy caches upstream responses under
 * `type:fieldsHash:lat(4dp):lon(4dp)` (proxyCtrl.getCacheKey). A favorite
 * whose coordinates are frozen at this precision therefore re-uses its cache
 * entry every time the user returns to it, instead of minting a new key and
 * costing three fresh Tomorrow.io calls per visit. Applied client-side at pin
 * time and re-applied here so a hand-edited settings.json cannot defeat it.
 *
 * @param {number} n coordinate value
 * @returns {number} the value rounded to 4 decimal places
 */
function round4(n) {
  return Math.round(n * 1e4) / 1e4;
}

/**
 * Numeric coercion that refuses the values `Number()` silently turns into 0.
 *
 * `Number(null)`, `Number("")`, `Number(false)` and `Number([])` are all 0 —
 * a finite, in-range coordinate. Without this guard a favorite carrying
 * `lon: null` would be accepted and quietly pinned to the Gulf of Guinea
 * instead of being rejected. Numeric STRINGS are still accepted on purpose:
 * settings.json legitimately stores coordinates as strings (sensehatCtrl
 * parseFloat()s `startingLat` for exactly that reason).
 *
 * @param {*} v untrusted value
 * @returns {number|null} the number, or null when the input is not a
 *   number or a non-empty numeric string
 */
function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Coerce an untrusted value into a valid `favorites` array.
 *
 * Drops malformed entries rather than rejecting the whole payload: a single
 * bad row from a future client version (or a hand-edited file) should cost
 * that row, not the user's entire list. Entries are validated field by field
 * and rebuilt from scratch, so no unexpected property can ride along into
 * settings.json.
 *
 * Note this runs on the READ path too (sanitizeSettings is what maskForRemote
 * projects through), which means a corrupted file degrades to a shorter list
 * instead of reaching the client verbatim.
 *
 * Entries are REBUILT rather than filtered, so any extra property a client
 * (or a hand-edit) attached is dropped — including the `zoom` field this
 * schema briefly carried in 3.2.x, before selecting a favorite was changed to
 * leave the user's zoom alone. Stored zooms therefore clean themselves up on
 * the next write, with no migration.
 *
 * @param {*} val untrusted value, expected to be an array of favorite entries
 * @returns {Array<{id: string, label: string, lat: number, lon: number}>}
 */
function sanitizeFavorites(val) {
  if (!Array.isArray(val)) return [];
  const out = [];
  for (const f of val) {
    if (!f || typeof f !== "object" || Array.isArray(f)) continue;
    const lat = toNumber(f.lat);
    const lon = toNumber(f.lon);
    if (lat === null || lat < -90 || lat > 90) continue;
    if (lon === null || lon < -180 || lon > 180) continue;
    const label = typeof f.label === "string" ? f.label.trim().slice(0, MAX_LABEL_LEN) : "";
    if (!label) continue;
    const id = typeof f.id === "string" && f.id ? f.id.slice(0, 64) : `fav_${out.length}`;
    out.push({ id, label, lat: round4(lat), lon: round4(lon) });
    if (out.length >= MAX_FAVORITES) break;
  }
  return out;
}

// Per-key value coercion, applied by sanitizeSettings after the key whitelist.
// The whitelist alone only answers "may this key exist?"; for keys whose shape
// the server actually depends on, this answers "is the value well-formed?".
// Keys absent from this table keep their value verbatim (the opaque
// sub-objects, `advanced` and `indoorTemperature`, deliberately stay that way).
//
// A Map, not a plain object: `key` arrives in a request body, and a lookup in
// a plain object also finds what every object inherits (`constructor`,
// `toString`…), which would then be CALLED as the sanitizer. Every caller
// screens the key against ALLOWED_KEYS first, so this is the second lock, not
// the only one.
const VALUE_SANITIZERS = new Map([
  ["favorites", sanitizeFavorites],
]);

/**
 * Apply the per-key value sanitizer, if this key has one.
 *
 * Every write path must funnel through this: `sanitizeSettings` covers the
 * ones that project a whole object (POST / PUT), and `setSetting` calls it
 * directly because a PATCH writes a single value straight through.
 *
 * @param {string} key top-level settings key
 * @param {*} val the incoming value
 * @returns {*} the coerced value, or the input unchanged when no sanitizer
 *   is registered for that key
 */
function sanitizeValue(key, val) {
  const sanitize = VALUE_SANITIZERS.get(key);
  // `typeof`, not truthiness: what is called here is picked by a name from a
  // request, so it is called only if it is a function, whatever the table
  // comes to hold later.
  return typeof sanitize === "function" ? sanitize(val) : val;
}

/**
 * Returns a sanitized copy of obj containing only allowed setting keys, with
 * per-key value coercion applied (see VALUE_SANITIZERS).
 *
 * @param {Object} obj
 * @returns {Object}
 */
function sanitizeSettings(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
  return Object.fromEntries(
    Object.entries(obj)
      .filter(([k]) => ALLOWED_KEYS.has(k))
      .map(([k, v]) => [k, sanitizeValue(k, v)])
  );
}

/**
 * Returns a copy of the parsed settings safe to send to a remote client.
 * Three layers of protection are applied, in order:
 *   0. Default-deny: the data is first projected through `sanitizeSettings`
 *      (the ALLOWED_KEYS whitelist), so any UNRECOGNISED top-level key — one
 *      hand-added to settings.json, or left over from an older build — can
 *      never reach a remote client verbatim. The mask is allow-list driven,
 *      not deny-list. (A key deliberately added to ALLOWED_KEYS is whitelisted
 *      and so still passes; if it carries a secret it must ALSO be added to
 *      API_KEY_FIELDS or REMOTE_HIDDEN_KEYS. Default-deny guards the unknown-
 *      key case, not the new-whitelisted-secret case.)
 *   1. Top-level keys in REMOTE_HIDDEN_KEYS (e.g. `indoorTemperature`) are
 *      stripped entirely — host / credentials are not even masked, the
 *      subtree is simply absent from the response.
 *   2. API key fields are replaced with a boolean (isApiKeyConfigured: true
 *      when the server would use the key, false otherwise — including the
 *      `"key"` placeholder for `anthropicApiKey`) so the remote sees whether
 *      a key is configured without ever receiving the value.
 *
 * @param {Object} data parsed settings object as read from disk
 * @returns {Object} masked view safe for remote clients
 */
function maskForRemote(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  return Object.fromEntries(
    Object.entries(sanitizeSettings(data))
      .filter(([k]) => !REMOTE_HIDDEN_KEYS.has(k))
      .map(([k, v]) => [k, API_KEY_FIELDS.has(k) ? isApiKeyConfigured(k, v) : v])
  );
}

/**
 * Read the settings.json file
 *
 * @param {Object} callbacks
 * @param {Function} callbacks.successCb
 * @param {Function} callbacks.errorCb
 */
function readSettingsFile({ successCb, errorCb }) {
  fs.readFile(settingsFilePath, (err, data) => {
    if (err) {
      errorCb(err);
    } else {
      try {
        successCb(JSON.parse(data));
      } catch (e) {
        errorCb(e);
      }
    }
  });
}

/**
 * Answer a failed read or write of settings.json: HTTP 500 with a fixed
 * message, and the cause on one line of the server log.
 *
 * Until 2026-12 these handlers sent the error object itself
 * (`res.json(err)`). For a file-system error that is
 * `{ errno, code, syscall, path }`: the absolute path of settings.json on the
 * Pi, in an HTTP response. The log line carries the error's code (`EACCES`,
 * `ENOSPC`…) or its class, never its message: a `SyntaxError` from
 * JSON.parse quotes the text it failed on, and that text is the settings file.
 *
 * @param {Object} res Express response
 * @param {"read"|"write"} action what failed
 * @param {*} err the cause
 * @returns {Object} the ended response
 */
function sendSettingsIoError(res, action, err) {
  console.error(`[settings] could not ${action} settings.json: ${err?.code || err?.name || "unknown error"}`);
  return res.status(500).json(`Could not ${action} settings`).end();
}

/**
 * Creates a `settings.json` file
 *
 * @param {Object} req
 * @param {Object} [req.body]
 * @param {Object} res
 */
function createSettingsFile(req, res) {
  const contents = sanitizeSettings(req.body);

  if (fs.existsSync(settingsFilePath)) {
    return res.status(409).json("settings file already exists").end();
  } else {
    writeSettingsFileCb(contents, (err) => {
      if (err) {
        return sendSettingsIoError(res, "write", err);
      } else {
        return res.status(201).json(contents).end();
      }
    });
  }
}

/**
 * Return the settings.json file. For remote clients, API key values are
 * replaced with a boolean so keys are never exposed over the network.
 *
 * @param {Object} req
 * @param {Object} res
 */
function getSettings(req, res) {
  if (!fs.existsSync(settingsFilePath)) {
    return res.status(404).json("settings.json not found!").end();
  }

  readSettingsFile({
    successCb: (data) => {
      if (req.isLocal) {
        return res.status(200).json(data).end();
      }
      return res.status(200).json(maskForRemote(data)).end();
    },
    errorCb: () => {
      return res.status(500).end();
    },
  });
}

/**
 * When PATCHing the whole `advanced` blob, splice the server-owned
 * `advanced.sensehat` sub-block back in if the incoming payload omits it.
 *
 * `advanced.sensehat` (display mode + clock/radar brightness) is owned
 * exclusively by the Sense HAT endpoints (sensehatModeCtrl.persistSensehat),
 * not the client's advanced-settings form. The client rebuilds the whole
 * `advanced` blob from React state via buildAdvancedSubtree(), which has no
 * `sensehat` section — so a naive `{...current, advanced: val}` replace wipes
 * it. Observed live: toggling "sampling points" while in Radar mode reset the
 * Sense HAT to Weather (resolveMode fell back to its default) and cleared the
 * saved brightness values. Pure so it can be unit-tested.
 *
 * @param {object} currentSettings existing settings.json contents
 * @param {string} key the PATCHed top-level key
 * @param {*} val the incoming value for `key`
 * @returns {*} the value to write — sensehat spliced back in when applicable
 */
function preserveServerOwnedAdvanced(currentSettings, key, val) {
  if (key !== "advanced" || !val || typeof val !== "object" || val.sensehat) {
    return val;
  }
  const existingSensehat = currentSettings
    && currentSettings.advanced
    && currentSettings.advanced.sensehat;
  if (existingSensehat && typeof existingSensehat === "object") {
    return { ...val, sensehat: existingSensehat };
  }
  return val;
}

/**
 * Sets a single setting (PATCH /setting). Merges `{ key: val }` into the
 * stored file (HTTP 200), or creates `settings.json` with that key when none
 * exists yet (HTTP 201). Both paths apply the same value coercion.
 *
 * @param {Object} req
 * @param {Object} [req.body] `{ key, val }`
 * @param {Object} res
 */
function setSetting(req, res) {
  // `req.body` is undefined when the JSON body-parser didn't match (wrong
  // content-type / empty body) — destructure defensively so a malformed
  // request gets a clean 400 instead of a TypeError forwarded to the
  // default HTML error handler. `val` is checked against null/undefined
  // (not truthiness): false, 0 and "" are legitimate setting values —
  // a `!val` guard silently rejected boolean-false toggles.
  const { key, val } = req.body || {};
  if (!key || val === undefined || val === null) {
    return res.status(400).json("You must supply a key and val").end();
  }
  if (!ALLOWED_KEYS.has(key)) {
    return res.status(400).json("Unknown setting key").end();
  }

  /**
   * Writes file contents
   *
   * @param {Object} newSettings
   * @param {Boolean} [newFile] If file is new
   */
  const writeContents = (newSettings, newFile) => {
    writeSettingsFileCb(newSettings, (err) => {
      if (err) {
        return sendSettingsIoError(res, "write", err);
      } else {
        return res
          .status(newFile ? 201 : 200)
          .json(newSettings)
          .end();
      }
    });
  };

  /**
   * Build the next settings object from `currentSettings` and write it. The
   * ONLY place this handler computes what it persists — creating the file is
   * just patching an empty object — so the create path cannot drift from the
   * update path. (It did: the create branch used to write `{ [key]: val }`
   * raw, so the PATCH that created settings.json could store an unvalidated
   * `favorites`.)
   *
   * @param {Object} currentSettings parsed settings.json, or `{}` when the
   *   file does not exist yet
   * @param {Boolean} [newFile] true when this write creates the file
   */
  const applyPatch = (currentSettings, newFile) => {
    const newSettings = {
      ...currentSettings,
      // Value coercion has to happen HERE, not only inside sanitizeSettings:
      // this handler writes a single value and never projects through
      // sanitizeSettings (unlike createSettingsFile / replaceSettings, which
      // both run their whole body through it). Without this line a PATCH is
      // the one path that can plant an arbitrarily-shaped value under a
      // whitelisted key — caught by an end-to-end curl, invisible to a unit
      // test of the pure helper. On creation preserveServerOwnedAdvanced is a
      // no-op (`{}` holds no stored sensehat to splice back), so the value
      // goes through sanitizeValue alone.
      [key]: sanitizeValue(key, preserveServerOwnedAdvanced(currentSettings, key, val)),
    };
    writeContents(newSettings, newFile);
  };

  /**
   * Read error callback
   *
   * @param {Object} [err]
   */
  const readError = (err) => {
    return sendSettingsIoError(res, "read", err);
  };

  if (!fs.existsSync(settingsFilePath)) {
    // No file yet: patch an empty object. writeSettingsFile creates the file
    // 0600 from birth (FILE_MODE on the tmp file, kept by the rename), so the
    // new file is never world-readable, even briefly.
    applyPatch({}, true);
  } else {
    readSettingsFile({
      successCb: (currentSettings) => applyPatch(currentSettings, false),
      errorCb: readError,
    });
  }
}

function replaceSettings(req, res) {
  const { body } = req;
  if (!body) {
    return res.status(400).json("You must provide settings contents").end();
  }
  const fileExists = fs.existsSync(settingsFilePath);
  const sanitized = sanitizeSettings(body);

  // Preserve top-level subtrees that aren't in the body. The v2
  // Settings panel only sends API keys + lat/lon on save, so a
  // naive full replace silently wiped `advanced` (Direction C
  // preview flag, AI flags, sleep mode, etc.) and `indoorTemperature`.
  // Merge: keep the body's keys, plus any whitelisted top-level
  // key from the current file that the body didn't touch.
  const finalize = (existing) => {
    const preserved = {};
    if (existing && typeof existing === "object") {
      for (const [k, v] of Object.entries(existing)) {
        if (!ALLOWED_KEYS.has(k)) continue;
        if (Object.prototype.hasOwnProperty.call(sanitized, k)) continue;
        preserved[k] = v;
      }
    }
    const merged = { ...preserved, ...sanitized };
    writeSettingsFileCb(merged, (err) => {
      if (err) {
        return sendSettingsIoError(res, "write", err);
      }
      return res
        .status(fileExists ? 200 : 201)
        .json(merged)
        .end();
    });
  };

  if (!fileExists) {
    return finalize({});
  }
  // Read existing settings to merge with. Defensive on parse errors —
  // if the file is corrupt we fall back to body-only rather than
  // crash the save.
  fs.readFile(settingsFilePath, ENCODING, (err, data) => {
    if (err) return finalize({});
    try {
      return finalize(JSON.parse(data));
    } catch {
      return finalize({});
    }
  });
}

/**
 * Deletes a specific setting
 *
 * @param {Object} req
 * @param {Object} req.query
 * @param {Object} req.query.key The key to be deleted
 * @param {Object} res
 */
function deleteSetting(req, res) {
  const { key } = req.query;
  if (!key) {
    return res.status(400).json("You must supply a key to delete").end();
  }

  /**
   * Read success callback
   *
   * @param {Object} currentSettings
   */
  const readSuccess = (currentSettings) => {
    if (!Object.prototype.hasOwnProperty.call(currentSettings, key)) {
      return res.status(404).end();
    }

    delete currentSettings[key];

    writeSettingsFileCb(
      currentSettings,
      (err) => {
        if (err) {
          return sendSettingsIoError(res, "write", err);
        } else {
          return res.status(200).json(currentSettings).end();
        }
      }
    );
  };

  /**
   * Error callback
   *
   * @param {Object} err
   */
  const readError = (err) => {
    return sendSettingsIoError(res, "read", err);
  };

  readSettingsFile({
    successCb: readSuccess,
    errorCb: readError,
  });
}

/**
 * Returns parsed settings as a Promise, for internal server use
 *
 * @returns {Promise<Object>} Parsed settings object
 */
function getSettingsData() {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(settingsFilePath)) {
      return reject(new Error("settings.json not found"));
    }
    readSettingsFile({ successCb: resolve, errorCb: reject });
  });
}

// Serialised internal write chain. Internal (non-HTTP) settings writes —
// e.g. the Sense HAT mode/brightness patches that used to write settings.json
// directly from sensehatModeCtrl with raw `fs` — go through this so they
// can't interleave their read-modify-write with each other, and so
// settings.json has exactly one owning module (this one), per the CLAUDE.md
// rule. (The HTTP handlers above remain the API's own writers; the data-loss
// case where an advanced-blob PATCH races a sensehat write is handled on the
// read side by preserveServerOwnedAdvanced.)
let writeChain = Promise.resolve();

/**
 * Run an async read-modify-write under the internal write lock so internal
 * mutations serialise instead of racing. A failed task is isolated so it
 * doesn't poison the chain for the next caller.
 *
 * @param {Function} task async function performing the mutation
 * @returns {Promise}
 */
function serializeWrite(task) {
  const run = writeChain.then(task, task);
  writeChain = run.then(() => {}, () => {});
  return run;
}

/**
 * Atomic write of the full settings object, with the secure file mode.
 *
 * Serialises into a sibling `.tmp` file (created 0600 from birth),
 * fsyncs so the bytes are physically on the SD card, then rename()s
 * over the target — an atomic operation on the same filesystem.
 * Readers (including the Python Sense HAT daemons, which re-read
 * settings.json on a ~1 s cadence for the live brightness sliders) and
 * a mid-write power cut therefore see either the old complete file or
 * the new complete file, never a truncated half-write. This matters:
 * settings.json holds every API key plus the Homebridge credentials,
 * and a torn write on a power-loss-prone Pi meant a deconfigured
 * kiosk. (2026-06 quality audit + the ROADMAP tech-debt item from
 * #212 — one fix closes both findings.)
 *
 * Failure hygiene: the tmp file holds a FULL settings copy (API keys +
 * Homebridge credentials), so the error path removes it before
 * rethrowing, and sweepOrphanSettingsTmp() purges at startup whatever a
 * crash mid-write (SIGKILL, power cut) left behind. Both best-effort;
 * the tmp is 0600 from birth and gitignored either way.
 *
 * The tmp name carries a per-process sequence number: the HTTP write
 * handlers do NOT go through serializeWrite (only internal writes do,
 * see #208 — and nesting serializeWrite here would deadlock the
 * patchAdvancedSubKey path that already runs inside it), so two
 * concurrent writes sharing one fixed tmp path could truncate each
 * other mid-write and rename a torn file. Distinct tmp names make
 * each write self-contained; last rename wins, both files complete.
 *
 * @param {Object} obj settings to persist
 * @param {String} [filePath] target path (injectable for unit tests)
 * @returns {Promise<void>}
 */
let tmpWriteSeq = 0;
async function writeSettingsFile(obj, filePath = settingsFilePath) {
  tmpWriteSeq += 1;
  const tmpPath = `${filePath}.${process.pid}.${tmpWriteSeq}.tmp`;
  try {
    const handle = await fs.promises.open(tmpPath, "w", FILE_MODE);
    try {
      await handle.writeFile(JSON.stringify(obj), { encoding: ENCODING });
      await handle.sync();
    } finally {
      await handle.close();
    }
    await fs.promises.rename(tmpPath, filePath);
  } catch (err) {
    // Don't strand a full secrets copy on a failed write/sync/rename —
    // best-effort removal, the original error is the one to surface.
    await fs.promises.rm(tmpPath, { force: true }).catch(() => {});
    throw err;
  }
}

/**
 * Purge orphaned settings tmp files at startup — leftovers from a crash
 * mid-write that writeSettingsFile's error path couldn't clean (SIGKILL,
 * power cut), or from an aborted install.sh Phase 2
 * (`settings.json.tmp`). Each one holds a full settings copy, so they
 * shouldn't accumulate. Matches `<basename>.<anything>.tmp` and
 * `<basename>.tmp`; never touches the settings file itself or
 * `settings.json.bak`. Best-effort and synchronous — called once from
 * index.js at startup, next to ensureSecurePermissions().
 *
 * @param {String} [filePath] settings path (injectable for unit tests)
 */
function sweepOrphanSettingsTmp(filePath = settingsFilePath) {
  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (name.startsWith(`${base}.`) && name.endsWith(".tmp")) {
      try {
        fs.rmSync(path.join(dir, name), { force: true });
        console.log(`[settings] removed orphaned tmp file: ${name}`);
      } catch (err) {
        console.error(`[settings] could not remove orphaned tmp ${name}: ${err.message}`);
      }
    }
  }
}

/**
 * Node-style callback shim over writeSettingsFile for the HTTP
 * handlers, which are written in callback style.
 *
 * @param {Object} obj settings to persist
 * @param {Function} cb callback(err)
 */
function writeSettingsFileCb(obj, cb) {
  writeSettingsFile(obj).then(() => cb(null), cb);
}

/**
 * Pure merge: produce the next settings object with `patch` merged into
 * `advanced.<subKey>`. The current object is run through `sanitizeSettings`
 * (so only whitelisted top-level keys survive) and only keys present in
 * `patch` are changed — sibling advanced subtrees and other sensehat keys are
 * preserved. Exported for unit testing; the I/O lives in patchAdvancedSubKey.
 *
 * @param {Object} current current settings
 * @param {String} subKey advanced sub-object name, e.g. "sensehat"
 * @param {Object} patch partial values to merge
 * @returns {Object} the next settings object
 */
function mergeAdvancedSubKey(current, subKey, patch) {
  const sanitized = sanitizeSettings(current || {});
  const advanced = (sanitized.advanced && typeof sanitized.advanced === "object")
    ? { ...sanitized.advanced }
    : {};
  const sub = (advanced[subKey] && typeof advanced[subKey] === "object")
    ? { ...advanced[subKey] }
    : {};
  Object.assign(sub, patch);
  advanced[subKey] = sub;
  return { ...sanitized, advanced };
}

/**
 * Merge a partial patch into `advanced.<subKey>` of settings.json and persist
 * it, serialised against other internal writes. This is the single owning-
 * module entry point for the Sense HAT mode/brightness patches (previously a
 * raw-`fs` writer in sensehatModeCtrl that bypassed the whitelist + file-mode
 * discipline and was a second, unsynchronised writer).
 *
 * @param {String} subKey advanced sub-object name, e.g. "sensehat"
 * @param {Object} patch partial values to merge, e.g. { mode: "clock" }
 * @returns {Promise<Object>} the persisted settings object
 */
function patchAdvancedSubKey(subKey, patch) {
  return serializeWrite(async () => {
    let current = {};
    try {
      current = await getSettingsData();
    } catch {
      current = {};
    }
    const next = mergeAdvancedSubKey(current, subKey, patch);
    await writeSettingsFile(next);
    return next;
  });
}

module.exports = {
  getSettings,
  setSetting,
  deleteSetting,
  createSettingsFile,
  replaceSettings,
  getSettingsData,
  ensureSecurePermissions,
  sweepOrphanSettingsTmp,
  patchAdvancedSubKey,
  isApiKeyConfigured,
  // Exported for regression testing only — internal helpers, not part of
  // the public surface. See test/settingsCtrl.test.js.
  __test: {
    API_KEY_PLACEHOLDER,
    PLACEHOLDER_MEANS_UNSET_FIELDS,
    sanitizeSettings,
    sanitizeValue,
    sanitizeFavorites,
    sanitizeValue,
    round4,
    MAX_FAVORITES,
    MAX_LABEL_LEN,
    maskForRemote,
    preserveServerOwnedAdvanced,
    ensureSecurePermissions,
    patchAdvancedSubKey,
    mergeAdvancedSubKey,
    serializeWrite,
    writeSettingsFile,
    sweepOrphanSettingsTmp,
    setSettingsPathForTest,
    FILE_MODE,
    ALLOWED_KEYS,
    API_KEY_FIELDS,
    REMOTE_HIDDEN_KEYS,
  },
};
