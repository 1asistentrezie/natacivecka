/* ===================== STORYBOARD (jen aplikace „Marika Storyboard“) =====================
   Plán (dny, časy, obrazy, role, složky…) se bere z aplikace Marika (řádek SB_SRC v tabulce plan).
   Vlastní data této aplikace: S.sb.scenes[OBRAZ] = {shots:[…], def:{…}} a úpravy řádků (časy, stavy, pořadí).
   Obraz se storyboardem se v natáčecím dni rozloží na záběry (řádek = záběr). */
var SB_SRC=(CFG&&CFG.sourceMain)||"main", SB_M=null, sbPulling=null, sbPollT=null;
var SB_F=["cast","stunts","cars","tech","note"], SB_FL={cast:"Herci",stunts:"Kaskadéři",cars:"Auta",tech:"Technika",note:"Poznámka"};
var SB_TECH=/low ?-?loader|shoot ?maker|jeřáb|crane|\bdron|drone|steadicam|gimbal|dolly|ronin|car ?mount|russian arm|technocrane|podvozek|plošin/i;
function sbData(){if(!S.sb)S.sb={scenes:{}};if(!S.sb.scenes)S.sb.scenes={};return S.sb;}
function sbNorm(sc){return String(sc||"").trim().toUpperCase().replace(/\s+/g,"");}
function sbScene(sc){var k=sbNorm(sc);return k&&S.sb&&S.sb.scenes&&S.sb.scenes[k]||null;}
function sbVal(sc,sh,f){var v=sh?sh[f]:null;if(v==null)v=sc&&sc.def?sc.def[f]:null;if(f==="cast")return Array.isArray(v)?v:null;v=String(v==null?"":v).trim();return /^[-–—]$/.test(v)?"":v;}
function sbUid(){return (Date.now().toString(36)+Math.random().toString(36).slice(2,7));}

/* ---------- obraz → záběry ---------- */
var SB_SRCF=["sbFrom","sbLen","type","scene","motif","tod","den","len","roles","desc","loc","kind","text","noTime","noState","actors","sbShot","sbNo","sbType","sbImg","sbX","sbCast","from","to","_g"];
function sbExpandRow(m){
  var sc=m.type==="shot"?sbSceneFor(m.scene):null,SH=sc?sbShotsFor(sc,m.scene):[];
  if(!sc||!SH.length){var c0=JSON.parse(JSON.stringify(m));if(sc&&m.type==="shot"&&sc.def){var df=sc.def;["motif","loc","tod","desc"].forEach(function(f){if(df[f])c0[f]=df[f];});if(Array.isArray(df.cast)){c0.roles=df.cast.join(", ");c0.sbCast=1;}}return [c0];}
  var a=toMin(m.from),dur=spanMin(m.from,m.to),n=SH.length,fixed=0,nf=0;
  SH.forEach(function(s){if(+s.min>0)fixed+=+s.min;else nf++;});
  var each=dur!=null&&nf?Math.max(5,Math.round(Math.max(0,dur-fixed)/nf/5)*5):null,t=a,out=[];
  SH.forEach(function(s,i){var r=JSON.parse(JSON.stringify(m)),ln=+s.min>0?+s.min:each;
    r.id=m.id+"~"+s.id;r.sbShot=s.id;r.sbNo=s.no||String(i+1);r.sbType=s.type||"";r.sbImg=s.img||"";
    r.desc=(s.desc||"");["motif","loc","tod"].forEach(function(f){var v=s[f]!=null&&s[f]!==""?s[f]:(sc.def&&sc.def[f]?sc.def[f]:null);if(v!=null)r[f]=v;});var cast=sbVal(sc,s,"cast");if(cast){r.roles=cast.join(", ");r.sbCast=1;}
    var x={};["stunts","cars","tech","note"].forEach(function(f){var v=sbVal(sc,s,f);if(v)x[f]=v;});
    var more=[];sbCatKeys().slice(3).forEach(function(k){var a=sbEff(sc,s,k);if(a.length)more.push((k==="other"?"":sbCatName(k)+": ")+a.join(", "));});if(more.length)x.more=more.join(" · ");r.sbX=x;
    if(i>0)r.len="";
    if(a!=null&&ln!=null){r.from=hm(t);r.to=hm(i===n-1&&dur!=null?a+dur:t+ln);t+=ln;}else if(i>0){r.from="";r.to="";}
    if(m.status!=="done"){delete r.status;delete r.doneAt;}
    out.push(r);});
  return out;}
function sbBuildDays(Mdays,oldDays){var oldById={};(oldDays||[]).forEach(function(d){oldById[d.id]=d;});
  /* záběry přesunuté na jiný den */
  var MV=(S.sb&&S.sb.moves)||{},G={},ids={},into={};(Mdays||[]).forEach(function(md){ids[md.id]=1;var g=[];(md.rows||[]).forEach(function(m){sbExpandRow(m).forEach(function(r){g.push(r);});});G[md.id]=g;});
  SB_UN=[];
  (Mdays||[]).forEach(function(md){G[md.id]=G[md.id].filter(function(r){var key=r.sbShot||(r.type==="shot"?"row:"+r.id:null),mv=key&&MV[key];if(!mv||mv.day===md.id||(!ids[mv.day]&&mv.day!=="__none"))return true;
    var x=JSON.parse(JSON.stringify(r));x.sbFrom={day:md.id,row:r.id};x.id="mv~"+key;x.sbKey=key;if(mv.day==="__none"){SB_UN.push(x);return false;}x.sbLen=spanMin(r.from,r.to)||15;(into[mv.day]=into[mv.day]||[]).push(x);return false;});});
  Object.keys(into).forEach(function(did){var g=G[did],md=(Mdays||[]).filter(function(x){return x.id===did;})[0]||{},last=null;g.forEach(function(r){if(r.to)last=r.to;});var t=toMin(last||md.shiftTo||"")||null;
    into[did].forEach(function(x){if(t!=null){x.from=hm(t);x.to=hm(t+x.sbLen);t+=x.sbLen;}else{x.from="";x.to="";}g.push(x);});});
  return (Mdays||[]).map(function(md){var od=oldById[md.id],nd=JSON.parse(JSON.stringify(md)),gen=G[md.id];
    var sig=gen.map(function(r){return r.id;}).join(","),prev={};(od?od.rows:[]).forEach(function(r){prev[r.id]=r;});
    gen.forEach(function(g){var mn=g.note||"";g._g={from:g.from||"",to:g.to||"",note:mn};var p=prev[g.id];if(!p)return;
      Object.keys(p).forEach(function(k){if(SB_SRCF.indexOf(k)<0)g[k]=p[k];});
      g._g={from:g._g.from,to:g._g.to,note:mn};if(p._g&&p._g.note!==undefined?(p.note||"")===p._g.note:!p.note)g.note=mn;
      if(p._g&&((p.from||"")!==p._g.from||(p.to||"")!==p._g.to)){g.from=p.from;g.to=p.to;}});
    var rows,gm={};gen.forEach(function(g){gm[g.id]=g;});
    /* pořadí: vždy zachovat to, jak si řádky přeskládal uživatel; nové řádky vložit za jejich předchůdce */
    var RD=S.sb&&S.sb._reset;
    var same=od&&od._sig!==undefined&&od.rows.filter(function(r){return r._g;}).map(function(r){return r.id;}).join(",")===od._sig;
    if(same&&!(RD&&RD[md.id])){rows=gen.slice();od.rows.forEach(function(r,i){if(r._g)return;var at=0;for(var j=i-1;j>=0;j--){var p=od.rows[j].id,ix=-1;rows.some(function(q,qi){if(q.id===p){ix=qi;return true;}return false;});if(ix>=0){at=ix+1;break;}}rows.splice(at,0,r);});}
    else if(od&&!(RD&&RD[md.id])){rows=[];od.rows.forEach(function(r){if(r._g){if(gm[r.id])rows.push(gm[r.id]);}else rows.push(r);});
      var have={};rows.forEach(function(r){have[r.id]=1;});
      gen.forEach(function(g,i){if(have[g.id])return;var at=0;for(var j=i-1;j>=0;j--){var k=rows.indexOf(gm[gen[j].id]);if(k>=0){at=k+1;break;}}rows.splice(at,0,g);have[g.id]=1;});
      var RO=S.sb&&S.sb._reord;if(RO)Object.keys(RO).forEach(function(sk){var sc=sbScene(sk);if(!sc)return;var ord={};sc.shots.forEach(function(q,qi){ord[q.id]=qi;});
        var slots=[],its=[];rows.forEach(function(r,ri){if(r.sbShot&&!/^mv~/.test(r.id)&&sbKeyFor(r.scene)===sk&&ord[r.sbShot]!=null){slots.push(ri);its.push(r);}});
        its.sort(function(a2,b2){return ord[a2.sbShot]-ord[b2.sbShot];});slots.forEach(function(si,ii){rows[si]=its[ii];});});}
    else{rows=gen.slice();}
    nd.rows=rows;nd._sig=sig;
    if(od)["baseAt","disp","actAsk"].forEach(function(k){if(od[k]!==undefined&&nd[k]===undefined)nd[k]=od[k];});
    return nd;});}
/* ---------- ochrana dat storyboardu ----------
   Plán Mariky se smí vložit jen do načtených dat storyboardu (z cache nebo ze serveru),
   jinak by se uložila prázdná data a přepsala storyboardy na serveru. */
var sbMainOk=false,sbKnown=-1,sbAllowDrop=false;
function sbCount(o){var sc=o&&o.sb&&o.sb.scenes;if(!sc)return 0;var n=0;Object.keys(sc).forEach(function(k){n+=(sc[k].shots||[]).length;});return n;}
(function(){var _al=applyLive;applyLive=function(snap){var th=0,mref="",oth=null;
  var othX=null;if(canEdit&&liveRow===PID_MAIN&&snap&&snap.exists){try{var rsb=JSON.parse(snap.data().json).sb;oth=sbKeep(rsb,S.sb);othX=sbKeepX(rsb,S.sb);}catch(_){}}
  if(!canEdit&&snap&&snap.exists){try{var sd=snap.data(),so=JSON.parse(sd.json);mref=so.moreRef||"";if(so.days&&SB_MORE.length){so.days=sbMoreMerge(so.days);var sj=JSON.stringify(so),s0=snap;snap={exists:true,hasPendingWrites:s0.hasPendingWrites,data:function(){return Object.assign({},sd,{json:sj});}};}}catch(_){}}try{th=snap&&snap.exists?(+snap.data().savedAt||0):0;}catch(_){}var r=_al(snap);if(canEdit&&liveRow===PID_MAIN&&snap&&(!snap.exists||(+S.savedAt||0)>=th)){sbMainOk=true;if(sbKnown<0||sbCount(S)>sbKnown)sbKnown=sbCount(S);}if(mref)sbMoreLoad(mref);
    if(canEdit&&liveRow===PID_MAIN&&snap&&(!snap.exists||(+S.savedAt||0)>=th)){sbSrv=true;var mX=false;try{mX=othX?sbMergeX(othX):false;}catch(e){console.warn(e);}if((oth&&sbMerge(oth))|mX){sbKnown=sbCount(S);setTimeout(function(){if(ui.sheet)queueSave();else sbRefresh();queueSave();},50);}if(sbHeld){sbHeld=false;queueSave();}setTimeout(sbRecover,4000);}
    return r;};
  var _cl=cacheLoad;cacheLoad=function(k){var r=_cl(k);if(r&&liveRow===PID_MAIN&&(!k||k===cacheKey())&&S.sb){if(navigator.onLine===false)sbMainOk=true;sbKnown=Math.max(sbKnown,sbCount(S));}return r;};
  var _cs=cacheSave;cacheSave=function(){try{LS.setItem(cacheKey(),JSON.stringify(S));}catch(e){try{LS.removeItem("nd.sbsrc");LS.setItem(cacheKey(),JSON.stringify(S));}catch(_){}}};
  var _qs=queueSave;queueSave=function(){var n=sbCount(S);
    if(canEdit&&WEB&&!sbSrv&&navigator.onLine!==false){sbHeld=true;S.savedAt=Date.now();cacheSave();try{LS.setItem("nd.unsynced","1");}catch(_){}setSave("Čekám na data ze serveru…");return;}
    if(canEdit&&sbKnown>0&&n===0&&!sbAllowDrop){console.warn("sb guard: prázdné storyboardy se neuloží");setSave("Neuloženo – chybí storyboardy, načítám znovu…");sbMainOk=false;try{webFetch();}catch(_){}return;}
    sbMoreSoon();if(n>0){sbKnown=n;sbBackupSoon();}else if(sbAllowDrop)sbKnown=0;sbAllowDrop=false;return _qs.apply(this,arguments);};})();
/* ---------- storyboardy se mezi zařízeními slučují, nikdy nepřepisují ----------
   Obraz, který má jen jedna strana (server / toto zařízení), se zachová. Zmizí jen ten, který editor výslovně smazal (S.sb.del). */
var sbSrv=false,sbHeld=false,sbRecDone=false;
function sbDropScene(k){var D=sbData();delete D.scenes[k];D.del=D.del||{};D.del[k]=Date.now();}
/* přesuny a „točeno současně“ se mezi zařízeními také slučují; smazání si pamatuje čas (movesDel / simDel) */
function sbMvDel(D,k){if(D.moves)delete D.moves[k];D.movesDel=D.movesDel||{};D.movesDel[k]=Date.now();}
function sbSimPrune(GG){var D=sbData();D.simDel=D.simDel||{};D.sim=GG.filter(function(g){if(g.keys.length>1)return true;D.simDel[g.id]=Date.now();return false;});}
function sbKeepX(a,b){var o={sim:{},simDel:{},moves:{},movesDel:{}};[a,b].forEach(function(x){if(!x)return;
    Object.keys(x.simDel||{}).forEach(function(k){o.simDel[k]=Math.max(o.simDel[k]||0,+x.simDel[k]||0);});Object.keys(x.movesDel||{}).forEach(function(k){o.movesDel[k]=Math.max(o.movesDel[k]||0,+x.movesDel[k]||0);});
    (x.sim||[]).forEach(function(g){if(g&&g.id&&(!o.sim[g.id]||(+g.at||0)>(+o.sim[g.id].at||0)))o.sim[g.id]=g;});
    Object.keys(x.moves||{}).forEach(function(k){var m=x.moves[k];if(m&&(!o.moves[k]||(+m.at||0)>(+o.moves[k].at||0)))o.moves[k]=m;});});return JSON.parse(JSON.stringify(o));}
function sbMergeX(o){var D=sbData(),ch=false;D.simDel=D.simDel||{};D.movesDel=D.movesDel||{};D.moves=D.moves||{};
  Object.keys(o.simDel).forEach(function(k){if((+D.simDel[k]||0)<o.simDel[k])D.simDel[k]=o.simDel[k];});Object.keys(o.movesDel).forEach(function(k){if((+D.movesDel[k]||0)<o.movesDel[k])D.movesDel[k]=o.movesDel[k];});
  var cur={};(D.sim||[]).forEach(function(g){cur[g.id]=g;});
  Object.keys(o.sim).forEach(function(id){var g=o.sim[id];if((+D.simDel[id]||0)>=(+g.at||0))return;if(!cur[id]||(+g.at||0)>(+cur[id].at||0)){cur[id]=g;ch=true;}});
  var L=Object.keys(cur).map(function(id){return cur[id];}).filter(function(g){if((+D.simDel[g.id]||0)>=(+g.at||0)){ch=true;return false;}return g.keys&&g.keys.length>1;}).sort(function(a,b){return (+b.at||0)-(+a.at||0);});
  var used={};L.forEach(function(g){g.keys=g.keys.filter(function(k){if(used[k])return false;used[k]=1;return true;});});D.sim=L.filter(function(g){return g.keys.length>1;});
  Object.keys(o.moves).forEach(function(k){var m=o.moves[k];if((+D.movesDel[k]||0)>=(+m.at||0))return;if(!D.moves[k]||(+m.at||0)>(+D.moves[k].at||0)){D.moves[k]=m;ch=true;}});
  Object.keys(D.moves).forEach(function(k){if((+D.movesDel[k]||0)>(+(D.moves[k]&&D.moves[k].at)||0)){delete D.moves[k];ch=true;}});return ch;}
function sbKeep(a,b){var o={scenes:{},del:{}};[a,b].forEach(function(x){if(!x)return;Object.keys(x.del||{}).forEach(function(k){o.del[k]=Math.max(o.del[k]||0,+x.del[k]||0);});Object.keys(x.scenes||{}).forEach(function(k){var sc=x.scenes[k];if(!o.scenes[k]||(+sc.at||0)>(+o.scenes[k].at||0))o.scenes[k]=sc;});});return JSON.parse(JSON.stringify(o));}
function sbMerge(o){var D=sbData(),ch=false;D.del=D.del||{};Object.keys(o.del).forEach(function(k){if((+D.del[k]||0)<o.del[k])D.del[k]=o.del[k];});
  Object.keys(o.scenes).forEach(function(k){if(!D.scenes[k]&&!((+D.del[k]||0)>(+o.scenes[k].at||0))){D.scenes[k]=o.scenes[k];ch=true;}});
  Object.keys(D.scenes).forEach(function(k){if((+D.del[k]||0)>(+D.scenes[k].at||0)){delete D.scenes[k];ch=true;}});return ch;}
/* chybějící storyboardy se nabídnou k obnovení z denních záloh */
function sbRecover(){if(sbRecDone||!(WEB&&SB&&canEdit)||!sbSrv)return;if(ui.sheet||ui.drag){setTimeout(sbRecover,5000);return;}sbRecDone=true;
  SB.from("plan").select("id,saved_at,shots:json->shots").like("id",PID_MAIN.replace(/-main$/,"")+"-sbbak-%").order("id",{ascending:false}).limit(40).then(function(r){if(r.error)throw r.error;
    var L=(r.data||[]).filter(function(x){return +x.shots>0;}),big=L.slice().sort(function(a,b){return b.shots-a.shots;})[0],ids=L.slice(0,4).map(function(x){return x.id;});if(big&&ids.indexOf(big.id)<0)ids.push(big.id);if(!ids.length)return;
    return SB.from("plan").select("id,saved_at,sb:json->sb").in("id",ids).then(function(q){if(q.error)throw q.error;var no={};try{no=JSON.parse(LS.getItem("nd.sbnorec")||"{}");}catch(_){}
      var D=sbData(),F={},src=null;(q.data||[]).sort(function(a,b){return b.saved_at-a.saved_at;}).forEach(function(x){if(!x.sb||!x.sb.scenes)return;if(!src)src=x.sb;Object.keys(x.sb.scenes).forEach(function(k){var sc=x.sb.scenes[k];if(D.scenes[k]&&D.scenes[k].shots&&D.scenes[k].shots.length||F[k]||no[k]||!(sc.shots||[]).length||(D.del&&D.del[k]))return;F[k]=sc;});});
      var K=Object.keys(F).sort(function(a,b){return (parseInt(a,10)||0)-(parseInt(b,10)||0);});if(!K.length)return;
      ui.sheet={kind:"sbrec",keys:K,found:F,src:src};render();});
  }).catch(function(e){console.warn("obnova storyboardů",e);});}
function sbRecGo(){var s=ui.sheet,D=sbData(),n=0;if(!s||s.kind!=="sbrec")return;s.keys.forEach(function(k){var sc=JSON.parse(JSON.stringify(s.found[k]));sc.at=Date.now();D.scenes[k]=sc;if(D.del)delete D.del[k];n+=sc.shots.length;});
  ["cats","custom","colors","moves","sim"].forEach(function(f){var v=s.src&&s.src[f];if(v&&(!D[f]||!Object.keys(D[f]).some(function(k){var q=D[f][k];return Array.isArray(q)?q.length:!!q;})))D[f]=JSON.parse(JSON.stringify(v));});
  sbKnown=sbCount(S);ui.sheet=null;sbRefresh();render();queueSave();toast("Obnoveno: "+s.keys.length+" obrazů, "+n+" záběrů");}
function sbRecNo(){var s=ui.sheet,no={};try{no=JSON.parse(LS.getItem("nd.sbnorec")||"{}");}catch(_){}(s&&s.keys||[]).forEach(function(k){no[k]=1;});try{LS.setItem("nd.sbnorec",JSON.stringify(no));}catch(_){}ui.sheet=null;render();}
/* ---------- další dny pro sledující ----------
   Živý řádek „public“ nese jen nejbližší 3 dny (ať se při každé změně neposílá celý plán).
   Ostatní nadcházející dny jsou v souboru v úložišti (dny/…json), odkaz na něj je v S.sbMoreRef. */
var SB_MORE=[],sbMoreGot="",sbMoreT=null,sbMoreBusy=false;
function sbMoreDays(all,pub){var t=new Date();t.setDate(t.getDate()-1);var yi=t.getFullYear()+"-"+pad(t.getMonth()+1)+"-"+pad(t.getDate()),have={};pub.forEach(function(d){have[d.id]=1;});
  return all.filter(function(d){return d.date&&d.date>=yi&&!have[d.id];}).sort(function(a,b){return a.date<b.date?-1:1;});}
function sbHash(s){var h=5381,i=s.length;while(i)h=(h*33)^s.charCodeAt(--i);return (h>>>0).toString(36)+"."+s.length;}
(function(){var _ps=publicState;publicState=function(){var o=_ps();o.moreRef=S.sbMoreRef||"";return o;};})();
function sbMoreSoon(){if(sbMoreT||!(WEB&&SB&&canEdit))return;sbMoreT=setTimeout(function(){sbMoreT=null;sbMorePush();},6000);}
function sbMorePush(){if(sbMoreBusy||!(WEB&&SB&&canEdit)||!sbMainOk||navigator.onLine===false)return Promise.resolve();
  var L=sbMoreDays(S.days,publicState().days).map(function(d){var c=JSON.parse(JSON.stringify(d));c.rows.forEach(function(r){if(r.type!=="shot")return;var de=rowDesc(r),lo=rowLoc(r);if(de)r.desc=de;if(lo)r.loc=lo;});return c;}),j=JSON.stringify(L),h=sbHash(j);
  if(h===S.sbMoreHash&&S.sbMoreRef)return Promise.resolve();sbMoreBusy=true;var ref="dny/"+(NS_PRE||"x")+"/"+sbUid()+sbUid()+".json";
  return SB.storage.from("docs").upload(ref,new Blob([j],{type:"application/json"}),{contentType:"application/json",upsert:false}).then(function(r){if(r.error)throw new Error(r.error.message);
    S.sbMoreRef=ref;S.sbMoreHash=h;queueSave();
    var K=[];try{K=JSON.parse(LS.getItem("nd.sbmore")||"[]");}catch(_){}K.push(ref);var old=K.splice(0,Math.max(0,K.length-10));try{LS.setItem("nd.sbmore",JSON.stringify(K));}catch(_){}if(old.length)SB.storage.from("docs").remove(old).catch(function(){});
  }).catch(function(e){console.warn("další dny",e);}).then(function(){sbMoreBusy=false;});}
function sbMoreMerge(days){return days.concat(SB_MORE.filter(function(m){return !days.some(function(d){return d.id===m.id||d.date===m.date;});})).sort(function(a,b){return (a.date||"9")<(b.date||"9")?-1:1;});}
function sbMoreLoad(ref){if(!ref||ref===sbMoreGot||canEdit)return;sbMoreGot=ref;fetch(CFG.url.replace(/\/$/,"")+"/storage/v1/object/public/docs/"+ref).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(L){if(!Array.isArray(L)||canEdit)return;
  var ids={};SB_MORE.forEach(function(d){ids[d.id]=1;});SB_MORE=L;S.days=sbMoreMerge(S.days.filter(function(d){return !ids[d.id];}));migrate(S);if(!ui.sheet)render();cacheSave();}).catch(function(e){console.warn("další dny",e);sbMoreGot="";});}
