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
p.write_text(js)
