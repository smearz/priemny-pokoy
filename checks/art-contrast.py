# Offline measurements on PNG pairs. Install Pillow and NumPy to repeat.
from pathlib import Path
import xml.etree.ElementTree as ET
from itertools import combinations
from PIL import Image
import numpy as np,sys,json,math,csv
before=Path('reports/ui/before-art')
after=Path(sys.argv[1] if len(sys.argv)>1 else 'reports/ui/after-art')
sizes=[d.name for d in after.iterdir() if d.is_dir() and (d/'geometry.json').exists()]
assert len(sizes)==6 and '1280x720' in sizes
for s in sizes:
 a,b=[json.loads((d/s/'geometry.json').read_text()) for d in (before,after)]
 assert not a['errors'] and not b['errors']
 if a!=b:
  for i,(l,r) in enumerate(zip(a['boards'],b['boards'])):
   if l!=r:print('DIFFERENCE',s,i,l['rect'],r['rect'])
  raise AssertionError('Geometry: '+s)
print('patient starts',len(sizes)*14)
s='1280x720'
a=json.loads((before/s/'geometry.json').read_text())
def read(d):
 return np.asarray(Image.open(d).convert('RGB')).astype('float32')
def lum(rgb):
 v=rgb/255
 return np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)@np.array([.2126,.7152,.0722])+.05
def measure(im,pt,b,r):
 x,y=pt[0]-math.floor(b['x']),pt[1]-math.floor(b['y'])
 rad=r*b['width']/760
 d=math.ceil(rad*2.35)
 u=max(0,int(x)-d);v=max(0,int(y)-d)
 sub=im[v:int(y)+d+1,u:int(x)+d+1]
 yy,xx=np.ogrid[v:v+sub.shape[0],u:u+sub.shape[1]]
 radius=((xx+.5-x)**2+(yy+.5-y)**2)**.5
 inner=sub[radius<rad]
 outer=sub[(radius>1.17*rad)&(radius<1.78*rad)]
 lo,hi=np.percentile(inner,[5,95])
 mid=np.median(outer)
 return float(max(mid/lo,hi/mid))
def zone_region(k,shape):
 # Exclude changing portrait / blood pixels outside the projected author overlay.
 b=k['b']
 yy,xx=np.ogrid[:shape[0],:shape[1]]
 sx=b['width']/760
 x=(xx+.5+math.floor(b['x'])-b['x'])/sx
 y=(yy+.5+math.floor(b['y'])-b['y'])/sx
 region=np.zeros(shape,dtype=bool)
 for item in ET.fromstring('<g>'+k['mask']+'</g>'):
  width=float(item.get('stroke-width'))*.5+1.5/sx
  if item.tag=='circle':
   r=float(item.get('r'))
   dist=np.hypot(x-float(item.get('cx')),y-float(item.get('cy')))
   region |= (abs(dist-r)<=width) if item.get('fill')=='none' else (dist<=r+width)
  else:
   assert item.tag=='polyline'
   pts=[list(map(float,p.split(','))) for p in item.get('points').split()]
   for (u,v),(tx,ty) in zip(pts,pts[1:]):
    i=slice(max(0,int((min(v,ty)-width)*sx)-2),int((max(v,ty)+width)*sx)+3)
    j=slice(max(0,int((min(u,tx)-width)*sx)-2),int((max(u,tx)+width)*sx)+3)
    a=x[:,j]-u;c=y[i,:]-v
    dx=tx-u;dy=ty-v
    t=np.clip((a*dx+c*dy)/max(1e-10,dx*dx+dy*dy),0,1)
    region[i,j] |= (a-t*dx)**2+(c-t*dy)**2 <= width*width
 return region
