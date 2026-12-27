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
  'loadTalkPrefFrom: loadTalkPrefFrom, talkTick: talkTick };\n  ' + hook);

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
async function fetchMock(url, opt) {
  const method = (opt && opt.method) || 'GET';
  const resp = (status, data) => ({ ok: status < 300, status, json: async () => data, text: async () => JSON.stringify(data) });
  if (url.indexOf('https://api.github.com/gists?') === 0) return resp(200, [{ id: 'g1', files: { 'biz-english-data.json': {} } }]);
  if (url === 'https://api.github.com/gists/g1' && method === 'GET') return resp(200, { id: 'g1', files: { 'biz-english-data.json': { content: gist.content, truncated: false } } });
  if (url === 'https://api.github.com/gists/g1' && method === 'PATCH') { const b = JSON.parse(opt.body); patchBodies.push(b); gist.content = b.files['biz-english-data.json'].content; return resp(200, {}); }
  return resp(404, {});
}

const win = { addEventListener() {}, scrollTo() {} };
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
  ok(/예습 표현/.test(th) && /id="talkIn"/.test(th) && /출석/.test(th), '예습 표현·문장 칸·출석 달력 그려짐');
  ok(/제니 선생님이 읽고 피드백/.test(th), '문장이 없을 때: 피드백은 제니 선생님이 읽은 뒤 온다는 안내');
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
  ok(T.talk().entries.length === 0 && /먼저 써/.test(els.app.innerHTML), '빈 문장은 저장 안 함');
  T.TALK_UI.draft = 'I would like to propose a new timeline.\nCould we move the deadline to Friday?';
  click({ act: 'talksave' });
  const e0 = T.talk().entries[0];
  ok(T.talk().entries.length === 1 && e0.date === today && e0.topic === tp.id && /new timeline/.test(e0.text), '문장 저장 (날짜·주제 함께)');
  ok(T.talk().att[today] === 1, '저장하면 오늘 출석');
  ok(T.TALK_UI.draft === '' && JSON.parse(storage.be_talk_v1).entries.length === 1, '입력칸 비움 + 이 기기에 저장');
  th = els.app.innerHTML;
  ok(/✓ 오늘 출석/.test(th) && /아직 피드백 전이에요/.test(th) && !/💬 제니 선생님 피드백/.test(th), '저장 직후: 출석 ✓, 피드백 빈 상태 안내');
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
  ok(/💬 제니 선생님 피드백/.test(th) && th.indexOf('&lt;b&gt;push back&lt;/b&gt;') >= 0 && th.indexOf('<b>push back</b>') < 0, '피드백 표시 (HTML은 글자로만 보임)');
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
  const pf0 = T.loadTalkPrefFrom({ cat: 'zz', level: 'yy', mins: 9 });
  ok(pf0.cat === 'business' && pf0.level === 'normal' && pf0.mins === 7, '이상한 설정값은 기본값(비즈니스·보통·7분)');
  click({ tab: 'talk' });
  th = els.app.innerHTML;
  ok(/제니 선생님/.test(th) && /친절하고 다정한 여자 선생님/.test(th) && /👩‍🏫/.test(th), '탭에 제니 선생님(친절하고 다정한 여자 선생님) 표시');
  ok(T.TALK_CATS.every(c => th.indexOf('data-act="talkcat" data-v="' + c.id + '"') >= 0), '주제 선택 버튼 5개');
  ok(T.TALK_LEVELS.every(l => th.indexOf('data-act="talklv" data-v="' + l.id + '"') >= 0), '난이도 선택 버튼 3개');
  ok([5, 7, 14, 21].every(m => th.indexOf('data-act="talkmin" data-v="' + m + '"') >= 0 && th.indexOf('>' + m + '분</button>') >= 0), '시간 선택 버튼 5/7/14/21분');
  click({ act: 'talkcat', v: 'travel' });
  th = els.app.innerHTML;
  const tvl = T.talkTopicFor(today, 'travel');
  ok(T.TALK_UI.pref.cat === 'travel' && JSON.parse(storage.be_talk_pref).cat === 'travel', '주제 고르면 이 기기에 저장 (be_talk_pref)');
  ok(th.indexOf('data-v="travel" class="on"') >= 0 && th.indexOf(tvl.scene) >= 0, '고른 주제(해외여행)의 오늘 상황 표시: ' + tvl.ko);
  click({ act: 'talklv', v: 'easy' });
  th = els.app.innerHTML;
  const nTasks = h => ((h.match(/<ol class="ttasks">([\s\S]*?)<\/ol>/) || ['', ''])[1].match(/<li>/g) || []).length;
  ok(nTasks(th) === 1 && /이렇게 시작해 봐/.test(th) && /한 문장만 써도/.test(th), '쉬움: 과제 1개 + 시작 표현 + 선생님 한마디');
  click({ act: 'talklv', v: 'hard' });
  th = els.app.innerHTML;
  ok(nTasks(th) === 3 && !/이렇게 시작해 봐/.test(th) && /시작 표현 없이/.test(th), '어려움: 과제 3개, 시작 표현 숨김');
  click({ act: 'talkmin', v: '14' });
  th = els.app.innerHTML;
  ok(T.TALK_UI.pref.mins === 14 && /14분 동안 문장 11개/.test(th) && T.talkGoal('easy', 5) === 2, '시간 14분 + 어려움 → 목표 11문장 (쉬움 5분 = 2)');
  // 시간 재기 (글자만 바뀜)
  ok(/⏱ 14분/.test(th) && /data-act="talktimer">시작</.test(th), '시간 재기: 시작 전 14분 표시');
  click({ act: 'talktimer' });
  th = els.app.innerHTML;
  ok(T.TALK_UI.tEnd > Date.now() && /남은 시간 14:00/.test(th) && /data-act="talktimer">멈추기</.test(th), '시작 → 남은 시간 14:00, 멈추기 버튼');
  click({ act: 'talktimer' });
  ok(T.TALK_UI.tEnd === 0 && /data-act="talktimer">시작</.test(els.app.innerHTML), '멈추기 → 다시 시작 버튼');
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
  const fbSec = (th.match(/💬 최근 피드백<\/h3>([\s\S]*?)<\/section>/) || ['', ''])[1];
  ok(T.talkFbList().map(e => e.id).join(',') === 'p1,' + e0.id && fbSec.indexOf('Good try!') >= 0 && fbSec.indexOf('push back') > fbSec.indexOf('Good try!'), '최근 피드백: 최신 피드백 먼저 (p1 → e0)');
  ok(fbSec.indexOf('I would like to change my room.') < 0 && /고친 문장 보기 ▾/.test(fbSec), '고친 문장은 접혀 있음');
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
  ok(histSec.indexOf('Could I have a window seat') < 0, '대화 기록에는 오늘 문장 빼고 지난 것만');
  // 복습 문장: 3번 따라 말하면 빠짐
  ok(T.talkReviewList().map(e => e.id).join(',') === 'p1', '복습 문장: 고친 문장이 있는 것만 (p1)');
  th = els.app.innerHTML;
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

  console.log('\n결과: PASS ' + passes + ' / FAIL ' + fails);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ERROR ' + e.stack); process.exit(1); });
