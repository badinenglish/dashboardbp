// ============================================================
// Dashboard Beli Putus - Code.gs  (API pribadi, tanpa halaman web)
// Folder Google Drive : "Dashboard"
// File MD             : M0A.xlsx, M1B.xlsx, dst (format M-Angka-Huruf)
// File profil         : "Report BP" (.xlsx), sheets "DAILY" dan "RESUME"
//
// KEAMANAN
// - Semua data hanya dikirim jika permintaan membawa token masuk yang sah.
// - Token didapat dari kode akses (disimpan hanya sebagai hash di Script Properties).
// - Lima kali salah memasukkan kode = semua percobaan masuk dikunci 5 menit.
// - Folder "Dashboard" tidak perlu dibagikan ke siapa pun: skrip berjalan atas nama pemilik.
// ============================================================

var FOLDER_NAME = 'Dashboard';
var REPORT_BP_NAME = 'report bp'; // dibandingkan dalam huruf kecil, tanpa .xlsx

var TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // token berlaku 7 hari
var MAX_FAILS = 5;
var LOCK_SECONDS = 300;
var MIN_CODE_LENGTH = 8;

// ---------- Pintu masuk ----------

function doGet() {
  return json_({ ok: true, data: 'Dashboard API aktif' });
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 4096) return json_({ ok: false, error: 'Permintaan tidak valid.' });
    var req = JSON.parse(raw);
    return json_({ ok: true, data: handle_(req) });
  } catch (err) {
    var code = err && err.authError ? 'AUTH' : undefined;
    return json_({ ok: false, code: code, error: err && err.message ? err.message : 'Terjadi kesalahan.' });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function authError_(msg) {
  var e = new Error(msg);
  e.authError = true;
  return e;
}

var ACTIONS_ = {
  getMdList: function () { return getMdList(); },
  getMdFileData: function (arg) { return getMdFileData(String(arg || '')); },
  getReportBpData: function () { return getReportBpData(); },
  getMdUpdated: function (arg) { return getMdUpdated(String(arg || '')); },
  getReportBpUpdated: function () { return getReportBpUpdated(); }
};

function handle_(req) {
  if (!req || typeof req.action !== 'string') throw new Error('Permintaan tidak valid.');
  if (req.action === 'login') return login_(req.arg);
  verifyToken_(req.token);
  if (!Object.prototype.hasOwnProperty.call(ACTIONS_, req.action)) throw new Error('Aksi tidak dikenal.');
  return ACTIONS_[req.action](req.arg);
}

// ---------- Akses: kode, token ----------

function props_() { return PropertiesService.getScriptProperties(); }

function hashCode_(salt, code) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + code, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + ((b & 0xff).toString(16))).slice(-2); }).join('');
}

function safeEqual_(a, b) {
  a = String(a); b = String(b);
  var diff = a.length ^ b.length;
  for (var i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i % (a.length || 1)) || 0) ^ (b.charCodeAt(i % (b.length || 1)) || 0);
  }
  return diff === 0;
}

function sign_(value) {
  var secret = props_().getProperty('TOKEN_SECRET');
  if (!secret) throw authError_('Akses belum dikonfigurasi.');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value, secret));
}

function login_(code) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails') || 0);
  if (fails >= MAX_FAILS) throw new Error('Terlalu banyak percobaan. Coba lagi dalam beberapa menit.');
  var p = props_();
  var salt = p.getProperty('ACCESS_SALT');
  var hash = p.getProperty('ACCESS_HASH');
  if (!salt || !hash) throw new Error('Akses belum dikonfigurasi. Pemilik harus menjalankan setupAkses() di editor Apps Script.');
  if (typeof code !== 'string' || code.length > 200 || !safeEqual_(hashCode_(salt, code), hash)) {
    cache.put('fails', String(fails + 1), LOCK_SECONDS);
    Utilities.sleep(1000);
    throw new Error('Kode akses salah.');
  }
  cache.remove('fails');
  var exp = String(Date.now() + TOKEN_TTL_MS);
  return exp + '.' + sign_(exp);
}

function verifyToken_(token) {
  if (typeof token !== 'string') throw authError_('Silakan masuk dengan kode akses.');
  var parts = token.split('.');
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) throw authError_('Sesi tidak valid. Silakan masuk lagi.');
  if (Number(parts[0]) < Date.now()) throw authError_('Sesi berakhir. Silakan masuk lagi.');
  if (!safeEqual_(sign_(parts[0]), parts[1])) throw authError_('Sesi tidak valid. Silakan masuk lagi.');
}

// ---------- Pengaturan (dijalankan pemilik dari editor Apps Script) ----------

