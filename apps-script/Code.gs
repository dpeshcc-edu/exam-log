/**
 * 考試範圍與節次填報：Google Apps Script 後端。
 * 使用方式見 apps-script/README.md。
 * 資料存放在「綁定的 Google 試算表」，兩個工作表：plans（目前排定）與 log（所有異動，含伺服器時間）。
 */

// 考試週設定。新增考試時，要同步修改這裡與 plans.js 的 EXAMS。
var EXAMS = {
  'final-115-1': {
    days: ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15'],
    periods: 7
  }
};
var SUBJECTS = { ch: '國語', en: '英語', ma: '數學', sc: '自然與生活科技', so: '社會' };
var CN = ['', '一', '二', '三', '四', '五', '六'];
var PLAN_HEAD = ['exam', 'pid', 'date', 'period', 'span', 'range', 'locked', 'updatedAt', 'ver'];
var LOG_HEAD = ['time', 'exam', 'pid', 'action', 'before', 'after'];
var TZ = 'Asia/Taipei';

function papers_() {
  var out = {};
  for (var g = 1; g <= 6; g++) {
    for (var k in SUBJECTS) {
      if (g <= 2 && k !== 'ch' && k !== 'ma') continue;
      out['g' + g + k] = { g: g, k: k, sn: SUBJECTS[k] };
    }
  }
  return out;
}
function nowIso_() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX"); }
function sheet_(name, head) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(head);
    sh.setFrozenRows(1);
    sh.getRange('A:Z').setNumberFormat('@');
  }
  return sh;
}
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function str_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v == null ? '' : v);
}
function readPlans_(exam) {
  var sh = sheet_('plans', PLAN_HEAD);
  var rows = sh.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    if (str_(r[0]) !== exam) continue;
    list.push({
      row: i + 1, exam: str_(r[0]), pid: str_(r[1]), date: str_(r[2]), period: Number(r[3]),
      span: Number(r[4]) || 1, range: str_(r[5]), locked: str_(r[6]) === 'true',
      updatedAt: str_(r[7]), ver: Number(r[8]) || 0
    });
  }
  return list;
}
function pub_(p) {
  return { pid: p.pid, date: p.date, period: p.period, span: p.span, range: p.range, locked: p.locked, updatedAt: p.updatedAt, ver: p.ver };
}
function log_(exam, pid, action, before, after) {
  sheet_('log', LOG_HEAD).appendRow([nowIso_(), exam, pid, action, before ? JSON.stringify(before) : '', after ? JSON.stringify(after) : '']);
}
function isAdmin_(code) {
  var real = PropertiesService.getScriptProperties().getProperty('ADMIN_CODE');
  return !!real && String(code || '') === real;
}
function validate_(cfg, plans, pid, date, period, span, range) {
  var P = papers_();
  var p = P[pid];
  if (!p) return '找不到這張考卷。';
  range = String(range || '').trim();
  if (!range) return '請填考試範圍。';
  if (range.length > 200) return '考試範圍請在 200 字以內。';
  if (cfg.days.indexOf(date) < 0) return '請選評量週內的日期。';
  period = Number(period); span = Number(span);
  if (!(period >= 1 && period <= cfg.periods)) return '節次不正確。';
  if (!(span >= 1 && span <= 2)) return '連續節數請選 1 或 2。';
  if (period + span - 1 > cfg.periods) return '連續節數超過當天最後一節。';
  for (var i = 0; i < plans.length; i++) {
    var o = plans[i];
    if (o.pid === pid || !o.date || o.date !== date) continue;
    var q = P[o.pid];
    if (!q || q.g !== p.g) continue;
    var a1 = period, a2 = period + span - 1, b1 = o.period, b2 = o.period + o.span - 1;
    if (a1 <= b2 && b1 <= a2) {
      return CN[p.g] + '年級 ' + date + ' 第 ' + b1 + (b2 > b1 ? '~' + b2 : '') + ' 節已排「' + q.sn + '」，同一年級同時間只能考一科。';
    }
  }
  return '';
}

function doGet(e) {
  try {
    var exam = (e && e.parameter && e.parameter.exam) || '';
    if (!EXAMS[exam]) return out_({ ok: false, error: '沒有這場考試。' });
    return out_({ ok: true, now: nowIso_(), plans: readPlans_(exam).map(pub_) });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var b = JSON.parse(e.postData.contents);
    var exam = String(b.exam || ''), pid = String(b.pid || '');
    var cfg = EXAMS[exam];
    if (!cfg) return out_({ ok: false, error: '沒有這場考試。' });
    if (!papers_()[pid]) return out_({ ok: false, error: '找不到這張考卷。' });
    var plans = readPlans_(exam);
    var cur = null;
    for (var i = 0; i < plans.length; i++) if (plans[i].pid === pid) cur = plans[i];
    var sh = sheet_('plans', PLAN_HEAD);

    if (b.action === 'savePlan') {
      var admin = isAdmin_(b.code);
      if (cur && cur.locked && !admin) return out_({ ok: false, error: '這張考卷已由教務鎖定，不能修改。' });
      if ((cur ? cur.ver : 0) !== Number(b.baseVer || 0)) return out_({ ok: false, error: '這張考卷剛被其他人修改過，請重新整理頁面確認內容後再儲存。' });
      var err = validate_(cfg, plans, pid, String(b.date || ''), b.period, b.span, b.range);
      if (err) return out_({ ok: false, error: err });
      var rec = {
        pid: pid, date: String(b.date), period: Number(b.period), span: Number(b.span),
        range: String(b.range).trim(), locked: cur ? cur.locked : false, updatedAt: nowIso_(), ver: (cur ? cur.ver : 0) + 1
      };
      var row = [exam, pid, rec.date, rec.period, rec.span, rec.range, String(rec.locked), rec.updatedAt, rec.ver];
      if (cur) sh.getRange(cur.row, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
      log_(exam, pid, admin ? '管理員儲存' : '儲存', cur ? pub_(cur) : null, rec);
      return out_({ ok: true, plan: rec });
    }

    if (b.action === 'setLock' || b.action === 'clearPlan') {
      if (!isAdmin_(b.code)) return out_({ ok: false, error: '管理碼不正確，或尚未在 Script Properties 設定 ADMIN_CODE。' });
      if (!cur) return out_({ ok: false, error: '這張考卷還沒有排定。' });
      if (b.action === 'setLock') {
        var locked = !!b.locked;
        var upd = pub_(cur); upd.locked = locked; upd.updatedAt = nowIso_(); upd.ver = cur.ver + 1;
        sh.getRange(cur.row, 1, 1, 9).setValues([[exam, pid, upd.date, upd.period, upd.span, upd.range, String(locked), upd.updatedAt, upd.ver]]);
        log_(exam, pid, locked ? '鎖定' : '解除鎖定', pub_(cur), upd);
        return out_({ ok: true, plan: upd });
      }
      log_(exam, pid, '清除', pub_(cur), null);
      sh.deleteRow(cur.row);
      return out_({ ok: true });
    }
    return out_({ ok: false, error: '不認得的動作。' });
  } catch (err2) {
    return out_({ ok: false, error: String(err2 && err2.message || err2) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