/* sledující: dny od dneška dál, výběr dne platí, dokud aplikaci na delší dobu neodloží */
function sbVDays(L){if(canEdit||standalone)return L;var t=todayISO(),v=viewerDay();return L.filter(function(d){return (d.date&&d.date>=t)||(v&&d.id===v.id);});}
function sbVPick(){return !!ui.dayPicked&&sbVDays(daysSorted()).some(function(d){return d.id===ui.dayId;});}
(function(){var hid=0;document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden"){hid=Date.now();return;}if(!canEdit&&!standalone&&ui.dayPicked&&hid&&Date.now()-hid>18e5&&!ui.sheet){ui.dayPicked=false;render();}});})();
/* záloha storyboardů na server: řádek „<projekt>-sbbak-RRRRMMDD“ (jedna na den, přepisuje se během dne) + v tomto iPadu */
var sbBakT=null;
function sbBackupSoon(){if(sbBakT||!(WEB&&SB&&canEdit))return;sbBakT=setTimeout(function(){sbBakT=null;var n=sbCount(S);if(!n)return;var t=new Date(),id=PID_MAIN.replace(/-main$/,"")+"-sbbak-"+t.getFullYear()+pad(t.getMonth()+1)+pad(t.getDate());
  var j={sb:S.sb,days:S.days,scripts:S.scripts||[],slozky:S.slozky||[],scriptMarks:S.scriptMarks||{},brk:S.brk||{},at:Date.now(),shots:n};SB.from("plan").select("shots:json->shots").eq("id",id).maybeSingle().then(function(q){if(q&&q.data&&+q.data.shots>n)id+="-"+pad(t.getHours())+pad(t.getMinutes());return SB.from("plan").upsert({id:id,json:j,saved_at:Date.now(),updated_at:t.toISOString()});}).then(function(r){if(r.error)console.warn("sb backup",r.error.message);});},60000);}
function sbBakList(){return SB.from("plan").select("id,saved_at,sim:json->sb->sim").like("id",PID_MAIN.replace(/-main$/,"")+"-sbbak-%").order("id",{ascending:false}).limit(30);}
function sbRestore(j,label){if(!j||!j.sb||!j.sb.scenes){toast("V záloze nejsou storyboardy");return;}var n=sbCount(j);if(!window.confirm("Obnovit storyboardy ze zálohy "+label+" ("+Object.keys(j.sb.scenes).length+" obrazů, "+n+" záběrů)? Současné storyboardy se nahradí."))return;
  S.sb=JSON.parse(JSON.stringify(j.sb));
  ["scripts","slozky"].forEach(function(k){var L=S[k]=S[k]||[];(j[k]||[]).forEach(function(x){if(!L.some(function(y){return y.id===x.id;}))L.push(x);});});if(j.scriptMarks)S.scriptMarks=Object.assign({},j.scriptMarks,S.scriptMarks||{});
  if(j.brk){S.brk=S.brk||{};Object.keys(j.brk).forEach(function(k){if(!S.brk[k])S.brk[k]=j.brk[k];});}if(j.days){var od={};j.days.forEach(function(d){od[d.id]=d;});S.days.forEach(function(d){var o=od[d.id];if(o&&!d.rows.some(function(r){return r.sbShot;}))d.rows=o.rows;});}
  sbKnown=sbCount(S);ui.sheet={kind:"sblist"};sbRefresh();queueSave();toast("Storyboardy obnoveny ("+sbKnown+" záběrů)");}
function sbApply(M,at){if(!M||!M.days)return;if(!sbMainOk){SB_M=M;sbLater=at||1;return;}SB_M=M;try{LS.setItem("nd.sbsrc",JSON.stringify({at:at,m:M}));}catch(_){}
  var o=JSON.parse(JSON.stringify(M));delete o.savedAt;
  o.days=sbBuildDays(M.days,S.days);o.sb=sbData();delete o.sb._reord;delete o.sb._reset;o.sbSrcAt=at;
  ["mynotesKeep","sbMoreRef","sbMoreHash"].forEach(function(k){if(S[k]!==undefined)o[k]=S[k];});
  var before=JSON.stringify({d:S.days,p:S.project,c:S.cast,b:S.brk});
  /* scénáře a složky (PDF) nahrané přímo v SB se převzetím plánu nesmí ztratit */
  ["scripts","slozky"].forEach(function(k){var own=(S[k]||[]).filter(function(x){return x&&!x._m;}),have={};own.forEach(function(x){have[x.id]=1;});o[k]=own.concat((o[k]||[]).filter(function(x){return !have[x.id];}).map(function(x){x._m=1;return x;}));});
  o.scriptMarks=Object.assign({},o.scriptMarks||{},S.scriptMarks||{});
  /* složky obrazů: co je upravené v SB, zůstane; ostatní se bere z Mariky */
  var mb=S.sbMB||null,nb={},ob=S.brk||{},MB=o.brk||{},H=function(v){return JSON.stringify(v);},RB={};Object.keys(MB).forEach(function(k){nb[k]=H(MB[k]);RB[k]=MB[k];});
  Object.keys(ob).forEach(function(k){if(mb&&mb[k]===H(ob[k]))return;if(!mb&&MB[k])return;RB[k]=ob[k];});o.brk=RB;o.sbMB=nb;
  var bc=(o.brkCats||[]).slice();(S.brkCats||[]).forEach(function(c){if(!bc.some(function(x){return H(x)===H(c);}))bc.push(c);});if(bc.length)o.brkCats=bc;
  o.savedAt=S.savedAt;S=o;migrate(S);sbAttachAll();setTimeout(sbDocsFix,1500);sbMoreSoon();
  if(!ui.dayPicked||!S.days.some(function(x){return x.id===ui.dayId;}))ui.dayId=viewerDay().id;
  if(before!==JSON.stringify({d:S.days,p:S.project,c:S.cast,b:S.brk}))changed();else render();}
function sbAttachAll(){var n=0;S.days.forEach(function(d){d.rows.forEach(function(r){if(r.type!=="shot"||!r.scene||hasDoc(r,"script"))return;attachDocs(r);if(hasDoc(r,"script"))n++;});});return n;}
/* obnova seznamu scénářů: řádky dnů si pamatují, ze kterého PDF mají stránky; soubory zůstaly na serveru */
var sbFixing=false,sbFixBad={};
function sbDocsFix(){if(sbFixing||!(WEB&&SB&&canEdit)||!sbMainOk||navigator.onLine===false)return;
  var need=[];S.days.concat([{rows:SB_UN}]).forEach(function(d){(d.rows||[]).forEach(function(r){var id=r.pages&&r.pages.sid;if(id&&!docById("script",id)&&!sbFixBad[id]&&need.indexOf(id)<0)need.push(id);});});
  if(!need.length)return;sbFixing=true;var ok=0,ch=Promise.resolve();
  need.forEach(function(id){ch=ch.then(function(){return openPdf(blobUrl(id));}).then(function(doc){return findScenes(doc,null,"script").then(function(f){
    var m={},k=f.map(function(x){return x.key;}).filter(function(x){return /^\d{2}/.test(x);}),ep=(/^(\d+)\d\d/.exec(k[0]||"")||[])[1];f.forEach(function(x){m[x.key]=[x.page,x.to];});
    if(!docById("script",id)){scripts().push({id:id,name:"Scénář"+(ep?" – díl "+ep:"")+" (obnovený)",pages:doc.numPages,range:k.length?k[0]+"–"+k[k.length-1]:"",map:m});ok++;}});}).catch(function(e){console.warn("scénář",id,e);sbFixBad[id]=1;});});
  ch.then(function(){sbFixing=false;if(!ok)return;scripts().sort(function(a,b){return (parseInt(a.range,10)||0)-(parseInt(b.range,10)||0);});sbAttachAll();if(ui.sheet)queueSave();else changed();toast("Scénáře obnoveny ("+ok+")");});}
/* znovu rozložit podle aktuálního storyboardu (bez stahování z Mariky) */
function sbRefresh(){var cw=document.querySelector(".sbcsheet .bkcard"),cy=cw?cw.scrollTop:0;setTimeout(function(){var c2=document.querySelector(".sbcsheet .bkcard");if(c2)c2.scrollTop=cy;},0);if(!SB_M){try{var c=JSON.parse(LS.getItem("nd.sbsrc")||"null");if(c){SB_M=c.m;S.sbSrcAt=S.sbSrcAt||c.at;}}catch(_){}}
  if(SB_M)sbApply(SB_M,S.sbSrcAt||0);else{changed();sbPull(true);}}
function sbPull(force){sbErr="";if(!(WEB&&SB&&canEdit)){sbErr="nejsi přihlášený jako editor";return Promise.resolve();}if(navigator.onLine===false){sbErr="nejsi online";return Promise.resolve();}if(sbPulling)return sbPulling;
  sbPulling=SB.from("plan").select("json,saved_at").eq("id",SB_SRC).maybeSingle().then(function(r){
    if(r.error){sbErr=r.error.message||String(r.error);return;}if(!r.data){sbErr="plán Mariky nenalezen";return;}
    var at=+r.data.saved_at||0;if(!force&&at===+S.sbSrcAt)return;
    var M=typeof r.data.json==="string"?JSON.parse(r.data.json):JSON.parse(JSON.stringify(r.data.json));if(!M||!M.days){sbErr="v Marice není žádný plán";return;}if(ui.sheet&&ui.sheet.kind!=="sblist"){SB_M=M;sbLater=at;return;}sbApply(M,at);
  }).catch(function(e){console.warn("sb pull",e);sbErr=String(e&&e.message||e);}).then(function(){sbPulling=null;});return sbPulling;}
var sbLater=0,sbErr="";
function sbPoll(){if(sbPollT)return;sbPollT=setInterval(function(){if(!canEdit||document.visibilityState!=="visible")return;
  if(sbLater&&!ui.sheet&&sbMainOk){var a=sbLater;sbLater=0;sbApply(SB_M,a);return;}
  SB.from("plan").select("saved_at").eq("id",SB_SRC).maybeSingle().then(function(r){if(r&&r.data&&+r.data.saved_at!==+S.sbSrcAt)sbPull(true);});},20000);
  document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&canEdit)sbPull(false);});}
function sbStart(){if(!WEB||!SB)return;setTimeout(function(){sbPull(true);},1800);sbPoll();}

/* ---------- vzhled řádku ---------- */
function sbScrBtn(r){if(!hasDoc(r,"script")&&!canEdit)return "";return '<button class="bkbtn sbscr'+(hasDoc(r,"script")?' has':' none')+'" data-act="book" data-id="'+r.id+'" title="Scénář obrazu vedle storyboardu" aria-label="Scénář obrazu">'+BOOK+'</button>';}
/* storyboard obrazu vlevo + klasický scénář vpravo */
var sbSplitKeep=false,sbSplitId=null;
(function(){var _c=closePdf;closePdf=function(){_c();if(!sbSplitKeep)sbSplitDrop();};var _s=showPdf;showPdf=function(){sbSplitKeep=true;try{return _s.apply(this,arguments);}finally{sbSplitKeep=false;}};})();
function sbSplitDrop(){sbSplitId=null;document.body.classList.remove("sbsplit");var p=document.getElementById("sbLeft");if(p)p.remove();}
function sbSplitRows(){var seen={};return day().rows.filter(function(r){if(r.type!=="shot"||!hasDoc(r,"script"))return false;var b=r.id.split("~")[0];if(r.sbShot&&seen[b])return false;seen[b]=1;return true;});}
function sbSplitOpen(r){var sc=sbSceneFor(r.scene),SH=sc?sbShotsFor(sc,r.scene):[];
  /* diváci nemají data storyboardů – záběry se vezmou z řádků dne */
  if(!SH.length)SH=day().rows.filter(function(q){return q.sbShot&&q.scene===r.scene;}).map(function(q){return {id:q.sbShot,no:q.sbNo,type:q.sbType,img:q.sbImg,desc:q.desc};});
  if(!SH.length||window.innerWidth<760)return false;
  try{LS.setItem("nd.pdfwide","0");}catch(_){}
  showPdf(r,"script");var p=document.getElementById("sbLeft");if(!p){p=document.createElement("div");p.id="sbLeft";document.body.appendChild(p);}
  document.body.classList.add("sbsplit");sbSplitId=r.id;var L=sbSplitRows(),b=r.id.split("~")[0],i=L.map(function(q){return q.id.split("~")[0];}).indexOf(b),pv=L[i-1],nx=L[i+1];
  p.innerHTML='<div class="sblhd"><b>Obraz '+esc(r.scene)+'</b><span>storyboard · '+SH.length+(SH.length===1?' záběr':SH.length<5?' záběry':' záběrů')+'</span><button class="btn" data-act="sbspgo" data-id="'+(pv?pv.id:"")+'"'+(pv?'':' disabled')+' aria-label="Předchozí obraz">‹</button><button class="btn" data-act="sbspgo" data-id="'+(nx?nx.id:"")+'"'+(nx?'':' disabled')+' aria-label="Další obraz">›</button><button class="btn" data-act="sbspx">Zavřít</button></div><div class="sblbd">'+
    SH.map(function(s){var on=r.sbShot&&s.id===r.sbShot;return '<figure class="sblf'+(on?' on':'')+'"><figcaption><b>'+esc(r.scene+"/"+(s.no||""))+'</b>'+(s.type?'<i>'+esc(s.type)+'</i>':'')+'</figcaption>'+(s.img?'<img src="'+esc(s.img)+'" alt="">':'')+'<p>'+esc(s.desc||"")+'</p></figure>';}).join("")+'</div>';
  var bd=p.querySelector(".sblbd"),f=p.querySelector(".sblf.on"),go=function(){if(f)bd.scrollTop=f.offsetTop-bd.offsetTop-6;};go();[].forEach.call(p.querySelectorAll("img"),function(im){im.onload=go;});bd.addEventListener("pointerdown",function(){f=null;});
  return true;}
function sbImgHTML(r){if(!r.sbImg)return "";return '<button class="sbimg" data-act="sbview" data-id="'+r.id+'" aria-label="Storyboard záběru"><img src="'+esc(r.sbImg)+'" alt="" decoding="async"></button>';}
function sbXHTML(r){var x=r.sbX||{},o=[];if(r.sbType)o.push('<b class="sbtype">'+esc(r.sbType)+'</b>');
  ["tech","stunts","cars","note"].forEach(function(f){if(x[f])o.push('<span class="sbx sbx-'+f+'"><i>'+SB_FL[f]+'</i> '+esc(x[f])+'</span>');});
  return o.length?'<span class="sbxs">'+o.join("")+'</span>':"";}

function sbX2HTML(r){var x=r.sbX||{};return '<span class="sbx2"'+(canEdit?' data-act="sbpk" data-id="'+r.id+'"':'')+'>'+["stunts","cars","tech","note"].map(function(f){var v=f==="note"?[x.more,x.note].filter(Boolean).join(" · "):x[f];
  var body=!v?'–':(f==="note"?esc(v):sbSplit(v).map(function(t){var cl=sbColor(f,t);return '<span class="sbbub"'+(cl?' style="background:'+cl+';border-color:'+cl+';color:#1B1F22"':'')+'>'+esc(t)+'</span>';}).join(""));return '<span class="sbl sbl-'+f+(v?'':' sbe')+'" data-cat="'+f+'"><i>'+(f==="note"?"Další / pozn.":SB_FL[f])+'</i>'+body+'</span>';}).join("")+'</span>';}
/* ---------- import PDF storyboardu ---------- */
function sbPick(){var i=document.createElement("input");i.type="file";i.accept="application/pdf,.pdf";i.multiple=true;
  i.onchange=function(){var fs=[].slice.call(i.files||[]);if(fs.length)sbImport(fs);};fileClick(i);}
function sbImport(files){ui.sheet={kind:"sbprev",busy:true,list:[],msg:"Čtu storyboard…"};render();
  var out=[],ch=Promise.resolve();
  files.forEach(function(f){ch=ch.then(function(){return f.arrayBuffer();}).then(function(buf){return openPdf(new Uint8Array(buf));}).then(sbParse).then(function(res){res.file=f.name;
    if(!res.scene){var m=/(\d{2,4}[a-z]?(?:část\d)?)/i.exec(f.name);if(m)res.scene=m[1];}
    if(res.parts)res.parts.forEach(function(p){out.push({file:f.name,scene:p.scene,title:p.title,shots:p.shots});});else out.push(res);})
    .catch(function(e){console.error(e);out.push({file:f.name,err:String(e&&e.message||e),shots:[]});});});
  ch.then(function(){ui.sheet={kind:"sbprev",list:out};render();});}
function sbParse(doc){return pdfjs().then(function(L){var res={scene:"",title:"",shots:[]},chain=Promise.resolve(),O=L.OPS,part=null,parts=[];
  /* nadpis obrazu „MARIKA - 204 - EXT - DAY“ – v jednom PDF může být víc obrazů */
  var HD=/(?:^|[-–—\s])(\d{3,4}[a-z]?(?:\s*část\s*\d)?)\s*[-–—]\s*(?:INT|EXT|I\s*[\/+]\s*E)\b/i;
  var mul=function(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];};
  for(var pn=1;pn<=doc.numPages;pn++)(function(pn){chain=chain.then(function(){return doc.getPage(pn);}).then(function(pg){var vp=pg.getViewport({scale:1}),W=vp.width,H=vp.height;
    return Promise.all([pg.getTextContent(),pg.getOperatorList()]).then(function(v){var tc=v[0],ol=v[1];
      /* text levého sloupce → řádky */
      var its=tc.items.filter(function(it){return it.str&&it.str.trim()&&it.transform[4]<W*.48;}).map(function(it){return {x:it.transform[4],y:H-it.transform[5],w:it.width||0,s:it.str,h:it.height||10};}).sort(function(a,b){return a.y-b.y||a.x-b.x;});
      var lines=[];its.forEach(function(it){var l=lines[lines.length-1];if(l&&Math.abs(l.y-it.y)<2.5){var gap=it.x-(l.end||it.x);l.s+=(gap>1.5&&!/\s$/.test(l.s)&&!/^\s/.test(it.s)?" ":"")+it.s;l.end=it.x+it.w;}else lines.push({y:it.y,s:it.s,end:it.x+it.w,h:it.h});});
      lines.forEach(function(l){l.s=l.s.replace(/\s+/g," ").trim();});
      /* obrázky pravého sloupce */
      var st=[],m=[1,0,0,1,0,0],imgs=[];
      ol.fnArray.forEach(function(f,i){var a=ol.argsArray[i];if(f===O.save)st.push(m.slice());else if(f===O.restore)m=st.pop()||m;else if(f===O.transform)m=mul(m,a);
        else if(f===O.paintImageXObject||f===O.paintJpegXObject||f===O.paintInlineImageXObject||f===O.paintImageXObjectRepeat){var px=[m[4],m[4]+m[0],m[4]+m[2],m[4]+m[0]+m[2]],py=[m[5],m[5]+m[1],m[5]+m[3],m[5]+m[1]+m[3]],x0=Math.min.apply(null,px),x1=Math.max.apply(null,px),y0=H-Math.max.apply(null,py),y1=H-Math.min.apply(null,py);
          if((x1-x0)>60&&(y1-y0)>40)imgs.push({x0:Math.max(0,x0),x1:Math.min(x1,W),y0:Math.max(0,y0),y1:Math.min(H,y1),right:x0>W*.4});}});
      /* obrázek přesahující pod text vlevo (oříznutý v PDF) → začít až za textem */
      imgs.forEach(function(im){var te=0;its.forEach(function(t){if(t.y>im.y0+2&&t.y-t.h<im.y1-2&&t.x<im.x0+(im.x1-im.x0)/2)te=Math.max(te,t.x+t.w);});if(te>im.x0)im.x0=Math.min(te+4,im.x1-60);});
      imgs.sort(function(a,b){return a.y0-b.y0;});
      imgs=imgs.filter(function(im,i){return !imgs.slice(0,i).some(function(o){return Math.abs(o.y0-im.y0)<4&&Math.abs(o.y1-im.y1)<4;});});
      imgs.forEach(function(im,i){if(imgs[i+1]&&im.y1>imgs[i+1].y0)im.y1=imgs[i+1].y0;});
      imgs.forEach(function(im){if(im.right&&(im.x1-im.x0)<(im.y1-im.y0)*1.2){im.x0=W*.45;im.x1=W;}});
      /* záběry */
      var RX=/^(\d{1,3}[a-z]?)\s*([A-Z][A-Z0-9+]{0,9}(?:\s*\/\s*[A-Z0-9+]{1,9})*\s*\/?)?\s*[-–—:]\s*(.*)$/,blocks=[],cur=null;
      lines.forEach(function(l){var hd=HD.exec(l.s);
        if(hd){var hs=hd[1].replace(/\s+/g,"");if(!part||part.scene!==hs){part=parts.filter(function(p){return p.scene===hs;})[0];if(!part){part={scene:hs,title:l.s,shots:[]};parts.push(part);}}cur=null;if(!res.title){res.title=l.s;res._ty=l.y;}return;}
        var mm=RX.exec(l.s);
        if(mm){cur={part:part,no:mm[1],type:(mm[2]||"").replace(/\s*\/\s*/g,"/").replace(/\/$/,"").trim(),d:[mm[3]],n:[],y:l.y-l.h,last:l.y,para:0};blocks.push(cur);return;}
        if(!cur){if(!res.title||l.y-(res._ty||0)<16){res.title=(res.title?res.title+" ":"")+l.s;res._ty=l.y;}return;}
        if(l.y-cur.last>16)cur.para++;cur.last=l.y;(cur.para?cur.n:cur.d).push(l.s);});
      /* obrázek k záběru: stejný počet → po pořadí, jinak nejbližší */
      blocks.forEach(function(b,i){var im=imgs.length===blocks.length?imgs[i]:imgs.slice().sort(function(p,q){return Math.abs(p.y0-b.y)-Math.abs(q.y0-b.y);})[0];b.im=im||null;b.ims=im?[im]:[];});
      /* víc obrázků než záběrů → každý obrázek patří k poslednímu záběru, který začíná nad jeho středem */
      var ri=imgs.filter(function(im){return im.right;});
      if(blocks.length&&ri.length>blocks.length){var gr=blocks.map(function(){return [];});
        ri.forEach(function(im){var k=0,c=(im.y0+im.y1)/2;blocks.forEach(function(b,i){if(b.y<=c)k=i;});gr[k].push(im);});
        blocks.forEach(function(b,i){if(gr[i].length){b.ims=gr[i];b.im=gr[i][0];}});}
      if(!blocks.length)return;
      var sc=2.2,cv=document.createElement("canvas"),v2=pg.getViewport({scale:sc});cv.width=Math.ceil(v2.width);cv.height=Math.ceil(v2.height);
      return pg.render({canvasContext:cv.getContext("2d"),viewport:v2}).promise.then(function(){
        return Promise.all(blocks.map(function(b){var note=b.n.join(" ").trim(),tech="";if(note&&SB_TECH.test(note)){tech=note.replace(/\.$/,"");note="";}
          var shot={no:b.no,type:b.type,desc:b.d.join(" ").replace(/\s+/g," ").trim(),note:note,tech:tech,page:pn};
          if(!b.im){if(b.part)shot.part=b.part;return shot;}if(b.part)shot.part=b.part;
          return Promise.all(b.ims.map(function(im){return sbCrop(cv,im,sc);})).then(sbCollage).then(function(blob){shot.blob=blob;shot.prev=URL.createObjectURL(blob);return shot;});}))
        .then(function(sh){sh.forEach(function(x){(x.part||res).shots.push(x);if(x.part)res.shots.push(x);delete x.part;});cv.width=cv.height=0;});});});});})(pn);
  return chain.then(function(){var m=/(?:^|[-–—\s])(\d{2,4}[a-z]?(?:část\s*\d)?)(?:\s*[-–—]|\s|$)/i.exec(res.title||"");if(m)res.scene=m[1].replace(/\s+/g,"");delete res._ty;
    var pp=parts.filter(function(p){return p.shots.length;});
    if(pp.length>1){var own=res.shots.filter(function(x){return !pp.some(function(p){return p.shots.indexOf(x)>=0;});});if(own.length)pp[0].shots=own.concat(pp[0].shots);res.parts=pp;}
    else if(pp.length===1)res.scene=pp[0].scene;
    return res;});});}
/* víc obrázků u jednoho záběru → jeden náhled 16:9 (2 vedle sebe, 3–4 do mřížky) */
function sbCollage(bl){if(bl.length<2)return Promise.resolve(bl[0]);
  return Promise.all(bl.map(function(b){return new Promise(function(ok,no){var im=new Image();im.onload=function(){ok(im);};im.onerror=no;im.src=URL.createObjectURL(b);});})).then(function(ims){
    var n=ims.length,co=Math.ceil(Math.sqrt(n)),ro=Math.ceil(n/co),W=1280,H=720,g=6,cw=(W-g*(co-1))/co,ch=(H-g*(ro-1))/ro,o=document.createElement("canvas"),c=o.getContext("2d");o.width=W;o.height=H;c.fillStyle="#111";c.fillRect(0,0,W,H);
    ims.forEach(function(im,i){var r=Math.floor(i/co),inRow=r===ro-1?n-co*r:co,x0=(W-(inRow*cw+(inRow-1)*g))/2+(i%co)*(cw+g),y0=r*(ch+g),k=Math.min(cw/im.width,ch/im.height),w=im.width*k,h=im.height*k;
      c.drawImage(im,x0+(cw-w)/2,y0+(ch-h)/2,w,h);URL.revokeObjectURL(im.src);});
    return new Promise(function(ok){o.toBlob(function(b){ok(b);},"image/jpeg",.85);});});}
function sbCrop(cv,im,sc){var x=Math.floor(im.x0*sc),y=Math.floor(im.y0*sc),w=Math.ceil((im.x1-im.x0)*sc),h=Math.ceil((im.y1-im.y0)*sc);
  w=Math.min(w,cv.width-x);h=Math.min(h,cv.height-y);
  var g=cv.getContext("2d"),d=g.getImageData(x,y,w,h).data,top=0,bot=h-1,lef=0,rig=w-1;
  var ink=function(i){return d[i]<236||d[i+1]<236||d[i+2]<236;};
  var rowInk=function(yy){for(var xx=0;xx<w;xx+=3)if(ink((yy*w+xx)*4))return true;return false;},colInk=function(xx){for(var yy=top;yy<=bot;yy+=3)if(ink((yy*w+xx)*4))return true;return false;};
  while(top<bot&&!rowInk(top))top++;while(bot>top&&!rowInk(bot))bot--;while(lef<rig&&!colInk(lef))lef++;while(rig>lef&&!colInk(rig))rig--;
  if((rig-lef+1)<(bot-top+1)*1.3){var want=Math.round((bot-top+1)*16/9),cx0=x+Math.round((lef+rig)/2)-Math.round(want/2);cx0=Math.max(0,Math.min(cx0,cv.width-want));if(want<=cv.width){x=cx0;lef=0;rig=want-1;w=want;}}
  var cw=rig-lef+1,ch=bot-top+1,k=Math.min(1,1000/cw),o=document.createElement("canvas");o.width=Math.round(cw*k);o.height=Math.round(ch*k);
  o.getContext("2d").drawImage(cv,x+lef,y+top,cw,ch,0,0,o.width,o.height);
  return new Promise(function(ok){o.toBlob(function(b){ok(b);},"image/jpeg",.82);});}
function sbUpload(blob){if(!(WEB&&SB&&canEdit)||navigator.onLine===false)return new Promise(function(ok){var fr=new FileReader();fr.onload=function(){ok(fr.result);};fr.readAsDataURL(blob);});
  var p="sb/"+(NS_PRE||"x")+"/"+sbUid()+sbUid()+".jpg";
  return SB.storage.from("docs").upload(p,blob,{contentType:"image/jpeg",upsert:false}).then(function(r){if(r.error)throw new Error(r.error.message);return CFG.url.replace(/\/$/,"")+"/storage/v1/object/public/docs/"+p;});}
function sbSaveImport(){var L=(ui.sheet&&ui.sheet.list)||[];
  [].forEach.call(document.querySelectorAll(".sbpsc"),function(inp){var i=+inp.getAttribute("data-i");if(L[i])L[i].scene=inp.value.trim();});
  [].forEach.call(document.querySelectorAll(".sbpfresh"),function(inp){var i=+inp.getAttribute("data-i");if(L[i])L[i].fresh=inp.checked;});
  var bad=L.filter(function(x){return x.shots.length&&!x.scene;});if(bad.length){toast("Doplň číslo obrazu");return;}
  ui.sheet.busy=true;ui.sheet.msg="Ukládám obrázky…";render();
  var ch=Promise.resolve(),D=sbData(),done=[];
  L.forEach(function(x){if(!x.shots.length)return;ch=ch.then(function(){return Promise.all(x.shots.map(function(s){return s.blob?sbUpload(s.blob):Promise.resolve("");}));}).then(function(urls){
    var k=sbNorm(x.scene),old=x.fresh?null:D.scenes[k],om={};(old&&old.shots||[]).forEach(function(s){om[s.no]=s;});
    var shots=x.shots.map(function(s,i){var o=om[s.no]||{};return {id:o.id||sbUid(),no:s.no,type:s.type,desc:s.desc,img:urls[i]||o.img||"",
      cast:o.cast!=null?o.cast:null,stunts:o.stunts!=null?o.stunts:null,cars:o.cars!=null?o.cars:null,tech:s.tech||(o.tech!=null?o.tech:null),note:s.note||(o.note!=null?o.note:null),min:o.min||null,motif:o.motif||null,loc:o.loc||null,tod:o.tod||null};});
    if(old&&old.shots&&old.shots.length)shots=sbKeepOrder(old.shots,shots);
    D.scenes[k]={shots:shots,def:old&&old.def||{cast:null,stunts:"",cars:"",tech:"",note:""},assign:old&&old.assign||undefined,src:x.file||"",at:Date.now()};done.push(k);});});
  ch.then(function(){ui.sheet={kind:"sblist"};sbRefresh();toast(done.length===1?"Storyboard obrazu "+done[0]+" uložen":"Uloženo storyboardů: "+done.length);})
    .catch(function(e){console.error(e);ui.sheet.busy=false;ui.sheet.msg="";render();toast("Nepodařilo se uložit: "+(e&&e.message||e));});}