rows=[];masks=[];lines=[];outside=[]
for k in a['rows']:
 n=k['name'];b=k['b'];st=k['stage'];t=st['tool']
 pair=[];both=[]
 for d in [before,after]:
  rgb=read(d/s/(n+'.png'));over=read(d/s/(n+'-zones.png'))
  pair.append(lum(rgb))
  both.append(np.max(abs(rgb-over),axis=2)>12)
 # Identical logical masks are checked above. A tint may blend with the artwork.
 region=zone_region(k,both[0].shape)
 union=((both[0]|both[1])&region).sum();same=(both[0]&both[1]&region).sum()
 assert union>0,n
 masks.append([n,round(float(same/union),4)])
 for j,pt in enumerate(st['points']):
  r={'gauze_wipe':35,'applicator':11,'tweezers':17 if n.startswith('04-') else 32,'pressure_pad':38,'syringe':19,'support':19}.get(t,18)
  if st['polyline'] and j:r=14
  if t=='medical_tape' and j%2:r=14
  if not j and any(z['kind']=='pickup' for z in st['zones']):r=22
  x,y=[measure(im,pt,b,r) for im in pair]
  rows.append([n,j+1,*[round(m,3) for m in pt],round(x,3),round(y,3),round(y-x,3)])
 for j,pt in enumerate(st['polyline']):
  x,y=[measure(im,pt,b,5.5) for im in pair]
  lines.append([n,j+1,*[round(m,3) for m in pt],round(x,3),round(y,3),round(y-x,3)])
 for pt in st['points']+st['polyline']:
  if (pt[0]-b['left']-st['tolerance'])/b['width']>.70 and (pt[1]-b['top']-st['tolerance'])/b['height']<.2:outside.append(n)
for key,group in [('contrast',rows),('paths',lines),('masks',masks)]:
 with open(after/(key+'.csv'),'w') as f:
  w=csv.writer(f);w.writerow(['Шаг','Точка','X','Y','До','После','Изменение'] if key!='masks' else ['Шаг','Пересечение / объединение']);w.writerows(group)
 if key=='masks':
  print('overlays',len(group),'median IoU',np.median([r[1] for r in group]),'min IoU',min(group,key=lambda x:x[1]),'headrest overlaps',outside);continue
 drift=[r for r in group if abs(r[-1])>.25]
 print(key,len(group),'identical',sum(abs(r[-1])<.001 for r in group),'mean',*[round(np.mean([r[i] for r in group]),3) for i in [-3,-2]],'drift',len(drift), 'max',max(abs(r[-1]) for r in group))
 print(str(sorted(drift,key=lambda r:-abs(r[-1]))[:10])[:880])

# All figures are laid out in the same six-column grid, with their feet aligned.
img=read(after/s/'silhouettes.jpg').mean(axis=2)<80
h,w=img.shape[0]//3,img.shape[1]//6
shapes=[img[round(i*len(img)/3):round(i*len(img)/3)+h,round(j*img.shape[1]/6):round(j*img.shape[1]/6)+w] for i in range(3) for j in range(6)]
assert all(x.mean()>.05 for x in shapes)
names=[row['name'] for row in json.loads(Path('data/characters.json').read_text())]
pairs=sorted((round(float((a&b).sum()/(a|b).sum()),4),names[i],names[j]) for (i,a),(j,b) in combinations(enumerate(shapes),2))
assert len(pairs)==153 and pairs[-1][0]<1
with open(after/'silhouettes.csv','w') as f:
 w=csv.writer(f);w.writerow(['Пересечение / объединение','Первый','Второй']);w.writerows(reversed(pairs))
print('silhouettes',len(shapes),'closest',pairs[-1],'median',pairs[len(pairs)//2][0])

phase=after/'phase'
if (phase/'after-1.png').exists():
 a,b=[json.loads((phase/(k+'.json')).read_text()) for k in ('before','after')]
 assert a==b
 target=a['step']['points'][0]
 for opacity in ['0.6','0.8','1']:
  x,y=[measure(lum(read(phase/(k+'-'+opacity+'.png'))),target,a['b'],38) for k in ('before','after')]
  print('Krylov at',opacity,'before/after',round(x,3),round(y,3),'delta',round(y-x,3))
