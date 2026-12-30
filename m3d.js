/* 웰컴드론 — 농업용·산업용 페이지 3D 기체 보기 (사진 대신 3D 모델을 무대에 바로 표시)
   · 기체별 설정은 아래 SET 에 추가하면 됩니다 (키 = LOOKS 의 id)
   · 스캔 빛은 SCAN_EVERY 초마다 자동으로 지나갑니다 */
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

const SCAN_EVERY = 8;                       // 초
// 배경마다 잘 맞는 페이로드 (목록과 버튼에 '추천' 표시, 앞에 적은 것부터)
const REC = { survey:['l3','p1'], solar:['h30t'], plant:['h30t','l3'], rescue:['h30t','s1'], fire:['h30t','v1','s1'] };
// Matrice 4·5 접기: 설명서의 펴는 순서(앞 → 뒤)를 거꾸로, 뒤 암이 먼저 아래로 들어가고 앞 암이 그 바깥을 덮음. 뒤 암이 도는 동안 기체를 들어 올림 (k 0 = 펼침, 1 = 접힘)
const M4LIFT = k => .30*Math.sin(Math.PI*Math.max(0,Math.min(1,k/.6)))**2;
const SET = {
  // vs = T70P 와 같은 거리에서 보게 하는 값. 뒤에 곱한 수는 모델 축간 거리가 공식 수치보다 큰 만큼(T25P 2,046/1,970, T25 2,063/1,925, T70P 2,428/2,440) 더 물러나 화면 크기 비율을 공식 수치에 맞춤
  t25p: {
    glb: 'model/t25p.glb', word: 'T25P', span: 1.97, vs: 2.65/1.97*1.043, mid: .43, fly: .54, spinR: .633, prop: {wb:1970, R:635, fb:1368, sh:.25, cone:[1.5,3.6]},
    spots: { t25p_bat: [0,.735,-.02], t25p_spread: [0,.36,.27], t25p_nozzle: [.775,.45,.785] },
    place: { t25p_nozzle: {x:.95,y:.66,force:'right'}, t25p_spread: {x:.30,y:.52,force:'left'}, t25p_bat: {x:.77,y:.26,force:'right'}, t25p_c8000: {x:.02,y:.86,force:'left'} },
    rear: [[.728,.247,-.504],[-.728,.247,-.504]], front: [[.741,.257,.760],[-.741,.257,.760]],
    lamps: [[.216,.310,.440],[-.216,.310,.440]],
    dim: {x:.86, z0:.876, z1:-.62, h:.823}, dimF: {x:.37, z0:.696, z1:-.456, h:.834}
  },
  t70p: {
    glb: 'model/t70p.glb', word: 'T70P', span: 2.65, flow: {rm:1.35, wide:1.9, fan:1.65, q:1.6},      // 공식 사양: 노즐 2개 분당 30L·폭 4~11m (T25P·T25 는 16L·4~7m). rm = 물기둥 굵기, fan·wide = 땅에 닿을 때의 폭, q = 짙기
    mid: .41, fly: .64, spinR: .79, prop: {wb:2440, R:787.4, cone:[1.4,0]},
    spots: { t70_bat: [0,.675,.17], t70_spread: [.09,.27,.02], t70_nozzle: [.915,.34,.785] },
    place: { t70_nozzle: {x:.86,y:.66,force:'right'}, t70_spread: {x:.36,y:.52,force:'left'}, t70_bat: {x:.66,y:.26,force:'right'}, t70_c12000: {x:.10,y:.86,force:'left'} },
    rear: [[.920,.255,-.803],[-.920,.255,-.803]], front: [[.903,.229,.776],[-.903,.229,.776]],
    lamps: [[.022,.170,.405],[-.022,.170,.405]],
    dim: {x:1.043, z0:.908, z1:-.894, h:.81}, dimF: {x:.405, z0:.648, z1:-.583, h:.855}
  },
  t25: {
    glb: 'model/t25.glb', word: 'T25', span: 1.93, vs: 2.65/1.93*1.077, mid: .42, fly: .52, spinR: .633, prop: {wb:1925, R:635, fb:1315, sh:.1, ext:20, cone:[1.5,3]},
    // 옵션 표시가 붙는 자리 (x, y, z)
    spots: { t25_bat: [0,.718,-.02], t25_spread: [0,.293,.166], t25_nozzle: [.765,.45,.775] },
    // 옵션 표시를 놓을 쪽 (사진용 좌표 대신)
    place: { t25_nozzle: {x:.86,y:.66,force:'right'}, t25_spread: {x:.36,y:.52,force:'left'}, t25_bat: {x:.66,y:.26,force:'right'}, t25_c8000: {x:.10,y:.86,force:'left'} },
    // 분무 노즐 [x, y, z]
    rear: [[.704,.238,-.486],[-.704,.238,-.486]], front: [[.733,.251,.750],[-.733,.251,.750]],
    lamps: [[.1275,.537,.606],[-.1275,.537,.606]],
    dim: {x:.88, z0:.892, z1:-.627, h:.82}, dimF: {x:.362, z0:.704, z1:-.474, h:.82}
  },
  // 산업용: 분무 없음(rear·front 생략) · 바닥 보조 조명
  m400: {
    glb: 'model/m400.glb', word: 'M400', span: 1.22, mid: .235, fly: .46, spinR: .3175, prop: {wb:1070, R:317.5, cone:[0,0]}, scenes: [['survey','지형 측량'],['solar','태양광 점검'],['plant','발전소 점검'],['rescue','구조자 수색'],['fire','산불 투입']], near: .30, wz: .82, warm: [0xffe9d2,0xffe6cc], line: 0x4da3ff, lampName: '보조 조명',
    spots: { tb100: [0,.402,-.075], mani3: [0,.452,.089], zpick_400: [.104,.150,.205], m400_prop: [.548,.212,.212] },
    place: { tb100: {x:.72,y:.17,force:'right'}, mani3: {x:.30,y:.20,force:'left'}, zpick_400: {x:.24,y:.58,force:'left'}, m400_prop: {x:.95,y:.62,force:'right'}, drtk3r: {x:.94,y:.74,force:'right'}, bs100: {x:.94,y:.86,force:'right'} },
    // 젠뮤즈: at = 앞쪽 아래 연결 자리, [모델 파일, 옵션 id, 이름]
    pay: {dgc:'dgc', at:[.104,.2185,.130], list:[['h30t','h30t','H30T','줌 · 열화상 카메라'],['h30','h30_400','H30','줌 카메라'],['l3','l3','L3','라이다 측량'],['l2','l2_400','L2','라이다 측량'],['p1','p1_400','P1','항공 측량 카메라'],['s1','s1_400','S1','조명'],['v1','v1_400','V1','스피커']]},
    lamps: [[0,.207,-.103]], beam: {dir:[0,-1,.10], len:.9, k:.16},
    dim: {x:.494, z0:.374, z1:-.373, h:.476}, dimF: {x:.24, z0:.198, z1:-.264, h:.476}
  },
  m4t: {
    glb: 'model/m4t.glb', word: 'M4T', span: 1.22, vs: 2, /* 화면에 보이는 크기를 1/vs 로(M400 보다 작아 보이게) */ mid: .19, fly: .46, spinR: .3425, prop: {wb:438.8, R:137.2, cone:[2.6,1.2]}, scenes: [['solar','태양광 점검'],['plant','발전소 점검'],['rescue','구조자 수색'],['fire','산불 투입']], near: .30, wz: .82, warm: [0xffe9d2,0xffe6cc], line: 0x4da3ff, lampName: '보조 조명',
    lift: M4LIFT, nav: /^표시등.초록.*팔.접이축/,
    spots: { m4bat_t: [0,.205,-.19], al1_t: [.165,.365,.225], as1_t: [0,.44,.20] },
    place: { m4bat_t: {x:.72,y:.20,force:'right'}, al1_t: {x:.24,y:.50,force:'left'}, as1_t: {x:.30,y:.18,force:'left'}, drtk3_t: {x:.94,y:.62,force:'right'}, drtk3tri_t: {x:.94,y:.74,force:'right'}, rcp2_t: {x:.94,y:.86,force:'right'} },
    // fix = 기체에 붙어 있는 카메라 수(떼지 못함), 나머지는 위에 다는 장비. AS1 은 AL1 이 있으면 그 위(up)에 얹힘. [역할, 옵션 id, 이름, 설명, 모델 파일]
    pay: {fix:1, name:'M4T', zoom:[112,28], cam:{h30t:['Matrice 4T 기본 카메라','광각·중망원·망원(최대 112배 하이브리드 줌)과 열화상, 레이저 거리측정이 한 몸에 들어 있습니다.']}, btn:{h30t:'M4T 줌·열화상',s1:'AL1 조명 비추기',v1:'AS1 안내 방송'}, at:[null,[0,.334,.195],[0,.334,.195]], dot:[null,[.071,.330,.194],[0,.336,.150]], up:.062, ray:[.165,0,.045],
      list:[['h30t',null,'M4T','기본 카메라'],['s1','al1_t','AL1','스포트라이트','al1'],['v1','as1_t','AS1','스피커','as1']]},
    lamps: [[0,.090,-.035]], beam: {dir:[0,-1,.10], len:.9, k:.16},
    dim: {x:.482, z0:.421, z1:-.386, h:.386}, dimF: {x:.198, z0:.421, z1:-.198, h:.386}
  }
};

// Matrice 4E: 기체는 4T 와 같고 카메라만 다름. 카메라 하나가 줌과 측량 촬영을 번갈아 맡음
{ const A=SET.m4t, q=A.pay.at[1], d=A.pay.dot, e=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k.replace(/_t$/,'_e'),v]));
  SET.m4e={...A, glb:'model/m4e.glb', word:'M4E', scenes:[['survey','지형 측량'],['solar','태양광 점검'],['plant','발전소 점검']], spots:e(A.spots), place:e(A.place),
    pay:{...A.pay, fix:2, name:'M4E', cam:{h30:['Matrice 4E 기본 카메라','광각·중망원·망원 카메라와 레이저 거리측정이 한 몸에 들어 있습니다.'],p1:['Matrice 4E 측량 촬영','기계식 셔터 광각 카메라로 0.5초마다 한 장씩 찍어 지도를 만듭니다.']}, btn:{h30:'M4E 줌',p1:'촬영 및 측량',s1:'AL1 조명',v1:'AS1 방송'}, at:[null,null,q,q], dot:[null,null,d[1],d[2]],
      list:[['h30',null,'M4E','기본 카메라'],['p1',null,'M4E','측량 촬영'],['s1','al1_e','AL1','스포트라이트','al1'],['v1','as1_e','AS1','스피커','as1']]}}; }

// Matrice 5T: 4T 와 같은 화면 크기로 맞춘 모델(실제 폭 507mm). 장비는 AL2 조명, AS2 스피커. 4T 와 달리 둘 다 기체 아래에 달림(belly)
{ const A=SET.m4t, P=A.place; SET.m5t={...A, prop:{wb:572,R:180.3,cone:[2.8,1.5]}, glb:'model/m5t.glb', word:'M5T',
    spots:{ m5_bat:[0,.20,-.157], al2:[.139,.083,.09], as2:[0,.099,.205], m5_prop:[-.60,.225,.18] },
    place:{ m5_bat:P.m4bat_t, al2:P.al1_t, as2:P.as1_t, m5_prop:{x:.08,y:.34,force:'left'}, m5_hub:{x:.94,y:.50,force:'right'}, drtk3_5t:P.drtk3_t, drtk3tri_5t:P.drtk3tri_t, m5_ice:P.rcp2_t },
    pay:{...A.pay, name:'M5T', zoom:[176,32], cam:{h30t:['Matrice 5T 기본 카메라','광각·중망원·망원(최대 176배 하이브리드 줌)과 고해상도 열화상, 레이저 거리측정이 한 몸에 들어 있습니다.']}, btn:{h30t:'M5T 줌·열화상',s1:'AL2 조명 비추기',v1:'AS2 안내 방송'}, belly:true, at:[null,[0,.119,-.014],[0,.133,.156]], dot:[null,[.084,.14,-.01],[.084,.15,.12]], up:0, ray:[.139,0,.055],
      list:[['h30t',null,'M5T','기본 카메라'],['s1','al2','AL2','스포트라이트','al2'],['v1','as2','AS2','스피커','as2']]},
    lamps:[[0,.107,-.067]], dim:{x:.486,z0:.389,z1:-.443,h:.396},dimF:{x:.199,z0:.375,z1:-.2,h:.395} }; }

// Dock 에서 쓰는 기체. ao = 그늘 그림 [Dock, 기체, 교체 팔], 점(spots)은 기체 좌표(dock4 만 무대 좌표)
SET.m5td={ ao:['ao_dock4','ao_m5td','ao_swap4'], dock:'dock4', swap:'swap4', glb:'m5td', word:'M5TD', span:2.5, mid:.62, scenes:[],
  spots:{ dock4:[.18,.40,.66], m5td_bat:[0,.20,-.17], al2d:[.10,.05,.12], m5td_ice:[0,0,0] },
  place:{ dock4:{x:.95,y:.80,force:'right'}, m5td_bat:{x:.74,y:-.30,force:'right'}, al2d:{x:.74,y:.22,force:'right'}, m5td_ice:{x:.10,y:-.05,force:'left'} } };
SET.m4d={ ao:[null,'ao_m4d'], glb:'m4d', word:'M4D', span:1.22, vs:2, mid:.68, up:.42, scenes:[],
  spots:{ m4dbat_d:[0,.20,-.17], al1_d:[.10,.30,.10] },
  place:{ m4dbat_d:{x:.72,y:-.05,force:'right'}, al1_d:{x:.24,y:.20,force:'left'}, drtk3r_d:{x:.94,y:.66,force:'right'} } };