/* ---------- role obrazu (z plánu) ---------- */
function sbSceneRoles(k){var set=[];S.days.forEach(function(d){d.rows.forEach(function(r){if(r.type==="shot"&&sbKeyFor(r.scene)===k&&!r.sbCast)String(r.roles||"").split(",").forEach(function(x){x=x.trim();if(x&&set.indexOf(x)<0)set.push(x);});});});
  if(SB_M)SB_M.days.forEach(function(d){d.rows.forEach(function(r){if(r.type==="shot"&&sbKeyFor(r.scene)===k)String(r.roles||"").split(",").forEach(function(x){x=x.trim();if(x&&set.indexOf(x)<0)set.push(x);});});});
  return sortRoles(set);}
function sbSuggest(k,f){var c=(brkData(k)||{}).c||{},o=(sbCats()[f]||[]).slice();Object.keys(c).forEach(function(cat){var hit=f==="cars"?/^auta/i.test(cat):f==="stunts"?/kaskad|stunt/i.test(cat):f==="tech"?/kamera|světla|plošin|sfx/i.test(cat):false;if(hit)(c[cat]||[]).forEach(function(v){if(o.indexOf(v)<0)o.push(v);});});return o;}

/* ---------- okna ---------- */
function sbSheetHTML(s){if(s.kind==="sbrec")return '<div class="veil"><div class="sheet" role="dialog" aria-modal="true"><h2>V SB chybí storyboardy</h2><p style="margin:0">V denních zálohách jsou storyboardy, které teď v aplikaci nejsou:</p><div class="scsum">'+s.keys.map(function(k){var n=s.found[k].shots.length;return '<b>Obraz '+esc(k)+'</b> – '+n+' '+(n===1?'záběr':n<5?'záběry':'záběrů');}).join("<br>")+'</div><span class="hint">Obnovením se jen doplní, co chybí. Nic dalšího se nezmění.</span><div class="actions"><div class="grp"><button class="btn" data-act="sbrecno">Neobnovovat</button></div><div class="grp"><button class="btn" data-act="close">Později</button><button class="btn primary" data-act="sbrecgo">Obnovit</button></div></div></div></div>';if(s.kind==="sbimged")return sbImgEdHTML(s);if(s.kind==="sbprint")return sbPrintSheetHTML(s);var ch=sbCatSheetHTML(s);if(ch!==null)return ch;
  if(s.kind==="sbbak"){var L=s.list||[];return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true"><div class="mtop"><h2>Zálohy storyboardů</h2><span class="memo2">ukládají se automaticky na server, jedna za každý den</span><button class="btn" data-act="sbbakfile">Obnovit ze souboru…</button><button class="btn mclose" data-act="sblistopen">Zpět</button></div><div class="sbwrap">'+
    (L.length?L.map(function(x){var dd=x.id.split("-sbbak-")[1]||"";return '<div class="sbli"><div class="sblh"><b>'+esc(dd.slice(6,8)+". "+dd.slice(4,6)+". "+dd.slice(0,4))+'</b><span>uloženo '+esc(new Date(+x.saved_at).toLocaleString("cs-CZ"))+'</span><button class="btn primary" data-act="sbbakgo" data-id="'+esc(x.id)+'">Obnovit</button>'+(Array.isArray(x.sim)&&x.sim.length?'<button class="btn" data-act="sbbaksim" data-id="'+esc(x.id)+'">Obnovit jen „točeno současně“ ('+x.sim.length+')</button>':'')+'</div></div>';}).join(""):'<p class="memo2" style="padding:24px">Zatím žádná záloha na serveru. Ukládá se automaticky od této verze.</p>')+'</div></div></div>';}
  if(s.kind==="sblist"){var D=sbData(),ks=Object.keys(D.scenes).filter(function(k){return D.scenes[k].shots&&D.scenes[k].shots.length;}).sort(function(a,b){return (parseInt(a,10)||0)-(parseInt(b,10)||0)||(a<b?-1:1);});
    var b='<div class="mtop"><h2>Storyboardy</h2><span class="memo2">'+ks.length+' obrazů · '+ks.reduce(function(a,k){return a+D.scenes[k].shots.length;},0)+' záběrů · verze 2. 1. 14:20</span><button class="btn" data-act="sbbak">Zálohy</button><button class="btn primary" data-act="sbpick">Nahrát PDF storyboardu</button><button class="btn mclose" data-act="close">Zavřít</button></div>'+
      '<div class="sbwrap">'+(SB_UN.length?'<div class="sbli sbun"><div class="sblh"><b>Nezařazené ('+SB_UN.length+')</b><span>záběry a obrazy vyjmuté z plánu</span></div>'+SB_UN.map(function(q,i){var DS=S.days.slice().sort(function(a2,b2){return (a2.date||"9")<(b2.date||"9")?-1:1;}),od=S.days.filter(function(z){return q.sbFrom&&z.id===q.sbFrom.day;})[0];
        return '<div class="sbunr">'+(q.sbImg?'<img src="'+esc(q.sbImg)+'" alt="">':'')+'<b>'+esc(q.scene+(q.sbNo?"/"+q.sbNo:""))+'</b><span class="sbund">'+esc(q.sbType?q.sbType+" ":"")+esc((q.desc||q.motif||"").slice(0,90))+'</span><select id="sbUn_'+i+'">'+DS.map(function(z){return '<option value="'+esc(z.id)+'"'+(od&&z.id===od.id?' selected':'')+'>'+esc((z.label||"")+" – "+(z.date?fmtDate(z.date):""))+'</option>';}).join("")+'</select><button class="btn sm primary" data-act="sbungo" data-i="'+i+'" data-k="'+esc(q.sbKey)+'">Zařadit</button>'+(od?'<button class="btn sm" data-act="sbungo" data-v="back" data-k="'+esc(q.sbKey)+'">Zpět na '+esc(od.label||"")+'</button>':'')+'</div>';}).join("")+'</div>':'')+(ks.length?ks.map(function(k){var sc=D.scenes[k],pl=[];S.days.forEach(function(d){if(d.rows.some(function(r){return r.type==="shot"&&sbKeyFor(r.scene)===k;}))pl.push(d.label||fmtDate(d.date));});
        return '<div class="sbli"><div class="sblh"><b>Obraz '+esc(k)+'</b><span>'+sc.shots.length+' záběrů'+(pl.length?' · točí se: '+esc(pl.join(", ")):' · zatím není v plánu')+'</span><button class="btn" data-act="sbed" data-sc="'+esc(k)+'">Upravit záběry</button><button class="btn danger" data-act="sbscdel" data-sc="'+esc(k)+'">Smazat</button></div>'+
          '<div class="sbstrip">'+sc.shots.map(function(x){return '<figure data-act="sbed" data-sc="'+esc(k)+'">'+(x.img?'<img src="'+esc(x.img)+'" loading="lazy" alt="">':'<span class="noimg">bez obrázku</span>')+'<figcaption>'+esc(k+"/"+x.no)+' '+esc(x.type||"")+'</figcaption></figure>';}).join("")+'</div></div>';}).join(""):
        '<p class="memo2" style="padding:24px">Zatím žádný storyboard. Nahraj PDF – aplikace ho rozdělí na záběry (číslo, typ záběru, popis, poznámka a obrázek).</p>')+'</div>';
    return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true">'+b+'</div></div>';}
  if(s.kind==="sbprev"){var L=s.list||[];
    var b='<div class="mtop"><h2>Nový storyboard</h2><span class="memo2">'+esc(s.msg||"Zkontroluj rozdělení na záběry a číslo obrazu.")+'</span>'+(s.busy?'':'<button class="btn primary" data-act="sbsave"'+(L.some(function(x){return x.shots.length;})?'':' disabled')+'>Uložit</button>')+'<button class="btn mclose" data-act="sblistopen">Zpět</button></div>'+
      '<div class="sbwrap">'+(s.busy&&!L.length?'<p class="memo2" style="padding:24px">'+esc(s.msg||"…")+'</p>':L.map(function(x,i){
        return '<div class="sbli"><div class="sblh"><b>'+esc(x.file||"")+'</b><label>Obraz <input class="sbpsc" data-i="'+i+'" value="'+esc(x.scene||"")+'" size="8"></label>'+(sbScene(x.scene)?'<span class="sbwarn">obraz už storyboard má – obrázky a popisy se nahradí</span><label class="sbprchk"><input type="checkbox" class="sbpfresh" data-i="'+i+'"'+(x.fresh?' checked':'')+'> smazat i doplněné údaje (herci, kaskadéři, auta…)</label>':'')+(x.err?'<span class="sbwarn">Chyba: '+esc(x.err)+'</span>':'')+'<span>'+x.shots.length+' záběrů</span></div>'+
          '<div class="sbprevl">'+x.shots.map(function(sh){return '<div class="sbpc">'+(sh.prev?'<img src="'+sh.prev+'" alt="">':'<span class="noimg">bez obrázku</span>')+'<div><b>'+esc(sh.no)+(sh.type?' · '+esc(sh.type):'')+'</b><p>'+esc(sh.desc)+'</p>'+(sh.tech?'<span class="sbx sbx-tech"><i>Technika</i> '+esc(sh.tech)+'</span>':'')+(sh.note?'<span class="sbx sbx-note"><i>Poznámka</i> '+esc(sh.note)+'</span>':'')+'</div></div>';}).join("")+'</div></div>';}).join(""))+'</div>';
    return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true">'+b+'</div></div>';}
  if(s.kind==="sbed"){var k=s.sc,sc=sbScene(k);if(!sc)return "";var roles=sbSceneRoles(k),def=sc.def||{};
    sc.shots.forEach(function(x){(x.cast||[]).forEach(function(a){if(roles.indexOf(a)<0)roles.push(a);});});(def.cast||[]).forEach(function(a){if(roles.indexOf(a)<0)roles.push(a);});
    var dl=function(f){var sg=sbSuggest(k,f);return sg.length?'<datalist id="sbdl-'+f+'">'+sg.map(function(v){return '<option value="'+esc(v)+'">';}).join("")+'</datalist>':'';};
    var fld=function(f,val,ph,i){return '<label class="sbf"><i>'+SB_FL[f]+'</i><input class="sbin" data-f="'+f+'" data-i="'+i+'" value="'+esc(val==null?"":val)+'" placeholder="'+esc(ph||"")+'"'+(sbSuggest(k,f).length?' list="sbdl-'+f+'"':'')+'></label>';};
    var chips=function(sel,inh,i){return '<span class="sbcast">'+roles.map(function(a){var on=sel?sel.indexOf(a)>=0:(inh?inh.indexOf(a)>=0:false);return '<button class="sbch'+(on?' on':'')+(sel?'':' inh')+'" data-act="sbcast" data-i="'+i+'" data-r="'+esc(a)+'">'+esc(a)+'</button>';}).join("")+
      (i>=0&&sel?'<button class="sbch reset" data-act="sbcastreset" data-i="'+i+'" title="Herci jako celý obraz">jako obraz</button>':'')+'</span>';};
    var b='<div class="mtop"><h2>Obraz '+esc(k)+' – záběry</h2><span class="memo2">'+sc.shots.length+' záběrů · prázdné políčko = převezme se z obrazu, „-“ = nic</span><button class="btn" data-act="sbscren">Změnit číslo obrazu</button><button class="btn" data-act="sbadd">+ Záběr</button><button class="btn mclose" data-act="sbedclose">Hotovo</button></div>'+
      '<div class="sbwrap">'+dl("cars")+dl("stunts")+dl("tech")+
      sbPartsHTML(k,sc)+'<div class="sbdef"><b>Pro celý obraz</b><div class="sbrow"><span class="sbf wide"><i>Herci</i>'+chips(def.cast||null,roles,-1)+'</span></div><div class="sbrow">'+fld("stunts",def.stunts,"",-1)+fld("cars",def.cars,"",-1)+fld("tech",def.tech,"",-1)+fld("note",def.note,"",-1)+'</div></div>'+
      sc.shots.map(function(x,i){var dc=def.cast?def.cast:roles;
        return '<div class="sbshot" data-i="'+i+'"><div class="sbimgc">'+(x.img?'<img src="'+esc(x.img)+'" data-act="sbbig" data-i="'+i+'" alt="">':'<span class="noimg">bez obrázku</span>')+
          '<div class="sbmv"><button class="btn sm" data-act="sbup" data-i="'+i+'"'+(i?'':' disabled')+' aria-label="Posunout výš">↑</button><button class="btn sm" data-act="sbdown" data-i="'+i+'"'+(i<sc.shots.length-1?'':' disabled')+' aria-label="Posunout níž">↓</button><button class="btn sm" data-act="sbshmv" data-i="'+i+'" title="Přesunout záběr do jiného obrazu">→ obraz</button><button class="btn sm danger" data-act="sbdel" data-i="'+i+'" aria-label="Smazat záběr">✕</button></div></div>'+
          '<div class="sbbody"><div class="sbrow"><label class="sbf sm"><i>Záběr</i><input class="sbin" data-f="no" data-i="'+i+'" value="'+esc(x.no)+'"></label><label class="sbf sm"><i>Typ</i><input class="sbin" data-f="type" data-i="'+i+'" value="'+esc(x.type||"")+'"></label><label class="sbf sm"><i>Min.</i><input class="sbin" data-f="min" data-i="'+i+'" inputmode="numeric" value="'+esc(x.min||"")+'" placeholder="auto"></label><span class="sbord">'+(i+1)+'. v pořadí</span></div>'+
          '<label class="sbf wide"><i>Popis děje</i><textarea class="sbin" data-f="desc" data-i="'+i+'" rows="2">'+esc(x.desc||"")+'</textarea></label>'+
          '<div class="sbrow"><span class="sbf wide"><i>Herci</i>'+chips(x.cast||null,dc,i)+'</span></div>'+
          '<div class="sbrow">'+fld("stunts",x.stunts,def.stunts,i)+fld("cars",x.cars,def.cars,i)+fld("tech",x.tech,def.tech,i)+fld("note",x.note,def.note,i)+'</div></div></div>';}).join("")+'</div>';
    return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true">'+b+'</div></div>';}
  if(s.kind==="sbview"){var d=day(),list=d.rows.filter(function(r){return r.sbImg&&r.scene===s.scene;}),i=Math.max(0,list.map(function(r){return r.id;}).indexOf(s.id)),r=list[i];if(!r)return "";
    var b='<div class="mtop"><h2>Obraz '+esc(r.scene)+' / záběr '+esc(r.sbNo)+(r.sbType?' · '+esc(r.sbType):'')+'</h2><span class="memo2">'+(i+1)+' z '+list.length+(r.from?' · '+esc(r.from)+(r.to?'–'+esc(r.to):''):'')+'</span>'+
      '<button class="btn" data-act="sbvgo" data-id="'+(list[i-1]?list[i-1].id:"")+'"'+(i?'':' disabled')+'>‹</button><button class="btn" data-act="sbvgo" data-id="'+(list[i+1]?list[i+1].id:"")+'"'+(i<list.length-1?'':' disabled')+'>›</button>'+
      (canEdit?'<button class="btn" data-act="sbpk" data-id="'+r.id+'">Kategorie</button><button class="btn" data-act="sbed" data-sc="'+esc(sbKeyFor(r.scene))+'">Upravit</button>':'')+'<button class="btn mclose" data-act="close">Zavřít</button></div>'+
      '<div class="sbview"><img src="'+esc(r.sbImg)+'" alt=""><div class="sbvt"><p>'+esc(r.desc||"")+'</p>'+sbXHTML(r)+'<p class="sbvr">'+esc(r.roles||"")+'</p></div></div>';
    return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true">'+b+'</div></div>';}
  if(s.kind==="sbbig"){var sc2=sbScene(s.sc),x2=sc2&&sc2.shots[s.i];if(!x2)return "";
    return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true"><div class="mtop"><h2>Obraz '+esc(s.sc)+' / '+esc(x2.no)+'</h2><button class="btn mclose" data-act="sbedback">Zpět</button></div><div class="sbview"><img src="'+esc(x2.img)+'" alt=""><div class="sbvt"><p>'+esc(x2.desc||"")+'</p></div></div></div></div>';}
  return null;}
function sbEdCollect(){var s=ui.sheet;if(!s||s.kind!=="sbed")return;var sc=sbScene(s.sc);if(!sc)return;
  [].forEach.call(document.querySelectorAll(".sbin"),function(el){var i=+el.getAttribute("data-i"),f=el.getAttribute("data-f"),v=el.value,o=i<0?(sc.def=sc.def||{}):sc.shots[i];if(!o)return;
    if(f==="min"){v=parseInt(v,10);o.min=v>0?v:null;return;}
    if(f==="no"||f==="type"||f==="desc"){o[f]=v.trim();return;}
    o[f]=i<0?v.trim():(v.trim()===""?null:v.trim());});}
function sbAct(a,el){if(sbIeAct(a,el))return true;if(sbPrintAct(a,el))return true;if(sbCatAct(a,el))return true;var s=ui.sheet,i=el?+el.getAttribute("data-i"):-1;
  switch(a){
    case "mvup": case "mvdown":{var mid=el.getAttribute("data-id");if(!mid)return false;var SIm=sbSelIds();if(SIm.length>1&&SIm.indexOf(mid)>=0&&canEdit){sbMultiStep(a,SIm);return true;}if(!ui.sbClassic)return false;return sbGroupMove(a,mid);}
    case "book":{var bx=rowById(el.getAttribute("data-id"));if(!bx||!hasDoc(bx.r,"script")||window.innerWidth<760){if(s&&s.kind==="sbpk"&&bx&&hasDoc(bx.r,"script")){sbPkNote();ui.sheet=null;render();}return false;}
      if(s){if(s.kind==="sbpk"&&canEdit){sbPkNote();queueSave();}ui.sheet=null;render();}return sbSplitOpen(bx.r);}
    case "sbrecgo": sbRecGo();return true;
    case "sbrecno": sbRecNo();return true;
    case "sbspx": closePdf();return true;
    case "sbspgo":{var gx=rowById(el.getAttribute("data-id"));if(gx&&!sbSplitOpen(gx.r)){closePdf();showPdf(gx.r,"script");}return true;}
    case "sbdayreset":{ui.planMenu=false;if(!window.confirm("Seřadit řádky tohoto dne znovu podle plánu Mariky? Tvoje ruční přeskládání tohoto dne se zruší."))return true;var D8=sbData();D8._reset={};D8._reset[day().id]=1;sbRefresh();toast("Den seřazen podle Mariky");return true;}
    case "sbmode": ui.sbClassic=!ui.sbClassic;try{LS.setItem("nd.sbclassic",ui.sbClassic?"1":"0");}catch(_){}render();toast(ui.sbClassic?"Klasické zobrazení – obrazy":"Storyboard – záběry");return true;
    case "sbbaksim":{var bid2=el.getAttribute("data-id");SB.from("plan").select("sim:json->sb->sim").eq("id",bid2).maybeSingle().then(function(r){if(r.error||!r.data||!Array.isArray(r.data.sim)){toast("Zálohu se nepodařilo načíst");return;}sbSimRestore(r.data.sim,bid2.split("-sbbak-")[1]);});return true;}
    case "sbbak":{if(!(WEB&&SB&&canEdit)){toast("Jen pro přihlášeného editora");return true;}toast("Načítám zálohy…");sbBakList().then(function(r){if(r.error){toast("Zálohy: "+r.error.message);return;}ui.sheet={kind:"sbbak",list:r.data||[]};render();});return true;}
    case "sbbakgo":{var bid=el.getAttribute("data-id");SB.from("plan").select("json").eq("id",bid).maybeSingle().then(function(r){if(r.error||!r.data){toast("Zálohu se nepodařilo načíst");return;}var j=typeof r.data.json==="string"?JSON.parse(r.data.json):r.data.json;sbRestore(j,bid.split("-sbbak-")[1]);});return true;}
    case "sbbakfile":{var fi=document.createElement("input");fi.type="file";fi.accept=".json,application/json,text/html,.html";fi.onchange=function(){var f=fi.files&&fi.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){try{var j=null;try{j=JSON.parse(rd.result);}catch(_){j=parseImport(rd.result);}if(j&&!j.sb&&j.json)j=j.json;sbRestore(j,f.name);}catch(e){toast("Soubor nejde přečíst");}};rd.readAsText(f);};fileClick(fi);return true;}
    case "sblistopen": ui.planMenu=false;ui.sheet={kind:"sblist"};render();return true;
    case "sbpull": ui.planMenu=false;toast("Načítám plán z Mariky…");sbPull(true).then(function(){toast(sbErr?"Plán z Mariky se nepodařilo načíst: "+sbErr:"Plán z Mariky načten ("+S.days.length+" dní)");});return true;
    case "sbpick": sbPick();return true;
    case "sbasg": case "sbasgall": case "sbasgnone":{sbEdCollect();var sk=el.getAttribute("data-sc"),pp=el.getAttribute("data-p"),scx=sbScene(sk);if(!scx)return true;scx.assign=scx.assign||{};var LL=scx.assign[pp]||[];
      if(a==="sbasgall")LL=scx.shots.map(function(q){return q.id;});else if(a==="sbasgnone")LL=[];else{var sid=el.getAttribute("data-s"),ix=LL.indexOf(sid);if(ix>=0)LL.splice(ix,1);else LL.push(sid);}
      scx.assign[pp]=scx.shots.map(function(q){return q.id;}).filter(function(id){return LL.indexOf(id)>=0;});var wy=document.querySelector(".sbwrap"),yy=wy?wy.scrollTop:0;render();var w2=document.querySelector(".sbwrap");if(w2)w2.scrollTop=yy;queueSave();return true;}
    case "sbscdel":{sbAllowDrop=true;var kk=el.getAttribute("data-sc");if(!window.confirm("Smazat celý storyboard obrazu "+kk+"? Záběry zmizí z natáčecích dnů a obraz se zobrazí jako jeden řádek."))return true;sbDropScene(kk);sbRefresh();render();toast("Storyboard obrazu "+kk+" smazán");return true;}
    case "sbsave": sbSaveImport();return true;
    case "sbed": ui.sheet={kind:"sbed",sc:el.getAttribute("data-sc")};render();var sw=document.querySelector(".sbwrap");if(sw)sw.scrollTop=0;return true;
    case "sbedclose": sbEdCollect();ui.sheet={kind:"sblist"};sbRefresh();return true;
    case "sbedback": ui.sheet={kind:"sbed",sc:s.sc};render();return true;
    case "sbbig": sbEdCollect();ui.sheet={kind:"sbbig",sc:s.sc,i:i};render();return true;
    case "sbup": case "sbdown":{sbEdCollect();var sc=sbScene(s.sc),j=a==="sbup"?i-1:i+1;if(!sc||j<0||j>=sc.shots.length)return true;var t=sc.shots[i];sc.shots[i]=sc.shots[j];sc.shots[j]=t;var D9=sbData();D9._reord=D9._reord||{};D9._reord[sbNorm(s.sc)]=1;
      var y=document.querySelector(".sbwrap");y=y?y.scrollTop:0;render();var w=document.querySelector(".sbwrap");if(w)w.scrollTop=y;queueSave();return true;}
    case "sbdel":{sbEdCollect();var sc3=sbScene(s.sc);if(!sc3)return true;if(!window.confirm("Smazat záběr "+s.sc+"/"+sc3.shots[i].no+"?"))return true;sc3.shots.splice(i,1);
      if(!sc3.shots.length){sbDropScene(sbNorm(s.sc));ui.sheet={kind:"sblist"};sbRefresh();return true;}render();queueSave();return true;}
    case "sbscren":{sbEdCollect();var D1=sbData(),ok=s.sc,sc1=D1.scenes[ok];if(!sc1)return true;var nv=window.prompt("Nové číslo obrazu pro storyboard "+ok+" (např. 132 nebo 132část1):",ok);if(nv==null)return true;var nk=sbNorm(nv);if(!nk||nk===ok)return true;
      if(D1.scenes[nk]){if(!window.confirm("Obraz "+nk+" už storyboard má. Připojit k němu záběry z obrazu "+ok+"?"))return true;var tg=D1.scenes[nk];sc1.shots.forEach(function(q){tg.shots.push(q);});}else{D1.scenes[nk]=sc1;sc1.at=Date.now();sc1.assign={};}
      sbDropScene(ok);ui.sheet.sc=nk;render();queueSave();toast("Storyboard je teď u obrazu "+nk);return true;}
    case "sbshmv":{sbEdCollect();var D2=sbData(),k2=s.sc,sc2=D2.scenes[k2],sh2=sc2&&sc2.shots[i];if(!sh2)return true;var tv=window.prompt("Do kterého obrazu přesunout záběr "+k2+"/"+sh2.no+"? (číslo obrazu)","");if(tv==null)return true;var tk=sbNorm(tv);if(!tk||tk===k2)return true;
      var no2=window.prompt("Číslo záběru v obrazu "+tk+":",sh2.no);if(no2==null)return true;sh2.no=no2.trim()||sh2.no;
      var tgt=D2.scenes[tk]||(D2.scenes[tk]={shots:[],def:{cast:null,stunts:"",cars:"",tech:"",note:""},src:"",at:Date.now()});
      sc2.shots.splice(i,1);Object.keys(sc2.assign||{}).forEach(function(pk){sc2.assign[pk]=sc2.assign[pk].filter(function(id){return id!==sh2.id;});});tgt.shots.push(sh2);
      toast("Záběr přesunut do obrazu "+tk+" jako "+tk+"/"+sh2.no);
      if(!sc2.shots.length){sbDropScene(k2);ui.sheet={kind:"sblist"};sbRefresh();return true;}render();queueSave();return true;}
    case "sbadd":{sbEdCollect();var sc4=sbScene(s.sc);var nn=sc4.shots.reduce(function(m,x){return Math.max(m,parseInt(x.no,10)||0);},0)+1;
      sc4.shots.push({id:sbUid(),no:String(nn),type:"",desc:"",img:"",cast:null,stunts:null,cars:null,tech:null,note:null,min:null});render();var w2=document.querySelector(".sbwrap");if(w2)w2.scrollTop=1e6;return true;}
    case "sbcast":{sbEdCollect();var sc5=sbScene(s.sc),rr=el.getAttribute("data-r"),o=i<0?sc5.def:sc5.shots[i],roles=sbSceneRoles(sbNorm(s.sc));
      var cur=o.cast?o.cast.slice():(i<0?roles.slice():((sc5.def&&sc5.def.cast)?sc5.def.cast.slice():roles.slice()));
      var k=cur.indexOf(rr);if(k>=0)cur.splice(k,1);else cur.push(rr);o.cast=cur;
      var y2=document.querySelector(".sbwrap");y2=y2?y2.scrollTop:0;render();var w3=document.querySelector(".sbwrap");if(w3)w3.scrollTop=y2;queueSave();return true;}
    case "sbcastreset":{sbEdCollect();var sc6=sbScene(s.sc);sc6.shots[i].cast=null;var y3=document.querySelector(".sbwrap");y3=y3?y3.scrollTop:0;render();var w4=document.querySelector(".sbwrap");if(w4)w4.scrollTop=y3;return true;}
    case "sbview":{var x=rowById(el.getAttribute("data-id"));if(!x)return true;if(canEdit)sbCats();ui.sheet={kind:"sbpk",id:x.r.id,all:false,ed:"",open:[]};render();return true;}
    case "sbvgo":{var id=el.getAttribute("data-id");if(id){ui.sheet.id=id;render();}return true;}
  }
  return false;}
document.addEventListener("change",function(e){if(e.target&&e.target.classList&&e.target.classList.contains("sbin")&&ui.sheet&&ui.sheet.kind==="sbed"){sbEdCollect();queueSave();}});

/* ---------- přepínač storyboard / klasické zobrazení ---------- */
var SB_FILM='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 7.5h4M3 12h4M3 16.5h4M17 7.5h4M17 12h4M17 16.5h4"/></svg>';
ui.sbClassic=(function(){try{return LS.getItem("nd.sbclassic")==="1";}catch(_){return false;}})();
function sbModeBtn(){return '<button class="sharebtn sbmode'+(ui.sbClassic?' classic':'')+'" data-act="sbmode" aria-label="'+(ui.sbClassic?'Zobrazit storyboard':'Klasické zobrazení')+'" title="'+(ui.sbClassic?'Klasické zobrazení – klepnutím zapneš storyboard':'Storyboard – klepnutím přepneš na klasické zobrazení')+'">'+SB_FILM+'<span>'+(ui.sbClassic?'Obrazy':'Záběry')+'</span></button>';}
/* klasické zobrazení: záběry jednoho obrazu se složí zpět do jednoho řádku (jen pro zobrazení) */
function sbCollapse(d){if(!d||!d.rows)return null;var out=[],i=0,R=d.rows;
  while(i<R.length){var r=R[i];if(!r.sbShot){out.push(r);i++;continue;}
    var base=r.id.split("~")[0],g=[];while(i<R.length&&R[i].sbShot&&R[i].id.split("~")[0]===base){g.push(R[i]);i++;}
    var v=JSON.parse(JSON.stringify(g[0])),last=g[g.length-1],rl=[];
    g.forEach(function(x){String(x.roles||"").split(",").forEach(function(a){a=a.trim();if(a&&rl.indexOf(a)<0)rl.push(a);});});
    ["sbShot","sbNo","sbImg","sbX","sbType","sbCast","desc"].forEach(function(k){delete v[k];});
    v.sbVirt=g.length;v.to=last.to;v.roles=rl.join(", ");
    var dn=g.filter(function(x){return x.status==="done";}).length;
    if(dn===g.length){v.status="done";v.doneAt=last.doneAt;}else if(g.some(function(x){return x.status==="rolling";}))v.status="rolling";else if(dn||g.some(function(x){return x.status==="partial";})){v.status="partial";v.doneAt="";}else{delete v.status;delete v.doneAt;}
    out.push(v);}
  var c={};Object.keys(d).forEach(function(k){c[k]=d[k];});c.rows=out;return c;}

/* ---------- kategorie (složky): role, kaskadéři, auta, technika, další + vlastní ---------- */
var SB_CK=[["stunts","Kaskadéři / dubléři"],["cars","Auta"],["tech","Technika"],["other","Další"]];
function sbSplit(v){return String(v||"").split(/\s*[,;]\s*/).map(function(x){return x.trim();}).filter(function(x){return x&&!/^[-–—]$/.test(x);});}
function sbCats(){var D=sbData();if(!D.cats)D.cats={stunts:[],cars:[],tech:[],other:[]};SB_CK.forEach(function(c){if(!D.cats[c[0]])D.cats[c[0]]=[];});if(!D.custom)D.custom=[];return D.cats;}
function sbCatName(k){var c=SB_CK.filter(function(x){return x[0]===k;})[0];if(c)return c[1];var u=(sbData().custom||[]).filter(function(x){return x.id===k;})[0];return u?u.name:k;}
function sbCatKeys(){sbCats();return SB_CK.map(function(c){return c[0];}).concat(sbData().custom.map(function(u){return u.id;}));}
function sbGetF(o,k){if(!o)return null;if(SB_CK.some(function(c){return c[0]===k;}))return o[k];return o.cx?o.cx[k]:null;}
function sbSetF(o,k,v){if(SB_CK.some(function(c){return c[0]===k;}))o[k]=v;else{o.cx=o.cx||{};o.cx[k]=v;}}
function sbCatItems(k){var C=sbCats();if(C[k])return C[k];var u=sbData().custom.filter(function(x){return x.id===k;})[0];return u?u.items:[];}
/* doplní katalog o vše, co je ve storyboardech */
function sbCatImport(){var D=sbData(),add=0;sbCatKeys().forEach(function(k){var L=sbCatItems(k);
  Object.keys(D.scenes).forEach(function(s){var sc=D.scenes[s];[sc.def].concat(sc.shots).forEach(function(o){sbSplit(sbGetF(o,k)).forEach(function(v){if(L.indexOf(v)<0){L.push(v);add++;}});});});
  L.sort(function(a,b){return a.localeCompare(b,"cs");});});return add;}
function sbRoleKey(x){var m=String(x).match(/^R?\s*(\d+[A-Za-z]?)\s*[-.]\s*(.*)$/);return m?m[1].toUpperCase()+"|"+fold(m[2]):fold(x);}
function sbAllRoles(){var set=[],seen={};(SB_M?SB_M.days:S.days).forEach(function(d){d.rows.forEach(function(r){if(r.type==="shot"&&!r.sbCast)String(r.roles||"").split(",").forEach(function(x){x=x.trim();var k=sbRoleKey(x);if(x&&!seen[k]){seen[k]=1;set.push(x);}});});});return sortRoles(set);}
function sbEachObj(fn){var D=sbData();Object.keys(D.scenes).forEach(function(s){var sc=D.scenes[s];if(sc.def)fn(sc.def);sc.shots.forEach(fn);});}
function sbCatRename(k,o,n){var L=sbCatItems(k),i=L.indexOf(o);if(i<0)return;if(!n){L.splice(i,1);}else if(L.indexOf(n)>=0&&n!==o){L.splice(i,1);}else L[i]=n;
  sbEachObj(function(x){var v=sbGetF(x,k);if(v==null)return;var a=sbSplit(v),j=a.indexOf(o);if(j<0)return;if(n&&a.indexOf(n)<0)a[j]=n;else a.splice(j,1);sbSetF(x,k,a.join(", "));});}
/* hodnota kategorie pro záběr (vlastní, jinak z obrazu) */
function sbEff(sc,sh,k){var v=sbGetF(sh,k);if(v==null)v=sbGetF(sc.def,k);return sbSplit(v);}
function sbShotByRow(r){var sc=sbSceneFor(r.scene);if(!sc)return null;if(!r.sbShot)return r.type==="shot"?{sc:sc,sh:null,k:sbKeyFor(r.scene),scn:true}:null;var sh=sc.shots.filter(function(x){return x.id===r.sbShot;})[0];return sh?{sc:sc,sh:sh,k:sbKeyFor(r.scene)}:null;}

function sbCatSheetHTML(s){
  if(s.kind==="sbcat"){var roles=sbAllRoles(),D=sbData();
    var items=function(k){var L=sbCatItems(k);return (L.length?L.map(function(v){return '<div class="bkit sbtint"'+(sbColor(k,v)?' style="background:'+sbColor(k,v)+'"':'')+' data-lp="sbitm" data-k="'+esc(k)+'" data-v="'+esc(v)+'">'+esc(v)+'</div>'+(s.im&&s.im.k===k&&s.im.v===v?sbItemMenu(k,s,"cat"):'');}).join(""):(s.add===k?'':'<div class="bkit mut">Nic – klepni na +</div>'))+
      (s.add===k?'<input class="sbcadd sbcadd2" data-k="'+esc(k)+'" placeholder="Nová položka – Enter uloží">':'');};
    var plus=function(k){return '<button class="btn bkplus sm" data-act="sbcplus" data-k="'+esc(k)+'" aria-label="Přidat">+</button>';};
    var cell=function(k){return '<div class="bkc bklist sbcell"><small>'+esc(sbCatName(k))+' <span class="sbcnt">'+sbCatItems(k).length+'</span>'+plus(k)+'</small>'+items(k)+'</div>';};
    var b='<div class="bkcard sbcard"><div class="bkhd"><span class="bkno">SLOŽKY</span><span class="bkmeta">položky pro záběry storyboardu · podrž položku pro úpravy</span><span class="bksp"></span><button class="btn" data-act="sbcatimp">Načíst ze storyboardů</button><button class="btn" data-act="sbcatnew">+ Kategorie</button><button class="btn" data-act="close" aria-label="Zavřít">✕</button></div>'+
      '<div class="bkgrid b2"><div class="bkc hl"><small>Herci <span class="sbcnt">'+roles.length+'</span> · z plánu Mariky</small>'+roles.map(function(r){return '<div class="bkrole sbtint"'+(sbColor("cast",r)?' style="background:'+sbColor("cast",r)+'"':'')+' data-lp="sbitm" data-k="cast" data-v="'+esc(r)+'">'+sbBadge(r)+'</div>'+(s.im&&s.im.k==="cast"&&s.im.v===r?sbItemMenu("cast",s,"cat"):'');}).join("")+'</div>'+cell("stunts")+cell("cars")+cell("tech")+'</div>'+
      '<div class="bkpanels">'+sbCatKeys().slice(3).map(function(k){var u=D.custom.filter(function(x){return x.id===k;})[0];
        return '<div class="bkpanel"><div class="bkph"><i style="background:#8C969E"></i>'+esc(sbCatName(k))+' <span>'+sbCatItems(k).length+'</span><span class="bksp"></span>'+(u?'<button class="btn bkplus" data-act="sbcatdel" data-k="'+esc(k)+'" title="Smazat kategorii">🗑</button>':'')+plus(k)+'</div><div class="bkitems sbcell">'+items(k)+'</div></div>';}).join("")+'</div></div>';
    setTimeout(function(){sbCardPos();var a=document.querySelector(".sbcadd2");if(a)a.focus();},0);
    return '<div class="sbcveil"><div class="sheet wide bksheet sbcsheet" role="dialog" aria-modal="true">'+b+'</div></div>';}
  if(s.kind==="sbpk")return sbCardHTML(s);
  if(s.kind==="sbpkOLD"){var x=rowById(s.id),o=x&&sbShotByRow(x.r);if(!o)return "";var sc=o.sc,sh=o.sh,all=s.all,tgt=all?(sc.def=sc.def||{}):sh;
    var roles=sbAllRoles(),eff=all?(sc.def.cast||sbSceneRoles(o.k)):(sh.cast||(sc.def&&sc.def.cast&&sc.def.cast.length?sc.def.cast:sbSceneRoles(o.k)));
    var chip=function(on,act,k,v,inh){return '<button class="sbch'+(on?' on':'')+(inh&&on?' inh':'')+'" data-act="'+act+'" data-k="'+esc(k)+'" data-v="'+esc(v)+'">'+esc(v)+'</button>';};
    var secs=sbCatKeys().map(function(k){var own=sbGetF(tgt,k),cur=all?sbSplit(own):sbEff(sc,sh,k),inh=!all&&own==null,L=sbCatItems(k).slice();cur.forEach(function(v){if(L.indexOf(v)<0)L.push(v);});
      return '<div class="sbcsec"><div class="sbch2"><b>'+esc(sbCatName(k))+'</b>'+(inh&&cur.length?'<small>převzato z obrazu</small>':'')+'</div><div class="sbcitems">'+L.map(function(v){return chip(cur.indexOf(v)>=0,"sbpkt",k,v,inh);}).join("")+'<input class="sbpkadd" data-k="'+esc(k)+'" placeholder="+ nový…"></div></div>';}).join("");
    var nt=all?(tgt.note||""):(sh.note==null?"":sh.note);
    var b='<div class="mtop"><h2>Obraz '+esc(o.k)+(all?' – všechny záběry':' / záběr '+esc(sh.no)+(sh.type?' · '+esc(sh.type):''))+'</h2><div class="seg"><button class="btn sm'+(all?'':' on')+'" data-act="sbpkall" data-v="0">Tento záběr</button><button class="btn sm'+(all?' on':'')+'" data-act="sbpkall" data-v="1">Celý obraz</button></div><button class="btn mclose primary" data-act="sbpkdone">Hotovo</button></div>'+
      '<div class="sbwrap"><div class="sbpkhead">'+(sh.img?'<img src="'+esc(sh.img)+'" alt="">':'')+'<p>'+esc(sh.desc||"")+'</p></div>'+
      '<div class="sbcsec"><div class="sbch2"><b>Herci</b>'+(!all&&!sh.cast?'<small>převzato z obrazu</small>':'')+'</div><div class="sbcitems">'+roles.map(function(v){return chip(eff.indexOf(v)>=0,"sbpkr","cast",v,!all&&!sh.cast);}).join("")+'</div></div>'+
      secs+'<div class="sbcsec"><div class="sbch2"><b>Poznámka</b></div><textarea class="sbpknote" rows="2" placeholder="'+esc(all?"":(sc.def&&sc.def.note)||"")+'">'+esc(nt)+'</textarea></div></div>';
    return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true">'+b+'</div></div>';}
  return null;}
function sbPkTarget(){var s=ui.sheet,x=rowById(s.id),o=x&&sbShotByRow(x.r);if(!o)return null;o.t=s.all?(o.sc.def=o.sc.def||{}):o.sh;return o;}
function sbKeepScroll(fn){var w=document.querySelector(".sbwrap"),y=w?w.scrollTop:0;fn();render();var w2=document.querySelector(".sbwrap");if(w2)w2.scrollTop=y;}
function sbCatAct(a,el){var s=ui.sheet,k=el.getAttribute("data-k"),v=el.getAttribute("data-v");
  switch(a){
    case "sbcat": ui.planMenu=false;sbCatImport();ui.sheet={kind:"sbcat"};render();queueSave();return true;
    case "sbcatimp": sbKeepScroll(function(){var n=sbCatImport();toast(n?"Načteno nových záznamů: "+n:"Vše ze storyboardů už v kategoriích je");});queueSave();return true;
    case "sbcatnew":{var nm=(window.prompt("Název nové kategorie (např. Zvířata, Speciální efekty):")||"").trim();if(!nm)return true;sbData().custom.push({id:"c"+sbUid(),name:nm,items:[]});sbKeepScroll(function(){});queueSave();return true;}
    case "sbcatdel":{if(!window.confirm("Smazat kategorii „"+sbCatName(k)+"“ i s jejími záznamy u záběrů?"))return true;var D=sbData();D.custom=D.custom.filter(function(x){return x.id!==k;});sbEachObj(function(o){if(o.cx)delete o.cx[k];});sbKeepScroll(function(){});sbRefresh();return true;}
    case "sbcirm":{var o0=el.getAttribute("data-o");ui.sheet.im=null;if(!window.confirm("Odebrat „"+o0+"“ z kategorie i ze všech záběrů?"))return true;sbKeepScroll(function(){sbCatRename(k,o0,"");});sbRefresh();return true;}
    case "sbpk": sbOpenCard(el.getAttribute("data-id"));return true;
    case "sbcgo":{var id2=el.getAttribute("data-id");if(!id2||id2==="undefined")return true;sbPkNote();var tr=rowById(id2);if(tr&&canEdit&&!tr.r.sbShot)sbSceneEnsure(tr.r);ui.sheet.id=id2;ui.sheet.ed="";ui.sheet.fe=false;ui.sheet.all=!!(tr&&!tr.r.sbShot);ui.sbSel=id2;sbRefresh();return true;}
    case "sbimcol": sbSetColor(k,v,el.getAttribute("data-c"));ui.sheet.im=null;queueSave();sbKeepScroll(function(){});return true;
    case "sbmv": ui.sheet.mv=!ui.sheet.mv;sbKeepScroll(function(){});return true;
    case "sbmvgo": case "sbmvback":{var xr=rowById(ui.sheet.id);if(!xr||!xr.r.sbShot)return true;var D=sbData();D.moves=D.moves||{};var sel=document.getElementById("sbMvDay"),tgt=a==="sbmvback"?null:(sel&&sel.value);
      if(a==="sbmvback"||(xr.r.sbFrom&&tgt===xr.r.sbFrom.day))sbMvDel(D,xr.r.sbShot);else{if(!tgt||tgt===day().id)return true;D.moves[xr.r.sbShot]={day:tgt,at:Date.now()};}
      var td=S.days.filter(function(x){return x.id===(tgt||(xr.r.sbFrom&&xr.r.sbFrom.day));})[0];ui.sheet=null;sbRefresh();toast("Záběr "+xr.r.scene+"/"+xr.r.sbNo+" přesunut"+(td?" na "+(td.label||fmtDate(td.date)):""));return true;}
    case "sbimg":{var xi=rowById(ui.sheet.id),oi=xi&&sbShotByRow(xi.r);if(!oi||!oi.sh)return true;sbImgEdOpen(oi,ui.sheet.id);return true;}
    case "sbcplus": ui.sheet.add=ui.sheet.add===k?"":k;ui.sheet.im=null;sbKeepScroll(function(){});return true;
    case "sbitm": sbPkNote();ui.sheet.im=(ui.sheet.im&&ui.sheet.im.k===k&&ui.sheet.im.v===v)?null:{k:k,v:v};ui.sheet.ed="";sbKeepScroll(function(){});return true;
    case "sbimx": ui.sheet.im=null;sbKeepScroll(function(){});return true;
    case "sbimmerge": ui.sheet.im={k:k,v:v,merge:true};sbKeepScroll(function(){});return true;
    case "sbimto":{var to=el.getAttribute("data-to");if(!window.confirm("Sloučit „"+v+"“ do „"+to+"“ ve všech záběrech?"))return true;ui.sheet.im=null;sbCatRename(k,v,to);sbRefresh();return true;}
    case "sbimren":{var nn=window.prompt("Nový název pro „"+v+"“ (změní se ve všech záběrech):",v);if(nn==null)return true;nn=nn.trim();if(!nn||nn===v)return true;ui.sheet.im=null;sbCatRename(k,v,nn);sbRefresh();return true;}
    case "sbimsplit":{var sp=window.prompt("Rozdělit „"+v+"“ na více položek – napiš je oddělené čárkou:",v);if(sp==null)return true;var parts=sbSplit(sp);if(!parts.length||(parts.length===1&&parts[0]===v))return true;ui.sheet.im=null;sbCatSplit(k,v,parts);sbRefresh();return true;}
    case "sbpopadd":{var qi=document.querySelector('.sbpopq[data-k="'+k+'"]'),val=qi?qi.value.trim():"";if(!val)return true;var o5=sbPkTarget();if(!o5)return true;sbPkNote();var L5=sbCatItems(k),c5=ui.sheet.all?sbSplit(sbGetF(o5.t,k)):sbEff(o5.sc,o5.sh,k);
      sbSplit(val).forEach(function(x){if(L5.indexOf(x)<0)L5.push(x);if(c5.indexOf(x)<0)c5.push(x);});sbSetF(o5.t,k,c5.join(", "));ui.sheet.q="";sbRefresh();return true;}
    case "sbminix": sbPkNote();ui.sheet=null;sbRefresh();return true;
    case "sbminicard":{sbPkNote();var mid=ui.sheet.id;ui.sheet=null;sbRefresh();sbOpenCard(mid);return true;}
    case "sbced": sbPkNote();ui.sheet.im=null;ui.sheet.q="";if(ui.sheet.mini){ui.sheet=null;sbRefresh();return true;}ui.sheet.ed=ui.sheet.ed===k?"":k;sbKeepScroll(function(){});if(!ui.sheet.ed)sbRefresh();return true;
    case "sbcopen": ui.sheet.open=(ui.sheet.open||[]).concat([k]);ui.sheet.ed=k;sbKeepScroll(function(){});return true;
    case "sbpkall": sbPkNote();ui.sheet.all=v==="1";ui.sheet.ed="";ui.sheet.fe=false;render();return true;
    case "sbpkr":{var o=sbPkTarget();if(!o)return true;sbPkNote();s.im=null;var cur=(o.t.cast||(s.all?sbSceneRoles(o.k):((o.sc.def&&o.sc.def.cast)?o.sc.def.cast:sbSceneRoles(o.k)))).slice(),i=cur.indexOf(v);if(i>=0)cur.splice(i,1);else cur.push(v);o.t.cast=cur;sbRefresh();return true;}
    case "sbpkt":{var o2=sbPkTarget();if(!o2)return true;sbPkNote();s.im=null;var c2=s.all?sbSplit(sbGetF(o2.t,k)):sbEff(o2.sc,o2.sh,k),j=c2.indexOf(v);if(j>=0)c2.splice(j,1);else c2.push(v);sbSetF(o2.t,k,c2.join(", ")||(s.all?"":"-"));sbRefresh();return true;}
    case "sbpkdone": sbPkNote();ui.sheet=null;sbRefresh();return true;
    case "sbcmx": ui.sbMenu=null;sbMenuPaint();return true;
    case "sbsim": if(canEdit&&ui.sbMenu)sbSimMake(ui.sbMenu.multi?sbSelIds():[ui.sbMenu.id]);return true;
    case "sbsimx": if(canEdit&&ui.sbMenu)sbSimBreak(ui.sbMenu.multi?sbSelIds():[ui.sbMenu.id]);return true;
    case "sbmnimp": sbMnImport();return true;
    case "sbcmadd": if(ui.sbMenu){ui.sbMenu.add={k:null};sbCats();sbMenuPaint();}return true;
    case "sbcmaddx": if(ui.sbMenu){ui.sbMenu.add=null;sbMenuPaint();}return true;
    case "sbcmaddk": if(ui.sbMenu&&ui.sbMenu.add){ui.sbMenu.add.k=v||null;sbMenuPaint();setTimeout(function(){var q=document.getElementById("sbcmq");if(q)q.focus();},30);}return true;
    case "sbcmaddgo": if(ui.sbMenu&&ui.sbMenu.add&&canEdit)sbAddToMany(sbSelIds(),ui.sbMenu.add.k,v);return true;
    case "sbcmdays": if(ui.sbMenu){ui.sbMenu.days=true;sbMenuPaint();}return true;
    case "sbcmback2": if(ui.sbMenu){ui.sbMenu.days=false;sbMenuPaint();}return true;
    case "sbcmgo":{var mm=ui.sbMenu;if(!mm||!canEdit)return true;sbMoveRows(mm.multi?sbSelIds():[mm.id],v||null);sbMenuPaint();return true;}
    case "sbungo":{var sel2=document.getElementById("sbUn_"+el.getAttribute("data-i"));sbUnBack(el.getAttribute("data-k"),el.getAttribute("data-v")==="back"?null:(sel2&&sel2.value));return true;}
    case "sbselopen": ui.sbMenu=null;sbMenuPaint(); if(ui.sbSel)sbOpenCard(ui.sbSel);return true;
    case "sbselx": ui.sbSel=null;ui.sbMulti=[];ui.sbMenu=null;sbSelPaint();sbMenuPaint();return true;
    case "sbselnote":{ui.sbMenu=null;sbMenuPaint();if(!ui.sbSel||!canEdit)return true;var dd=day(),pl=v==="pre"?"pre:"+ui.sbSel:"post:"+sbGroupLast(ui.sbSel),nf=placeFrom(dd,pl),k0=KINDS[0];
      ui.sheet={kind:"row",isNew:true,place:pl,data:{id:uid(),type:"note",kind:k0,from:nf,to:hm(toMin(nf)+KIND_LEN[k0]),text:"",status:"",doneAt:""}};render();return true;}
    case "sbfe": sbPkNote();ui.sheet.fe=true;ui.sheet.ed="";sbKeepScroll(function(){});setTimeout(function(){var e=document.getElementById("sbFMotif");if(e&&!e.value)e.focus();},50);return true;
    case "sbfecancel": ui.sheet.fe=false;sbKeepScroll(function(){});return true;
    case "sbfesave": sbFeSave();return true;
  }
  return false;}
function sbPkNote(){var t=document.querySelector(".sbpknote");if(!t||!ui.sheet||ui.sheet.kind!=="sbpk")return;var o=sbPkTarget();if(!o)return;var v=t.value.trim();if(ui.sheet.all)o.t.note=v;else o.t.note=v===""?null:v;}
document.addEventListener("change",function(e){var t=e.target;if(!t||!t.classList||!ui.sheet)return;
  if(t.classList.contains("sbcin")){var k=t.getAttribute("data-k"),o=t.getAttribute("data-o"),n=t.value.trim();if(n===o)return;sbKeepScroll(function(){sbCatRename(k,o,n);});sbRefresh();}
  else if(t.classList.contains("sbcadd")){var k2=t.getAttribute("data-k"),L=sbCatItems(k2);sbSplit(t.value).forEach(function(v){if(L.indexOf(v)<0)L.push(v);});L.sort(function(a,b){return a.localeCompare(b,"cs");});ui.sheet.add="";sbKeepScroll(function(){});queueSave();}
  else if(t.classList.contains("sbpkadd")){var k3=t.getAttribute("data-k"),o3=sbPkTarget();if(!o3)return;sbPkNote();var L3=sbCatItems(k3),cur=ui.sheet.all?sbSplit(sbGetF(o3.t,k3)):sbEff(o3.sc,o3.sh,k3);
    sbSplit(t.value).forEach(function(v){if(L3.indexOf(v)<0)L3.push(v);if(cur.indexOf(v)<0)cur.push(v);});sbSetF(o3.t,k3,cur.join(", "));sbRefresh();}
  else if(t.classList.contains("sbpknote")){sbPkNote();sbRefresh();}});
/* pole verze plánu: celý text po podržení */
(function(){var t=null;document.addEventListener("pointerdown",function(e){var p=e.target.closest&&e.target.closest(".planver");if(!p)return;t=setTimeout(function(){toast(p.getAttribute("data-full")||p.textContent);},450);});
  ["pointerup","pointercancel","pointerleave"].forEach(function(ev){document.addEventListener(ev,function(){clearTimeout(t);});});})();

/* ---------- složka záběru (vzhled jako složka obrazu, navíc obrázek) ---------- */
function sbCardHTML(s){var x=rowById(s.id);if(!x)return "";var r=x.r,o=sbShotByRow(r),ed=canEdit&&!!o,d=day(),scn=!r.sbShot;if(o&&!o.sh)s.all=true;
  var SH=d.rows.filter(function(q){return q.type==="shot";}),ix=SH.map(function(q){return q.id;}).indexOf(r.id);
  var tod=String(r.tod||"").split("/"),ie=(tod[0]||"").trim(),dn=(tod[1]||"").trim(),dil=(String(r.scene||"").match(/^\d+/)||[""])[0];dil=dil.length>=3?dil.slice(0,dil.length-2):"";
  var X=r.sbX||{},all=!!s.all,E=s.ed||"";
  var cell=function(l,v,c){return '<div class="bkc '+(c||"")+'"><small>'+l+'</small><b>'+(v?esc(v):'–')+'</b></div>';};
  var tgt=o?(all?(o.sc.def=o.sc.def||{}):o.sh):null;
  var cur=function(k){if(!o)return sbSplit(k==="other"?"":X[k]);return all?sbSplit(sbGetF(tgt,k)):sbEff(o.sc,o.sh,k);};
  var badge=function(v){var m=String(v).match(/^R?\s*(\d+[A-Za-z]?)\s*[-.]\s*(.*)$/);return m?'<i class="sbnum">'+esc(m[1])+'</i>'+esc(m[2]):esc(v);};
  var pop=function(k,list,sel,act){var Lx=sel.concat(list.filter(function(v){return sel.indexOf(v)<0;}));
    return '<div class="sbpop"><input class="sbpopq" data-k="'+esc(k)+'" placeholder="Hledat nebo dopsat ('+esc(k==="cast"?"herec":sbCatName(k).toLowerCase())+')" value="'+esc(s.q||"")+'" autocomplete="off" autocapitalize="sentences">'+
      '<div class="sbpopl">'+Lx.map(function(v){var on=sel.indexOf(v)>=0;return '<button class="sbpopi'+(on?' on':'')+'" data-act="'+act+'" data-k="'+esc(k)+'" data-v="'+esc(v)+'" data-s="'+esc(fold(v))+'"><span class="cb">'+(on?'✓':'')+'</span><span class="nm">'+badge(v)+'</span></button>';}).join("")+
      (k==="cast"?'':'<button class="sbpopi add" data-act="sbpopadd" data-k="'+esc(k)+'" hidden>+ Přidat „<span></span>“</button>')+'</div><button class="btn sm sbpopok" data-act="sbced" data-k="'+esc(k)+'">Hotovo</button></div>';};
  var imenu=function(k){return sbItemMenu(k,s,"card");};
  var editor=function(k){var c=cur(k);return pop(k,sbCatItems(k),c,"sbpkt");};
  var itemsHTML=function(k,Lv,role){return Lv.length?Lv.map(function(v){return '<div class="'+(role?'bkrole':'bkit')+' sbtint"'+(sbColor(k,v)?' style="background:'+sbColor(k,v)+'"':'')+(ed?' data-lp="sbitm" data-k="'+esc(k)+'" data-v="'+esc(v)+'"':'')+'>'+(role?badge(v):esc(v))+'</div>'+(s.im&&s.im.k===k&&s.im.v===v?sbItemMenu(k,s,"card"):'');}).join(""):'<b>–</b>';};
  var plus=function(k){return ed?'<button class="btn bkplus sm'+(E===k?' on':'')+'" data-act="sbced" data-k="'+esc(k)+'" aria-label="Upravit">'+(E===k?'✓':'+')+'</button>':'';};
  var listCell=function(k,lbl){var Lv=cur(k);return '<div class="bkc bklist sbcell"><small>'+lbl+plus(k)+'</small>'+itemsHTML(k,Lv,false)+(E===k?editor(k):'')+'</div>';};
  /* herci */
  var roles=(all&&o&&!scn)?(tgt.cast||sbSceneRoles(o.k)):String(r.roles||"").split(",").map(function(q){return q.trim();}).filter(Boolean);
  var castCell='<div class="bkc hl sbcell"><small>Herci'+plus("cast")+'</small>'+itemsHTML("cast",roles,true)+(E==="cast"&&o?(function(){var ef=all?(tgt.cast||sbSceneRoles(o.k)):(o.sh.cast||(o.sc.def&&o.sc.def.cast?o.sc.def.cast:sbSceneRoles(o.k)));var AR=sbAllRoles(),ek=ef.map(sbRoleKey);AR=AR.filter(function(v){return ek.indexOf(sbRoleKey(v))<0;});return pop("cast",AR,ef,"sbpkr");})():'')+'</div>';
  if(s.mini){var mk=E||"cast",mb;
    if(mk==="cast")mb=o?(function(){var ef=all?(tgt.cast||sbSceneRoles(o.k)):(o.sh.cast||(o.sc.def&&o.sc.def.cast?o.sc.def.cast:sbSceneRoles(o.k)));var AR=sbAllRoles(),ek=ef.map(sbRoleKey);AR=AR.filter(function(v){return ek.indexOf(sbRoleKey(v))<0;});return pop("cast",AR,ef,"sbpkr");})():'';
    else if(mk==="note"){var nt0=o?(all?(tgt.note||""):(o.sh.note!=null?o.sh.note:"")):"";mb='<div class="sbpop"><textarea class="sbpknote" rows="3" placeholder="'+(all?"Poznámka k obrazu":"Poznámka k záběru")+'">'+esc(nt0)+'</textarea><button class="btn sm sbpopok" data-act="sbced" data-k="note">Hotovo</button></div>';}
    else mb=editor(mk);
    setTimeout(function(){sbMiniPos();var q=document.querySelector(".sbmini .sbpopq");if(q)sbPopFilter(q);var t=document.querySelector(".sbmini .sbpknote");if(t)t.focus();},0);
    return '<div class="sbmveil" data-act="sbminix"></div><div class="sbmini" role="dialog"><div class="sbminih"><b>'+esc(mk==="cast"?"Herci":mk==="note"?"Poznámka":sbCatName(mk))+'</b><span>'+esc(r.scene+(r.sbNo&&!all?"/"+r.sbNo:""))+(all&&!scn?' · celý obraz':'')+'</span><span class="bksp"></span><button class="btn sm" data-act="sbminicard">Složka</button><button class="btn sm" data-act="sbminix" aria-label="Zavřít">✕</button></div>'+mb+'</div>';}
  /* panely: Další + vlastní kategorie */
  var ks=sbCatKeys().slice(3),op=s.open||[],shown=ks.filter(function(k){return cur(k).length||op.indexOf(k)>=0||E===k;}),tabs=ks.filter(function(k){return shown.indexOf(k)<0;});
  var nt=o?(all?(tgt.note||""):(o.sh.note!=null?o.sh.note:"")):(X.note||"");
  var b='<div class="bkcard sbcard'+(scn?' sbscn':'')+'"><div class="bkhd"><span class="bkno">'+esc(r.scene)+(scn?'':'<small>/'+esc(r.sbNo)+'</small>')+'</span>'+(r.sbType?'<span class="bkrez">'+esc(r.sbType)+'</span>':'')+'<b class="bkie">'+esc(ie)+(dn?' · '+esc(dn):'')+'</b><span class="bkmeta">'+(dil?'díl '+esc(dil)+' · ':'')+(r.from?esc(r.from)+(r.to?'–'+esc(r.to):''):'')+'</span><span class="bksp"></span>'+(hasDoc(r,"script")||canEdit?'<button class="btn sbcscr" data-act="book" data-id="'+r.id+'">'+BOOK+' Scénář</button>':'')+
    (ed&&!scn?'<span class="seg"><button class="btn sm'+(all?'':' on')+'" data-act="sbpkall" data-v="0">Tento záběr</button><button class="btn sm'+(all?' on':'')+'" data-act="sbpkall" data-v="1">Celý obraz</button></span>':'')+
    '<button class="btn bknav" data-act="sbcgo" data-id="'+(SH[ix-1]||{}).id+'"'+(ix>0?'':' disabled')+' aria-label="Předchozí záběr">‹</button><button class="btn bknav" data-act="sbcgo" data-id="'+(SH[ix+1]||{}).id+'"'+(ix>=0&&ix<SH.length-1?'':' disabled')+' aria-label="Další záběr">›</button>'+
    (ed&&!scn?'<button class="btn" data-act="sbmv" title="Přesunout záběr na jiný den">⇄ Den</button>'+(r.sbImg?'<button class="btn" data-act="sbimg" title="Upravit obrázek">✎ Obrázek</button>':''):'')+
    (ed&&o.sc.shots.length?'<button class="btn" data-act="sbed" data-sc="'+esc(sbKeyFor(r.scene))+'" title="Všechny záběry obrazu">Záběry</button>':'')+'<button class="btn" data-act="sbpkdone" aria-label="Zavřít">✕</button></div>'+
    (ed&&s.mv?(function(){var DS=S.days.slice().sort(function(a2,b2){return (a2.date||"9")<(b2.date||"9")?-1:1;});
      return '<div class="sbmvbar"><b>Přesunout záběr '+esc(r.scene+"/"+r.sbNo)+' na den:</b><select id="sbMvDay">'+DS.map(function(x2){return '<option value="'+x2.id+'"'+(x2.id===d.id?' selected disabled':'')+'>'+esc((x2.label||"")+" – "+(x2.date?fmtDate(x2.date):""))+(x2.id===d.id?' (teď)':'')+'</option>';}).join("")+'</select>'+
        '<button class="btn primary" data-act="sbmvgo">Přesunout na konec dne</button>'+(r.sbFrom?'<button class="btn" data-act="sbmvback">Vrátit na původní den</button>':'')+'<button class="btn" data-act="sbmv">Zrušit</button></div>';})():'')+
    '<div class="sbctop">'+(scn?'':r.sbImg?'<img class="sbcimg" src="'+esc(r.sbImg)+'" alt="">':'<div class="sbcimg noimg">bez obrázku</div>')+
    (ed&&s.fe?sbFeHTML(r,o,all,ie,dn):'<div class="bkgrid sbcg'+(ed?' sbfecan':'')+'"'+(ed?' data-act="sbfe" title="Klepni pro úpravu"':'')+'>'+cell("Motiv",r.motif,"w3")+cell("Lokace",rowLoc(r)||(function(){var bs=brkBase(r.scene)||{};return (bs.lok||[]).join(" ").replace(/https?:\/\/\S+/,"").trim();})(),"w3")+(scn?cell("Obraz",r.scene,"")+cell("Strany",r.len,"hl"):cell("Záběr",r.scene+"/"+r.sbNo,"")+cell("Typ záběru",r.sbType,"hl"))+cell("Int / Ext",ie,"")+cell("Denní doba",dn,"")+cell("Čas",r.from?(r.from+(r.to?"–"+r.to:"")):"","")+cell("Délka",spanMin(r.from,r.to)!=null?fmtDur(spanMin(r.from,r.to)):"","")+
      '<div class="bkc w6 bkdej"><small>Popis děje'+(ed?' <span class="sbfehint">✎ klepni pro úpravu</span>':'')+'</small><p>'+esc((scn?rowDesc(r):r.desc)||"–")+'</p></div></div>')+'</div>'+
    '<div class="bkgrid b2">'+castCell+listCell("stunts","Kaskadéři / dubléři")+listCell("cars","Auta")+listCell("tech","Technika")+'</div>'+
    '<div class="bkpanels">'+shown.map(function(k){var L=cur(k);return '<div class="bkpanel"><div class="bkph"><i style="background:#8C969E"></i>'+esc(sbCatName(k))+' <span>'+L.length+'</span><span class="bksp"></span>'+plus(k)+'</div><div class="bkitems sbcell">'+(L.length?itemsHTML(k,L,false):'<div class="bkit mut">'+(ed?'Klepni na + a přidej':'Nic')+'</div>')+(E===k?editor(k):'')+'</div></div>';}).join("")+
      '<div class="bkpanel"><div class="bkph"><i style="background:#BBBBBB"></i>Poznámka<span class="bksp"></span></div><div class="bkitems">'+(ed?'<textarea class="sbpknote" rows="2" placeholder="'+esc(!all&&o.sc.def&&o.sc.def.note||(scn||all?"Poznámka k obrazu":"Poznámka k záběru"))+'">'+esc(nt)+'</textarea>':'<div class="bkit">'+esc(nt||"–")+'</div>')+'</div></div></div>'+
    (ed?'<div class="bktabs">'+tabs.map(function(k){return '<button class="bktab" style="--bc:#8C969E" data-act="sbcopen" data-k="'+esc(k)+'">'+esc(sbCatName(k))+'</button>';}).join("")+'<button class="bktab add" data-act="sbcatnew">+ Další</button></div>':'')+'</div>';
  setTimeout(function(){sbCardPos();var q=document.querySelector(".sbpopq");if(q)sbPopFilter(q);},0);
  return '<div class="sbcveil"><div class="sheet wide bksheet sbcsheet" role="dialog" aria-modal="true">'+b+'</div></div>';}
/* diagnostika: chybu ukázat na obrazovce, ať ji jde nahlásit */
window.addEventListener("error",function(e){try{toast("Chyba: "+((e&&e.message)||"?")+(e&&e.lineno?" (ř. "+e.lineno+")":""));}catch(_){}});
/* ---------- výběr řádku: 1. klepnutí zvýrazní (+ poznámka před/za), 2. klepnutí otevře složku ---------- */
/* ---------- přesun záběru / obrazu: jiný den nebo „nezařazené“ ---------- */
var SB_UN=[];
function sbMvKey(r){return /^mv~/.test(r.id)?r.id.slice(3):(r.sbShot||"row:"+r.id);}
function sbSelIds(){var m=(ui.sbMulti||[]).filter(function(i){return rowById(i);});return m.length?m:(ui.sbSel&&rowById(ui.sbSel)?[ui.sbSel]:[]);}
function sbToggleSel(id){var m=(ui.sbMulti||[]).slice();if(!m.length&&ui.sbSel&&ui.sbSel!==id)m=[ui.sbSel];var i=m.indexOf(id);if(i>=0)m.splice(i,1);else m.push(id);
  ui.sbMulti=m.length>1?m:[];ui.sbSel=m.length?(i>=0?m[m.length-1]:id):null;ui.sbMenu=null;sbSelPaint();sbMenuPaint();}
function sbMoveRows(ids,tgt){ids=[].concat(ids);var d=day(),L=[],seen={};ids.forEach(function(id){var x=rowById(id);if(!x)return;var r=x.r,G=[r];
    if(ui.sbClassic&&r.sbShot){var base=r.id.split("~")[0];G=d.rows.filter(function(q){return q.sbShot&&q.id.split("~")[0]===base;});}
    G.forEach(function(q){if(!seen[q.id]){seen[q.id]=1;L.push(q);}});});
  if(!L.length)return;var r=L[0],D=sbData();D.moves=D.moves||{};var nm=L.length>1?L.length+" položek":(r.sbNo&&!ui.sbClassic?"Záběr ":"Obraz ")+r.scene+(r.sbNo&&!ui.sbClassic?"/"+r.sbNo:"");
  L.forEach(function(q){var k=sbMvKey(q),orig=q.sbFrom&&q.sbFrom.day;if(!tgt||tgt===orig||(!q.sbFrom&&tgt===d.id))sbMvDel(D,k);else D.moves[k]={day:tgt,at:Date.now()};});
  ui.sbSel=null;ui.sbMulti=[];ui.sbMenu=null;var td=S.days.filter(function(q){return q.id===tgt;})[0];sbRefresh();
  toast(nm+(tgt==="__none"?" přesunut do nezařazených (Plán → Storyboardy)":tgt?" přesunut na "+(td?(td.label||"")+" "+(td.date?fmtDate(td.date):""):"jiný den"):" vrácen na původní den"));}
function sbUnBack(key,tgt){var D=sbData();D.moves=D.moves||{};var u=SB_UN.filter(function(q){return q.sbKey===key;})[0];if(!tgt||(u&&u.sbFrom&&tgt===u.sbFrom.day))sbMvDel(D,key);else D.moves[key]={day:tgt,at:Date.now()};sbRefresh();toast("Zařazeno");}
/* kontextová nabídka (pravé tlačítko / dlouhý stisk) nad OZNAČENÝM řádkem */
function sbMenuHTML(){var m=ui.sbMenu,x=m&&rowById(m.id);if(!x)return "";var r=x.r,nm=r.scene+(r.sbNo&&!ui.sbClassic?"/"+r.sbNo:""),b,SI=m.multi?sbSelIds():[m.id];
  if(m.multi)nm=SI.length+" vybraných";
  if(m.days){var DS=S.days.slice().sort(function(a2,b2){return (a2.date||"9")<(b2.date||"9")?-1:1;}),cur=day().id;
    b='<div class="sbcmh"><button class="sbcmi" data-act="sbcmback2">‹ Zpět</button><b>Přesunout '+esc(nm)+' na den</b></div><div class="sbcml">'+DS.map(function(q){return '<button class="sbcmi'+(q.id===cur?' dis':'')+'" data-act="sbcmgo" data-v="'+esc(q.id)+'"'+(q.id===cur?' disabled':'')+'><b>'+esc(q.label||"")+'</b> '+esc(q.date?fmtDate(q.date):"")+(q.id===cur?' (teď)':'')+'</button>';}).join("")+'</div>';}
  else if(m.multi&&m.add){var CK=[["cast","Herci"]].concat(SB_CK).concat((sbData().custom||[]).map(function(u){return [u.id,u.name];}));
    if(!m.add.k)b='<div class="sbcmh"><button class="sbcmi" data-act="sbcmaddx">‹ Zpět</button><b>Přidat do '+esc(nm)+' – kategorie</b></div>'+CK.map(function(c){return '<button class="sbcmi" data-act="sbcmaddk" data-v="'+esc(c[0])+'">'+esc(c[0]==="cast"?"Herci":c[1])+' ›</button>';}).join("");
    else{var k=m.add.k,L=k==="cast"?sbAllRoles():sbCatItems(k).slice();
      b='<div class="sbcmh"><button class="sbcmi" data-act="sbcmaddk" data-v="">‹ Zpět</button><b>'+esc(k==="cast"?"Herci":sbCatName(k))+' → '+esc(nm)+'</b></div><input id="sbcmq" class="sbcmq" placeholder="Hledat nebo dopsat novou…" autocomplete="off">'+
        '<div class="sbcml">'+L.map(function(v){return '<button class="sbcmi sbcmit" data-act="sbcmaddgo" data-v="'+esc(v)+'">'+esc(v)+'</button>';}).join("")+'</div><button class="sbcmi sbcmnew" data-act="sbcmaddgo" data-new="1" hidden></button>';}}
  else if(m.multi)b='<div class="sbcmh"><b>'+esc(nm)+'</b> <span>('+esc(SI.map(function(i){var q=rowById(i).r;return q.scene+(q.sbNo&&!ui.sbClassic?"/"+q.sbNo:"");}).join(", "))+')</span></div>'+
    (canEdit?(ui.sbClassic?'':(function(){var gs=SI.map(function(i){return sbSimOf(rowById(i).r);}),same=gs[0]&&gs.every(function(g){return g===gs[0];});
      return (same?'<button class="sbcmi" data-act="sbsimx">✕ Zrušit točení současně</button>':'<button class="sbcmi sbcmsim" data-act="sbsim">⇉ Točit současně</button>')+(gs.some(Boolean)&&!same?'<button class="sbcmi" data-act="sbsimx">Vyjmout z točení současně</button>':'')+'<hr>';})())+'<button class="sbcmi" data-act="sbcmadd">+ Přidat do všech (herec, auto, technika…) ›</button><hr><button class="sbcmi" data-act="sbcmdays">Přesunout na jiný natáčecí den ›</button><button class="sbcmi" data-act="sbcmgo" data-v="__none">Přesunout do nezařazených</button>'+(SI.some(function(i){return rowById(i).r.sbFrom;})?'<button class="sbcmi" data-act="sbcmgo" data-v="">Vrátit na původní den</button>':'')+'<hr>':'')+'<button class="sbcmi" data-act="sbselx">Zrušit výběr</button>';
  else b='<div class="sbcmh"><b>'+esc(nm)+'</b></div>'+(canEdit?'<button class="sbcmi" data-act="sbselnote" data-v="pre">+ Poznámka před</button><button class="sbcmi" data-act="sbselnote" data-v="post">+ Poznámka za</button><hr>':'')+
    '<button class="sbcmi" data-act="sbselopen">Otevřít složku '+(r.sbShot&&!ui.sbClassic?'záběru':'obrazu')+'</button>'+(canEdit&&!ui.sbClassic&&sbSimOf(r)?'<button class="sbcmi" data-act="sbsimx">Vyjmout z točení současně</button>':'')+
    (canEdit?'<hr><button class="sbcmi" data-act="sbcmdays">Přesunout na jiný natáčecí den ›</button><button class="sbcmi" data-act="sbcmgo" data-v="__none">Přesunout do nezařazených</button>'+(r.sbFrom?'<button class="sbcmi" data-act="sbcmgo" data-v="">Vrátit na původní den</button>':''):'');
  return '<div class="sbcmveil" data-act="sbcmx"></div><div class="sbcm" style="left:'+Math.round(m.x)+'px;top:'+Math.round(m.y)+'px">'+b+'</div>';}
function sbMenuPaint(){var o=document.getElementById("sbcmbox");if(!ui.sbMenu){if(o)o.remove();return;}if(!o){o=document.createElement("div");o.id="sbcmbox";document.body.appendChild(o);}o.innerHTML=sbMenuHTML();
  var m=o.querySelector(".sbcm");if(m){var rc=m.getBoundingClientRect(),W=window.innerWidth,H=window.innerHeight;if(rc.right>W-8)m.style.left=Math.max(8,W-rc.width-8)+"px";if(rc.bottom>H-8)m.style.top=Math.max(8,H-rc.height-8)+"px";}}
function sbAddToMany(ids,k,v){v=String(v||"").trim();if(!v)return;var n=0,done={};
  ids.forEach(function(id){var x=rowById(id);if(!x)return;var r=x.r;if(!r.sbShot)sbSceneEnsure(r);var o=sbShotByRow(r);if(!o)return;var all=!o.sh||!!ui.sbClassic,t=all?(o.sc.def=o.sc.def||{}):o.sh,key=all?"sc:"+o.k:"sh:"+o.sh.id;if(done[key])return;done[key]=1;
    if(k==="cast"){var cur=(t.cast||(all?sbSceneRoles(o.k):((o.sc.def&&o.sc.def.cast)?o.sc.def.cast:sbSceneRoles(o.k)))).slice();if(!cur.some(function(q){return sbRoleKey(q)===sbRoleKey(v);}))cur.push(v);t.cast=cur;}
    else{var c=all?sbSplit(sbGetF(t,k)):sbEff(o.sc,o.sh,k);if(c.indexOf(v)<0)c.push(v);sbSetF(t,k,c.join(", "));}n++;});
  if(k!=="cast"){var C=sbCats();if(C[k]){if(C[k].indexOf(v)<0)C[k].push(v);}else{var u=(sbData().custom||[]).filter(function(q){return q.id===k;})[0];if(u&&u.items.indexOf(v)<0)u.items.push(v);}}
  ui.sbMenu=null;sbMenuPaint();sbRefresh();sbSelPaint();toast("„"+v+"“ přidáno do "+n+(n===1?" položky":n<5?" položek":" položek"));}
document.addEventListener("input",function(e){var q=e.target;if(!q||q.id!=="sbcmq")return;var f=fold(q.value.trim()),any=false,ex=false;[].forEach.call(document.querySelectorAll("#sbcmbox .sbcmit"),function(b){var t=b.getAttribute("data-v"),ok=!f||fold(t).indexOf(f)>=0;b.hidden=!ok;if(ok)any=true;if(fold(t)===f)ex=true;});
  var nb=document.querySelector("#sbcmbox .sbcmnew");if(nb){nb.hidden=!f||ex;nb.setAttribute("data-v",q.value.trim());nb.textContent="+ Přidat nové: „"+q.value.trim()+"“";}});
document.addEventListener("keydown",function(e){if(e.key!=="Enter"||!e.target||e.target.id!=="sbcmq")return;var b=[].filter.call(document.querySelectorAll("#sbcmbox .sbcmit,#sbcmbox .sbcmnew"),function(x){return !x.hidden;})[0];if(b)b.click();});
function sbMenuOpen(id,x,y){var SI=sbSelIds();ui.sbMenu={id:id,x:x,y:y,multi:SI.length>1&&SI.indexOf(id)>=0};sbMenuPaint();}
var sbCtrlDown=false;document.addEventListener("mousedown",function(e){sbCtrlDown=e.button===0&&e.ctrlKey;},true);
document.addEventListener("contextmenu",function(e){var t=e.target;if(!t||!t.closest||t.closest(".veil,.sbcveil,.sheet,#sbcmbox"))return;var li=t.closest("li.row.shot");if(!li)return;var id=li.getAttribute("data-id");if(!id||!rowById(id))return;
  e.preventDefault();if(sbCtrlDown){sbCtrlDown=false;sbToggleSel(id);return;}if(sbSelIds().indexOf(id)>=0&&sbSelIds().length>1){sbMenuOpen(id,e.clientX,e.clientY);return;}if(ui.sbSel!==id){ui.sbMulti=[];ui.sbSel=id;ui.sbMenu=null;sbSelPaint();sbMenuPaint();return;}sbMenuOpen(id,e.clientX,e.clientY);},true);
(function(){var T=null,sx=0,sy=0;document.addEventListener("pointerdown",function(e){if(e.pointerType==="mouse")return;var t=e.target,li=t&&t.closest&&t.closest("li.row.shot");if(!li||t.closest("[data-handle],.handle,button,input,.sbselbar"))return;var id=li.getAttribute("data-id");if(id!==ui.sbSel)return;sx=e.clientX;sy=e.clientY;clearTimeout(T);
    T=setTimeout(function(){T=null;window.__sbLP=Date.now();sbMenuOpen(id,sx,sy);},600);},true);
  document.addEventListener("pointermove",function(e){if(T&&(Math.abs(e.clientX-sx)>10||Math.abs(e.clientY-sy)>10)){clearTimeout(T);T=null;}},true);
  document.addEventListener("pointerup",function(){if(T){clearTimeout(T);T=null;}},true);})();
/* ---------- přetažení označených záběrů / obrazů myší (seskupí se a vloží na místo puštění) ---------- */
function sbDropMove(ids,tgt){var d=day(),R=d.rows,set={},grp=function(id){var x=rowById(id);if(!x)return [];var r=x.r;if(ui.sbClassic&&r.sbShot){var b=r.id.split("~")[0];return R.filter(function(q){return q.sbShot&&q.id.split("~")[0]===b;});}return [r];};
  ids.forEach(function(id){grp(id).forEach(function(q){set[q.id]=1;});});
  var M=R.filter(function(q){return set[q.id];});if(!M.length)return;var tr=tgt.after?(ui.sbClassic?sbGroupLast(tgt.id):tgt.id):tgt.id;if(set[tr])return;
  var i0=R.indexOf(M[0]),rest=R.filter(function(q){return !set[q.id];}),ti=rest.map(function(q){return q.id;}).indexOf(tr);if(ti<0)return;var at=ti+(tgt.after?1:0);
  Array.prototype.splice.apply(rest,[at,0].concat(M));d.rows.length=0;rest.forEach(function(q){d.rows.push(q);});var from=Math.max(0,Math.min(i0,at));
  retimeFrom(d,from);changed();setTimeout(function(){M.forEach(function(q){var li=document.querySelector('li.row[data-id="'+q.id+'"]');if(li){li.classList.add("flash");setTimeout(function(){li.classList.remove("flash");},700);}});},30);
  toast(M.length>1?"Přesunuto "+M.length+" položek":"Přesunuto");}
(function(){var D=null,ind=null;
  function stop(){if(ind){ind.remove();ind=null;}document.body.classList.remove("sbdragging");[].forEach.call(document.querySelectorAll("li.row.sbdrag"),function(e){e.classList.remove("sbdrag");});D=null;}
  document.addEventListener("mousedown",function(e){if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||!canEdit||ui.sheet)return;var t=e.target,li=t&&t.closest&&t.closest("li.row.shot");
    if(!li||t.closest(".veil,.sbcveil,.sheet,#sbcmbox,button,input,select,textarea,a,[data-handle],.handle,.mv,.state"))return;var id=li.getAttribute("data-id"),SI=sbSelIds();if(SI.indexOf(id)<0)return;
    D={sx:e.clientX,sy:e.clientY,on:false,ids:SI,tgt:null};},true);
  document.addEventListener("mousemove",function(e){if(!D)return;if(!D.on){if(Math.abs(e.clientY-D.sy)<6)return;D.on=true;document.body.classList.add("sbdragging");
      var set={};D.ids.forEach(function(i){set[i]=1;});[].forEach.call(document.querySelectorAll("li.row[data-id]"),function(x){if(set[x.getAttribute("data-id")])x.classList.add("sbdrag");});
      ind=document.createElement("div");ind.id="sbdropline";ind.innerHTML='<span>'+D.ids.length+(D.ids.length>1?' položky':' položka')+'</span>';document.body.appendChild(ind);try{window.getSelection().removeAllRanges();}catch(_){}}
    e.preventDefault();var H=window.innerHeight;if(e.clientY<90)window.scrollBy(0,-18);else if(e.clientY>H-50)window.scrollBy(0,18);
    var el=document.elementFromPoint(e.clientX,e.clientY),li=el&&el.closest&&el.closest("li.row[data-id]");if(!li||li.closest(".veil,.sbcveil")){return;}
    var rc=li.getBoundingClientRect(),after=e.clientY>rc.top+rc.height/2;D.tgt={id:li.getAttribute("data-id"),after:after};
    ind.style.left=rc.left+"px";ind.style.width=rc.width+"px";ind.style.top=Math.round((after?rc.bottom:rc.top)-2)+"px";},true);
  document.addEventListener("mouseup",function(e){if(!D)return;var d0=D;var on=d0.on;stop();if(on){window.__sbLP=Date.now();if(d0.tgt)sbDropMove(d0.ids,d0.tgt);}},true);
  window.addEventListener("blur",stop);document.addEventListener("keydown",function(e){if(e.key==="Escape"&&D)stop();});})();
/* ---------- točeno současně: skupina záběrů se stejným časem, spojená svislou čarou ---------- */
function sbSims(){var D=sbData();return D.sim||(D.sim=[]);}
function sbSimMap(){var m={};sbSims().forEach(function(g){(g.keys||[]).forEach(function(k){m[k]=g;});});return m;}
function sbSimOf(r){return r&&r.type==="shot"?sbSimMap()[sbMvKey(r)]||null:null;}
function sbSimAlign(d){var G=sbSimMap();if(!d||!d.rows)return;for(var j=0;j<d.rows.length;j++){var r=d.rows[j],g=r.type==="shot"&&G[sbMvKey(r)];if(!g)continue;var run=[r];
    while(j+1<d.rows.length&&d.rows[j+1].type==="shot"&&G[sbMvKey(d.rows[j+1])]===g)run.push(d.rows[++j]);if(run.length<2)continue;var st=toMin(run[0].from);if(st==null)continue;
    var L=Math.max.apply(null,run.map(function(q){var v=g.len&&g.len[sbMvKey(q)];return v!=null?v:rowLen(q);}))||0,ch=false;
    run.forEach(function(q){var f=hm(st),t=hm(st+L);if(q.from!==f||q.to!==t)ch=true;q.from=f;q.to=t;});if(ch&&j+1<d.rows.length)_sbRt(d,j+1);}}
var _sbRt=retimeFrom;retimeFrom=function(d,i){_sbRt(d,i);try{sbSimAlign(d);}catch(e){console.warn(e);}};
function sbSimRows(ids){var d=day(),R=d.rows,set={};ids.forEach(function(id){var x=rowById(id);if(!x)return;var r=x.r;
    if(ui.sbClassic&&r.sbShot){var b=r.id.split("~")[0];R.forEach(function(q){if(q.sbShot&&q.id.split("~")[0]===b)set[q.id]=1;});}else if(r.type==="shot")set[r.id]=1;});
  return R.filter(function(q){return set[q.id];});}
function sbSimMake(ids){var d=day(),M=sbSimRows(ids);if(M.length<2){toast("Označ aspoň dva záběry");return;}var keys=M.map(sbMvKey),len={};M.forEach(function(q){len[sbMvKey(q)]=rowLen(q);});
  var GG=sbSims();GG.forEach(function(g){var b0=g.keys.length;g.keys=g.keys.filter(function(k){return keys.indexOf(k)<0;});if(g.keys.length!==b0)g.at=Date.now();});sbSimPrune(GG);
  sbData().sim.push({id:uid(),keys:keys,len:len,at:Date.now()});
  var set={};M.forEach(function(q){set[q.id]=1;});var i0=d.rows.indexOf(M[0]),rest=d.rows.filter(function(q){return q===M[0]||!set[q.id];}),at=rest.indexOf(M[0]);
  Array.prototype.splice.apply(rest,[at+1,0].concat(M.slice(1)));d.rows.length=0;rest.forEach(function(q){d.rows.push(q);});
  retimeFrom(d,Math.max(0,i0));ui.sbMulti=[];ui.sbSel=null;ui.sbMenu=null;changed();sbMenuPaint();toast("Točeno současně: "+M.length+" záběry");}
function sbSimBreak(ids){var M=sbSimRows(ids),keys=M.map(sbMvKey),d=day(),i0=d.rows.length;M.forEach(function(q){i0=Math.min(i0,d.rows.indexOf(q));});
  var GG=sbSims(),gone=[];GG.forEach(function(g){var before=g.keys.length;g.keys=g.keys.filter(function(k){return keys.indexOf(k)<0;});if(g.keys.length!==before){gone.push(g);g.at=Date.now();}});
  sbSimPrune(GG);
  /* vyjmuté záběry dostanou zpět svou původní délku */
  M.forEach(function(q){var g=gone.filter(function(x){return x.len&&x.len[sbMvKey(q)]!=null;})[0];if(g&&q.from){q.to=hm(toMin(q.from)+g.len[sbMvKey(q)]);}});
  /* vyjmuté záběry přesunout za zbytek skupiny, ať zbytek zůstane pohromadě */
  gone.forEach(function(g){if(g.keys.length<2)return;var mine=M.filter(function(q){return g.len&&g.len[sbMvKey(q)]!=null;});if(!mine.length)return;
    var R2=d.rows.filter(function(q){return mine.indexOf(q)<0;}),last=-1;R2.forEach(function(q,ix){if(g.keys.indexOf(sbMvKey(q))>=0)last=ix;});if(last<0)return;
    Array.prototype.splice.apply(R2,[last+1,0].concat(mine));d.rows.length=0;R2.forEach(function(q){d.rows.push(q);});});
  retimeFrom(d,Math.max(0,i0));ui.sbMulti=[];ui.sbMenu=null;changed();sbMenuPaint();toast("Současné točení zrušeno");}
/* obnova skupin „točeno současně“ ze zálohy: doplní chybějící, členy v jednom dni dá k sobě a srovná časy */
function sbSimRestore(L,label){var D=sbData(),have={},used={};(D.sim||[]).forEach(function(g){have[g.id]=1;g.keys.forEach(function(k){used[k]=1;});});
  var all={};S.days.forEach(function(d){d.rows.forEach(function(r){if(r.type==="shot")all[sbMvKey(r)]=1;});});
  var add=L.filter(function(g){return g&&g.id&&!have[g.id]&&g.keys&&g.keys.filter(function(k){return all[k]&&!used[k];}).length>1;});
  if(!add.length){toast("Vše ze zálohy už je v plánu (nebo záběry v plánu nejsou)");return;}
  if(!window.confirm("Doplnit ze zálohy "+label+" "+add.length+" skupin „točeno současně“? Záběry každé skupiny se dají k sobě a dostanou společný čas."))return;
  D.simDel=D.simDel||{};add.forEach(function(g){var c=JSON.parse(JSON.stringify(g));c.keys=c.keys.filter(function(k){return all[k]&&!used[k];});c.at=Date.now();delete D.simDel[c.id];(D.sim=D.sim||[]).push(c);});
  var n=sbSimGather();ui.sheet=null;changed();sbRefresh();toast("Obnoveno "+add.length+" skupin točeno současně"+(n?" ("+n+" dnů srovnáno)":""));}
function sbSimGather(){var G=sbSimMap(),nd=0;S.days.forEach(function(d){var seen={},ch=false,lo=1e9;for(var i=0;i<d.rows.length;i++){var g=d.rows[i].type==="shot"&&G[sbMvKey(d.rows[i])];if(!g||seen[g.id])continue;seen[g.id]=1;
    var M=d.rows.filter(function(q){return q.type==="shot"&&G[sbMvKey(q)]===g;});if(M.length<2)continue;var first=d.rows.indexOf(M[0]),contig=M.every(function(q,j){return d.rows.indexOf(q)===first+j;});if(contig)continue;lo=Math.min(lo,first);
    var rest=d.rows.filter(function(q){return M.indexOf(q)<0||q===M[0];}),at=rest.indexOf(M[0]);Array.prototype.splice.apply(rest,[at+1,0].concat(M.slice(1)));d.rows.length=0;rest.forEach(function(q){d.rows.push(q);});ch=true;}
    if(ch){nd++;retimeFrom(d,lo);}else sbSimAlign(d);});return nd;}
function sbSimPaint(){[].forEach.call(document.querySelectorAll(".sbsimbar,.sbsimtime,.sbsimedge"),function(e){e.remove();});[].forEach.call(document.querySelectorAll("li.row.sbsim"),function(e){e.classList.remove("sbsim","sbsimhid","sbsimtop","sbsimf","sbsiml");});
  if(ui.sbClassic)return;/* v zobrazení po obrazech se „točeno současně“ neukazuje */
  var G=sbSimMap();if(!Object.keys(G).length)return;var lis=[].filter.call(document.querySelectorAll("li.row[data-id]"),function(e){return !e.closest(".veil,.sbcveil");});
  var alt=0,prevEnd=-2;for(var j=0;j<lis.length;j++){var x=rowById(lis[j].getAttribute("data-id")),g=x&&sbSimOf(x.r);if(!g)continue;var run=[lis[j]],j0=j;
    while(j+1<lis.length){var y=rowById(lis[j+1].getAttribute("data-id"));if(y&&sbSimOf(y.r)===g){run.push(lis[++j]);}else break;}
    if(run.length<2)continue;run.forEach(function(e){e.classList.add("sbsim");});run[0].classList.add("sbsimf");run[run.length-1].classList.add("sbsiml");var ul=run[0].parentNode;if(getComputedStyle(ul).position==="static")ul.style.position="relative";
    var top=run[0].offsetTop,bot=run[run.length-1].offsetTop+run[run.length-1].offsetHeight,bar=document.createElement("div");alt=(j0===prevEnd+1)?1-alt:0;prevEnd=j;bar.className="sbsimbar"+(alt?" alt":"");
    bar.style.top=top+"px";bar.style.height=(bot-top)+"px";bar.style.left=(run[0].offsetLeft)+"px";bar.innerHTML='<span>TOČENO SOUČASNĚ</span>';ul.appendChild(bar);[top,bot].forEach(function(yy,ii){var ed=document.createElement("div");ed.className="sbsimedge";ed.style.top=(yy-(ii?2:1))+"px";ed.style.left=run[0].offsetLeft+"px";ed.style.width=run[0].offsetWidth+"px";ul.appendChild(ed);});sbSimTime(run,bot-top);}}
/* společný první sloupec skupiny: jeden čas, délka a INT/EXT · denní doba (různé hodnoty se spojí, např. EXT+INT/DEN) */
function sbSimTime(run,H){var li0=run[0],t0=li0.querySelector(".time");if(!t0)return;var R=run.map(function(e){var x=rowById(e.getAttribute("data-id"));return x&&x.r;}).filter(Boolean);if(!R.length)return;
  var f=R[0].from,te=R.reduce(function(m,r){return (r.to&&(!m||toMin(r.to)>toMin(m)))?r.to:m;},"");
  var ies=[],dns=[];R.forEach(function(r){var t=String(r.tod||"").trim();if(!t)return;var p=t.split("/"),ie=p.length>1?p[0].trim():"",dn=(p.length>1?p.slice(1).join("/"):p[0]).trim();if(ie&&ies.indexOf(ie)<0)ies.push(ie);if(dn&&dns.indexOf(dn)<0)dns.push(dn);});
  var tod=(ies.length?ies.join("+")+"/":"")+dns.join("+");
  /* telefon na výšku: čas je vedle čísla záběru, ne v levém sloupci – společný čas se vypíše přímo do řádků, nic se nepřekrývá */
  if(window.innerWidth<760){run.forEach(function(e){var t=e.querySelector(".time");if(!t)return;var a=t.querySelector("span"),b=t.querySelector(".dur"),c=t.querySelector(".sbtod");if(a&&f)a.textContent=f+"–"+(te||"");if(b&&f&&te)b.textContent=fmtDur(spanMin(f,te));if(c&&tod)c.textContent=tod;});return;}
  var ov=t0.cloneNode(true);ov.classList.add("sbsimtime");ov.removeAttribute("data-act");ov.removeAttribute("data-id");
  var sp=ov.querySelector("span");if(sp&&f)sp.textContent=f+"–"+(te||"");var du=ov.querySelector(".dur");if(du&&f&&te)du.textContent=fmtDur(spanMin(f,te));
  var ch=ov.querySelector(".sbtod");if(ch&&tod)ch.textContent=tod;
  ov.style.top="0px";ov.style.left=t0.offsetLeft+"px";ov.style.width=t0.offsetWidth+"px";ov.style.height=H+"px";
  run.forEach(function(e){e.classList.add("sbsimhid");});li0.classList.add("sbsimtop");li0.appendChild(ov);}
var sbSimT=null;function sbSimSoon(){clearTimeout(sbSimT);sbSimT=setTimeout(function(){try{sbSimPaint();}catch(_){}},120);}
window.addEventListener("resize",sbSimSoon);window.addEventListener("orientationchange",function(){setTimeout(function(){if(!ui.sheet&&!ui.drag)render();},250);});
document.addEventListener("load",function(e){var t=e.target;if(t&&t.tagName==="IMG"&&t.closest&&t.closest(".sbimg")&&document.querySelector(".sbsimbar"))sbSimSoon();},true);
try{document.fonts&&document.fonts.ready.then(sbSimSoon);}catch(_){}
/* šipky ▲▼ na jednom z označených řádků posunou všechny označené o jedno místo (pořadí mezi nimi zůstane) */
function sbMultiStep(a,ids){var d=day(),R=d.rows,set={};sbSimRows(ids).forEach(function(q){set[q.id]=1;});ids.forEach(function(id){var x=rowById(id);if(x)set[x.r.id]=1;});
  var idx=[];R.forEach(function(q,i){if(set[q.id])idx.push(i);});if(!idx.length)return;var lo=idx[0];
  if(a==="mvup"){if(idx[0]===0){toast("Už je to úplně nahoře");return;}for(var i=0;i<R.length;i++){if(set[R[i].id]&&i>0&&!set[R[i-1].id]){var t=R[i-1];R[i-1]=R[i];R[i]=t;}}lo=Math.max(0,idx[0]-1);}
  else{if(idx[idx.length-1]===R.length-1){toast("Už je to úplně dole");return;}for(var j=R.length-1;j>=0;j--){if(set[R[j].id]&&j<R.length-1&&!set[R[j+1].id]){var t2=R[j+1];R[j+1]=R[j];R[j]=t2;}}}
  retimeFrom(d,lo);changed();setTimeout(function(){[].forEach.call(document.querySelectorAll("li.row[data-id]"),function(li){if(set[li.getAttribute("data-id")]){li.classList.add("flash");setTimeout(function(){li.classList.remove("flash");},500);}});},30);}
/* ---------- upozornění ve Storyboardu ----------
   1) zařízení, které má upozornění zapnutá v Marice, je nezapíná podruhé (použije registraci Mariky)
   2) upozornění za obraz, ne za každý záběr: „Natáčí se“ u prvního záběru obrazu, „Natočeno“ po posledním */
pushRegP=function(){try{return navigator.serviceWorker.getRegistration("../").then(function(r){return (r&&r.scope&&!/\/storyboard\/?$/.test(r.scope))?r:navigator.serviceWorker.ready;},function(){return navigator.serviceWorker.ready;});}catch(_){return navigator.serviceWorker.ready;}};
(function(){var _ps=pushStatus;pushStatus=function(d,r,v){if(!r||!r.sbShot||!d||!d.rows)return _ps(d,r,v);
  var sib=d.rows.filter(function(q){return q.sbShot&&q.scene===r.scene;});
  if(v==="rolling"){if(sib.some(function(q){return q!==r&&(q.status==="rolling"||fin(q)||q.status==="partial");}))return;return _ps(d,r,v);}
  if(v==="done"||v==="partial"||v==="moved"){if(!sib.every(function(q){return fin(q)||q.status==="partial";}))return;
    var any=sib.some(function(q){return q.status==="partial"||q.status==="moved";});return _ps(d,r,sib.every(function(q){return q.status==="moved";})?"moved":any?"partial":"done");}
  return _ps(d,r,v);};})();
/* ---------- převzetí „Mých poznámek“ z Mariky (server + tento iPad) ---------- */
function sbMnImport(){if(!canEdit){toast("Jen pro editora");return;}if(!window.confirm("Převzít moje poznámky z aplikace Natáčení Marika? Poznámky v Marice zůstanou, do Storyboardu se zkopírují (novější verze vyhraje)."))return;
  toast("Přebírám poznámky z Mariky…");
  var srvP=(WEB&&SB)?SB.from("plan").select("id,json,saved_at").like("id","mynote:%").then(function(r){return r.error?[]:(r.data||[]).map(function(x){var n=typeof x.json==="string"?JSON.parse(x.json):x.json;if(n)n.at=+x.saved_at||n.at;return {k:x.id.slice(7),n:n};});},function(){return [];}):Promise.resolve([]);
  var locP=new Promise(function(ok){try{var q=indexedDB.open("nd-mynotes",1);q.onupgradeneeded=function(){q.result.createObjectStore("n");};q.onerror=function(){ok([]);};
    q.onsuccess=function(){var db=q.result,out=[];try{var c=db.transaction("n").objectStore("n").openCursor();c.onsuccess=function(){var cu=c.result;if(cu){out.push({k:cu.key,n:cu.value});cu.continue();}else{db.close();ok(out);}};c.onerror=function(){ok(out);};}catch(e){ok(out);}};}catch(e){ok([]);}});
  Promise.all([srvP,locP]).then(function(res){var M={};res[0].concat(res[1]).forEach(function(x){if(!x||!x.n||x.n.deleted)return;var o=M[x.k];if(!o||(+x.n.at||0)>(+o.at||0))M[x.k]=x.n;});
    var ks=Object.keys(M),added=0,kept=0;
    return Promise.all(ks.map(function(k){return mnGet(k).then(function(cur){if(cur&&(+cur.at||0)>=(+M[k].at||0)){kept++;return;}added++;MYN[k]=1;return mnPut(k,M[k]);});})).then(function(){
      mnSyncSoon();toast(ks.length?"Převzato "+added+" poznámek z Mariky"+(kept?" ("+kept+" už bylo ve Storyboardu novějších)":""):"V Marice nejsou žádné poznámky");if(ui.sheet&&ui.sheet.kind==="mylist")mnListOpen();else render();});
  }).catch(function(e){console.warn(e);toast("Poznámky se nepodařilo převzít");});}
function sbSceneEnsure(r){if(!r||r.type!=="shot"||sbSceneFor(r.scene))return;var D=sbData(),k=sbKeyFor(r.scene);if(!k)return;D.scenes[k]={shots:[],def:{cast:null,stunts:"",cars:"",tech:"",note:""},src:"",at:Date.now(),nosb:1};}
function sbOpenCard(id){var x=rowById(id);if(!x||x.r.type!=="shot")return;var r=x.r;if(canEdit){sbCats();if(!r.sbShot)sbSceneEnsure(r);}
  ui.sbSel=id;ui.sheet={kind:"sbpk",id:r.id,all:!r.sbShot||!!ui.sbClassic,ed:"",open:[]};render();}
function sbOpenMini(id,cat){var x=rowById(id);if(!x||x.r.type!=="shot")return;var r=x.r;if(canEdit){sbCats();if(!r.sbShot)sbSceneEnsure(r);}
  ui.sbSel=id;ui.sheet={kind:"sbpk",id:r.id,all:!r.sbShot||!!ui.sbClassic,ed:cat,open:[],mini:true};render();}
function sbMiniPos(){var m=document.querySelector(".sbmini"),s=ui.sheet;if(!m||!s)return;var a=null;
  [].forEach.call(document.querySelectorAll('li.row[data-id]'),function(e){if(!a&&e.getAttribute("data-id")===s.id)a=e;});
  var c=a&&(s.ed==="cast"?a.querySelector(".roles"):a.querySelector('[data-cat="'+s.ed+'"]'));var rc=(c||a)?(c||a).getBoundingClientRect():{left:100,bottom:200,top:200};
  var W=Math.min(250,window.innerWidth-16),H=window.innerHeight,left=Math.max(8,Math.min(rc.left,window.innerWidth-W-8));m.style.width=W+"px";m.style.left=left+"px";
  var below=H-rc.bottom-12,above=rc.top-12;if(below>=220||below>=above){m.style.top=Math.round(rc.bottom+4)+"px";m.style.bottom="";m.style.maxHeight=Math.min(340,Math.max(160,below))+"px";}else{m.style.top="";m.style.bottom=Math.round(H-rc.top+4)+"px";m.style.maxHeight=Math.min(340,Math.max(160,above))+"px";}}
window.addEventListener("resize",function(){sbMiniPos();});
function sbGroupLast(id){var d=day(),x=rowById(id);if(!x||!ui.sbClassic||!x.r.sbShot)return id;var base=id.split("~")[0],last=id;d.rows.forEach(function(q){if(q.sbShot&&q.id.split("~")[0]===base)last=q.id;});return last;}
function sbSelPaint(){var id=ui.sbSel;[].forEach.call(document.querySelectorAll(".sbselbar"),function(e){e.remove();});[].forEach.call(document.querySelectorAll("li.row.sbsel"),function(e){e.classList.remove("sbsel");});
  var SI=sbSelIds(),cn=document.getElementById("sbmcnt");if(SI.length>1&&!(ui.sheet&&!ui.sheet.mini)){var set={};SI.forEach(function(i){set[i]=1;});[].forEach.call(document.querySelectorAll('li.row[data-id]'),function(e){if(set[e.getAttribute("data-id")]&&!e.closest(".veil,.sbcveil"))e.classList.add("sbsel");});
    if(!cn){cn=document.createElement("div");cn.id="sbmcnt";document.body.appendChild(cn);}cn.innerHTML='<b>'+SI.length+' vybráno</b><span>pravým tlačítkem přesunout</span><button class="btn sm" data-act="sbselx">✕</button>';return;}
  if(cn)cn.remove();
  if(!id||(ui.sheet&&!ui.sheet.mini))return;var li=null;[].forEach.call(document.querySelectorAll('li.row[data-id]'),function(e){if(!li&&e.getAttribute("data-id")===id&&!e.closest(".veil,.sbcveil"))li=e;});if(!li){return;}
  li.classList.add("sbsel");var x=rowById(id),nm=x?(x.r.scene||"")+(x.r.sbNo&&!ui.sbClassic?"/"+x.r.sbNo:""):"";
  if(true)return;
  var bar=document.createElement("div");bar.className="sbselbar";
  bar.innerHTML='<span class="sbsn">'+esc(nm)+'</span>'+(canEdit?'<button class="btn sm" data-act="sbselnote" data-v="pre" title="Přidat poznámku před">+ před</button><button class="btn sm" data-act="sbselnote" data-v="post" title="Přidat poznámku za">+ za</button>':'')+'<button class="btn sm primary" data-act="sbselopen">Složka</button><button class="btn sm" data-act="sbselx" aria-label="Zrušit výběr">✕</button>';
  li.appendChild(bar);var ro=li.querySelector(".roles"),lr=li.getBoundingClientRect(),x0=ro?ro.getBoundingClientRect().left-lr.left:lr.width*0.45;
  bar.style.left=Math.max(4,Math.min(x0,lr.width-bar.offsetWidth-8))+"px";}
window.addEventListener("click",function(e){var t=e.target;if(!t||!t.closest)return;
  if(t.closest(".veil,.sbcveil,.sheet,.sbselbar,#sbcmbox"))return;if(window.__sbLP&&Date.now()-window.__sbLP<700){e.preventDefault();e.stopPropagation();return;}
  var li=t.closest("li.row");
  if(!li){if((ui.sbSel||(ui.sbMulti||[]).length)&&!t.closest("[data-act]")&&!t.closest("#sbmcnt")){ui.sbSel=null;ui.sbMulti=[];sbSelPaint();}return;}
  if(!li.classList.contains("shot"))return;
  if(t.closest("[data-handle],.handle,input,select,textarea,a,.mv,.stav,.tools,.docs"))return;
  var a=t.closest("[data-act]"),aa=a?a.getAttribute("data-act"):"";if(a&&["sbpk","edit","dej","sbview"].indexOf(aa)<0)return;
  var id=li.getAttribute("data-id");if(!id||!rowById(id))return;
  e.preventDefault();e.stopPropagation();
  if(e.shiftKey&&(ui.sbAnchor||ui.sbSel)){sbRangeSel(id);return;}
  if(e.ctrlKey||e.metaKey){sbToggleSel(id);ui.sbAnchor=id;return;}
  if((ui.sbMulti||[]).length){ui.sbMulti=[];ui.sbSel=id;sbSelPaint();return;}
  var cc=t.closest("[data-cat]"),cr=t.closest(".roles");if(canEdit&&(cc||cr)){sbOpenMini(id,cc?cc.getAttribute("data-cat"):"cast");return;}
  if(ui.sbSel===id){sbOpenCard(id);return;}
  ui.sbSel=id;ui.sbAnchor=id;sbSelPaint();},true);
/* Shift + klik: označí všechna pole mezi posledním označeným a tímto (nahoru i dolů) */
function sbRangeSel(id){var L=[].map.call(document.querySelectorAll("li.row.shot[data-id]"),function(e){return e.closest(".veil,.sbcveil")?null:e.getAttribute("data-id");}).filter(Boolean),
  a=L.indexOf(ui.sbAnchor||ui.sbSel),b=L.indexOf(id);if(a<0||b<0){ui.sbSel=id;ui.sbAnchor=id;ui.sbMulti=[];sbSelPaint();return;}
  var R=L.slice(Math.min(a,b),Math.max(a,b)+1),m=(ui.sbMulti||[]).slice();if(!m.length&&ui.sbSel)m=[ui.sbSel];R.forEach(function(x){if(m.indexOf(x)<0)m.push(x);});
  ui.sbMulti=m.length>1?m:[];ui.sbSel=id;ui.sbMenu=null;sbSelPaint();sbMenuPaint();}
document.addEventListener("mousedown",function(e){if(e.shiftKey&&e.target&&e.target.closest&&e.target.closest("li.row.shot")&&!e.target.closest("input,textarea,select"))e.preventDefault();},true);

/* úprava údajů záběru přímo ve složce záběru */
var SB_IE=["INT","EXT","I+E"],SB_DN=["DEN","RÁNO","PODVEČER","NOC"];
function sbFeHTML(r,o,all,ie,dn){var scn=!o.sh,sh=o.sh||{},def=o.sc.def||{},T=all?def:sh,lock=all&&!scn;
  var sel=function(id,L,v){var h='<select id="'+id+'"><option value="">—</option>';if(v&&L.indexOf(v)<0)h+='<option selected>'+esc(v)+'</option>';return h+L.map(function(x){return '<option'+(x===v?' selected':'')+'>'+esc(x)+'</option>';}).join("")+'</select>';};
  var inp=function(id,v,ph,ex){return '<input id="'+id+'" value="'+esc(v||"")+'"'+(ph?' placeholder="'+esc(ph)+'"':'')+(ex||"")+'>';};
  var len=spanMin(r.from,r.to);
  return '<div class="bkgrid sbcg sbfe">'+
    '<div class="bkc w3"><small>Motiv</small>'+inp("sbFMotif",T.motif!=null&&T.motif!==""?T.motif:r.motif,"")+'</div>'+
    '<div class="bkc w3"><small>Lokace</small>'+inp("sbFLoc",T.loc!=null&&T.loc!==""?T.loc:rowLoc(r),"")+'</div>'+
    (scn?'<div class="bkc"><small>Obraz</small><b>'+esc(r.scene||"")+'</b></div><div class="bkc hl"><small>Strany</small><b>'+esc(r.len||"–")+'</b></div>':
    '<div class="bkc"><small>Záběr</small><span class="sbfeno">'+inp("sbFScene",o.k,"obraz",' inputmode="numeric"'+(all?' disabled':''))+'<b>/</b>'+inp("sbFNo",sh.no,"č.",all?' disabled':'')+'</span></div>'+
    '<div class="bkc hl"><small>Typ záběru</small>'+inp("sbFType",sh.type,"WS, MS…",all?' disabled':' autocapitalize="characters"')+'</div>')+
    '<div class="bkc"><small>Int / Ext</small>'+sel("sbFIe",SB_IE,ie)+'</div>'+
    '<div class="bkc"><small>Denní doba</small>'+sel("sbFDn",SB_DN,dn)+'</div>'+
    '<div class="bkc"><small>Čas začátku</small><input id="sbFFrom" type="time" value="'+esc(r.from||"")+'"'+(lock?' disabled':'')+'></div>'+
    '<div class="bkc"><small>Délka (min)</small><input id="sbFLen" inputmode="numeric" value="'+(len!=null?len:"")+'"'+(lock?' disabled':'')+'></div>'+
    '<div class="bkc w6 bkdej"><small>Popis děje</small><textarea id="sbFDesc" rows="3"'+(lock?' disabled':'')+'>'+esc(scn?rowDesc(r):(sh.desc||""))+'</textarea></div>'+
    '<div class="bkc w6 sbfebar">'+(scn?'<span class="memo2">Prázdné pole = převezme se z plánu Mariky</span>':all?'<span class="memo2">Celý obraz: motiv, lokace a INT/EXT · denní doba platí pro všechny záběry obrazu</span>':'<span class="memo2">Prázdné motiv / lokace = převezme se z plánu Mariky</span>')+'<span class="bksp"></span><button class="btn" data-act="sbfecancel">Zrušit</button><button class="btn primary" data-act="sbfesave">Uložit</button></div></div>';}
function sbFeSave(){var s=ui.sheet,x=rowById(s.id);if(!x)return;var r=x.r,o=sbShotByRow(r);if(!o)return;var scn=!o.sh,all=!!s.all||scn,T=all?(o.sc.def=o.sc.def||{}):o.sh;
  var g=function(id){var e=document.getElementById(id);return e?e.value.trim():"";};
  var mo=g("sbFMotif"),lo=g("sbFLoc"),ie=g("sbFIe"),dn=g("sbFDn"),tod=ie&&dn?ie+"/"+dn:(ie||dn);
  T.motif=!mo?null:(mo!==r.motif?mo:(T.motif||null));
  T.loc=!lo?null:(lo!==rowLoc(r)?lo:(T.loc||null));
  if(tod!==String(r.tod||""))T.tod=tod||null;
  if(scn){var ds=g("sbFDesc");T.desc=!ds?null:(ds!==rowDesc(r)?ds:(T.desc||null));var d0=day(),i0=d0.rows.indexOf(r),f0=g("sbFFrom"),l0=parseInt(g("sbFLen"),10),c0=false;
    if(f0&&toMin(f0)!=null&&f0!==r.from){var LL=spanMin(r.from,r.to);r.from=f0;r.to=hm(toMin(f0)+(LL!=null?LL:15));c0=true;}
    if(l0>0&&r.from&&l0!==spanMin(r.from,r.to)){r.to=hm(toMin(r.from)+l0);c0=true;}
    if(c0&&i0>=0){retimeFrom(d0,i0+1);changed();}}
  if(!all){o.sh.type=g("sbFType");o.sh.desc=g("sbFDesc");var no=g("sbFNo")||o.sh.no;o.sh.no=no;
    var d=day(),i=d.rows.indexOf(r),f=g("sbFFrom"),ln=parseInt(g("sbFLen"),10),chg=false;
    if(f&&toMin(f)!=null&&f!==r.from){var L0=spanMin(r.from,r.to);r.from=f;r.to=hm(toMin(f)+(L0!=null?L0:15));chg=true;}
    if(ln>0&&r.from&&ln!==spanMin(r.from,r.to)){r.to=hm(toMin(r.from)+ln);chg=true;var gS=sbSimOf(r);if(gS){gS.len=gS.len||{};gS.keys.forEach(function(k){gS.len[k]=ln;});}}
    if(chg&&i>=0){retimeFrom(d,i+1);changed();}
    var tk=sbNorm(g("sbFScene"));if(tk&&tk!==o.k){var D=sbData(),sc=o.sc,sh=o.sh,ix=sc.shots.indexOf(sh);
      var tgt=D.scenes[tk]||(D.scenes[tk]={shots:[],def:{cast:null,stunts:"",cars:"",tech:"",note:""},src:"",at:Date.now()});
      sc.shots.splice(ix,1);Object.keys(sc.assign||{}).forEach(function(pk){sc.assign[pk]=sc.assign[pk].filter(function(id){return id!==sh.id;});});tgt.shots.push(sh);
      if(!sc.shots.length)sbDropScene(o.k);toast("Záběr přesunut do obrazu "+tk+" jako "+tk+"/"+sh.no);ui.sheet=null;sbRefresh();return;}}
  s.fe=false;sbRefresh();toast("Uloženo");}
function sbCardPos(){var sh=document.querySelector(".sbcsheet");if(!sh)return;var a=document.querySelector('[data-act="planmenu"]'),t=a?a.getBoundingClientRect().bottom+8:90;sh.style.setProperty("--sbtop",Math.max(0,Math.round(t))+"px");}
window.addEventListener("resize",sbCardPos);window.addEventListener("scroll",sbCardPos,{passive:true});

function sbDejHTML(r){return '<span class="dej dej-out sbdej">'+(r.sbType?'<b class="sbtyp3">'+esc(r.sbType)+'</b> ':'')+esc(r.desc||"")+'</span>';}

/* ---------- tisk / PDF storyboardu ---------- */
var SB_PRINTER='<svg viewBox="0 0 24 24" aria-hidden="true" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/><circle cx="17.5" cy="12" r=".6" fill="currentColor"/></svg>';
function sbPrintBtn(){return '<button class="sharebtn sbprintbtn" data-act="sbprint" aria-label="Tisk a PDF" title="Tisk a PDF">'+SB_PRINTER+'</button>';}
/* denní doba záběru (DEN / NOC / PODVEČER) jako bublina v barvě nastavené pro INT/EXT/denní dobu */
function sbTodWord(r){var t=String(r&&r.tod||"").trim();if(!t)return "";var w=t.split("/").pop().trim();return w||t;}
function sbTodCls(r){var t=String(r&&r.tod||"").trim();for(var i=0;i<TODS.length;i++)if(TODS[i][0]===t)return " sbt-"+TODS[i][1].slice(2);return "";}
function sbTodChip(r){var t=String(r&&r.tod||"").trim();if(!t)return "";var c="";for(var i=0;i<TODS.length;i++)if(TODS[i][0]===t)c=TODS[i][1];
  return '<span class="tod sbtod '+c+'">'+esc(t.replace(/\s*\/\s*/,"/"))+'</span>';}
function sbPrRows(d,s){var R=(u2Idx(d)>=0&&s.unit&&s.unit!=="all"?u2Rows(d,s.unit):d.rows).filter(function(r){return r.type==="shot"||r.type==="note";});if(s.mode==="sel")R=R.filter(function(r){return s.sel[r.id];});return R;}
function sbPrintSheetHTML(s){var DS=S.days.slice().sort(function(a,b){return (a.date||"9")<(b.date||"9")?-1:1;}),d=S.days.filter(function(x){return x.id===s.did;})[0]||day();
  var shots=d.rows.filter(function(r){return r.type==="shot";}),n=Object.keys(s.sel).filter(function(k){return s.sel[k];}).length;
  var b='<div class="mtop"><h2>Tisk a PDF</h2><select id="sbPrDay">'+DS.map(function(x){return '<option value="'+x.id+'"'+(x.id===d.id?' selected':'')+'>'+esc((x.label||"")+" – "+(x.date?fmtDate(x.date):""))+'</option>';}).join("")+'</select>'+
    '<span class="seg"><button class="btn sm'+(s.mode!=="sel"?' on':'')+'" data-act="sbprmode" data-v="day">Celý den</button><button class="btn sm'+(s.mode==="sel"?' on':'')+'" data-act="sbprmode" data-v="sel">Jen vybrané záběry'+(s.mode==="sel"?' ('+n+')':'')+'</button></span>'+
    (u2Idx(d)>=0?'<span class="seg sbu2seg"><button class="btn sm'+((s.unit||"all")==="all"?' on':'')+'" data-act="sbprunit" data-v="all">Oba štáby</button><button class="btn sm'+(s.unit==="main"?' on':'')+'" data-act="sbprunit" data-v="main">Hlavní plán</button><button class="btn sm u2b'+(s.unit==="u2"?' on':'')+'" data-act="sbprunit" data-v="u2">2. štáb</button></span>':'')+
    '<span class="sbprcats"><b>Položky:</b>'+[["cast","herci"],["stunts","kaskadéři"],["cars","auta"],["tech","technika"],["more","další/pozn."]].map(function(c){var on=!s.cats||s.cats[c[0]];return '<label class="sbprchk"><input type="checkbox" class="sbPrCat" data-k="'+c[0]+'"'+(on?' checked':'')+'> '+c[1]+'</label>';}).join("")+
    '<span class="seg"><button class="btn sm'+(s.lay!=="cols"?' on':'')+'" data-act="sbprlay" data-v="line">na jednom řádku</button><button class="btn sm'+(s.lay==="cols"?' on':'')+'" data-act="sbprlay" data-v="cols">ve sloupcích</button></span></span>'+
    '<label class="sbprchk"><input type="checkbox" id="sbPrImg"'+(s.img!==false?' checked':'')+'> obrázky</label><label class="sbprchk"><input type="checkbox" id="sbPrCol"'+(s.col!==false?' checked':'')+'> barevné zvýraznění</label>'+
    '<button class="btn primary" data-act="sbprgo" data-v="share"'+(s.busy?' disabled':'')+'>Vytisknout / Sdílet</button><button class="btn" data-act="sbprgo" data-v="save"'+(s.busy?' disabled':'')+'>Uložit PDF…</button><button class="btn mclose" data-act="close">Zavřít</button></div>'+
    (s.ready?(function(){var cs=false;try{cs=navigator.maxTouchPoints>1&&!!(navigator.canShare&&navigator.canShare({files:[new File([s.ready.blob],s.ready.nm,{type:"application/pdf"})]}));}catch(_){}
      return '<div class="sbprready"><b>PDF je připravené – kam ho uložit?</b>'+(cs?'<button class="btn primary" data-act="sbprsave" data-v="files">Uložit do Souborů… <small>(vyber složku)</small></button>':'')+
      '<button class="btn'+(cs?'':' primary')+'" data-act="sbprsave" data-v="open">Otevřít PDF <small>(pak Soubor → Uložit / ⌘S a vyber složku)</small></button><button class="btn" data-act="sbprsave" data-v="dl">Stáhnout <small>(do Stažených souborů)</small></button><button class="btn" data-act="sbprsavex" aria-label="Zavřít">✕</button></div>';})():'')+
    '<div class="sbwrap">'+(s.busy?'<p class="memo2" style="padding:10px">Vytvářím PDF…</p>':'')+
    (s.mode==="sel"?'<div class="sbprtools"><button class="btn sm" data-act="sbprall" data-v="1">Vybrat vše</button><button class="btn sm" data-act="sbprall" data-v="0">Zrušit výběr</button></div>':'')+
    '<div class="sbprlist">'+(u2Idx(d)>=0&&s.unit&&s.unit!=="all"?u2Rows(d,s.unit):d.rows).filter(function(r){return r.type==="shot"||r.type==="note";}).map(function(r){var on=s.mode!=="sel"||!!s.sel[r.id];
      if(r.unit2)return '<div class="sbpr note u2p"><b>2. ŠTÁB</b> <span>začátek '+esc(r.from||"–")+'</span></div>';
      if(r.type==="note")return s.mode==="sel"?'':'<div class="sbpr note"><span class="t">'+esc(r.from||"")+(r.to?"–"+esc(r.to):"")+'</span><b>'+esc(r.kind||"")+'</b> '+esc(r.text||"")+'</div>';
      return '<div class="sbpr'+(on?' on':'')+'"'+(s.mode==="sel"?' data-act="sbprsel" data-id="'+r.id+'"':'')+'>'+(s.mode==="sel"?'<span class="ck">'+(on?'✓':'')+'</span>':'')+'<span class="t">'+esc(r.from||"")+(r.to?"–"+esc(r.to):"")+'</span><b class="n">'+(r.sbNo?sbTodChip(r):'')+esc(r.scene||"")+(r.sbNo?'/'+esc(r.sbNo):'')+'</b>'+(r.sbImg?'<img src="'+esc(r.sbImg)+'" alt="">':'<span class="noimg sm"></span>')+'<span class="dsc">'+(r.sbType?'<b class="sbtyp3">'+esc(r.sbType)+'</b> ':'')+esc(r.sbNo?r.desc||"":(r.motif||"")+(rowDesc(r)?" – "+rowDesc(r):""))+'</span></div>';}).join("")+'</div></div>';
  return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true">'+b+'</div></div>';}
function sbLoadImg(u){return new Promise(function(ok){if(!u)return ok(null);var im=new Image();im.crossOrigin="anonymous";im.onload=function(){ok(im);};im.onerror=function(){ok(null);};im.src=u;});}
function sbPdf(d,rows,withImg,withCol,opt){var W=1754,H=1240,M=50,pages=[],cv,cx,y;var F="-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif";
  opt=opt||{};var LINE=opt.lay==="line",CT=opt.cats||{cast:1,stunts:1,cars:1,tech:1,more:1};
  var cols=LINE?[{h:"Čas",w:135},{h:"Záběr",w:95}].concat(withImg?[{h:"Obrázek",w:250,img:1}]:[]).concat([{h:"Popis děje",w:withImg?1171:1421}]):
    [{h:"Čas",w:135},{h:"Záběr",w:95}].concat(withImg?[{h:"Obrázek",w:250,img:1}]:[]).concat([{h:"Popis děje",w:withImg?380:520}]).concat([["cast","Herci",210],["stunts","Kaskadéři",165],["cars","Auta",165],["tech","Technika",165],["more","Další / pozn.",withImg?151:261]].filter(function(c){return CT[c[0]];}).map(function(c){return {h:c[1],w:c[2],k:c[0]};}));
  var sum=cols.reduce(function(a,c){return a+c.w;},0),tw=W-2*M;cols.forEach(function(c){c.px=c.w/sum*tw;});
  /* točeno současně: skupiny po sobě jdoucích záběrů (jen v zobrazení záběrů) */
  var SG=rows.map(function(r){return !ui.sbClassic&&r.type==="shot"?sbSimOf(r):null;}),RUN=rows.map(function(){return null;}),alt=0,lastEnd=-2;
  for(var q=0;q<rows.length;q++){if(!SG[q])continue;var q0=q;while(q+1<rows.length&&SG[q+1]===SG[q])q++;if(q>q0){alt=(q0===lastEnd+1)?1-alt:0;lastEnd=q;
      var R0=rows.slice(q0,q+1),f0=R0[0].from,te=R0.reduce(function(m,r){return (r.to&&(!m||toMin(r.to)>toMin(m)))?r.to:m;},""),ies=[],dns=[];
      R0.forEach(function(r){var t=String(r.tod||"").trim();if(!t)return;var p=t.split("/"),ie=p.length>1?p[0].trim():"",dn=(p.length>1?p.slice(1).join("/"):p[0]).trim();if(ie&&ies.indexOf(ie)<0)ies.push(ie);if(dn&&dns.indexOf(dn)<0)dns.push(dn);});
      var info={col:alt?"#C58AF2":"#8E3FD0",tm:(f0||"")+(te?"–"+te:""),tod:(ies.length?ies.join("+")+"/":"")+dns.join("+"),dur:f0&&te?fmtDur(spanMin(f0,te)):""};
      for(var z=q0;z<=q;z++)RUN[z]={i:info,first:z===q0,last:z===q};}}
  var SEG=null;function flushSeg(){if(!SEG)return;var g=SEG;SEG=null;var hh=g.y1-g.y0;g.cx.save();g.cx.fillStyle=g.col;g.cx.fillRect(M-24,g.y0+1,17,hh-2);
    g.cx.translate(M-15.5,g.y0+hh/2);g.cx.rotate(-Math.PI/2);g.cx.fillStyle="#fff";g.cx.font="bold 11px "+F;g.cx.textAlign="center";g.cx.textBaseline="middle";
    var lab="TOČENO SOUČASNĚ";if(g.cx.measureText(lab).width>hh-6)lab="SOUČASNĚ";if(g.cx.measureText(lab).width<=hh-6)g.cx.fillText(lab,0,0);g.cx.restore();}
  function np(){flushSeg();cv=document.createElement("canvas");cv.width=W;cv.height=H;cx=cv.getContext("2d");cx.fillStyle="#fff";cx.fillRect(0,0,W,H);cx.textBaseline="top";pages.push(cv);y=M;
    cx.fillStyle="#888";cx.font="16px "+F;cx.textAlign="right";cx.fillText((S.project||"")+" · Storyboard · "+(d.label||"")+" · "+(d.date?fmtDate(d.date):"")+" · str. "+pages.length,W-M,H-34);cx.textAlign="left";}
  function wrap(t,w,font){cx.font=font;var out=[];String(t||"").split("\n").forEach(function(par){var ws=par.split(/\s+/),ln="";ws.forEach(function(x){var tt=ln?ln+" "+x:x;if(cx.measureText(tt).width>w&&ln){out.push(ln);ln=x;}else ln=tt;});out.push(ln);});return out;}
  function head(){cx.fillStyle="#222";cx.fillRect(M,y,tw,30);cx.fillStyle="#fff";cx.font="bold 15px "+F;var x=M;cols.forEach(function(c){cx.fillText(c.h.toUpperCase(),x+8,y+8);x+=c.px;});y+=30;}
  return Promise.all(rows.map(function(r){return withImg&&r.sbImg?sbLoadImg(r.sbImg):Promise.resolve(null);})).then(function(imgs){
    np();cx.fillStyle="#111";cx.font="bold 36px "+F;cx.fillText("Storyboard – "+(S.project||""),M,y);y+=46;
    cx.font="bold 22px "+F;cx.fillText((d.label||"")+" · "+(d.date?fmtDate(d.date):"")+(d.shiftFrom?" · směna "+d.shiftFrom+"–"+(d.shiftTo||""):""),M,y);y+=30;
    if(d.location){cx.font="19px "+F;cx.fillStyle="#444";cx.fillText(d.location,M,y);y+=28;}y+=8;head();
    rows.forEach(function(r,ri){var tm=(r.from||"")+(r.to?"–"+r.to:""),x=r.sbX||{};
      if(r.unit2){var h2=42;if(y+h2>H-60){np();head();}cx.fillStyle="#F06A00";cx.fillRect(M,y,tw,h2);cx.fillStyle="#fff";cx.font="bold 24px "+F;cx.fillText("2. ŠTÁB",M+10,y+9);cx.font="bold 20px "+F;cx.fillText("začátek "+(r.from||""),M+160,y+11);y+=h2;return;}
      if(r.type==="note"){var t=(r.kind||"")+(r.text?" – "+r.text:""),h=34;if(y+h>H-60){np();head();}cx.fillStyle=isCommit(r)?"#FDE3E1":"#FBD9A8";cx.fillRect(M,y,tw,h);cx.fillStyle="#111";cx.font="bold 17px "+F;cx.fillText(tm,M+8,y+8);cx.fillText(isCommit(r)?"ZÁVAZEK: "+commitText(r):t,M+cols[0].px+cols[1].px+8,y+8);y+=h;return;}
      var more=[x.more,x.note].filter(Boolean).join(" · ");
      var CV={cast:{k:"cast",a:String(r.roles||"").split(",").map(function(q){return q.trim();}).filter(Boolean)},stunts:{k:"stunts",a:sbSplit(x.stunts)},cars:{k:"cars",a:sbSplit(x.cars)},tech:{k:"tech",a:sbSplit(x.tech)},more:more};
      var RU=RUN[ri],showT=!RU||RU.first||!SEG,tcell=RU?(showT?RU.i.tm+(RU.i.dur?"\n"+RU.i.dur:"")+(RU.i.tod?"\n"+RU.i.tod:""):""):tm+(r.sbNo&&r.tod?"\n"+String(r.tod).replace(/\s*\/\s*/,"/"):"");
      var vals=[tcell,(r.scene||"")+(r.sbNo?"/"+r.sbNo:"")+(r.sbType?"\n"+r.sbType:"")].concat(withImg?[""]:[]).concat([r.sbNo?(r.desc||""):((r.motif||"")+(rowDesc(r)?"\n"+rowDesc(r):""))]).concat(LINE?[]:cols.filter(function(c){return c.k;}).map(function(c){return CV[c.k];}));
      /* jeden řádek s položkami (malé písmo) */
      var LN=[];if(LINE)[["cast","HERCI"],["stunts","KASKADÉŘI"],["cars","AUTA"],["tech","TECHNIKA"],["more","DALŠÍ"]].forEach(function(c){if(!CT[c[0]])return;var v=CV[c[0]],a=c[0]==="more"?sbSplit(String(v||"").replace(/ · /g,", ")):v.a;if(a.length)LN.push({lab:c[1],k:c[0],a:a});});
      var lnH=LN.length?26:0;
      var L=vals.map(function(v,j){if(cols[j].img)return [];var fnt=(j<2?"bold ":"")+"17px "+F;if(v&&v.a){var o=[];v.a.forEach(function(it){var cl=withCol?sbColor(v.k,it):"",w=wrap(it,cols[j].px-22,fnt);w.forEach(function(t,ti){o.push({t:t,c:cl,first:ti===0,last:ti===w.length-1});});});return o;}return wrap(v,cols[j].px-16,fnt).map(function(t){return {t:t,c:""};});}),im=imgs[ri],ih=im?Math.round((cols[2].px-12)*im.height/im.width):0;
      var h0=Math.max(44,Math.max.apply(null,L.map(function(l){return l.length*22;}))+14,ih?ih+12:0),h=h0+lnH;if(y+h>H-60){np();head();}
      if(r.status==="done"){cx.fillStyle="#E3F4EA";cx.fillRect(M,y,tw,h);}
      if(RU){cx.fillStyle="#F3EAFB";cx.fillRect(M,y,cols[0].px,h);if(!SEG||RU.first){flushSeg();SEG={cx:cx,y0:y,y1:y+h,col:RU.i.col};}else SEG.y1=y+h;}
      var xx=M;L.forEach(function(l,j){if(cols[j].img){if(im)cx.drawImage(im,xx+6,y+6,cols[j].px-12,ih);}else{cx.fillStyle="#111";cx.font=(j<2?"bold ":"")+"17px "+F;var yy=y+8;l.forEach(function(s2){if(s2.c){cx.fillStyle=s2.c;cx.fillRect(xx+4,yy-3,Math.min(cols[j].px-8,cx.measureText(s2.t).width+10),22);cx.fillStyle="#111";}cx.fillText(s2.t,xx+8,yy);yy+=22+(s2.last&&s2.c?3:0);});}
        cx.strokeStyle="#ddd";cx.beginPath();cx.moveTo(xx+.5,y);cx.lineTo(xx+.5,y+h0);cx.stroke();xx+=cols[j].px;});
      if(lnH){var lx0=RU?M+cols[0].px:M,lx=lx0+8,ly=y+h0+5,lmax=M+tw-8,cut=false;cx.fillStyle="#F6F4EE";cx.fillRect(lx0+1,y+h0,M+tw-lx0-2,lnH);cx.strokeStyle="#e4e0d6";cx.beginPath();cx.moveTo(lx0,y+h0+.5);cx.lineTo(M+tw,y+h0+.5);cx.stroke();
        LN.forEach(function(g,gi){if(cut)return;cx.font="bold 11px "+F;cx.fillStyle="#777";var lw=cx.measureText(g.lab).width;if(lx+lw+30>lmax){cut=true;return;}cx.fillText(g.lab,lx,ly+3);lx+=lw+6;
          g.a.forEach(function(it,ii){if(cut)return;cx.font="14px "+F;var t=it+(ii<g.a.length-1?",":""),tw2=cx.measureText(t).width;if(lx+tw2>lmax-14){cx.fillStyle="#111";cx.fillText("…",lx,ly);cut=true;return;}
            var cl=withCol&&g.k!=="more"?sbColor(g.k,it):"";if(cl){cx.fillStyle=cl;cx.fillRect(lx-3,ly-2,cx.measureText(it).width+6,19);}cx.fillStyle="#111";cx.fillText(t,lx,ly);lx+=tw2+6;});
          if(!cut&&gi<LN.length-1){lx+=8;cx.fillStyle="#bbb";cx.fillText("|",lx,ly);lx+=14;}});}
      cx.strokeStyle="#bbb";cx.beginPath();cx.moveTo(RU&&!RU.last?M+cols[0].px:M,y+h+.5);cx.lineTo(M+tw,y+h+.5);cx.stroke();
      if(RU&&(RU.first||SEG&&SEG.y0===y)){cx.fillStyle="#5B1F99";cx.fillRect(M,y,tw,3);}if(RU&&RU.last){cx.fillStyle="#5B1F99";cx.fillRect(M,y+h-2,tw,3);flushSeg();}
      y+=h;});flushSeg();
    return pdfFromCanvases(pages);});}
function sbPrReadCats(s){var c={},any=false;[].forEach.call(document.querySelectorAll(".sbPrCat"),function(i){any=true;if(i.checked)c[i.getAttribute("data-k")]=1;});if(any)s.cats=c;var cb=document.getElementById("sbPrImg");if(cb)s.img=cb.checked;var cc=document.getElementById("sbPrCol");if(cc)s.col=cc.checked;}
function sbPrintAct(a,el){var s=ui.sheet;
  switch(a){
    case "sbprint": ui.sheet={kind:"sbprint",did:(day()||{}).id,mode:"day",sel:{},img:true};render();return true;
    case "sbprmode": sbPrReadCats(s);s.mode=el.getAttribute("data-v");render();return true;
    case "sbprunit": sbPrReadCats(s);s.unit=el.getAttribute("data-v");render();return true;
    case "sbprlay": sbPrReadCats(s);s.lay=el.getAttribute("data-v");render();return true;
    case "sbprsel":{sbPrReadCats(s);var id=el.getAttribute("data-id");s.sel[id]=!s.sel[id];var w=document.querySelector(".sbwrap"),yy=w?w.scrollTop:0;render();var w2=document.querySelector(".sbwrap");if(w2)w2.scrollTop=yy;return true;}
    case "sbprall":{sbPrReadCats(s);var d=S.days.filter(function(x){return x.id===s.did;})[0];var on=el.getAttribute("data-v")==="1";s.sel={};if(on&&d)d.rows.forEach(function(r){if(r.type==="shot")s.sel[r.id]=true;});render();return true;}
    case "sbprsave":{var rd=s.ready;if(!rd)return true;var f2=new File([rd.blob],rd.nm,{type:"application/pdf"}),w=el.getAttribute("data-v");
      if(w==="files"){navigator.share({files:[f2],title:rd.nm}).catch(function(){});return true;}
      var u2=URL.createObjectURL(rd.blob);if(w==="open"){window.open(u2,"_blank");}else{var a2=document.createElement("a");a2.href=u2;a2.download=rd.nm;document.body.appendChild(a2);a2.click();a2.remove();toast("PDF staženo do složky Stažené soubory");}
      setTimeout(function(){URL.revokeObjectURL(u2);},300000);return true;}
    case "sbprsavex": s.ready=null;render();return true;
    case "sbprgo":{var d2=S.days.filter(function(x){return x.id===s.did;})[0];if(!d2)return true;var cb=document.getElementById("sbPrImg");s.img=cb?cb.checked:true;var cc=document.getElementById("sbPrCol");s.col=cc?cc.checked:true;sbPrReadCats(s);var PO={lay:s.lay==="cols"?"cols":"line",cats:s.cats||{cast:1,stunts:1,cars:1,tech:1,more:1}};
      var rows=sbPrRows(d2,s);if(!rows.length){toast("Vyber aspoň jeden záběr");return true;}
      var how=el.getAttribute("data-v"),nm=("Storyboard_"+(S.project||"")+"_"+(d2.label||"")+"_"+(d2.date||"")+(s.mode==="sel"?"_vyber":"")+(s.unit==="u2"?"_2stab":s.unit==="main"?"_hlavni":"")).replace(/[^\w\-]+/g,"_").replace(/_+/g,"_")+".pdf";
      /* počítač s Chrome/Edge: nejdřív okno „Uložit jako“ (volba složky), pak se PDF vytvoří a zapíše */
      if(how==="save"&&window.showSaveFilePicker){var fh=null;window.showSaveFilePicker({suggestedName:nm,types:[{description:"PDF",accept:{"application/pdf":[".pdf"]}}]}).then(function(h){fh=h;s.busy=true;render();return sbPdf(d2,rows,s.img,s.col,PO);}).then(function(blob){return fh.createWritable().then(function(w){return w.write(blob).then(function(){return w.close();});});}).then(function(){s.busy=false;render();toast("PDF uloženo");}).catch(function(e){s.busy=false;render();if(e&&e.name==="AbortError")return;console.error(e);toast("PDF se nepodařilo uložit");});return true;}
      s.busy=true;s.ready=null;render();
      sbPdf(d2,rows,s.img,s.col,PO).then(function(blob){
        s.busy=false;var file=new File([blob],nm,{type:"application/pdf"});
        if(how==="save"){s.ready={blob:blob,nm:nm};render();return;}
        render();
        if(how==="share"&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:nm}).catch(function(){});return;}
        var url=URL.createObjectURL(blob),aa=document.createElement("a");aa.href=url;aa.download=nm;document.body.appendChild(aa);aa.click();aa.remove();setTimeout(function(){URL.revokeObjectURL(url);},60000);toast("PDF uloženo");})
      .catch(function(e){console.error(e);s.busy=false;render();toast("PDF se nepodařilo vytvořit");});return true;}
  }
  return false;}
document.addEventListener("change",function(e){if(e.target&&e.target.id==="sbPrDay"&&ui.sheet&&ui.sheet.kind==="sbprint"){ui.sheet.did=e.target.value;ui.sheet.sel={};render();}});

function sbCatSplit(k,v,parts){var L=sbCatItems(k),i=L.indexOf(v);if(i>=0)L.splice(i,1);parts.forEach(function(x){if(L.indexOf(x)<0)L.push(x);});
  sbEachObj(function(o){var val=sbGetF(o,k);if(val==null)return;var a=sbSplit(val),j=a.indexOf(v);if(j<0)return;a.splice(j,1);parts.forEach(function(x){if(a.indexOf(x)<0)a.splice(j++,0,x);});sbSetF(o,k,a.join(", "));});}
function sbPopFilter(inp){var q=fold(inp.value.trim()),box=inp.parentNode,ex=false;if(ui.sheet)ui.sheet.q=inp.value;
  [].forEach.call(box.querySelectorAll(".sbpopi:not(.add)"),function(b){var s=b.getAttribute("data-s")||"";b.hidden=!!q&&s.indexOf(q)<0;if(q&&s===q)ex=true;});
  var ad=box.querySelector(".sbpopi.add");if(ad){ad.hidden=!q||ex;var sp=ad.querySelector("span");if(sp)sp.textContent=inp.value.trim();}}
document.addEventListener("input",function(e){if(e.target&&e.target.classList&&e.target.classList.contains("sbpopq"))sbPopFilter(e.target);});
document.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target&&e.target.classList&&e.target.classList.contains("sbpopq")){e.preventDefault();var b=e.target.parentNode.querySelector(".sbpopi.add:not([hidden])")||e.target.parentNode.querySelector(".sbpopi:not([hidden])");if(b)b.click();}});

