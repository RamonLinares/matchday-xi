"""Tailor a clothed MakeHuman athlete and retarget CMU motion onto a skinned glTF."""
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation as R
from capture import capture
import json, struct, subprocess, re, sys

data=Path('.assets/mpfb2-2.0.18/src/mpfb/data')
system=Path('.assets/system')
def obj(path):
    v,uv,faces,groups=[],[],{},{}
    group='main'
    for line in path.read_text().splitlines():
        p=line.split()
        if not p: continue
        if p[0]=='v': v.append(p[1:4])
        if p[0]=='vt': uv.append(p[1:3])
        if p[0]=='g': group=p[1]
        if p[0]=='f':
            f=[tuple(int(i)-1 for i in t.split('/')[:2]) for t in p[1:]]
            groups.setdefault(group,set()).update(i for i,j in f)
            for i in range(1,len(f)-1): faces.setdefault(group,[]).append([f[0],f[i],f[i+1]])
    return np.array(v,float),np.array(uv,float),{k:np.array(f) for k,f in faces.items()},groups
base,baseuv,body,groups=obj(data/'3dobjs/base.obj')
def target(name):
    t=np.loadtxt(data/'targets'/(name+'.target.gz'))
    d=np.zeros_like(base)
    d[t[:,0].astype(int)]=t[:,1:]
    return d
def feature(name):
    return sum(a*target('expression/units/'+k+'/'+name) for k,a in ethnic.items())
ethnic={'caucasian':.55,'african':.27,'asian':.18}
male={k:target('macrodetails/'+k+'-male-young') for k in ethnic}
human=base+sum(male[k]*a for k,a in ethnic.items())
human+=.85*target('macrodetails/universal-male-young-maxmuscle-averageweight')
diffs=[feature('mouth-open'),feature('mouth-corner-puller')+.35*feature('mouth-elevation')+.22*(feature('eye-right-slit')+feature('eye-left-slit')),
       feature('eye-right-closure')+feature('eye-left-closure'),male['african']-male['caucasian'],male['asian']-male['caucasian']]
for d in diffs[3:]:
    # Remove stature from the ancestry targets before combining facial proportions.
    d-=d[sorted(groups['joint-l-eye'] | groups['joint-r-eye'])].mean(0)
    d*=np.clip((human[:,1:2]-5.65)/.63,0,1)
ids=sorted(groups['body'])
scale=1.84/np.ptp(human[ids,1])
origin=np.array([0,human[ids,1].min()-.22,0])
v=(human-origin)*scale
deltas=np.array(diffs)*scale
names=['Open','Smile','Blink','FaceA','FaceB']
rigpath=data/'rigs/standard'
rig=json.loads((rigpath/'rig.mixamo.json').read_text())['bones']
def short(k):return k.replace('mixamorig:','')
bones=[short(k) for k in rig]
parents={short(k):short(b['parent']) for k,b in rig.items()}
def point(p):
    idx=sorted(groups[p['cube_name']]) if 'cube_name' in p else p['vertex_indices']
    return v[idx].mean(0)
joints={short(k):point(b['head']) for k,b in rig.items()}
weights=np.zeros((len(v),len(bones)))
for k,pairs in json.loads((rigpath/'weights.mixamo.json').read_text())['weights'].items():
    for i,w in pairs:weights[i,bones.index(short(k))]=w
weights/=np.maximum(1e-8,weights.sum(1,keepdims=True))
tree=cKDTree(v[ids])
def transfer(x):
    dist,nearest=tree.query(x,6)
    w=1/(.00003+dist**2)
    return (weights[np.array(ids)[nearest]]*w[:,:,None]).sum(1)/w.sum(1,keepdims=True)
def garment(name):
    folder=system/name
    _,uv,f,_=obj(next(folder.glob('*.obj')))
    lines=next(folder.glob('*.mhclo')).read_text().splitlines()
    mult=np.ones(3)
    records=[]
    for line in lines:
        bits=line.strip().split()
        if not bits:continue
        if bits[0] in ('x_scale','y_scale','z_scale'):
            a='xyz'.index(bits[0][0])
            mult[a]=abs(human[int(bits[1]),a]-human[int(bits[2]),a])/float(bits[3])
        if bits[0].isnumeric() and len(bits)==9:records.append(bits)
        elif bits[0].isnumeric() and len(bits)==1:records.append([bits[0]]*3+[1,0,0,0,0,0])
        if bits[0]=='delete_verts':break
    arr=np.array(records,float)
    idx=arr[:,:3].astype(int)
    w=arr[:,3:6,None]
    x=(v[idx]*w).sum(1)+arr[:,6:]*scale*mult
    return x,uv,np.concatenate(list(f.values())),(deltas[:,idx]*w).sum(2)
