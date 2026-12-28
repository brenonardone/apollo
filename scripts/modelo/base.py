import json,gzip,numpy as np
import os
M=os.environ.get('MPFB2','mpfb2').rstrip('/')+'/'  # pasta anny/data/mpfb2 do pacote anny 0.6.2 (PyPI)
def carrega():
    V=[];UV=[];F=[];FT=[];g=None
    for l in open(M+'3dobjs/base.obj'):
        t=l.split()
        if not t: continue
        if t[0]=='v':V.append([float(x) for x in t[1:4]])
        elif t[0]=='vt':UV.append([float(x) for x in t[1:3]])
        elif t[0]=='g':g=t[1]
        elif t[0]=='f' and g=='body':
            p=[x.split('/') for x in t[1:]];F.append([int(x[0])-1 for x in p]);FT.append([int(x[1])-1 for x in p])
    return np.array(V)*.1,np.array(UV),F,FT
def alvo(n):
    I=[];D=[]
    for l in gzip.open(M+'targets/'+n+'.target.gz','rt'):
        t=l.split()
        if len(t)==4 and t[0][0]!='#':I.append(int(t[0]));D.append([float(x) for x in t[1:]])
    return np.array(I,int),np.array(D,float).reshape(-1,3)*.1
def aplica(V,n,k):
    I,D=alvo(n);V[I]+=D*k
RIG=json.load(open(M+'rigs/standard/rig.game_engine.json'));PESOS=json.load(open(M+'rigs/standard/weights.game_engine.json'))['weights']
GR=json.load(open(M+'mesh_metadata/basemesh_vertex_groups.json'))
def cubo(n):
    return [i for a,b in GR[n] for i in range(a,b+1)]
def juntas(V):
    nomes=[];
    def ord_(p):
        for k,v in RIG.items():
            if (v['parent'] or None)==p: nomes.append(k);ord_(k)
    ord_(None)
    P=np.array([V[cubo(RIG[n]['head']['cube_name'])].mean(0) if RIG[n]['head']['strategy']=='CUBE' else V[RIG[n]['head']['vertex_indices']].mean(0) for n in nomes])
    pais=[nomes.index(RIG[n]['parent']) if RIG[n]['parent'] else -1 for n in nomes]
    return nomes,pais,P
def corpo(mix):
    V,UV,F,FT=carrega()
    for n,k in mix: aplica(V,n,k)
    return V,UV,F,FT
