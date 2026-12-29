# Atlas de músculos: curvas de origem a inserção sobre a pele, na postura de repouso (lado esquerdo, espelhado).
from corpo import *
# Leva medidas escritas no corpo masculino para o feminino, pelas articulações.
class Mapa:
    def __init__(s,nomes,PH,PF):
        i=[nomes.index(n) for n in('ball_l','foot_l','calf_l','thigh_l','spine_01','spine_03','upperarm_l','clavicle_l','neck_01','head')]
        s.h,s.f=PH[i,1],PF[i,1];r=lambda n:PF[nomes.index(n),0]/PH[nomes.index(n),0];s.r=[r('thigh_l'),r('upperarm_l')]
    def rx(s,y):return np.interp(y,[.15,.5],s.r)
    def y(s,y):return np.interp(y,s.h,s.f)
    def volta(s,p):
        q=np.array(p,float);q[:,1]=np.interp(q[:,1],s.f,s.h);q[:,0]/=s.rx(q[:,1]);return q
class Neutro:
    rx=staticmethod(lambda y:1.);y=staticmethod(lambda y:y);volta=staticmethod(lambda p:np.array(p,float))
MP=Neutro()
class Pele:
    def __init__(s,V,N,W,nomes,P):
        s.V=V;s.N=N;s.P=P;s.n=nomes;ix=lambda n:nomes.index(n+'_l')
        soma=lambda L:W[:,[nomes.index(x) for x in L if x in nomes]].sum(1)
        s.braco=soma([a+b for a in('upperarm','upperarm_twist','lowerarm','lowerarm_twist','hand') for b in('_l','_r')])
        s.perna=soma([a+b for a in('thigh','calf','foot','ball') for b in('_l','_r')])
        s.lado=V[:,0]>-.002
    def tr(s,x,y,face,w=None):
        z=1 if face=='f' else -1;x,y=x*MP.rx(y),MP.y(y)
        m=(s.N[:,2]*z>-.05)&(s.braco<.75)&(s.V[:,1]>-.05)
        d=(s.V[m,0]-x)**2+(s.V[m,1]-y)**2;k=np.argsort(d)[:4];w=1/(d[k]+1e-6);p=(s.V[m][k]*w[:,None]).sum(0)/w.sum();return np.array([x,y,p[2]])
    def cint(s,y,ang):
        # ang: 0 frente, 90 lado, 180 costas, em torno do eixo do tronco
        y=MP.y(y);m=(s.braco<.5)&s.lado&(np.abs(s.V[:,1]-y)<.03);A=np.degrees(np.arctan2(s.V[m,0]*.8,s.V[m,2]-.03));
        d=((A-ang)*.0022)**2+(s.V[m,1]-y)**2;k=np.argsort(d)[:3];w=1/(d[k]+1e-6);return (s.V[m][k]*w[:,None]).sum(0)/w.sum()
    def memb(s,seg,t,ang):
        ix=lambda n:s.n.index(n+'_l');A,B={'b':('upperarm','lowerarm'),'a':('lowerarm','hand'),'c':('thigh','calf'),'p':('calf','foot')}[seg]
        A,B=s.P[ix(A)],s.P[ix(B)]
        ref={'b':s.P[ix('hand')]-s.P[ix('lowerarm')],'a':s.P[ix('upperarm')]-s.P[ix('lowerarm')]}.get(seg,np.array([0,0,1.]))
        m=s.lado&((s.braco>.3) if seg in 'ba' else (s.perna>.4)&(s.V[:,0]>.005))
        if seg in'cp':
            tt,a,l=ang_t(s.V[m],A,B,ref)
        else: tt,a,l=ang_t(s.V[m],A,B,ref)
        if seg=='a':a=-a if False else a
        d=np.mod(a-np.radians(ang)+np.pi,2*np.pi)-np.pi
        D=(d*.05)**2+((tt-t)*l)**2;k=np.argsort(D)[:4];w=1/(D[k]+1e-6);return (s.V[m][k]*w[:,None]).sum(0)/w.sum()
