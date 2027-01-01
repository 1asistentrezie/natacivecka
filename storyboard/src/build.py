#!/usr/bin/env python3
"""Sestaví aplikaci „Marika Storyboard“ (storyboard/index.html) z aktuální Mariky (index.html).
Spuštění z kořene repozitáře:  python3 storyboard/src/build.py
Každá úprava Mariky se tak dá do storyboardové kopie přenést znovu sestavením."""
import os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "index.html")
OUT = os.path.join(ROOT, "storyboard", "index.html")
HERE = os.path.dirname(os.path.abspath(__file__))
s = open(SRC, encoding="utf-8").read()
core = open(os.path.join(HERE, "sb-core.js"), encoding="utf-8").read()
css = open(os.path.join(HERE, "sb.css"), encoding="utf-8").read()

def R(a, b, n=1):
    global s
    c = s.count(a)
    if c != n:
        sys.exit("build: nenalezeno (%d×): %s" % (c, a[:90]))
    s = s.replace(a, b)

# hlavička, ikony
R("<title>Natáčení MARIKA</title>", "<title>Marika Storyboard</title>")
s = s.replace('href="marika-klapka-180.png"', 'href="sb-klapka-180.png"')
# knihovny a data jsou o složku výš
R('var LB=new URL("lib/",location.href).href;', 'var LB=new URL("../lib/",location.href).href;')
# jádro storyboardu do hlavního skriptu (před konec IIFE)
i = s.rindex("if(standalone)goStandalone(); else if(WEB)webConnect(); else connect(0);")
s = s[:i] + core + "\n" + s[i:]
# řádek záběru: obrázek, číslo záběru, doplňky
R("""<small>OBRAZ</small>'+esc(r.scene||"–")+'</span>'""",
  """<small>'+(r.sbNo?'ZÁBĚR':'OBRAZ')+'</small>'+esc(r.scene||"–")+(r.sbNo?'<b class="sbno">/'+esc(r.sbNo)+'</b>':'')+'</span>'""")
R("""'<span class="mr"><span class="motif"'+tapAttr+'>'+esc(r.motif||"")+(r.note?'<span class="memo">'+esc(r.note)+'</span>':'')+""",
  """'<span class="mr'+(r.sbImg?' hassb':'')+'">'+sbImgHTML(r)+'<span class="motif"'+tapAttr+'>'+esc(r.motif||"")+(r.note?'<span class="memo">'+esc(r.note)+'</span>':'')+""")
R("""'<header class="bar'+(ui.track?' tracking':'')+(canEdit?' ed':'')+'" id="bar">'+headerHTML(d)+'</header>'+
    '<div class="tools">'+tools+'</div>'+""", """'<div class="sbtop"><header class="bar'+(ui.track?' tracking':'')+(canEdit?' ed':'')+'" id="bar">'+headerHTML(d)+'</header>'+
    '<div class="tools">'+tools+'</div></div>'+""")
R("""nebo je přiřadíš k obrazu.</p>'+""", """nebo je přiřadíš k obrazu.</p>'+(canEdit?'<p><button class="btn" data-act="sbmnimp">Převzít moje poznámky z Mariky</button></p>':'')+""")
R("""'<span class="roles"'+tapAttr+'>'+roles+'</span></span>'+""", """'<span class="roles"'+(r.sbNo&&canEdit?' data-act="sbpk" data-id="'+r.id+'"':tapAttr)+'>'+roles+'</span>'+(r.sbNo?sbX2HTML(r):'')+'</span>'+""")
# pole verze plánu + Kategorie
R("""'<span class="planver" title="Verze natáčecího plánu">Plán: '+esc(d.planVer||S.plan.version)+'</span>':'')+""", """'<span class="planver" data-full="Verze plánu: '+esc(d.planVer||S.plan.version)+'" title="Verze natáčecího plánu (podrž pro celý text)">Plán: '+esc(d.planVer||S.plan.version)+'</span>':'')+(canEdit?'<button class="btn planbtn sbcatbtn" data-act="sbcat">Složky</button>':'')+""")
R("""'<li class="row shot'""", """'<li class="row shot'+(r.sbNo&&!r.sbVirt?' sbr'+sbTodCls(r):'')""")
R('dejHTML(r,"dej-out")', '(r.sbNo?sbDejHTML(r):dejHTML(r,"dej-out"))')
R("return roleChip(x,rd,r);", "return r.sbNo?sbTint(roleChip(x,rd,r),sbColor(\"cast\",x)):roleChip(x,rd,r);")
R("""'"'+tapAttr+'><small>""", """'"'+(r.sbNo?' data-act="sbpk" data-id="'+r.id+'"':tapAttr)+'>'+(r.sbNo?sbScrBtn(r):'')+'<small>""")
R("""'<span class="dur">'+fmtDur(spanMin(r.from,r.to))+'</span>':'')+wxRowHTML(r)""", """'<span class="dur">'+fmtDur(spanMin(r.from,r.to))+'</span>':'')+(r.sbNo?sbTodChip(r):'')+wxRowHTML(r)""")
# menu Plán: plán se bere z Mariky
R("""<button data-act="editday" role="menuitem">Upravit den</button><button data-act="newday" role="menuitem">+ Nový den</button><button data-act="planupdopen" role="menuitem">Aktualizovat podle nové verze<small>vložit aktuální plán (PDF)</small></button>""",
  """<button data-act="sblistopen" role="menuitem">Storyboardy<small>nahrát PDF, upravit záběry</small></button><button data-act="sbpull" role="menuitem">Načíst změny z Mariky<small>plán se bere z aplikace Marika</small></button><button data-act="sbdayreset" role="menuitem">Seřadit den podle Mariky<small>zruší ruční přeskládání dne</small></button>""")