function sbBadge(v){var m=String(v).match(/^R?\s*(\d+[A-Za-z]?)\s*[-.]\s*(.*)$/);return m?'<i class="sbnum">'+esc(m[1])+'</i>'+esc(m[2]):esc(v);}
function sbItemMenu(k,s,mode){var M=s.im;if(!M||M.k!==k)return "";var v=M.v;
  if(M.merge){var others=sbCatItems(k).filter(function(x){return x!==v;});return '<div class="sbpop menu"><b class="sbpoph">Sloučit „'+esc(v)+'“ s…</b><div class="sbpopl">'+others.map(function(x){return '<button class="sbpopi" data-act="sbimto" data-k="'+esc(k)+'" data-v="'+esc(v)+'" data-to="'+esc(x)+'"><span class="nm">'+esc(x)+'</span></button>';}).join("")+'</div><button class="btn sm sbpopok" data-act="sbimx">Zrušit</button></div>';}
  return '<div class="sbpop menu"><b class="sbpoph">'+sbBadge(v)+'</b><small class="sbswl">Zvýraznění barvou</small>'+sbSw(k,v)+(k!=="cast"?'<button class="sbpopi" data-act="sbimren" data-k="'+esc(k)+'" data-v="'+esc(v)+'">✎ Přejmenovat (ve všech záběrech)</button><button class="sbpopi" data-act="sbimmerge" data-k="'+esc(k)+'" data-v="'+esc(v)+'">⇄ Sloučit s jinou položkou…</button><button class="sbpopi" data-act="sbimsplit" data-k="'+esc(k)+'" data-v="'+esc(v)+'">✂ Rozdělit na více položek…</button>':'')+
    (mode==="card"?'<button class="sbpopi danger" data-act="'+(k==="cast"?"sbpkr":"sbpkt")+'" data-k="'+esc(k)+'" data-v="'+esc(v)+'">✕ Odebrat z tohoto '+(s.all?'obrazu':'záběru')+'</button>':(k==="cast"?'':'<button class="sbpopi danger" data-act="sbcirm" data-k="'+esc(k)+'" data-o="'+esc(v)+'">✕ Smazat ze složky i ze všech záběrů</button>'))+
    '<button class="btn sm sbpopok" data-act="sbimx">Zavřít</button></div>';}