def lista(K):
    f=lambda x,y:K.tr(x,y,'f');b=lambda x,y:K.tr(x,y,'b');s=K.cint;m=K.memb
    B=lambda t,a:m('b',t,a);A=lambda t,a:m('a',t,a);C=lambda t,a:m('c',t,a);G=lambda t,a:m('p',t,a)
    # nome: grupo, raio, volume, sulco, ganho ao contrair, curvas
    return [
    ('peitoral','tb',.052,.017,.006,.006,[[f(.026,.585),f(.12,.572),f(.215,.565)],[f(.024,.535),f(.115,.525),f(.21,.55)],[f(.034,.495),f(.095,.487),f(.155,.506)]]),
    ('peitoral_alto','tb',.042,.011,.0006,.005,[[f(.04,.628),f(.13,.605),f(.21,.585)]]),
    *[(f'abdomen{i}','t',.033,.012,.0058,.004,[[f(.028,y),f(.05+.004*(i<2),y+.004)]]) for i,y in enumerate((.418,.358,.298))],
    ('abdomen3','t',.036,.007,.004,.003,[[f(.027,.235),f(.03,.18),f(.018,.12)]]),
    *[(f'serratil{i}','t',.0155,.0055,.0032,.003,[[s(.468-i*.038,80),s(.446-i*.04,60-i*2)]]) for i in range(3)],
    ('obliquo','t',.045,.008,.0038,.003,[[s(.33,62),s(.275,55),s(.225,50)],[s(.3,88),s(.24,80)]]),
    ('dorsal','tb',.06,.010,.0045,.007,[[b(.06,.41),b(.15,.46),b(.215,.53)],[b(.055,.34),b(.125,.4),s(.47,110)],[s(.38,105),s(.45,98),s(.51,100)]]),
    ('trapezio','t',.042,.011,.005,.005,[[b(.02,.69),b(.09,.655),b(.18,.625)],[b(.018,.6),b(.1,.605),b(.17,.605)],[b(.014,.46),b(.03,.52),b(.075,.58)]]),
    ('infraespinal','tb',.036,.011,.0018,.004,[[b(.105,.535),b(.16,.56),b(.205,.575)]]),
    ('redondo','tb',.027,.010,.002,.004,[[b(.13,.495),b(.18,.525),b(.225,.55)]]),
    ('lombar','t',.03,.010,.0025,.004,[[b(.035,.2),b(.036,.3),b(.03,.4)]]),
    ('gluteo','tc',.085,.010,.0035,.005,[[b(.045,.15),b(.09,.1),b(.12,.05)]]),
    ('gluteo_medio','tc',.05,.007,.005,.003,[[s(.19,105),s(.14,95)]]),
    ('deltoide_frente','tb',.038,.015,.0055,.004,[[f(.2,.622),B(.12,40),B(.42,72)]]),
    ('deltoide_lado','tb',.038,.016,.0055,.005,[[B(-.05,95),B(.18,92),B(.46,88)]]),
    ('deltoide_tras','tb',.038,.015,.0055,.004,[[b(.18,.625),B(.14,140),B(.43,104)]]),
    ('biceps','b',.036,.019,.007,.006,[[B(.32,18),B(.58,16),B(.86,8)],[B(.32,345),B(.58,342),B(.86,352)]]),
    ('braquial','b',.02,.006,.006,.003,[[B(.56,62),B(.86,52)]]),
    ('triceps_lateral','b',.033,.017,.007,.006,[[B(.28,128),B(.5,122),B(.68,130)]]),
    ('triceps_longo','b',.037,.018,.007,.006,[[B(.2,222),B(.46,215),B(.68,205)]]),
    ('triceps_medial','b',.024,.006,.006,.003,[[B(.66,262),B(.86,240)]]),
    ('triceps_tendao','b',.019,-.002,.004,0,[[B(.68,170),B(.93,178)]]),
    ('braquiorradial','b',.026,.009,.0055,.004,[[B(.86,82),A(.12,62),A(.4,50),A(.62,40)]]),
    ('antebraco_flexor','b',.03,.008,.005,.004,[[A(.05,325),A(.3,335),A(.62,350)],[A(.08,280),A(.35,295),A(.6,310)]]),
    ('antebraco_extensor','b',.027,.008,.005,.004,[[A(.05,110),A(.3,105),A(.65,95)],[A(.12,160),A(.36,155),A(.65,140)]]),
    ('antebraco_ulnar','b',.022,.006,.005,.002,[[A(.1,215),A(.4,215),A(.7,210)]]),
    ('reto_femoral','c',.036,.012,.0075,.005,[[C(.1,12),C(.32,8),C(.55,4),C(.78,0)]]),
    ('vasto_lateral','c',.042,.012,.0075,.006,[[C(.2,66),C(.42,62),C(.66,50),C(.86,40)]]),
    ('vasto_medial','c',.036,.014,.0085,.006,[[C(.5,325),C(.7,322),C(.88,326)]]),
    ('sartorio','c',.018,.004,.005,.001,[[C(.03,42),C(.2,345),C(.45,300),C(.75,282),C(1.02,275)]]),
    ('adutor','c',.05,.008,.005,.003,[[C(.1,300),C(.3,280),C(.5,270)]]),
    ('trato','c',.024,.001,.005,0,[[C(.12,95),C(.45,97),C(.9,88)]]),
    ('posterior','c',.034,.011,.0034,.005,[[C(.28,150),C(.55,148),C(.92,130)],[C(.28,205),C(.55,212),C(.92,230)]]),
    ('panturrilha','p',.036,.013,.0075,.006,[[G(.02,212),G(.18,216),G(.34,212)],[G(.02,150),G(.17,146),G(.3,146)]]),
    ('soleo','p',.026,.006,.006,.003,[[G(.3,105),G(.46,115),G(.6,140)],[G(.34,258),G(.5,248),G(.62,220)]]),
    ('aquiles','p',.018,.002,.004,0,[[G(.5,180),G(.9,180)]]),
    ('tibial','p',.024,.009,.006,.003,[[G(.08,38),G(.3,34),G(.58,18)]]),
    ('fibular','p',.019,.006,.005,.002,[[G(.08,78),G(.35,78),G(.65,95)]]),
    ('canela','p',.017,-.001,.004,0,[[G(.1,350),G(.4,345),G(.7,350)]]),
    ('patela','cp',.024,.005,.005,0,[[C(.985,358),C(1.02,358)]]),
    ]