// 휴대폰: 가벼운 모델(_m) · 간단한 질감 · 빛 번짐 없음 · 그림자는 움직일 때만 · 느리면 해상도를 스스로 낮춤
const M3={ got:new Set() };
const PH = innerWidth<700 || (matchMedia('(pointer:coarse)').matches && Math.min(screen.width,screen.height)<700);
const TEST = location.hash === '#m3dtest', QA = new URLSearchParams(location.search).get('gpu');       // ?gpu=이름 : 다른 그래픽 카드인 척 시험
// 저사양 PC: 방문자가 고른 것(u) → 아주 오래된 그래픽 카드·메모리 4GB 이하 순서로 보고. 이름만으로 애매한 카드(UHD 등)는 고화질로 엶. 고화질에서는 효과를 몰래 끄지 않고, 아주 느리면 가벼운 화면 버튼만 안내함
const QS=(()=>{ try{ return JSON.parse(localStorage.m3q||'{}')||{}; }catch(e){ return {}; } })(), saveQ=()=>{ try{ localStorage.m3q=JSON.stringify(QS); }catch(e){} };
const GPU=QA||(()=>{ try{ const g=document.createElement('canvas').getContext('webgl2'), x=g.getExtension('WEBGL_debug_renderer_info'), n=String(g.getParameter(x?x.UNMASKED_RENDERER_WEBGL:g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); return n; }catch(e){ return ''; } })();
const SOFT=(!TEST||!!QA)&&/swiftshader|llvmpipe|softpipe|basic render|software/i.test(GPU);
const WEAK=(!TEST||!!QA)&&(SOFT||/Intel.*[^U]HD Graphics|Intel.*GMA|GeForce (GT |GTS |G )?\d{3}(M|MX|A)?\b|GeForce GT 1030|Radeon(\(TM\))? (HD [2-7]\d{3}|R[2-5]\b)|Mali|Adreno|PowerVR/i.test(GPU)||(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=2);
let LITE = PH || (QS.u?QS.u==='lite':WEAK);
const VER = new URL(import.meta.url).search;      // agri.html 의 m3d.js?v=… 번호를 모델 파일에도 붙임 → 고치면 번호만 올리면 됨
const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const REAL = !new URLSearchParams(location.search).has('old');   // 실사 배경 (예전 그림 배경은 주소 끝에 ?old)
const css = document.createElement('style');
css.textContent = `
.m3qb{display:inline-flex;gap:2px;margin-left:16px;padding:2px;border-radius:999px;background:rgba(255,255,255,.08);vertical-align:middle}.m3qb button{border:0;background:none;color:#c9c9cc;font:500 12px/1 inherit;font-family:inherit;height:24px;padding:0 10px;border-radius:999px;cursor:pointer;white-space:nowrap}.m3qb button[aria-pressed=true]{background:rgba(240,204,78,.2);color:#f0cc4e}.m3qb button:focus-visible{outline:2px solid #f0cc4e;outline-offset:1px}
@media (max-width:1180px),print{.m3tip{display:none}}.m3tip{position:fixed;z-index:60;padding:9px 14px;border-radius:10px;background:#D4AF37;color:#141414;font-size:13px;font-weight:600;line-height:1.2;opacity:0;transition:opacity .4s;pointer-events:none}.m3tip.on{opacity:1}
@media (max-width:1440px){nav #fsBtn{margin-left:20px}}
@media (max-width:1260px){.m3qb{margin-left:10px}.m3qb button[aria-pressed=true]{display:none}}
@media (max-width:1180px){.m3qb{display:none}}
.m3qb i{font-style:normal;font-size:12px;color:#c9c9cc;padding:0 2px 0 10px;align-self:center;white-space:nowrap}
body.m3lite *{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
body.m3lite.qdock #bag{background:rgba(18,18,21,.88)}
.m3d{position:absolute;inset:0;opacity:0;transition:opacity .9s}.m3d.on{opacity:1}
.m3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
.layer.is3d .fig{pointer-events:none}.layer.is3d .fig .spot .tag,.layer.is3d .fig .spot .dot{pointer-events:auto}
.layer.is3d .fig img.main,.layer.is3d .fig img.acc,.layer.is3d .fig .hit{display:none}
.layer.is3d svg.dim .ln,.layer.is3d svg.dim .ex,.layer.is3d svg.dim text:not(.k):not(.n){display:none}
.layer.is3d .spot,.layer.is3d svg.dim{transition:opacity .5s}
.layer.is3d.fly .spot,.layer.is3d.fly .dl{opacity:0;pointer-events:none}.layer.is3d.fly .spot *{pointer-events:none!important}.layer.is3d.fly:has(>.m3sy) svg.dim{opacity:0}
.layer.is3d.ldg .spot,.layer.is3d.ldg .dl,.layer.is3d.ldg svg.dim,.layer.ldg .m3m,.layer.ldg .m3q{opacity:0!important;visibility:hidden!important;transition:none!important}.layer.ldg .spot *{pointer-events:none!important}body:has(.layer.on.ldg) #curL{opacity:0}
.layer.is3d .spot.free .dot,.layer.is3d .spot.free .legs{display:none}
.dl{position:absolute;left:0;top:0;font-size:12.5px;font-weight:600;color:#efe9d6;white-space:nowrap;pointer-events:none;text-shadow:0 0 4px #0c0c0d,0 0 4px #0c0c0d,0 0 8px #0c0c0d;transition:opacity .5s}.dl i{font-style:normal;font-weight:400;color:#a4a4a9}
.m3ld{position:absolute;width:180px;margin-left:-90px;height:2px;background:rgba(255,255,255,.12);z-index:3}.m3ld b{display:block;height:100%;width:0;background:#D4AF37}
.m3c{position:absolute;z-index:7;display:flex;flex-wrap:wrap;width:max-content;max-width:calc(100vw - 16px);gap:7px;transform:translateX(-50%);justify-content:center;opacity:0;transition:opacity .6s}.m3c.on{opacity:1}
.m3c button{height:34px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(16,16,18,.72);color:#ececec;font:500 12.5px/1 inherit;font-family:inherit;white-space:nowrap;cursor:pointer;transition:background .25s,color .25s,border-color .25s}
.m3c button:hover{border-color:rgba(212,175,55,.7)}.m3c button[aria-pressed=true]{background:#D4AF37;border-color:#D4AF37;color:#141414}
.m3c button[hidden]{display:none}.m3c button:disabled{opacity:.42;cursor:default;border-color:rgba(255,255,255,.18)}.m3sy{position:absolute;z-index:6;margin:0;transform:translateX(-50%);color:#d6d3ca;font-size:13.5px;line-height:1.3;text-align:center;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .6s;text-shadow:0 0 6px #050506,0 0 12px #050506}.m3sy.on{opacity:1}@media (max-width:640px){.m3sy{font-size:12px}}@media print{.m3sy{display:none}}
.m3c button:focus-visible{outline:2px solid #fff;outline-offset:2px}
#screen .scr{transition:opacity .5s}body.m3cur #screen .scr{opacity:0;pointer-events:none;height:0!important;padding:0!important;aspect-ratio:auto!important;min-height:0!important;margin:0!important}
@media (max-width:640px){.dl{font-size:11px}.m3c{gap:5px;flex-wrap:nowrap}.m3c button{height:40px;padding:0 clamp(7px,2.5vw,14px);font-size:clamp(11.5px,3.1vw,13.5px)}body.m3cur #screen{top:58px}}
body .m3s{position:absolute;z-index:7;display:flex;align-items:center;gap:2px;padding:3px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(12,12,14,.66);opacity:0;transition:opacity .6s;width:max-content}.m3s.on{opacity:1}
.m3s button{height:30px;padding:0 14px;border:0;border-radius:999px;background:none;color:#cfcfd2;font:500 12.5px/1 inherit;font-family:inherit;cursor:pointer;white-space:nowrap;transition:background .25s,color .25s}.m3s button:hover{color:#fff}.m3s button[aria-pressed=true]{background:#ece9e0;color:#141414}.m3s button:focus-visible{outline:2px solid #fff;outline-offset:2px}
svg.dim .sz,svg.dim .sz .v{transition:fill .4s}.layer.onmap svg.dim text,.layer.onmap svg.dim text .v,.layer.onmap svg.dim text .u{fill:#fff;stroke:rgba(8,10,8,.62);stroke-width:3.5px}.layer.onmap svg.dim{filter:drop-shadow(0 0 5px rgba(0,0,0,.75))}.layer.onmap svg.dim text.k .v{font-weight:700}.layer.onmap svg.dim text.n{fill:#ececec}@media (min-width:1600px){.layer.onmap svg.dim text.k{font-size:14px;font-weight:500}.layer.onmap svg.dim text.n{font-size:12.5px;font-weight:500}}.layer.is3d:not(.folded) svg.dim .so,.layer.is3d:not(.folded) svg.dim .so .v,.layer.is3d.folded svg.dim .sf,.layer.is3d.folded svg.dim .sf .v{fill:#f0cc4e}
body .m3m{position:absolute;z-index:6;left:37px;top:350px;width:168px;padding:8px 8px 9px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(12,14,12,.62);opacity:0;transition:opacity .6s;pointer-events:none}.m3m.on{opacity:1}.m3m canvas{display:block;width:100%;height:138px}body .m3m.ag{width:150px}.m3m.ag canvas{height:212px}.m3m span{display:block;margin-top:6px;text-align:center;font-size:11px;line-height:1;color:#d9d9d4}
.m3v,.m3g{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .45s}.m3v{background:#050506}.m3v.on{opacity:1}
.m3v div{position:absolute;transform:translate(-50%,-50%);display:grid;justify-items:center;gap:16px;color:#e9e7e0;font-size:15px;font-weight:600;letter-spacing:-.01em;opacity:0;transition:opacity .25s;white-space:nowrap}.m3v.on div{opacity:1}
.m3v svg{width:64px;height:64px;overflow:visible}.m3v svg g{transform-origin:32px 32px;animation:m3r 1.1s linear infinite;will-change:transform}.m3v u{display:block;width:150px;height:2px;border-radius:2px;overflow:hidden;background:rgba(255,255,255,.14)}.m3v u::after{content:'';display:block;width:45%;height:100%;background:#D4AF37;animation:m3b 1.25s ease-in-out infinite;will-change:transform}
@keyframes m3r{to{transform:rotate(360deg)}}@keyframes m3b{from{transform:translateX(-110%)}to{transform:translateX(330%)}}
.m3g{transition:opacity .8s;background:linear-gradient(180deg,rgba(5,6,8,.72),rgba(5,6,8,.30) 20%,transparent 38%,transparent 62%,rgba(5,6,8,.55) 84%,rgba(5,6,8,.80)),linear-gradient(90deg,rgba(5,6,8,.52),transparent 30%)}.m3g.on{opacity:1}
.m3s:has(:nth-child(5)) button{padding:0 10.5px}
@media (max-width:640px){.m3s button{height:34px;padding:0 17px;flex:none}.m3s:has(:nth-child(4)){max-width:calc(100vw - 14px);overflow-x:auto;scrollbar-width:none;box-sizing:border-box}.m3s:has(:nth-child(4)) button{padding:0 11px;font-size:12px}.m3s:has(:nth-child(5)) button{padding:0 7.5px;letter-spacing:-.02em}.m3s:has(:nth-child(6)){gap:0;padding:3px 2px}.m3s:has(:nth-child(6)) button{padding:0 6px;font-size:11.3px;letter-spacing:-.045em}}
@media (max-width:640px){body .m3m{left:12px;top:150px;width:98px;padding:5px 5px 7px;border-radius:9px}.m3m canvas{height:86px}body .m3m.ag{width:92px}.m3m.ag canvas{height:124px}.m3m span{font-size:10px;margin-top:4px}}
@media (max-height:760px) and (min-width:641px){body .m3m{width:130px;top:340px}.m3m canvas{height:100px}body .m3m.ag{width:112px}.m3m.ag canvas{height:150px}}
.m3p{position:absolute;z-index:12;display:flex;flex-direction:column;gap:2px;width:264px;padding:6px;border-radius:16px;border:1px solid rgba(255,255,255,.16);background:rgba(14,14,16,.94);box-shadow:0 18px 50px rgba(0,0,0,.55);opacity:0;visibility:hidden;transform:translateY(-6px);transition:opacity .2s,transform .2s,visibility .2s}.m3p.on{opacity:1;visibility:inherit;transform:none}
.m3p button{display:flex;align-items:center;gap:10px;height:36px;padding:0 12px;border:0;border-radius:10px;background:none;color:#ececec;font:500 13px/1 inherit;font-family:inherit;text-align:left;cursor:pointer}.m3p .hd{padding:7px 12px 8px;font-size:12px;font-weight:600;color:#f0cc4e}.m3gb strong{font-weight:700;margin-left:3px;color:#a4a4a9}.m3gb .has strong{color:#f0cc4e}.m3p b{width:42px;font-weight:700}.m3p span{color:#a4a4a9;font-size:12px}.m3p button:hover{background:rgba(255,255,255,.08)}.m3p button[aria-checked=true]{background:#D4AF37;color:#141414}.m3p button[aria-checked=true] span{color:#3a3010}.m3p button:focus-visible{outline:2px solid #fff;outline-offset:-2px}
.m3p em,.m3gb em{display:none;font-style:normal;font-size:11px;font-weight:700;line-height:1;padding:4px 7px;border-radius:999px;background:#D4AF37;color:#141414}.m3p em{margin-left:auto}.m3p em,.m3p span{white-space:nowrap}.m3p .rec em,.m3gb .rec em{display:inline-block}.m3gb em{margin-left:6px}.m3gb button.rec{border-color:rgba(212,175,55,.75)}.m3p button[aria-checked=true] em{background:#141414;color:#f0cc4e}
@media (max-width:640px){.sm3 .spot .dot{width:12px;height:12px;left:-6px;top:-6px}.sm3 .spot .dot::before{left:3px;top:3px}.m3p button{height:37px}.m3gb em{margin-left:4px;padding:3px 6px;font-size:10.5px}}
@media print{.m3p,.m3m,.m3s,.m3d,.m3c{display:none!important}}`;
document.head.appendChild(css);

// 재질별 질감 [이름, 알갱이 높이, 알갱이 무늬 크기, 넓은 울퉁불퉁, 광택 얼룩, 색 얼룩, 섬유·흠집, 거칠기, 기존 무늬 세기]
const SURF = [
  [/^(사백 회색|몸체 회백|안테나)/, .000045,.034,.00002,.07,.018,0,.50,.4],
  [/^(회색 플라스틱|티피 회색|티피 레이더|칠공 회색|뚜껑 민트)/, .00012,.045,.00016,.22,.08,0,.54,.6],
  [/^모터하우징/, .00022,.060,.00015,.24,.24,0,.68,1.2],
  [/^(검정 플라스틱|탄소판|짙은회색|티피 부품|사백 부품|칠공 짙은|배터리 회색)/, .00016,.050,.00010,.28,.20,.12,.56,.8],
  [/^다리 검정/, .00007,.040,.00006,.28,.16,.16,.42,.6],
  [/^고무/, .00016,.045,.00030,.16,.22,0,.82,.8],
  [/^약제통/, .00009,.060,.00050,.22,.05,0,.44,.6],
  [/^날개($|\.)/, .00010,.040,.00004,.22,.13,.45,.55,.6],
  [/^날개끝/, .00008,.040,.00020,.22,.12,.08,.50,.6],
  [/^탄소섬유/, 0,.05,.00002,.20,.12,0,.36,.35],
  [/^(모터 은색|모터 검정|모터 띠|모터띠|변속기 은색|알루미늄|레이더 띠|칠공 레이더|나사|권선)/, .00003,.040,.00008,.26,.12,.16,null,1],
  [/^(투명 호스|호스|노즐 호스|노즐 주황|손잡이 주황|노란|육각)/, .00003,.040,.00018,.18,.09,0,null,1]
], TEX = {};
const V = (a) => new T.Vector3(...a), ease = (a,b,k,dt) => a+(b-a)*(1-Math.exp(-k*dt));

class Viewer {
  constructor(L, C) {
    this.kids=new Set(L.el.children); this.lt=LITE; this.lv=0;      // lt = 가벼운 버전으로 만든 화면, lv = 느려서 줄인 단계
    this.L = L; this.C = C; this.ready = false; this.on = false; this.t = 0; this.idle = 9; this.scanT = -1; this.next = .4;
    { const P=C.pay, n=P?.fix?P.list.length:2; this.ps=Array.from({length:n},(_,i)=>i<(P?.fix||0)?i:-1); this.payG=Array(n).fill(null); this.payB=Array.from({length:n},()=>({})); this.payM={}; }      // 젠뮤즈: 짐벌 L, 짐벌 R
    this.st = {lamp:1, fly:0, s2:0, s4:0, fold:1}; this.cur = {fd:1, lamp:0, open:0, spin:0, fly:0, a:0, b:0, ext:0};
    const box = this.box = document.createElement('div'); box.className = 'm3d';
    const cv = this.cv = document.createElement('canvas'); cv.setAttribute('aria-label', L.name+' 3D 모델. 끌어서 돌려볼 수 있습니다'); cv.dataset.cur = '끌어서 돌리기';
    box.appendChild(cv); L.el.insertBefore(box, L.fig); this.grad=document.createElement('div'); this.grad.className='m3g'; this.veil=document.createElement('div'); this.veil.className='m3v'; this.veil.innerHTML='<div role="status"><svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="32" r="26" stroke="rgba(255,255,255,.14)" stroke-width="2"/><g><path d="M32 6a26 26 0 0 1 26 26" stroke="#D4AF37" stroke-width="2.5" stroke-linecap="round"/></g><path d="M25 25l14 14M39 25L25 39" stroke="#e9e7e0" stroke-width="2" stroke-linecap="round"/><circle cx="23" cy="23" r="4" stroke="#e9e7e0" stroke-width="1.6"/><circle cx="41" cy="23" r="4" stroke="#e9e7e0" stroke-width="1.6"/><circle cx="23" cy="41" r="4" stroke="#e9e7e0" stroke-width="1.6"/><circle cx="41" cy="41" r="4" stroke="#e9e7e0" stroke-width="1.6"/></svg><span></span><u></u></div>'; box.append(this.grad,this.veil); this.scn='studio';
    const R = this.R = new T.WebGLRenderer({canvas:cv, antialias:LITE||!!C.ao, powerPreference:'high-performance', preserveDrawingBuffer:TEST});
    this.pr = this.prF = Math.min(devicePixelRatio||1, PH?1.5:LITE?(WEAK?1:1.25):1.75); R.setPixelRatio(this.pr);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping;
    const S = this.S = new T.Scene(), cam = this.cam = new T.PerspectiveCamera(28,1,.05,60); this.cam.layers.enable(1);
    const oc = this.oc = new OrbitControls(cam, cv); oc.enableDamping = true; oc.enablePan = false; oc.minDistance = 1.6; oc.maxDistance = 11; oc.minPolarAngle = .25; oc.maxPolarAngle = 1.56; oc.rotateSpeed = .8;
    oc.addEventListener('start',()=>{this.hold=true;cv.style.cursor='grabbing'}); oc.addEventListener('end',()=>{this.hold=false;this.idle=0;cv.style.cursor=''});
    cv.addEventListener('wheel',()=>{this.idle=0},{passive:true});
    this.lights(); this.fx(); this.dims(); this.post(); this.ui();
    this.bar = document.createElement('div'); this.bar.className = 'm3ld'; this.bar.innerHTML = '<b></b>'; L.el.appendChild(this.bar);
    this.load();
  }
  lights() {
    const S = this.S, e = new T.Scene(), P = (w,h,x,y,z,c,i)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:2}));m.position.set(x,y,z);m.lookAt(0,.5,0);e.add(m)};
    e.background = new T.Color(0x101216); P(4,4,0,6,0,0xfff4e6,5); P(1,5,-6,2,-2,0x9fbfff,8); P(1,5,6,2,-2.4,this.C.warm?.[1]||0xffcf95,7); P(5,2,2,2.5,7,0xfff6ec,4.5); P(6,.6,0,1.4,-7,0xdfe8ff,6);
    const g = new T.PMREMGenerator(this.R); S.environment = g.fromScene(e,.03).texture; S.environmentIntensity = 1.0; g.dispose();
    const key = this.key = new T.SpotLight(0xfff3e4,34,9,.46,.8,2); key.position.set(.25,4.6,.3); key.target.position.set(0,.3,0); key.castShadow = true; key.shadow.mapSize.setScalar(LITE?1024:2048); key.shadow.autoUpdate=false; key.shadow.needsUpdate=true; key.shadow.bias=-.0004; key.shadow.normalBias=.004; key.shadow.radius=6;
    const stu = this.stu = new T.Group(); S.add(stu); this.envS = S.environment;
    const d = (c,i,x,y,z)=>{const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);stu.add(l)}; d(0x9dbaff,.7,-3,1.6,-2); d(this.C.warm?.[0]||0xffc68a,1.1,3,1.8,-2.2); d(0xfff2e6,1.15,1.5,1.6,4);
    stu.add(key,key.target);
    // floor: a soft pool of light that fades out into the page
    const c = document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'), q=x.createRadialGradient(128,128,10,128,128,128); q.addColorStop(0,'#fff'); q.addColorStop(.45,'#9a9a9a'); q.addColorStop(1,'#000'); x.fillStyle=q; x.fillRect(0,0,256,256);
    const f = new T.Mesh(new T.CircleGeometry(3.1,72), new T.MeshLambertMaterial({color:0x34373d,transparent:true,alphaMap:new T.CanvasTexture(c),depthWrite:false})); f.rotation.x=-Math.PI/2; f.position.y=.002; f.receiveShadow=true; f.renderOrder=-1; stu.add(f);
  }
  // 뜬 높이(h, 땅 위 m)에 맞춤: 5m(벼 위 4m 남짓) 까지는 바닥에 닿는 평소 방제 모습, 5→8m 사이에서 서서히, 8m 부터는 바닥에 닿기 전에 바람에 흩어져 사라짐. 시뮬레이션 센터에서 plume() 앞에 부름
  mist(h,dt,ln=1.10*.72) { const u=this.smoke, c=(x,a,b)=>Math.max(a,Math.min(b,x)), k=c((h-5)/3,0,1), H=k*k*(3-2*k); u.fa.value=c(h+.22,.7,4.2)+c((h-5)*.65,0,2); u.hi.value+=c(H-u.hi.value,-1.5*dt,1.5*dt); u.ln.value=ln*(1+1.1*u.hi.value); }
  // 뿌려진 물방울의 자취: 기체가 지나온 자리·높이·방향을 1.3초 기억해, 나온 지 얼마 된 물방울이 지금 어디 있는지 표로 만듦.
  // 물방울은 나올 때의 속도로 조금(DR) 나아가다 멈추고 그대로 떨어짐. 급정거·기울기·턴·상승에 끌려가거나 떠오르지 않음 (X·Z·Y = 맵에서의 기체 자리, yaw = 방향)
  // k = 뒤로 처지는 정도(1 = 실제 속도 그대로), 높이 뜨면(hi) 바람에 떠밀려 흩어짐
  plume(t,X,Z,Y,yaw,k0=1) { const u=this.smoke, fa=u.fa.value, L=this.trk||(this.trk=[]), e=L[L.length-1], DR=.09, DL=.12, w=this.wind||(this.wind=[-2.6,-1.2]), hi=u.hi.value; if(e){ const d=Math.max(0,Math.min(.1,t-e[0])); u.ph.value+=d/u.ln.value; u.fs.value+=d*fa/u.ln.value; yaw=e[4]+Math.atan2(Math.sin(yaw-e[4]),Math.cos(yaw-e[4])); if(t<=e[0]||t-e[0]>.35||Math.hypot(X-e[1],Z-e[2])>Math.max(.6,(t-e[0])*45)||Math.abs(Y-e[3])>Math.max(.6,(t-e[0])*30)) L.length=0; }
    L.push([t,X,Z,Y,yaw,fa]); while(L.length>2&&L[1][0]<t-2.4) L.shift();
    const at=T0=>{ let i=L.length-1; while(i>0&&L[i-1][0]>T0) i--; if(i===0) return L[0]; const a=L[i-1], b=L[i], k=Math.max(0,Math.min(1,(T0-a[0])/(b[0]-a[0]))); return a.map((v,j)=>v+(b[j]-v)*k); };
    const Q=u.hq.value, ds=[0]; let x0=0,x1=0,z0=0,z1=0,am=0; for(let i=0;i<17;i++){ const q=i/16, ag=q*u.ln.value/.95, p=at(t-ag), a=at(t-ag-.05), b=at(t-ag+.05), h=Math.max(.02,b[0]-a[0]), dr=DR*(1-Math.exp(-ag/DL)), H=Math.min(1,Math.pow(q/.5,1.22)), wd=hi*(ag-.35*(1-Math.exp(-ag/.35))), wx=(p[1]-X)*k0+(b[1]-a[1])/h*dr+w[0]*wd, wz=(p[2]-Z)*k0+(b[2]-a[2])/h*dr+w[1]*wd, c=Math.cos(p[4]), s=Math.sin(p[4]), lx=wx*c-wz*s, lz=wx*s+wz*c;
      let y=p[3]-Y-(p[5]-fa)*H; if(i){ const pr=Q[i*4-2]-fa*Math.min(1,Math.pow((i-1)/8,1.22)); y=Math.min(y,pr+fa*H-1e-3); } else y=0; Q[i*4]=lx; Q[i*4+1]=lz; Q[i*4+2]=y; Q[i*4+3]=p[4]-yaw; if(q<=.5){ x0=Math.min(x0,lx); x1=Math.max(x1,lx); z0=Math.min(z0,lz); z1=Math.max(z1,lz); am=Math.max(am,Math.abs(p[4]-yaw)); ds[i]=(fa*H-y)/fa; } }
    u.hb.value.set(x0,x1,z0,z1); u.hm.value=am; const V=u.iv.value; for(let i=0,j=0;i<13;i++){ const d=i/12; while(j<7&&ds[j+1]<d) j++; const k=Math.max(0,Math.min(1,(d-ds[j])/Math.max(1e-4,ds[j+1]-ds[j]))); V[i]=Math.min(1,Math.pow((j+k)/8,1.22)); }
    // 기체가 기울어도 물줄기는 곧게 아래로: 노즐 자리는 기체를 따르고 방향만 바로 세움
    Q2.setFromAxisAngle(Y1,yaw); Q1.copy(this.D.quaternion).invert().multiply(Q2); for(const k in this.sprays) for(const p of this.sprays[k]) p.quaternion.copy(Q1); this.pool(); }
  // 서치라이트가 논을 비추는 자리: 늘 기체가 보는 쪽. 홈페이지와 시뮬레이션 센터가 모두 부르는 plume() 안에서 맞춤
  pool() { const U=this.W?.U, a=this.C.lamps?.[0]; if(!U?.uHl||this.C.beam||!a) return; U.uHd.value.set(0,-.24,1).normalize().applyQuaternion(this.D.quaternion); const q=HV.set(0,a[1],a[2]).applyQuaternion(this.D.quaternion).add(this.D.position); U.uHl.value.set(q.x,q.y,q.z,this.cur.lamp); }
  // 농업용 서치라이트의 눈부심: 램프를 마주 볼수록 세지는 빛무리와 가는 빛살. 앞의 부품에는 가려짐
  glare(a) { const m=new T.ShaderMaterial({ transparent:true, depthWrite:false, blending:T.AdditiveBlending, uniforms:{k:{value:0}},
      vertexShader:'varying vec2 u;varying float f;uniform float k;void main(){u=position.xy;vec4 e=modelViewMatrix*vec4(0.,0.,0.,1.);vec3 d=normalize((modelViewMatrix*vec4(0.,-.15,1.,0.)).xyz),v=-normalize(e.xyz);float c=max(dot(d,v),0.);f=k*(.16*smoothstep(-.05,.35,dot(d,v))+.35*c*c+1.1*pow(c,14.));e.xyz+=v*.05;e.xy+=u*max(.30,-e.z*.045)*(.55+.75*sqrt(min(f,1.)));gl_Position=projectionMatrix*e;}',
      fragmentShader:'varying vec2 u;varying float f;void main(){float r=length(u);if(r>1.||f<.002)discard;float e=1.-r;e*=e;vec2 q=abs(u),p=abs(vec2(u.x+u.y,u.x-u.y))*.7071;float s=exp(-q.y*95.)*exp(-q.x*4.2)+exp(-q.x*95.)*exp(-q.y*5.5)*.6+(exp(-p.x*120.)*exp(-p.y*8.)+exp(-p.y*120.)*exp(-p.x*8.))*.35;float g=exp(-r*r*420.)*5.+exp(-r*r*48.)*.70+exp(-r*6.5)*.20+s*.55;vec3 c=mix(vec3(.80,.90,1.10),vec3(1.),exp(-r*r*60.))*g*e*f;'+(LITE?'c=c/(1.+c*.55);':'')+'gl_FragColor=vec4(c,1.);}' }), g=new T.Mesh(new T.PlaneGeometry(2,2),m); g.position.set(a[0],a[1],a[2]+.012); g.frustumCulled=false; g.renderOrder=4; this.D.add(g); (this.glr=this.glr||[]).push(m); }
  shaftMat(k,tn=[1,.92,.82]) { return new T.ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:T.AdditiveBlending,uniforms:{k:{value:k},tn:{value:new T.Vector3(...tn)}},
    vertexShader:'varying vec3 a,v;varying float h;void main(){h=uv.y;a=position;v=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',      // 면마다 꺾이지 않게 픽셀마다 원뿔을 직접 계산
    fragmentShader:'varying vec3 a,v;varying float h;uniform float k;uniform vec3 tn;void main(){vec2 r=normalize(a.xz+1e-5),q=v.xz/length(v);float l=length(q),s=dot(r,q/max(l,1e-3)),f=s*s;f=f*f*(3.-2.*f)*smoothstep(0.,.45,l);float g=clamp(h,0.,1.);float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;gl_FragColor=vec4(max(tn*f*g*g*(.35+.65*g)*1.25*k*(1.+n*.10)+n*.0016*f,0.),1.);'+(LITE?'gl_FragColor.rgb=pow(gl_FragColor.rgb*.62+.004,vec3(.4545))-pow(.004,.4545);':'')+'}'}); }
  fx() {
    const C = this.C, S = this.S, D = this.D = new T.Group(); S.add(D);
    const sh = new T.Mesh(new T.CylinderGeometry(.14,1.75,4.5,72,1,true), this.shaftMat(.10)); sh.position.set(.05,2.25,.1); this.stu.add(sh);
    this.U = {scan:{value:-9},on:{value:0}}; this.lampM=[]; this.ledM=[]; this.hubs=[]; this.arms=[]; this.exts=[]; this.beams=[]; this.spots=[]; this.sprays={r:[],f:[]};
    // 분무 = 연막: 결이 있는 연기 조각이 프로펠러 바람에 눌려 빠르게 내려가다 바닥에서 퍼짐
    this.em={r:[-99,-99,-99,-99],f:[-99,-99,-99,-99]}; this.emOn={r:false,f:false}; const NS = LITE?72:190, tx = this.smokeTx = new T.TextureLoader().load('model/d_smoke.webp'+VER); this.smoke={lt:{value:new T.Vector3(.62,.62,.60)},gd:{value:new T.Vector2(0,0)},hq:{value:new Float32Array(68)},iv:{value:new Float32Array(13).map((_,i)=>i/12)},hb:{value:new T.Vector4()},hm:{value:0},hi:{value:0},ph:{value:0},fs:{value:0},fa:{value:.84},t:{value:0},al:{value:LITE?.20:.115},fq:{value:1},wd:{value:1},fx:{value:1},ln:{value:1.8},rm:{value:.50},sd:{value:-.35},pl:{value:0},bk:{value:.85},sl:{value:new T.Vector3(.4,.6,.7).normalize()}};   // sd = 바닥에 닿은 뒤 옆으로 퍼지는 정도 (0 = 보통, -1 = 퍼지지 않고 그 자리로 스며듦)
    const fg=new T.PlaneGeometry(1,1,10,LITE?40:72);
    // 물줄기가 지나가는 길 (q = 나온 뒤 흐른 정도 0~1, g = 방향, rad = 중심에서 바깥쪽): 물막과 물방울이 같은 길을 씀
    // 실제 T70P 과수원 방제 영상 기준: 노즐 바로 밑에서 납작한 갓처럼 살짝 펴진 뒤, 프로펠러 바람에 눌려 굵은 흰 기둥으로 곧게 떨어지며 가장자리가 뭉게뭉게 풀림. Rp(y) = y 만큼 내려왔을 때의 반지름, vs = 뒤로 처짐 + 가운데로 모임
    const PRO=`uniform vec2 pc;uniform float pl,fx,iv[13],hm,hi,ph,fs;uniform vec4 hq[17],hb;
// 이미 뿌려진 물방울의 자리(plume() 이 채움): 나올 때의 자리와 속도로 정해지고, 그 뒤 기체가 멈추거나 기울거나 돌아도 따라오지 않음. xy = 지금 노즐에서 본 옆 자리, z = 높이 차이, w = 나올 때와 지금의 방향 차이
vec4 hs(float q){float x=clamp(q,0.,1.)*16.,i=min(floor(x),15.);return mix(hq[int(i)],hq[int(i)+1],x-i);}
float Hi(float d){float x=clamp(d,0.,1.)*12.,i=min(floor(x),11.);return mix(iv[int(i)],iv[int(i)+1],x-i);}
float qH(float H){return .5*pow(max(H,0.),.82);}
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c+p.y*s,-p.x*s+p.y*c);}
float fan(float H){return 1.+(fx-1.)*smoothstep(.04,1.,H);}      // 아래로 갈수록 기체 옆으로 넓어지는 정도 (기체별 살포 폭)
vec2 ofp(float H,vec4 h){return pc*pl*smoothstep(.16,1.02,H)-h.xy/vec2(fan(H),1.);}
vec2 ctr(float H){vec4 h=hs(qH(H));vec2 o=-ofp(H,h);o.x=(o.x+pc.x)*fan(H)-pc.x;return rot(o+pc,h.w)-pc;}
float inw(vec2 d,float H){return 1.+.80*step(.12,pl)*smoothstep(.18,.80,H)*smoothstep(-.25,1.,-dot(normalize(d+1e-4),normalize(pc+1e-4)));}      // 아래로 갈수록 기체 가운데 쪽으로만 번져 옆 줄기와 섞임 (바깥으로는 퍼지지 않음)
float Rp(float y){float s=clamp(y/(rm*.24),0.,1.);return rm*1.5*hi*smoothstep(.10,.75,y/fa)+.015+rm*.33*sqrt(s*(2.-s))+rm*.33*smoothstep(0.,rm*3.2,y)+rm*.42*smoothstep(.30,1.,y/fa);}
`;
    const UNI=`uniform float t,fa,ln,rm,sd,al,bk,fq;uniform vec2 gd;uniform vec4 em;uniform vec3 lt,sl;
${PRO}`, OPEN=`float open(float q){float bt=t-q*ln/.95;return max(smoothstep(em.x-.02,em.x+.10,bt)*(1.-smoothstep(em.y-.10,em.y+.02,bt)),smoothstep(em.z-.02,em.z+.10,bt)*(1.-smoothstep(em.w-.10,em.w+.02,bt)));}
`;
    const BOX=`void box(out vec3 a,out vec3 b){float m=rm*2.1+.05;a=vec3(-m,-fa*1.02,-m)+vec3(hb.x-max(pc.x*pl,0.),0.,hb.z-max(pc.y*pl,0.));b=vec3(m,.02,m)+vec3(hb.y-min(pc.x*pl,0.),0.,hb.w-min(pc.y*pl,0.));float y=min(hm,2.)*(length(pc)+max(max(-hb.x,hb.y),max(-hb.z,hb.w)));a.xz-=y;b.xz+=y;a.x=min(a.x,(a.x+pc.x)*fx-pc.x);b.x=max(b.x,(b.x+pc.x)*fx-pc.x);}
`;
    // 안개 몸통을 감싸는 껍데기: 물이 지나가는 자리만 계산하도록 물줄기 모양에 맞춤 (x = 방향, y = 내려간 정도)
    const vg=new T.CylinderGeometry(1,1,1,LITE?14:20,LITE?7:10,false).translate(0,-.5,0);
    // 결 무늬: 미리 만들어 둔 작은 입체 무늬를 읽음 (점마다 계산하면 4방향 분무에서 심하게 느려짐)
    const n3=(()=>{ const n=32, a=new Uint8Array(n*n*n); let q=9; for(let i=0;i<a.length;i++) a[i]=(q=(q*16807)%2147483647)%256; const x=new T.Data3DTexture(a,n,n,n); x.format=T.RedFormat; x.minFilter=x.magFilter=T.LinearFilter; x.wrapS=x.wrapT=x.wrapR=T.RepeatWrapping; x.unpackAlignment=1; x.needsUpdate=true; return {value:x}; })();
    const mk = (em,a)=>{ const pc={value:new T.Vector2(a[0],a[2])}, g=new T.InstancedBufferGeometry(), r=new Float32Array(NS*4), r2=new Float32Array(NS*4); for(let i=0;i<NS*4;i++){ r[i]=Math.random(); r2[i]=Math.random(); } for(let i=0;i<NS;i++) r[i*4]=(i+Math.random())/NS;
      g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)); g.setIndex([0,1,2,1,3,2]); g.setAttribute('r',new T.InstancedBufferAttribute(r,4)); g.setAttribute('k',new T.InstancedBufferAttribute(r2,4)); g.instanceCount=NS;
      const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...this.smoke,em:{value:em},tx:{value:tx},pc},
       vertexShader:`attribute vec4 r,k;uniform float t,fa,ln,rm,sd,wd;uniform vec4 em;uniform vec2 gd;uniform float bk;varying vec2 u;varying float o,q,sh,tp;
${PRO}void main(){float rt=(.92+k.x*.06)/ln;q=fract(r.x+ph*(.92+k.x*.06));float bt=t-q/rt;float g=r.y*6.2832,rad=mix(.10,1.,pow(r.z,.8)),dn=mix(min(1.,pow(q/.50,1.22)),1.02*(1.-exp(-3.4*pow(q,1.15))),hi),sp=smoothstep(.42,1.,q)*(1.-smoothstep(0.,.6,hi)),ai=hi*smoothstep(.10,.95,q);
 float ou=1.-exp(-q*15.),cu=step(.62,k.w)*smoothstep(.60,.95,rad)*sin(3.1416*smoothstep(.05,.34,q)),R=rad*Rp(fa*dn)*(1.+ai*(.5+1.3*k.z))+.12*cu;   // 옆으로 둥글게 펴진 뒤 바람에 꺾여 내려감, 노즐 위로는 올라가지 않음
 vec3 p=vec3(cos(g)*R,-fa*dn,sin(g)*R);p.xz+=vec2(sin(t*1.3+k.x*20.),cos(t*1.1+k.y*20.))*(.05+.45*ai)*dn;vec4 hh=hs(q);p.xz-=ofp(dn,hh)+pc*pl*sp*.35*(1.+min(sd,0.));p.y=min(p.y+hh.z,0.);p.x=(p.x+pc.x)*fan(dn)-pc.x;   // 날아가는 동안 물줄기가 뒤로 처지며 휘어 내려감

 vec4 w=modelMatrix*vec4(p,1.);w.xz=rot(w.xz,hh.w);w.xz+=vec2(cos(g),sin(g))*sp*(.35+1.25*k.z)*(.55+.45*fa)*(1.+sd)*wd;float h=w.y-gd.x-gd.y*w.z,lo=1.-smoothstep(.05,.60,h);w.y=max(w.y,gd.x+gd.y*w.z+.10+.10*k.y);
 float s=(.04+.20*ou*rad+(.06+.06*fa)*smoothstep(.08,.48,q))*(.85+.35*k.w)*(1.+sp*(.9+.25*fa)*(1.+.35*sd))*(1.+1.3*ai)*1.35;float up=mix(mix(.8,2.7,smoothstep(.02,.16,q)),mix(.42,1.05,hi),max(max(lo*.6,sp),ai));
 float an=(k.z-.5)*.5*(1.-sp);vec2 c=position.xy;c=vec2(c.x*cos(an)-c.y*sin(an),c.x*sin(an)+c.y*cos(an));float ny=modelMatrix[3].y;w.y=min(w.y,ny-s*up*.70);vec4 e=viewMatrix*w;e.xy+=c*vec2(s,s*up);tp=ny-(w.y+c.y*s*up*viewMatrix[1][1]);gl_Position=projectionMatrix*e;{vec3 V=(vec4(e.xyz,0.)*viewMatrix).xyz;float L=length(V),F=1e4,dn2=V.y/L-gd.y*V.z/L;if(dn2<-.001)F=(gd.x+gd.y*cameraPosition.z-cameraPosition.y+.02)/dn2;float T=max(L,min(L+bk*1.3,F));vec4 b=projectionMatrix*vec4(e.xyz*(T/L),1.);gl_Position.z=b.z/b.w*gl_Position.w;}      // 앞뒤 판정만 살짝 뒤로: 옅은 안개가 착륙 다리 위로 덮이지 않게 (바닥보다 아래로는 가지 않음)
 vec2 cell=vec2(step(.5,k.x),step(.5,k.y));u=(position.xy*.5+.5+cell)*.5;float ln2=.5+.5*sin(g*4.+k.x*1.4+sin(t*.5)*1.2),pf=.5+.5*sin((r.x*3.+floor(k.z*3.))*6.2832);o=smoothstep(.0,.02,q)*(1.-smoothstep(mix(.60+.16*sd,.12,hi),mix(1.,.97,hi),q))*max(smoothstep(em.x-.02,em.x+.10,bt)*(1.-smoothstep(em.y-.10,em.y+.02,bt)),smoothstep(em.z-.02,em.z+.10,bt)*(1.-smoothstep(em.w-.10,em.w+.02,bt)))*mix(.0,.12+.04*sd,smoothstep(.10,.46,q));sh=.84+.18*k.w+.08*c.y;}`,
       fragmentShader:'uniform sampler2D tx;uniform vec3 lt;uniform float al;varying vec2 u;varying float o,q,sh,tp;void main(){float d=texture2D(tx,u).r;float A=d*al*o*smoothstep(.0,.13,tp);if(!(A>=.003))discard;gl_FragColor=vec4(lt*sh*(.86+.22*d),A);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
      const p=new T.Mesh(g,m); p.frustumCulled=false; p.visible=false; p.renderOrder=5;
      // 노즐 끝에서 우산처럼 둥글게 펴지는 얇은 분사막 (가는 물안개 결이 바깥으로 빠르게 퍼짐)
      const f=new T.Mesh(fg,new T.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{...this.smoke,em:m.uniforms.em,pc},
       vertexShader:'uniform float rm;varying vec2 v;varying vec3 n,e;void main(){v=uv;float k=.012+v.x*.93,r=k*rm*.35,g=v.y*6.2832;vec3 p=vec3(cos(g)*r,-rm*.22*(1.-sqrt(1.-k*k)),sin(g)*r);vec4 c=modelViewMatrix*vec4(p,1.);n=normalMatrix*normalize(vec3(cos(g)*.6*v.x,1.,sin(g)*.6*v.x));e=-c.xyz;gl_Position=projectionMatrix*c;}',
       fragmentShader:`uniform float t,al;uniform vec4 em;uniform vec3 lt;varying vec2 v;varying vec3 n,e;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float N(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float x=mod(i.x,w),y=mod(i.x+1.,w);return mix(mix(h(vec2(x,i.y)),h(vec2(y,i.y)),f.x),mix(h(vec2(x,i.y+1.)),h(vec2(y,i.y+1.)),f.x),f.y);}
void main(){float r=v.x,a=clamp((t-em.z)*6.-r*1.4,0.,1.)*(1.-clamp((t-em.w)*7.+.0-(1.-r)*.6,0.,1.)),z=.55*N(vec2(v.y*46.,r*2.2-t*5.),46.)+.45*N(vec2(v.y*17.,r*1.6-t*3.6),17.);float ed=1.-smoothstep(.35+.50*z,.72+.34*z,r);
 float g=1.-abs(dot(normalize(n),normalize(e)));float A=min(.85,a*ed*smoothstep(.0,.035,r)*(.60*exp(-r*4.)+.05)*(.45+.6*z*z)*(1.-.75*g));if(!(A>=.004))discard;gl_FragColor=vec4(lt*(1.10-.18*r),A);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));
      f.frustumCulled=false; f.renderOrder=6; p.add(f);
      // 안개 몸통: 막을 겹치지 않고 속이 찬 안개를 시선 방향으로 조금씩 더해 그림 (면이나 테두리가 생기지 않음). way() 의 길을 거꾸로 풀어 점마다 짙기를 구함
      const c=new T.Mesh(vg,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,uniforms:{...this.smoke,em:m.uniforms.em,n3,pc},
        vertexShader:`uniform float fa,rm,ln;varying vec3 w;varying mat4 mi;${PRO}void main(){float H=position.y*position.y;vec4 h=hs(qH(H));vec2 d=position.xz*(.05+Rp(H*fa+.07*rm)*1.62)*inw(position.xz,H);vec3 l=vec3(d.x,.04-(fa*1.02+.04)*H,d.y);l.xz-=ofp(H,h);l.x=(l.x+pc.x)*fan(H)-pc.x;l.y+=h.z;vec4 p=modelMatrix*vec4(l,1.);p.xz=rot(p.xz,h.w);w=p.xyz;mi=inverse(modelMatrix);gl_Position=projectionMatrix*viewMatrix*p;}`,
        fragmentShader:UNI+OPEN+BOX+`uniform mat4 projectionMatrix;varying vec3 w;varying mat4 mi;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
uniform highp sampler3D n3;float N(vec3 p){return smoothstep(.12,.88,texture(n3,p/32.).r);}
float den(vec3 W){vec3 p=(mi*vec4(W,1.)).xyz;float H=Hi(-p.y/fa),q=qH(H);vec4 h=hs(q);W.xz=rot(W.xz,-h.w);p=(mi*vec4(W,1.)).xyz;p.x=(p.x+pc.x)/fan(H)-pc.x;p.xz+=ofp(H,h);
 if(H<=0.)return 0.;float y=H*fa,R=Rp(y),mx=smoothstep(.22,.75,H);{float s=y-fs*1.7;vec2 a=vec2(texture(n3,vec3(pc.x*3.+.3,s*1.1/rm*.5,pc.y*5.)/32.).r,texture(n3,vec3(pc.y*4.+9.3,s*1.1/rm*.5,pc.x*3.+5.)/32.).r)-.5;p.xz+=a*mx*rm*.55;}      // 중간부터 줄기가 굽이쳐 옆 줄기와 엉킴
 float r=length(p.xz)/inw(p.xz,H);if(r>R*1.6)return 0.;
 float g=smoothstep(.0,1.0,y/rm),id=fract(dot(pc,vec2(3.17,5.71))+.37),Y=(y-fs*(2.0+.22*id)-id*9.)*.62;vec3 c=vec3(p.x,Y,p.z);float n=.60*texture(n3,(c*4.6+pc.xyx*7.)/32.).r+.40*texture(n3,(c*12.+3.7)/32.).r,e=texture(n3,(vec3(p.x,Y*1.3,p.z)*27.+id*11.)/32.).r-.5,tp=smoothstep(.16,.34,y/rm),u=r/(R*(1.-.13*tp*(1.-g)+(.45*tp*(1.-g)+1.15*g+.75*mx+1.1*hi*mx)*(n-.5)+.34*tp*(1.-.6*g)*e));
 float d=exp(-pow(u,mix(3.2,2.1,tp)+.9*g)*1.7)*(1.+.55*exp(-pow((y/rm-.10)/.055,2.)))*mix(1.,smoothstep(.26,.68,n)*1.35,g*.88)*smoothstep(1.55,1.05,r/R);      // 뭉게뭉게: 아래로 갈수록 가장자리가 크게 풀리고 속에도 옅은 틈이 생김
 if(d<=0.)return 0.;float fl=W.y-gd.x-gd.y*W.z;
 return d*open(q)*mix(2.1,1.35,smoothstep(.0,.42,q))*smoothstep(-.02,.10,y/rm)*(1.-smoothstep(mix(.62,.10,hi),mix(1.,.86,hi),H))*smoothstep(.0,.40,fl)/(R+.05);}
// 고운 결: 세로줄로 보이지 않게 가로세로가 고른 잔무늬를 안개 한가운데 자리에서 한 번만 읽음
float grain(vec3 W){vec3 p=(mi*vec4(W,1.)).xyz;float H=Hi(-p.y/fa),q=qH(H);vec4 h=hs(q);W.xz=rot(W.xz,-h.w);p=(mi*vec4(W,1.)).xyz;p.x=(p.x+pc.x)/fan(H)-pc.x;p.xz+=ofp(H,h);float y=H*fa,R=Rp(y),Y=y-fs*2.1;
 vec3 c=vec3(p.x,Y*.8,p.z);float z=N(c*17.)*.5+N(c*41.+3.)*.5;return mix(1.,.80+.42*z,smoothstep(.02,.14,q));}
void main(){vec3 o=(mi*vec4(cameraPosition,1.)).xyz,D=normalize(w-cameraPosition),l=(mi*vec4(D,0.)).xyz,a,b;box(a,b);vec3 A=(a-o)/l,B=(b-o)/l,lo=min(A,B),hi=max(A,B);float n=max(max(max(lo.x,lo.y),lo.z),0.),x=min(min(hi.x,hi.y),hi.z);if(x<=n)discard;
 for(int k=0;k<2;k++){float h0=Hi(-(o.y+l.y*n)/fa),h1=Hi(-(o.y+l.y*x)/fa);if(h0>h1){float z=h0;h0=h1;h1=z;}vec2 c0=ctr(h0),c1=ctr(h1),oc=o.xz-(c0+c1)*.5;float R=(Rp(h1*fa)*1.6*(1.+.80*step(.12,pl)*smoothstep(.18,.80,h1))+rm*.30*smoothstep(.22,.75,h1))*fan(h1)+length(c1-c0)*.62+min(hm,2.)*(h1-h0)*.35+.03;float A2=max(dot(l.xz,l.xz),1e-5),B2=dot(oc,l.xz),C2=dot(oc,oc)-R*R,h=B2*B2-A2*C2;if(h<=0.)discard;h=sqrt(h);n=max(n,(-B2-h)/A2);x=min(x,(-B2+h)/A2);if(x<=n)discard;}
 float ji=(h1(vec3(gl_FragCoord.yx,fract(t)*37.))-.5)*mix(.85,.17,smoothstep(.10,.45,-(o.y+l.y*(n+x)*.5)/fa));
 float st=(x-n)/${LITE?'9.':'14.'},s=0.,m=0.;for(int i=0;i<${LITE?9:14};i++){float T=n+(float(i)+.5+ji)*st,d=den(cameraPosition+D*T);s+=d;m+=d*T;}
 if(s<=0.)discard;float M=m/s,j=h1(vec3(gl_FragCoord.xy,fract(t)*61.)),dl=min(st*2.2,.16);vec3 Q=cameraPosition+D*M;float sh=exp(-(den(Q+sl*rm*.16)+den(Q+sl*rm*.38))*rm*.30);s*=.5*(grain(cameraPosition+D*(M-dl))+grain(cameraPosition+D*(M+dl)));float K=(1.-exp(-s*st*.46*fq))+(j-.5)*.005;if(!(K>=.004))discard;float dy=D.y-gd.y*D.z,Fl=dy<-.001?(gd.x+gd.y*cameraPosition.z-cameraPosition.y+.02)/dy:1e4;vec4 c=projectionMatrix*viewMatrix*vec4(cameraPosition+D*max(M,min(M+bk,Fl)),1.);gl_FragDepth=clamp(c.z/c.w*.5+.5,0.,1.);gl_FragColor=vec4(lt*mix(vec3(.50,.52,.57),vec3(1.34,1.31,1.24),sh),K);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`})); c.frustumCulled=false; c.renderOrder=5; p.add(c);
      return p; };
    for (const [k,arr] of [['r',C.rear||[]],['f',C.front||[]]]) for (const a of arr) for (const p of [mk(this.em[k],a)]) { p.position.set(...a); D.add(p); this.sprays[k].push(p); }
    for (const a of C.lamps) { const s=Math.sign(a[0])||0;
      const l=C.beam?new T.SpotLight(0xffe6bd,0,6,.5,.8,1.6):new T.SpotLight(0xf3f8ff,0,9,.40,.42,1.5); l.position.set(...a); const Bm=C.beam, BL=Bm?Bm.len:2; if(Bm){ l.target.position.set(a[0]+Bm.dir[0],a[1]+Bm.dir[1],a[2]+Bm.dir[2]); l.angle=.62; } else l.target.position.set(a[0]*1.2,0,a[2]+2.6); D.add(l,l.target); this.spots.push(l);
      if(!Bm) this.glare(a); const m=Bm?this.shaftMat(0):this.shaftMat(0,[.93,.97,1.06]), b=new T.Mesh(new T.CylinderGeometry(Bm?.006:.018,Bm?BL*.42:.42,BL,48,1,true),m), dir=(Bm?V(Bm.dir):new T.Vector3(.03*s,-.30,2)).normalize();
      b.position.set(...a).addScaledVector(dir,BL/2); b.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().negate()); D.add(b); this.beams.push(m); }
  }
  dims() {                                   // 치수선을 3D 바닥에 직접 그림
    const L=this.L.dim; if(!this.C.dim||!L) return; const f=v=>Number(v).toLocaleString('ko-KR'); this.dl=['가로','세로','높이'].map(k=>{ const e=document.createElement('div'); e.className='dl'; this.L.el.insertBefore(e,this.L.fig);      /* 치수 글씨는 안내 칸·버튼보다 항상 뒤 */
      return {e,k,P:[]}; });
    this.dimG=[[this.C.dim,L],[this.C.dimF,L.fold]].map(([d,q])=>{ const m=new T.LineBasicMaterial({color:this.C.line||0x4ade80,transparent:true,depthWrite:false,opacity:.85}), p=[], y=.006, t=.03, seg=(a,b)=>p.push(...a,...b), x=d.x, zf=d.z0+.05, xs=d.x+.07;
      seg([-x,y,zf],[x,y,zf]); seg([-x,y,zf-t],[-x,y,zf+t]); seg([x,y,zf-t],[x,y,zf+t]);
      seg([xs,y,d.z0],[xs,y,d.z1]); seg([xs-t,y,d.z0],[xs+t,y,d.z0]); seg([xs-t,y,d.z1],[xs+t,y,d.z1]);
      seg([xs,y,d.z1],[xs,d.h,d.z1]); seg([xs-t,d.h,d.z1],[xs+t,d.h,d.z1]);
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(p,3)); const l=new T.LineSegments(g,m); this.stu.add(l);
      [[q.w,[-.06,y,zf+.07]],[q.l,[xs+.08,y,(d.z0+d.z1)/2]],[q.h,[xs,d.h+.05,d.z1]]].forEach(([v,a],i)=>this.dl[i].P.push([V(a),f(v)])); return {l,d}; });
    this.dimSet(0);
  }
  // 평지: 땅에 닿은 분무가 낮게 깔리며 천천히 흩어지는 물안개. 떨어진 자리에 그대로 남음 (산에서는 비산으로 보이므로 쓰지 않음)
  fogOf(W,k){ if(this.fog){ this.fog.removeFromParent(); this.fog.geometry.dispose(); this.fog.material.dispose(); this.fog=null; } if(k!=='field'||!W?.P||!this.C.rear) return;
    const N=LITE?36:84, g=new T.InstancedBufferGeometry(), a=new T.InstancedBufferAttribute(new Float32Array(N*4).fill(-99),4), b=new T.InstancedBufferAttribute(new Float32Array(N*4),4); a.setUsage(T.DynamicDrawUsage); b.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3)); g.setIndex([0,1,2,1,3,2]); g.setAttribute('a',a); g.setAttribute('b',b); g.instanceCount=N;
    const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tx:{value:this.smokeTx},lt:this.smoke.lt,t:this.smoke.t,wd:this.smoke.wd,o:{value:new T.Vector3()},al:{value:LITE?.36:.25}},
      vertexShader:`attribute vec4 a,b;uniform float t,wd;uniform vec3 o;varying vec2 u;varying float k,h;void main(){float e=(t-a.z)/(2.6+1.8*b.z),q=1.-exp(-e*2.6);vec3 w=vec3(a.x-o.x,o.y,a.y-o.z);w.xz+=vec2(cos(b.x),sin(b.x))*q*(.5+1.7*b.y)*wd;
 float s=.45+1.35*q+.35*b.z,c=cos(b.w*6.28+e*.3),d=sin(b.w*6.28+e*.3);w.y+=s*.30;vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);w+=R*position.x*s*1.35+vec3(0.,position.y*s*.62,0.);h=w.y-o.y;vec2 p=position.xy;p=vec2(p.x*c-p.y*d,p.x*d+p.y*c)*.72;u=(p*.5+.5+vec2(step(.5,b.y),step(.5,b.z)))*.5;
 k=e<0.||e>1.?0.:smoothstep(0.,.10,e)*pow(1.-e,1.6);gl_Position=k>0.?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.);}`,
      fragmentShader:'uniform sampler2D tx;uniform vec3 lt;uniform float al;varying vec2 u;varying float k,h;void main(){float d=texture2D(tx,u).r,A=d*al*k*smoothstep(0.,.35,h);if(!(A>=.003))discard;gl_FragColor=vec4(lt*(.86+.26*smoothstep(0.,1.3,h)),A);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
    m.frustumCulled=false; m.renderOrder=4; m.userData={i:0,n:N,w:0}; W.g.add(m); this.fog=m; }
  fogStep(W,dt,t){ const m=this.fog, P=W.P, f=m.userData, g=m.geometry, on=[...(this.emOn.r?this.C.rear:[]),...(this.emOn.f?this.C.front:[])]; m.material.uniforms.o.value.set(P.x,W.gy+(W.rice?.45:0),P.z); if(!on.length||Math.random()<this.smoke.hi.value*1.2) return;
    f.w+=dt*f.n/3.6; while(f.w>=1){ f.w--; const i=f.i=(f.i+1)%f.n, n=on[Math.random()*on.length|0], h=this.smoke.hq.value, a0=P.yaw+h[35], c=Math.cos(a0), s=Math.sin(a0), lx=n[0]*.85*this.smoke.fx.value+h[32], lz=n[2]*.85+h[33]; g.attributes.a.setXYZW(i,P.x+lx*c+lz*s,P.z-lx*s+lz*c,t+.35,0); g.attributes.b.setXYZW(i,Math.random()*6.283,Math.random(),Math.random(),Math.random()); g.attributes.a.needsUpdate=g.attributes.b.needsUpdate=true; } }
  // 각진 창: 어두운 스튜디오에서도 비치는 것이 있도록 흐린 야외 풍경을 따로 비춤. 어두운 맵에서는 같이 어두워짐
  glass(m){ if(!/^거울.창|^렌즈.앞유리.창/.test(m.name)) return; if(!this.glT){ const c=document.createElement('canvas'); c.width=1024; c.height=512; const x=c.getContext('2d'), g=x.createLinearGradient(0,0,0,512); [[0,'#8295a6'],[.34,'#b9c6cf'],[.46,'#e4e9e8'],[.492,'#d3dad2'],[.515,'#53624f'],[.55,'#66745a'],[.62,'#93a080'],[.78,'#7c8a6a'],[1,'#4a5545']].forEach(([a,b])=>g.addColorStop(a,b)); x.fillStyle=g; x.fillRect(0,0,1024,512);
      let q=7; const R=()=>(q=q*16807%2147483647)/2147483647, B=(n,f)=>{ for(let i=0;i<n;i++) f(R(),R(),R()); }, E=(u,v,a,b,c)=>{ x.fillStyle=c; x.beginPath(); x.ellipse(u*1024,v,a,b,0,0,7); x.fill(); };
      x.filter='blur(5px)'; B(40,(a,b,c)=>E(a,60+150*b,50+90*c,8+14*b,`rgba(246,248,248,${.25+.4*c})`)); x.filter='blur(2px)'; B(150,(a,b,c)=>E(a,254+8*b,6+16*c,8+22*b,`rgba(${44+30*c},${58+34*c},${42+22*b},.75)`));
      x.filter='blur(3px)'; B(420,(a,b,c)=>{ const v=276+230*b*b; E(a,v,10+46*c*(v-240)/120,2+9*(v-250)/160,c>.5?`rgba(206,214,176,${.2+.4*R()})`:`rgba(52,66,44,${.2+.4*R()})`); });
      const t=this.glT=new T.CanvasTexture(c); t.mapping=T.EquirectangularReflectionMapping; t.colorSpace=T.SRGBColorSpace; this.glM=[]; } m.envMap=this.glT; m.userData.k=/^거울/.test(m.name)?1:.9; this.glM.push(m); }
  dimSet(i){ this.di=i; this.L.el.classList.toggle('folded',!!i); this.dimG.forEach((q,n)=>q.l.visible=n===i); this.dm=this.dimG[i].d; for(const q of this.dl){ q.p=q.P[i][0]; q.e.innerHTML=`${q.k} ${q.P[i][1]}<i> mm</i>`; q.hw=0; }
  }
  post() { if(LITE) return; const c=this.comp=new EffectComposer(this.R,new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4})); c.addPass(new RenderPass(this.S,this.cam)); c.addPass(this.bloom=new UnrealBloomPass(new T.Vector2(4,4),.36,.5,1.5)); { const h=this.bloom.materialHighPassFilter; h.fragmentShader=h.fragmentShader.replace(/(vec4 texel = texture2D\( tDiffuse, vUv \);)/,'$1 if(!(dot(texel.rgb,vec3(1.))<1e4)) texel=vec4(0.); texel=min(max(texel,vec4(0.)),vec4(80.));'); if(!h.fragmentShader.includes('1e4')) console.warn('bloom'); h.needsUpdate=true; } c.addPass(new OutputPass()); }
  ui() {
    const b=this.ctl=document.createElement('div'); b.className='m3c'; b.setAttribute('role','group'); b.setAttribute('aria-label','3D 효과');
    b.innerHTML='<button data-k="fold">암대 펴기</button><button data-k="fly">비행</button><button data-k="lamp">'+(this.C.lampName||'전조등')+'</button>'+(this.C.rear?'<button data-k="s2">기본 2방향 분무</button><button data-k="s4">확장노즐 4방향 분무</button>':'')+'<button data-k="auto">자동 회전</button>';
    b.addEventListener('pointerdown',e=>e.stopPropagation()); b.addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.k; if(k==='auto'){ AUTO=!AUTO; this.idle=9; for(const id in vs) if(!vs[id].dead) vs[id].sync(); } else if(k) this.set(k,!this.st[k])});
    this.L.el.appendChild(b);
    if(this.C.pay) this.payUI();
    const c=this.pick=document.createElement('div'); c.className='m3s'; c.setAttribute('role','group'); c.setAttribute('aria-label','배경'); const SC=this.C.scenes||[['field','논 방제'],['mount','산']]; c.innerHTML=[['studio','스튜디오'],...SC].map(q=>`<button data-s="${q[0]}">${q[1]}</button>`).join(''); if(!SC.length) c.style.visibility='hidden';
    c.addEventListener('pointerdown',e=>e.stopPropagation()); c.addEventListener('click',e=>{ const k=e.target.closest('button')?.dataset.s; if(k) this.goScene(k); }); this.L.el.appendChild(c); this.sync();
  }
  // 맵 파일을 한가할 때 차례로 미리 받아 둠 (데이터 절약 모드에서는 하지 않음)
  async ahead() { if(!REAL||M3.pre?.has(this.L.id)||navigator.connection?.saveData) return; (M3.pre=M3.pre||new Set()).add(this.L.id); const idle=()=>new Promise(r=>(window.requestIdleCallback||setTimeout)(r,window.requestIdleCallback?{timeout:3000}:800)); await new Promise(r=>setTimeout(r,2500));
    try { await import('./world.js'+VER); const P=await import('./photo.js'+VER), F=new Set(); for(const [k] of this.C.scenes||[['field'],['mount']]) for(const f of P.filesOf(k,LITE)) F.add(f); for(const f of F){ if(M3.got.has(f)) continue; M3.got.add(f); await idle(); if(this.dead) return; await fetch(f+VER,{priority:'low'}).then(r=>r.blob()).catch(()=>{}); } await this.prep(this.C.pay?((this.C.scenes||[]).some(q=>q[0]==='plant')?'plant':this.C.scenes?.[0]?.[0]):'field'); } catch(e) {} }
  // 배경 바꾸기: 잠깐 어두워진 사이에 무대를 갈아 끼움 (농지·산은 처음 고를 때만 내려받음)
  // 맵 셰이더 미리 준비(2026-12-29): 한 번에 그리면 셰이더 20개가 한꺼번에 만들어지며 화면이 1.5초 넘게 멈춤. 조금씩 나눠 맡기고, 다 된 뒤에만 그림. 실제로 그리는 곳(후처리 버퍼)에 맞춰야 같은 셰이더가 쓰임
  async warm(W,bg) { const R=this.R, S=this.S, L=[], seen=new Set(), rest=()=>new Promise(r=>setTimeout(r,bg?8:0)), fl=bg?()=>this.flip(W):()=>()=>{}, off=()=>bg&&(this.busyS||this.dead||SCN!=='studio'); let back=fl(); for(const c of S.children) if(c.visible) c.traverse(o=>{ if(!(o.isMesh||o.isPoints||o.isLine||o.isSprite)||!o.material) return; for(const m of [o.material].flat()){ const k=m.uuid+(o.isInstancedMesh?'i':'')+Object.keys(o.geometry.attributes).join(); if(!seen.has(k)){ seen.add(k); L.push(o); } } }); back();
    try { let t=performance.now(); for(const o of L){ if(off()) return; back=fl(); const rt=R.getRenderTarget(); if(this.comp) R.setRenderTarget(this.comp.readBuffer); R.compile({traverse:f=>f(o),traverseVisible(){}},this.cam,S); R.setRenderTarget(rt); back(); if(performance.now()-t>8){ await rest(); t=performance.now(); } }
      const T0=performance.now(); for(const p of [...R.info.programs]){ if(off()) return; while(!p.isReady()&&performance.now()-T0<20000) await new Promise(r=>setTimeout(r,12)); t=performance.now(); p.getUniforms(); p.getAttributes(); if(performance.now()-t>4) await rest(); }
      // 그래픽카드가 첫 그림에서 한꺼번에 몰리지 않게, 보이지 않는 아주 작은 칸에 하나씩 미리 그려 봄. 사이사이 쉬어서 불러오는 표시가 계속 돎
      const G=R.getContext(), gpu=async()=>{ const f=G.fenceSync(G.SYNC_GPU_COMMANDS_COMPLETE,0); G.flush(); const a=performance.now(); do await rest(); while(G.clientWaitSync(f,0,0)===G.TIMEOUT_EXPIRED&&performance.now()-a<3000); G.deleteSync(f); if(performance.now()-tk>24){ await new Promise(r=>requestAnimationFrame(()=>setTimeout(r))); tk=performance.now(); } }; let tk=performance.now();
      const lt=[], B=31, cam=this.cam.clone(); S.traverse(o=>{ if(o.isLight) lt.push(o); }); lt.forEach(o=>o.layers.enable(B)); cam.layers.set(B); const rt=this.comp?this.comp.readBuffer:null, vp=rt?rt.viewport.clone():R.getViewport(new T.Vector4()), sc=rt&&rt.scissor.clone();
      const pg=this.pgd||(this.pgd=new Set()), Q=L.filter(o=>{ const id=[o.material].flat().map(m=>R.properties.get(m).currentProgram?.id).join(); return !pg.has(id)&&pg.add(id)&&(o._pg=id); }), N=LITE?4:1; try { for(let i=0;i<Q.length;i+=N){ if(off()){ Q.slice(i).forEach(o=>pg.delete(o._pg)); return; } back=fl(); const G4=Q.slice(i,i+N), par=[]; for(const o of G4){ for(let q=o;q&&q!==S;q=q.parent) if(!q.visible){ q.visible=true; par.push(q); } o._fc=o.frustumCulled; o.frustumCulled=false; o.layers.enable(B); }
        if(rt){ rt.viewport.set(0,0,8,8); rt.scissor.set(0,0,8,8); rt.scissorTest=true; } else { R.setViewport(0,0,8,8); R.setScissor(0,0,8,8); R.setScissorTest(true); } const old=R.getRenderTarget(); R.setRenderTarget(rt); R.render(S,cam); R.setRenderTarget(old); for(const o of G4){ o.layers.disable(B); o.frustumCulled=o._fc; } par.forEach(q=>q.visible=false); if(rt){ rt.viewport.copy(vp); rt.scissor.copy(sc); rt.scissorTest=false; } back(); await gpu(); } }
      finally { lt.forEach(o=>o.layers.disable(B)); if(rt){ rt.viewport.copy(vp); rt.scissor.copy(sc); rt.scissorTest=false; } else { R.setViewport(vp); R.setScissorTest(false); } } } catch(e) { console.warn(e); } }
  world(k,wait) { const M=this.mk||(this.mk={}); this.worlds=this.worlds||{}; return M[k]||(M[k]=(async()=>{ const m=await import('./world.js'+VER); await wait; const sp=this.C.spinR/.633*1.97, W=REAL?await (await import('./photo.js'+VER)).makePhoto(this.R,k,LITE,sp,VER,m.farmRoute):await m.makeWorld(this.R,k,LITE,sp,VER,this.ld); W.g.visible=false; this.S.add(W.g); return this.worlds[k]=W; })().catch(e=>{ delete M[k]; throw e; })); }
  // 스튜디오를 보는 동안 맵을 미리 만들어 둠 (PC 만. 누르면 거의 바로 열림). flip = 잠깐만 그 맵이 켜진 것처럼 바꿨다가 되돌림
  async prep(k) { if(!k||LITE||this.scn!=='studio'||this.busyS||this.dead) return; try { const W=await this.world(k); if(this.scn==='studio'&&!this.busyS) await this.warm(W,true); } catch(e) {} }
  flip(W) { const S=this.S, a=[S.background,S.environment,S.environmentIntensity,this.stu.visible]; S.background=null; S.environment=W.env; S.environmentIntensity=W.K.env; this.stu.visible=false; W.g.visible=true; return ()=>{ [S.background,S.environment,S.environmentIntensity,this.stu.visible]=a; W.g.visible=false; }; }
  async scene(k) {
    if(this.busyS) return; this.busyS=true; this.L.el.classList.add('ldg'); this.vt=performance.now(); { const q=this.veil.firstChild, n=this.pick.querySelector(`[data-s="${k}"]`)?.textContent||'', b=n.charCodeAt(n.length-1)-44032; q.style.left=this.bar.style.left; q.style.top=this.bar.style.top; q.children[1].textContent=k==='studio'?'스튜디오로 돌아가는 중':n+' 맵을 불러오는 중'; q.style.visibility=k==='studio'||this.worlds?.[k]?'hidden':''; } this.veil.classList.add('on'); const wait=new Promise(r=>setTimeout(r,470));
    try {
      this.worlds=this.worlds||{}; let W=null;
      if(k!=='studio') W=await this.world(k,wait);
      await wait; const s=this.st, c=this.cur; if(this.scn==='studio'&&W) this.keep={...s};
      for(const q in this.worlds) this.worlds[q].g.visible=this.worlds[q]===W; this.stu.visible=!W; this.W=W; this.D.traverse(m=>{ if(m.isMesh&&/^(고무|검정 유광|나사|권선|반사판|조명알|노즐 호스|호스|카메라렌즈|배터리|모터띠)/.test(m.material.name||'')) m.castShadow=!W; });   // 바깥 배경에서는 잔 부품 그림자를 빼서 가볍게
      this.scn=k; this.fr=0; this.prGo();
      if(W){ this.bgS=this.bgS||this.S.background; this.S.background=null; this.S.environment=W.env; this.S.environmentIntensity=W.K.env; s.fly=1; s.fold=0; c.fd=0; this.pose(0); if(this.dimG) this.dimSet(0); this.nz?.forEach(e=>e.style.visibility=''); if(this.C.rear&&!s.s2&&!s.s4) s.s2=1; c.up=1; c.vu=0; c.spin=1; c.open=1; if(!W.RT) W.U.uD.value=W.U.uD.value||20; }
      else { this.S.background=this.bgS; this.bgS=null; this.S.environment=this.envS; this.S.environmentIntensity=1; Object.assign(s,this.keep||{fly:0,s2:0,s4:0,fold:0}); if(!s.fly){ c.up=0; c.spin=0; c.open=0; } this.keep=null; this.D.rotation.x=0; }
      this.oc.rotateSpeed=(this.rs0||(this.rs0=this.oc.rotateSpeed))*(W?.K.rot?.6:1); this.layout();   // 배경마다 렌즈 각도가 다르면 거리도 다시 맞춤
      const z=this.zoom(); this.z=z; this.cam.near=W?.15:.05; this.cam.far=W?900:60; this.oc.maxPolarAngle=W?(W.K.plant?1.86:1.47):1.56; this.oc.minPolarAngle=W?.K.top0||.25; this.oc.maxDistance=this.dist*(W?2.1:1.5);
      this.oc.target.set(0,this.C.mid+c.up*this.C.fly*.62,0); this.ox=this.oy=this.oz=0; this.aim(W?W.K.az:.58,W?W.K.pol:1.33,this.dist*z); this.oc.update(); this.cam.updateProjectionMatrix(); this.idle=0;
      const u=this.smoke; u.sd.value=0; u.fa.value=W?(k==='mount'?3.2:2.4):.84; u.rm.value=(W?.60:.48)*(this.C.flow?(W?this.C.flow.rm:1.3):1); u.fq.value=this.C.flow?.q||1; u.wd.value=k==='field'?this.C.flow?.wide||1.3:1; u.fx.value=k==='field'?this.C.flow?.fan||1:1; u.ln.value=W?(k==='mount'?1.25:1.10):1.05; u.gd.value.set(W?W.gy+(W.rice?.85:k==='field'?.40:3.1):0,W?W.slope:0); u.lt.value.set(...(k==='field'?[1.02,.93,.78]:k==='mount'?[.88,.92,.90]:[.62,.62,.60])); if(W?.photo){ u.lt.value.set(...W.K.lt); u.sd.value=W.K.smoke?.[3]||0; if(W.K.smoke){ u.fa.value=W.K.smoke[0]; u.gd.value.set(W.gy+W.K.smoke[1],W.slope); u.ln.value=W.K.smoke[2]; } } u.ln.value*=.72; u.al.value=(this.lt?.20:.115)*Math.sqrt(u.fq.value)*(k==='field'?1.55:W?1.15:.72); u.pl.value=W?.32:.10; u.bk.value=W?.55:.85; u.sl.value.set(.4,.6,.7); if(W?.light) u.sl.value.copy(W.light.position).sub(W.light.target.position); u.sl.value.y*=.6; u.sl.value.normalize(); this.fogOf(W,k); if(!W){ u.vz.value.set(0,0); u.sd.value=-.35; } this.em.r.fill(-99); this.em.f.fill(-99); this.emOn={r:false,f:false};
      if(W) await this.warm(W); this.grad.classList.toggle('on',!!W); this.mp?.classList.toggle('on',!!W?.RT); this.tl=null; this.pvx=this.pvz=0; this.sync(); if(this.sh0!==undefined||true) this.key.shadow.needsUpdate=true;
    } catch(e) { console.error(e); SCN=this.scn; this.sync(); }
    this.busyS=false; setTimeout(()=>{ this.veil.classList.remove('on'); if(!this.busyS) setTimeout(()=>{ if(!this.busyS) this.L.el.classList.remove('ldg'); },260); },60);   // 맵을 불러오는 동안은 치수·안내선·글씨를 모두 숨김
  }
  mpos() { const e=this.mp; if(!e) return; if(innerWidth<640){ e.style.top=''; e.style.display=''; return; }   // PC: 기체 목록과 배경 버튼 사이
    const l=$('#mlist'), b=l?Math.max(...[...l.children].map(q=>q.getBoundingClientRect().bottom))-this.box.getBoundingClientRect().top:320, y=this.pick.offsetTop; e.style.top=Math.round(b+20)+'px'; const no=y-b-40<e.offsetHeight&&e.offsetHeight>0; e.style.left=e.style.right=''; e.style.display=no&&!this.C.pay?'none':'';
    if(no&&this.C.pay){ const q=$('#bag')?.getBoundingClientRect(), r=q&&q.width&&q.left<innerWidth-40?q.left:innerWidth; e.style.left='auto'; e.style.right=Math.round(this.L.el.getBoundingClientRect().right-r+24)+'px'; e.style.top='200px'; } }   // 산업용: 목록이 길어 왼쪽에 자리가 없으면 견적함 옆으로
  // 산불: 배경은 그대로 두고 기체가 옮겨 다님. 카메라·바라보는 곳·해 그림자를 같은 만큼 같이 옮김
  carry(W) { const M=W.ops.M, dx=M.x-(this.ox||0), dz=M.z-(this.oz||0), dy=M.y-(this.oy||0); this.ox=M.x; this.oz=M.z; this.oy=M.y; this.D.rotation.y=M.yaw; this.D.position.x+=M.x; this.D.position.y+=M.y; this.D.position.z=M.z; this.oc.target.x+=dx; this.oc.target.y+=dy; this.oc.target.z+=dz; this.cam.position.x+=dx; this.cam.position.y+=dy; this.cam.position.z+=dz; const L=W.light; L.position.x+=M.x-(L.userData.x||0); L.position.z+=M.z-(L.userData.z||0); L.position.y+=M.y-(L.userData.y||0); L.target.position.y=.9+M.y; L.userData.y=M.y; L.target.position.x=M.x; L.target.position.z=M.z; L.userData.x=M.x; L.userData.z=M.z; L.target.updateMatrixWorld(); }
  // 농업용 작은 지도: DJI 조종기 자동 방제 화면처럼. 흰 테두리와 꼭짓점 = 밭, 초록 = 지나간 줄, 노랑 = 남은 줄, H = 이륙 자리
  fmap(g,w,h,W) { const P=W.P, X=W.RT.X, Z=W.RT.Zl, E=W.RT.end, n=X.length, gp=X[1]-X[0], bx=X[n-1]+gp*.75, bz=Z+gp*.95, r=w<110?.8:1, k=Math.min((w-12*r)/(2*bx),(h-27*r)/(2*bz)), cx=w/2, cy=7*r+bz*k, sx=x=>cx-x*k, sy=z=>cy-z*k, done=Math.min(P.s,E);
    const line=(a,b)=>{ if(b-a<.05) return; g.beginPath(); const q=Math.max(1,Math.ceil((b-a)/.6)); for(let i=0;i<=q;i++){ const [x,z]=W.RT.path(a+(b-a)*i/q); g[i?'lineTo':'moveTo'](sx(x),sy(z)); } g.stroke(); };
    g.lineJoin='round'; g.lineCap='butt'; g.fillStyle='rgba(120,150,70,.16)'; g.strokeStyle='#fff'; g.lineWidth=1.2*r; g.beginPath(); g.rect(sx(bx),sy(bz),2*bx*k,2*bz*k); g.fill(); g.stroke();
    g.strokeStyle='rgba(120,215,70,.30)'; g.lineWidth=gp*k*.96; for(const q of this.pt) line(q.a,Math.min(q.b,E));      // 실제로 뿌린 자리
    g.lineWidth=1.7*r; g.strokeStyle='#ffd51f'; line(done,E); g.strokeStyle='#62d62e'; line(0,done);
    const dot=(x,y,q,f,s)=>{ g.beginPath(); g.arc(x,y,q,0,7); g.fillStyle=f; g.fill(); g.strokeStyle=s; g.lineWidth=1.3*r; g.stroke(); }; for(const i of [-1,1]) for(const j of [-1,1]) dot(sx(i*bx),sy(j*bz),1.7*r,'#fff','#fff');
    const hx=cx, hy=sy(-bz)+11*r; g.lineWidth=1.2*r; g.strokeStyle='#ffa21a'; if(P.s>E){ g.beginPath(); g.moveTo(sx(X[n-1]),sy(-Z)); for(const s of [0]) g.lineTo(sx(P.x),sy(P.z)); g.stroke(); } g.strokeStyle='rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(hx,hy); g.lineTo(sx(X[0]),sy(-Z)); g.stroke();
    dot(sx(X[0]),sy(-Z),2.9*r,'#62d62e','#fff'); dot(sx(X[n-1]),sy(-Z),2.9*r,'#ffa21a','#fff'); dot(hx,hy,5.6*r,'#5cc92c','#1d3a10'); g.fillStyle='#fff'; g.font=`800 ${8*r}px "Wanted Sans Variable","Wanted Sans",sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('H',hx,hy+.4);
    g.save(); g.translate(sx(P.x),sy(P.z)); g.rotate(-P.yaw); g.scale(r,r); g.fillStyle='#ff3427'; g.strokeStyle='#fff'; g.lineWidth=1.1; g.beginPath(); g.moveTo(0,-8.5); g.lineTo(6,6); g.lineTo(0,2.8); g.lineTo(-6,6); g.closePath(); g.fill(); g.stroke(); g.restore();
    const x=P.s>E?'방제 완료 · 복귀 중':`자동 방제 ${Math.floor(done/E*100)}%`; if(this.mt!==x) this.mp.lastChild.textContent=this.mt=x; }
  mapEl() { let e=this.mp; if(!e){ e=this.mp=document.createElement('div'); e.className='m3m'+(this.C.rear?' ag':''); e.setAttribute('aria-hidden','true'); e.innerHTML='<canvas></canvas><span>자동 비행 경로</span>'; this.L.el.appendChild(e); this.mc=e.firstChild; this.pt=[]; this.lap=this.W?.P?.lap; this.mpos(); } return e; }
  map(W) {                                   // 자동 비행 경로: 노란 지그재그, 뿌린 자리, 현재 위치
    const P=W.P, X=W.RT.X, Z=W.RT.Zl, Z0=W.RT.z0, Z1=W.RT.z1; const e=this.mapEl();
    if(!e.classList.contains('on')) e.classList.add('on'); { const n=W.men?.length, x=this.C.rear?this.mt||'자동 방제 0%':W.si?(this.role?.cam?`문제 ${W.si.n}곳 발견`:(this.C.pay?.fix?'카메라를 켜면 점검해요':'H30T를 달면 점검해요')):!n?'자동 비행 경로':this.role?.cam&&W.home?'모두 발견 · 복귀 중':this.role?.cam?`찾은 사람 ${this.role.fnd?.size||0} / ${n}`:(this.C.pay?.fix?'카메라를 켜면 구조자를 찾아요':'H30T를 달면 구조자를 찾아요'); if(this.mt!==x) e.lastChild.textContent=this.mt=x; }
    if(P.lap!==this.lap){ this.lap=P.lap; this.pt=[]; } const l=this.pt[this.pt.length-1]; if(this.C.rear?this.emOn.r:P.run&&this.st.fly){ if(l?.on){ l.a=Math.min(l.a,P.s); l.b=Math.max(l.b,P.s); } else this.pt.push({a:P.s,b:P.s,on:true}); } else if(l) l.on=false;
    if((this.mn=(this.mn||0)+1)%3) return; const c=this.mc, w=c.clientWidth, h=c.clientHeight, d=Math.min(2,devicePixelRatio||1); if(!w) return; if(c.width!==Math.round(w*d)){ c.width=Math.round(w*d); c.height=Math.round(h*d); }
    const g=c.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h); if(this.C.rear) return this.fmap(g,w,h,W); const m=15, sx=x=>w-m-(x-X[0])/(X[X.length-1]-X[0])*(w-2*m), sy=z=>h-m+3-(z-Z0)/(Z1-Z0)*(h-2*m+4), lw=(sx(X[0])-sx(X[1]));
    const line=(a,b)=>{ g.beginPath(); const n=Math.max(1,Math.ceil((b-a)/.5)); for(let i=0;i<=n;i++){ const [x,z]=W.RT.path(a+(b-a)*i/n); g[i?'lineTo':'moveTo'](sx(x),sy(z)); } g.stroke(); };
    g.lineJoin='round'; g.lineCap='butt'; if(W.K.solar) for(const x of X){ g.fillStyle='rgba(70,110,190,.55)'; for(const q of [-1,1]) g.fillRect(sx(x)-lw*.27,sy(q>0?Z:0)+1,lw*.54,Math.abs(sy(Z)-sy(0))-2); }   // 태양광: 패널 열
    if(W.thumb){ const t=W.thumb, [HX,HZ]=W.ts||[48,58], kx=(w-2*m)/(X[X.length-1]-X[0]); g.save(); g.globalAlpha=.9; g.drawImage(t,sx(HX),sy(HZ),sx(-HX)-sx(HX),sy(-HZ)-sy(HZ)); g.restore(); }      // 지형 측량: 위에서 본 땅
    g.strokeStyle=W.K.cap?'rgba(90,220,235,.40)':'rgba(150,205,90,.42)'; g.lineWidth=lw*(W.K.cap?.54:.94); for(const q of this.pt) if(q.b-q.a>.05) line(q.a,q.b);
    g.strokeStyle='#ffe11a'; g.lineWidth=1.8; line(0,W.RT.S);
    if(W.si) for(const q of W.si.list) if(q.done){ g.fillStyle='#ff5a36'; g.strokeStyle='#fff'; g.lineWidth=1.5; g.beginPath(); g.arc(sx(q.x),sy(q.z),4.5,0,7); g.fill(); g.stroke(); }      // 문제 패널
    if(W.men) W.men.forEach((q,i)=>{ if(this.role?.fnd?.has(i)){ g.fillStyle='#ff3d2e'; g.strokeStyle='#fff'; g.lineWidth=1.5; g.beginPath(); g.arc(sx(q[0]),sy(q[2]),5,0,7); g.fill(); g.stroke(); } });      // 찾은 사람
    g.font='700 8.5px "Wanted Sans Variable","Wanted Sans",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; for(const [n,z] of [['A',-Z],['B',Z]]){ g.fillStyle='#a530e0'; g.beginPath(); g.arc(sx(X[0]),sy(z),6.5,0,7); g.fill(); g.fillStyle='#fff'; g.fillText(n,sx(X[0]),sy(z)+.5); }
    g.save(); g.translate(sx(P.x),sy(P.z)); g.rotate(-P.yaw); g.fillStyle='#ff3427'; g.strokeStyle='#fff'; g.lineWidth=1.2; g.beginPath(); g.moveTo(0,-8); g.lineTo(6,6); g.lineTo(0,2.6); g.lineTo(-6,6); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  // 암대 접기 자세: k 0 = 펼침, 1 = 접힘. 공식 순서대로 앞 암 → 뒤 암
  // 프로펠러를 공식 사양에 맞춤(2026-12-29): prop = {wb 대각 축간 거리mm, R 날개 반지름mm, fb 앞뒤 축간 거리mm, cone 돌 때 끝이 살짝 들리는 각도(앞,뒤)}. 이웃 날개나 몸체에 닿지 않게 함. 검사: 제작코드 prop/
  tune() { const C=this.C.prop; if(!C||!this.hubs.length) return; const D=this.D, Y=new T.Vector3(0,1,0), M=new T.Matrix4(), at=o=>o.getWorldPosition(new T.Vector3()).applyMatrix4(M); D.updateWorldMatrix(true,true); M.copy(D.matrixWorld).invert();
    const P=this.hubs.map(h=>at(h.o)); let d=0; for(const a of P) for(const b of P) d=Math.max(d,Math.hypot(a.x-b.x,a.z-b.z)); const K=d/C.wb, R=C.R*K;
    if(C.fb){ const now=Math.abs(P[this.hubs.findIndex(h=>h.front)].z-P[this.hubs.findIndex(h=>!h.front)].z), dz=C.fb*K-now; for(const a of this.arms){ const c=at(a.o), i=this.hubs.findIndex(h=>{ let o=h.o; while(o&&o!==a.o) o=o.parent; return o; }); if(i<0) continue; const x=P[i].x-c.x, z=P[i].z-c.z, r=Math.hypot(x,z), t=z+(a.f?dz*(1-C.sh):-dz*C.sh), g=Math.sign(x)*Math.acos(Math.max(-1,Math.min(1,t/r))), g0=Math.atan2(x,z); a.b=g-g0; a.o.quaternion.setFromAxisAngle(Y,a.b); const ex=a.f?0:(C.ext||0)*K; a.p0=a.o.position.clone(); a.e=new T.Vector3(Math.sin(g),0,Math.cos(g)).multiplyScalar(ex); a.o.position.add(a.e);
        const L=[...(this.C[a.f?'front':'rear']||[]),...(a.f?Object.keys(this.C.spots).filter(k=>/nozzle/.test(k)).map(k=>this.C.spots[k]):[])]; L.forEach(q=>{ if(Math.sign(q[0])!==Math.sign(x)) return; const o=q.o0=q.o0||[...q], u=o[0]-c.x, w=o[2]-c.z, s=Math.sin(a.b), k=Math.cos(a.b); q[0]=c.x+u*k+w*s+a.e.x; q[2]=c.z-u*s+w*k+a.e.z; }); }
      for(const [k,L] of [['r',this.C.rear],['f',this.C.front]]) L?.forEach((q,i)=>this.sprays[k][i]?.position.set(...q)); D.updateWorldMatrix(true,true); }
    const v=new T.Vector3(), I=new T.Matrix4(), N=new T.Matrix4(); for(const h of this.hubs){ I.copy(h.o.matrixWorld).invert(); for(const b of h.b){ const p=b.o.position, k=new T.Vector3().setFromMatrixScale(h.o.matrixWorld).x; let far=0; const tip=new T.Vector3(); b.o.updateWorldMatrix(true,true); N.copy(b.o.matrixWorld).invert(); const pts=[]; b.o.traverse(o=>{ const g=o.isMesh&&/^날개/.test(o.material.name)&&o.geometry.attributes.position; if(!g) return; const m=N.clone().multiply(o.matrixWorld); for(let i=0;i<g.count;i++){ v.fromBufferAttribute(g,i).applyMatrix4(m); const l=Math.hypot(v.x,v.z); if(l>far){ far=l; tip.copy(v); } if(i%2===0) pts.push(v.x,v.z); } });
        const ca=Math.cos(b.a), sa=Math.sin(b.a), sx=b.o.scale.x, rad=s=>{ let m=0; for(let i=0;i<pts.length;i+=2){ const x=pts[i]*sx*s, z=pts[i+1]*sx*s; m=Math.max(m,Math.hypot(p.x+x*ca+z*sa,p.z-x*sa+z*ca)); } return m; }; let s=1; for(let i=0;i<4;i++) s*=R/k/rad(s); b.o.scale.multiplyScalar(s);
        const e=(h.front?C.cone[0]:C.cone[1])*Math.PI/180; if(e) b.c=new T.Quaternion().setFromAxisAngle(new T.Vector3(tip.x,0,tip.z).normalize().cross(Y),e); } } }
  pose(k) { const sm=x=>{ x=Math.max(0,Math.min(1,x)); return x*x*x*(x*(x*6-15)+10); }, R=this.C.lift===M4LIFT, F=R?sm((k-.38)/.62):sm(k/.58), B=R?sm(k/.62):sm((k-.40)/.60), FP=R?sm((k-.22)/.46):F, BP=R?sm(k/.40):B, Y=this._Y||(this._Y=new T.Vector3(0,1,0)), q=this._q||(this._q=new T.Quaternion()), W=d=>Math.atan2(Math.sin(d),Math.cos(d));
    for(const a of this.arms){ const f=a.f?F:B; a.o.quaternion.setFromAxisAngle(a.n,a.a*f); if(a.b){ a.o.quaternion.premultiply(q.setFromAxisAngle(Y,a.b*(1-f))); a.o.position.copy(a.p0).addScaledVector(a.e,1-f); } }
    for(const h of this.hubs){ const e=h.front?FP:BP; if(h.r0===undefined) h.r0=h.g; h.g=h.r0+W(h.f-h.r0)*e; h.o.quaternion.copy(h.q0).multiply(q.setFromAxisAngle(Y,h.g)); for(const b of h.b){ b.o.quaternion.setFromAxisAngle(Y,W(b.f)*e).multiply(q.setFromAxisAngle(b.x,b.d*e)); if(b.c&&e<1) b.o.quaternion.multiply(q.identity().slerp(b.c,1-e)); b.o.position.y=b.y+b.up*e; } } }
  // 카메라가 붙어 있는 기체(Matrice 4): 위에 다는 장비를 버튼으로 달고 뗌
  accUI() { const P=this.C.pay, g=this.gb=document.createElement('div'); g.className='m3c m3gb'; g.setAttribute('role','group'); g.setAttribute('aria-label','기체 위에 다는 장비'); g.innerHTML=P.list.map((q,i)=>i<P.fix?'':`<button data-n="${i}"></button>`).join(''); this.L.el.appendChild(g);
    this.pm=document.createElement('div'); g.addEventListener('pointerdown',v=>v.stopPropagation()); g.addEventListener('click',v=>{ const b=v.target.closest('button'); if(b){ const n=+b.dataset.n; this.mount(this.ps[n]>=0?-1:n,n); } }); }
  // 눈에 보이는 짐벌은 조금만 돌고(실제로 좌우로는 거의 못 돎), 바라보는 방향은 보이지 않는 축이 맡음
  virt(G,vis,yaw) { const p=new T.Object3D(), q=new T.Object3D(); G.updateWorldMatrix(true,true); p.position.copy(vis.getWorldPosition(new T.Vector3())); G.getWorldPosition(this._g||(this._g=new T.Vector3())); G.worldToLocal(p.position); p.add(q); G.add(p); Object.assign(G.userData,{pan:p,tilt:q,vis,yaw}); return G; }
  // 짐벌 L·R: 아래쪽 버튼을 누르면 목록이 펼쳐지고, 고르거나 바깥을 누르면 닫힘 (L·R 은 기체가 앞을 볼 때의 왼쪽·오른쪽)
  payMenu(n) { const e=this.pm, was=e.classList.contains('on')?this.mn2:-1, open=n>=0&&was!==n; this.mn2=n; for(const b of this.gb.children) b.setAttribute('aria-expanded',open&&+b.dataset.n===n);
    if(open){ const btn=this.gb.children[n], q=btn.getBoundingClientRect(), L=this.L.el.getBoundingClientRect(), w=e.offsetWidth, h=e.offsetHeight; for(const b of e.querySelectorAll('[data-i]')) b.setAttribute('aria-checked',+b.dataset.i===this.ps[n]); e.firstChild.textContent='짐벌 '+'LR'[n]; { const r=REC[SCN]||[]; for(const b of e.querySelectorAll('[data-i]')) b.classList.toggle('rec',r.includes(this.C.pay.list[+b.dataset.i]?.[0])); } e.setAttribute('aria-label','짐벌 '+'LR'[n]+'에 달 젠뮤즈');
      const up=q.top-h-8>=8; e.style.left=Math.round(Math.max(8,Math.min(innerWidth-w-8,q.left+q.width/2-w/2))-L.left)+'px'; e.style.top=Math.round((up?q.top-h-8:Math.max(8,Math.min(innerHeight-h-8,q.bottom+8)))-L.top)+'px'; }
    e.classList.toggle('on',open); e.inert=!open; }
  payUI() { if(this.C.pay.fix) return this.accUI(); const g=this.gb=document.createElement('div'); g.className='m3c m3gb'; g.setAttribute('role','group'); g.setAttribute('aria-label','짐벌에 달 젠뮤즈'); g.innerHTML='<button data-n="0" aria-haspopup="menu"></button><button data-n="1" aria-haspopup="menu"></button>'; this.L.el.appendChild(g);
    const e=this.pm=document.createElement('div'); e.className='m3p'; e.setAttribute('role','menu'); e.inert=true; e.innerHTML='<div class="hd"></div>'+[...this.C.pay.list.map((q,i)=>[i,q[2],q[3]]),[-1,'없음','비워 두기']].map(q=>`<button role="menuitemradio" data-i="${q[0]}"><b>${q[1]}</b><span>${q[2]}</span><em>추천</em></button>`).join(''); this.L.el.appendChild(e);
    for(const x of [g,e]) x.addEventListener('pointerdown',v=>v.stopPropagation()); g.addEventListener('click',v=>{ const b=v.target.closest('button'); if(b) this.payMenu(+b.dataset.n); });
    e.addEventListener('click',v=>{ const b=v.target.closest('button'); if(!b) return; const n=this.mn2; this.payMenu(-1); g.children[n].focus({preventScroll:true}); this.mount(+b.dataset.i,n); }); e.addEventListener('wheel',v=>v.stopPropagation(),{passive:true});
    document.addEventListener('pointerdown',v=>{ if(e.classList.contains('on')&&!e.contains(v.target)&&!g.contains(v.target)) this.payMenu(-1); },true);
    document.addEventListener('keydown',v=>{ if(v.key==='Escape'&&e.classList.contains('on')){ const n=this.mn2; v.stopPropagation(); this.payMenu(-1); g.children[n].focus({preventScroll:true}); } },true); }
  // 다른 기체로 넘어갈 때: 켜 둔 카메라 창·조명·방송·목록을 모두 끔
  leave() { if(this.dead) return; const r=this.role; if(r?.on.size){ r.off(); r.ui(); } else r?.askFor(null); if(this.pm) this.payMenu(-1); }
  // 젠뮤즈 바꿔 달기 (i = 목록 순서, -1 = 떼기). 처음 고를 때만 내려받음
  // 페이로드 점: 젠뮤즈가 달려 있으면 젠뮤즈에, 비어 있으면 기체 아래 짐벌 다는 자리에
  spotOf(id) { const P=this.C.pay, n=P?.fix?P.list.findIndex(q=>q[1]===id):-1; return n>=0&&this.ps[n]<0?P.dot[n]:this.C.spots[id]; }      // 아직 안 단 장비는 다는 자리에 점을 찍음
  spotAt() { if(!this.C.spots.zpick_400){ if(this.ready) this.next=0; return; } const n=this.ps[0]>=0?0:this.ps[1]>=0?1:-1, a=this.C.spots.zpick_400; (this.pz||(this.pz=new T.Vector3())).set(n<0?0:n?-a[0]:a[0],n<0?.222:a[1],n<0?.150:a[2]); if(this.ready) this.next=0; return this.pz; }
  // 단 장비를 견적함에 자동으로 담음 (접느라 저절로 떼어진 것은 견적함에 그대로 둠)
  gear(n,i) { const g=this.gr||(this.gr={}), o={}; g[n]=i; for(const k in g){ const id=this.C.pay.list[g[k]]?.[1]; if(id) o[id]=(o[id]||0)+1; } window.bagGear?.(this.L.id,o); }
  async mount(i,n,keep) { const C=this.C.pay; if(C.fix&&n===undefined) n=i; if(n<C.fix) return; if(n===undefined) n=this.ps.includes(i)?this.ps.indexOf(i):this.ps[0]>=0&&this.ps[1]<0?1:0; this.ps[n]=i; if(!keep) this.gear(n,i); if(C.belly&&i>=0&&this.st.fold) this.set('fold',0); this.spotAt(); this.sync(); const q=C.list[i], B=this.payB[n], load=f=>this.ld.loadAsync('model/z_'+f+'.glb'+VER).then(g=>{ g.scene.traverse(o=>{ if(o.isMesh){ o.castShadow=!/로고|글씨|렌즈|창|은색|빨강|노랑|뎀퍼/.test(o.material.name||''); o.receiveShadow=true; const m=o.material; if(!m.userData.z){ m.userData.z=1; this.scanMat(m); this.glass(m); if(/^렌즈.앞유리/.test(m.name)){ m.transparent=true; m.blending=T.AdditiveBlending; m.depthWrite=false; } } } }); return g.scene; });
    if(q){ if(C.dgc) try{ if(!this.dgc) this.dgc=load(C.dgc).then(g=>{ this.D.add(g); this.dg=g; return g; }); await this.dgc; }catch(e){ console.error(e); this.dgc=null; }      // 듀얼 짐벌 커넥터: 젠뮤즈를 다는 받침
      try{ const m=await (this.payM[q[0]]||(this.payM[q[0]]=load(q[4]||q[0]))); if(!B[q[0]]){ const G=m.clone(); if(C.fix) G.position.set(...C.at[n]); else G.position.set(n?-C.at[0]:C.at[0],C.at[1],C.at[2]); G.traverse(o=>{ if(o.name==='팬축') G.userData.pan=o; if(o.name==='틸트축') G.userData.tilt=o; }); if(C.fix) this.virt(G,G.userData.tilt,q[0]==='s1'?.5:.3); G.visible=false; B[q[0]]=G; this.D.add(G); } }catch(e){ console.error(e); delete this.payM[q[0]]; } }
    if(this.ps[n]!==i) return; for(const k in B) B[k].visible=!!q&&k===q[0]; this.payG[n]=q?B[q[0]]:null; if(C.fix&&this.payG[C.fix+1]) this.payG[C.fix+1].position.y=C.at[C.fix+1][1]+(this.ps[C.fix]>=0?C.up:0); /* AL1 이 있으면 AS1 은 그 위에 */ if(this.dg) this.dg.visible=this.ps.some(x=>x>=0); this.key.shadow.needsUpdate=true; if(this.W) this.W.light.shadow.needsUpdate=true; if(C.fix&&this.ready) this.layout(); }
  // 짐벌: 배경에서 정한 곳을 바라보며 천천히 훑음 (두 대는 같이 움직여 서로 부딪히지 않음)
  // 카메라 머리가 좌우로 돌 수 있는 각도: 고정 카메라는 짐벌 목 한계, M400 은 두 대를 달면 옆 젠뮤즈에 닿지 않는 만큼
  panMax(k) { const P=this.C.pay; if(P.fix) return this.payG[0]?.userData.yaw||.85; const a=this.payG[0], b=this.payG[1]; if(!(a&&b)) return 2.3; const c=[0,1].every(n=>/^h30/.test(P.list[this.ps[n]]?.[0]||'')); return c?.38:1.05; }
  gimbal(t,dt) { const W=this.W; for(const [n,G] of this.payG.entries()){ if(!G||!G.visible||!G.userData.tilt) continue; if(n<this.C.pay.fix&&this.C.pay.fix>1&&n!==(this.role?.on.has('p1')?1:0)) continue; const u=G.userData, k=this.C.pay.list[this.ps[n]]?.[0]; let y=.30*Math.sin(t*.38), x=.10+.12*Math.sin(t*.27+1);
    if(W?.K.look){ const L=W.K.look; y=Math.atan2(L[0],L[2])-this.D.rotation.y; y-=Math.round(y/6.2831853)*6.2831853; y=Math.max(-1.7,Math.min(1.7,y))+(W.find?.006:W.ops?.S.h||/crew|hot/.test(W.ops?.S.mode)?.012:W.K.see?.05:.20)*Math.sin(t*.30); x=Math.atan2(-L[1],Math.hypot(L[0],L[2]))+(W.find||W.ops?.S.h?.006:W.ops?.02:.05)*Math.sin(t*.43); } else if(W?.K.tilt){ y=.05*Math.sin(t*.5); x=W.K.tilt; }
    const A=this.role?.aim(k,t,W); if(A) [y,x]=A; else if(k==='v1'){ y=0; x=Math.max(.15,Math.min(.6,x)); } const cam=/^h30/.test(k), pm=cam?this.panMax(k):(u.yaw||.38); if(cam&&W?.ops){ W.ops.S.lim=pm; W.ops.S.err=this.role?.man||this.role?.tk?9:Math.hypot(y-(u.y||0),(x-(u.x||0))*.7); } y=Math.max(-pm,Math.min(pm,y))*(1-Math.min(1,this.cur.fd*1.6)); const mn=cam&&W&&this.role?.man, kr=mn?11:W?.find||W?.si?.at&&W.si.t>1.2?7:A&&this.role.yq?(this.role.yq.o?Math.min(8,2.5+this.role.yq.t*3):1.6):W?.si?.at?3.4:2.2; if(cam&&W){ /* 머리는 홱 돌지 않게 속도와 가속을 제한 */ const T=this.role?.yq?.o, d=dt||.016, cl=a=>Math.max(-.5,Math.min(.5,a)); if(T&&u.lt===T){ u.fy=ease(u.fy,cl((y-u.ly)/d),9,dt); u.fx=ease(u.fx,cl((x-u.lx)/d),9,dt); } else u.fy=u.fx=0; u.lt=T; u.ly=y; u.lx=x; const vm=mn?3.2:T||W.find||W.ops||W.si?.at?1.15:.45, v=Math.max(-vm,Math.min(vm,(y-(u.y||0))*kr+u.fy)); u.vy=ease(u.vy||0,v,mn?30:T?14:7,dt); u.x=(u.x||0)+u.fx*dt; u.y=Math.max(-pm,Math.min(pm,(u.y||0)+u.vy*dt)); } else { u.vy=0; u.y=ease(u.y||0,y,kr,dt); } if(cam&&W&&!mn&&this.role?.tk&&this.role.yq?.o){ /* 누른 대상 추적: 0.5초 만에 부드럽게 출발해 부드럽게 멈추며 가운데에 맞추고, 그 뒤로는 뒤처지지 않고 계속 가운데 */ const q=this.role.yq; if(q.y0===undefined){ q.y0=u.y||0; q.x0=u.x||0; q.d=.46+.16*Math.hypot(y-q.y0,x-q.x0); q.s=0; } q.s=Math.min(1,q.s+(dt||0)/q.d); const e=q.s*q.s*q.s*(q.s*(q.s*6-15)+10); u.y=q.y0+(y-q.y0)*e; u.x=q.x0+(x-q.x0)*e; u.vy=0; } else u.x=ease(u.x||0,x,kr,dt); u.pan.rotation.y=u.y; u.tilt.rotation.x=u.x-(W?this.D.rotation.x:0); if(u.neck) u.neck.rotation.y=u.y; if(u.vis&&!(this.C.pay.belly&&k==='v1')) u.vis.rotation.set(u.tilt.rotation.x,0,0,'YXZ'); } }
  want() { return SCN; }                    // 지금 고른 배경
  goScene(k) { if(k!==SCN){ SCN=k; for(const id in vs) if(!vs[id].dead){ if(k==='studio') vs[id].role?.off(); vs[id].sync(); } } }
  ez(x) { return x*x*(3-2*x); }
  zoom() { const f=this.C.near&&!this.W?1-this.C.near*this.ez(this.cur.fd||0):1; return f*(1+.16*this.cur.fly)*(this.W?this.W.K.zoom/1.16*(this.C.wz||1):1); }
  set(k,v) { const s=this.st; s[k]=v?1:0;
    if(k==='s4'&&v) s.s2=0; if(k==='s2'&&v) s.s4=0; if((k==='s2'||k==='s4')&&v) s.fly=1; if(k==='fly'&&!v) s.s2=s.s4=0; if(k==='fold'&&v) s.fly=s.s2=s.s4=0; else if(v&&(k==='fly'||k==='s2'||k==='s4')) s.fold=0; const P=this.C.pay; if(k==='fold'&&v&&P?.belly) for(let n=P.fix;n<this.ps.length;n++) if(this.ps[n]>=0) this.mount(-1,n,true); /* 밑에 단 장비는 접으면 암대와 부딪히므로 떼고 접음 */ this.sync(); }
  sync() { this.L.el.classList.toggle('onmap',SCN!=='studio'); for(const b of this.pick?.children||[]) b.setAttribute('aria-pressed',b.dataset.s===SCN); const f=this.ctl.children[1]; if(f) f.textContent=SCN==='field'||SCN==='solar'||SCN==='survey'||SCN==='plant'||SCN==='rescue'?'자동 비행':SCN==='mount'?'비탈 비행':'비행'; const fb=this.ctl.children[0]; if(fb) fb.style.display=SCN==='studio'?'':'none'; if(f) f.style.display=SCN==='fire'?'none':'';   // 산불 감시는 제자리 비행이라 비행 버튼이 필요 없음
   
    if(this.gb&&this.C.pay.fix) for(const b of this.gb.children){ const n=+b.dataset.n, q=this.C.pay.list[n], on=this.ps[n]>=0; b.innerHTML=`${q[3]} <strong>${q[2]}</strong> ${on?'떼기':'달기'}<em>추천</em>`; b.classList.toggle('has',on); b.classList.toggle('rec',!on&&(REC[SCN]||[]).includes(q[0])); } else if(this.gb){ const L=this.C.pay.list, free=(REC[SCN]||[]).filter(k=>!this.ps.some(i=>L[i]?.[0]===k)).map(k=>L.find(q=>q[0]===k)?.[2]); for(const b of this.gb.children){ const n=+b.dataset.n, q=this.C.pay.list[this.ps[n]]; const r=q?null:free.shift(); b.innerHTML=`짐벌 ${'LR'[n]} <strong>${q?q[2]:'없음'}</strong>${r?`<em>추천 ${r}</em>`:''} ▾`; b.classList.toggle('has',!!q); b.classList.toggle('rec',!!r); } }
    for(const b of this.ctl.children) b.setAttribute('aria-pressed',b.dataset.k==='auto'?AUTO:b.dataset.k==='fold'?!this.st.fold:!!this.st[b.dataset.k]); this.role?.sync(); }
  // 질감: 잔 알갱이(높이 m, 크기 m) · 넓은 울퉁불퉁 · 광택 얼룩 · 색 얼룩 · 섬유/잔흠집
  detail(m) { const K=SURF.find(k=>k[0].test(m.name)); if(!K) return; m.userData.K=K; if(m.normalMap&&K[8]) m.normalScale.setScalar(K[8]); if(K[7]!=null) m.roughness=K[7]; }
  scanMat(m) { const U=this.U, K=m.userData.K; if(LITE&&m.clearcoat) m.clearcoat=0; const tip=/^날개/.test(m.name||''); m.customProgramCacheKey=()=>(K?'dt':'pl')+(tip?/끝/.test(m.name)?'t':'b':''); m.onBeforeCompile=s=>{ if(tip) s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>',`{vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);normal=normalize(mix(normal,up,${/끝/.test(m.name)?'1.':'.55'}));}\n#include <lights_physical_fragment>`);     // 날개는 비틀린 각도에 따라 두 개만 어둡거나 붉게 보이지 않게, 위를 보는 면처럼 빛을 받음
    s.uniforms.uScan=U.scan; s.uniforms.uOn=U.on;
    if(K){ Object.assign(s.uniforms,{tG:{value:TEX.g},tS:{value:TEX.s},tF:{value:TEX.f},uA:{value:new T.Vector4(K[1],1/K[2],K[3],K[4])},uB:{value:new T.Vector2(K[5],K[6])}});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aP,aN;varying vec3 vP,vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=aP;vQ=aN;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vP,vQ;uniform sampler2D tG,tS,tF;uniform vec4 uA;uniform vec2 uB;vec3 tw;float dS,dF,dH;
${LITE?'float tri(sampler2D t,vec3 p){vec2 u=tw.x>.5?p.zy:tw.y>.5?p.xz:p.xy;return texture2D(t,u).r;}':'float tri(sampler2D t,vec3 p){return texture2D(t,p.zy).r*tw.x+texture2D(t,p.xz).r*tw.y+texture2D(t,p.xy).r*tw.z;}'}`)
       .replace('#include <color_fragment>',`#include <color_fragment>
tw=pow(abs(normalize(vQ)),vec3(5.));tw/=tw.x+tw.y+tw.z;dS=${LITE?'tri(tS,vP*6.)':'tri(tS,vP*3.1)*.62+tri(tS,vP.yzx*11.3+.37)*.38'};dF=uB.y>0.?tri(tF,vP*8.):0.;
float dG=uA.x>0.?tri(tG,vP*uA.y):.5;dH=(dG-.5)*uA.x+(dS-.5)*uA.z;
diffuseColor.rgb*=max(.15,1.+(dS-.5)*uB.x*2.+(dG-.5)*uB.x*.8+dF*uB.y*1.6);`)
       .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+(dS-.5)*uA.w*2.+(dG-.5)*uA.w*.5+dF*uB.y*.25,.08,1.);`)
       .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 q=-vViewPosition,sx=dFdx(q),sy=dFdy(q),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);vec2 g=vec2(dFdx(dH),dFdy(dH));vec3 nn=abs(d)*normal-sign(d)*(g.x*r1+g.y*r2);float ll=length(nn);if(ll>1e-12)normal=nn/ll;}`); }
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uScan,uOn;float gl(float x){float f=abs(fract(x*38.)-.5),w=fwidth(x*38.);return smoothstep(.5-min(w*1.1,.10),.5,f)*clamp(1.4-w*2.2,0.,1.);}')
     .replace('#include <opaque_fragment>','#include <opaque_fragment>\nif(!(gl_FragColor.r+gl_FragColor.g+gl_FragColor.b<1e5))gl_FragColor=vec4(.02,.02,.02,1.);')
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(uOn>.001){float d=vW.z-uScan;float l=exp(-(d*d/.000036))*7.;float tr=d>0.?exp(-d*5.):0.;float g=max(gl(vW.x),max(gl(vW.y),gl(vW.z)));float f=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),2.);totalEmissiveRadiance+=vec3(1.,.60,.18)*(l+tr*(g*.55+f*.7))*uOn;}'); }; }
  async load() {
    try {
      if(!TEX.g){ const tl=new T.TextureLoader(), lt=n=>new Promise(ok=>{ const t=tl.load('model/'+n+'.webp'+VER,()=>ok(t),0,()=>ok(t)); t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=4; }); [TEX.g,TEX.s,TEX.f]=await (TEX.p||(TEX.p=Promise.all(['d_grain','d_spot','d_fiber'].map(lt)))); }
      const ld=this.ld=new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
      const g=await new Promise((ok,no)=>ld.load((LITE?this.C.glb.replace('.glb','_m.glb'):this.C.glb)+VER,ok,e=>{ if(e.total) this.bar.firstChild.style.width=Math.min(100,e.loaded/e.total*100)+'%'; },no));
      const seen=new Set(), nm=new T.Matrix3(), a=new T.Vector3(), geos=new Set(); g.scene.updateMatrixWorld(true);
      g.scene.traverse(o=>{ if(!o.isMesh||geos.has(o.geometry)) return; geos.add(o.geometry);      // 쉬는 자세의 실제 크기 좌표: 프로펠러가 돌아도 무늬가 붙어 있음
        const G=o.geometry, n=G.attributes.position.count, P=new Float32Array(n*3), Q=new Int8Array(n*4); nm.getNormalMatrix(o.matrixWorld);
        for(let i=0;i<n;i++){ a.fromBufferAttribute(G.attributes.position,i).applyMatrix4(o.matrixWorld).toArray(P,i*3); a.fromBufferAttribute(G.attributes.normal,i).applyMatrix3(nm).normalize(); Q[i*4]=a.x*127; Q[i*4+1]=a.y*127; Q[i*4+2]=a.z*127; }
        G.setAttribute('aP',new T.BufferAttribute(P,3)); G.setAttribute('aN',new T.BufferAttribute(Q,4,true)); });
      this.D.add(g.scene);
      g.scene.traverse(o=>{
        if(o.isMesh){ o.castShadow=o.receiveShadow=true; const m=o.material, n=m.name; if(/^날개/.test(n)) o.receiveShadow=false; if(/^렌즈/.test(n)) o.castShadow=false; if(!seen.has(m)){ seen.add(m); this.glass(m); if(/^렌즈.앞유리/.test(n)){ m.transparent=true; m.blending=T.AdditiveBlending; m.depthWrite=false; } if(/^날개끝/.test(n)) m.emissive.copy(m.color).multiplyScalar(.22); for(const k of ['map','normalMap']) if(m[k]) m[k].anisotropy=8;
          if(n==='조명알'&&this.C.beam){ m.userData.k=5; this.lampM.push(m); }
          if(n==='조명렌즈'||n==='반사판'){ const ag=!!this.C.rear; m.emissive=ag?new T.Color(.93,.97,1):new T.Color(1,.88,.68); m.userData.k=n==='반사판'?(ag?3:1.6):ag?26:14; this.lampM.push(m); }
          if(n==='상태등 초록') m.emissiveIntensity=2.2;
          if(n==='전조등 유리'){ m.transparent=true; m.opacity=.12; m.transmission=0; }
          if(n==='약제통 백색'){ m.emissive=new T.Color(0x2a2522); m.emissiveIntensity=.3; }
          this.detail(m); this.scanMat(m); if(!m.transparent&&!(m.transmission>0)){ m.side=T.DoubleSide; m.shadowSide=T.BackSide; } } }      // 부품 이음매의 바늘구멍으로 뒤의 분무가 비쳐 흰 점처럼 보이지 않게, 안쪽 면도 그림
        if(/^[앞뒤].*프로펠러.회전축$/.test(o.name)){ const s=((o.name.includes('앞')===o.name.includes('왼쪽'))?-1:1)*(this.L.id==='t70p'?-1:1);   // 위에서 볼 때 +1 = 반시계. T25P·T25: 앞 오른쪽 반시계, 앞 왼쪽 시계, 뒤는 반대 / T70P 는 모두 반대
          this.hubs.push({o,s,q0:o.quaternion.clone(),g:0,f:o.userData['접힘회전']||0,front:/^앞/.test(o.name),b:o.children.filter(c=>/^날개.펼침축/.test(c.name)).map(c=>({o:c,a:c.userData['펼침각']||0,f:c.userData['접힘각']||0,x:new T.Vector3(-Math.sin(c.userData['축각']||0),0,-Math.cos(c.userData['축각']||0)),d:c.userData['처짐']||0,up:c.userData['들림']||0,y:c.position.y}))}); }
        if(/^확장.노즐/.test(o.name)&&!o.isMesh) this.exts.push(o); if(!o.isMesh&&/^[앞뒤].*팔.접이축$/.test(o.name)) { const n=o.userData['접힘축']||[0,0,1]; this.arms.push({o,a:o.userData['접힘각'],n:new T.Vector3(n[0],n[2],-n[1]),f:/^앞/.test(o.name)}); }
      });
      this.tune();
      if(this.C.pay?.fix){ let a; g.scene.traverse(o=>{ if(/^틸트축/.test(o.name)&&!o.isMesh) a=o; }); if(a){ const G=new T.Group(); this.D.add(G); this.virt(G,a,this.C.pay.belly?.85:.5); { const b=a.parent; let q; b.children.find(o=>/^짐벌.받침/.test(o.name))?.traverse(o=>{ if(o.isMesh) q=q||o; }); if(q&&/^짐벌.받침축/.test(b.name)){ /* 짐벌 목: 둥근 축을 중심으로 받침과 카메라가 함께 좌우로 돎 */ b.parent.updateWorldMatrix(true,true); const bl=this.C.pay.belly; const N=new T.Group(); b.parent.add(N); N.position.set(0,0,bl?.294:.2475); b.position.z-=N.position.z; N.add(b); G.userData.neck=N; } } for(let i=0;i<this.C.pay.fix;i++) this.payG[i]=G; } } this.bar.remove(); if(this.cur.fd){ this.pose(this.cur.fd); if(this.dimG) this.dimSet(1); } this.ready=true; this.frame(); this.box.classList.add('on'); this.ctl.classList.add('on'); this.pick.classList.add('on'); this.next=.6; this.t=0; if(this.C.pay){ this.spotAt(); this.sync(); this.gb.classList.add('on'); import('./pay.js'+VER).then(m=>{ this.role=new m.Roles(this,LITE); }).catch(e=>console.error(e)); }
      if(TEST) (window.__m=window.__m||{})[this.L.id]=this; document.dispatchEvent(new Event('m3d:ready')); this.ahead();
    } catch(e) { console.error(e); fallback(this.L); }
  }
  // 화면 배치: 기체가 견적함을 뺀 무대 가운데에 오도록
  layout() {
    const w=this.box.clientWidth||innerWidth, h=this.box.clientHeight||innerHeight, ph=innerWidth<640, cx=CX, L=this.L;
    if(w!==this.w||h!==this.h){ this.w=w; this.h=h; this.res(); this.bg(w,h,cx); }
    else if(cx!==this.cx) this.bg(w,h,cx);
    this.cx=cx; let cy=.468*h, room=0;
    if(ph){                                   // 휴대폰: 위 = 이름·담기, 가운데 = 기체, 아래 = 효과 버튼 → 제원 → 설명
      const sc=$('#screen'), top=sc.offsetTop+sc.offsetHeight, bot=$('#i1').closest('.info').offsetTop, sv=L.figIn.querySelector('svg.dim'), n=sv?.querySelector('.n'), k=sv?.querySelector('.k');
      let y=bot-16; if(n&&k&&L.geo){ const ny=+n.getAttribute('y'), ky=+k.getAttribute('y'); sv.style.transform=`translateY(${Math.round(y-L.geo.top-ny)}px)`; y-=ny-ky+14; }
      this.cty=Math.round(y-14-40); room=this.cty-top-18-50; cy=top+room/2+6;
      ['#prev','#next'].forEach(q=>{ $(q).style.top=Math.round(cy-22)+'px'; $(q).style.marginTop='0px'; }); } this.cam.aspect=w/h; this.cam.fov=this.W?.K.fov||28; this.cam.setViewOffset(w,h,w/2-cx,h/2-cy,w,h);
    const want=ph?Math.min(cx*2*.68,room/.78):Math.min(cx*2*.455,h*.59), k=2*Math.tan(this.cam.fov*Math.PI/360), dist=this.C.span*(this.C.vs||1)/want*h/k; const old=this.dist; this.dist=Math.max(this.W?.K.fov?1.5:2.4,dist);
    this.oc.maxDistance=this.dist*(this.W?2.1:1.5); this.oc.minDistance=this.dist*(this.W?.K.fov?.62:.38)/(this.C.vs||1);
    if(!this.placed){ this.placed=true; this.oc.target.set(0,this.C.mid,.05); this.aim(.58,1.33,this.dist); this.oc.update(); }
    else if(old&&Math.abs(old-this.dist)>.01){ const t=this.oc.target; this.cam.position.sub(t).multiplyScalar(this.dist/old).add(t); this.oc.update(); }   // 화면 크기가 바뀌면 거리도 같이 맞춤
    this.bar.style.left=cx+'px'; this.bar.style.top=cy+'px';
    const c=this.ctl.style; c.left=cx+'px';
    const nar=cx*2<900; if(this.C.rear){ this.ctl.children[3].textContent=ph?'2방향':nar?'2방향 분무':'기본 2방향 분무'; this.ctl.children[4].textContent=ph?'4방향':nar?'확장 4방향':'확장노즐 4방향 분무'; }
    const inf=Math.max(...['#i1','#i2','#i3','#i4'].map(q=>{const e=$(q);return e?e.parentElement.getBoundingClientRect().left+e.offsetWidth:0})), up=ph||!!this.gb||cx-this.ctl.offsetWidth/2<inf+18;
    { const q=this.pick.style; if(ph){ q.left=cx+'px'; q.transform='translateX(-50%)'; q.top=(this.cty-50)+'px'; } else { const i=$('#i1').closest('.info'); q.left=i.offsetLeft+'px'; q.transform=''; q.top=(i.offsetTop-46)+'px'; } }
    if(ph){ c.top=this.cty+'px'; c.bottom=''; }
    else if(up){ const s=$('#screen'); c.top=(s.offsetTop+s.offsetHeight+10)+'px'; c.bottom=''; const ml=$('#mlist'); if(!ph&&ml){ const r=Math.max(0,...[...ml.children].map(q=>q.getBoundingClientRect().right))+16; c.left=Math.max(cx,r+this.ctl.offsetWidth/2)+'px'; } }
    else { const hn=$('#hint'); c.top=''; c.bottom=(h-hn.offsetTop+12)+'px'; }
    // the tags stay put; the dots follow the model
    this.mpos(); if(this.gb){ const q=this.gb.style, p=this.pick; q.left=c.left; q.top=ph?(this.cty-98)+'px':(p.offsetTop-2)+'px'; if(!ph){ const l=p.offsetLeft+p.offsetWidth+16, hw=Math.max(this.gb.offsetWidth,this.role?.bar.offsetWidth||0)/2, up=cx-hw<Math.max(l,inf+18); q.left=cx+'px'; const bg=$('#bag')?.getBoundingClientRect(), Rm=(bg&&bg.width&&bg.left<innerWidth-40?bg.left:innerWidth)-this.L.el.getBoundingClientRect().left-300; if(up&&Math.max(cx,l+hw)+hw>Rm){ q.left=Math.min(cx,Rm-hw)+'px'; q.top=(p.offsetTop-this.gb.offsetHeight-12)+'px'; } else if(up) q.left=Math.max(cx,l+hw)+'px'; else q.top=($('#hint').offsetTop-14-this.gb.offsetHeight)+'px';      // 아래에서부터 짐벌, 젠뮤즈 기능, 제원 순서로 쌓음
        const sv=L.figIn.querySelector('svg.dim'), k=sv&&[...sv.querySelectorAll('.k')], n=sv?.querySelector('.n'), T0=parseFloat(q.top)-43; this.stk=T0; if(sv&&n&&L.geo){ const ky=Math.max(...k.map(e=>+e.getAttribute('y')),+n.getAttribute('y'))+L.geo.top, ny=+n.getAttribute('y')+L.geo.top-14, hit=!up||(ky>T0-6&&ny<T0+86); sv.style.transform=hit?`translateY(${Math.round(T0-13-ky)}px)`:''; if(hit) this.stk=T0-13-(ky-ny); } } } this.role?.place(); this.sp=[...L.figIn.querySelectorAll('.spot')].map(s=>{ const it=L.items[s.dataset.i], p=this.spotOf(it.id), tag=s.querySelector('.tag');
      s.classList.toggle('free',!p); return {s,tag,p:p&&(it.id==='zpick_400'?this.spotAt():V(p)),m:p&&/nozzle|prop/.test(it.id)&&V([-p[0],p[1],p[2]]),hub:/_prop$/.test(it.id)&&this.hubs?.length>3?this.hubs.filter(h=>h.front).map(h=>h.o):null,path:s.querySelector('.legs path'),sx:parseFloat(s.style.left)/100*L.geo.W,sy:parseFloat(s.style.top)/100*L.geo.H,tx:0,ty:0}; });
    this.sp.forEach(q=>{ const it=L.items[q.s.dataset.i]; q.s.style.left=it.x*100+'%'; q.s.style.top=it.y*100+'%'; q.sx=it.x*L.geo.W; q.sy=it.y*L.geo.H; q.tx=q.sx+(q.tag.bx??parseFloat(q.tag.style.left)); q.ty=q.sy+(q.tag.by??parseFloat(q.tag.style.top)); q.w=q.tag.offsetWidth; q.L=q.s.classList.contains('L'); }); this.nz=this.sp.filter(q=>q.m).map(q=>q.s); this.nz.forEach(e=>e.style.visibility=this.cur.fd>.02?'hidden':'');
    window.dimFix?.(L); if(this.ready&&!this.busyS) this.frame();
  }
  aim(az,pol,d){ const t=this.oc.target; this.cam.position.set(t.x+d*Math.sin(pol)*Math.sin(az),t.y+d*Math.cos(pol),t.z+d*Math.sin(pol)*Math.cos(az)); }
  res() { const w=this.w,h=this.h; this.R.setPixelRatio(this.pr); this.R.setSize(w,h,false); if(this.comp){ this.comp.setPixelRatio(this.pr); this.comp.setSize(w,h); } }
  // 해상도 맞추기: 스튜디오와 맵을 따로 기억(prS·prM). 맵에서 낮춘 값이 스튜디오에 남지 않고, 여유가 있으면 다시 올림. 고화질에서는 화면 고유 해상도 밑으로 내리지 않음
  low() { const F=this.prF, one=Math.min(F,1), hi=QS.u==='hi'&&!PH; return PH?(this.W?.8:one):this.lt?(this.W?.7:one):this.W?(hi?one:Math.min(F,.85)):hi?F:Math.min(F,1.25); }
  prGo() { const p=this.W?this.prM||this.prF:this.prS||this.prF; this.n=0; this.up=0; if(p!==this.pr){ this.pr=p; this.res(); } }
  pace(raw) {
    if(raw>.5){ this.n=0; return; } this.n=(this.n||0)+1; if(this.n<8){ this.A=[]; return; } const A=this.A||(this.A=[]); A.push(raw); this.sum=A.length===1?raw:this.sum+raw;
    if(A.length<41&&!(this.sum>1.6&&A.length>7)) return; const a=A.sort((x,y)=>x-y)[A.length>>1], lo=this.low(), K=this.W?'prM':'prS'; this.n=0;      // 가운데 값으로 판단: 잠깐 멈칫한 것 때문에 화질을 낮추지 않음
    if(a>.0215&&this.pr>lo+.001){ if(this.up>0&&this.up<4) this.wt=Math.min(480,(this.wt||12)*3); this.up=0; this.pr=this[K]=Math.max(lo,this.pr*Math.min(.88,Math.max(.6,Math.sqrt(.017/a)))); this.res(); }
    else if(a>.026){ if(this.W&&a>.030) this.W.thin(); this.slow(a); } else { this.sw=0; this.gd=(this.gd||0)+1; if(this.up) this.up++; if(this.pr<this.prF-.001&&a<.0185&&this.gd>=(this.wt||12)){ this.gd=0; this.up=1; this.pr=this[K]=Math.min(this.prF,this.pr*1.15); this.res(); } return; } this.gd=0; }
  // 오래 느리면 버튼으로 안내만 함. 효과(빛 번짐·가장자리 다듬기)는 끄지 않고, 가벼운 화면에서만 그림자·카메라 창을 덜 자주 그림
  slow(a) { if(PH||a<(this.lt?.034:.05)||(this.sw=(this.sw||0)+1)<6) return; this.sw=0; if(this.lt){ if(this.lv<3){ this.lv=3; if(this.role) this.role.ske=5; } } else if(!QS.u) tip(); }
  bg(w,h,cx) {                               // 페이지 배경과 이어지는 어두운 무대 + 큰 글자
    const k=.5, c=document.createElement('canvas'); c.width=Math.max(2,w*k|0); c.height=Math.max(2,h*k|0); const x=c.getContext('2d'); x.scale(k,k); x.fillStyle='#050506'; x.fillRect(0,0,w,h);
    x.save(); x.translate(cx,h*.52); x.scale(1,.8*h/(w*.7)); const g=x.createRadialGradient(0,0,0,0,0,w*.7); g.addColorStop(0,'#1b1c20'); g.addColorStop(.5,'#0d0e10'); g.addColorStop(1,'#050506'); x.fillStyle=g; x.fillRect(-w,-w*2,w*2,w*4); x.restore();
    let fs=Math.min(cx*2*.40,h*.46); x.font=`500 ${fs}px "Wanted Sans Variable","Wanted Sans",sans-serif`; x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='rgba(255,255,255,.05)'; x.fillText(this.C.word,cx,h*.47);
    const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; if(this.W){ this.bgS?.dispose?.(); this.bgS=t; } else { this.S.background?.dispose?.(); this.S.background=t; } this.S.backgroundIntensity=this.lt?.5:1; }
  step(dt) {
    const s=this.st, c=this.cur, W=this.W; if(this.scn!==SCN&&!this.busyS) this.scene(SCN); this.t+=dt; const t=this.t, C=this.C, spray=s.s2||s.s4;
    c.lamp=ease(c.lamp,s.lamp,5,dt); 
    // 이륙: 날개 펴기 → 회전이 충분히 붙음 → 천천히 떠오름 / 착륙: 돌면서 천천히 내려옴 → 회전 멈춤 → 날개 접기
    const go=W?1:s.fly, air=go||c.up>.001, spun=c.spin>.82; c.vu=ease(c.vu||0,go?(spun||c.up>0?1:0):-1,1.8,dt); c.up=Math.max(0,Math.min(1,(c.up||0)+c.vu*dt/(go?3.8:3.2))); if(c.up===0&&c.vu<0) c.vu=0;
    if(this.glM){ const W=this.W, k=(W?Math.min(1,W.K.env/1.15)*(W.K.dusk?.3:.9):.75)*(1-.88*(this.role?.nt||0)); for(const m of this.glM) m.envMapIntensity=k*m.userData.k; }
    c.fly=c.up*c.up*c.up*(c.up*(c.up*6-15)+10); c.spin=ease(c.spin,air&&(c.open>.7||c.spin>.3)?1:0,air?1.25:1.5,dt); c.fd=c.fd||0; { const can=s.fold&&c.up<.001&&c.spin<.03&&c.open<.03; if(can&&c.fd===0) for(const h of this.hubs) h.r0=h.g%(2*Math.PI); const f0=c.fd; c.fd=Math.max(0,Math.min(1,c.fd+(can||(s.fold&&c.fd>0)?dt/4.2:-dt/3.8))); if(c.fd!==f0){ this.pose(c.fd); if(this.dimG&&(c.fd>.5)!==(this.di===1)) this.dimSet(c.fd>.5?1:0); this.nz?.forEach(e=>e.style.visibility=c.fd>.02?'hidden':''); } }
    const op=(air||c.spin>.12)&&c.fd===0?1:0; c.open=ease(c.open,op,3,dt);
    const busy=!!(air||c.spin>.12||(c.fd>0&&c.fd<1)); if(busy!==this.busy){ this.busy=busy; this.L.el.classList.toggle('fly',busy); }
    const ev=!!s.s4||t<this.em.f[3]+.4&&this.em.f[3]>0; for(const q of this.exts) q.visible=ev;
    this.D.position.y=c.fly*(C.fly+(still?0:Math.sin(t*1.3)*.012))+(C.lift&&c.fd>0?C.lift(c.fd):0); this.D.rotation.x=still?0:c.fly*Math.sin(t*.9)*.008;
    if(W){ if(W.P) W.P.sl=this.role?.man?.p?0:this.role?.tk?(this.role.te>6?0:.3):1; /* 추적 중에는 천천히 날아 대상을 더 오래 봄 */ const m=W.step(dt,t,s.fly,c.spin); const P=W.RT&&W.P, am=W.ops?1:Math.abs(m); let tx=W.K.pitch*m, tz=0;
      this.D.rotation.order='YXZ'; { const s=W.si, pm=this.role?.cam?this.panMax(this.role.cam)-.08:9; let e=0; if(s?.at&&this.role?.cam){ const a=(s.pan||0)+(this.yo||0); e=Math.abs(a)>pm?Math.sign(a)*(Math.abs(a)-pm):0; } this.yo=ease(this.yo||0,e,1.8,dt); } this.D.rotation.y=P?P.yaw+(W.si?this.yo:0):0; if(P){ const cl=(x,m)=>Math.max(-m,Math.min(m,x)); tx=m*.055+cl(P.ac/2.4,1)*.10; tz=-cl(P.v*P.wy*.034,.26); } else if(W.ops){ const q=W.ops.M, a=Math.sin(q.yaw), b=Math.cos(q.yaw), cl=x=>Math.max(-.16,Math.min(.16,x)); tx=cl((q.ax*a+q.az*b)*.055+(q.vx*a+q.vz*b)*.014); tz=-cl((q.ax*b-q.az*a)*.055+(q.vx*b-q.vz*a)*.014); }   // 가속하면 숙이고 멈추면 젖혀지고, 턴할 때는 안쪽으로 기욺
      this.tl=this.tl||{x:tx,z:0}; this.tl.x=ease(this.tl.x,tx,3.2,dt); this.tl.z=ease(this.tl.z,tz,3.2,dt);
      this.D.rotation.x+=this.tl.x; this.D.rotation.z=this.tl.z+Math.sin(t*.7)*.014*am; this.D.position.y+=Math.sin(t*.55)*.05*am; this.D.position.x=Math.sin(t*.43)*.07*am; this.D.position.z=0; if(W.ops) this.carry(W,t);
      if(!this.lt||this.fr%4===0) W.light.shadow.needsUpdate=true; } else { this.D.rotation.z=this.D.rotation.y=0; this.D.position.x=this.D.position.z=0; }
    { const mv=c.spin>.002||c.fly>.002||Math.abs(c.open-op)>.001||this.xv!==ev||c.fd!==this.fd0; this.xv=ev; this.fd0=c.fd; this.fr=(this.fr||0)+1;   // 그림자는 기체가 움직일 때만 다시 그림
      if(this.fr<4||(mv&&(!this.lt||this.fr%3===0))||(this.mv&&!mv)) this.key.shadow.needsUpdate=true; this.mv=mv; }
    if(c.fd===0) for(const h of this.hubs){ h.g+=h.s*c.spin*34*dt; h.o.quaternion.copy(h.q0).multiply(Q1.setFromAxisAngle(Y1,h.g)); for(const b of h.b){ b.o.quaternion.setFromAxisAngle(Y1,b.a*c.open); if(b.c) b.o.quaternion.multiply(b.c); } }
    for(const m of this.lampM) m.emissiveIntensity=m.userData.k*c.lamp+.05; for(const l of this.spots) l.intensity=c.lamp*(C.beam?.8+5*c.fly:20); if(this.glr) for(const m of this.glr) m.uniforms.k.value=c.lamp*(W?1.5:1.1); for(const b of this.beams) b.uniforms.k.value=c.lamp*(C.beam?C.beam.k*c.fly*(W?.35:1):W?.040:.095+.13*c.fly);
    this.smoke.t.value=t; if(C.rear){ const U=W?.U; this.plume(t,U?.uX?U.uX.value:0,U?.uD?U.uD.value:0,this.D.position.y-(U?.uG?U.uG.value:0),this.D.rotation.y,W?Math.max(1,Math.min(1.5,(W.K.back||1.5)/((W.K.speed||3)*.33))):1); } if(C.pay){ this.gimbal(t,dt); this.role?.step(dt,t); }
    const wk=!W?.RT||!s.fly||W.P.run&&!(C.rear&&W.P.s>W.RT.end);      // 마지막 줄을 다 뿌리면 분무를 멈추고 출발한 자리로 돌아감
    for(const [k,want] of [['r',spray&&c.fly>.85&&wk],['f',s.s4&&c.fly>.85&&wk]]){ const e=this.em[k];
      if(!!want!==this.emOn[k]){ this.emOn[k]=!!want; if(want){ e[0]=e[2]; e[1]=e[3]; e[2]=t; e[3]=1e6; } else e[3]=t; }
      for(const p of this.sprays[k]) p.visible=t<e[3]+this.smoke.ln.value*1.15; }
    if(this.fog&&W?.P) this.fogStep(W,dt,t);
    W?.rice?.wet(W.P,this.emOn.r,dt,this.C.flow?4.6:3.6); if(W?.RT) this.map(W);
    if(this.dimG) { // 보는 방향에 따라 치수선을 늘 바깥쪽 모서리로 옮김 (옮기는 순간에는 흐려짐)
      const p=this.cam.position, r=Math.hypot(p.x,p.z)||1, q=this.dq=[p.x<0?-1:1,p.z<0?-1:1], k=Math.min(1,Math.min(Math.abs(p.x),Math.abs(p.z))/r/.16), dm=this.dm, dL=this.dimG[this.di].l;
      this.dk=k; dL.scale.set(q[0],1,q[1]); dL.position.z=q[1]<0?dm.z0+dm.z1:0; dL.material.opacity=.85*(1-Math.min(1,c.open*1.6))*(1-Math.min(1,4*Math.min(c.fd,1-c.fd)))*k; dL.visible=dL.material.opacity>.004; }   // 안 보이는 치수선이 물줄기를 가려 검은 세로선으로 보이지 않게 함

    if(W){ this.scanT=-1; this.next=3; } else if((this.next-=dt)<=0){ this.next=SCAN_EVERY; this.scanT=0; }
    if(this.scanT>=0){ this.scanT+=dt; const q=C.span*.58; this.U.scan.value=q+.1-this.scanT*(q*2+.4)/2.7; this.U.on.value=Math.min(1,this.scanT*4)*Math.max(0,Math.min(1,(2.7-this.scanT)*1.6)); if(this.scanT>2.7) this.scanT=-1; } else this.U.on.value=0;
    // slow turntable
    this.oc.target.y=ease(this.oc.target.y,C.mid+c.fly*C.fly*.62+(C.lift&&c.fd>0?C.lift(c.fd)*.8:0)+(W?.ops?this.oy||0:0),2,dt);
    { const o=this.oc, z=this.zoom(), d=o.getDistance()*z/(this.z||1); this.z=z; let az=o.getAzimuthalAngle();
      if(this.hold) this.rot=0; else { this.idle+=dt; this.rot=ease(this.rot||0,AUTO&&this.idle>1.5?1:0,AUTO?1.6:6,dt); if(this.W?.ops){ let e=az-(this.W.ops.S.mode==='say'?.34:2.86); e-=Math.round(e/6.2831853)*6.2831853; if(e*(this.sd||(this.sd=1))>.62) this.sd=-this.sd; this.sq=(this.sq||0)+(this.sd-(this.sq||0))*(1-Math.exp(-1.1*dt)); az+=.075*this.sq*this.rot*dt; } else az+=.27*(this.W?.K.rot||1)*this.rot*dt; }      // 산불: 한 바퀴 돌지 않고 불길이 보이는 쪽에서 천천히 좌우로
      if(this.W?.ops){ const m=this.W.ops.S.mode; if(m!==this.om){ if(this.om!==undefined&&(m==='say'||this.om==='say')) this.gl={to:m==='say'?.34:2.86,v:0}; this.om=m; } if(this.hold) this.gl=null; if(this.gl){ let e=this.gl.to-az; e-=Math.round(e/6.2831853)*6.2831853; const w=Math.max(-.62,Math.min(.62,e*.9)); this.gl.v+=(w-this.gl.v)*(1-Math.exp(-1.6*dt)); az+=this.gl.v*dt; if(Math.abs(e)<.03) this.gl=null; } } else { this.om=undefined; this.gl=null; }      // 산불: 마을 방송을 켜면 마을이 보이는 쪽으로 천천히 돌아감   // 한 바퀴 약 23초, 손으로 돌리면 잠깐 멈췄다가 이어서 돎
      this.aim(az,o.getPolarAngle(),d); }
    this.oc.update();
  }
  // 치수 글씨가 바탕 없는 화면 글씨(기체 이름·설명·목록·버튼)와 겹치면 잠깐 숨김. 부품 안내 칸은 바탕이 있어 그 뒤로 지나감
  under(x,y,hw) { const n=performance.now(); if(!(n-this.uT<350)){ this.uT=n; const o=this.L.el.getBoundingClientRect(); this.uR=[...document.querySelectorAll('#screen>:not(.scr),.info>*,#mlist>*,#hint>*,.counter'),...this.L.el.querySelectorAll('.m3c.on>button,.m3sy,.m3s,.m3m,svg.dim .k,svg.dim .n')].map(e=>{ if(e.matches('button,.counter,.m3s,.m3m,text')) return e.getBoundingClientRect(); const r=document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }).filter(r=>r.width>1&&r.height>1).map(r=>[r.left-o.left-5,r.top-o.top-3,r.right-o.left+5,r.bottom-o.top+3]); } return this.uR.some(r=>x+hw>r[0]&&x-hw<r[2]&&y+9>r[1]&&y-9<r[3]); }
  frame() {
    if(this.W){ this.cam.updateMatrixWorld(); this.W.cull(this.cam,this.role?.cam?this.role.pc:null); } if(this.comp) this.comp.render(); else this.R.render(this.S,this.cam); this.role?.draw(); const w=this.w,h=this.h,v=this.v||(this.v=new T.Vector3()), g=this.L.geo, y=this.D.position.y;
    const pr=(p,dy)=>{ v.copy(p); v.y+=dy; v.project(this.cam); return [(v.x*.5+.5)*w,(-v.y*.5+.5)*h]; };
    if(this.sp&&g&&!this.busy) for(const q of this.sp){ if(!q.p) continue; if(q.hub) for(const [k,o] of [['p',q.hub[0]],['m',q.hub[1]]]){ o.getWorldPosition(q[k]); q[k].y+=.012-y; } let [X,Y]=pr(q.p,y); if(q.m){ const o=pr(q.m,y); if(o[0]>X) [X,Y]=o; } const dx=Math.round(X)-g.left, dy=Math.round(Y)-g.top; q.s.style.transform=`translate(${dx-q.sx}px,${dy-q.sy}px)`;
      const lx=q.tx-dx, ly=q.ty-dy; q.tag.style.left=lx.toFixed(1)+'px'; q.tag.style.top=ly.toFixed(1)+'px';
      const ex=q.L?lx+q.w:lx, ey=ly+31, sx=ex<0?-1:1, run=Math.abs(ex), a=Math.min(18,run*.2), diag=Math.max(0,Math.min(Math.abs(ey),run-a-24)); q.path.setAttribute('d',`M${sx*7},0 H${(sx*(7+a)).toFixed(1)} L${(sx*(7+a+diag)).toFixed(1)},${ey.toFixed(1)} H${(sx*run).toFixed(1)}`); }
    if(this.dl) for(const q of this.dl){ const s=this.dq||[1,1], dm=this.dm, a=this._a||(this._a=new T.Vector3()); a.set(q.p.x*s[0],q.p.y,s[1]<0?dm.z0+dm.z1-q.p.z:q.p.z); let [X,Y]=pr(a,0); const hw=q.hw||(q.hw=q.e.offsetWidth/2); X=Math.max(hw+6,Math.min(this.cx*2-hw-6,X)); q.e.style.opacity=!this.busy&&(this.dk<1||this.under(X,Y,hw))?0:''; q.e.style.transform=`translate(${Math.round(X-hw)}px,${Math.round(Y-8)}px)`; }
  }
}
// Dock 기체(M5TD + Dock 4, M4D): 화면 틀·버튼·부품 점은 위와 같고, 모델과 움직임은 dock.js 에 있음
class DockView extends Viewer {
  lights() { const S=this.S; this.R.toneMappingExposure=.92; this.stu=new T.Group(); S.add(this.stu); const key=this.key=new T.SpotLight(0xfff3e4,62,12,.42,.85,2); key.position.set(.5,6.2,.9); key.target.position.set(0,.8,0); key.castShadow=true; key.shadow.mapSize.setScalar(LITE?1024:2048); key.shadow.autoUpdate=false; key.shadow.needsUpdate=true; key.shadow.bias=-.0009; key.shadow.normalBias=.022; key.shadow.radius=6; key.shadow.camera.near=2; S.add(key,key.target);
    for(const [c,i,x,y,z] of [[0xdfe6f2,.42,-3,1.6,-2],[0xffe2c2,.55,3,1.8,-2.2],[0xfff2e6,.75,1.5,1.6,4]]){ const l=new T.DirectionalLight(c,i); l.position.set(x,y,z); S.add(l); }
    const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'), q=x.createRadialGradient(128,128,10,128,128,128); q.addColorStop(0,'#fff'); q.addColorStop(.45,'#9a9a9a'); q.addColorStop(1,'#000'); x.fillStyle=q; x.fillRect(0,0,256,256);
    const f=new T.Mesh(new T.CircleGeometry(4.2,72),new T.MeshLambertMaterial({color:0x34373d,transparent:true,alphaMap:new T.CanvasTexture(c),depthWrite:false,dithering:true})); f.rotation.x=-Math.PI/2; f.receiveShadow=true; f.renderOrder=-1; S.add(f); this.oc.maxPolarAngle=this.C.dock?1.62:2.0; }
  fx() { this.D=new T.Group(); this.S.add(this.D); this.hubs=[]; this.spots=[]; this.scn='studio'; }
  dims() {} post() {} async scene() {} spotAt() {} gear() {}
  ui() { const b=this.ctl=document.createElement('div'); b.className='m3c'; b.setAttribute('role','group'); b.setAttribute('aria-label','3D 효과'); b.innerHTML='<button data-k="lid">뚜껑 열기</button><button data-k="fly">이륙</button><button data-k="swap">배터리 교체 보기</button><button data-k="auto">자동 회전</button>';
    b.addEventListener('pointerdown',e=>e.stopPropagation()); b.addEventListener('click',e=>{ const k=e.target.closest('button')?.dataset.k; if(k==='auto'){ AUTO=!AUTO; for(const id in vs) if(!vs[id].dead) vs[id].sync(); } else if(k) this.act?.(k); }); this.L.el.appendChild(b);
    const s=this.sayE=document.createElement('p'); s.className='m3sy'; s.setAttribute('role','status'); this.L.el.appendChild(s); this.pick=document.createElement('div'); this.pick.className='m3s'; this.pick.style.display='none'; this.L.el.appendChild(this.pick); this.sync(); }
  sync() { this.L.el.classList.remove('onmap'); this.ctl?.lastChild.setAttribute('aria-pressed',AUTO); }
  spotOf(id) { return this.C.spots[id]; }
  async load() { try { const ld=this.ld=new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder); await 0; const m=await import('./dock.js'+VER), f=await m.build(this,{LITE,CALM:still,VER,loader:ld,auto:()=>AUTO&&!still}); if(this.dead) return; this.stp=f; this.bar.remove(); this.ready=true; this.layout(); this.reset(); for(let i=0;i<3;i++) f(.016); this.frame(); for(const e of [this.box,this.ctl,this.sayE]) e.classList.add('on'); if(TEST) (window.__m=window.__m||{})[this.L.id]=this; document.dispatchEvent(new Event('m3d:ready')); }
    catch(e) { console.error(e); this.sayE.remove(); fallback(this.L); } }
  layout() { super.layout(); const c=this.ctl, s=this.sayE.style, ph=innerWidth<640; s.left=c.style.left; if(c.style.bottom) s.top=(c.offsetTop-34)+'px'; else s.top=(ph?c.offsetTop-32:c.offsetTop+c.offsetHeight+10)+'px'; }
  step(dt) { this.t+=dt; this.stp(dt); }
  leave() { if(this.dead||!this.ready) return; this.reset(); }
  frame() { if(this.sp&&this.spotP) for(const q of this.sp) if(q.p){ const on=this.spotP(this.L.items[q.s.dataset.i].id,q.p); if(on!==q.on){ q.on=on; q.s.classList.toggle('free',!on); } } super.frame(); }
}
function fallback(L){ const v=vs[L.id]; if(v){ v.dead=true; v.box.remove(); v.ctl.remove(); v.pick.remove(); v.mp?.remove(); v.bar.remove(); v.dl?.forEach(d=>d.e.remove()); v.sayE?.remove(); } L.m3=null; L.el.classList.remove('is3d'); document.body.classList.toggle('m3cur',!!LOOKS[cur].m3); layout(); }   // 3D 를 못 여는 기기에서는 원래 사진

const Y1=new T.Vector3(0,1,0), Q1=new T.Quaternion(), Q2=new T.Quaternion(), HV=new T.Vector3();
const vs = {}; let last = 0, dtS = .0167, SCN = 'studio', AUTO = true;       // 자동 회전: 페이지를 열 때마다 켜진 상태로 시작, 버튼으로 끔 (세 기체 공통)
function pick(n) {                            // 지금 보는 기체만 준비하고 그림
  const L=LOOKS[n]; document.body.classList.toggle('m3cur',!!L.m3); for(const id in vs) if(id!==L.id) vs[id].leave(); const hz=$('#hint .hz'); if(hz) hz.innerHTML=L.m3?'<b>끌어서</b> 돌리기':'<b>누르고 있으면</b> 확대'; if(!L.m3){ return; }
  if(!vs[L.id]){ try{ const v=vs[L.id]=new (SET[L.id].ao?DockView:Viewer)(L,SET[L.id]), p=KEEP?.[L.id]; if(p&&SET[L.id].pay){ delete KEEP[L.id]; const f=SET[L.id].pay?.fix||0, w=setInterval(()=>{ if(v.dead) clearInterval(w); else if(v.ready&&v.role){ clearInterval(w); p.forEach((i,n)=>{ if(n>=f&&i>=0) v.mount(i,n,true); }); } },120); } }catch(e){ console.error(e); fallback(L); return; } }
  const sc=SET[L.id].scenes; if(sc&&SCN!=='studio'&&!sc.some(q=>q[0]===SCN)) vs[L.id].goScene('studio');      // 이 기체에 없는 배경이면 스튜디오로
  vs[L.id].role?.sync(); vs[L.id].layout();
}
function loop(ms){ requestAnimationFrame(loop); const t=ms/1000, raw=t-last; last=t; dtS+=(Math.min(.05,raw)-dtS)*(raw>.1?1:.18); const dt=dtS; if(document.hidden) return;
  for(const id in vs){ const v=vs[id]; if(v.dead||!v.ready||!v.L.el.classList.contains('on')) continue; if(document.querySelector('#index.on,#search.on')) continue; if(v.busyS&&ms-v.vt>520) continue; v.step(dt); v.frame(); v.pace(raw);      // 가림막이 덮인 동안은 그리지 않고 맵 준비에만 씀
    } }
let gl=false; try{ gl=!!document.createElement('canvas').getContext('webgl2'); }catch(e){}
if(window.SIM) gl=false;      // 시뮬레이션 센터(sim.js)는 아래 Viewer 만 가져다 씀. 이 페이지용 화면은 열지 않음
// 화면 품질 고르기: 가벼운 화면 / 고화질 (다음 방문에도 기억)
let QB=null;
function qui(){ document.body.classList.toggle('m3lite',LITE&&!PH); if(!QB) return; for(const b of QB.children) b.setAttribute('aria-pressed',(b.dataset.q==='lite')===LITE); }
function kill(v){ v.dead=true; try{ v.role?.off(); }catch(e){} for(const e of [...v.L.el.children]) if(!v.kids.has(e)) e.remove(); try{ v.R.dispose(); v.R.forceContextLoss(); }catch(e){} }
function setQ(q){ QS.u=q; saveQ(); const on=q==='lite'; const id=LOOKS[cur].id, was=vs[id]; if(gl===2){ location.reload(); return; } if(on===LITE&&(!was||was.dead||was.lt===on)){ qui(); for(const k in vs){ vs[k].prS=vs[k].prM=0; vs[k].wt=12; if(!vs[k].dead&&vs[k].ready) vs[k].prGo(); } return; } LITE=on; const ps={}; for(const k in vs){ ps[k]=vs[k].ps.slice(); if(!vs[k].dead) kill(vs[k]); delete vs[k]; } qui(); KEEP=ps; pick(cur); layout(); }
let KEEP=null, tipD=false;
function tip(){ if(tipD||!QB) return; tipD=true; const e=document.createElement('div'); e.className='m3tip'; e.setAttribute('role','status'); e.textContent='화면이 느리면 가벼운 화면을 눌러 보세요'; document.body.appendChild(e); const b=QB.getBoundingClientRect(); e.style.left=Math.max(8,b.left+b.width/2-e.offsetWidth/2)+'px'; e.style.top=b.bottom+10+'px'; requestAnimationFrame(()=>e.classList.add('on')); setTimeout(()=>{ e.classList.remove('on'); setTimeout(()=>e.remove(),500); },9000); }
function quality(){ if(PH) return; const at=$('#fsBtn')?.closest('.nv'); if(!at) return; QB=document.createElement('span'); QB.className='m3qb'; QB.setAttribute('role','group'); QB.setAttribute('aria-label','3D 화면 품질'); QB.innerHTML='<button type="button" data-q="lite" title="느린 PC에서 부드럽게 움직입니다">가벼운 화면</button><button type="button" data-q="hi" title="빛 번짐과 큰 그림까지 모두 켭니다">고화질</button>'; QB.addEventListener('click',e=>{ const b=e.target.closest('button'); if(b) setQ(b.dataset.q); }); at.after(QB); qui(); }
if(gl&&SOFT&&!QS.u) gl=2;      // 그래픽 가속이 꺼진 PC: 3D 대신 사진으로 열고, 버튼을 누르면 3D
if(gl===2){ quality(); for(const b of QB?.children||[]) b.setAttribute('aria-pressed','false'); if(QB) QB.insertAdjacentHTML('afterbegin','<i>3D로 보기</i>'); if(QB) QB.title='이 PC는 그래픽 가속이 꺼져 있어 사진으로 보여 드립니다. 누르면 3D로 봅니다'; }
else if(gl){ quality();
  LOOKS.forEach(L=>{ if(SET[L.id]){ L.m3=true; L.el.classList.add('is3d'); L.el.classList.toggle('sm3',!!SET[L.id].vs); L.items.forEach(it=>Object.assign(it,SET[L.id].place?.[it.id]||{})); } });
  window.M3D={ go:n=>{ pick(n); layout(); }, layout:()=>{ const v=vs[LOOKS[cur].id]; if(v&&!v.dead) v.layout(); }, opt:id=>{ const v=vs[LOOKS[cur].id]; if(v&&/nozzle/.test(id)) v.set('s4',1); const i=v?.C.pay?.list.findIndex(q=>q[1]===id)??-1; if(i>=0) v.mount(i); } };
  pick(cur); layout(); (document.fonts?.ready||Promise.resolve()).then(()=>{ for(const id in vs){ vs[id].w=0; if(!vs[id].dead) vs[id].layout(); } });
  if(!TEST) requestAnimationFrame(loop);
}
export { Viewer, SET, LITE, PH, SOFT, QS, saveQ, ease };
