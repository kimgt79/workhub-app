/* 업무 허브 PWA 부트 — index.html </body> 바로 앞에 <script src="pwa-boot.js"></script> 한 줄로 붙인다.
   하는 일: ① 서비스 워커 등록(오프라인) ② 영구 저장 요청 ③ 마지막 JSON 백업 7일 경과 시 경고 배너.
   외부 요청 0건. 회의 데이터는 읽지 않고, meta 의 last_backup_at 한 칸만 읽는다.
   last_backup_at 은 앱(index.html)이 JSON 내보내기 직후 직접 기록한다. */
(function () {
  'use strict';
  var BACKUP_WARN_DAYS = 7;

  // ① 오프라인: https(또는 localhost)에서만 동작
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(function (e) { console.warn('SW 등록 실패', e); });
  }

  // ② 영구 저장 요청 — 앱도 같은 요청을 하므로 중복돼도 무해
  function askPersist() {
    if (!navigator.storage || !navigator.storage.persist) return Promise.resolve(false);
    return navigator.storage.persisted().then(function (p) { return p || navigator.storage.persist(); })
      .then(function (ok) { window.__whPersisted = ok; return ok; })
      .catch(function () { return false; });
  }
  askPersist();

  // ③ 백업 경과 경고
  // 주의: 버전 없이 open 하면, DB가 아직 없을 때 "빈 v1 DB"가 만들어져 앱의 스키마 생성이 건너뛰어진다.
  //       그래서 onupgradeneeded(=DB가 없음)이면 즉시 abort 해 아무것도 만들지 않는다.
  function readLastBackup(cb) {
    var r;
    try { r = indexedDB.open('workhub'); } catch (e) { return; }
    r.onupgradeneeded = function () { r.transaction.abort(); };   // 첫 실행: 만들지 않고 빠짐
    r.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); };
    r.onsuccess = function () {
      var db = r.result;
      db.onversionchange = function () { db.close(); };           // 나중에 앱이 v2로 올릴 때 막지 않음
      if (!db.objectStoreNames.contains('meta')) { db.close(); return; }
      var q;
      try { q = db.transaction('meta', 'readonly').objectStore('meta').get('last_backup_at'); }
      catch (e) { db.close(); return; }
      q.onsuccess = function () { db.close(); cb(q.result ? q.result.value : null); };
      q.onerror = function () { db.close(); };
    };
  }
  function checkBackup() {
    readLastBackup(function (iso) {
      var t = iso ? Date.parse(iso) : NaN;
      var days = isNaN(t) ? null : Math.floor((Date.now() - t) / 864e5);
      if (days === null || days >= BACKUP_WARN_DAYS) showBanner(days);
      else hideBanner();
    });
  }
  function showBanner(days) {
    if (document.getElementById('wh-backup-banner')) return;
    var b = document.createElement('div');
    b.id = 'wh-backup-banner';
    b.setAttribute('role', 'alert');
    // 위쪽 고정: 아래쪽은 앱의 하단 버튼바·토스트가 쓰므로 가리지 않는다
    b.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;display:flex;align-items:center;gap:10px;' +
      'padding:calc(10px + env(safe-area-inset-top)) 14px 10px;background:#b3261e;color:#fff;' +
      'font:700 17px/1.4 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25)';
    var msg = document.createElement('button');
    msg.type = 'button';
    msg.style.cssText = 'flex:1;text-align:left;background:none;border:0;color:inherit;font:inherit;padding:4px 0;cursor:pointer';
    msg.textContent = (days === null ? '아직 JSON 백업 기록이 없습니다.' : '마지막 JSON 백업 ' + days + '일 전.') +
      ' 눌러서 회의 DB → 내보내기 → JSON 내보내기';
    msg.onclick = function () { location.hash = '#/db'; };
    var x = document.createElement('button');
    x.type = 'button';
    x.setAttribute('aria-label', '오늘은 닫기');
    x.textContent = '✕';
    x.style.cssText = 'flex:0 0 44px;height:44px;border-radius:10px;border:1px solid rgba(255,255,255,.6);' +
      'background:transparent;color:#fff;font-size:20px;cursor:pointer';
    x.onclick = hideBanner;                                          // 이번 실행에서만 닫힘. 다음 실행 때 다시 확인
    b.appendChild(msg); b.appendChild(x);
    document.body.appendChild(b);
  }
  function hideBanner() { var b = document.getElementById('wh-backup-banner'); if (b) b.remove(); }

  window.WorkHubBoot = { checkBackup: checkBackup, hideBanner: hideBanner, askPersist: askPersist };
  // 앱이 DB를 먼저 열도록 조금 늦게 확인. 앱을 다시 화면에 띄울 때도 재확인
  function later() { setTimeout(checkBackup, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later); else later();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') checkBackup(); });
})();
