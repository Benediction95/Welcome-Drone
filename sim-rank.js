/* 웰컴드론 시뮬레이션 센터 — "방제의 신" 기록 저장 (Supabase 의 sim_rank 표. 열쇠는 공개용이고, 방문자는 함수 3개만 부를 수 있음)
   DB.url 이 비어 있거나 닿지 않으면 이 기기에만 저장하고, 화면에 그렇게 알림 */
const DB = { url:'https://riofikbgbshumjdkbbmu.supabase.co', key:'sb_publishable_EH1mqLV6-T1gvEDYdYxOTQ_MpBv03C6' }, MIN = { t25p:38000, t25:38000, t70p:20000 }, LS = 'sim:rank';      // MIN = 최고 속도와 가장 넓은 살포 폭으로도 이보다 빠를 수 없는 시간(ms)
const BAD = /시발|씨발|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|개새|새끼|지랄|ㅈㄹ|좆|존나|니미|느금|보지|자지|섹스|창녀|걸레|한남|김치녀|틀딱|fuck|shit|bitch|sex|porn|nigg|cunt|dick/i;
const loc = () => { try { return JSON.parse(localStorage.getItem(LS)) || []; } catch { return []; } }, best = (a, c) => { const m = new Map(); for (const q of a) if (q.craft === c) if (!m.has(q.name) || m.get(q.name).ms > q.ms) m.set(q.name, q); return [...m.values()].sort((x, y) => x.ms - y.ms).slice(0, 20); };
const call = async (f, b) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 7000); try { const r = await fetch(`${DB.url}/rest/v1/rpc/${f}`, { method:'POST', signal:c.signal, headers:{ apikey:DB.key, 'content-type':'application/json' }, body:JSON.stringify(b) }); const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.message || r.status), { sql:j.message }); return j; } finally { clearTimeout(t); } };
const HERE = '지금은 이 기기에만 저장된 기록입니다';
export const rank = {
  check(v) { const n = [...v].length; return !n ? '이름을 적어 주세요' : n > 10 ? '10자까지 적을 수 있어요' : !/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9 ._-]+$/.test(v) ? '한글, 영문, 숫자만 쓸 수 있어요' : BAD.test(v.replace(/[\s._-]/g, '')) ? '다른 이름을 적어 주세요' : ''; },
  async begin(craft) { if (!DB.url) return null; try { return await call('sim_rank_begin', { p_craft:craft }); } catch { return null; } },
  async save(name, ms, key, craft) { if (ms < MIN[craft]) return { err:'기록을 확인할 수 없어요' };
    if (DB.url && key) try { return { place:await call('sim_rank_save', { p_key:key, p_name:name, p_ms:ms }) }; } catch (e) { if (e.sql) return { err:'기록을 올리지 못했어요. 잠시 뒤 다시 눌러 주세요' }; }
    const a = loc(); a.push({ name, ms, craft }); try { localStorage.setItem(LS, JSON.stringify(a.slice(-200))); } catch {} return { place:best(a, craft).findIndex(q => q.name === name) + 1 }; },
  async top() { if (DB.url) try { return { rows:await call('sim_rank_top', {}) }; } catch {} const a = loc(), rows = Object.keys(MIN).flatMap(c => best(a, c)); return { rows, note:rows.length ? HERE : '' }; }
};
