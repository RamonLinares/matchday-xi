"""Read the MotionBuilder BVH release of Carnegie Mellon's optical motion capture."""
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation as R
import io, re

def capture(name):
    hierarchy,clip=Path('.assets/'+name+'.bvh').read_text().split('MOTION')
    nodes,offsets,parents=[],{},{}
    stack=[]
    for line in hierarchy.splitlines():
        bits=line.strip().split()
        if not bits: continue
        if bits[0] in ('ROOT','JOINT','End'):
            node = bits[1] if bits[0]!='End' else ''
            if node:
                parents[node]=stack[-1] if stack else None
                nodes.append(node)
        if bits[0]=='{': stack.append(node)
        if bits[0]=='}': stack.pop()
        if bits[0]=='OFFSET' and stack[-1]: offsets[stack[-1]]=np.array(bits[1:],float)
        if bits[0]=='CHANNELS': assert bits[-3:]==['Zrotation','Yrotation','Xrotation']
    arr=np.loadtxt(io.StringIO(clip.strip()),skiprows=2)
    rot,xyz={},{}
    for i,k in enumerate(nodes):
        rot[k]=R.from_euler('ZYX',arr[:,3+i*3:6+i*3],degrees=True)
        par=parents[k]
        if par:
            rot[k]=rot[par]*rot[k]
            xyz[k]=xyz[par]+rot[par].apply(offsets[k])
        else: xyz[k]=arr[:,:3].copy()
    return xyz,rot

if __name__=='__main__':
    for name in ['run','cheer','happy','joy']:
        pos,rot=capture(name)
        hips=pos['Hips']
        print(name,len(hips))
        for i in range(1,len(hips),10 if name=='run' else (60 if name=='cheer' else 100)):
            hands=[(pos[k][i]-hips[i]).round().astype(int).tolist() for k in ('LeftHand','RightHand')]
            print(i,hips[i].round().astype(int).tolist(),hands,round(rot['Hips'][i].as_euler('YXZ',degrees=True)[0]),round(pos['LeftFoot'][i,2]-hips[i,2],1))