/* dlouhé podržení položky → úpravy */
(function(){var t=null,fired=false,sx=0,sy=0;
  document.addEventListener("pointerdown",function(e){fired=false;var el=e.target.closest&&e.target.closest("[data-lp]");if(!el)return;sx=e.clientX;sy=e.clientY;clearTimeout(t);
    t=setTimeout(function(){fired=true;if(navigator.vibrate)try{navigator.vibrate(15);}catch(_){}act(el.getAttribute("data-lp"),null,el);},480);});
  document.addEventListener("pointermove",function(e){if(t&&(Math.abs(e.clientX-sx)>10||Math.abs(e.clientY-sy)>10)){clearTimeout(t);t=null;}});
  ["pointerup","pointercancel"].forEach(function(ev){document.addEventListener(ev,function(){clearTimeout(t);t=null;});});
  document.addEventListener("click",function(e){if(fired){fired=false;e.stopPropagation();e.preventDefault();}},true);
  document.addEventListener("contextmenu",function(e){if(e.target.closest&&e.target.closest("[data-lp]"))e.preventDefault();});})();
document.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target&&e.target.classList&&e.target.classList.contains("sbcadd")){e.preventDefault();e.target.blur();}});

/* barevné zvýraznění položek (platí všude, kde se položka objeví) */
var SB_COLS=[["","bez barvy"],["#FFE58A","žlutá"],["#BFE8C8","zelená"],["#BFD9FF","modrá"],["#FFC2BD","červená"],["#FFD3A1","oranžová"],["#DCC8FF","fialová"],["#D9D9D9","šedá"]];
function sbCKey(k,v){return k==="cast"?sbRoleKey(v):String(v);}
function sbColor(k,v){var C=S.sb&&S.sb.colors;return C&&C[k]&&C[k][sbCKey(k,v)]||"";}
function sbSetColor(k,v,col){var D=sbData();D.colors=D.colors||{};D.colors[k]=D.colors[k]||{};if(col)D.colors[k][sbCKey(k,v)]=col;else delete D.colors[k][sbCKey(k,v)];}
function sbTint(html,col){return col?html.replace(/^<(\w+)/,'<$1 style="background:'+col+';border-color:'+col+';color:#1B1F22"'):html;}
function sbSw(k,v){var cur=sbColor(k,v);return '<div class="sbsw">'+SB_COLS.map(function(x){return '<button class="sbswb'+(cur===x[0]?' on':'')+'" data-act="sbimcol" data-k="'+esc(k)+'" data-v="'+esc(v)+'" data-c="'+x[0]+'" title="'+x[1]+'" style="background:'+(x[0]||'#fff')+'">'+(x[0]?'':'∅')+'</button>';}).join("")+'</div>';}