def veias(K):
    m=K.memb;B=lambda t,a:m('b',t,a);A=lambda t,a:m('a',t,a)
    return [(curva(c,16),e) for c,e in[
      ([B(.3,42),B(.5,36),B(.7,40),B(.88,26),A(.1,20)],.0011),
      ([A(.02,8),A(.16,356),A(.3,8),A(.48,356),A(.68,4)],.0012),
      ([A(.1,20),A(.24,42),A(.4,30),A(.58,38),A(.78,28)],.0011),
      ([A(.16,356),A(.28,330),A(.45,338),A(.62,322)],.0009)]]
def curva(p,n=9):
    p=np.array(p)
    if len(p)==2:return np.linspace(p[0],p[1],5)
    from scipy.interpolate import CubicSpline
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];return CubicSpline(s,p)(np.linspace(0,s[-1],n))
def ruido(p,f,s=0):
    # ruído suave e barato, para nada ficar igual em todo lugar
    q=np.asarray(p)*f+s;x,y,z=q.T
    return (np.sin(x+1.7*np.sin(y*.9))+np.sin(y*1.1+1.3*np.sin(z*1.2))+np.sin(z*.95+1.5*np.sin(x*1.05)))/3
FINO=[False,[]]
FIBRA=dict(peitoral=.7,deltoide=1,triceps=.9,biceps=.4,reto=.8,vasto=.9,gluteo=.7,trapezio=.6,dorsal=.8,obliquo=0,serratil0=0,serratil1=0,serratil2=0,abdomen0=0,abdomen1=0,abdomen2=0,abdomen3=0)
def dist(p,c,fino=0):
    a,b=c[:-1],c[1:];d=b-a;best=np.full(len(p),9.,np.float32)
    for i in range(len(a)):
        q=p-a[i];t=np.clip(q@d[i]/(d[i]@d[i]),0,1);best=np.minimum(best,np.linalg.norm(q-t[:,None]*d[i],axis=1)*(1+fino*((i+t)/len(a))**2))
    return best
def campo(p,af,M):
    # p: pontos (|x|), af: afinidade tronco/braço/perna; devolve altura, ganho, e músculo dominante
    p=np.asarray(p,np.float32).copy();p[:,0]=np.sqrt(p[:,0]**2+6e-5);n=len(p);D=np.full((n,len(M)),9.,np.float32)
    for j,(_nome,g,r,*_,cs) in enumerate(M):
        k=np.zeros(n)
        for l,q in zip('tbc',af.T):
            if l in g:k+=q
        if 'p' in g:k=np.maximum(k,af[:,2])
        dd=np.stack([dist(p,c,.75 if _nome=='peitoral' else 0)/r for c in cs])
        D[:,j]=-np.log(np.exp(-3.2*dd).sum(0)+1e-12)/3.2 if len(cs)>1 else dd[0]
        D[:,j]+=2.5*np.clip(1-k,0,1)
    vol,sul,gan=(np.array([m[i] for m in M],np.float32) for i in(3,4,5))
    K=6.5;w=np.exp(-K*(D-D.min(1,keepdims=True)));w/=w.sum(1,keepdims=True)
    d1=D.min(1);perto=np.clip((1.9-d1)/1.1,0,1);perto=perto*perto*(3-2*perto)
    cup=np.clip(1-(D/1.6)**2,0,1)**1.6;b=(w*vol*cup).sum(1);c=(w*gan*cup).sum(1)
    o=np.sort(w,1);g=1-(o[:,-1]-o[:,-2]);g=.45*g**1.1+.55*g**2.6;s=(w*sul).sum(1)*g*perto*(.72+.5*ruido(p,21))
    id_=w.argmax(1);id_[d1>1.25]=255
    if FINO[0]:
        # só no relevo: feixes de fibras ao longo do músculo e veias
        k=np.arange(n);dj=D[k,w.argmax(1)]*np.array([m[2] for m in M],np.float32)[w.argmax(1)]
        f=np.sin(dj*2*np.pi/.0072+2.2*ruido(p,38,3))*.5+.5*np.sin(dj*2*np.pi/.0041+3*ruido(p,55,9))*.5
        vv=np.array([m[3]*FIBRA.get(m[0].split('_')[0],.35) for m in M],np.float32)[w.argmax(1)];b=b+f*.00026*np.clip(vv/.01,0,1.2)*np.clip(1.15-d1,0,1)*(.55+.6*ruido(p,17,5))
        for cv,ev in FINO[1]:b=b+ev*np.exp(-(dist(p,cv)/.0026)**2)*np.clip(af[:,1]*1.4-.2,0,1)*(.75+.35*ruido(p,30,2))
    return b-s,c-s*.55,id_
