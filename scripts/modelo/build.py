from musculos import *
import sys,os
SAI='mulher-' if MULHER else ''
V,T,UV,TU,W,nomes,pais,P=construir()
import musculos
if MULHER:musculos.MP=Mapa(nomes,monta.PH,P)
MP=musculos.MP
u=np.unique(T);mp=-np.ones(len(V),int);mp[u]=np.arange(len(u));V,W,T=V[u],W[u],mp[T]
N0=normais(V,T);fingers=[i for i,n in enumerate(nomes) if any(k in n for k in('hand','thumb','index','middle','ring','pinky','ball','foot'))]
fino=W[:,fingers].sum(1)>.5;fino|=W[:,nomes.index('head')]>.6
for lim in(.022,.0135):
    V,T,UV,TU,W=divide(V,T,UV,TU,W,lim,fino);N0=normais(V,T);fino=(W[:,fingers].sum(1)>.5)|(W[:,nomes.index('head')]>.6)
W/=W.sum(1,keepdims=True)
print('verts',len(V),'tris',len(T))
# axila: alisa forma e pesos para a dobra abrir sem amassar
E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0);gr=np.bincount(E.ravel(),minlength=len(V))
def media(A):
    B=np.zeros_like(A);np.add.at(B,E[:,0],A[E[:,1]]);np.add.at(B,E[:,1],A[E[:,0]]);return B/gr[:,None]
ombro=P[nomes.index('upperarm_l')];bx=(W[:,nomes.index('upperarm_l')]+W[:,nomes.index('upperarm_r')])
AX=np.array([.243,.505,-.002])
def axila(p):
    q=MP.volta(p);q[:,0]=np.abs(q[:,0]);return smooth(.085,.03,np.linalg.norm((q-AX)*[1,.9,.75],axis=1))
m=axila(V);print('axila',int((m>.5).sum()),V[(m>.9)&(V[:,0]>0)].mean(0).round(3))
for _ in range(14):
    V=V+(m*.55)[:,None]*(media(V)-V)
def bola(p,c,r):
    q=MP.volta(p);q[:,0]=np.abs(q[:,0]);return smooth(r,r*.35,np.linalg.norm(q-np.array(c),axis=1))
canto=lambda p:bola(p,(.2,.55,.131),.1)
for f,n in((canto(V),8),(bola(V,(0,.055,-.03),.085),30)):
    for _ in range(n):V=V+(f*.6)[:,None]*(media(V)-V)
if MULHER:
    yb0,yb1=MP.y(.4),MP.y(.6)
    k=(np.abs(V[:,0])<.16)&(V[:,0]>.03)&(V[:,1]>yb0)&(V[:,1]<yb1)&(np.abs(N0[:,1])<2);bi=V[k][V[k][:,2].argmax()]
    z=V.copy();z[:,0]=np.abs(z[:,0]);fb=smooth(.04,.018,np.linalg.norm(z-bi,axis=1))
    for _ in range(45):V=V+(fb*.7)[:,None]*(media(V)-V)
for _ in range(30):W=W+(m*.6)[:,None]*(media(W)-W)
W/=W.sum(1,keepdims=True);N0=normais(V,T)
K=Pele(V,N0,W,nomes,P);M=lista(K);ff=(.62,.55,.6) if MULHER else (1,1,1);M=[(*m[:3],m[3]*ff[0]*(.4 if MULHER and 'peitoral' in m[0] else 1),m[4]*ff[1]*(.25 if MULHER and 'peitoral' in m[0] else 1),m[5]*ff[2],[curva(c) for c in m[6]]) for m in M]
br,pe=K.braco,K.perna;af=np.stack([1-np.clip(br*1.0,0,1)-np.clip(pe,0,1),br,pe],1).clip(0,1)
# transições suaves: perto da junta vale para os dois
af=np.clip(af*1.6,0,1)

campo0=campo
def campo(p,a,M):
    h,c,i=campo0(p,a,M);p=np.asarray(p,float);k=(1-.88*axila(p))*(1-.6*canto(p));return h*k,c*k,i