# okna a akce
R("""  if(s.kind==="small"){""", """  var sbh=sbSheetHTML(s);if(sbh!==null)return sbh;
  if(s.kind==="small"){""")
R("""function act(a,id,el){
  var d=day(), x=id?rowById(id):null;""", """function act(a,id,el){
  if(el&&sbAct(a,el))return;
  var d=day(), x=id?rowById(id):null;""")
R('"login","dologin"].indexOf(a)<0)return;', '"login","dologin","sbview","sbvgo"].indexOf(a)<0)return;')
R("cacheLoad(); render(); webSubscribe();\n}", "cacheLoad(); render(); webSubscribe(); sbStart();\n}")
# přepínač storyboard / klasické zobrazení
R("""''))+'</div>'+\n    '<div class="slot s-clock">""", """''))+sbPrintBtn()+sbModeBtn()+'</div>'+\n    '<div class="slot s-clock">""")
R("function render(){zoomApply();", "function render(){var __c=null;if(ui.sbClassic&&!CHR_D){__c=sbCollapse(day());if(__c)CHR_D=__c;}try{return renderCore();}catch(err){console.error(err);try{toast('Chyba zobrazení: '+(err&&err.message||err));}catch(_){}}finally{if(__c)CHR_D=null;try{sbSelPaint();}catch(_){}try{sbSimPaint();}catch(_){}}}\nfunction renderCore(){zoomApply();")
R("function rowHTML(r){", "function rowHTML(r){if(r.sbVirt&&canEdit){canEdit=false;try{return rowHTML(r);}finally{canEdit=true;}}")
R('"sbview","sbvgo"].indexOf(a)<0)return;', '"dayprev","daynext","sbview","sbvgo","sbspx","sbspgo","sbmode","sbpk","sbcgo","sbpkdone","sbprint","sbselopen","sbselx","sbcmx","sbcmdays","sbcmback2","sbprmode","sbprunit","sbprsave","sbprsavex","sbprlay","sbprsel","sbprall","sbprgo"].indexOf(a)<0)return;')
# sledující mohou listovat nadcházejícími dny
R("if(!canEdit&&!standalone){var vd=viewerDay(); if(vd)ui.dayId=vd.id;}","if(!canEdit&&!standalone&&!sbVPick()){var vd=viewerDay(); if(vd)ui.dayId=vd.id;}")
R("var DS=daysSorted();var opts=","var DS=sbVDays(daysSorted());var opts=")
R("var tools=(canEdit||standalone?'<span class=\"daynav\">","var tools=(canEdit||standalone||DS.length>1?'<span class=\"daynav\">")
R("var DS2=daysSorted(),cI=DS2.indexOf(d)","var DS2=sbVDays(daysSorted()),cI=DS2.map(function(x){return x.id;}).indexOf(d.id)")
# styly
i = s.index("</style>")
s = s[:i] + css + "\n" + s[i:]
open(OUT, "w", encoding="utf-8").write(s)
print("storyboard/index.html sestaven (%d kB)" % (len(s) // 1024))
