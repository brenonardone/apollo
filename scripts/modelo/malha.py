from base import *;from glb import *
MD='macrodetails/'
MIX=[(MD+'universal-male-young-maxmuscle-averageweight',1),(MD+'caucasian-male-young',.5),(MD+'african-male-young',.5),
 (MD+'proportions/male-young-maxmuscle-averageweight-idealproportions',1),
 ('torso/torso-vshape-incr',.65),('torso/torso-muscle-dorsi-incr',.85),('torso/torso-muscle-pectoral-incr',.75),('torso/measure-shoulder-dist-incr',.7),
 ('torso/measure-waist-circ-decr',.75),('torso/measure-hips-circ-decr',.25),('stomach/stomach-tone-incr',.6),
 ('buttocks/buttocks-volume-incr',.3),('neck/neck-scale-horiz-incr',1.3),('neck/neck-scale-depth-incr',.9)]
for s in 'lr':
    MIX+=[(f'arms/{s}-upperarm-shoulder-muscle-incr',1.1),(f'arms/{s}-upperarm-muscle-incr',1.6),(f'arms/{s}-lowerarm-muscle-incr',1.1),
          (f'legs/{s}-upperleg-muscle-incr',1.2),(f'legs/{s}-lowerleg-muscle-incr',1.2)]
import os
MULHER=os.environ.get('CORPO')=='mulher'
HOMEM=MIX
if MULHER:
    MIX=[(MD+'universal-female-young-maxmuscle-averageweight',.6),(MD+'universal-female-young-averagemuscle-averageweight',.4),(MD+'caucasian-female-young',.5),(MD+'african-female-young',.5),
     (MD+'proportions/female-young-maxmuscle-averageweight-idealproportions',1),('torso/torso-vshape-incr',.3),('torso/torso-muscle-dorsi-incr',.35),('torso/measure-shoulder-dist-incr',.45),
     ('torso/measure-waist-circ-decr',.7),('stomach/stomach-tone-incr',.5),('buttocks/buttocks-volume-incr',.5),('breast/breast-point-decr',1),('breast/breast-dist-decr',.5),('neck/neck-scale-horiz-incr',.3)]
    for s in 'lr':
        MIX+=[(f'arms/{s}-upperarm-shoulder-muscle-incr',.7),(f'arms/{s}-upperarm-muscle-incr',.7),(f'arms/{s}-lowerarm-muscle-incr',.4),(f'legs/{s}-upperleg-muscle-incr',.9),(f'legs/{s}-lowerleg-muscle-incr',.8)]
def laco(F,V,a,b):
    # percorre o anel de arestas a-b por vértices de valência 4
    viz={};fe={}
    for i,f in enumerate(F):
        for k in range(len(f)):
            u,v=f[k],f[(k+1)%len(f)];fe.setdefault(frozenset((u,v)),[]).append(i);viz.setdefault(u,set()).add(v);viz.setdefault(v,set()).add(u)
    L=[a,b]
    while L[-1]!=a and len(L)<200:
        p,c=L[-2],L[-1]
        if len(viz[c])!=4:return L,False
        fs=set(fe[frozenset((p,c))]);nx=[n for n in viz[c] if n!=p and not(set(fe[frozenset((c,n))])&fs)]
        if len(nx)!=1:return L,False
        L.append(nx[0])
    return L[:-1],True
def monta(alt=None,extra=(),lim=.017,voltas=2,mix=None):
    if MULHER and mix is None:
        *_,PH,c=monta(mix=HOMEM);monta.PH=PH;V,UV,F,FT=corpo(MIX);n,p,P=juntas(V);return V[:13380].copy(),UV,F,FT,n,p,P,c
    V,UV,F,FT=corpo((mix or MIX)+list(extra));nomes,pais,P=juntas(V)
    V=V[:13380].copy()
    # pega o anel do pescoço na frente, x=0
    viz={}
    for f in F:
        for k in range(4):viz.setdefault(f[k],set()).update((f[(k+1)%4],f[k-1]))
    ys=[i for i in range(len(V)) if abs(V[i,0])<1e-4 and P[nomes.index('neck_01'),1]-.03<V[i,1]<P[nomes.index('head'),1]+.02 and V[i,2]>P[nomes.index('neck_01'),2]]
    cand=[]
    for i in sorted(ys,key=lambda i:V[i,1]):
        for n in viz[i]:
            if V[n,0]>1e-4:
                L,ok=laco(F,V,i,n)
                if ok:cand.append(L)
    return V,UV,F,FT,nomes,pais,P,cand
if __name__=='__main__':
    V,UV,F,FT,nomes,pais,P,c=monta()
    for L in c:print(len(L),V[L].min(0).round(3),V[L].max(0).round(3))
    print({n:P[i].round(3).tolist() for i,n in enumerate(nomes) if n in('neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l','spine_01','spine_02','spine_03','pelvis','ball_l')})