def islands(x,f):
    edges=f[:,:,0]
    graph=coo_matrix((np.ones(edges.size),(edges.ravel(),np.roll(edges,1,1).ravel())),shape=(len(x),len(x)))
    return connected_components(graph,directed=False)[1]
if '--inspect' in sys.argv:
    print('height',v[ids,1].max(),'missing weights',sum(weights[ids].sum(1)<.999))
    for k,j in joints.items():
        if not k.startswith('Right'): print(k,j.round(3))
    for name in ['clothes/male_casualsuit06','clothes/male_casualsuit04','clothes/shoes02','eyes/high-poly','hair/short01','hair/short02','teeth/teeth_base']:
        x,uv,f,d=garment(name)
        isles=islands(x,f)
        print(name,len(x),len(f),x.min(0).round(3),x.max(0).round(3))
        for i in np.argsort(-np.bincount(isles))[:4]:
            z=x[isles==i]
            print(i,len(z),z.min(0).round(3),z.max(0).round(3))
    exit()

# Buffers are embedded so the game can be opened from file:// without fetching textures.
doc={k:[] for k in ('nodes','meshes','materials','bufferViews','accessors','images','textures','animations')}
doc.update(asset=dict(version='2.0',generator='Matchday XI',copyright='MakeHuman CC0, CMU Graphics Lab motion data. Adapted kit and boots from Low Poly Soccer Player by PropShop, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ https://www.fab.com/listings/49664d36-acb5-4187-b14c-19db96ec4859'),scene=0,scenes=[{'nodes':[]}])
binary=bytearray()
def add(index,record):
    doc[index].append(record)
    return len(doc[index])-1
def view(blob):
    off=len(binary)
    binary.extend(blob)
    binary.extend(bytes(-len(blob)%4))
    return add('bufferViews',dict(buffer=0,byteOffset=off,byteLength=len(blob)))
