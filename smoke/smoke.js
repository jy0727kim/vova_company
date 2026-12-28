// 업무 영어 index.html 스모크 검사 (브라우저 없이 Node + 가짜 DOM)
// 사용: node smoke/smoke.js index.html
'use strict';
const fs = require('fs');
const vm = require('vm');
const file = process.argv[2];
const html = fs.readFileSync(file, 'utf8');
const m = html.match(/<script>([\s\S]*)<\/script>/);
if (!m) throw new Error('script not found');
let code = m[1];
// 테스트용으로 내부 함수를 꺼냄
const hook = 'render();\n  setSync(SY.token';
if (code.indexOf(hook) < 0) throw new Error('hook not found');
code = code.replace(hook, 'window.__t = { S: S, SY: SY, isDue: isDue, isWeak: isWeak, weakScore: weakScore, dueItems: dueItems, listFiltered: listFiltered, importPlan: importPlan, mergeData: mergeData, syncNow: syncNow, gradeAndNext: gradeAndNext, prCur: prCur, tyCheck: tyCheck, prUndo: prUndo, ' +
  'talk: function () { return TALK; }, setTalk: function (t) { TALK = t; }, TALK_UI: TALK_UI, TALK_TOPICS: TALK_TOPICS, talkTopicFor: talkTopicFor, talkPrep: talkPrep, ' +
  'mergeTalk: mergeTalk, talkSig: talkSig, talkStreak: talkStreak, exportData: exportData, dayStr: dayStr, ' +
  'TALK_CATS: TALK_CATS, TALK_LEVELS: TALK_LEVELS, talkGoal: talkGoal, talkBest: talkBest, talkFbList: talkFbList, talkReviewList: talkReviewList, ' +
  'loadTalkPrefFrom: loadTalkPrefFrom, talkTick: talkTick, ' +
  'diary: function () { return DIARY; }, DIARY_UI: DIARY_UI, DIARY_QS: DIARY_QS, diaryQFor: diaryQFor, mergeDiary: mergeDiary, diarySig: diarySig, ' +
  'dyChanges: dyChanges, dyWrongs: dyWrongs, diaryStreak: diaryStreak, diaryRwList: diaryRwList, diaryWrongAll: diaryWrongAll, phPut: phPut, PH: PH, dySummary: dySummary, dyAutoSum: dyAutoSum, dyClean: dyClean, diaryArcAll: diaryArcAll, diaryArcFiltered: diaryArcFiltered, DIARY_MOODS: DIARY_MOODS, dyMood: dyMood, ' +
  'ws: function () { return WS; }, WS_UI: WS_UI, mergeWorksheet: mergeWorksheet, worksheetSig: worksheetSig, wspPut: wspPut, WSP: WSP, wsArcAll: wsArcAll, wsArcFiltered: wsArcFiltered, ' +
  'wsGrammarStats: wsGrammarStats, wsSummary: wsSummary, wsStartSentence: wsStartSentence, wsItems: wsItems, ' +
  'wsReqSteps: wsReqSteps, wsReqFits: wsReqFits, wsReqCompress: wsReqCompress, wsReqSend: wsReqSend, wsReqTick: wsReqTick, wsReqStatus: wsReqStatus, wsReqPending: wsReqPending, ' +
  'wsReqFileName: wsReqFileName, wsreq: function () { return WSRQ; }, WSR: WSR, WSREQ_MAX: WSREQ_MAX, wsReqClean: wsReqClean, ' +
  'dyReqSend: dyReqSend, dyReqTick: dyReqTick, dyReqStatus: dyReqStatus, dyReqPending: dyReqPending, dyReqFileName: dyReqFileName, DYR: DYR, dySaveState: dySaveState, dyreq: function () { return DYRQ; }, phSig: phSig, dyPhotoCleanup: dyPhotoCleanup };\n  ' + hook);

let fails = 0, passes = 0;
function ok(cond, msg) { if (cond) { passes++; console.log('  PASS ' + msg); } else { fails++; console.log('  FAIL ' + msg); } }

// ----- 가짜 DOM -----
function makeEl(id) {
  return {
    id: id || '', innerHTML: '', textContent: '', value: '', style: {}, dataset: {}, offsetHeight: id === 'tabs' ? 68 : id === 'actbar' ? 60 : 0,
    classList: { _s: new Set(), toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); }, add(c) { this._s.add(c); }, contains(c) { return this._s.has(c); } },
    focus() {}, setSelectionRange() {}, closest() { return null; }, appendChild() {}, remove() {}, click() {}, scrollIntoView() {}
  };
}
const els = { app: makeEl('app'), actbar: makeEl('actbar'), syncStat: makeEl('syncStat') };
const tabsEl = makeEl('tabs');
const listeners = {};
const storage = {};
const document = {
  body: makeEl('body'), documentElement: makeEl('html'), visibilityState: 'visible',
  getElementById(id) {
    if (els[id] && id !== 'listBody' && id !== 'listStats') return els[id];
    if ((id === 'listBody' || id === 'listStats') && els.app.innerHTML.indexOf('id="' + id + '"') >= 0) { els[id] = els[id] || makeEl(id); return els[id]; }
    return null;
  },
  querySelector(sel) { if (sel === '.tabs') return tabsEl; return null; },
  querySelectorAll() { return []; },
  addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
  createElement() { return makeEl('a'); }
};
const localStorage = {
  getItem(k) { return Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null; },
  setItem(k, v) { storage[k] = String(v); }, removeItem(k) { delete storage[k]; }
};