// 1) Project Settings > Script properties > tambah ACCESS_CODE = kode akses pilihan Anda (min. 8 karakter)
// 2) Jalankan setupAkses(). Kode asli akan dihapus dari properti; yang tersimpan hanya hash-nya.
function setupAkses() {
  var p = props_();
  var code = p.getProperty('ACCESS_CODE');
  if (!code) throw new Error('Buat dulu Script property ACCESS_CODE berisi kode akses Anda.');
  if (code.length < MIN_CODE_LENGTH) throw new Error('Kode akses minimal ' + MIN_CODE_LENGTH + ' karakter.');
  var salt = Utilities.getUuid() + Utilities.getUuid();
  p.setProperty('ACCESS_SALT', salt);
  p.setProperty('ACCESS_HASH', hashCode_(salt, code));
  p.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid());
  p.deleteProperty('ACCESS_CODE');
  CacheService.getScriptCache().remove('fails');
  Logger.log('Akses diatur. Semua sesi lama otomatis tidak berlaku.');
}

// Keluarkan semua perangkat sekaligus (mis. ponsel hilang). Pengguna harus masuk lagi.
function cabutSemuaSesi() {
  props_().setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid());
  Logger.log('Semua sesi dicabut.');
}

// ---------- Helper ----------

function getDashboardFolder_() {
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  var folders = [];
  while (it.hasNext()) folders.push(it.next());
  if (folders.length === 0) {
    throw new Error('Folder "' + FOLDER_NAME + '" tidak ditemukan di Google Drive.');
  }
  if (folders.length > 1) {
    throw new Error('Ditemukan ' + folders.length + ' folder bernama "' + FOLDER_NAME + '". Sisakan satu saja agar tidak ambigu.');
  }
  return folders[0];
}

function isXlsx_(file) {
  var name = file.getName().toLowerCase();
  return name.slice(-5) === '.xlsx' ||
         file.getMimeType() === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
}

function baseName_(file) {
  return file.getName().replace(/\.xlsx$/i, '').trim();
}

function listXlsxInFolder_() {
  var folder = getDashboardFolder_();
  var it = folder.getFiles();
  var out = [];
  while (it.hasNext()) {
    var f = it.next();
    if (isXlsx_(f)) out.push(f);
  }
  return out;
}

function fileToBase64_(file) {
  return Utilities.base64Encode(file.getBlob().getBytes());
}

// ---------- Dipanggil dari Index.html ----------

// Daftar kode MD untuk dropdown (semua .xlsx di folder, kecuali Report BP)
function getMdList() {
  var files = listXlsxInFolder_();
  var list = [];
  var seen = {};
  files.forEach(function (f) {
    var code = baseName_(f);
    if (code.toLowerCase() === REPORT_BP_NAME || code.toLowerCase() === 'report kns') return;
    var key = code.toUpperCase();
    if (seen[key]) {
      throw new Error('Ada dua file dengan nama "' + code + '" di folder ' + FOLDER_NAME + '. Pastikan nama file unik.');
    }
    seen[key] = true;
    list.push({ id: f.getId(), code: code });
  });
  list.sort(function (a, b) {
    return a.code.localeCompare(b.code, undefined, { sensitivity: 'base', numeric: true });
  });
  return list;
}

// Isi file MD (base64), hanya file yang ada di folder Dashboard
function getMdFileData(fileId) {
  var allowed = getMdList().filter(function (m) { return m.id === fileId; });
  if (allowed.length === 0) throw new Error('File tidak ada di daftar MD folder ' + FOLDER_NAME + '.');
  return fileToBase64_(DriveApp.getFileById(fileId));
}

// Isi file Report BP (base64)
function getReportBpData() {
  var matches = listXlsxInFolder_().filter(function (f) {
    return baseName_(f).toLowerCase() === REPORT_BP_NAME;
  });
  if (matches.length === 0) throw new Error('File "Report BP" tidak ditemukan di folder ' + FOLDER_NAME + '.');
  if (matches.length > 1) throw new Error('Ada lebih dari satu file "Report BP" di folder ' + FOLDER_NAME + '.');
  return fileToBase64_(matches[0]);
}

// Waktu terakhir file diperbarui di Drive (milidetik); null jika tidak dapat dibaca
function getMdUpdated(fileId) {
  var allowed = getMdList().filter(function (m) { return m.id === fileId; });
  if (allowed.length === 0) throw new Error('File tidak ada di daftar MD folder ' + FOLDER_NAME + '.');
  return DriveApp.getFileById(fileId).getLastUpdated().getTime();
}

function getReportBpUpdated() {
  var matches = listXlsxInFolder_().filter(function (f) {
    return baseName_(f).toLowerCase() === REPORT_BP_NAME;
  });
  if (matches.length !== 1) return null;
  return matches[0].getLastUpdated().getTime();
}