def acc(array,dtype='f',bounds=False):
    a=np.asarray(array,dtype)
    d=dict(bufferView=view(a.tobytes()),componentType={'f':5126,'H':5123,'B':5121}[dtype],
           count=len(a),type={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[a.size//len(a)])
    if bounds:
        mat=a.reshape(len(a),-1)
        d.update(min=mat.min(0).tolist(),max=mat.max(0).tolist())
    return add('accessors',d)
for k in bones:
    node=dict(name=k,translation=(joints[k]-joints.get(parents[k],0)).tolist())
    children=[bones.index(n) for n in bones if parents[n]==k]
    if children: node['children']=children
    add('nodes',node)
doc['scenes'][0]['nodes'].append(bones.index('Hips'))
ibm=np.repeat(np.eye(4)[None],len(bones),0)
ibm[:,3,:3]=-np.array(list(joints.values()))
doc['skins']=[dict(joints=list(range(len(bones))),inverseBindMatrices=acc(ibm.reshape(-1,16)),skeleton=bones.index('Hips'))]

def material(label,path=None,size=512,alpha=False,color=(1,1,1),rough=.8):
    props=dict(metallicFactor=0,roughnessFactor=rough,baseColorFactor=[*color,1])
    mat=dict(name=label,pbrMetallicRoughness=props,doubleSided=True)
    if path:
        image=next(system.glob(path))
        data=subprocess.check_output(['ffmpeg','-v','error','-i',str(image),'-vf',f'scale={size}:-1:flags=lanczos','-q:v','3','-c:v','png' if alpha else 'mjpeg','-f','image2pipe','-'])
        source=add('images',dict(bufferView=view(data),mimeType='image/png' if alpha else 'image/jpeg'))
        props['baseColorTexture']=dict(index=add('textures',dict(source=source)))
        if alpha: mat.update(alphaMode='MASK',alphaCutoff=.35)
    return add('materials',mat)
def part(label,x,f,uv,w,mat,delta=None,cloth=False):
    if not len(f):raise Exception('empty '+label)
    # Share normals across UV seams.
    corners=f[:,:,0]
    tri=x[corners]
    fn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    normals=np.zeros_like(x)
    for i in range(3):np.add.at(normals,corners[:,i],fn)
    normals/=np.maximum(1e-10,np.linalg.norm(normals,axis=1,keepdims=True))
    mappings,index=np.unique(f.reshape(-1,2),axis=0,return_inverse=True)
    src,tex=mappings.T
    weights4=w[src]
    j=np.argsort(-weights4)[:,:4]
    w4=np.take_along_axis(weights4,j,axis=1)
    w4/=w4.sum(1,keepdims=True)
    j[w4==0]=0
    assert np.isfinite(w4).all()
    coords=uv[tex].copy()
    coords[:,1]=1-coords[:,1]
    attr=dict(POSITION=acc(x[src],bounds=True),NORMAL=acc(normals[src]),TEXCOORD_0=acc(coords),
              JOINTS_0=acc(j,'B'),WEIGHTS_0=acc(w4))
    # Ambient occlusion in the folds of the shirt and around the facial features.
    if cloth or label=='Body':
        p,q=corners.ravel(),np.roll(corners,1,1).ravel()
        vec=x[q]-x[p]
        facing=(normals[p]*vec).sum(1)/np.maximum(.00001,np.linalg.norm(vec,axis=1))
        mean=np.bincount(p,weights=facing,minlength=len(x))/np.maximum(np.bincount(p,minlength=len(x)),1)
        shade=np.clip(.965-1.6*mean,.38,1.)
        attr['COLOR_0']=acc(np.repeat(shade[src,None],3,1))
    prim=dict(attributes=attr,material=mat,indices=acc(index.ravel(),'H'))
    mesh=dict(name=label,primitives=[prim])
    if delta is not None:
        prim['targets']=[{'POSITION':acc(d[src],bounds=True)} for d in delta]
        mesh.update(weights=[.08,.35,0,0,0],extras={'targetNames':names})
    node=add('nodes',dict(name=label,mesh=add('meshes',mesh),skin=0))
    doc['scenes'][0]['nodes'].append(node)
    print(label,len(src),len(f))

# Only the exposed parts of the core mesh ship. Restore the lower legs below the shorts.
suit='clothes/male_casualsuit06'
masked=next((system/suit).glob('*.mhclo')).read_text().split('delete_verts')[1]
hide=np.zeros(len(v),bool)
for a,b in re.findall(r'(\d+)(?:\s*-\s*(\d+))?',masked):
    hide[int(a):int(b or a)+1]=True
bf=body['body']
y=v[bf[:,:,0],1].mean(1)
open_skin=((~hide[bf[:,:,0]]).any(1)&(y>1.045))|((y<.759)&(y>.089))
socks=y<.485
skin=material('Skin','skins/young_caucasian_male/*diffuse.png',2048,rough=.65)
body_v=v.copy()
for side in ('Left','Right'):
    start=joints[side+'Arm']
    axis_arm=joints[side+'ForeArm']-start
    along=((v-start)@axis_arm)/(axis_arm@axis_arm)
    radial=v-start-along[:,None]*axis_arm
    sleeve=np.clip((.65-along)*4,0,1)*(np.linalg.norm(radial,axis=1)<.127)*(along>-.23)
    body_v-=radial*sleeve[:,None]*.24
    thigh=joints[side+'UpLeg']
    axis_leg=joints[side+'Leg']-thigh
    projection=thigh+(((v-thigh)@axis_leg)/(axis_leg@axis_leg))[:,None]*axis_leg
    tuck=np.clip((v[:,1]-.663)*17,0,1)*(v[:,1]<.85)*(v[:,0]*thigh[0]>0)
    body_v+=(projection-v)*tuck[:,None]*.26
neck=np.clip((1.612-v[:,1])*13,0,1)*(v[:,1]>1.45)*(abs(v[:,0])<.129)
body_v[:,2]-=neck*np.maximum(0,v[:,2]-.048)*.65
edge=np.intersect1d(bf[open_skin&~socks,:,0],bf[open_skin&socks,:,0])
body_v[edge,1]=.484
part('Body',body_v,bf[open_skin&~socks],baseuv,weights,skin,deltas)
sockv=body_v.copy()
sockv[:,0]+=(v[:,0]-.17*np.sign(v[:,0]))*.06
sockv[:,2]+=(v[:,2]-.01)*.06
suv=np.column_stack([np.abs(v[:,0])*3,np.clip((v[:,1]-.08)/.41,0,1)])
sf=bf[open_skin&socks].copy()
sf[:,:,1]=sf[:,:,0]
part('Socks',sockv,sf,suv,weights,material('Socks',color=(.58,.018,.03)))
# PropShop's FBX is a static T pose. Fit only the jersey, shorts and studded boots
# to the athlete's A pose and skin each to its own anatomical region.
prop=np.load('.assets/prop.npz')
src=prop['v']
uv,texids=np.unique(prop['uv'].round(6),axis=0,return_inverse=True)
f=prop['faces'].copy()
f[:,:,1]=texids[f[:,:,1]]
_,inverse=np.unique(src.round(5),axis=0,return_inverse=True)
component=islands(np.arange(inverse.max()+1),inverse[f[:,:,0,None]])[inverse]
tri=component[f[:,0,0]]
atlas=material('Kit','../prop/textures/*.png',1254,rough=.72)
x=src.copy()
assert sum(component==1)==513 and sum(component==2)==387
shirt=f[tri==1]
pants=f[tri==2]
sg=np.sign(src[:,0])
def ss(a,b,val):
    t=np.clip((val-a)/(b-a),0,1)
    return t*t*(3-2*t)
arm=ss(.143,.265,abs(src[:,0]))*ss(1.235,1.353,src[:,1])
x[:,1]=src[:,1]*.997+.076
x[:,2]=src[:,2]*.94+.026
hem=1-ss(.92,1.10,src[:,1])
x[:,2]+=hem*(src[:,2]*.166+.004)
x[:,0]*=1+.026*hem
x[:,0]=src[:,0]*1.045
neckfit=ss(1.43,1.52,src[:,1])*(1-ss(.075,.165,abs(src[:,0])))
x[:,2]+=neckfit*.027
x[:,1]+=neckfit*.014
for side,s in [('Left',1),('Right',-1)]:
    rot=R.from_euler('z',-s*.856)
    pos=rot.apply((src-[s*.19,1.411,-.061])*[1,1.12,1.12])+joints[side+'Arm']
    mix=(arm*(sg==s))[:,None]
    x=x*(1-mix)+pos*mix
w=transfer(x)
for side,s in [('Left',1),('Right',-1)]:
    # Preserve the shape of the sleeve and keep arm motion away from the torso.
    amount=(sg==s)*ss(.183,.278,abs(src[:,0]))*ss(1.25,1.33,src[:,1])
    w*=1-amount[:,None]
    w[:,bones.index(side+'Arm')]+=amount
part('Jersey',x,shirt,uv,w,atlas,cloth=True)
x=src.copy()
x[:,1]=.69+(x[:,1]-.50)*.681
x[:,0]*=1.056
x[:,0]+=sg*.038*(1-ss(.69,.989,x[:,1]))
x[:,2]=src[:,2]*1.06+.021+.033*(1-ss(.7,.944,x[:,1]))
x[:,2]=(x[:,2]-.01)*(1-.17*ss(.935,1.008,x[:,1]))+.01
w=transfer(x)
for side,s in [('Left',1),('Right',-1)]:
    amount=(sg==s)*(1-ss(.814,.989,x[:,1]))
    w*=1-amount[:,None]
    w[:,bones.index(side+'UpLeg')]+=amount
part('Shorts',x,pants,uv,w,atlas,cloth=True)
boot_ids=[i for i in np.unique(component) if src[component==i,1].max()<.16]
boot=f[np.isin(tri,boot_ids)]
x=src.copy()
w=np.zeros((len(x),len(bones)))
for side,s in [('Left',1),('Right',-1)]:
    use=sg==s
    x[use]=(src[use]-[s*.101,.091,-.042])*[.96,1,.95]+joints[side+'Foot']
    w[use,bones.index(side+'Foot')]=1
part('Boots',x,boot,uv,w,atlas,cloth=True)
for label,folder,tex,size,alpha in [
        ('Eyes','eyes/high-poly','eyes/materials/brown_eye.png',512,True),
        ('Brows','eyebrows/eyebrow006','eyebrows/eyebrow006/*.png',256,True),
        ('Teeth','teeth/teeth_base','teeth/teeth_base/teeth.png',256,False)]:
    x,uv,f,d=garment(folder)
    w=np.zeros((len(x),len(bones)))
    w[:,bones.index('Head')]=1
    if label=='Brows':x[:,2]+=.0015
    part(label,x,f,uv,w,material(label,tex,size,alpha,rough=.35 if label=='Eyes' else .75),d)
for i,k in enumerate(['short01','short02','afro01','short04']):
    x,uv,f,d=garment('hair/'+k)
    w=np.zeros((len(x),len(bones)))
    w[:,bones.index('Head')]=1
    x+=(x-[0,1.767,.045])*.037
    part('Hair'+str(i),x,f,uv,w,material('Style'+str(i),'hair/'+k+'/*diffuse.png',512,True),d)
    # Other styles are selected by the game. Keep them out of the default GLB scene.
    if i:doc['scenes'][0]['nodes'].pop()

def unit(v):
    return v/np.linalg.norm(v)
def between(a,b):
    a,b=unit(a),unit(b)
    return R.from_quat(np.r_[np.cross(a,b),1+np.dot(a,b)])
def axis(x,hint):
    x=unit(x)
    y=unit(np.cross(hint,x))
    return R.from_matrix(np.stack([x,y,np.cross(x,y)],1))
def animation(name,file,start,end,stride,turn=0):
    xyz,rot=capture(file)
    frames=np.arange(start,end+1,stride)
    t=(frames-start)/120.
    global_rot={}
    facing=R.from_euler('y',turn,degrees=True)
    for k in bones:
        orig={'Spine':'LowerBack','Spine1':'Spine','Spine2':'Spine1','Neck':'Neck1'}.get(k,k)
        if orig not in rot:continue
        global_rot[k]=facing*rot[orig][frames]*rot[orig][0].inv()
    # Align MakeHuman's bent rest elbows with the capture's T pose.
    for side,s in [('Left',1),('Right',-1)]:
        def vec(a,b):return joints[side+b]-joints[side+a]
        upper=vec('Arm','ForeArm')
        lower=vec('ForeArm','Hand')
        for k,direction in [('Arm',upper),('ForeArm',lower),('Hand',lower)]:
            bind=axis([s,0,0],[0,0,1])*axis(direction,lower if k=='Arm' else -upper).inv()
            global_rot[side+k]=global_rot[side+k]*bind
        for k,direction in [('UpLeg',vec('UpLeg','Leg')),('Leg',vec('Leg','Foot'))]:
            global_rot[side+k]=global_rot[side+k]*between(direction,[0,-1,0])
    anim=dict(name=name,samplers=[],channels=[])
    time=acc(t,bounds=True)
    def channel(k,field,vals):
        if name=='Run': # remove the last few degrees of capture drift at the stride boundary
            if field=='rotation':vals[np.sum(vals*vals[0],1)<0]*=-1
            vals=vals+(vals[0]-vals[-1])*np.linspace(0,1,len(vals))[:,None]
        if field=='rotation':
            vals/=np.linalg.norm(vals,axis=1,keepdims=True)
            for i in range(1,len(vals)):
                if vals[i-1]@vals[i]<0:vals[i]*=-1
        anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=bones.index(k),path=field)))
        anim['samplers'].append(dict(input=time,output=acc(vals)))
    for k,q in global_rot.items():
        par=parents[k]
        local=global_rot[par].inv()*q if par else q
        channel(k,'rotation',local.as_quat())
    # Clamp to the soles at support. Preserve the recorded bounce in flight.
    lift=[]
    for side in ['Left','Right']:
        hip=global_rot['Hips'].apply(joints[side+'UpLeg']-joints['Hips'])
        knee=hip+global_rot[side+'UpLeg'].apply(joints[side+'Leg']-joints[side+'UpLeg'])
        foot=knee+global_rot[side+'Leg'].apply(joints[side+'Foot']-joints[side+'Leg'])
        for z in [-.05,.14]:
            lift.append(-(foot+global_rot[side+'Foot'].apply([0,-.093,z]))[:,1])
    pos=np.tile(joints['Hips'],(len(t),1))
    pos[:,1]=np.max(lift,0)
    if name=='Run':
        pos[:,1]=np.maximum(pos[:,1],1.016+.056*(xyz['Hips'][frames,1]-17))
    channel('Hips','translation',pos)
    add('animations',anim)

if '--rest' not in sys.argv:
    animation('Run','run',5,89,3)
    animation('Celebrate','happy',157,529,4)
    animation('Joy','joy',1370,1730,4,90)
    animation('Applause','cheer',70,310,4)
for mesh in doc['meshes']:
    for prim in mesh['primitives']:
        elements=[prim['attributes'],*prim.get('targets',[])]
        for item in elements:
            for a in item.values():doc['bufferViews'][doc['accessors'][a]['bufferView']]['target']=34962
        doc['bufferViews'][doc['accessors'][prim['indices']]['bufferView']]['target']=34963
doc['buffers']=[dict(byteLength=len(binary))]
header=json.dumps(doc,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
out=Path('src/footballer.glb')
out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON')+header+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
print(out,out.stat().st_size)