h,c,dono=campo(V,af,M)
E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0)
def alisa(x,n):
    g=np.bincount(E.ravel(),minlength=len(V))
    for _ in range(n):
        y=np.bincount(E[:,0],x[E[:,1]],len(V))+np.bincount(E[:,1],x[E[:,0]],len(V));x=.4*x+.6*y/g
    return x
hb,cb=alisa(h,5),alisa(c,4)
W,nomes,pais,P=torcao(V,W,nomes,pais,P)
Vn=V+N0*hb[:,None]
if MULHER:
    k=(K.braco<.2)&(V[:,0]>.03)&(V[:,1]>MP.y(.4))&(V[:,1]<MP.y(.6));bico=V[k][V[k][:,2].argmax()];print('busto',bico.round(3))
def seg(p,a,b):
    a,b=np.array(a),np.array(b);d=b-a;t=np.clip((p-a)@d/(d@d),0,1);return np.linalg.norm(p-a-t[:,None]*d,axis=1)
def sunga(p):
    q=MP.volta(p);r=calcao(q)
    if MULHER:
        z=p.copy();z[:,0]=np.sqrt(z[:,0]**2+1e-6);tronco=np.abs(z[:,0])<.17*MP.rx(.5)
        yb=bico[1]-.05;faixa=np.where(tronco,.009-np.abs(p[:,1]-yb),-1)
        taca=np.where((p[:,2]>0)&tronco,.07-np.linalg.norm((z-bico-[-.002,-.006,0])*[1,.95,.45],axis=1),-1)
        pescoco=P[nomes.index('neck_01')]+[.05,.01,0];alca=np.where(p[:,2]>-.02,.006-seg(z*[1,1,.0],[bico[0],bico[1]+.03,0],[pescoco[0],pescoco[1],0]),-1)
        alca=np.where(p[:,1]>bico[1],alca,-1)
        # a alça dá a volta na nuca
        nuca=.006-abs(p[:,1]-(pescoco[1]+.25*(pescoco[2]-p[:,2])));alca=np.maximum(alca,np.where((p[:,2]<pescoco[2]+.02)&(abs(p[:,0])<.075),nuca,-1));r=np.maximum.reduce([r,faixa,taca,alca])
    return r
def bermuda(p):
    q=MP.volta(p);return np.where(np.abs(q[:,0])>.34,-1,np.minimum(.178-q[:,1],q[:,1]+.2))
def calcao(p):
    x=np.abs(p[:,0]);tr=smooth(.05,-.03,p[:,2]);top=.172+.02*tr-.10*np.clip(.1-x,0,1)*(1-tr)*1.2
    perna=(1-tr)*(.028+.82*np.maximum(x-.02,0))+tr*(.012+.55*np.maximum(x-.02,0));return np.minimum(top-p[:,1],p[:,1]-perna)
