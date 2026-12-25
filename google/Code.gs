// ===== SỬA 2 DÒNG NÀY =====
var FOLDER_ID = 'DAN_FOLDER_ID_VAO_DAY';      // phần cuối địa chỉ thư mục Drive, sau /folders/
var SECRET    = 'DAN_CHUOI_BI_MAT_VAO_DAY';   // giống hệt BACKUP_SECRET trên Vercel
// ==========================
var KEEP = 200; // giữ 200 bản mới nhất mỗi loại, bản cũ hơn chuyển vào Thùng rác

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var data = JSON.parse(e.postData.contents);
    if (SECRET.indexOf('DAN_') === 0 || data.secret !== SECRET) return reply({ ok: false, error: 'bad_secret' });
    lock.waitLock(20000);
    var folder = DriveApp.getFolderById(FOLDER_ID);
    var names = data.files.map(function (f) {
      var name = String(f.fileName).replace(/[^\w.\-]/g, '_');
      if (!/^QuanLyNhaTro_.*\.(json|xlsx)$/.test(name)) throw new Error('ten_tep');
      folder.createFile(Utilities.newBlob(Utilities.base64Decode(f.base64), f.mimeType, name));
      return name;
    });
    prune(folder, '.json');
    prune(folder, '.xlsx');
    return reply({ ok: true, fileName: names.join(', '), savedAt: new Date().toISOString() });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: 'script_error' });
  } finally {
    lock.releaseLock();
  }
}

function prune(folder, ext) {
  var it = folder.getFiles(), list = [];
  while (it.hasNext()) {
    var f = it.next(), n = f.getName();
    if (n.indexOf('QuanLyNhaTro_') === 0 && n.slice(-ext.length) === ext) list.push(f);
  }
  list.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  list.slice(KEEP).forEach(function (f) { f.setTrashed(true); });
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Chạy hàm này một lần trong trình soạn thảo để cấp quyền và kiểm tra thư mục
function kiemTra() {
  Logger.log('Thư mục sẽ lưu: ' + DriveApp.getFolderById(FOLDER_ID).getName());
}