/* části obrazu (např. 132část1, 132část2): storyboard obrazu 132, každé části vlastní záběry */
function sbSceneFor(scene){return sbScene(scene)||(function(){var b=sceneKey(scene);return b&&sbNorm(b)!==sbNorm(scene)?sbScene(b):null;})();}
function sbKeyFor(scene){if(sbScene(scene))return sbNorm(scene);var b=sceneKey(scene);return b&&sbScene(b)?sbNorm(b):sbNorm(scene);}
function sbShotsFor(sc,scene){var pk=sbNorm(scene);if(sbScene(scene)===sc&&sbNorm(scene)===sbKeyFor(scene)&&!(sc.assign&&sc.assign[pk]))return sc.shots;
  var L=sc.assign&&sc.assign[pk];if(!L)return [];return sc.shots.filter(function(s){return L.indexOf(s.id)>=0;});}
function sbPartsOf(k){var o=[],seen={};(SB_M?SB_M.days:S.days).forEach(function(d){d.rows.forEach(function(r){if(r.type!=="shot")return;var n=sbNorm(r.scene);if(n===k||sbNorm(sceneKey(r.scene)||"")!==k)return;
  if(!seen[n]){seen[n]={p:n,name:r.scene,days:[]};o.push(seen[n]);}seen[n].days.push(d.label||(d.date?fmtDate(d.date):""));});});return o;}