sg=sunga(V);Vn+=N0*(.0035*smooth(-.002,.006,sg))[:,None]
N=normais(Vn,T)
# pico do bíceps: cresce com o cotovelo dobrado
q=V.copy();q[:,0]=np.abs(q[:,0]);cb1=[x for x in M if x[0]=='biceps'][0][6]
pc=(cb1[0][len(cb1[0])//2]+cb1[1][len(cb1[1])//2])/2;ax=cb1[0][-1]-cb1[0][0];ax/=np.linalg.norm(ax);dd=q-pc;al=dd@ax;ra=np.linalg.norm(dd-al[:,None]*ax,axis=1)
pico=(.012 if MULHER else .028)*np.exp(-(al/.05)**2)*np.exp(-(ra/.036)**2)*np.clip((N0*[1,1,1])@np.array([0,0,1])*1.2+.25,0,1)*smooth(.5,.9,K.braco)
Vf=Vn+N0*alisa(pico,3)[:,None];Nf=normais(Vf,T)
Vc=Vn+N0*(1.9*cb)[:,None];Nc=normais(Vc,T)
# deformações extras: vacuum, dorsais abertas e bermuda
qm=MP.volta(V);tro=1-np.clip(K.braco*1.4,0,1);fre=np.clip(N0[:,2]*1.3+.15,0,1)
va=np.exp(-((qm[:,1]-.285)/.075)**2)*np.exp(-(qm[:,0]/.12)**4)*fre*tro
Vv=Vn+alisa(va,4)[:,None]*np.stack([-V[:,0]*.12,.004+0*va,-.055+0*va],1);Nv=normais(Vv,T)
la=np.exp(-((qm[:,1]-.44)/.085)**2)*smooth(.07,.17,np.abs(qm[:,0]))*tro*np.clip(1.15-N0[:,2],0,1)
Vd=Vn+alisa(la,6)[:,None]*np.stack([np.sign(V[:,0])*.034,0*la,.006+0*la],1);Nd=normais(Vd,T)
# braço erguido: o deltoide se junta em volta da articulação e aparece como uma bola
db=np.zeros(len(V))
for nm,k in(('deltoide_frente',.9),('deltoide_lado',1.),('deltoide_tras',.8)):
    c=[x for x in M if x[0]==nm][0][6][0];db=np.maximum(db,k*np.exp(-(dist(q,c)/.034)**2))
db=alisa(db*smooth(.15,.5,K.braco)*(1-axila(V))*np.clip(N0[:,1]*1.6+.9,0,1),6);Ve=Vn+N0*(.021*db)[:,None];Ne=normais(Ve,T)
extras=[('contrair',Vc,Nc),('flexao',Vf,Nf),('vacuo',Vv,Nv),('dorsal',Vd,Nd),('erguer',Ve,Ne)]
if not MULHER:
    bm=bermuda(V)*1.;dentro=smooth(-.004,.006,np.where(K.braco>.2,-1,bm));L_=V.copy()
    for _ in range(25):L_=L_+.6*dentro[:,None]*(media(L_)-L_)
    NL=normais(L_,T);barra=smooth(.1,-.2,qm[:,1]);Vb=Vn+dentro[:,None]*(L_+NL*(.010+.016*barra)[:,None]-Vn);extras.append(('bermuda',Vb,normais(Vb,T)))
o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w/=w.sum(1,keepdims=True)
# separa vértices por (posição, uv)
ch,inv=np.unique(np.stack([T.ravel(),TU.ravel()],1),axis=0,return_inverse=True);a,b=ch.T;T2=inv.reshape(-1,3)
print('verts finais',len(a),'influência perdida',(1-np.take_along_axis(W,o,1).sum(1)).max().round(3))
glb(SAI+'corpo.glb',Vn[a],N[a],UV[b],T2,o[a],w[a],nomes,pais,P,[(n,(v-Vn)[a],(m-N)[a]) for n,v,m in extras],{'musculos':[m[0] for m in M]},dono[a])
if len(sys.argv)>1:
    R=int(sys.argv[1]);from scipy.ndimage import distance_transform_edt;from PIL import Image
    lado=V[T].mean(1)[:,0]>0;cabeca=UV[TU][:,:,0].mean(1);lado|=((UV[TU].mean(1)-construir.disco[0])**2).sum(1)<construir.disco[1]**2
    TI=np.full((R,R),-1,np.int32);BC=np.zeros((R,R,2),np.float32)
    for t in np.where(lado)[0]:
        q=UV[TU[t]]*R-.5;x0,y0=np.floor(q.min(0)).astype(int);x1,y1=np.ceil(q.max(0)).astype(int)+1
        x0,y0=max(x0,0),max(y0,0);X,Y=np.meshgrid(np.arange(x0,min(x1,R)),np.arange(y0,min(y1,R)));e=q[1:]-q[0];d=e[0,0]*e[1,1]-e[0,1]*e[1,0]
        if abs(d)<1e-9:continue
        dx,dy=X-q[0,0],Y-q[0,1];u=(dx*e[1,1]-dy*e[1,0])/d;v=(dy*e[0,0]-dx*e[0,1])/d;m=(u>=-.02)&(v>=-.02)&(u+v<=1.02)
        TI[Y[m],X[m]]=t;BC[Y[m],X[m]]=np.stack([u[m],v[m]],1)
    ok=TI>=0;t=TI[ok];bc=BC[ok];b3=np.stack([1-bc.sum(1),bc[:,0],bc[:,1]],1)[:,:,None]
    I=lambda A:(A[T[t]]*b3).sum(1)
    p,n0,nl,aa=I(V),I(N0),I(N),I(af);n0/=np.linalg.norm(n0,axis=1,keepdims=True);nl/=np.linalg.norm(nl,axis=1,keepdims=True)
    from concurrent.futures import ProcessPoolExecutor
    def par(q):
        k=np.array_split(np.arange(len(q)),16)
        with ProcessPoolExecutor(4) as ex:r=list(ex.map(campo,[q[j] for j in k],[aa[j] for j in k],[M]*16))
        return [np.concatenate(x) for x in zip(*r)]
    r0=np.cross(n0,[0,1,0.01]);r0/=np.linalg.norm(r0,axis=1,keepdims=True);r1=np.cross(n0,r0);ep=.0012
    FINO[0]=True;FINO[1]=veias(K);H0,_,ID=par(p);Hs=[par(p+s*ep*d)[0] for d in(r0,r1) for s in(1,-1)]
    g=((Hs[0]-Hs[1])/(2*ep))[:,None]*r0+((Hs[2]-Hs[3])/(2*ep))[:,None]*r1
    sd=np.where(aa[:,1]>.3,-1,sunga(p));bd=np.where(aa[:,1]>.3,-1,bermuda(p));tec=smooth(-.001,.004,sd)[:,None];sm=1-np.isin(ID,[-1])*0
    # sob a sunga só sobra o volume, sem sulcos finos
    alvo=n0-g*(1-.85*tec);alvo/=np.linalg.norm(alvo,axis=1,keepdims=True)
    baixo=nl;alvo=np.where(tec>.9,nl*.8+alvo*.2,alvo)
    a0,a1,a2=(Vn[T[t]][:,k] for k in range(3));u0,u1,u2=(UV[TU[t]][:,k] for k in range(3))
    e1,e2=a1-a0,a2-a0;d1,d2=u1-u0,u2-u0;nf=np.cross(e1,e2);A2=(nf**2).sum(1,keepdims=True)
    gu=(np.cross(nf,e2)*-d1[:,:1]+np.cross(nf,e1)*d2[:,:1])/A2;gv=(np.cross(nf,e2)*-d1[:,1:]+np.cross(nf,e1)*d2[:,1:])/A2
    prj=lambda q:q-(q*nl).sum(1,keepdims=True)*nl
    gu,gv=prj(gu),prj(gv);sc=1/np.sqrt(np.maximum((gu**2).sum(1),(gv**2).sum(1)))[:,None];gu*=sc;gv*=sc
    z=np.maximum((alvo*nl).sum(1),.15);tg=prj(alvo)/z[:,None]
    a11,a12,a22=(gu*gu).sum(1),(gu*gv).sum(1),(gv*gv).sum(1);b1,b2=(tg*gu).sum(1),(tg*gv).sum(1);dd=np.maximum(a11*a22-a12**2,1e-4)
    nx,ny=(b1*a22-b2*a12)/dd,(b2*a11-b1*a12)/dd;nn=np.stack([nx,ny,np.ones_like(nx)],1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)
    lap=(Hs[0]+Hs[1]+Hs[2]+Hs[3]-4*H0)/ep**2
    cav=np.clip(.5-(H0-I(hb[:,None])[:,0])*85,0,1)
    im=np.zeros((R,R,7),np.float32);im[ok]=np.concatenate([nn*.5+.5,cav[:,None],np.clip(.5+sd*20,0,1)[:,None],ID[:,None]/255.,np.clip(.5+bd*20,0,1)[:,None]],1)
    ii=distance_transform_edt(~ok,return_distances=False,return_indices=True);im=im[ii[0],ii[1]]
    S=lambda A:Image.fromarray((A*255+.5).astype(np.uint8))
    S(im[:,:,:3]).save(SAI+'relevo.webp',quality=88,method=6)
    S(np.stack([im[:,:,3],im[:,:,4],im[:,:,6]],2)).resize((R//2,R//2),Image.BOX).save(SAI+'mapa.webp',quality=85,method=6)
    S(im[:,:,5]).resize((R//2,R//2),Image.NEAREST).save(SAI+'musculos.png',optimize=True);S(im[:,:,:3]).resize((900,900)).save('relevo_v.png')
