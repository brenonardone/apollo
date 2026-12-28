import json,struct,numpy as np
def glb(path,pos,nor,uv,idx,J,W,nomes,pais,P,morphs=(),extras=None,musc=None):
    q16=lambda a:np.concatenate([np.round(np.clip(a,-1,1)*32767),np.zeros((len(a),1))],1).astype(np.int16)
    q8=lambda a:np.concatenate([np.round(np.clip(a,-1,1)*127),np.zeros((len(a),1))],1).astype(np.int8)
    bins=[];views=[];acc=[]
    def add(a,typ,comp,target=None,mm=False,norm=False):
        b=a.tobytes();b+=b'\0'*(-len(b)%4);off=sum(map(len,bins));bins.append(b)
        v={'buffer':0,'byteOffset':off,'byteLength':len(b)}
        if target:v['target']=target
        if a.ndim==2 and target==34962:
            v['byteStride']=a.itemsize*a.shape[1]
        views.append(v);c={'bufferView':len(views)-1,'componentType':comp,'count':len(a),'type':typ}
        if mm:c['min']=a[:,:3].min(0).tolist();c['max']=a[:,:3].max(0).tolist()
        if norm:c['normalized']=True
        acc.append(c);return len(acc)-1
    f=np.float32
    Wq=np.round(W*255).astype(int);Wq[:,0]+=255-Wq.sum(1)
    at={'POSITION':add(q16(pos),'VEC3',5122,34962,True,True),'NORMAL':add(q8(nor),'VEC3',5120,34962,False,True),'TEXCOORD_0':add(np.round(np.clip(uv,0,1)*65535).astype(np.uint16),'VEC2',5123,34962,False,True),
        'JOINTS_0':add(J.astype(np.uint8),'VEC4',5121,34962),'WEIGHTS_0':add(Wq.astype(np.uint8),'VEC4',5121,34962,False,True)}
    if musc is not None:at['_MUSCULO']=add(np.stack([musc,musc*0,musc*0,musc*0],1).astype(np.uint8),'SCALAR',5121,34962)
    big=len(pos)>65535
    ix=add(idx.reshape(-1).astype(np.uint32 if big else np.uint16),'SCALAR',5125 if big else 5123,34963)
    tg=[{'POSITION':add(q16(d),'VEC3',5122,34962,True,True),'NORMAL':add(q8(n),'VEC3',5120,34962,False,True)} for _,d,n in morphs]
    ibm=np.tile(np.eye(4),(len(P),1,1));ibm[:,3,:3]=-P
    ib=add(ibm.reshape(-1,16).astype(f),'MAT4',5126)
    nodes=[{'name':n,'translation':(P[i]-(P[pais[i]] if pais[i]>=0 else 0)).tolist()} for i,n in enumerate(nomes)]
    for i,p in enumerate(pais):
        if p>=0:nodes[p].setdefault('children',[]).append(i)
    nodes.append({'name':'corpo','mesh':0,'skin':0})
    prim={'attributes':at,'indices':ix};mesh={'primitives':[prim]}
    if tg:prim['targets']=tg;mesh['weights']=[0]*len(tg);mesh['extras']={'targetNames':[m[0] for m in morphs]}
    g={'asset':{'version':'2.0','generator':'Apollo'},'extensionsUsed':['KHR_mesh_quantization'],'extensionsRequired':['KHR_mesh_quantization'],'scene':0,'scenes':[{'nodes':[0,len(nodes)-1]}],'nodes':nodes,'meshes':[mesh],
       'skins':[{'joints':list(range(len(P))),'inverseBindMatrices':ib,'skeleton':0}],'accessors':acc,'bufferViews':views,'buffers':[{'byteLength':sum(map(len,bins))}]}
    if extras:g['extras']=extras
    j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);b=b''.join(bins)
    open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(b))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(b),0x004E4942)+b)
def normais(V,T):
    n=np.zeros_like(V);c=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]])
    for k in range(3):np.add.at(n,T[:,k],c)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