function sbPartsHTML(k,sc){var P=sbPartsOf(k);if(!P.length)return "";var A=sc.assign||{};
  var used={};P.forEach(function(p){(A[p.p]||[]).forEach(function(id){used[id]=(used[id]||0)+1;});});
  return '<div class="sbdef sbparts"><b>Rozdělení do částí obrazu</b><span class="memo2"> – klepni na záběry, které se točí v dané části. Záběr bez části se nikde nezobrazí.</span>'+
    P.map(function(p){var L=A[p.p]||[];return '<div class="sbprt"><div class="sbprth"><b>'+esc(p.name)+'</b><small>'+esc(p.days.join(", "))+'</small><button class="btn sm" data-act="sbasgall" data-sc="'+esc(k)+'" data-p="'+esc(p.p)+'">vše</button><button class="btn sm" data-act="sbasgnone" data-sc="'+esc(k)+'" data-p="'+esc(p.p)+'">nic</button></div>'+
      '<div class="sbprtl">'+sc.shots.map(function(s){var on=L.indexOf(s.id)>=0;return '<button class="sbprs'+(on?' on':'')+(!on&&used[s.id]?' else':'')+'" data-act="sbasg" data-sc="'+esc(k)+'" data-p="'+esc(p.p)+'" data-s="'+esc(s.id)+'">'+(s.img?'<img src="'+esc(s.img)+'" alt="">':'')+'<span>'+esc(k+"/"+s.no)+(s.type?' '+esc(s.type):'')+'</span></button>';}).join("")+'</div></div>';}).join("")+'</div>';}