// ----- 기존 데이터 85개 (Gist와 같은 모양, 가짜 내용) -----
function day(off) { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const base = Date.now() - 30 * 864e5;
const items = [];
for (let i = 0; i < 85; i++) {
  const type = i % 5 === 0 ? 'sentence' : 'word';
  items.push({ id: 'id' + i, type, en: type === 'sentence' ? 'We need to follow up on invoice ' + i + ' by Friday.' : (i % 3 === 0 ? 'follow up ' + i : 'word' + i), ko: '뜻 ' + i,
    key: type === 'sentence' ? 'follow up on' : '', tip: '', memo: i === 7 ? '월말 결산' : '', ipa: '', senses: type === 'word' ? [{ pos: '명', koDef: '뜻 ' + i, en: 'def', ex: i === 9 ? 'Please send the reconciliation report.' : '', exKo: '' }] : [],
    createdAt: base + i * 1000, updatedAt: base + i * 1000, due: i < 60 ? day((i % 7) - 3) : day(0), right: i % 4, wrong: i % 6 === 0 ? 3 : 0,
    stab: i < 60 ? 5 : 0, diff: i < 60 ? (i % 11 === 0 ? 9 : 5) : 0, lastRev: i < 60 ? day(-5) : '', ivl: i < 60 ? 5 : 0, reps: i < 60 ? 2 : 0, lapses: i % 13 === 0 ? 2 : 0,
    learn: false, seen: i < 60, lastSeen: i < 60 ? base : 0 });
}
delete items[59].due; // 복습 날짜가 빠진 예전 기록
storage.be_items_v1 = JSON.stringify(items);
storage.be_settings_v1 = JSON.stringify({ newPerDay: 20, prMode: 'today', prFilter: 'all' });
const originalJSON = JSON.stringify(items);

// ----- 가짜 GitHub Gist (네트워크로 나가지 않음) -----
const gist = { content: JSON.stringify({ app: 'biz-english', version: 5, updatedAt: new Date().toISOString(), items: items, deleted: {}, days: {} }) };
const patchBodies = [];
// 메인 파일(gist.content) 말고 별도 파일(빨간펜 요청)도 PATCH/GET. truncated에 넣은 파일은 잘린 척하고 raw_url로 줌
const reqFiles = {}, truncated = new Set();
const fail = { patch: 0, net: false }; // 실패 흉내: PATCH 상태 코드 / 네트워크 끊김
async function fetchMock(url, opt) {
  const method = (opt && opt.method) || 'GET';
  const resp = (status, data) => ({ ok: status < 300, status, json: async () => data, text: async () => typeof data === 'string' ? data : JSON.stringify(data) });
  if (fail.net && url.indexOf('https://api.github.com/') === 0) throw new TypeError('Failed to fetch');
  if (url.indexOf('https://api.github.com/gists?') === 0) return resp(200, [{ id: 'g1', files: { 'biz-english-data.json': {} } }]);
  if (url.indexOf('https://gist.githubusercontent.com/raw/') === 0) { const k = decodeURIComponent(url.split('/').pop()); return k in reqFiles ? resp(200, reqFiles[k]) : resp(404, ''); }
  if (url === 'https://api.github.com/gists/g1' && method === 'GET') {
    const files = { 'biz-english-data.json': { content: gist.content, truncated: false } };
    Object.keys(reqFiles).forEach(k => { files[k] = truncated.has(k) ? { content: reqFiles[k].slice(0, 100), truncated: true, raw_url: 'https://gist.githubusercontent.com/raw/' + encodeURIComponent(k) } : { content: reqFiles[k], truncated: false }; });
    return resp(200, { id: 'g1', files });
  }
  if (url === 'https://api.github.com/gists/g1' && method === 'PATCH') {
    if (fail.patch) return resp(fail.patch, { message: 'fail' });
    const b = JSON.parse(opt.body); patchBodies.push(b);
    Object.keys(b.files).forEach(k => { if (k === 'biz-english-data.json') gist.content = b.files[k].content; else reqFiles[k] = b.files[k].content; });
    return resp(200, {});
  }
  return resp(404, {});
}

const prompts = [];
const win = { addEventListener() {}, scrollTo() {}, prompt(m, s) { prompts.push(s); } };
const ctx = vm.createContext({
  window: win, document, localStorage, fetch: fetchMock, console, setTimeout, clearTimeout, setInterval, clearInterval,
  alert: (msg) => { ctx.__alerts.push(msg); }, confirm: (msg) => { ctx.__confirms.push(msg); return true; }, __alerts: [], __confirms: [],
  navigator: { onLine: true }, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob: function (p) { this.parts = p; },
  FileReader: function () { const self = this; this.readAsText = function (f) { self.result = f.__text; self.onload(); }; },
  AbortController: function () { this.signal = {}; this.abort = () => {}; }
});
win.document = document;

function click(attrs) {
  const t = makeEl(); t.dataset = attrs; t.disabled = false;
  listeners.click.forEach(f => f({ target: { closest: () => t }, preventDefault() {} }));
}

(async function main() {
  console.log('1) 스크립트 실행·첫 화면');
  try { vm.runInContext(code, ctx, { filename: 'index.html<script>' }); ok(true, '스크립트 오류 없이 실행'); }
  catch (e) { ok(false, '스크립트 실행 오류: ' + e.stack); process.exit(1); }
  const T = win.__t;
  ok(T && T.S.items.length === 85, '기존 85개 로드 (' + (T && T.S.items.length) + ')');
  const first = els.app.innerHTML;
  ok(/오늘의 업무 영어 타자연습/.test(first), '연습 화면 그려짐');
  const dueN = T.dueItems().length;
  ok(new RegExp('복습 남음 ' + dueN + ' ').test(first), '연습 화면 "복습 남음" = 오늘 복습 수 (' + dueN + ')');
  ok(T.isDue(T.S.items.find(x => x.id === 'id59')), '복습 날짜 없는 예전 기록도 오늘 복습으로 잡힘');
  ok(document.body.style.paddingBottom === (68 + 60 + 16) + 'px', '본문 아래 여백 = 탭+버튼바 높이+16 (' + document.body.style.paddingBottom + ')');
  // 레벨 테스트 첫 기록 (기록이 없을 때만 넣음)
  const lv0 = T.talk().levels;
  ok(lv0.length === 1 && lv0[0].id === 'lv-2026-12-27' && lv0[0].date === '2026-12-27' && lv0[0].course === '성인 회화' && lv0[0].stage === 4 && lv0[0].cefr === 'B2',
    '레벨 첫 기록: 2026-12-27 · 성인 회화 · 대화 4단계 · B2');
  ok(JSON.stringify(lv0[0].scores) === JSON.stringify({ range: 3, accuracy: 2, fluency: 3, interaction: 3, coherence: 3 }), '레벨 첫 기록 점수 3/2/3/3/3');
  ok(/접속사·시제 실수가 잦아 정확성은 낮게 봤어요\.$/.test(lv0[0].note) && /^질문을 이해하면/.test(lv0[0].note), '레벨 첫 기록 평가 문장');
  ok(JSON.parse(storage.be_talk_v1).levels.length === 1 && JSON.parse(storage.be_talk_v1).entries.length === 0, '첫 기록은 이 기기(be_talk_v1)에 저장, 문장은 없음');

  console.log('2) 단어장: 통계·필터·검색');
  click({ tab: 'list' });
  const statsH = els.listStats.innerHTML;
  const weakN = T.S.items.filter(T.isWeak).length, freshN = T.S.items.filter(x => !x.seen).length;
  ok(new RegExp('<b>' + dueN + '</b><span>오늘 복습').test(statsH), '통계 오늘 복습 = ' + dueN);
  ok(new RegExp('<b>' + weakN + '</b><span>약점').test(statsH), '통계 약점 = ' + weakN);
  ok(new RegExp('<b>' + freshN + '</b><span>미연습').test(statsH) && freshN === 25, '통계 미연습 = ' + freshN);
  ok(/연속 일수/.test(statsH), '통계 연속 일수 표시');
  click({ act: 'lstate', v: 'due' });
  ok(T.listFiltered().length === dueN && T.listFiltered().every(T.isDue), '오늘 복습 거르기 = 통계 숫자, 복습할 것만');
  click({ act: 'lstate', v: 'due' });
  ok(T.S.lstate === '', '같은 칸 다시 누르면 해제');
  click({ act: 'lstate', v: 'weak' });
  const wl = T.listFiltered();
  ok(wl.length === weakN && wl.every((x, i) => i === 0 || T.weakScore(wl[i - 1]) >= T.weakScore(x)), '약점 거르기: 수 일치 + 약한 순서');
  click({ act: 'lstate', v: 'fresh' });
  ok(T.listFiltered().length === freshN, '미연습 거르기 수 일치');
  click({ act: 'lstate', v: 'fresh' });
  click({ act: 'filter', v: 'idiom' });
  ok(T.listFiltered().length > 0 && T.listFiltered().every(x => x.type === 'word' && / /.test(x.en)), '숙어 필터 (띄어쓰기 있는 단어 항목)');
  click({ act: 'filter', v: 'word' });
  ok(T.listFiltered().length > 0 && T.listFiltered().every(x => x.type === 'word' && !/ /.test(x.en)), '단어 필터');
  click({ act: 'filter', v: 'sentence' });
  ok(T.listFiltered().length === 17 && T.listFiltered().every(x => x.type === 'sentence'), '문장 필터 (17개)');
  click({ act: 'filter', v: 'all' });
  T.S.search = 'reconciliation'; ok(T.listFiltered().length === 1 && T.listFiltered()[0].id === 'id9', '예문 검색');
  T.S.search = '월말'; ok(T.listFiltered().length === 1 && T.listFiltered()[0].id === 'id7', '메모 검색');
  T.S.search = '뜻 12'; ok(T.listFiltered().some(x => x.id === 'id12'), '뜻 검색');
  T.S.search = 'invoice 15'; ok(T.listFiltered().some(x => x.id === 'id15'), '문장 검색');
  T.S.search = '';

  console.log('3) 연습: 채점·약점 가중·되돌리기');
  click({ tab: 'practice' });
  const cur = T.prCur();
  ok(!!cur, '첫 문제 있음 (' + (cur && cur.en) + ')');
  const beforeLW = cur.lastWrongAt, beforeWrong = cur.wrong;
  T.S.pr.input = 'zzz wrong'; T.tyCheck();
  ok(T.S.pr.checked && !T.S.pr.checked.ok, '틀린 답 채점');
  T.gradeAndNext(1);
  ok(cur.lastWrongAt > 0 && cur.wrong === beforeWrong + 1, '다시(1) → 틀림 +1, lastWrongAt 기록');
  ok(T.isDue(cur), '틀린 항목은 오늘 복습 큐에 남음');
  T.prUndo();
  ok(cur.lastWrongAt === beforeLW && cur.wrong === beforeWrong, '되돌리기(Ctrl+Z)로 틀림·lastWrongAt 복원');
  const a = { seen: true, wrong: 2, right: 2, lapses: 0, diff: 5, lastWrongAt: Date.now() };
  const b = { seen: true, wrong: 2, right: 2, lapses: 0, diff: 5, lastWrongAt: Date.now() - 30 * 864e5 };
  const c = { seen: true, wrong: 2, right: 2, lapses: 0, diff: 5 };
  ok(T.weakScore(a) > T.weakScore(b) && T.weakScore(b) > T.weakScore(c), '최근 오답일수록 약점 점수 큼');
  ok(T.isWeak(a) && !T.isWeak(b) && !T.isWeak(c), '최근 7일 안에 2번 이상 틀린 항목은 약점');
  click({ act: 'prmode', v: 'weak' });
  const wo = T.S.pr.order.map(id => T.S.items.find(x => x.id === id));
  ok(wo.length === T.S.items.filter(T.isWeak).length && wo.every(T.isWeak), '약점만 모드: 약점 항목만');
  const wm = els.app.innerHTML.match(/약점만 (\d+)/);
  ok(wm && Number(wm[1]) === wo.length, '약점만 버튼 숫자 = 실제 문제 수');
  click({ act: 'prmode', v: 'today' });

  console.log('4) 추가·설정 화면');
  click({ tab: 'add' }); ok(els.app.innerHTML.length > 100, '추가 화면 그려짐');
  click({ tab: 'settings' }); ok(/내보내기 \(JSON\)/.test(els.app.innerHTML) && /마지막 내보내기/.test(els.app.innerHTML), '설정 백업 카드');

  console.log('5) 내보내기·가져오기 검증');
  click({ act: 'export' });
  ok(!!JSON.parse(storage.be_settings_v1).lastExport, '내보내기 날짜 기록');
  const n0 = T.S.items.length;
  ok(T.importPlan({ hello: 1 }) === null, '모양이 다른 파일 거부');
  ok(T.importPlan({ items: 'x' }) === null, 'items가 배열이 아니면 거부');
  ok(T.importPlan([{ foo: 1 }, { bar: 2 }]) === null, '항목 모양이 하나도 없으면 거부');
  const plan = T.importPlan({ app: 'biz-english', version: 7, items: [
    { id: 'id1', type: 'word', en: 'brand new', ko: '새 것', due: 'not-a-date', stab: 'abc' },
    { id: 'x2', type: 'word', en: 'word1', ko: '중복' },
    { id: 'x3', type: 'word', en: 'brand new', ko: '파일 안 중복' }
  ] });
  ok(plan && plan.add.length === 1 && plan.skipped === 2, '중복 2개 건너뜀, 1개 추가 예정');
  ok(plan.add[0].fields.id !== 'id1', '이미 쓰는 id는 새 id로 (기존 항목 덮지 않음)');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(plan.add[0].fields.due) && plan.add[0].fields.stab === 0, '잘못된 날짜·숫자 정리');
  ok(T.S.items.length === n0, '검사만으로는 데이터가 바뀌지 않음');
  listeners.change.forEach(f => f({ target: { dataset: { file: 'import' }, files: [{ __text: JSON.stringify({ app: 'biz-english', items: [{ type: 'word', en: 'onboarding', ko: '신규 등록' }] }) }], value: 'x' } }));
  ok(ctx.__confirms.length === 1 && T.S.items.length === n0 + 1, '확인창 뒤 1개 가져옴');
  const orig = JSON.parse(originalJSON);
  ok(orig.every(o => T.S.items.some(x => x.id === o.id && x.en === o.en)), '기존 85개 id·영어 모두 보존');

  console.log('6) Gist 동기화 경로 (가짜 GitHub, 네트워크 안 씀)');
  T.SY.token = 'fake'; T.SY.gistId = 'g1';
  await T.syncNow();
  ok(T.SY.state === 'ok', '동기화 성공 상태 (' + T.SY.state + (T.SY.msg ? ': ' + T.SY.msg : '') + ')');
  ok(patchBodies.length >= 1, 'Gist에 올림 (PATCH ' + patchBodies.length + '회)');
  const doc = JSON.parse(gist.content);
  ok(doc.app === 'biz-english' && doc.version === 5, 'Gist 문서 app·version 그대로 (5)');
  ok(Object.keys(doc).sort().join(',') === 'app,days,deleted,items,talk,updatedAt,version', 'Gist 최상위 키: 기존 + talk(선택, 레벨 첫 기록 때문)만: ' + Object.keys(doc).sort().join(','));
  ok(doc.talk && doc.talk.entries.length === 0 && Object.keys(doc.talk.att).length === 0 && doc.talk.levels.length === 1 && doc.talk.levels[0].id === 'lv-2026-12-27', 'Gist talk에는 레벨 첫 기록만 (문장·출석 없음)');
  ok(doc.items.length === 86, 'Gist 항목 86개 (85 + 가져온 1)');
  const origKeys = new Set(Object.keys(items[0]).concat(['due']));
  const extra = new Set();
  doc.items.forEach(it => Object.keys(it).forEach(k => { if (!origKeys.has(k)) extra.add(k); }));
  ok([...extra].every(k => ['lastWrongAt', 'keyKo', 'forms', 'level', 'ease'].includes(k)), '항목에 새로 생긴 키는 선택 필드뿐: ' + ([...extra].join(',') || '없음'));
  ok(orig.every(o => doc.items.some(x => x.id === o.id && x.en === o.en && x.ko === o.ko)), 'Gist에 기존 85개 그대로');
  const merged = T.mergeData([{ id: 'q', en: 'q', updatedAt: 2, lastWrongAt: 123 }], {}, [{ id: 'q', en: 'q', updatedAt: 1 }], {});
  ok(merged.items[0].lastWrongAt === 123, '합치기: 최근 것이 이기고 선택 필드 유지');
  const mergedOld = T.mergeData([{ id: 'q', en: 'q', updatedAt: 1, lastWrongAt: 123 }], {}, [{ id: 'q', en: 'q', updatedAt: 2 }], {});
  ok(mergedOld.items[0].lastWrongAt === undefined, '(참고) 옛 버전 기기가 더 최근에 고치면 그 기기 값이 이김 — 선택 필드라 문제없음');

  console.log('7) 회화 탭 (Daniel)');
  const today = T.dayStr(), yest = T.dayStr(-1);
  const itemsBefore = JSON.stringify(doc.items.map(x => [x.id, x.en, x.ko]));
  ok(/data-tab="talk">회화</.test(html), '아래 탭에 "회화" 버튼');
  ok(!/@keyframes|animation\s*:/.test(html), '흔들리는 효과 없음 (@keyframes·animation 없음)');
  // 주제 로테이션
  ok(T.talkTopicFor('2026-01-05').id === 'meeting' && T.talkTopicFor('2026-01-06').id === 'negotiation', '기준일(2026-01-05)=회의, 다음 날=협상');
  const seq = []; for (let i = 0; i < T.TALK_TOPICS.length; i++) { const d = new Date(2026, 0, 5 + i); seq.push(T.talkTopicFor(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')).id); }
  ok(new Set(seq).size === T.TALK_TOPICS.length, '연속 ' + T.TALK_TOPICS.length + '일 동안 주제가 모두 한 번씩: ' + seq.join(','));
  ok(T.talkTopicFor('2026-01-04').id === T.TALK_TOPICS[T.TALK_TOPICS.length - 1].id, '기준일 이전 날짜도 로테이션 (음수 처리)');
  ok(['회의', '협상', '보고', '이메일', '발표', '전화회의'].every(k => T.TALK_TOPICS.some(t => t.ko === k)), '필수 주제 포함 (회의·협상·보고·이메일·발표·전화회의)');
  // 화면
  click({ tab: 'talk' });
  let th = els.app.innerHTML;
  const tp = T.talkTopicFor(today);
  ok(/오늘의 주제/.test(th) && th.indexOf(tp.ko) >= 0, '오늘의 주제 표시 (' + tp.ko + ')');
  ok(/예습 표현/.test(th) && !/id="talkIn"/.test(th) && !/tteacher/.test(th) && /출석/.test(th) && /녹음 시작/.test(th), '예습 표현·녹음·출석 달력, 선생님 설명칸·내 문장 칸 없음');
  ok(/최근 피드백/.test(th) && /펼치기/.test(th) && /다음 레벨테스트|레벨테스트 할 때/.test(th) && th.indexOf('레벨 테스트 결과') > th.indexOf('대화 기록'), '접힘 카드와 레벨테스트 맨 밑·월 1회 알림');
  ok(document.body.style.paddingBottom === (68 + 16) + 'px', '회화 탭에는 아래 버튼 바 없음 (여백 = 탭+16)');
  // 레벨 테스트 카드
  ok(/레벨 테스트 결과/.test(th) && /<b>대화 4단계<\/b> · CEFR <b>B2<\/b>/.test(th), '레벨 카드: 대화 4단계 · CEFR B2');
  const lvExpect = [['낱말 폭', 3], ['정확성', 2], ['이어 말하기', 3], ['주고받기', 3], ['연결', 3]];
  ok(lvExpect.every(([n, s]) => new RegExp('<span class="lvname">' + n + '</span><span class="lvpips"[^>]*>(<span class="lvpip on"></span>){' + s + '}(<span class="lvpip"></span>){' + (4 - s) + '}</span><b class="lvnum">' + s + '/4</b>').test(th)),
    '레벨 카드: 5개 항목 점수 /4 (칸 수도 일치)');
  ok(th.indexOf('질문을 이해하면 이유와 경험을 여러 문장으로 이어 말했어요.') >= 0 && /<b>평가<\/b>/.test(th), '레벨 카드: 평가 문장');
  ok(/2026-12-27 · 성인 회화 · 합계 14\/20/.test(th), '레벨 카드: 날짜·과정·합계 14/20');
  ok(/최근 기록/.test(th) && (th.match(/<ul class="lvhist">([\s\S]*?)<\/ul>/) || ['', ''])[1].split('<li').length - 1 === 1, '레벨 카드: 최근 기록 1개');
  // 점수가 이상하면 0~4로 자르고, 없으면 '–'
  const keepTalk = T.talk();
  T.setTalk({ entries: [], att: {}, levels: [{ id: 'bad', date: 'x', stage: '중급', scores: { range: 9, accuracy: -1, fluency: 'abc' }, note: '<img src=x>' }] });
  click({ tab: 'talk' });
  const bh = els.app.innerHTML;
  ok(/낱말 폭<\/span>[\s\S]*?<b class="lvnum">4\/4<\/b>/.test(bh) && /정확성<\/span>[\s\S]*?<b class="lvnum">0\/4<\/b>/.test(bh) && /이어 말하기<\/span>[\s\S]*?<b class="lvnum">–\/4<\/b>/.test(bh),
    '이상한 점수: 9→4, -1→0, 글자→–');
  ok(!/합계/.test(bh) && /<b>중급<\/b>/.test(bh) && bh.indexOf('<img src=x>') < 0 && bh.indexOf('&lt;img src=x&gt;') >= 0, '점수가 빠지면 합계 숨김, 단계 글자 그대로, 평가는 글자로만');
  T.setTalk(keepTalk);
  click({ tab: 'talk' });
  th = els.app.innerHTML;
  // 예습 표현 = 오늘 복습 + 새 항목
  const prep = T.talkPrep();
  ok(prep.kind === 'today' && prep.list.length > 0 && prep.list.length <= 8, '예습 표현: 오늘 복습/새 항목에서 ' + prep.list.length + '개');
  ok(prep.list.filter(x => x.tag === 'due').every(x => T.isDue(x.it)) && prep.list.filter(x => x.tag === 'new').every(x => !x.it.seen), '복습 태그는 오늘 복습, 새 태그는 미연습 항목');
  ok(th.indexOf(prep.list[0].it.en) >= 0 && /연습 탭에서 오늘 공부하기/.test(th), '예습 표현 화면에 보이고 연습으로 가는 버튼 있음');
  // 저장
  T.TALK_UI.draft = '   ';
  click({ act: 'talksave' });
  ok(T.talk().entries.length === 0, '빈 문장은 저장 안 함');
  T.TALK_UI.draft = 'I would like to propose a new timeline.\nCould we move the deadline to Friday?';
  click({ act: 'talksave' });
  const e0 = T.talk().entries[0];
  ok(T.talk().entries.length === 1 && e0.date === today && e0.topic === tp.id && /new timeline/.test(e0.text), '문장 저장 (날짜·주제 함께)');
  ok(T.talk().att[today] === 1, '저장하면 오늘 출석');
  ok(T.TALK_UI.draft === '' && JSON.parse(storage.be_talk_v1).entries.length === 1, '입력칸 비움 + 이 기기에 저장');
  th = els.app.innerHTML;
  click({act:'talkfold',v:'hist'}); th=els.app.innerHTML; ok(/✓ 오늘 출석/.test(th) && /아직 피드백 전이에요/.test(th), '저장 직후: 출석 ✓, 피드백 빈 상태 안내');
  T.talk().att[yest] = 2; T.talk().att[T.dayStr(-2)] = 1; T.talk().att[T.dayStr(-4)] = 1;
  ok(T.talkStreak() === 3, '출석 연속 일수 (오늘·어제·그제 = 3, 하루 빠진 날에서 끊김)');
  // Gist: talk는 선택 필드로만 추가, 기존 항목·키 그대로
  await T.syncNow();
  const doc2 = JSON.parse(gist.content);
  ok(T.SY.state === 'ok' && doc2.version === 5 && doc2.app === 'biz-english', '동기화 성공, version 5 그대로');
  ok(Object.keys(doc2).sort().join(',') === 'app,days,deleted,items,talk,updatedAt,version', 'Gist 최상위 키: 기존 + talk(선택)만 추가');
  ok(JSON.stringify(doc2.items.map(x => [x.id, x.en, x.ko])) === itemsBefore, 'Gist 단어장 항목은 그대로 (86개)');
  ok(doc2.talk.entries.length === 1 && doc2.talk.entries[0].id === e0.id && doc2.talk.att[today] === 1, 'Gist talk에 문장·출석 올라감');
  // Jenny가 Gist에 피드백을 적음 → 이 기기에서 읽기 전용으로 보임
  doc2.talk.entries[0].feedback = 'Nice! Try <b>push back</b> instead of "move".';
  doc2.talk.entries[0].feedbackAt = '2026-12-27T18:00:00Z';
  gist.content = JSON.stringify(doc2);
  const patchN = patchBodies.length;
  await T.syncNow();
  ok(T.talk().entries[0].feedback === doc2.talk.entries[0].feedback, 'Gist의 Jenny 피드백을 받아옴');
  ok(patchBodies.length === patchN, '피드백만 받아올 땐 다시 올리지 않음');
  th = els.app.innerHTML;
  click({act:'talkfold',v:'fb'}); th=els.app.innerHTML; ok(/💬 제니 선생님 피드백/.test(th) && th.indexOf('&lt;b&gt;push back&lt;/b&gt;') >= 0 && th.indexOf('<b>push back</b>') < 0, '피드백 표시 (HTML은 글자로만 보임)');
  ok(!/<textarea[^>]*feedback|data-act="fb/.test(th), '피드백은 읽기 전용 (고치는 칸 없음)');
  // Jenny가 Gist에 새 레벨 테스트 기록을 더함 → 최신 기록이 카드 위에, 최근 기록 목록에 2개
  const docL = JSON.parse(gist.content);
  docL.talk.levels.push({ id: 'lv-2027-03-15', date: '2027-03-15', course: '성인 회화', stage: 5, cefr: 'B2+',
    scores: { range: 3, accuracy: 3, fluency: 4, interaction: 3, coherence: 3 }, note: '시제 실수가 줄었어요.', createdAt: 2, updatedAt: 2, by: 'jenny' });
  gist.content = JSON.stringify(docL);
  const patchL = patchBodies.length;
  await T.syncNow();
  ok(T.talk().levels.length === 2 && T.talk().levels.some(l => l.id === 'lv-2027-03-15' && l.by === 'jenny'), 'Gist의 새 레벨 기록을 받아옴 (모르는 필드 유지)');
  ok(patchBodies.length === patchL, '레벨 기록만 받아올 땐 다시 올리지 않음');
  th = els.app.innerHTML;
  const hist = (th.match(/<ul class="lvhist">([\s\S]*?)<\/ul>/) || ['', ''])[1];
  ok(/<b>대화 5단계<\/b> · CEFR <b>B2\+<\/b>/.test(th) && /시제 실수가 줄었어요/.test(th) && /합계 16\/20/.test(th), '카드는 가장 최근 기록(2027-03-15)을 보여 줌');
  ok(hist.split('<li').length - 1 === 2 && hist.indexOf('2027-03-15') < hist.indexOf('2026-12-27') && /class="cur">2027-03-15/.test(hist), '최근 기록: 최신 순 2개, 지금 기록 표시');
  ok(T.talk().entries[0].feedback === doc2.talk.entries[0].feedback, '레벨 받아온 뒤에도 문장·피드백 그대로');
  // 예전 버전 기기가 talk 없이 덮어써도 이 기기가 다시 올림
  const old = JSON.parse(gist.content); delete old.talk; gist.content = JSON.stringify(old);
  await T.syncNow();
  const doc3 = JSON.parse(gist.content);
  ok(doc3.talk && doc3.talk.entries[0].feedback === doc2.talk.entries[0].feedback, '예전 기기가 talk를 빼고 올려도 다음 동기화에서 복구');
  ok(doc3.talk.levels.length === 2 && doc3.version === 5, '복구할 때 레벨 기록 2개도 함께, version 5 그대로');
  // 합치기 규칙
  const L = { entries: [{ id: 'a', text: 'fixed typo', updatedAt: 5, extra: 1 }], att: { '2026-12-01': 1 } };
  const R = { entries: [{ id: 'a', text: 'fixd typo', updatedAt: 3, feedback: 'ok', feedbackAt: 10 }, { id: 'b', text: 'other', updatedAt: 1 }], att: { '2026-12-01': 2, '2026-12-02': 1 } };
  const M = T.mergeTalk(L, R), ma = M.entries.find(x => x.id === 'a');
  ok(ma.text === 'fixed typo' && ma.feedback === 'ok' && ma.extra === 1, '합치기: 최근 문장 + Gist 피드백 + 모르는 필드 유지');
  ok(M.entries.length === 2 && M.att['2026-12-01'] === 2 && M.att['2026-12-02'] === 1, '합치기: 다른 기기 문장 추가, 출석은 큰 값');
  const M2 = T.mergeTalk({ entries: [{ id: 'a', text: 'x', updatedAt: 1, feedback: 'new', feedbackAt: 20 }] }, { entries: [{ id: 'a', text: 'x', updatedAt: 1, feedback: 'old', feedbackAt: 10 }] });
  ok(M2.entries[0].feedback === 'new', '합치기: 더 늦은 피드백이 이김');
  ok(M.levels.length === 0, '합치기: levels 없는 예전 talk도 받음 (빈 목록)');
  const seedA = { id: 'lv-2026-12-27', date: '2026-12-27', updatedAt: 1, note: 'a' };
  ok(T.mergeTalk({ levels: [seedA] }, { levels: [Object.assign({}, seedA)] }).levels.length === 1, '합치기: 같은 id 레벨 기록은 하나로 (기기마다 첫 기록이 겹치지 않음)');
  ok(T.mergeTalk({ levels: [seedA] }, { levels: [Object.assign({}, seedA, { note: 'gist' })] }).levels[0].note === 'gist', '합치기: 레벨 updatedAt 같으면 Gist 쪽');
  ok(T.mergeTalk({ levels: [Object.assign({}, seedA, { updatedAt: 5 })] }, { levels: [Object.assign({}, seedA, { note: 'gist' })] }).levels[0].note === 'a', '합치기: 레벨 updatedAt 늦은 쪽이 이김');
  ok(T.talkSig({ entries: [], att: {}, levels: [{ id: 'a' }] }) !== T.talkSig({ entries: [], att: {}, levels: [] }), '지문에 레벨 기록도 들어감');
  ok(T.talkSig({ entries: [{ id: 'a', b: 1, c: 2 }], att: {} }) === T.talkSig({ att: {}, entries: [{ c: 2, id: 'a', b: 1 }] }), '지문은 키 순서와 상관없음 (쓸데없는 업로드 방지)');
  ok(T.mergeData(doc3.items, {}, doc3.items, {}).items.length === 86, 'mergeData(단어장)는 talk와 무관하게 그대로');
  // 백업
  let exported = null; ctx.Blob = function (p) { exported = JSON.parse(p[0]); };
  T.exportData();
  ok(exported && exported.talk && exported.talk.entries.length === 1 && exported.items.length === 86, '내보내기 파일에 talk 포함');
  const ip = T.importPlan({ items: [], talk: { entries: [{ id: e0.id, text: 'dup' }, { id: 'zz1', date: '2026-12-20', text: 'From another phone.' }], att: { '2026-12-20': 1 } } });
  ok(ip && ip.talkAdd.length === 1 && ip.talkAdd[0].id === 'zz1', '가져오기: 없는 회화 문장만 더할 예정 (있는 문장은 그대로)');
  ok(exported.talk.levels.length === 2, '내보내기 파일에 레벨 기록 2개');
  const ipL = T.importPlan({ items: [], talk: { entries: [], levels: [{ id: 'lv-2026-12-27', note: 'dup' }, { id: 'lv-old', date: '2026-06-01' }] } });
  ok(ipL && ipL.levelAdd.length === 1 && ipL.levelAdd[0].id === 'lv-old', '가져오기: 없는 레벨 기록만 더할 예정');
  // 연습으로 이동 버튼
  click({ act: 'talkpr' });
  ok(T.S.tab === 'practice' && T.S.settings.prMode === 'today', '예습 표현 → 연습 탭 "오늘 공부"');

  console.log('8) 회화 탭 확장: 주제·난이도·시간·제니 선생님·피드백·복습·기록·연속/도장');
  const itemsBefore8 = JSON.stringify(JSON.parse(gist.content).items.map(x => [x.id, x.en, x.ko]));
  // 주제 묶음
  ok(T.TALK_CATS.map(c => c.ko).join(',') === '일상 대화,비즈니스,해외여행,면접·발표,뉴스·시사', '주제 5개: 일상 대화/비즈니스/해외여행/면접·발표/뉴스·시사');
  const allTopics = [].concat(...T.TALK_CATS.map(c => c.topics));
  ok(new Set(allTopics.map(t => t.id)).size === allTopics.length, '모든 주제 id가 서로 다름 (' + allTopics.length + '개)');
  ok(allTopics.every(t => t.ko && t.en && t.scene && t.tasks.length === 3 && t.starters.length === 3), '주제마다 상황·과제 3개·시작 표현 3개');
  ok(T.TALK_CATS[1].topics === T.TALK_TOPICS && T.talkTopicFor('2026-01-05').id === 'meeting', '비즈니스 = 예전 주제 그대로 (기본값)');
  ok(T.TALK_LEVELS.map(l => l.ko).join(',') === '쉬움,보통,어려움', '난이도 3개: 쉬움/보통/어려움');
  const pf0 = T.loadTalkPrefFrom({ cat: 'zz', level: 'yy', mins: 999 });
  ok(pf0.cat === 'business' && pf0.level === 'normal' && pf0.mins === 5, '이상한 설정값은 기본값(비즈니스·보통·5분)');
  click({ tab: 'talk' });
  th = els.app.innerHTML;
  ok(!/tteacher/.test(th) && !/id="talkIn"/.test(th), '선생님 설명칸·내 문장 칸 없음');
  ok(T.TALK_CATS.every(c => th.indexOf('data-act="talkcat" data-v="' + c.id + '"') >= 0), '주제 선택 버튼 5개');
  ok(T.TALK_LEVELS.every(l => th.indexOf('data-act="talklv" data-v="' + l.id + '"') >= 0), '난이도 선택 버튼 3개');
  ok([5,10].every(m => th.indexOf('data-act="talkmin" data-v="' + m + '"') >= 0) && /data-act="talkminother"/.test(th), '시간 선택 5분/10분/기타');
  click({ act: 'talkcat', v: 'travel' });
  th = els.app.innerHTML;
  const tvl = T.talkTopicFor(today, 'travel');
  ok(T.TALK_UI.pref.cat === 'travel' && JSON.parse(storage.be_talk_pref).cat === 'travel', '주제 고르면 이 기기에 저장 (be_talk_pref)');
  ok(th.indexOf('data-v="travel" class="on"') >= 0 && th.indexOf(tvl.scene) >= 0, '고른 주제(해외여행)의 오늘 상황 표시: ' + tvl.ko);
  click({ act: 'talklv', v: 'easy' });
  th = els.app.innerHTML;
  const nTasks = h => ((h.match(/<ol class="ttasks">([\s\S]*?)<\/ol>/) || ['', ''])[1].match(/<li>/g) || []).length;
  ok(nTasks(th) === 1 && /이렇게 시작해 봐/.test(th), '쉬움: 과제 1개 + 시작 표현');
  click({ act: 'talklv', v: 'hard' });
  th = els.app.innerHTML;
  ok(nTasks(th) === 3 && !/이렇게 시작해 봐/.test(th), '어려움: 과제 3개, 시작 표현 숨김');
  click({ act: 'talkmin', v: '14' });
  th = els.app.innerHTML;
  ok(T.TALK_UI.pref.mins === 14 && T.talkGoal('hard',14) === 11 && T.talkGoal('easy', 5) === 2, '시간 기타 14분 저장, 목표 계산');
  // 시간 재기 (글자만 바뀜)
  ok(/14분/.test(th) && /data-act="talktimer">14분 시작</.test(th), '시간 재기: 시작 전 14분 표시');
  click({ act: 'talktimer' });
  th = els.app.innerHTML;
  ok(T.TALK_UI.tEnd > Date.now() && /남은 시간 14:00/.test(th) && /data-act="talktimer">멈추기</.test(th), '시작 → 남은 시간 14:00, 멈추기 버튼');
  click({ act: 'talktimer' });
  ok(T.TALK_UI.tEnd === 0 && /data-act="talktimer">14분 시작</.test(els.app.innerHTML), '멈추기 → 다시 시작 버튼');
  T.TALK_UI.tEnd = Date.now() - 1; T.talkTick();
  ok(T.TALK_UI.tDone && /시간 끝/.test(els.app.innerHTML), '시간이 다 되면 "시간 끝" 안내');
  // 저장: 주제 묶음·난이도·시간이 선택 필드로
  T.TALK_UI.draft = 'Could I have a window seat, please?';
  click({ act: 'talksave' });
  const e8 = T.talk().entries[0];
  ok(e8.cat === 'travel' && e8.level === 'hard' && e8.mins === 14 && e8.topic === tvl.id, '저장한 문장에 cat·level·mins·topic 기록');
  // 연속 불꽃(고정) + 출석 도장 달력
  th = els.app.innerHTML;
  const sn8 = T.talkStreak();
  ok(new RegExp('class="tflame on"><span class="tfi" aria-hidden="true">🔥</span><span><b class="tfn">' + sn8 + '일 연속</b>').test(th), '불꽃 아이콘 + ' + sn8 + '일 연속 (고정 아이콘)');
  const monthAtt = Object.keys(T.talk().att).filter(d => d.slice(0, 7) === today.slice(0, 7) && d <= today).length;
  ok((th.match(/<span class="stamp"/g) || []).length === monthAtt && /출석 도장/.test(th), '이번 달 출석 도장 ' + monthAtt + '개 = 출석한 날 수');
  ok(T.talkBest() >= sn8 && /최고 \d+일/.test(th), '최고 연속 기록 표시 (' + T.talkBest() + '일)');
  ok(!/@keyframes|animation\s*:/.test(html) && !/\.(tflame|tfi|stamp)[^{]*\{[^}]*(animation|transition)/.test(html), '불꽃·도장에 움직이는 효과 없음');
  // 최근 피드백 + 고친 문장 + 지우기
  const p1 = { id: 'p1', date: yest, topic: 't-hotel', cat: 'travel', level: 'easy', mins: 5, text: 'I want change room.', createdAt: Date.now() - 864e5, updatedAt: Date.now() - 864e5,
    feedback: 'Good try! "want to" + 동사.', corrected: 'I would like to change my room.', feedbackAt: '2027-01-01T00:00:00Z' };
  T.talk().entries.push(p1);
  click({ tab: 'talk' });
  th = els.app.innerHTML;
  const fbSec = th;
  ok(T.talkFbList().map(e => e.id).join(',') === 'p1,' + e0.id && fbSec.indexOf('Good try!') >= 0 && fbSec.indexOf('push back') > fbSec.indexOf('Good try!'), '최근 피드백: 최신 피드백 먼저 (p1 → e0)');
  ok(/고친 문장 보기 ▾/.test(fbSec), '고친 문장은 접혀 있음');
  click({ act: 'talkfbopen', id: 'p1' });
  th = els.app.innerHTML;
  ok(/<b>고친 문장<\/b> I would like to change my room\./.test(th) && /<b>내 문장<\/b> I want change room\./.test(th) && /고친 문장 접기 ▴/.test(th), '펼치면 내 문장 + 고친 문장 (🔊 포함)');
  click({ act: 'talkfbopen', id: e0.id });
  ok(/고친 문장이 따로 없어요/.test(els.app.innerHTML), '고친 문장 없는 피드백은 안내');
  click({ act: 'talkfbdel', id: 'p1' });
  ok(T.TALK_UI.delArm === 'p1' && /한 번 더 누르면 지워져요/.test(els.app.innerHTML) && !T.talk().entries.find(e => e.id === 'p1').fbHidden, '지우기 1번: 확인 상태만 (아직 안 지움)');
  click({ act: 'talkfbdel', id: 'p1' });
  const p1n = T.talk().entries.find(e => e.id === 'p1');
  ok(p1n && p1n.fbHidden === true && !T.talkFbList().some(e => e.id === 'p1'), '지우기 2번: 최근 피드백 목록에서 빠짐');
  th = els.app.innerHTML;
  const histSec = (th.match(/🗂 대화 기록([\s\S]*?)<\/section>/) || ['', ''])[1];
  ok(histSec.indexOf('I want change room.') >= 0 && histSec.indexOf('해외여행 · 호텔 · 쉬움 · 5분') >= 0, '대화 기록에는 그대로 남음 (묶음·주제·난이도·시간 표시)');
  ok(histSec.indexOf('Could I have a window seat') >= 0, '대화 기록에 오늘 문장도 포함');
  // 복습 문장: 3번 따라 말하면 빠짐
  ok(T.talkReviewList().map(e => e.id).join(',') === 'p1', '복습 문장: 고친 문장이 있는 것만 (p1)');
  click({act:'talkfold',v:'rev'}); th = els.app.innerHTML;
  ok(/🔁 복습 문장/.test(th) && /따라 말했어요 \(0\/3\)/.test(th), '복습 목록 표시 (0/3)');
  click({ act: 'talksay', id: 'p1' });
  click({ act: 'talksay', id: 'p1' });
  ok(T.talkReviewList().length === 1 && /따라 말했어요 \(2\/3\)/.test(els.app.innerHTML), '2번 말하면 아직 남음 (2/3)');
  click({ act: 'talksay', id: 'p1' });
  ok(T.talkReviewList().length === 0 && T.talk().entries.find(e => e.id === 'p1').said === 3 && /복습 목록에서 뺐어요/.test(els.app.innerHTML), '3번 말하면 복습 목록에서 빠짐');
  // Gist: 선택 필드만, 최상위 키·version·단어장 그대로, 설정(be_talk_pref)은 안 올라감
  await T.syncNow();
  const doc8 = JSON.parse(gist.content), g1 = doc8.talk.entries.find(e => e.id === 'p1'), g8 = doc8.talk.entries.find(e => e.id === e8.id);
  ok(T.SY.state === 'ok' && doc8.version === 5 && Object.keys(doc8).sort().join(',') === 'app,days,deleted,items,talk,updatedAt,version', 'Gist: version 5, 최상위 키 그대로');
  ok(Object.keys(doc8.talk).sort().join(',') === 'att,entries,levels' && gist.content.indexOf('be_talk_pref') < 0, 'Gist talk 모양 그대로 (설정은 안 올라감)');
  ok(g1 && g1.said === 3 && g1.fbHidden === true && g1.corrected === p1.corrected && g8 && g8.cat === 'travel' && g8.mins === 14, 'Gist 문장에 선택 필드(said·fbHidden·corrected·cat·mins) 올라감');
  ok(JSON.stringify(doc8.items.map(x => [x.id, x.en, x.ko])) === itemsBefore8, 'Gist 단어장 항목 그대로');
  // 합치기: 따라 말하기 큰 값, 지우기는 한쪽만 해도, 고친 문장은 피드백과 같이
  const Mx = T.mergeTalk({ entries: [{ id: 'q', text: 'a', updatedAt: 9, said: 1 }] }, { entries: [{ id: 'q', text: 'a', updatedAt: 1, said: 2, fbHidden: true, feedback: 'f', corrected: 'c', feedbackAt: 5 }] }).entries[0];
  ok(Mx.said === 2 && Mx.fbHidden === true && Mx.corrected === 'c' && Mx.feedback === 'f', '합치기: said 큰 값 · fbHidden 유지 · 고친 문장은 피드백과 같이');
  const My = T.mergeTalk({ entries: [{ id: 'q', text: 'a', updatedAt: 1 }] }, { entries: [{ id: 'q', text: 'a', updatedAt: 1, corrected: 'only c' }] }).entries[0];
  ok(My.corrected === 'only c', '합치기: 피드백 글 없이 고친 문장만 있어도 받아옴');
  const Mz = T.mergeTalk({ entries: [{ id: 'q', text: 'a', updatedAt: 1 }] }, { entries: [{ id: 'q', text: 'a', updatedAt: 1 }] }).entries[0];
  ok(!('said' in Mz) && !('fbHidden' in Mz) && !('corrected' in Mz), '합치기: 없던 선택 필드를 새로 만들지 않음');
  // 예전 기록(cat·level·mins 없음)도 그대로 보임
  // (e0은 새 버전 talkSave로 저장돼 cat이 있으므로, 예전 모양 문장을 따로 넣어 확인)
  const oldE = { id: 'old1', date: '2026-11-30', topic: 'meeting', text: 'We need to discuss the budget.\nCan we meet tomorrow?', createdAt: 1, updatedAt: 1 };
  T.talk().entries.push(oldE);
  click({ tab: 'talk' });
  th = els.app.innerHTML;
  const oldSec = (th.match(/🗂 대화 기록([\s\S]*?)<\/section>/) || ['', ''])[1];
  const oldLi = (oldSec.match(/<li class="tentry"><p class="meta">2026-11-30[^<]*<\/p>[\s\S]*?<\/li>/) || [''])[0];
  ok(!('cat' in oldE) && !('level' in oldE) && !('mins' in oldE) && oldLi.indexOf('We need to discuss the budget.') >= 0 && !/undefined|NaN/.test(oldLi), '예전 문장(선택 필드 없음)도 그대로 보임');

  console.log('9) 일기 탭: 한 줄 일기·사진(이 기기만)·빨간 펜 첨삭·복습 체크·다시 쓰기·도장');
  const docBefore9 = JSON.parse(gist.content);
  const items9 = JSON.stringify(docBefore9.items.map(x => [x.id, x.en, x.ko]));
  const talk9 = T.talkSig(T.talk()); // (8절 끝에 넣은 예전 문장은 아직 안 올라가서 이 기기 쪽과 비교)
  ok(/data-tab="diary">일기</.test(html), '아래 탭에 "일기" 버튼');
  ok(!/@keyframes|animation\s*:/.test(html) && !/\.(redpen|rpdel|rpins|rpfb|dyw|dyq|dyphoto|dythumb)[^{]*\{[^}]*(animation|transition)/.test(html), '일기 탭에 움직이는 효과 없음');
  ok(!/AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|sk-[0-9A-Za-z]{20,}/.test(html), '사이트에 API 키·토큰 글자 없음');
  // 오늘의 질문 로테이션
  ok(new Set(T.DIARY_QS.map(q => q.id)).size === T.DIARY_QS.length && T.DIARY_QS.every(q => q.en && q.ko), '질문 id가 서로 다르고 영어·한국어 있음 (' + T.DIARY_QS.length + '개)');
  ok(T.diaryQFor('2026-01-05').id === 'q01' && T.diaryQFor('2026-01-06').id === 'q02' && T.diaryQFor('2026-01-04').id === T.DIARY_QS[T.DIARY_QS.length - 1].id, '질문이 날마다 돌아감 (기준일 q01, 전날은 마지막)');
  // 첫 화면
  click({ tab: 'diary' });
  let dh = els.app.innerHTML;
  const q9 = T.diaryQFor(today);
  ok(T.S.tab === 'diary' && /Daniel의 영어 일기/.test(dh) && /오늘의 질문/.test(dh) && dh.indexOf(q9.en) >= 0, '일기 화면: 오늘의 질문 (' + q9.id + ')');
  ok(/id="dyIn"/.test(dh) && dh.indexOf('id="dyDate" type="date" max="' + today + '" value="' + today + '"') >= 0, '입력칸 + 날짜(기본 오늘, 오늘 이후 막음)');
  ok(/<label class="btn dyup" for="dyPhoto">📷 사진으로 올리기<small>/.test(dh) && /사진은 이 기기에만 저장돼요/.test(dh), '사진으로 올리기(큰 버튼) + 이 기기에만 안내');
  ok(/<textarea id="dyIn" rows="4"/.test(dh) && /placeholder="Write 3–4 lines in English\. \(영어로 3~4줄\)&#10;1\) /.test(dh) && /Ctrl\+Enter/.test(dh), '입력칸 4줄 + 3~4줄 안내 placeholder + 저장 단축키 안내');
  ok(dh.indexOf('class="btn dyup"') < dh.indexOf('id="dyIn"'), '사진 올리기 버튼이 입력칸보다 위 (주로 쓰는 방법)');
  ok(/🗓 일기 도장/.test(dh) && /class="tflame"><span class="tfi" aria-hidden="true">🔥<\/span><span><b class="tfn">0일 연속<\/b>/.test(dh), '불꽃(고정 아이콘) 0일 연속, 아직 회색');
  ok(/다시 쓰기 미션/.test(dh) && /틀린 표현 복습/.test(dh) && /약점 리포트/.test(dh) && /준비 중/.test(dh) && /🗂 일기 아카이브/.test(dh), '미션·복습·약점 리포트(준비 중)·아카이브 카드');
  ok(document.body.style.paddingBottom === (68 + 16) + 'px', '일기 탭에는 아래 버튼 바 없음');
  // 저장
  T.DIARY_UI.draft = '   ';
  click({ act: 'diarysave' });
  ok(T.diary().entries.length === 0 && /손글씨 사진을 올리거나, 일기를 3~4줄 써 주세요/.test(els.app.innerHTML), '사진도 글도 없으면 저장 안 함 (사진 올리기/글 쓰기 안내)');
  ok(/✍ 직접 쓰기 <span class="hint">\(3~4줄 · 안 써도 사진만으로 저장돼요\)<\/span>/.test(els.app.innerHTML), '직접 쓰기 라벨: 안 써도 사진만으로 저장된다는 안내');
  listeners.keydown.forEach(f => f({ key: 'Enter', target: { id: 'dyIn', value: 'I go to office  early\nand drinked coffee.', tagName: 'TEXTAREA' }, preventDefault() {} }));
  ok(T.diary().entries.length === 0, 'Enter만 누르면 저장 안 함 (줄바꿈)');
  listeners.keydown.forEach(f => f({ key: 'Enter', ctrlKey: true, target: { id: 'dyIn', value: 'I go to office  early\n\n and drinked coffee.', tagName: 'TEXTAREA' }, preventDefault() {} }));
  const d0 = T.diary().entries[0];
  ok(T.diary().entries.length === 1 && d0.id === 'dy-' + today && d0.date === today && d0.text === 'I go to office early\nand drinked coffee.' && d0.qid === q9.id, 'Ctrl+Enter로 저장: 날짜 id·질문 id, 줄바꿈 유지·빈 줄·겹친 칸 정리');
  ok(JSON.parse(storage.be_diary_v1).entries.length === 1 && storage.be_diary_draft === 'null', '이 기기(be_diary_v1)에 저장, 쓰던 글 비움');
  dh = els.app.innerHTML;
  ok(T.diaryStreak() === 1 && /class="tflame on"><span class="tfi" aria-hidden="true">🔥<\/span><span><b class="tfn">1일 연속<\/b>/.test(dh) && /✓ 오늘 일기/.test(dh), '저장하면 1일 연속, 불꽃 켜짐');
  ok((dh.match(/<span class="stamp" aria-hidden="true">일기<\/span>/g) || []).length === 1, '달력에 "일기" 도장 1개');
  ok(/아직 첨삭 전이에요/.test(dh) && /<button id="dySave" data-act="diarysave" disabled>✓ 저장됨<\/button>/.test(dh) && /이미 저장됐어요\. 고칠 내용이 있을 때만 다시 저장해 주세요\./.test(dh) && !/고쳐서 저장/.test(dh), '첨삭 전 안내 + "✓ 저장됨" 비활성 버튼 + 이미 저장됐다는 안내');
  // 같은 날 고치기 (같은 id, updatedAt만 늘어남)
  const u0 = d0.updatedAt;
  await new Promise(r => setTimeout(r, 5));
  T.DIARY_UI.draft = 'I go to office early\nand drinked coffee.';
  click({ act: 'diarysave' });
  ok(/이미 저장됐어요/.test(els.app.innerHTML) && T.diary().entries[0].updatedAt === u0, '같은 글이면 그대로 (이미 저장됐어요 안내)');
  // 다른 날짜
  listeners.change.forEach(f => f({ target: { id: 'dyDate', value: T.dayStr(1), dataset: {} } }));
  ok(T.DIARY_UI.date === today && /오늘이나 그 전 날짜/.test(els.app.innerHTML), '미래 날짜는 고를 수 없음');
  listeners.change.forEach(f => f({ target: { id: 'dyDate', value: yest, dataset: {} } }));
  ok(T.DIARY_UI.date === yest && T.DIARY_UI.draft === '' && /data-act="dytoday"/.test(els.app.innerHTML) && els.app.innerHTML.indexOf(T.diaryQFor(yest).en) >= 0, '어제로 바꾸면 빈 칸 + 어제 질문 + "오늘로" 버튼');
  T.DIARY_UI.draft = 'Yesterday I make a mistake in the report.';
  click({ act: 'diarysave' });
  ok(T.diary().entries.length === 2 && T.diary().entries[0].date === today && T.diary().entries[1].id === 'dy-' + yest && T.diaryStreak() === 2, '어제 일기 저장 → 2일 연속, 최신 날짜 순');
  click({ act: 'dytoday' });
  ok(T.DIARY_UI.date === today && T.DIARY_UI.draft === d0.text, '"오늘로" 누르면 오늘 일기 글을 다시 보여 줌');
  // 사진: 이 기기에만 (테스트 환경엔 IndexedDB가 없어 localStorage로)
  await T.phPut(today, 'data:image/jpeg;base64,AAAA');
  click({ tab: 'diary' });
  ok(JSON.parse(storage.be_diary_photo_v1)[today] === 'data:image/jpeg;base64,AAAA' && /<img src="data:image\/jpeg;base64,AAAA"/.test(els.app.innerHTML) && /사진 빼기/.test(els.app.innerHTML), '사진 저장(이 기기) + 화면에 보임');
  // Gist
  const patch9 = patchBodies.length;
  await T.syncNow();
  const g9 = JSON.parse(gist.content);
  ok(T.SY.state === 'ok' && patchBodies.length === patch9 + 1 && g9.version === 5 && g9.app === 'biz-english', '동기화: version 5 그대로, 일기 올림');
  ok(Object.keys(g9).sort().join(',') === 'app,days,deleted,diary,items,talk,updatedAt,version' && Object.keys(g9.diary).join(',') === 'entries', 'Gist 최상위 키: 기존 + diary(선택)만');
  ok(g9.diary.entries.length === 2 && g9.diary.entries.some(e => e.id === 'dy-' + today && e.text === d0.text), 'Gist diary에 일기 2개');
  ok(gist.content.indexOf('data:image') < 0 && gist.content.indexOf('be_diary') < 0, '사진·쓰던 글은 Gist에 안 올라감');
  ok(JSON.stringify(g9.items.map(x => [x.id, x.en, x.ko])) === items9 && T.talkSig(g9.talk) === talk9, '단어장·회화 데이터는 그대로');
  // Jenny가 Gist에 첨삭을 적음 (오늘: 고친 문장만 → 자동 비교, 어제: wrong 목록 직접)
  const gj = JSON.parse(gist.content);
  const jt = gj.diary.entries.find(e => e.id === 'dy-' + today), jy = gj.diary.entries.find(e => e.id === 'dy-' + yest);
  jt.correction = 'I went to the office early and drank coffee.'; jt.feedback = 'Past tense! <b>went</b>'; jt.feedbackAt = '2027-01-02T00:00:00Z';
  jy.correction = 'Yesterday I made a mistake in the report.'; jy.feedbackAt = '2027-01-01T00:00:00Z';
  jy.wrong = [{ from: 'make a mistake', to: 'made a mistake', note: '과거 시제' }];
  gist.content = JSON.stringify(gj);
  const patchJ = patchBodies.length;
  await T.syncNow();
  ok(T.diary().entries.find(e => e.id === 'dy-' + today).correction === jt.correction && patchBodies.length === patchJ, 'Gist의 첨삭을 받아옴 (받기만 할 땐 다시 안 올림)');
  dh = els.app.innerHTML;
  ok(/✍ 제니 선생님 첨삭/.test(dh) && /<del class="rpdel">go<\/del>/.test(dh) && /<ins class="rpins">went<\/ins>/.test(dh) && /<ins class="rpins">the<\/ins>/.test(dh) && /<del class="rpdel">drinked<\/del>/.test(dh), '빨간 펜: 지운 낱말 줄 긋기, 더한 낱말 빨간 글씨');
  ok(dh.indexOf('&lt;b&gt;went&lt;/b&gt;') >= 0 && dh.indexOf('<b>went</b>') < 0 && /<b>고친 문장<\/b> I went to the office early and drank coffee\./.test(dh), '고친 문장 + 한마디 (HTML은 글자로만)');
  ok(!/id="dyIn"/.test(dh) && /첨삭을 받은 일기라 글은 고정돼요/.test(dh), '첨삭 받은 일기는 글 고정 (첨삭 칸 고치는 입력 없음)');
  ok(!/data-act="(dycorr|dyfb)/.test(dh) && !/<textarea[^>]*correction/.test(dh), '첨삭(correction·feedback)은 읽기 전용');
  T.DIARY_UI.draft = 'changed'; click({ act: 'diarysave' });
  ok(T.diary().entries.find(e => e.id === 'dy-' + today).text === d0.text, '첨삭 받은 일기는 저장으로도 안 바뀜');
  ok(JSON.stringify(T.dyChanges(d0.text, jt.correction)) === JSON.stringify([{ from: 'go', to: 'went' }, { from: '', to: 'the' }, { from: 'drinked', to: 'drank' }]), '자동 비교: go→went, (빠짐)→the, drinked→drank');
  // 복습 체크리스트
  let wl9 = T.diaryWrongAll();
  ok(wl9.length === 4 && wl9.filter(x => !x.done).length === 4 && wl9[0].e.id === 'dy-' + today && wl9[3].w.from === 'make a mistake' && wl9[3].w.note === '과거 시제', '틀린 표현 4개 (Jenny wrong 목록이 있으면 그것을 씀, 최신 첨삭 먼저)');
  ok(/틀린 표현 복습 <span class="tbadge">4<\/span>/.test(dh) && (dh.match(/type="checkbox" data-act="dyrev"/g) || []).length === 4 && /\(빠짐\)/.test(dh), '체크리스트 4칸, 빠진 낱말은 (빠짐)');
  click({ act: 'dyrev', id: 'dy-' + today, k: wl9[0].k });
  wl9 = T.diaryWrongAll();
  ok(wl9.filter(x => x.done).length === 1 && /틀린 표현 복습 <span class="tbadge">3<\/span>/.test(els.app.innerHTML) && /복습한 표현 1개 보기/.test(els.app.innerHTML), '체크하면 복습 완료로 빠짐 (남은 3)');
  click({ act: 'dyrevdone' });
  ok(/복습한 표현 숨기기/.test(els.app.innerHTML) && / checked>/.test(els.app.innerHTML), '복습한 표현 펼쳐 보기 (체크됨)');
  click({ act: 'dyrev', id: 'dy-' + today, k: wl9.find(x => x.done).k });
  ok(T.diaryWrongAll().every(x => !x.done) && T.diary().entries[0].reviewed[wl9.find(x => x.e.id === 'dy-' + today).k] !== undefined, '체크 풀기도 됨 (기록은 on:false로 남음)');
  click({ act: 'dyrev', id: 'dy-' + today, k: wl9[0].k });
  // 다시 쓰기 미션
  ok(T.diaryRwList().map(e => e.id).join(',') === 'dy-' + today + ',dy-' + yest, '미션: 첨삭 받은 일기 2개 (최신 첨삭 먼저)');
  dh = els.app.innerHTML;
  ok(/다시 쓰기 미션 <span class="tbadge">2<\/span>/.test(dh) && /id="dyRw"/.test(dh) && /고친 문장 보기 ▾/.test(dh), '미션 카드: 입력칸, 고친 문장은 숨김');
  T.DIARY_UI.rw = 'I went to office early and drank coffee.';
  click({ act: 'dyrw', id: 'dy-' + today });
  dh = els.app.innerHTML;
  const rwCard = (dh.match(/✏ 다시 쓰기 미션([\s\S]*?)<\/section>/) || ['', ''])[1];
  ok(!T.diary().entries[0].rewriteOk && T.DIARY_UI.rwFail === 'I went to office early and drank coffee.' && /조금 달라요/.test(rwCard) && /<ins class="rpins">the<\/ins>/.test(rwCard), '틀리면 미션 카드에 빨간 펜으로 다른 곳 표시');
  click({ act: 'dyrwshow' });
  ok(/고친 문장 숨기기/.test(els.app.innerHTML), '고친 문장 보기 펼침');
  T.DIARY_UI.rw = 'i went to the office early and drank coffee';
  click({ act: 'dyrw', id: 'dy-' + today });
  const dt9 = T.diary().entries.find(e => e.id === 'dy-' + today);
  ok(dt9.rewriteOk === true && dt9.rewrite === 'i went to the office early and drank coffee' && dt9.rewriteAt > 0 && /미션 완료/.test(els.app.innerHTML), '맞게 쓰면 미션 완료 (대소문자·문장부호는 봐줌)');
  ok(T.diaryRwList().length === 1 && T.diaryRwList()[0].id === 'dy-' + yest, '완료한 미션은 빠짐 (남은 1)');
  // 약점 리포트 자리 + 기록
  dh = els.app.innerHTML;
  ok(/약점 리포트 <span class="duetag new">준비 중<\/span>/.test(dh) && /지금까지 모인 틀린 표현: 4개/.test(dh), '약점 리포트: 준비 중 + 모인 표현 수');
  click({ act: 'dyopen', id: 'dy-' + today });
  const hs9 = (els.app.innerHTML.match(/🗂 일기 아카이브([\s\S]*?)<\/section>/) || ['', ''])[1];
  ok(hs9.indexOf(yest) >= 0 && hs9.indexOf('<del class="rpdel">') >= 0 && /✏ 미션 완료/.test(hs9) && !/<img/.test(hs9) && !/dythumb/.test(hs9), '일기 아카이브(펼침): 날짜·빨간 펜·미션 완료 표시, 사진은 안 보임(글만)');
  click({ act: 'dyopen', id: 'dy-' + today });
  // Gist: 앱이 쓴 선택 필드(reviewed·rewrite)만 올라감, 첨삭은 그대로
  await T.syncNow();
  const g9b = JSON.parse(gist.content), gt = g9b.diary.entries.find(e => e.id === 'dy-' + today);
  ok(gt.rewriteOk === true && gt.reviewed && Object.keys(gt.reviewed).length === 1 && gt.correction === jt.correction && gt.feedback === jt.feedback && g9b.version === 5, 'Gist: 복습 체크·다시 쓰기 올라감, 첨삭 그대로, version 5');
  ok(gist.content.indexOf('data:image') < 0, '사진은 여전히 Gist에 없음');
  // 합치기 규칙
  const A = { entries: [{ id: 'x', date: '2026-12-01', text: 'new text', updatedAt: 9, reviewed: { k1: { on: true, at: 5 } } }] };
  const B = { entries: [{ id: 'x', date: '2026-12-01', text: 'old', updatedAt: 1, correction: 'c', feedback: 'f', feedbackAt: 3, wrong: [], reviewed: { k1: { on: false, at: 7 }, k2: { on: true, at: 1 } }, rewriteOk: true, rewrite: 'c', rewriteAt: 4 },
    { id: 'y', date: '2026-12-02', text: 'other', updatedAt: 1 }] };
  const MD = T.mergeDiary(A, B), mx = MD.entries.find(e => e.id === 'x');
  ok(mx.text === 'new text' && mx.correction === 'c' && mx.feedback === 'f' && Array.isArray(mx.wrong), '합치기: 글은 최근 것, 첨삭은 Gist 쪽 그대로');
  ok(mx.reviewed.k1.on === false && mx.reviewed.k2.on === true && mx.rewriteOk === true && mx.rewrite === 'c', '합치기: 복습 체크는 나중에 누른 쪽, 다시 쓰기 성공 유지');
  ok(MD.entries.length === 2 && MD.entries[0].id === 'y', '합치기: 다른 기기 일기 추가, 최신 날짜 먼저');
  const MD2 = T.mergeDiary({ entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1, feedback: 'new', feedbackAt: 20 }] }, { entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1, feedback: 'old', feedbackAt: 10 }] });
  ok(MD2.entries[0].feedback === 'new', '합치기: 더 늦은 첨삭이 이김');
  const MD3 = T.mergeDiary({ entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1 }] }, { entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1 }] }).entries[0];
  ok(!('reviewed' in MD3) && !('rewriteOk' in MD3) && !('correction' in MD3) && !('rewrite' in MD3), '합치기: 없던 선택 필드를 새로 만들지 않음');
  ok(T.mergeDiary(null, { entries: [{ id: 'bad' }, { id: 'z', date: 'x' }, 5] }).entries.length === 0, '모양이 이상한 일기는 무시');
  ok(T.diarySig({ entries: [{ id: 'a', b: 1 }, { id: 'b' }].map(e => Object.assign({ date: '2026-12-01' }, e)) }) === T.diarySig({ entries: [{ id: 'b', date: '2026-12-01' }, { b: 1, date: '2026-12-01', id: 'a' }] }), '지문은 순서와 상관없음');
  // 예전 기기가 diary 없이 덮어써도 다시 올림
  const oldD = JSON.parse(gist.content); delete oldD.diary; gist.content = JSON.stringify(oldD);
  await T.syncNow();
  const g9c = JSON.parse(gist.content);
  ok(g9c.diary && g9c.diary.entries.length === 2 && g9c.diary.entries.find(e => e.id === 'dy-' + today).correction === jt.correction && g9c.version === 5, '예전 기기가 diary를 빼고 올려도 다음 동기화에서 복구');
  // 백업
  let exp9 = null; ctx.Blob = function (p) { exp9 = JSON.parse(p[0]); };
  T.exportData();
  ok(exp9 && exp9.diary && exp9.diary.entries.length === 2 && JSON.stringify(exp9).indexOf('data:image') < 0 && exp9.talk && exp9.items.length === 86, '내보내기: diary 포함, 사진은 빠짐, 단어장·회화 그대로');
  const ip9 = T.importPlan({ items: [], diary: { entries: [{ id: 'dy-' + today, date: today, text: 'dup' }, { id: 'dy-2026-10-01', date: '2026-10-01', text: 'Old diary.' }, { id: 'dy-bad', date: 'nope', text: 'x' }] } });
  ok(ip9 && ip9.diaryAdd.length === 1 && ip9.diaryAdd[0].id === 'dy-2026-10-01', '가져오기: 없는 날짜 일기만 더할 예정 (있는 일기는 그대로)');
  // 사진 빼기
  await T.phPut(today, '');
  ok(!JSON.parse(storage.be_diary_photo_v1)[today] && !T.PH.map[today], '사진 빼기');

  console.log('10) 일기 탭 개선: 3~4줄 입력·사진 올리기 강조·아카이브(목록·검색·펼치기)·1줄 요약');
  const items10 = JSON.stringify(JSON.parse(gist.content).items.map(x => [x.id, x.en, x.ko]));
  // 3~4줄 저장 (줄바꿈 유지)
  const d3 = T.dayStr(-3);
  listeners.change.forEach(f => f({ target: { id: 'dyDate', value: d3, dataset: {} } }));
  T.DIARY_UI.draft = 'Today was a long day.  I had three meetings!\n\nThe budget meeting was hard.\nTomorrow I will rest.\n';
  click({ act: 'diarysave' });
  const e3 = T.diary().entries.find(e => e.id === 'dy-' + d3);
  ok(e3 && e3.text === 'Today was a long day. I had three meetings!\nThe budget meeting was hard.\nTomorrow I will rest.', '3~4줄 일기 저장: 줄바꿈 유지, 빈 줄·겹친 칸 정리');
  ok(!('summary' in e3) && !('title' in e3), '앱은 summary·title을 쓰지 않음 (Jenny만)');
  ok(T.dyClean('a\r\n  b   c \n\n') === 'a\nb c', 'dyClean: CRLF·빈 줄·겹친 칸');
  // 1줄 요약: 자동 (첫 문장)
  ok(T.dyAutoSum(e3.text) === 'Today was a long day.', '자동 요약 = 첫 문장');
  ok(T.dyAutoSum('no period here and it just keeps going on and on without stopping at all for a very long while yes') .length === 80 && /…$/.test(T.dyAutoSum('no period here and it just keeps going on and on without stopping at all for a very long while yes')), '마침표 없는 긴 글은 80자로 자름');
  ok(T.dyAutoSum('') === '' && T.dyAutoSum('Wow! Great day.') === 'Wow!', '빈 글은 빈 요약, 느낌표도 문장 끝');
  ok(T.dySummary({ text: 'A. B.', summary: '  Jenny 요약  ' }).t === 'Jenny 요약' && !T.dySummary({ text: 'A. B.', summary: 'x' }).auto, 'summary가 있으면 그것 (자동 아님)');
  ok(T.dySummary({ text: 'First one. Second.', summary: '' }).t === 'First one.' && T.dySummary({ text: 'First one. Second.', summary: '' }).auto, 'summary가 비었으면 첫 문장');
  // 아카이브: 기본으로 펼쳐짐, 최신순, 제목 밑 1줄 요약
  click({ tab: 'diary' });
  let ah = (els.app.innerHTML.match(/🗂 일기 아카이브([\s\S]*?)<\/section>/) || ['', ''])[1];
  const rows = ah.match(/<li class="dyarc[^"]*">/g) || [];
  const arcDates = T.diaryArcAll().map(x => x.date);
  ok(rows.length === 3 && arcDates.join(',') === [today, yest, d3].join(','), '아카이브: 3개, 날짜 최신순 (' + arcDates.join(',') + ')');
  ok(/id="dyQ" type="search"/.test(ah) && /검색: 요약·제목·기분·본문/.test(ah), '아카이브 검색 입력칸');
  const r3 = (ah.match(new RegExp('<li class="dyarc"><button class="dyarcbtn" data-act="dyopen" data-id="dy-' + d3 + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(r3.indexOf('aria-expanded="false"><span class="dysum">Today was a long day.</span><span class="dyarct"><b>' + d3 + '</b> · ' + T.diaryQFor(d3).en.replace(/'/g, '&#39;') + '</span>') >= 0, '1줄 요약(첫 문장)이 맨 위, 그 밑에 날짜·제목(질문)');
  ok(/첨삭 전/.test(r3) && !/class="dyarcbody"/.test(r3) && /펼치기 ▾/.test(r3), '접힌 항목: 첨삭 전 표시, 본문은 숨김');
  // 펼쳐 보기: 본문·첨삭·사진 유무
  click({ act: 'dyopen', id: 'dy-' + d3 });
  ah = els.app.innerHTML;
  const r3o = (ah.match(new RegExp('<li class="dyarc open">[\\s\\S]*?</li>')) || [''])[0];
  ok(r3o.indexOf('Today was a long day. I had three meetings!\nThe budget meeting was hard.') >= 0 && /아직 첨삭 전이에요/.test(r3o) && !/📷 사진/.test(r3o) && !/<img/.test(r3o) && /접기 ▴/.test(r3o) && r3o.indexOf('data-act="dygo" data-v="' + d3 + '"') >= 0,'펼치면 본문(줄바꿈 그대로)·첨삭 상태·"이 날짜 일기 열기" (사진 표시 없음)');
  click({ act: 'dyopen', id: 'dy-' + d3 });
  ok(!/<li class="dyarc open">/.test(els.app.innerHTML), '다시 누르면 접힘');
  // Jenny가 Gist에 1줄 요약을 넣음 → 받아오고(merge 보존), 아카이브에 보임
  await T.syncNow();
  const gs = JSON.parse(gist.content);
  gs.diary.entries.find(e => e.id === 'dy-' + yest).summary = 'Report mistake — past tense practice';
  gs.diary.entries.find(e => e.id === 'dy-' + d3).title = 'Busy Monday';
  gist.content = JSON.stringify(gs);
  const patchS = patchBodies.length;
  await T.syncNow();
  ok(T.diary().entries.find(e => e.id === 'dy-' + yest).summary === 'Report mistake — past tense practice' && T.diary().entries.find(e => e.id === 'dy-' + d3).title === 'Busy Monday', 'Gist의 summary·title 받아옴');
  ok(patchBodies.length === patchS, '요약만 받아올 땐 다시 올리지 않음');
  ah = els.app.innerHTML;
  ok(/<span class="dysum">Report mistake — past tense practice <i>· 요약<\/i><\/span>/.test(ah) && ah.indexOf('<b>' + d3 + '</b> · Busy Monday</span>') >= 0, '아카이브: Jenny 요약(· 요약 표시)·제목 보임');
  // 이 기기에서 글을 고쳐도(updatedAt이 더 늦어도) 요약은 남음
  const ey = T.diary().entries.find(e => e.id === 'dy-' + d3);
  listeners.change.forEach(f => f({ target: { id: 'dyDate', value: d3, dataset: {} } }));
  T.DIARY_UI.draft = ey.text + '\nI went to bed early.';
  click({ act: 'diarysave' });
  await T.syncNow();
  const g10 = JSON.parse(gist.content), g10y = g10.diary.entries.find(e => e.id === 'dy-' + d3);
  ok(g10y.text.split('\n').length === 4 && g10y.title === 'Busy Monday' && g10.diary.entries.find(e => e.id === 'dy-' + yest).summary === 'Report mistake — past tense practice', '글을 고친 뒤 동기화해도 Gist의 요약·제목 보존, 4줄 올라감');
  ok(g10.version === 5 && Object.keys(g10).sort().join(',') === 'app,days,deleted,diary,items,talk,updatedAt,version' && JSON.stringify(g10.items.map(x => [x.id, x.en, x.ko])) === items10, 'Gist: version 5·최상위 키·단어장 그대로');
  // 합치기 규칙
  const S1 = T.mergeDiary({ entries: [{ id: 'x', date: '2026-12-01', text: 'new', updatedAt: 9 }] }, { entries: [{ id: 'x', date: '2026-12-01', text: 'old', updatedAt: 1, summary: 'S', title: 'T' }] }).entries[0];
  ok(S1.text === 'new' && S1.summary === 'S' && S1.title === 'T', '합치기: 글은 최근 것, 요약·제목은 Gist 쪽 보존');
  const S2 = T.mergeDiary({ entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1, summary: 'local' }] }, { entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 5 }] }).entries[0];
  ok(S2.summary === 'local', '합치기: Gist 쪽에 요약이 없으면 이 기기 요약을 지킴 (예전 기기가 덮어써도)');
  const S3 = T.mergeDiary({ entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1, summary: 'old' }] }, { entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1, summary: '' }] }).entries[0];
  ok(S3.summary === '' && T.dySummary(S3).auto, '합치기: Gist에서 summary를 ""로 비우면 지워지고 첫 문장 자동 요약');
  ok(!('summary' in T.mergeDiary({ entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1 }] }, { entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 2 }] }).entries[0]), '합치기: 없던 summary를 새로 만들지 않음');
  // 검색 (제목·요약·본문, 대소문자 무시, 여러 낱말은 모두)
  const srch = q => { listeners.input.forEach(f => f({ target: { id: 'dyQ', value: q, dataset: {} } })); return T.diaryArcFiltered().map(x => x.date); };
  ok(srch('DRINKED').join(',') === today, '본문 검색 (대소문자 무시)');
  ok(srch('past tense').join(',') === yest, 'Jenny 요약으로 검색');
  ok(srch('busy monday').join(',') === d3, '제목으로 검색');
  ok(srch('long day').join(',') === d3, '자동 요약(첫 문장)으로 검색');
  ok(srch('budget bed').join(',') === d3 && srch('budget coffee').length === 0, '여러 낱말: 모두 들어 있어야');
  ok(T.DIARY_UI.q === 'budget coffee' && /"budget coffee"에 맞는 일기가 없어요/.test(els.app.innerHTML) && /value="budget coffee"/.test(els.app.innerHTML), '없으면 안내, 검색어 유지');
  srch('budget'); // (오늘의 질문에 안 나오는 낱말로 — 날짜가 바뀌어도 결과가 같게)
  ok(/찾은 일기 1개/.test(els.app.innerHTML) && (els.app.innerHTML.match(/<li class="dyarc/g) || []).length === 1, '검색 결과 수 + 맞는 항목만');
  srch('');
  ok(T.diaryArcFiltered().length === 3, '검색어 지우면 전체');
  // 사진만 올린 날 (글 없음): 아카이브에 이 기기에서만 보임, Gist에는 안 올라감
  const d5 = T.dayStr(-5);
  await T.phPut(d5, 'data:image/jpeg;base64,BBBB');
  click({ tab: 'diary' });
  ah = els.app.innerHTML;
  ok(T.diaryArcAll().map(x => x.date).join(',') === [today, yest, d3, d5].join(',') && /📷 손글씨 사진만 있어요/.test(ah), '사진만 올린 날도 아카이브에 (최신순 끝)');
  click({ act: 'dyopen', id: 'ph-' + d5 });
  ah = els.app.innerHTML;
  const arcD5 = (ah.match(/🗂 일기 아카이브([\s\S]*?)<\/section>/) || ['', ''])[1];
  ok(/글 없이 사진만 올린 날이에요/.test(arcD5) && !/<img/.test(arcD5) && arcD5.indexOf('BBBB') < 0, '펼쳐도 아카이브는 글만 (사진 안 보임)');
  click({ act: 'dygo', v: d5 });
  ok(T.DIARY_UI.date === d5 && /빨간펜 받기를 누르면 제니 선생님이 사진 속 글을 읽고 첨삭해요/.test(els.app.innerHTML) && /data-act="dyreq"/.test(els.app.innerHTML) && !/옮겨 적어 주세요/.test(els.app.innerHTML) && /📷 다른 사진으로/.test(els.app.innerHTML), '"이 날짜 일기 열기" → 그 날짜 + 빨간펜 받기 안내');
  await T.syncNow();
  ok(gist.content.indexOf('data:image') < 0 && !JSON.parse(gist.content).diary.entries.some(e => e.date === d5), '사진만 올린 날은 Gist에 안 올라감');
  await T.phPut(d5, '');
  // 예전 한 줄 일기(summary·title 없음)도 그대로
  T.diary().entries.push({ id: 'dy-2026-10-01', date: '2026-10-01', text: 'Old one line diary.', createdAt: 1, updatedAt: 1 });
  click({ tab: 'diary' });
  click({ act: 'dymore' });
  const oldRow = (els.app.innerHTML.match(/data-id="dy-2026-10-01"[\s\S]*?<\/li>/) || [''])[0];
  ok(oldRow.indexOf('Old one line diary.') >= 0 && !/undefined|NaN/.test(oldRow), '예전 일기(qid·summary 없음)도 아카이브에 그대로');

  console.log('11) 일기 기분: 이모지+이름 고르기·저장·아카이브 표시, 1줄 요약이 맨 위');
  const arcPart = () => els.app.innerHTML.split('🗂 일기 아카이브')[1] || '';
  const d7 = T.dayStr(-7);
  listeners.change.forEach(f => f({ target: { id: 'dyDate', value: d7, dataset: {} } }));
  let mh = els.app.innerHTML;
  ok(T.DIARY_MOODS.length === 6 && T.DIARY_MOODS.every(m => mh.indexOf('data-act="dymood" data-v="' + m.id + '" aria-pressed="false"><span aria-hidden="true">' + m.em + '</span> ' + m.ko + ' <small>' + m.en + '</small>') >= 0), '기분 버튼 6개: 이모지 + 이름(한국어·영어), 처음엔 아무것도 안 눌림');
  ok(mh.indexOf('class="dymoods"') >= 0 && mh.indexOf('class="dymoods"') < mh.indexOf('id="dyIn"'), '기분 고르기는 입력칸 위');
  const n11 = T.diary().entries.length;
  click({ act: 'dymood', v: 'tired' });
  mh = els.app.innerHTML;
  ok(T.DIARY_UI.mood === 'tired' && T.diary().entries.length === n11 && /data-v="tired" aria-pressed="true"/.test(mh) && /dymoodb on/.test(mh) && /기분: 😩 피곤 \(Tired\) · 일기를 저장하면 같이 저장돼요/.test(mh), '저장 전: 고른 기분이 눌린 상태로 보이고, 일기는 아직 안 생김');
  ok(JSON.parse(storage.be_diary_draft).mood === 'tired' && JSON.parse(storage.be_diary_draft).date === d7, '고른 기분은 쓰던 글과 같이 이 기기에 임시 저장');
  click({ act: 'dymood', v: 'nope' });
  ok(T.DIARY_UI.mood === 'tired', '모르는 기분 값은 무시');
  T.DIARY_UI.draft = 'I was so tired after the trip. I slept all day.';
  click({ act: 'diarysave' });
  const e7 = T.diary().entries.find(e => e.id === 'dy-' + d7);
  ok(e7 && e7.mood === 'tired' && e7.text === 'I was so tired after the trip. I slept all day.', '일기 저장하면 기분(id)도 같이 저장');
  const u7 = e7.updatedAt;
  await new Promise(r => setTimeout(r, 5));
  click({ act: 'dymood', v: 'calm' });
  ok(e7.mood === 'calm' && e7.updatedAt > u7 && JSON.parse(storage.be_diary_v1).entries.find(e => e.id === 'dy-' + d7).mood === 'calm' && /기분을 저장했어요: 😌 평온 \(Calm\)/.test(els.app.innerHTML), '저장된 일기는 기분만 바꿔도 바로 저장 (updatedAt 갱신)');
  T.DIARY_UI.draft = e7.text;
  click({ act: 'diarysave' });
  ok(/✓ 저장됨/.test(els.app.innerHTML) && /이미 저장됐어요\. 고칠 내용이 있을 때만 다시 저장해 주세요\./.test(els.app.innerHTML), '글·기분 그대로면 "✓ 저장됨" + 이미 저장 안내');
  // 첨삭 받아 글이 고정된 일기도 기분은 고를 수 있음
  click({ act: 'dytoday' });
  const et = T.diary().entries.find(e => e.id === 'dy-' + today), et0 = JSON.stringify([et.text, et.correction, et.feedback]);
  ok(T.DIARY_UI.mood === '' && /data-act="dymood"/.test(els.app.innerHTML) && /첨삭을 받은 일기라 글은 고정돼요/.test(els.app.innerHTML), '날짜를 바꾸면 그날 기분(없음), 고정된 일기에도 기분 버튼');
  click({ act: 'dymood', v: 'great' });
  ok(et.mood === 'great' && JSON.stringify([et.text, et.correction, et.feedback]) === et0, '첨삭 받은 일기: 기분만 저장, 글·첨삭은 그대로');
  listeners.change.forEach(f => f({ target: { id: 'dyDate', value: d7, dataset: {} } }));
  ok(T.DIARY_UI.mood === 'calm' && /data-v="calm" aria-pressed="true"/.test(els.app.innerHTML), '그 날짜로 가면 저장된 기분이 눌려 있음');
  listeners.change.forEach(f => f({ target: { id: 'dyDate', value: d3, dataset: {} } }));
  ok(T.DIARY_UI.mood === '' && !/aria-pressed="true"/.test(els.app.innerHTML), '기분 없는 예전 일기는 아무것도 안 눌림');
  // Gist·합치기
  await T.syncNow();
  const g11 = JSON.parse(gist.content);
  ok(g11.diary.entries.find(e => e.id === 'dy-' + d7).mood === 'calm' && g11.diary.entries.find(e => e.id === 'dy-' + today).mood === 'great' && !('mood' in g11.diary.entries.find(e => e.id === 'dy-' + d3)), 'Gist에 기분 올라감 (안 고른 일기는 mood 없음)');
  ok(g11.version === 5 && Object.keys(g11).sort().join(',') === 'app,days,deleted,diary,items,talk,updatedAt,version', 'Gist: version 5·최상위 키 그대로');
  ok(T.mergeDiary({ entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 9, mood: 'sad' }] }, { entries: [{ id: 'x', date: '2026-12-01', text: 't', updatedAt: 1, mood: 'good' }] }).entries[0].mood === 'sad', '합치기: 기분은 나중에 고친 쪽');
  ok(T.dyMood({}) === null && T.dyMood({ mood: 'weird' }) === null && T.dyMood(null) === null && T.dyMood({ mood: 'good' }).ko === '좋음', 'dyMood: 없거나 모르는 값은 null');
  // 아카이브: 1줄 요약이 맨 위, 그 아래 기분·날짜·제목
  click({ tab: 'diary' });
  let a11 = arcPart();
  const r7 = (a11.match(new RegExp('data-id="dy-' + d7 + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(r7.indexOf('aria-expanded="false"><span class="dysum">I was so tired after the trip.</span><span class="dyarct"><span class="dymood" title="Calm">😌 평온</span> <b>' + d7 + '</b>') >= 0, '아카이브: 1줄 요약 → 기분(이모지+이름) → 날짜 순서');
  const rt = (a11.match(new RegExp('data-id="dy-' + today + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(rt.indexOf('<span class="dymood" title="Great">😄 최고</span>') > rt.indexOf('<span class="dysum">') && rt.indexOf('<span class="dysum">') >= 0, '첨삭 받은 일기도 요약 다음에 기분 표시');
  const ry = (a11.match(new RegExp('data-id="dy-' + yest + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(/aria-expanded="false"><span class="dysum">Report mistake — past tense practice <i>· 요약<\/i><\/span><span class="dyarct"><b>/.test(ry) && !/dymood/.test(ry), 'Jenny 요약도 맨 위, 기분 없는 일기는 기분 표시 없음');
  T.diary().entries.push({ id: 'dy-2026-09-01', date: '2026-09-01', text: 'Weird mood day.', mood: 'weird', createdAt: 1, updatedAt: 1 });
  click({ tab: 'diary' }); click({ act: 'dymore' });
  const rw11 = (arcPart().match(/data-id="dy-2026-09-01"[\s\S]*?<\/li>/) || [''])[0];
  ok(rw11.indexOf('Weird mood day.') >= 0 && !/dymood|undefined/.test(rw11), '모르는 기분 값이 든 일기도 깨지지 않고 기분만 안 보임');
  T.diary().entries.pop();
  ok(srch('평온').join(',') === d7 && srch('CALM').join(',') === d7 && srch('최고').join(',') === today, '기분 이름(한국어·영어)으로 검색');
  srch('');
  click({ act: 'dyfold', v: 'hist' });
  ok(/<p class="tsum">최근: I go to office early and drinked coffee\. 😄 · /.test(els.app.innerHTML), '접힌 아카이브 요약도 1줄 요약이 먼저, 기분 이모지, 날짜는 뒤');
  click({ act: 'dyfold', v: 'hist' });

  console.log('12) 학습지 탭: 사진(이 기기만)·시작 문장·첨삭(빨간 펜)·아카이브·검색·문법 집계·동기화');
  // 탭
  const navH = (html.match(/<nav class="tabs">([\s\S]*?)<\/nav>/) || ['', ''])[1];
  const tabNames = (navH.match(/data-tab="[a-z]+">[^<]+</g) || []).map(s => s.replace(/^.*>/, '').replace(/<$/, ''));
  ok(tabNames.join(',') === '연습,단어장,회화,일기,학습지,추가,설정' && /data-tab="worksheet">학습지</.test(navH), '아래 탭 7개 순서: ' + tabNames.join(','));
  ok(/\.tabs\{overflow-x:auto/.test(html) && /@media \(max-width:560px\)\{[\s\S]*?\.tabs button\{flex:1 0 auto;min-width:44px;padding:10px 3px;font-size:12px/.test(html), '탭바: 좁은 화면 글자·간격 줄임 + 모자라면 가로 스크롤');
  ok(!/@keyframes|animation\s*:/.test(html) && !/\.(ws[a-z]*)[^{]*\{[^}]*(animation|transition)/.test(html), '학습지 탭에 움직이는 효과 없음');
  ok(!/AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|sk-[0-9A-Za-z]{20,}/.test(html) && !/<script[^>]+src=|<img[^>]+src="https?:/.test(html), 'API 키·토큰 없음, 외부 스크립트·이미지 없음');
  const docBefore12 = JSON.parse(gist.content);
  const items12 = JSON.stringify(docBefore12.items.map(x => [x.id, x.en, x.ko]));
  // 첫 화면 (데이터 없음)
  click({ tab: 'worksheet' });
  let wh = els.app.innerHTML;
  ok(T.S.tab === 'worksheet' && /Daniel의 일일 학습지/.test(wh) && wh.indexOf('<b>' + today + ' (') >= 0 && /푼 학습지를 사진으로 올려 주세요/.test(wh), '안내 카드: 오늘 날짜 + "푼 학습지를 사진으로 올려 주세요"');
  ok(/<ol class="wsflow"><li>[^<]*푼 학습지를 <b>사진으로 올리기<\/b><\/li><li>[^<]*<b>빨간펜 받기<\/b> 누르기<\/li><li>[^<]*제니 선생님 <b>첨삭이 이 화면에 표시<\/b>/.test(wh), '첨삭 흐름 3단계 (사진 올리기 → 빨간펜 받기 → 첨삭 표시)');
  ok(/<label class="btn dyup" for="wsPhoto">📷 학습지 사진 올리기<small>카메라로 찍거나 앨범에서 골라요<\/small><\/label><input id="wsPhoto" type="file" accept="image\/\*" hidden>/.test(wh), '사진 올리기 큰 버튼 (accept image, 카메라/앨범)');
  ok(wh.indexOf('id="wsDate" type="date" max="' + today + '" value="' + today + '"') >= 0 && wh.indexOf('빨간펜 받기를 누르면 압축한 사진이 비공개 동기화 공간으로만 가요. 공개되지 않아요.') >= 0 && !/사진은 이 기기에만/.test(wh), '날짜(기본 오늘) + 사진 가는 곳 안내 (비공개 동기화 공간으로만)');
  ok(wh.indexOf('<p class="wsstart">제니 선생님, 오늘(' + today + ') 학습지 사진 올렸어요. 첨삭해 주세요.</p>') >= 0 && /data-act="wscopy"/.test(wh), '시작 문장(날짜 포함) + 복사 버튼');
  ok(/📋 빨간펜 받기가 안 될 때: 시작 문장 보내기<\/h3>/.test(wh) && /토큰이 없거나 보내기가 안 될 때 쓰는 방법이에요/.test(wh), '시작 문장 복사 카드는 대안으로 유지 (제목·설명)');
  ok(/아직 첨삭 전이에요/.test(wh) && /아직 지난 첨삭이 없어요/.test(wh) && /📊 자주 틀리는 문법 <span class="tbadge">0<\/span>/.test(wh) && /아직 모인 문법이 없어요/.test(wh), '데이터 없을 때: 첨삭 전·아카이브·문법 빈 안내');
  ok(document.body.style.paddingBottom === (68 + 16) + 'px', '학습지 탭에는 아래 버튼 바 없음');
  // 복사: 클립보드 없으면 창으로, 있으면 복사 + 안내
  click({ act: 'wscopy' });
  ok(prompts[prompts.length - 1] === T.wsStartSentence(today), '클립보드가 없으면 문장을 창으로 보여 줌');
  let copied = null; ctx.navigator.clipboard = { writeText: async s => { copied = s; } };
  click({ act: 'wscopy' });
  await new Promise(r => setTimeout(r, 0));
  ok(copied === '제니 선생님, 오늘(' + today + ') 학습지 사진 올렸어요. 첨삭해 주세요.' && /시작 문장을 복사했어요/.test(els.app.innerHTML), '클립보드로 복사 + 안내');
  delete ctx.navigator.clipboard;
  ok(T.wsStartSentence('2026-12-01') === '제니 선생님, 2026-12-01 학습지 사진 올렸어요. 첨삭해 주세요.', '다른 날짜면 그 날짜로');
  // 날짜
  listeners.change.forEach(f => f({ target: { id: 'wsDate', value: T.dayStr(1), dataset: {} } }));
  ok(T.WS_UI.date === today && /오늘이나 그 전 날짜/.test(els.app.innerHTML), '미래 날짜는 고를 수 없음');
  // 사진: 이 기기에만 (테스트엔 IndexedDB가 없어 localStorage로), 일기 사진과 따로
  const diaryPhotoBefore = storage.be_diary_photo_v1;
  await T.wspPut(today, 'data:image/jpeg;base64,WSWS');
  await T.wspPut(yest, 'data:image/jpeg;base64,WSY');
  click({ tab: 'worksheet' });
  wh = els.app.innerHTML;
  ok(JSON.parse(storage.be_ws_photo_v1)[today] === 'data:image/jpeg;base64,WSWS' && storage.be_diary_photo_v1 === diaryPhotoBefore, '사진은 이 기기(be_ws_photo_v1)에 날짜별 저장, 일기 사진과 따로');
  ok(/<div class="wsphoto"><img src="data:image\/jpeg;base64,WSWS" alt="[0-9-]+ 학습지 사진">/.test(wh) && /data-act="wsphotodel"/.test(wh) && /📷 다른 사진으로/.test(wh), '미리보기 + 사진 빼기·다른 사진으로');
  listeners.change.forEach(f => f({ target: { id: 'wsDate', value: yest, dataset: {} } }));
  ok(T.WS_UI.date === yest && /base64,WSY"/.test(els.app.innerHTML) && /data-act="wstoday"/.test(els.app.innerHTML) && els.app.innerHTML.indexOf('<p class="wsstart">제니 선생님, ' + yest + ' 학습지') >= 0, '어제로 바꾸면 어제 사진·어제 날짜 시작 문장·"오늘로"');
  click({ act: 'wstoday' });
  ok(T.WS_UI.date === today, '"오늘로"');
  // 사진만 올린 날도 아카이브에
  ok(T.wsArcAll().map(x => x.id).join(',') === 'wsph-' + today + ',wsph-' + yest && (els.app.innerHTML.match(/📷 사진만 올렸어요 · 첨삭 전/g) || []).length === 2, '사진만 올린 날 2개 아카이브에 (최신순)');
  // Gist: 첨삭이 없으면 worksheet 키도 없음, 사진은 절대 안 올라감
  await T.syncNow();
  const g12a = JSON.parse(gist.content);
  ok(T.SY.state === 'ok' && !('worksheet' in g12a) && gist.content.indexOf('WSWS') < 0 && gist.content.indexOf('be_ws') < 0, 'Gist: 첨삭 없으면 worksheet 없음, 사진 안 올라감');
  const talk12 = T.talkSig(g12a.talk), diary12 = T.diarySig(g12a.diary);
  // Jenny가 Gist에 첨삭을 넣음
  const gw = JSON.parse(gist.content);
  gw.worksheet = { entries: [
    { id: 'ws-' + today, date: today, summary: 'Past tense review — 2 mistakes', createdAt: 1, updatedAt: 10, feedbackAt: '2027-01-03T00:00:00Z', by: 'jenny',
      items: [
        { q: 'Yesterday I ___ to the bank. (go)', correct: 'went', wrong: 'goed', reason: '<b>go</b>는 불규칙 동사라 과거형이 went예요.', fixed: 'Yesterday I went to the bank.', grammar: '시제' },
        { q: 'She is ___ honest person.', correct: 'an honest person', wrong: 'a honest person', reason: 'honest는 h가 묵음이라 an을 써요.', fixed: 'She is an honest person.', grammar: ['관사', '시제'] },
        { q: 'I arrived ___ Berlin.', correct: 'in', reason: '도시 앞에는 in.', grammar: '전치사' },
        'bad', null
      ] },
    { id: 'ws-' + d3, date: d3, createdAt: 1, updatedAt: 5,
      items: [{ q: 'We met ___ Monday.', correct: 'on', wrong: 'in', reason: '요일 앞에는 on.', fixed: 'We met on Monday.', grammar: '시제, 전치사' }] },
    { id: 'bad1' }, { id: 'bad2', date: 'nope' }
  ] };
  gist.content = JSON.stringify(gw);
  const patch12 = patchBodies.length;
  await T.syncNow();
  ok(T.ws().entries.length === 2 && T.ws().entries[0].id === 'ws-' + today && T.ws().entries[0].by === 'jenny' && patchBodies.length === patch12, 'Gist 첨삭 2개 받아옴 (모양 이상한 것 무시, 모르는 키 유지, 받기만 할 땐 안 올림)');
  ok(JSON.parse(storage.be_worksheet_v1).entries.length === 2, '받은 첨삭은 이 기기(be_worksheet_v1)에도 저장');
  // 첨삭 상세 (오늘 날짜 카드)
  wh = els.app.innerHTML;
  const photoCard = (wh.match(/📷 학습지 사진<\/h3>([\s\S]*?)<\/section>/) || ['', ''])[1];
  ok(/✍ 제니 선생님 첨삭/.test(photoCard) && /Past tense review — 2 mistakes/.test(photoCard), '선택한 날짜 첨삭이 사진 카드 아래에 보임 (요약 포함)');
  ok(/<b class="wsl">빨간 펜<\/b> <del class="rpdel">goed<\/del> <ins class="rpins">went<\/ins>/.test(photoCard), '빨간 펜: 틀린 부분 빨간 줄 + 고친 표현');
  ok(/<del class="rpdel">a<\/del> <ins class="rpins">an<\/ins> honest person/.test(photoCard), '빨간 펜: 구절은 바뀐 낱말만 표시 (a → an)');
  ok(/<b class="wsl">정답<\/b> <b class="rpgood">went<\/b>/.test(photoCard) && /<b>바른 문장<\/b> Yesterday I went to the bank\./.test(photoCard), '정답 + 바른 문장');
  ok(photoCard.indexOf('&lt;b&gt;go&lt;/b&gt;는 불규칙 동사') >= 0 && photoCard.indexOf('<b>go</b>') < 0 && /<b class="wsl">이유<\/b>/.test(photoCard), '이유 (HTML은 글자로만)');
  ok(/<b class="rpgood">in<\/b> <span class="rpok">✓ 맞았어요<\/span>/.test(photoCard) && /<span class="wstag">#관사<\/span><span class="wstag">#시제<\/span>/.test(photoCard), '맞은 문제는 ✓, 문법 태그 표시');
  ok((photoCard.match(/<li class="wsitem">/g) || []).length === 3 && !/undefined|NaN/.test(photoCard), '모양 이상한 문제는 빼고 3문제');
  ok(!/<textarea|data-act="ws(corr|fb|edit)/.test(wh), '첨삭은 읽기 전용');
  // 아카이브: 날짜 최신순, 날짜 + 1줄 요약 먼저, 접힘 기본
  ok(T.wsArcAll().map(x => x.date).join(',') === [today, yest, d3].join(','), '아카이브: 첨삭 2 + 사진만 1, 날짜 최신순');
  let arc12 = (els.app.innerHTML.match(/🗂 지난 첨삭 아카이브([\s\S]*?)<\/section>/) || ['', ''])[1];
  ok(/<span class="tbadge">3<\/span>/.test(arc12) && arc12.indexOf('aria-expanded="false"><span class="dyarct"><b>' + today + '</b></span><span class="dysum">Past tense review — 2 mistakes <i>· 요약</i></span>') >= 0, '항목: 날짜 + Jenny 1줄 요약');
  ok(arc12.indexOf('<b>' + d3 + '</b></span><span class="dysum">문제 1개 · 틀린 것 1개</span>') >= 0, '요약이 없으면 "문제 N개 · 틀린 것 M개"');
  ok(!/class="dyarcbody"/.test(arc12) && (arc12.match(/펼치기 ▾/g) || []).length === 3 && /틀린 것 2/.test(arc12) && /📷 사진/.test(arc12), '처음엔 모두 접힘, 배지(첨삭·틀린 수·사진)');
  click({ act: 'wsopen', id: 'ws-' + d3 });
  arc12 = (els.app.innerHTML.match(/🗂 지난 첨삭 아카이브([\s\S]*?)<\/section>/) || ['', ''])[1];
  const o12 = (arc12.match(/<li class="dyarc open">[\s\S]*?<\/li><\/ol><\/div>[\s\S]*?<\/li>/) || [''])[0];
  ok(/<del class="rpdel">in<\/del> <ins class="rpins">on<\/ins>/.test(o12) && /We met on Monday\./.test(o12) && /이 기기에는 사진이 없어요/.test(o12) && o12.indexOf('data-act="wsgo" data-v="' + d3 + '"') >= 0 && /접기 ▴/.test(o12), '펼치면 첨삭 상세·사진 유무·"이 날짜로 가기"');
  click({ act: 'wsopen', id: 'ws-' + d3 });
  ok(!/<li class="dyarc open">/.test(els.app.innerHTML.split('🗂 지난 첨삭 아카이브')[1]), '다시 누르면 접힘');
  click({ act: 'wsopen', id: 'wsph-' + yest });
  ok(/<img class="wsthumb" src="data:image\/jpeg;base64,WSY"/.test(els.app.innerHTML) && /사진만 올린 날이에요/.test(els.app.innerHTML), '사진만 올린 날 펼치면 사진');
  click({ act: 'wsopen', id: 'wsph-' + yest });
  click({ act: 'wsgo', v: d3 });
  ok(T.WS_UI.date === d3 && /We met on Monday\./.test((els.app.innerHTML.match(/📷 학습지 사진<\/h3>([\s\S]*?)<\/section>/) || ['', ''])[1]), '"이 날짜로 가기" → 그 날짜 첨삭이 위 카드에');
  click({ act: 'wstoday' });
  // 검색 (날짜·요약·본문, 대소문자 무시, 여러 낱말은 모두)
  const wsrch = q => { listeners.input.forEach(f => f({ target: { id: 'wsQ', value: q, dataset: {} } })); return T.wsArcFiltered().map(x => x.date); };
  ok(wsrch('PAST TENSE').join(',') === today, '요약으로 검색 (대소문자 무시)');
  ok(wsrch('monday').join(',') === d3 && wsrch('묵음').join(',') === today && wsrch('goed').join(',') === today, '본문(문제·이유·틀린 부분)으로 검색');
  ok(wsrch(d3).join(',') === d3, '날짜로 검색');
  ok(wsrch('전치사').join(',') === [today, d3].join(','), '문법 태그로 검색');
  ok(wsrch('honest bank').join(',') === today && wsrch('honest monday').length === 0, '여러 낱말: 모두 들어 있어야');
  ok(/"honest monday"에 맞는 첨삭이 없어요/.test(els.app.innerHTML) && T.WS_UI.q === 'honest monday', '없으면 안내');
  wsrch('monday');
  ok(/찾은 첨삭 1개/.test(els.app.innerHTML), '찾은 수 표시');
  wsrch('');
  ok(T.wsArcFiltered().length === 3, '검색어 지우면 전체');
  // 자주 틀리는 문법: 틀린 문제의 태그만 셈
  const gs12 = T.wsGrammarStats();
  ok(gs12.map(g => g.tag + ':' + g.n).join(',') === '시제:3,관사:1,전치사:1', '문법 집계: 시제 3 · 관사 1 · 전치사 1 (맞은 문제의 태그는 안 셈, 같으면 최근 것 먼저)');
  wh = els.app.innerHTML;
  ok(/📊 자주 틀리는 문법 <span class="tbadge">3<\/span>/.test(wh) && /data-act="wstag" data-v="시제"[^>]*>#시제<\/button><span class="wsbar" aria-hidden="true"><i style="width:100%"><\/i><\/span><b>3번<\/b>/.test(wh), '문법 카드: 태그·막대·횟수');
  click({ act: 'wstag', v: '관사' });
  ok(T.WS_UI.q === '관사' && T.wsArcFiltered().map(x => x.date).join(',') === today && /value="관사"/.test(els.app.innerHTML), '문법을 누르면 아카이브에서 그 문법 찾기');
  wsrch('');
  ok(T.wsItems({ items: [{ q: 'x', grammar: 'A， B、C' }] })[0].grammar.join('|') === 'A|B|C', '문법 태그: 쉼표(전각·、)로 여러 개');
  // 기존 데이터 보존 + Gist
  await T.syncNow();
  const g12 = JSON.parse(gist.content);
  ok(g12.version === 5 && g12.app === 'biz-english' && Object.keys(g12).sort().join(',') === 'app,days,deleted,diary,items,talk,updatedAt,version,worksheet', 'Gist: version 5, 최상위 키 = 기존 + worksheet(선택)');
  ok(JSON.stringify(g12.items.map(x => [x.id, x.en, x.ko])) === items12 && T.talkSig(g12.talk) === talk12 && T.diarySig(g12.diary) === diary12, '단어장·회화·일기 데이터 그대로');
  ok(orig.every(o => g12.items.some(x => x.id === o.id && x.en === o.en)), '기존 85개 그대로');
  ok(gist.content.indexOf('data:image') < 0, '사진은 Gist 메인 파일에 없음');
  // 예전 기기가 worksheet 없이 덮어써도 다시 올림
  const oldW = JSON.parse(gist.content); delete oldW.worksheet; gist.content = JSON.stringify(oldW);
  await T.syncNow();
  const g12b = JSON.parse(gist.content);
  ok(g12b.worksheet && g12b.worksheet.entries.length === 2 && g12b.worksheet.entries.find(e => e.id === 'ws-' + today).items.length === 5 && g12b.version === 5, '예전 기기가 worksheet를 빼고 올려도 다음 동기화에서 복구 (원래 모양 그대로)');
  // Jenny가 첨삭을 고침 (updatedAt 늘림) → 새 것으로
  const gfix = JSON.parse(gist.content);
  gfix.worksheet.entries.find(e => e.id === 'ws-' + d3).summary = 'Prepositions of time'; gfix.worksheet.entries.find(e => e.id === 'ws-' + d3).updatedAt = 20;
  gist.content = JSON.stringify(gfix);
  await T.syncNow();
  ok(T.ws().entries.find(e => e.id === 'ws-' + d3).summary === 'Prepositions of time' && /<span class="dysum">Prepositions of time <i>· 요약<\/i>/.test(els.app.innerHTML), 'Jenny가 고친 첨삭이 반영됨');
  // 합치기 규칙
  const WA = { entries: [{ id: 'a', date: '2026-12-01', summary: 'local new', updatedAt: 9, x: 1 }, { id: 'l', date: '2026-12-02', updatedAt: 1 }] };
  const WB = { entries: [{ id: 'a', date: '2026-12-01', summary: 'gist old', updatedAt: 3 }, { id: 'r', date: '2026-12-03', updatedAt: 1 }, { id: 'z' }, 7] };
  const WM = T.mergeWorksheet(WA, WB);
  ok(WM.entries.map(e => e.id).join(',') === 'r,l,a' && WM.entries.find(e => e.id === 'a').summary === 'local new' && WM.entries.find(e => e.id === 'a').x === 1, '합치기: 양쪽 첨삭 모두, 같은 id는 updatedAt 늦은 쪽, 모양 이상한 것 무시, 날짜 최신순');
  ok(T.mergeWorksheet({ entries: [{ id: 'a', date: '2026-12-01', summary: 'L', updatedAt: 1 }] }, { entries: [{ id: 'a', date: '2026-12-01', summary: 'G', updatedAt: 1 }] }).entries[0].summary === 'G', '합치기: updatedAt 같으면 Gist 쪽');
  ok(T.mergeWorksheet(null, null).entries.length === 0 && T.worksheetSig({ entries: [{ id: 'b', date: '2026-12-01' }, { id: 'a', date: '2026-12-01', k: 1 }] }) === T.worksheetSig({ entries: [{ k: 1, date: '2026-12-01', id: 'a' }, { id: 'b', date: '2026-12-01' }] }), '빈 데이터도 받음, 지문은 순서와 상관없음');
  ok(T.wsSummary({ summary: '  ', items: [] }).t === '첨삭 내용 없음' && T.wsSummary({ items: [{ q: 'a' }, { q: 'b', wrong: 'x' }] }).t === '문제 2개 · 틀린 것 1개', '요약 기본값');
  // 백업
  let exp12 = null; ctx.Blob = function (p) { exp12 = JSON.parse(p[0]); };
  T.exportData();
  ok(exp12 && exp12.worksheet && exp12.worksheet.entries.length === 2 && JSON.stringify(exp12).indexOf('data:image') < 0 && exp12.diary && exp12.talk && exp12.items.length === 86, '내보내기: worksheet 포함, 사진은 빠짐, 기존 데이터 그대로');
  const ip12 = T.importPlan({ items: [], worksheet: { entries: [{ id: 'ws-' + today, date: today }, { id: 'ws-2026-10-01', date: '2026-10-01', items: [] }, { id: 'ws-bad', date: 'x' }] } });
  ok(ip12 && ip12.wsAdd.length === 1 && ip12.wsAdd[0].id === 'ws-2026-10-01', '가져오기: 없는 학습지 첨삭만 더할 예정');
  // 사진 빼기
  click({ act: 'wsphotodel' });
  await new Promise(r => setTimeout(r, 0));
  ok(!JSON.parse(storage.be_ws_photo_v1)[today] && !T.WSP.map[today] && /사진을 뺐어요/.test(els.app.innerHTML), '사진 빼기 (그날 첨삭은 그대로)');
  ok(T.ws().entries.some(e => e.id === 'ws-' + today), '사진을 빼도 첨삭은 남음');
  await T.wspPut(yest, '');

  console.log('13) 학습지 빨간펜 받기: 별도 Gist 파일 전송·압축 단계·상태(보냈어요→첨삭 중→완료)·실패 안내');
  const d2 = T.dayStr(-2), d4 = T.dayStr(-4), d6 = T.dayStr(-6);
  const reqCard = () => (els.app.innerHTML.match(/<div class="wsreq">([\s\S]*?)<\/div>/) || ['', ''])[1];
  const reqBtn = () => (reqCard().match(/<button class="primary wsreqbtn[^"]*" data-act="wsreq"[^>]*>[^<]*<\/button>/) || [''])[0];
  const mainBefore13 = gist.content;
  // 압축 단계 (순수 함수, canvas 없이)
  ok(JSON.stringify(T.wsReqSteps()) === JSON.stringify([{ dim: 1400, q: 0.72 }, { dim: 1200, q: 0.65 }, { dim: 1000, q: 0.58 }, { dim: 850, q: 0.5 }]), '압축 단계: 1400/0.72 → 1200/0.65 → 1000/0.58 → 850/0.5');
  ok(T.WSREQ_MAX === 650000 && T.wsReqFits('x'.repeat(650000)) && !T.wsReqFits('x'.repeat(650001)) && !T.wsReqFits(null), '길이 판정: 650000자 이하만 통과');
  ok(T.wsReqFileName('2026-12-28') === 'worksheet-request-2026-12-28.json', '요청 파일 이름 worksheet-request-YYYY-MM-DD.json');
  const PFX = 'data:image/jpeg;base64,';
  const fakeJpeg = n => PFX + 'A'.repeat(Math.max(0, n - PFX.length));
  let encCalls = [];
  const encBy = per => st => { encCalls.push(st.dim + '/' + st.q); return Promise.resolve(fakeJpeg(st.dim * per)); };
  const c1 = await T.wsReqCompress(encBy(600)); // 1400→840000, 1200→720000, 1000→600000(통과)
  ok(c1.step === 2 && c1.photo.length === 600000 && encCalls.join(',') === '1400/0.72,1200/0.65,1000/0.58', '압축: 650000자 이하가 되는 첫 단계에서 멈춤 (3단계)');
  encCalls = [];
  let bigErr = null; try { await T.wsReqCompress(encBy(1000)); } catch (e) { bigErr = e; }
  ok(bigErr && bigErr.wsreq === 'big' && encCalls.length === 4, '마지막 단계(850)도 넘으면 big (4단계 모두 시도)');
  let encErr = null; try { await T.wsReqCompress(() => Promise.resolve('not-an-image')); } catch (e) { encErr = e; }
  ok(encErr && encErr.wsreq === 'enc', 'JPEG가 아니면 압축 실패로 처리');
  // 사진 없을 때: 버튼 비활성 + 안내
  listeners.change.forEach(f => f({ target: { id: 'wsDate', value: d2, dataset: {} } }));
  ok(T.WS_UI.date === d2 && /<button class="primary wsreqbtn" data-act="wsreq" disabled>빨간펜 받기<\/button>/.test(reqCard()) && /먼저 학습지 사진을 올려 주세요/.test(reqCard()), '사진 없으면 "빨간펜 받기" 버튼 비활성 + 안내');
  const patch13 = patchBodies.length;
  await T.wsReqSend(d2);
  ok(patchBodies.length === patch13 && !T.wsReqStatus(d2), '사진 없이 보내기 시도해도 전송 안 함');
  // 사진 있을 때: 큰 버튼 활성, 용량 한계·예상 시간 안내
  await T.wspPut(d2, 'data:image/jpeg;base64,ORIG2');
  click({ tab: 'worksheet' });
  ok(reqBtn() === '<button class="primary wsreqbtn" data-act="wsreq">빨간펜 받기</button>' && /button\.wsreqbtn\{display:block;width:100%[^}]*font-size:18px/.test(html), '사진 있으면 큰 "빨간펜 받기" 버튼 (이름 정확히)');
  ok(els.app.innerHTML.indexOf('<div class="wsreq">') > els.app.innerHTML.indexOf('📷 학습지 사진</h3>') && els.app.innerHTML.indexOf('<div class="wsreq">') < els.app.innerHTML.indexOf('📋 빨간펜 받기가 안 될 때'), '버튼은 학습지 사진 카드 안');
  ok(/약 480KB 이하로 줄여 보내요/.test(reqCard()) && reqCard().indexOf('제니가 주기적으로 확인해요. 보통 몇 시간 안에, 늦어도 다음 날 아침 학습지 전까지 첨삭이 와요.') >= 0, '용량 한계(약 480KB)·예상 시간 안내');
  ok(!/wssteps/.test(reqCard()), '보내기 전에는 단계 표시 없음');
  // 토큰 없을 때: 비활성 + 설정 안내 + 시작 문장 대안 유지
  T.SY.token = '';
  click({ tab: 'worksheet' });
  ok(/data-act="wsreq" disabled>빨간펜 받기/.test(reqCard()) && /설정 탭에서 동기화 토큰을 먼저 넣어 주세요/.test(reqCard()) && /data-tab="settings"/.test(reqCard()) && /data-act="wscopy"/.test(els.app.innerHTML), '토큰 없으면 비활성 + 설정에서 토큰 넣으라는 안내 + 시작 문장 복사 유지');
  await T.wsReqSend(d2);
  ok(patchBodies.length === patch13 && !T.wsReqStatus(d2), '토큰 없으면 전송 안 함');
  T.SY.token = 'fake';
  // 전송: gistId가 없으면 찾아서, 별도 파일 PATCH, 보내는 중 비활성·중복 방지
  T.SY.gistId = '';
  T.WSR.enc = encBy(600);
  click({ tab: 'worksheet' });
  const sendP = T.wsReqSend(d2);
  ok(T.WSR.busy === d2 && reqBtn() === '<button class="primary wsreqbtn" data-act="wsreq" disabled>보내는 중…</button>', '보내는 중: 버튼 비활성 "보내는 중…"');
  await T.wsReqSend(d2);
  await sendP;
  const reqName = 'worksheet-request-' + d2 + '.json';
  const reqPatches = patchBodies.slice(patch13);
  ok(reqPatches.length === 1 && Object.keys(reqPatches[0].files).join(',') === reqName, '중복 전송 없이 PATCH 1번, 별도 파일만 올림 (' + reqName + ')');
  ok(T.SY.gistId === 'g1' && storage.be_gistid === 'g1', 'gistId 없으면 findOrCreateGist로 찾음');
  const rq = JSON.parse(reqFiles[reqName]);
  ok(Object.keys(rq).sort().join(',') === 'date,kind,photo,requestedAt,status' && rq.kind === 'worksheet-request' && rq.date === d2 && rq.status === 'sent' && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(rq.requestedAt), '요청 파일 내용: kind·date·requestedAt(ISO)·status sent·photo');
  ok(rq.photo.indexOf(PFX) === 0 && rq.photo.length === 600000 && rq.photo.length <= 650000, '압축한 사진(650000자 이하)이 요청 파일에');
  ok(gist.content === mainBefore13 && gist.content.indexOf('data:image') < 0 && gist.content.indexOf('worksheet-request') < 0, '메인 JSON(biz-english-data.json)은 그대로, 사진·요청 없음');
  ok(T.wsReqStatus(d2) === 'sent' && JSON.parse(storage.be_ws_req_v1)[d2].status === 'sent' && JSON.parse(storage.be_ws_req_v1)[d2].requestedAt === rq.requestedAt, '상태 sent를 이 기기(be_ws_req_v1)에 저장');
  let rc = reqCard();
  ok(/<span class="wsstep on" aria-current="step">보냈어요<\/span><span class="wsarr" aria-hidden="true">→<\/span><span class="wsstep">첨삭 중<\/span><span class="wsarr" aria-hidden="true">→<\/span><span class="wsstep">완료<\/span>/.test(rc), '단계 표시: 보냈어요(강조) → 첨삭 중 → 완료');
  ok(/빨간펜 요청을 보냈어요/.test(rc) && reqBtn() === '<button class="primary wsreqbtn reqlock" data-act="wsreq" disabled>✓ 요청 보냈어요</button>' && !/다시 누르면/.test(rc) && /다른 사진으로 바꾸면 다시 보낼 수 있어요/.test(rc), '보낸 뒤: 버튼 회색·비활성 "✓ 요청 보냈어요" + 새 사진이면 다시 보낼 수 있다는 안내');
  ok(/button\.wsreqbtn:disabled\{background:#e5e7eb;color:#9ca3af/.test(html), '비활성 빨간펜 버튼은 회색');
  // 새로고침해도 유지: 이 기기(be_ws_req_v1)에 보낸 사진 표시(sig)까지 저장, 다시 읽어도 그대로
  const wsSaved = JSON.parse(storage.be_ws_req_v1)[d2];
  ok(wsSaved.sig === T.phSig('data:image/jpeg;base64,ORIG2') && wsSaved.sig.length > 0 && wsSaved.sig.indexOf('ORIG2') < 0, '보낸 사진 표시(sig) 저장 (사진 내용은 저장 안 함)');
  const wsReload = T.wsReqClean(JSON.parse(storage.be_ws_req_v1));
  ok(JSON.stringify(wsReload[d2]) === JSON.stringify(wsSaved), '새로고침(다시 읽기)해도 상태·sig 유지');
  const patchLock = patchBodies.length;
  await T.wsReqSend(d2);
  ok(patchBodies.length === patchLock && /이미 빨간펜 요청을 보냈어요/.test(reqCard()), '같은 사진으로는 다시 보내지 않음 (안내만)');
  ok(T.WSR.timer !== null && T.wsReqPending().join(',') === d2, '보낸 날짜가 있으면 60초 폴링 시작');
  // 첨삭 중: 요청 파일 status가 reviewing (파일이 잘려 있으면 raw_url로)
  const r1 = JSON.parse(reqFiles[reqName]); r1.status = 'reviewing'; reqFiles[reqName] = JSON.stringify(r1); truncated.add(reqName);
  await T.wsReqTick();
  ok(T.wsReqStatus(d2) === 'reviewing' && /<span class="wsstep past">✓ 보냈어요<\/span>[\s\S]*<span class="wsstep on" aria-current="step">첨삭 중<\/span>/.test(reqCard()), '요청 파일 status reviewing → "첨삭 중" 강조 (truncated면 raw_url로 읽음)');
  ok(reqBtn() === '<button class="primary wsreqbtn reqlock" data-act="wsreq" disabled>✓ 첨삭 중</button>', '첨삭 중: 버튼 회색·비활성 "✓ 첨삭 중"');
  truncated.clear();
  // 예전 요청 파일(requestedAt 다름)의 done은 무시
  const rOld = JSON.parse(reqFiles[reqName]); reqFiles[reqName] = JSON.stringify(Object.assign({}, rOld, { status: 'done', requestedAt: '2000-01-01T00:00:00.000Z' }));
  await T.wsReqTick();
  ok(T.wsReqStatus(d2) === 'reviewing', '다른 요청(requestedAt 다름)의 status는 무시');
  reqFiles[reqName] = JSON.stringify(rOld);
  // 완료: 그날 첨삭 entry(items 있음, feedbackAt이 requestedAt 이후)가 메인 파일로 들어옴
  const gd = JSON.parse(gist.content);
  gd.worksheet.entries.push({ id: 'ws-' + d2, date: d2, createdAt: 1, updatedAt: 1, feedbackAt: new Date(Date.parse(rq.requestedAt) + 500).toISOString(),
    items: [{ q: 'He ___ late yesterday.', correct: 'was', wrong: 'is', reason: '어제라서 과거.', fixed: 'He was late yesterday.', grammar: '시제' }] });
  gist.content = JSON.stringify(gd);
  await T.wsReqTick();
  rc = reqCard();
  ok(T.wsReqStatus(d2) === 'done' && /<span class="wsstep past">✓ 보냈어요<\/span>[\s\S]*<span class="wsstep past">✓ 첨삭 중<\/span>[\s\S]*<span class="wsstep on" aria-current="step">완료<\/span>/.test(rc), '첨삭 도착 → "완료" 강조');
  ok(reqBtn() === '<button class="primary wsreqbtn reqlock" data-act="wsreq" disabled>✓ 빨간펜 완료</button>' && JSON.parse(storage.be_ws_req_v1)[d2].status === 'done', '완료: 버튼 회색·비활성 "✓ 빨간펜 완료" (이 기기에 저장)');
  ok(/He was late yesterday\./.test((els.app.innerHTML.match(/📷 학습지 사진<\/h3>([\s\S]*?)<\/section>/) || ['', ''])[1]), '도착한 첨삭이 사진 카드에 보임');
  ok(T.wsReqPending().length === 0 && T.WSR.timer === null, '완료되면 폴링 중단');
  // 다시 보내기: 같은 파일 덮어씀, requestedAt 갱신, 예전 첨삭으로는 완료가 안 됨 → 파일 status done이면 완료
  await new Promise(r => setTimeout(r, 1100));
  // 완료 뒤 같은 사진: 비활성 그대로 / 새 사진: 다시 활성 "빨간펜 받기"
  await T.wspPut(d2, 'data:image/jpeg;base64,NEW2');
  click({ tab: 'worksheet' });
  ok(reqBtn() === '<button class="primary wsreqbtn" data-act="wsreq">빨간펜 받기</button>' && /다시 누르면 이 날짜 요청을 지금 사진으로 바꿔 보내요/.test(reqCard()), '새 사진을 올리면 버튼 다시 활성 + 다시 보내기 안내');
  await T.wsReqSend(d2);
  const rq2 = JSON.parse(reqFiles[reqName]);
  ok(rq2.requestedAt > rq.requestedAt && rq2.status === 'sent' && T.wsReqStatus(d2) === 'sent' && Object.keys(reqFiles).filter(k => k.indexOf('worksheet-request-' + d2) === 0).length === 1, '다시 보내기: 같은 날짜 파일 덮어씀, requestedAt 갱신, 상태 sent');
  ok(/<span class="wsstep on" aria-current="step">보냈어요<\/span>/.test(reqCard()), '다시 보내면 단계가 "보냈어요"로');
  rq2.status = 'done'; reqFiles[reqName] = JSON.stringify(rq2);
  await T.wsReqTick();
  ok(T.wsReqStatus(d2) === 'done' && /aria-current="step">완료</.test(reqCard()), '요청 파일 status done → 완료');
  // 실패: 토큰(401)·권한(403)·네트워크 → syncReason + 채팅 대안, sent로 표시 안 함
  await T.wspPut(d4, 'data:image/jpeg;base64,ORIG4');
  listeners.change.forEach(f => f({ target: { id: 'wsDate', value: d4, dataset: {} } }));
  fail.patch = 401;
  await T.wsReqSend(d4);
  rc = reqCard();
  ok(!T.wsReqStatus(d4) && !/wssteps/.test(rc) && rc.indexOf('GitHub 토큰이 올바르지 않거나 만료됐어요') >= 0 && rc.indexOf('급하면 제니와의 채팅으로 학습지 사진을 보내 주세요.') >= 0 && /class="msg err"/.test(rc), '토큰 실패: 이유 + 채팅 대안, sent 아님');
  fail.patch = 403;
  await T.wsReqSend(d4);
  ok(!T.wsReqStatus(d4) && reqCard().indexOf('Gists를 &quot;Read and write&quot;로') >= 0 && reqCard().indexOf('급하면 제니와의 채팅으로') >= 0, '권한 실패: 이유 + 채팅 대안');
  fail.patch = 0; fail.net = true;
  await T.wsReqSend(d4);
  ok(!T.wsReqStatus(d4) && reqCard().indexOf('GitHub에 연결하지 못했어요') >= 0 && reqCard().indexOf('급하면 제니와의 채팅으로') >= 0 && T.WSR.busy === '' && /data-act="wsreq">빨간펜 받기</.test(reqCard()), '네트워크 실패: 이유 + 채팅 대안, 버튼 다시 누를 수 있음');
  fail.net = false;
  ok(!reqFiles['worksheet-request-' + d4 + '.json'], '실패하면 요청 파일도 없음');
  // 폴링 중 실패는 조용히 (상태 그대로)
  await T.wsReqSend(d4);
  ok(T.wsReqStatus(d4) === 'sent', '다시 누르면 성공');
  fail.net = true;
  await T.wsReqTick();
  fail.net = false;
  ok(T.wsReqStatus(d4) === 'sent' && !/msg err/.test(reqCard()), '폴링 실패는 조용히 넘어감 (상태 그대로, 오류 문구 없음)');
  // 예전 기록(sig 없음): 지금 사진을 보낸 사진으로 보고 잠금 → 새 사진이면 다시 활성
  delete T.wsreq()[d4].sig;
  click({ tab: 'worksheet' });
  ok(reqBtn() === '<button class="primary wsreqbtn reqlock" data-act="wsreq" disabled>✓ 요청 보냈어요</button>' && JSON.parse(storage.be_ws_req_v1)[d4].sig === T.phSig('data:image/jpeg;base64,ORIG4'), '예전 기록(sig 없음)도 비활성 "✓ 요청 보냈어요" (지금 사진을 보낸 사진으로 저장)');
  await T.wspPut(d4, 'data:image/jpeg;base64,ORIG4b');
  click({ tab: 'worksheet' });
  ok(reqBtn() === '<button class="primary wsreqbtn" data-act="wsreq">빨간펜 받기</button>', '예전 기록도 새 사진이면 다시 활성');
  // 다른 날짜는 따로: 요청 없는 새 날짜는 활성
  await T.wspPut(d6, 'data:image/jpeg;base64,ORIG6');
  listeners.change.forEach(f => f({ target: { id: 'wsDate', value: d6, dataset: {} } }));
  ok(reqBtn() === '<button class="primary wsreqbtn" data-act="wsreq">빨간펜 받기</button>', '새 날짜는 버튼 활성 (날짜별 상태)');
  // 용량 초과: 마지막 단계도 크면 보내지 않고 안내
  await T.wspPut(d6, 'data:image/jpeg;base64,ORIG6');
  listeners.change.forEach(f => f({ target: { id: 'wsDate', value: d6, dataset: {} } }));
  const patchBig = patchBodies.length;
  T.WSR.enc = encBy(1000);
  await T.wsReqSend(d6);
  ok(patchBodies.length === patchBig && !T.wsReqStatus(d6) && !reqFiles['worksheet-request-' + d6 + '.json'] && reqCard().indexOf('사진이 너무 커요. 밝은 곳에서 한 장만 다시 찍거나, 제니와의 채팅으로 사진을 보내 주세요.') >= 0, '용량 초과: 전송 안 함 + 다시 찍기/채팅 안내');
  // canvas 없는 환경에서 기본(브라우저) 압축을 쓰면 실패 안내로 끝남
  T.WSR.enc = null;
  await T.wsReqSend(d6);
  ok(!T.wsReqStatus(d6) && /사진을 줄이지 못했어요/.test(reqCard()) && reqCard().indexOf('급하면 제니와의 채팅으로') >= 0, 'Image/canvas 없으면 압축 실패 안내 (실제 압축은 브라우저 전용)');
  // 메인 JSON·기존 데이터 보존
  await T.syncNow();
  const g13 = JSON.parse(gist.content);
  ok(g13.version === 5 && Object.keys(g13).sort().join(',') === 'app,days,deleted,diary,items,talk,updatedAt,version,worksheet' && gist.content.indexOf('data:image') < 0 && gist.content.indexOf('worksheet-request') < 0 && gist.content.indexOf('be_ws_req') < 0, '메인 JSON: version 5·최상위 키 그대로, 사진·요청 상태 없음');
  ok(orig.every(o => g13.items.some(x => x.id === o.id && x.en === o.en)) && g13.worksheet.entries.some(e => e.id === 'ws-' + d2), '기존 85개·첨삭 그대로');
  let exp13 = null; ctx.Blob = function (p) { exp13 = JSON.parse(p[0]); };
  T.exportData();
  ok(exp13 && JSON.stringify(exp13).indexOf('data:image') < 0 && JSON.stringify(exp13).indexOf('worksheet-request') < 0, '백업 파일에도 사진·요청 없음');
  ok(!/@keyframes|animation\s*:/.test(html) && !/\.(wsreq|wsstep|wssteps|wsarr)[^{]*\{[^}]*(animation|transition)/.test(html), '빨간펜 단계 표시에 움직이는 효과 없음');
  ok(!/ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}/.test(html) && !/@gmail\.com/.test(html), '토큰·개인 메일 없음');
  if (T.WSR.timer) { clearTimeout(T.WSR.timer); T.WSR.timer = null; }
  [d2, d4, d6].forEach(d => T.wspPut(d, ''));

  console.log('14) 일기: 손글씨 사진만으로 저장·도장·아카이브·Gist(사진 없음)·글+사진 회귀');
  const goDy = d => listeners.change.forEach(f => f({ target: { id: 'dyDate', value: d, dataset: {} } }));
  const arc14 = () => els.app.innerHTML.split('🗂 일기 아카이브')[1] || '';
  click({ tab: 'diary' });
  const p2 = T.dayStr(-2), p11 = T.dayStr(-11), p13 = T.dayStr(-13);
  // 사진도 글도 없으면 안내만
  goDy(p11);
  const n14 = T.diary().entries.length;
  T.DIARY_UI.draft = '  \n ';
  click({ act: 'diarysave' });
  ok(T.diary().entries.length === n14 && /손글씨 사진을 올리거나, 일기를 3~4줄 써 주세요/.test(els.app.innerHTML), '사진·글 모두 없으면 저장 안 함 + 안내');
  // 사진만 저장 (기분도 같이)
  const st14 = T.diaryStreak();
  await T.phPut(p2, 'data:image/jpeg;base64,PHOTO2');
  goDy(p2);
  click({ act: 'dymood', v: 'good' });
  T.DIARY_UI.draft = '';
  click({ act: 'diarysave' });
  const e14 = T.diary().entries.find(e => e.id === 'dy-' + p2);
  ok(e14 && e14.text === '' && e14.photo === true && e14.date === p2 && e14.mood === 'good' && typeof e14.qid === 'string', '사진만 저장: 빈 text + photo:true + 기분 저장');
  ok(/📷 손글씨 사진만으로 저장했어요\. /.test(els.app.innerHTML) && els.app.innerHTML.indexOf(p2 + ' 일기 도장 ✓') >= 0, '저장 메시지: 사진만 저장했음 + 도장');
  ok(JSON.parse(storage.be_diary_v1).entries.some(e => e.id === 'dy-' + p2 && e.photo === true) && storage.be_diary_v1.indexOf('data:image') < 0, '이 기기 일기 저장소에도 사진 데이터는 없음 (표시만)');
  ok(T.diaryStreak() > st14 && T.diaryStreak() >= 4, '사진만 저장한 날도 연속 기록에 반영 (' + st14 + '→' + T.diaryStreak() + ')');
  ok(!/아직 첨삭 전이에요/.test(els.app.innerHTML) && !/옮겨 적어 주세요/.test(els.app.innerHTML) && /빨간펜 받기를 누르면 제니 선생님이 사진 속 글을 읽고 첨삭해요/.test(els.app.innerHTML) && /data-act="dyreq"/.test(els.app.innerHTML), '사진만 저장한 날: 옮겨 적기 대신 빨간펜 받기 안내 + 버튼');
  ok(/<button id="dySave" data-act="diarysave" disabled>✓ 저장됨<\/button>/.test(els.app.innerHTML), '사진만 저장해도 "✓ 저장됨" 비활성');
  // 같은 상태로 다시 저장하면 그대로
  const u14 = e14.updatedAt;
  T.DIARY_UI.draft = '';
  click({ act: 'diarysave' });
  ok(/이미 저장됐어요/.test(els.app.innerHTML) && e14.updatedAt === u14, '사진만 그대로 다시 저장하면 "이미 저장됐어요"');
  // 저장된 사진만 일기도 기분은 바로 저장
  await new Promise(r => setTimeout(r, 5));
  click({ act: 'dymood', v: 'calm' });
  ok(e14.mood === 'calm' && e14.updatedAt > u14 && /기분을 저장했어요/.test(els.app.innerHTML), '사진만 일기: 기분만 바꿔도 바로 저장');
  // 도장: 이번 달이면 달력에 그날 도장
  const p2d = new Date(); p2d.setDate(p2d.getDate() - 2);
  if (p2d.getMonth() === new Date().getMonth()) ok(els.app.innerHTML.indexOf('aria-label="' + (p2d.getMonth() + 1) + '월 ' + p2d.getDate() + '일 일기"') >= 0, '달력: 사진만 저장한 날 "일기" 도장');
  else ok(true, '달력: (지난달이라 연속 기록으로 확인)');
  // 아카이브
  let ar14 = arc14();
  const row14 = (ar14.match(new RegExp('data-id="dy-' + p2 + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(row14.indexOf('<span class="dysum">📷 손글씨 사진만 있어요</span>') >= 0 && /😌 평온/.test(row14) && !/📷 사진<\/span>/.test(row14) && !/첨삭 전/.test(row14) && !/undefined|NaN/.test(row14), '아카이브: "📷 손글씨 사진만 있어요" + 기분 (사진 배지 없음)');
  ok(T.diaryArcAll().filter(x => x.date === p2).length === 1, '아카이브: 같은 날이 두 번 나오지 않음');
  click({ act: 'dyopen', id: 'dy-' + p2 });
  ar14 = arc14();
  ok(/글 없이 사진만 올린 날이에요/.test(ar14) && !/<img/.test(ar14) && ar14.indexOf('PHOTO2') < 0, '펼쳐도 사진은 안 보임 (글만)');
  click({ act: 'dyopen', id: 'dy-' + p2 });
  // Gist: 사진 데이터 없음, version 5·최상위 키 그대로, 기존 일기·첨삭·요약 보존
  const before14 = JSON.parse(gist.content).diary.entries.filter(e => e.id !== 'dy-' + p2);
  await T.syncNow();
  const g14 = JSON.parse(gist.content), ge14 = g14.diary.entries.find(e => e.id === 'dy-' + p2);
  ok(ge14 && ge14.text === '' && ge14.photo === true && ge14.mood === 'calm', 'Gist: 사진만 일기는 빈 text + photo:true 로 올라감');
  ok(gist.content.indexOf('data:image') < 0 && gist.content.indexOf('PHOTO2') < 0, 'Gist에 사진 데이터 없음');
  ok(g14.version === 5 && Object.keys(g14).sort().join(',') === 'app,days,deleted,diary,items,talk,updatedAt,version,worksheet', 'Gist: version 5·최상위 키 그대로');
  ok(before14.every(b => { const g = g14.diary.entries.find(e => e.id === b.id); return g && g.text === b.text && g.correction === b.correction && g.summary === b.summary && g.title === b.title; }), 'Gist: 기존 일기·첨삭·요약 보존');
  // 다른 기기(사진 없음)에서: 합치기·아카이브·도장이 깨지지 않음
  const MP = T.mergeDiary({ entries: [] }, { entries: [ge14] }).entries[0];
  ok(MP && MP.text === '' && MP.photo === true, '합치기: 빈 text 일기도 그대로 받음');
  await T.phPut(p2, '');
  click({ tab: 'diary' });
  ar14 = arc14();
  const row14b = (ar14.match(new RegExp('data-id="dy-' + p2 + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(row14b.indexOf('📷 손글씨 사진만 있어요') >= 0 && !/📷 사진<\/span>/.test(row14b) && T.diaryStreak() >= 4, '사진이 없는 기기: 아카이브 표시·연속 기록 그대로');
  click({ act: 'dyopen', id: 'dy-' + p2 });
  ok(/글 없이 사진만 올린 날이에요/.test(arc14()) && !/<img/.test(arc14()), '사진이 없는 기기: 펼치면 글 안내만');
  click({ act: 'dyopen', id: 'dy-' + p2 });
  // 백업: 사진만 일기 포함, 사진 데이터는 없음 / 가져오기도 받음
  await T.phPut(p2, 'data:image/jpeg;base64,PHOTO2');
  let exp14 = null; ctx.Blob = function (p) { exp14 = JSON.parse(p[0]); };
  T.exportData();
  ok(exp14 && exp14.diary.entries.some(e => e.id === 'dy-' + p2 && e.photo === true && e.text === '') && JSON.stringify(exp14).indexOf('data:image') < 0, '백업: 사진만 일기 포함, 사진 데이터 없음');
  const ip14 = T.importPlan({ items: [], diary: { entries: [{ id: 'dy-2026-09-01', date: '2026-09-01', text: '', photo: true }, { id: 'dy-2026-09-02', date: '2026-09-02', text: '' }] } });
  ok(ip14 && ip14.diaryAdd.length === 1 && ip14.diaryAdd[0].id === 'dy-2026-09-01', '가져오기: 사진만 일기는 받고, 표시 없는 빈 일기는 건너뜀');
  // 첨삭 받은 일기는 잠금 (사진이 있어도 빈 글로 못 덮음)
  click({ act: 'dytoday' });
  await T.phPut(today, 'data:image/jpeg;base64,TODAY');
  const lk = T.diary().entries.find(e => e.id === 'dy-' + today), lk0 = JSON.stringify([lk.text, lk.correction, lk.feedback, lk.photo]);
  T.DIARY_UI.draft = '';
  click({ act: 'diarysave' });
  ok(JSON.stringify([lk.text, lk.correction, lk.feedback, lk.photo]) === lk0 && lk.text && /첨삭을 받은 일기는 고칠 수 없어요/.test(els.app.innerHTML), '첨삭 받은 일기: 사진이 있어도 빈 글로 덮지 못함');
  await T.phPut(today, '');
  // 회귀: 글 + 사진 (기존 흐름)
  await T.phPut(p13, 'data:image/jpeg;base64,PHOTO13');
  goDy(p13);
  T.DIARY_UI.draft = 'I wrote it by hand.\nThen I typed it here.';
  click({ act: 'diarysave' });
  const e13 = T.diary().entries.find(e => e.id === 'dy-' + p13);
  ok(e13 && e13.text === 'I wrote it by hand.\nThen I typed it here.' && !('photo' in e13) && /저장했어요\. /.test(els.app.innerHTML) && !/사진만으로 저장했어요/.test(els.app.innerHTML) && /제니 선생님이 첨삭하면/.test(els.app.innerHTML), '글+사진: 예전처럼 글로 저장 (photo 표시 없음)');
  const r13 = (arc14().match(new RegExp('data-id="dy-' + p13 + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(r13.indexOf('<span class="dysum">I wrote it by hand.</span>') >= 0 && /첨삭 전/.test(r13) && !/📷 사진<\/span>/.test(r13) && !/<img/.test(r13), '글+사진 아카이브: 요약·첨삭 전 (사진 배지·사진 없음)');
  // 사진만 일기에 나중에 글을 옮겨 적으면 일반 일기로
  goDy(p2);
  T.DIARY_UI.draft = 'I copied my handwriting here.';
  click({ act: 'diarysave' });
  ok(e14.text === 'I copied my handwriting here.' && !('photo' in e14) && e14.mood === 'calm' && /다시 저장했어요\./.test(els.app.innerHTML) && !/고쳐서 저장/.test(els.app.innerHTML), '사진만 일기에 글을 더하면 일반 일기 (photo 표시 빠짐, 기분 유지)');
  await T.syncNow();
  const g14b = JSON.parse(gist.content);
  ok(g14b.diary.entries.find(e => e.id === 'dy-' + p2).text === 'I copied my handwriting here.' && !('photo' in g14b.diary.entries.find(e => e.id === 'dy-' + p2)) && gist.content.indexOf('data:image') < 0 && g14b.version === 5, 'Gist: 옮겨 적은 글 올라감, 사진 데이터 없음');
  [p2, p13].forEach(d => T.phPut(d, ''));

  console.log('15) 일기: 저장 버튼 라벨(저장→✓ 저장됨→다시 저장)·빨간펜 받기(별도 Gist 파일·자동 저장·단계·완료·재전송 막기·실패 안내)');
  const q1 = T.dayStr(-25), q2 = T.dayStr(-26), q3 = T.dayStr(-27);
  const dyCard = () => (els.app.innerHTML.match(/<div class="wsreq dyreq">([\s\S]*?)<\/div>/) || ['', ''])[1];
  const dySaveBtn = () => (els.app.innerHTML.match(/<button id="dySave"[^>]*>[^<]*<\/button>/) || [''])[0];
  const dyIn = v => listeners.input.forEach(f => f({ target: { id: 'dyIn', value: v, dataset: {} } }));
  ok(![q1, q2, q3].some(d => T.diary().entries.some(e => e.date === d)), '테스트 날짜(25~27일 전)는 비어 있음');
  // 라벨 상태 전이
  goDy(q1);
  ok(dySaveBtn() === '<button id="dySave" data-act="diarysave">저장</button>' && !/이미 저장됐어요/.test(els.app.innerHTML), '처음: "저장" 버튼 (활성)');
  ok(!/data-act="dyreq"/.test(els.app.innerHTML) && /손글씨 사진을 올리면 <b>빨간펜 받기<\/b>/.test(dyCard()), '사진 없으면 빨간펜 버튼 없이 사진 올리라는 안내');
  const patch15 = patchBodies.length;
  await T.dyReqSend(q1);
  ok(patchBodies.length === patch15 && !T.dyReqStatus(q1) && /먼저 손글씨 일기 사진을 올려 주세요/.test(dyCard()) && !T.diary().entries.some(e => e.date === q1), '사진 없이 빨간펜: 전송·자동 저장 안 하고 안내');
  T.DIARY_UI.draft = 'I read a book.';
  click({ act: 'diarysave' });
  ok(dySaveBtn() === '<button id="dySave" data-act="diarysave" disabled>✓ 저장됨</button>' && /<p id="dySaveHint"[^>]*>이미 저장됐어요\. 고칠 내용이 있을 때만 다시 저장해 주세요\.<\/p>/.test(els.app.innerHTML) && T.dySaveState(T.diary().entries.find(e => e.date === q1)) === 'saved', '저장 후: "✓ 저장됨" 비활성 + 이미 저장됐다는 안내');
  els.dySave = makeEl('dySave'); els.dySaveHint = makeEl('dySaveHint'); els.dySave.disabled = true;
  const html15 = els.app.innerHTML;
  dyIn('I read a good book.');
  ok(els.dySave.textContent === '다시 저장' && els.dySave.disabled === false && els.dySaveHint.textContent === '' && els.app.innerHTML === html15, '글을 고치면 버튼만 "다시 저장"으로 활성 (화면 전체 다시 그리지 않음)');
  dyIn('I read a book.');
  ok(els.dySave.textContent === '✓ 저장됨' && els.dySave.disabled === true && /이미 저장됐어요/.test(els.dySaveHint.textContent), '원래 글로 되돌리면 다시 "✓ 저장됨" 비활성');
  dyIn('I read a good book.');
  delete els.dySave; delete els.dySaveHint;
  click({ act: 'diarysave' });
  ok(T.diary().entries.find(e => e.date === q1).text === 'I read a good book.' && /다시 저장했어요\./.test(els.app.innerHTML) && !/고쳐서 저장/.test(els.app.innerHTML) && /disabled>✓ 저장됨</.test(dySaveBtn()), '다시 저장: "다시 저장했어요." 후 다시 "✓ 저장됨"');
  T.DIARY_UI.draft = 'I read a good book!';
  click({ tab: 'diary' });
  ok(dySaveBtn() === '<button id="dySave" data-act="diarysave">다시 저장</button>', '고친 내용이 남아 있으면 다시 그려도 "다시 저장"');
  // 빨간펜 받기: 사진 있음 → 큰 버튼
  await T.phPut(q2, 'data:image/jpeg;base64,DYPH2');
  goDy(q2);
  ok(/<button class="primary wsreqbtn" data-act="dyreq">빨간펜 받기<\/button>/.test(dyCard()) && dyCard().indexOf('제니가 1시간마다 확인해요. 보통 1시간 안팎이면 첨삭이 와요.') >= 0 && /공개되지 않아요/.test(dyCard()) && /약 480KB/.test(dyCard()), '사진 있으면 "빨간펜 받기" 버튼 + 예상 시간·용량·비공개 안내');
  ok(!/wssteps/.test(dyCard()) && !/옮겨 적어 주세요/.test(els.app.innerHTML), '보내기 전에는 단계 표시 없음, 옮겨 적기 안내 없음');
  // 토큰 없음
  T.SY.token = '';
  click({ tab: 'diary' });
  ok(/data-act="dyreq" disabled>빨간펜 받기/.test(dyCard()) && /설정 탭에서 동기화 토큰을 먼저 넣어 주세요/.test(dyCard()) && /data-tab="settings"/.test(dyCard()) && /제니와의 채팅으로 일기 사진을 보내 주세요/.test(dyCard()), '토큰 없으면 비활성 + 설정 안내 + 채팅 대안');
  await T.dyReqSend(q2);
  ok(patchBodies.length === patch15 && !T.dyReqStatus(q2) && !T.diary().entries.some(e => e.date === q2), '토큰 없으면 전송·자동 저장 안 함');
  T.SY.token = 'fake';
  // 전송: 저장 안 된 날 → 사진만으로 자동 저장 후 별도 파일 PATCH
  click({ tab: 'diary' });
  click({ act: 'dymood', v: 'tired' });
  T.DYR.enc = encBy(600);
  const main15 = gist.content, st15 = T.diaryStreak();
  const sendDy = T.dyReqSend(q2);
  ok(T.DYR.busy === q2 && /data-act="dyreq" disabled>보내는 중…/.test(dyCard()), '보내는 중: 버튼 비활성 "보내는 중…"');
  await T.dyReqSend(q2);
  await sendDy;
  const dyName = 'diary-request-' + q2 + '.json';
  const dyPatches = patchBodies.slice(patch15);
  ok(T.dyReqFileName('2026-12-28') === 'diary-request-2026-12-28.json' && dyPatches.length === 1 && Object.keys(dyPatches[0].files).join(',') === dyName, '중복 없이 PATCH 1번, 별도 파일 diary-request-YYYY-MM-DD.json만');
  const dq = JSON.parse(reqFiles[dyName]);
  ok(Object.keys(dq).sort().join(',') === 'date,kind,mood,photo,qid,requestedAt,status' && dq.kind === 'diary-request' && dq.date === q2 && dq.status === 'sent' && dq.mood === 'tired' && dq.qid === T.diaryQFor(q2).id && /^\d{4}-\d{2}-\d{2}T.*Z$/.test(dq.requestedAt), '요청 내용: kind·date·requestedAt(ISO)·status sent·photo·mood·qid (글 없으면 text 없음)');
  ok(dq.photo.indexOf(PFX) === 0 && dq.photo.length === 600000, '압축한 사진(650000자 이하)이 요청 파일에');
  const a15 = T.diary().entries.find(e => e.id === 'dy-' + q2);
  ok(a15 && a15.text === '' && a15.photo === true && a15.mood === 'tired' && T.diaryStreak() >= st15 && /사진만으로 일기를 저장하고/.test(dyCard()) && dyCard().indexOf(q2 + ' 일기 도장 ✓') >= 0 && /빨간펜 요청을 보냈어요/.test(dyCard()), '저장 안 된 날: 사진만으로 자동 저장(도장·기분) 후 전송');
  ok(/disabled>✓ 저장됨</.test(dySaveBtn()), '자동 저장 뒤 저장 버튼은 "✓ 저장됨"');
  ok(gist.content === main15 && gist.content.indexOf('data:image') < 0 && gist.content.indexOf('diary-request') < 0, '메인 JSON은 전송으로 바뀌지 않음, 사진·요청 없음');
  ok(T.dyReqStatus(q2) === 'sent' && JSON.parse(storage.be_dy_req_v1)[q2].requestedAt === dq.requestedAt && !(storage.be_ws_req_v1 || '').includes(q2 + '"'), '상태 sent를 이 기기(be_dy_req_v1, 학습지와 따로)에 저장');
  ok(/<span class="wsstep on" aria-current="step">보냈어요<\/span><span class="wsarr" aria-hidden="true">→<\/span><span class="wsstep">첨삭 중<\/span>/.test(dyCard()), '단계 표시: 보냈어요(강조) → 첨삭 중 → 완료 (학습지와 같은 UI)');
  ok(/<button class="primary wsreqbtn reqlock" data-act="dyreq" disabled>✓ 요청 보냈어요<\/button>/.test(dyCard()) && !/다시 누르면/.test(dyCard()) && /다른 사진으로 바꾸면 다시 보낼 수 있어요/.test(dyCard()), '일기: 보낸 뒤 버튼 회색·비활성 "✓ 요청 보냈어요"');
  ok(JSON.parse(storage.be_dy_req_v1)[q2].sig === T.phSig('data:image/jpeg;base64,DYPH2') && JSON.stringify(T.wsReqClean(JSON.parse(storage.be_dy_req_v1))[q2]) === JSON.stringify(T.dyreq()[q2]), '일기: 상태·보낸 사진 표시를 이 기기에 저장 (새로고침해도 유지)');
  const patchDyLock = patchBodies.length;
  await T.dyReqSend(q2);
  ok(patchBodies.length === patchDyLock && /이미 빨간펜 요청을 보냈어요/.test(dyCard()), '일기: 같은 사진으로는 다시 보내지 않음');
  // 새 사진으로 바꾸면 다시 활성 → 원래 사진으로 되돌리면 다시 비활성
  await T.phPut(q2, 'data:image/jpeg;base64,DYPH2NEW');
  click({ tab: 'diary' });
  ok(/<button class="primary wsreqbtn" data-act="dyreq">빨간펜 받기<\/button>/.test(dyCard()) && /다시 누르면 이 날짜 요청을 지금 사진으로 바꿔 보내요/.test(dyCard()), '일기: 새 사진이면 버튼 다시 활성');
  await T.phPut(q2, 'data:image/jpeg;base64,DYPH2');
  click({ tab: 'diary' });
  ok(/data-act="dyreq" disabled>✓ 요청 보냈어요</.test(dyCard()), '일기: 보낸 사진 그대로면 비활성');
  ok(T.DYR.timer !== null && T.dyReqPending().join(',') === q2, '60초 폴링 시작');
  ok(/dyReqPollStart\(\); \/\/ 일기 빨간펜 요청도/.test(html), '페이지를 열면 남은 일기 요청 폴링 재개');
  // 첨삭 중
  const dr1 = JSON.parse(reqFiles[dyName]); dr1.status = 'reviewing'; reqFiles[dyName] = JSON.stringify(dr1);
  await T.dyReqTick();
  ok(T.dyReqStatus(q2) === 'reviewing' && /<span class="wsstep past">✓ 보냈어요<\/span>[\s\S]*<span class="wsstep on" aria-current="step">첨삭 중<\/span>/.test(dyCard()), '요청 파일 status reviewing → "첨삭 중"');
  ok(/<button class="primary wsreqbtn reqlock" data-act="dyreq" disabled>✓ 첨삭 중<\/button>/.test(dyCard()) && T.PH.map[q2], '일기: 첨삭 중 버튼 회색·비활성 "✓ 첨삭 중", 사진은 아직 남아 있음');
  // 완료: Jenny가 사진을 읽어 text(옮긴 글)·correction·feedback을 넣음 (updatedAt은 그대로여도 빈 글을 채움)
  const gd15 = JSON.parse(gist.content), je = gd15.diary.entries.find(e => e.id === 'dy-' + q2);
  ok(je && je.text === '' && je.photo === true && gist.content.indexOf('DYPH2') < 0, '동기화된 메인 JSON엔 사진만 일기 표시만 (사진 데이터 없음)');
  je.text = 'I walk to work today.\nIt was cold.'; je.correction = 'I walked to work today.\nIt was cold.'; je.feedback = 'Past tense!'; je.feedbackAt = new Date(Date.parse(dq.requestedAt) + 500).toISOString();
  gist.content = JSON.stringify(gd15);
  await T.dyReqTick();
  const a15b = T.diary().entries.find(e => e.id === 'dy-' + q2);
  ok(T.dyReqStatus(q2) === 'done' && /<span class="wsstep past">✓ 첨삭 중<\/span>[\s\S]*<span class="wsstep on" aria-current="step">완료<\/span>/.test(dyCard()), '첨삭 도착 → "완료"');
  ok(T.dyReqPending().length === 0 && T.DYR.timer === null, '완료되면 폴링 중단');
  ok(a15b.text === 'I walk to work today.\nIt was cold.' && a15b.correction && /<del class="rpdel">walk<\/del> <ins class="rpins">walked<\/ins>/.test(els.app.innerHTML) && /Past tense!/.test(els.app.innerHTML), '옮긴 글이 들어와 빨간 펜(원문 vs 고친 문장)·한마디 표시');
  await new Promise(r => setTimeout(r, 0));
  click({ tab: 'diary' });
  ok(/<button class="primary wsreqbtn reqlock" data-act="dyreq" disabled>✓ 빨간펜 완료<\/button>/.test(dyCard()) && !/data-act="dyreq">/.test(els.app.innerHTML) && /첨삭을 받은 일기예요/.test(dyCard()), '첨삭 받은 일기: 버튼 회색·비활성 "✓ 빨간펜 완료" + 안내');
  ok(!T.PH.map[q2] && !(storage.be_diary_photo_v1 || '').includes(q2) && els.app.innerHTML.indexOf('DYPH2') < 0, '첨삭 완료 → 이 기기의 그날 일기 사진 정리(삭제), 화면에도 없음');
  ok(a15b.text && a15b.correction && T.diary().entries.find(e => e.id === 'dy-' + q2).correction === a15b.correction, '사진을 지워도 원문·교정문 글은 그대로');
  ok(T.diaryRwList().some(e => e.date === q2) && T.diaryWrongAll().some(x => x.e.date === q2 && x.w.from === 'walk' && x.w.to === 'walked'), '다시 쓰기 미션·복습(틀린 표현)에 들어감');
  T.DIARY_UI.more = true; T.DIARY_UI.q = ''; click({ tab: 'diary' });
  const r15 = (arc14().match(new RegExp('data-id="dy-' + q2 + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(r15.indexOf('<span class="dysum">I walk to work today.</span>') >= 0 && /✍ 첨삭/.test(r15) && !/사진만 있어요/.test(r15) && !/📷 사진<\/span>/.test(r15), '아카이브: 옮긴 글 요약 + 첨삭 배지 (사진 배지 없음)');
  click({ act: 'dyopen', id: 'dy-' + q2 });
  const r15o = (arc14().match(new RegExp('data-id="dy-' + q2 + '"[\\s\\S]*?</li>')) || [''])[0];
  ok(/I walk to work today\./.test(r15o) && /<b>고친 문장<\/b> I walked to work today\./.test(r15o) && !/<img/.test(r15o), '아카이브 펼침: 원문·교정문 글만 (사진 없음)');
  click({ act: 'dyopen', id: 'dy-' + q2 });
  // 첨삭 끝난 날에 사진을 다시 올려도 다시 보내지 않음
  await T.phPut(q2, 'data:image/jpeg;base64,DYPH2AGAIN');
  const patchDone = patchBodies.length;
  await T.dyReqSend(q2);
  ok(patchBodies.length === patchDone && /이미 첨삭을 받은 일기예요/.test(dyCard()), '이미 첨삭 받은 일기는 다시 보내기 막고 안내');
  // 실패 안내: 너무 큼 / 토큰 실패 (자동 저장도 전송도 안 함)
  await T.phPut(q3, 'data:image/jpeg;base64,DYPH3');
  goDy(q3);
  T.DYR.enc = encBy(1000);
  await T.dyReqSend(q3);
  ok(!T.dyReqStatus(q3) && !reqFiles['diary-request-' + q3 + '.json'] && !T.diary().entries.some(e => e.date === q3) && dyCard().indexOf('사진이 너무 커요. 밝은 곳에서 한 장만 다시 찍거나, 제니와의 채팅으로 사진을 보내 주세요.') >= 0, '용량 초과: 전송 안 함 + 다시 찍기/채팅 안내');
  T.DYR.enc = null;
  await T.dyReqSend(q3);
  ok(!T.dyReqStatus(q3) && /사진을 줄이지 못했어요\. 사진을 다시 찍어 올리거나/.test(dyCard()), '압축 실패: 다시 찍기/채팅 안내');
  T.DYR.enc = encBy(600); fail.patch = 401;
  await T.dyReqSend(q3);
  fail.patch = 0;
  ok(!T.dyReqStatus(q3) && dyCard().indexOf('GitHub 토큰이 올바르지 않거나 만료됐어요') >= 0 && dyCard().indexOf('급하면 제니와의 채팅으로 일기 사진을 보내 주세요.') >= 0 && T.DYR.busy === '' && /data-act="dyreq">빨간펜 받기</.test(dyCard()), '토큰 실패: 이유 + 채팅 대안, 다시 누를 수 있음');
  // 직접 쓴 글이 있으면 text도 같이
  T.DIARY_UI.draft = 'I drank green tea.';
  click({ act: 'diarysave' });
  await T.dyReqSend(q3);
  const dq3 = JSON.parse(reqFiles['diary-request-' + q3 + '.json']);
  ok(dq3.text === 'I drank green tea.' && dq3.kind === 'diary-request' && !('mood' in dq3) && T.dyReqStatus(q3) === 'sent', '직접 쓴 글이 있으면 요청에 text 포함');
  // 메인 JSON·백업: 사진·요청 없음, version 5
  await T.syncNow();
  const g15 = JSON.parse(gist.content);
  ok(g15.version === 5 && Object.keys(g15).sort().join(',') === 'app,days,deleted,diary,items,talk,updatedAt,version,worksheet' && gist.content.indexOf('data:image') < 0 && gist.content.indexOf('diary-request') < 0 && gist.content.indexOf('be_dy_req') < 0, '메인 JSON: version 5·최상위 키 그대로, 사진·요청 상태 없음');
  let exp15 = null; ctx.Blob = function (p) { exp15 = JSON.parse(p[0]); };
  T.exportData();
  ok(exp15 && JSON.stringify(exp15).indexOf('data:image') < 0 && JSON.stringify(exp15).indexOf('diary-request') < 0 && exp15.diary.entries.some(e => e.id === 'dy-' + q2 && e.correction), '백업 파일에도 사진·요청 없음 (첨삭은 포함)');
  if (T.DYR.timer) { clearTimeout(T.DYR.timer); T.DYR.timer = null; }
  [q2, q3].forEach(d => T.phPut(d, ''));

  console.log('\n결과: PASS ' + passes + ' / FAIL ' + fails);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ERROR ' + e.stack); process.exit(1); });
