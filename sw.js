/* 업무 허브 서비스 워커 — 코드(앱 껍데기)만 캐시한다. 데이터는 IndexedDB에만 있고 여기서 다루지 않는다.
   업데이트 방법: 파일을 고친 뒤 VERSION 숫자를 올려 다시 올린다. */
const VERSION = 'workhub-v6.3';   // 배포 후 앱을 고칠 때마다 v2, v3… 로 올린다(데이터와 무관, 코드 캐시 이름)
                                // 2026-12-17 주요 템플릿 반영으로 v1 → v2 (v1 그대로 올리면 태블릿이 옛 화면을 계속 씀)
                                // 2026-12-18 태블릿 한글 입력(IME)·터치 툴바·마크다운 파서 수정으로 v2 → v3
                                // 2026-12-18 회의록 편집/보기 세그먼트 토글·인용·체크박스 토글로 v3 → v4
                                // 2026-12-19 다단 번호·들여쓰기(Tab/→| → a. 리셋, Enter 이어쓰기, 내어쓰기 재정렬, 보기 중첩 렌더)로 v4 → v5
                                // 2026-12-21 회의록 액션 아이템 1초 추출기·담당자 별칭 사전·회의 DB '액션 N 미등록' 배지(v6·v6.1)로 v5 → v6.1
                                // 2026-12-23 회의록 원터치 복사 3종(서식·깔끔 텍스트·MD 원문)·액션 추출기 개요형/지시 어미 보완으로 v6.2 → v6.3
const SHELL = ['./', './index.html', './check.html', './pwa-boot.js',
               './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  /* cache:'reload' — 브라우저 HTTP 캐시(max-age 10분)의 옛 파일이 새 캐시에 들어가지 않게 네트워크에서 받는다 */
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* 같은 출처 GET만 처리. 캐시 우선 → 없으면 네트워크 → 실패 시 화면 이동(navigate)만 index.html.
   외부 출처 요청은 아예 손대지 않는다(페이지 CSP가 이미 차단). */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit ||
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
