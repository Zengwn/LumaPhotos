from PIL import Image
from pathlib import Path
import sys
stage=Path(sys.argv[1])
Image.open('assets/icon.png').convert('RGBA').save(stage/'icon.ico',sizes=[(n,n) for n in (16,24,32,48,64,128,256)])
root=stage/'Luma-Windows'
with (stage/'uninstall.nsh').open('w',encoding='utf-8-sig') as f:
 for p in sorted(root.rglob('*'),key=lambda p:len(p.parts),reverse=True):
    verb='Delete' if p.is_file() else 'RMDir'
    f.write(verb+' "$INSTDIR\\'+str(p.relative_to(root)).replace('/','\\')+'"\n')

# NSIS artwork at twice normal resolution, with supersampled contours.
from PIL import ImageDraw
import math
def landscape(w,h,header=False):
    scale=4
    im=Image.new('RGB',(w*scale,h*scale),'white')
    d=ImageDraw.Draw(im)
    def box(*coords):return tuple(round(n*scale) for n in coords)
    def mix(a,b,t):return tuple(round(x*(1-t)+y*t) for x,y in zip(a,b))
    if not header:
        for y in range(h*scale):
            t=y/(h*scale)
            color=mix((225,241,255),(255,235,221),min(1,t*2))
            d.line((0,y,w*scale,y),fill=color)
        d.ellipse(box(77,100,131,154),'#fffdf1')
        for y,col,phase,amp in [(152,'#c2c9f5',2,15),(166,'#889fed',0,16),(181,'#526ed1',3,13)]:
            pts=[(x,y+amp*math.sin(x/33+phase)+4*math.cos(x/10+phase)+1.3*math.sin(x/4)) for x in range(-1,w+2)]
            d.polygon([box(x,y1) for x,y1 in pts]+[box(w,h),box(0,h)],col)
        for y in range(183*scale,h*scale):
            d.line((0,y,w*scale,y),mix((137,207,246),(44,76,183),(y/scale-183)/(h-183)))
        for i in range(35):
            x=104+math.sin(i*13)*(3+i*.52)
            y=184+i*1.45
            d.line(box(x-i%7-2,y,x+i%8+1,y),'#ffeecc',2)
        for x,y,r in [(37,118,4),(50,111,3),(55,124,2)]:
            d.line(box(x-r,y-1,x,y+1,x+r,y-2),'#455686',3)
        for pts,c in [([(0,180),(21,190),(40,196),(51,202),(70,209),(0,212)],'#374fa1'), ([(w,209),(136,216),(122,226),(94,238),(50,247),(0,265),(0,h),(w,h)],'#293f90'), ([(0,229),(42,246),(89,257),(w,265),(w,h),(0,h)],'#192f70')]:
            d.polygon([box(*p) for p in pts],c)
    x,y,size=(115,28,36) if header else (82,52,46)
    logo=Image.open('assets/icon.png').convert('RGBA').resize((scale*size,)*2,Image.Resampling.LANCZOS)
    im.paste(logo,box(x-size/2,y-size/2),logo)
    return im.resize((w*2,h*2),Image.Resampling.LANCZOS)
landscape(164,314).save(stage/'welcome.bmp')
landscape(150,57,True).save(stage/'header.bmp')
