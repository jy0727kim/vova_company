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
  'dyChanges: dyChanges, dyWrongs: dyWrongs, diaryStreak: diaryStreak, diaryRwList: diaryRwList, diaryWrongAll: diaryWrongAll, phPut: phPut, PH: PH, dySummary: dySummary, dyAutoSum: dyAutoSum, dyClean: dyClean, diaryArcAll: diaryArcAll, diaryArcFiltered: diaryArcFiltered, DIARY_MOODS: DIARY_MOODS, dyMood: dyMood };\n  ' + hook);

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
  ok(T.diary().entries.length === 0 && /일기를 먼저 써 주세요/.test(els.app.innerHTML), '빈 일기는 저장 안 함');
  listeners.keydown.forEach(f => f({ key: 'Enter', target: { id: 'dyIn', value: 'I go to office  early\nand drinked coffee.', tagName: 'TEXTAREA' }, preventDefault() {} }));
  ok(T.diary().entries.length === 0, 'Enter만 누르면 저장 안 함 (줄바꿈)');
  listeners.keydown.forEach(f => f({ key: 'Enter', ctrlKey: true, target: { id: 'dyIn', value: 'I go to office  early\n\n and drinked coffee.', tagName: 'TEXTAREA' }, preventDefault() {} }));
  const d0 = T.diary().entries[0];
  ok(T.diary().entries.length === 1 && d0.id === 'dy-' + today && d0.date === today && d0.text === 'I go to office early\nand drinked coffee.' && d0.qid === q9.id, 'Ctrl+Enter로 저장: 날짜 id·질문 id, 줄바꿈 유지·빈 줄·겹친 칸 정리');
  ok(JSON.parse(storage.be_diary_v1).entries.length === 1 && storage.be_diary_draft === 'null', '이 기기(be_diary_v1)에 저장, 쓰던 글 비움');
  dh = els.app.innerHTML;
  ok(T.diaryStreak() === 1 && /class="tflame on"><span class="tfi" aria-hidden="true">🔥<\/span><span><b class="tfn">1일 연속<\/b>/.test(dh) && /✓ 오늘 일기/.test(dh), '저장하면 1일 연속, 불꽃 켜짐');
  ok((dh.match(/<span class="stamp" aria-hidden="true">일기<\/span>/g) || []).length === 1, '달력에 "일기" 도장 1개');
  ok(/아직 첨삭 전이에요/.test(dh) && /고쳐서 저장/.test(dh), '첨삭 전 안내 + 고쳐서 저장 버튼');
  // 같은 날 고치기 (같은 id, updatedAt만 늘어남)
  const u0 = d0.updatedAt;
  await new Promise(r => setTimeout(r, 5));
  T.DIARY_UI.draft = 'I go to office early\nand drinked coffee.';
  click({ act: 'diarysave' });
  ok(/바뀐 내용이 없어요/.test(els.app.innerHTML) && T.diary().entries[0].updatedAt === u0, '같은 글이면 그대로');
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
  ok(hs9.indexOf(yest) >= 0 && hs9.indexOf('<del class="rpdel">') >= 0 && /✏ 미션 완료/.test(hs9) && /class="dythumb"/.test(hs9), '일기 아카이브(펼침): 날짜·사진·빨간 펜·미션 완료 표시');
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
  ok(r3o.indexOf('Today was a long day. I had three meetings!\nThe budget meeting was hard.') >= 0 && /아직 첨삭 전이에요/.test(r3o) && /📷 사진 없음/.test(r3o) && /접기 ▴/.test(r3o) && r3o.indexOf('data-act="dygo" data-v="' + d3 + '"') >= 0,'펼치면 본문(줄바꿈 그대로)·첨삭 상태·사진 없음·"이 날짜 일기 열기"');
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
  ok(/글 없이 사진만 올린 날이에요/.test(ah) && /<img class="dythumb" src="data:image\/jpeg;base64,BBBB"/.test(ah), '펼치면 사진 보임');
  click({ act: 'dygo', v: d5 });
  ok(T.DIARY_UI.date === d5 && /제니 선생님 첨삭을 받으려면 아래에 3~4줄 옮겨 적어 주세요/.test(els.app.innerHTML) && /📷 다른 사진으로/.test(els.app.innerHTML), '"이 날짜 일기 열기" → 그 날짜 + 옮겨 적기 안내');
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
  ok(/바뀐 내용이 없어요/.test(els.app.innerHTML), '글·기분 그대로면 "바뀐 내용 없음"');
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

  console.log('\n결과: PASS ' + passes + ' / FAIL ' + fails);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ERROR ' + e.stack); process.exit(1); });