/* ---------- úprava obrázku storyboardu: ořez / zvětšení, kreslení ---------- */
var SBIE=null;
function sbImgEdOpen(o,back){var sh=o.sh,src=sh.imgOrig||sh.img;if(!src)return;
  ui.sheet={kind:"sbimged",sc:o.k,shot:sh.id,back:back,mode:"crop",color:"#E5483D",w:6,busy:true};render();
  sbLoadImg(src).then(function(im){if(!im){toast("Obrázek se nepodařilo načíst");ui.sheet={kind:"sbpk",id:back,all:false,ed:"",open:[]};render();return;}
    var e=sh.edit||{};SBIE={img:im,src:src,crop:(e.crop||[0,0,im.naturalWidth,im.naturalHeight]).slice(),strokes:JSON.parse(JSON.stringify(e.strokes||[])),cur:null,drag:null};
    ui.sheet.busy=false;render();});}
function sbImgEdHTML(s){var cols=["#E5483D","#F7D154","#2E7D4F","#1E73E8","#FFFFFF","#111111"];
  var b='<div class="mtop sbietop"><h2>Obrázek '+esc(s.sc)+'</h2>'+
    '<span class="seg"><button class="btn sm'+(s.mode==="crop"?' on':'')+'" data-act="sbiemode" data-v="crop">⌗ Ořez / zvětšení</button><button class="btn sm'+(s.mode==="draw"?' on':'')+'" data-act="sbiemode" data-v="draw">✎ Kreslit</button></span>'+
    (s.mode==="draw"?'<span class="sbiecol">'+cols.map(function(c){return '<button class="sbswb'+(s.color===c?' on':'')+'" style="background:'+c+'" data-act="sbiecol" data-v="'+c+'" aria-label="Barva"></button>';}).join("")+'</span><span class="seg">'+[3,6,12].map(function(w){return '<button class="btn sm'+(s.w===w?' on':'')+'" data-act="sbiew" data-v="'+w+'">'+(w===3?'tenká':w===6?'střední':'silná')+'</button>';}).join("")+'</span>':
      '<button class="btn sm" data-act="sbie169">16:9</button><button class="btn sm" data-act="sbiefull">Celý</button>')+
    '<button class="btn sm" data-act="sbieundo">↶ Zpět</button><button class="btn sm" data-act="sbiereset">Obnovit původní</button><span class="bksp"></span>'+
    '<button class="btn primary" data-act="sbiesave"'+(s.busy?' disabled':'')+'>Uložit</button><button class="btn mclose" data-act="sbieclose">Zrušit</button></div>'+
    '<div class="sbiewrap">'+(s.busy?'<p class="memo2">'+(s.saving?'Ukládám…':'Načítám obrázek…')+'</p>':'<canvas id="sbieCv"></canvas>')+'</div>'+
    '<p class="memo2 sbiehint">'+(s.mode==="crop"?'Tažením vyznač výřez (zvětšení). Uloží se jen vyznačená část.':'Kresli prstem nebo perem přímo do obrázku.')+'</p>';
  setTimeout(sbIeDraw,0);
  return '<div class="veil mveil" data-act="veil"><div class="sheet wide chrfull mfull sbfull" role="dialog" aria-modal="true">'+b+'</div></div>';}
function sbIeView(){var cv=document.getElementById("sbieCv");if(!cv||!SBIE)return null;var wr=cv.parentNode,W=wr.clientWidth,H=wr.clientHeight,iw=SBIE.img.naturalWidth,ih=SBIE.img.naturalHeight,k=Math.min(W/iw,H/ih);
  return {cv:cv,k:k,ox:(W-iw*k)/2,oy:(H-ih*k)/2,W:W,H:H};}
function sbIeStroke(g,st,k,ox,oy){if(!st.p.length)return;g.strokeStyle=st.c;g.lineWidth=st.w*k;g.lineCap="round";g.lineJoin="round";g.beginPath();g.moveTo(ox+st.p[0][0]*k,oy+st.p[0][1]*k);st.p.forEach(function(q){g.lineTo(ox+q[0]*k,oy+q[1]*k);});if(st.p.length===1)g.lineTo(ox+st.p[0][0]*k+.1,oy+st.p[0][1]*k);g.stroke();}
function sbIeDraw(){var v=sbIeView();if(!v)return;var dpr=Math.min(2,window.devicePixelRatio||1),cv=v.cv;cv.width=v.W*dpr;cv.height=v.H*dpr;cv.style.width=v.W+"px";cv.style.height=v.H+"px";
  var g=cv.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,v.W,v.H);var im=SBIE.img;g.drawImage(im,v.ox,v.oy,im.naturalWidth*v.k,im.naturalHeight*v.k);
  SBIE.strokes.concat(SBIE.cur?[SBIE.cur]:[]).forEach(function(st){sbIeStroke(g,st,v.k,v.ox,v.oy);});
  var c=SBIE.crop,x=v.ox+c[0]*v.k,y=v.oy+c[1]*v.k,w=c[2]*v.k,h=c[3]*v.k;g.fillStyle="rgba(0,0,0,.55)";
  g.fillRect(v.ox,v.oy,im.naturalWidth*v.k,y-v.oy);g.fillRect(v.ox,y+h,im.naturalWidth*v.k,v.oy+im.naturalHeight*v.k-y-h);g.fillRect(v.ox,y,x-v.ox,h);g.fillRect(x+w,y,v.ox+im.naturalWidth*v.k-x-w,h);
  g.strokeStyle="#F7D154";g.lineWidth=2;g.setLineDash(ui.sheet&&ui.sheet.mode==="crop"?[6,4]:[]);g.strokeRect(x,y,w,h);g.setLineDash([]);}
function sbIePt(e){var v=sbIeView(),r=v.cv.getBoundingClientRect(),iw=SBIE.img.naturalWidth,ih=SBIE.img.naturalHeight;
  return [Math.max(0,Math.min(iw,(e.clientX-r.left-v.ox)/v.k)),Math.max(0,Math.min(ih,(e.clientY-r.top-v.oy)/v.k))];}
document.addEventListener("pointerdown",function(e){if(!e.target||e.target.id!=="sbieCv"||!SBIE||!ui.sheet)return;e.preventDefault();try{e.target.setPointerCapture(e.pointerId);}catch(_){}var p=sbIePt(e);
  if(ui.sheet.mode==="draw")SBIE.cur={c:ui.sheet.color,w:ui.sheet.w*(SBIE.img.naturalWidth/1000),p:[p]};else SBIE.drag={a:p,prev:SBIE.crop.slice()};sbIeDraw();});
document.addEventListener("pointermove",function(e){if(!SBIE||(!SBIE.cur&&!SBIE.drag)||e.target.id!=="sbieCv")return;var p=sbIePt(e);
  if(SBIE.cur)SBIE.cur.p.push(p);else{var a=SBIE.drag.a,x=Math.min(a[0],p[0]),y=Math.min(a[1],p[1]),w=Math.abs(p[0]-a[0]),h=Math.abs(p[1]-a[1]);if(w>8&&h>8)SBIE.crop=[x,y,w,h];}
  if(!SBIE.raf)SBIE.raf=requestAnimationFrame(function(){SBIE.raf=0;sbIeDraw();});});
document.addEventListener("pointerup",function(){if(!SBIE)return;if(SBIE.cur){if(SBIE.cur.p.length)SBIE.strokes.push(SBIE.cur);SBIE.cur=null;}if(SBIE.drag){SBIE.hist=(SBIE.hist||[]).concat([{crop:SBIE.drag.prev}]);SBIE.drag=null;}sbIeDraw();});
window.addEventListener("resize",function(){if(ui.sheet&&ui.sheet.kind==="sbimged")sbIeDraw();});
function sbIeAct(a,el){var s=ui.sheet;if(!s||s.kind!=="sbimged")return false;var v=el.getAttribute("data-v"),iw=SBIE&&SBIE.img.naturalWidth,ih=SBIE&&SBIE.img.naturalHeight;
  switch(a){
    case "sbiemode": s.mode=v;render();return true;
    case "sbiecol": s.color=v;render();return true;
    case "sbiew": s.w=+v;render();return true;
    case "sbie169":{if(!SBIE)return true;var h=Math.min(ih,iw*9/16),w=h*16/9;SBIE.crop=[(iw-w)/2,(ih-h)/2,w,h];sbIeDraw();return true;}
    case "sbiefull": if(SBIE){SBIE.crop=[0,0,iw,ih];sbIeDraw();}return true;
    case "sbieundo": if(!SBIE)return true;if(s.mode==="draw"&&SBIE.strokes.length)SBIE.strokes.pop();else if(SBIE.hist&&SBIE.hist.length)SBIE.crop=SBIE.hist.pop().crop;else if(SBIE.strokes.length)SBIE.strokes.pop();sbIeDraw();return true;
    case "sbiereset": if(!SBIE||!window.confirm("Vrátit obrázek do původní podoby (bez ořezu a kreslení)?"))return true;SBIE.crop=[0,0,iw,ih];SBIE.strokes=[];sbIeDraw();return true;
    case "sbieclose": SBIE=null;ui.sheet={kind:"sbpk",id:s.back,all:false,ed:"",open:[]};render();return true;
    case "sbiesave":{if(!SBIE)return true;var sc=sbScene(s.sc),sh=sc&&sc.shots.filter(function(q){return q.id===s.shot;})[0];if(!sh)return true;
      var c=SBIE.crop,k=Math.min(1,1600/c[2]),o=document.createElement("canvas");o.width=Math.round(c[2]*k);o.height=Math.round(c[3]*k);var g=o.getContext("2d");
      g.drawImage(SBIE.img,c[0],c[1],c[2],c[3],0,0,o.width,o.height);SBIE.strokes.forEach(function(st){sbIeStroke(g,st,k,-c[0]*k,-c[1]*k);});
      var full=c[0]<1&&c[1]<1&&c[2]>iw-2&&c[3]>ih-2&&!SBIE.strokes.length,orig=SBIE.src,ed={crop:c.slice(),strokes:SBIE.strokes};
      if(full){sh.img=orig;delete sh.imgOrig;delete sh.edit;SBIE=null;ui.sheet={kind:"sbpk",id:s.back,all:false,ed:"",open:[]};sbRefresh();toast("Obrázek vrácen do původní podoby");return true;}
      s.busy=true;s.saving=true;render();
      try{o.toBlob(function(bl){if(!bl){s.busy=false;render();toast("Obrázek nejde uložit (server nepovolil úpravu)");return;}
        sbUpload(bl).then(function(url){sh.imgOrig=orig;sh.img=url;sh.edit=ed;SBIE=null;ui.sheet={kind:"sbpk",id:s.back,all:false,ed:"",open:[]};sbRefresh();toast("Obrázek uložen");})
        .catch(function(e2){s.busy=false;s.saving=false;render();toast("Nepodařilo se uložit: "+(e2&&e2.message||e2));});},"image/jpeg",.85);}
      catch(err){s.busy=false;s.saving=false;render();toast("Obrázek nejde uložit (server nepovolil úpravu)");}
      return true;}
  }
  return false;}

/* nové nahrání storyboardu: zachovat pořadí záběrů, které už bylo upravené; nové záběry za svého předchůdce z PDF */
function sbKeepOrder(oldShots,newShots){var byId={};newShots.forEach(function(s){byId[s.id]=s;});
  var out=oldShots.map(function(o){return byId[o.id];}).filter(Boolean),inOut={};out.forEach(function(s){inOut[s.id]=1;});
  newShots.forEach(function(s,i){if(inOut[s.id])return;var at=0;for(var j=i-1;j>=0;j--){var p=out.indexOf(newShots[j]);if(p>=0){at=p+1;break;}}out.splice(at,0,s);inOut[s.id]=1;});
  return out;}

/* klasické zobrazení: šipky posouvají celý obraz (všechny jeho záběry) */
function sbGroupMove(a,id){var d=day(),R=d.rows,i=R.map(function(r){return r.id;}).indexOf(id);if(i<0)return false;var base=R[i].sbShot?id.split("~")[0]:null;
  var gs=i,ge=i;if(base){while(gs>0&&R[gs-1].sbShot&&R[gs-1].id.split("~")[0]===base)gs--;while(ge<R.length-1&&R[ge+1].sbShot&&R[ge+1].id.split("~")[0]===base)ge++;}
  var grp=R.slice(gs,ge+1);
  if(a==="mvup"){if(gs===0)return true;var p=gs-1,pb=R[p].sbShot?R[p].id.split("~")[0]:null,ps=p;if(pb)while(ps>0&&R[ps-1].sbShot&&R[ps-1].id.split("~")[0]===pb)ps--;
    R.splice(gs,grp.length);Array.prototype.splice.apply(R,[ps,0].concat(grp));retimeFrom(d,ps);}
  else{if(ge>=R.length-1)return true;var n=ge+1,nb=R[n].sbShot?R[n].id.split("~")[0]:null,ne=n;if(nb)while(ne<R.length-1&&R[ne+1].sbShot&&R[ne+1].id.split("~")[0]===nb)ne++;
    var cnt=ne-ge;R.splice(gs,grp.length);var at=gs+cnt;Array.prototype.splice.apply(R,[at,0].concat(grp));retimeFrom(d,gs);}
  changed();return true;}
