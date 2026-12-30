# Malha final (sem face), pesos com ossos de torção e UV
from malha import *
from itertools import product
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def construir(extra=()):
    V,UV,F,FT,nomes,pais,P,c=monta(extra=extra)
    L=c[1];viz={};
    fv={}
    for i,f in enumerate(F):
        for v in f: fv.setdefault(v,[]).append(i)
    # faces acima do anel: busca a partir do topo da cabeça
    topo=int(np.argmax(V[:,1]));S=set(L);fila=[topo];vis={topo};cab=set()
    while fila:
        v=fila.pop()
        for i in fv[v]:
            cab.add(i)
            for u in F[i]:
                if u not in vis and u not in S: vis.add(u);fila.append(u)
    # olhos e boca internos são ilhas de faces: tudo acima do pescoço sai
    ymax=V[L][:,1].max()
    cab|={i for i,f in enumerate(F) if min(V[v][1] for v in f)>ymax}
    corpoF=[i for i in range(len(F)) if i not in cab]
    ihd=nomes.index('head');PHM=monta.PH[ihd] if MULHER else P[ihd];eh=.9 if MULHER else 1.;H=(np.array([0,.845,.045])-PHM)*eh+P[ihd];hv=V[sorted(vis)].copy();hv[:,0]=np.clip(hv[:,0],-.071,.071);d=hv-H;r=np.linalg.norm(d,axis=1);D=d/r[:,None]
    bins={}
    for k,(x,rr) in enumerate(zip(D,r)):
        b=tuple(np.round(x*5).astype(int));
        if b not in bins or r[bins[b]]<rr:bins[b]=k
    K=np.array(list(bins.values()))
    ex=[e for e in product(range(5),repeat=3) if sum(e)<=4 and e[0]%2==0]
    B=lambda D:np.stack([D[:,0]**a*D[:,1]**b*D[:,2]**c for a,b,c in ex],1)
    A=B(D[K]);coef=np.linalg.solve(A.T@A+2e-2*np.eye(len(ex)),A.T@r[K])
    def sd(p):return eh*sdm((p-P[ihd])/eh+PHM)
    def sdm(p):
        def el(c,q):
            x=(p-np.array(c))/np.array(q);k=np.linalg.norm(x,axis=1);return (k-1)*min(q)
        def un(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
        p=p.copy();p[:,0]=np.abs(p[:,0])
        m=un(el((0,.892,.012),(.076,.076,.095)),el((0,.835,.052),(.056 if MULHER else .06,.074,.062)),.03)          # crânio e face
        a,b=np.array([.013,.783,.09]),np.array([.041 if MULHER else .049,.815 if MULHER else .812,.03]);x=b-a;t=np.clip((p-a)@x/(x@x),0,1);m=un(m,np.linalg.norm(p-a-t[:,None]*x,axis=1)-(.0185-.005*t),.035) # queixo e mandíbula
        A=np.array([0,.70,.036 if MULHER else .039]);X=np.array([0,.15,-.03 if MULHER else -.037]);t=np.clip((p-A)@X/(X@X),0,1);c=np.linalg.norm((p-A-t[:,None]*X)*[1,1,1.05],axis=1)-(.0515-.002*t if MULHER else .062-.012*t)
        k=(.026 if MULHER else .012)+.05*(1-smooth(-.01,.05,p[:,2]));h=np.clip(.5+.5*(c-m)/k,0,1);return c*(1-h)+m*h-k*h*(1-h)
    def R(D):
        t=np.full(len(D),.02)
        for _ in range(60):t=t-sd(H+D*t[:,None])*.7
        return t
    dl=V[L]-H;rl=np.linalg.norm(dl,axis=1);dl/=rl[:,None];n=len(L)
    up=np.array([0,1,-.12]);up/=np.linalg.norm(up);NK=34;an=[];
    ang=np.arccos(np.clip(dl@up,-1,1))
    for k in range(1,NK):
        t=k/NK;dk=(np.sin((1-t)*ang)[:,None]*dl+np.sin(t*ang)[:,None]*up)/np.sin(ang)[:,None]
        s=smooth(0,.22,t);an.append(H+dk*((1-s)*(rl-R(dl))+R(dk))[:,None])
    base=len(V);novos=np.concatenate(an+[ (H+up*R(up[None])[0])[None]])
    V2=np.concatenate([V,novos])
    ring=lambda k:(np.array(L) if k==0 else base+(k-1)*n+np.arange(n))
    # UV da cabeça: disco na área que era do rosto
    uvc=np.array([UV[t] for i in cab for t in FT[i]]);print('uv cabeça',uvc.min(0),uvc.max(0))
    uvb=np.array([UV[t] for i in corpoF for t in FT[i]]);print('uv corpo',uvb.min(0),uvb.max(0))
    UV,FT=atlas(V,UV,F,FT,corpoF,W0(V,nomes),nomes,P)
    tri=[];tuv=[]
    sentido=1
    for i in corpoF:
        f=F[i];g=FT[i]
        for a in range(1,len(f)-1):tri.append((f[0],f[a],f[a+1]));tuv.append((g[0],g[a],g[a+1]))
    # orientação do anel conforme as faces vizinhas
    ar=set((t[k],t[(k+1)%3]) for t in tri for k in range(3));inv=(L[0],L[1]) in ar
    UVn=[];ub=len(UV);th=np.arange(n+1)/n*2*np.pi
    cen,ra=construir.disco
    for k in range(NK):
        for j in range(n+1):UVn.append(cen+ra*(1-k/NK)*np.array([np.sin(th[j]),np.cos(th[j])]))
    UVn.append(cen);pu=ub+len(UVn)-1;U=lambda k,j:ub+k*(n+1)+j;polo=base+(NK-1)*n
    for k in range(NK):
        a=ring(k)
        for j in range(n):
            j2=(j+1)%n
            if k<NK-1:
                b=ring(k+1);q=[(a[j],U(k,j)),(a[j2],U(k,j+1)),(b[j2],U(k+1,j+1)),(b[j],U(k+1,j))]
                ts=[(q[0],q[1],q[2]),(q[0],q[2],q[3])]
            else: ts=[((a[j],U(k,j)),(a[j2],U(k,j+1)),(polo,pu))]
            for t in ts:
                if inv:t=t[::-1]
                tri.append(tuple(x[0] for x in t));tuv.append(tuple(x[1] for x in t))
    UV2=np.concatenate([UV,UVn])
    W=np.zeros((len(V2),len(nomes)))
    for i,nm in enumerate(nomes):
        for v,w in PESOS.get(nm,[]):
            if v<len(V):W[v,i]=w
    ih,ik=nomes.index('head'),nomes.index('neck_01')
    wl=W[L]
    for k in range(1,NK+1):
        ids=ring(k) if k<NK else np.array([polo])
        s=smooth(0,.3,k/NK);w=np.zeros((len(ids),len(nomes)));w[:,ih]=1
        W[ids]=(1-s)*(wl if k<NK else 0)+s*w
    return V2,np.array(tri),UV2,np.array(tuv),W,nomes,pais,P
construir.disco=(np.array([.625,.33]),.11)
def W0(V,nomes):
    W=np.zeros((len(V),len(nomes)))
    for i,nm in enumerate(nomes):
        for v,w in PESOS.get(nm,[]):
            if v<len(V):W[v,i]=w
    return W
def ang_t(X,A,B,ref):
    ax=B-A;l=np.linalg.norm(ax);ax=ax/l;f=ref-(ref@ax)*ax;f/=np.linalg.norm(f);g=np.cross(ax,f)
    d=X-A;return d@ax/l,np.arctan2(d@g,d@f),l
def atlas(V,UV,F,FT,quais,W,nomes,P):
    # componentes no espaço UV
    pai={}
    def acha(x):
        while pai.setdefault(x,x)!=x:pai[x]=pai[pai[x]];x=pai[x]
        return x
    for i in quais:
        for k in FT[i][1:]:pai[acha(k)]=acha(FT[i][0])
    from scipy.spatial import cKDTree
    esp=cKDTree(V[:13380]).query(V[:13380]*[-1,1,1])[1]
    ilhas={}
    for i in quais:ilhas.setdefault(acha(FT[i][0]),[]).append(i)
    ix=lambda n:nomes.index(n+'_l')
    A,B,C=P[ix('upperarm')],P[ix('lowerarm')],P[ix('hand')]
    ref=C-B;t1,a1,l1=ang_t(V[:13380],A,B,ref);t2,a2,l2=ang_t(V[:13380],B,C,A-B)
    wl=smooth(.75,1.25,t1);s=np.where(t1<.75,t1*l1,(1-wl)*np.minimum(t1,1.1)*l1+wl*(l1+np.maximum(t2,-.1)*l2))
    def mix(a,b,w):return np.arctan2((1-w)*np.sin(a)+w*np.sin(b),(1-w)*np.cos(a)+w*np.cos(b))
    an=mix(a1,a2,wl)
    novo=[];FTn=[None]*len(F);esq={}
    larg={}
    for r,fs in ilhas.items():
        lado=[i for i in fs if V[F[i]][:,0].mean()>0]
        if not lado:continue
        q=np.array([UV[k] for i in lado for k in FT[i]]);lo,hi=q.min(0),q.max(0);big=len(fs)>3000
        if big:
            br=[i for i in lado if min(t1[v] for v in F[i])>.12 and W[F[i]][:,[ix('upperarm'),ix('lowerarm'),ix('hand')]].sum(1).min()>.5 and t1[F[i]].max()<9]
            bs=set(br)
            for i in lado:
                if i in bs:
                    aa=np.array([an[v] for v in F[i]])+np.pi/2;aa=np.mod(aa,2*np.pi);aa=aa[0]+(np.mod(aa-aa[0]+np.pi,2*np.pi)-np.pi)
                    u=[(.56+.4*x/(2*np.pi),.985-.5*s[v]/(l1+l2)) for x,v in zip(aa,F[i])]
                else:u=[(.01+.48*(UV[k][0]-lo[0])/(hi[0]-lo[0]),.01+.98*(UV[k][1]-lo[1])/(hi[1]-lo[1])) for k in FT[i]]
                esq[frozenset(F[i])]=dict(zip(F[i],u))
            print('braço',len(br))
        else:
            mao=V[F[lado[0]]][:,1].mean()>0;o=np.array([.76,.24]) if mao else np.array([.76,.01]);e=.2/max(hi-lo)
            for i in lado:esq[frozenset(F[i])]={v:tuple(o+(UV[k]-lo)*e) for v,k in zip(F[i],FT[i])}
            print('mão' if mao else 'pé',lo,hi,len(lado))
    chave={}
    def idx(v,u):
        k=(v,round(u[0],5),round(u[1],5))
        if k not in chave:chave[k]=len(novo);novo.append(u)
        return chave[k]
    falta=0
    for i in quais:
        d=esq.get(frozenset(F[i]))
        if d is None:
            m=[int(esp[v]) for v in F[i]];d2=esq.get(frozenset(m))
            if d2 is None:falta+=1;FTn[i]=[idx(v,(.999,.001)) for v in F[i]];continue
            d={v:d2[a] for v,a in zip(F[i],m)}
        FTn[i]=[idx(v,d[v]) for v in F[i]]
    print('sem uv',falta);return np.array(novo),FTn
def compacta(V,T,W,*ex):
    u=np.unique(T);m=-np.ones(len(V),int);m[u]=np.arange(len(u));return V[u],m[T],W[u]
def divide(V,T,UV,TU,W,lim,fino):
    # divide só arestas longas; cada ponto médio segue a curvatura (Phong)
    N=normais(V,T);ar={};arU={}
    nv=[];nw=[];nu=[]
    def meio(a,b):
        k=(a,b) if a<b else (b,a)
        if k not in ar:
            m=(V[a]+V[b])/2;pa=m-((m-V[a])@N[a])*N[a];pb=m-((m-V[b])@N[b])*N[b]
            ar[k]=len(V)+len(nv);nv.append(m*.35+.65*(pa+pb)/2);nw.append((W[a]+W[b])/2)
        return ar[k]
    def meioU(a,b):
        k=(a,b) if a<b else (b,a)
        if k not in arU:arU[k]=len(UV)+len(nu);nu.append((UV[a]+UV[b])/2)
        return arU[k]
    OT=[];OU=[]
    for t,g in zip(T,TU):
        s=[np.linalg.norm(V[t[k]]-V[t[(k+1)%3]])>lim and not(fino[t[k]] and fino[t[(k+1)%3]]) for k in range(3)];c=sum(s)
        if c==0:OT.append(t);OU.append(g);continue
        if c==1:
            k=s.index(True);a,b,d=(k,(k+1)%3,(k+2)%3);m,mu=meio(t[a],t[b]),meioU(g[a],g[b])
            OT+=[(t[a],m,t[d]),(m,t[b],t[d])];OU+=[(g[a],mu,g[d]),(mu,g[b],g[d])]
        elif c==2:
            k=s.index(False);a,b,d=((k+1)%3,(k+2)%3,k) # a-b e b-d longas
            m1,u1=meio(t[a],t[b]),meioU(g[a],g[b]);m2,u2=meio(t[b],t[d]),meioU(g[b],g[d])
            OT+=[(m1,t[b],m2),(t[a],m1,m2),(t[a],m2,t[d])];OU+=[(u1,g[b],u2),(g[a],u1,u2),(g[a],u2,g[d])]
        else:
            m=[meio(t[k],t[(k+1)%3]) for k in range(3)];u=[meioU(g[k],g[(k+1)%3]) for k in range(3)]
            OT+=[(t[0],m[0],m[2]),(m[0],t[1],m[1]),(m[2],m[1],t[2]),tuple(m)];OU+=[(g[0],u[0],u[2]),(u[0],g[1],u[1]),(u[2],u[1],g[2]),tuple(u)]
    return np.concatenate([V,np.array(nv)]),np.array(OT),np.concatenate([UV,np.array(nu)]),np.array(OU),np.concatenate([W,np.array(nw)])
def torcao(V,W,nomes,pais,P):
    # ossos extras no meio do braço para a rotação não afinar a carne
    nomes=list(nomes);pais=list(pais);P=list(P);novas=[]
    for s in 'lr':
        for a,b,nm in(('upperarm_'+s,'lowerarm_'+s,'upperarm_twist_'+s),('lowerarm_'+s,'hand_'+s,'lowerarm_twist_'+s)):
            i=nomes.index(a);A,B=P[i],P[nomes.index(b)];ax=B-A;t=((V-A)@ax)/(ax@ax);f=smooth(.05,.95,t)
            col=W[:,i]*f;W[:,i]-=col;W=np.concatenate([W,col[:,None]],1);nomes.append(nm);pais.append(i);P.append(A);pais[nomes.index(b)]=len(nomes)-1
    return W,nomes,pais,np.array(P)
