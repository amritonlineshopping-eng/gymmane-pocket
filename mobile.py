"""Apply once to upstream GymMane 2.9.0 CanvasKit output. GPL-3.0-only."""
from pathlib import Path
p=Path('main.dart.js')
js=p.read_text()
def change(old,new):
    global js
    assert js.count(old)==1,old
    js=js.replace(old,new)
for var in ['q','r']:
    ratio=var+'.window.devicePixelRatio'
    change(ratio,'(window.gmMobile ? Math.min(2,'+ratio+') : '+ratio+')')
change('return s.j2$&&A.r6(A.jJ())!=null&&B.b.l','return !window.gmMobile&&s.j2$&&A.r6(A.jJ())!=null&&B.b.l')
change('if(!$.zm)q.push(B.an)','if(window.gmMobile||!$.zm)q.push(B.an)')
change('i=$.zm,h=n.e','i=$.zm&&!window.gmMobile,h=n.e')
# CanvasKit can parse the exercise paths directly. Keep a recreatable path
# factory because Flutter releases native handles between frames.
change('b=A.cAA(g)\nb.c=B.qO', '''b=window.gmMobile?A.gmExercisePath(g):A.cAA(g)
b.c=B.qO''')
change('cAA(a){var s,r,q,p,o','''gmExercisePath(svg){
 const kit=window.flutterCanvasKit
 if(!kit?.Path?.MakeFromSVGString)return A.cAA(svg)
 const path=A.bY($.af().r)
 path.b={$0:function(){
   const native=kit.Path.MakeFromSVGString(svg)
   if(!native)return A.cAA(svg).giq()
   try{return A.cqJ(native,B.qO)}finally{native.delete()}
 }}
 return path
},
cAA(a){var s,r,q,p,o''')
p.write_text(js)
