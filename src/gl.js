// 小さな描画部品。外部ライブラリは使わない。

const L3 = [-.42, .68, -.6];                       // 朝日の向き（奥の窓から）
const COMMON = `precision highp float;
uniform vec3 uEye;uniform float uGlow,uShOn;uniform sampler2D uN,uE,uSM,uWD;uniform mat4 uLP;uniform vec4 uSh[3];
const vec3 L=vec3(-.4205,.6808,-.6007);uniform vec3 uSun,uAmb;uniform float uRipe,uSweet,uWet;uniform vec3 uK[7];
#define SUN (vec3(3.3,2.85,2.15)*uSun)
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 tone(vec3 c){c*=.92;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// 影：x=日なたの割合, y=光が通ってきた果肉の厚み
vec2 sun(vec3 p,vec3 N){
 if(uShOn<.5)return vec2(1.,.6);
 vec3 q=(uLP*vec4(p+N*.022,1.)).xyz*.5+.5;
 if(q.x<.01||q.y<.01||q.x>.99||q.y>.99)return vec2(1.,.0);
 float s=0.,a=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),t=0.;
 for(int i=0;i<TAPS;i++){float r=sqrt((float(i)+.5)/float(TAPS))*.0075,b=a+float(i)*2.4;float d=texture2D(uSM,q.xy+r*vec2(cos(b),sin(b))).r;s+=step(q.z-.0016,d);t+=max(0.,q.z-d);}
 return vec2(s/float(TAPS),t*8./float(TAPS));}
// 部屋の映り込み：奥の明るい窓と、手前のやわらかい窓
vec3 env(vec3 r,float ro){
 vec3 c=mix(vec3(.30,.24,.17),vec3(.50,.58,.58),smoothstep(-.35-ro,.3+ro,r.y));
 float k=.05+ro*.6;
 if(r.z<0.){vec2 w=vec2(r.x/-r.z+.35,r.y/-r.z-.75);vec2 a=abs(w)-vec2(.55,.45);float f=smoothstep(k,-k,max(a.x,a.y));f*=mix(smoothstep(.0,.05,abs(w.x)),1.,min(1.,ro*4.));c+=vec3(5.2,4.9,4.2)*f;}
 else{vec2 w=vec2(r.x/max(r.z,.01)-.7,r.y/max(r.z,.01)-.9);vec2 a=abs(w)-vec2(.4,.5);c+=vec3(1.5,1.6,1.7)*smoothstep(k,-k,max(a.x,a.y));}
 return c*uAmb;}
vec3 amb(vec3 N){return mix(vec3(.42,.30,.19),vec3(.72,.80,.86),N.y*.5+.5)*uAmb;}
float fres(vec3 N,vec3 V,float f0){return f0+(1.-f0)*pow(1.-clamp(dot(N,V),0.,1.),5.);}
float blob(vec2 p){float o=1.;for(int i=0;i<3;i++){float d=length((p-uSh[i].xy)/uSh[i].z);o*=1.-uSh[i].w*smoothstep(1.15,.35,d);}return o;}
// 皮：黄から赤への日焼け、細かな点、ろうのようなつや
vec3 skin(vec3 q,vec3 N,vec3 V,vec3 W){
 float a=atan(q.z,q.x);vec2 uv=vec2(a*.6366,q.y);
 vec4 n=texture2D(uN,uv*.5+.13),m=texture2D(uN,vec2(a*1.2732,q.y*2.));
 float b=smoothstep(-.42,.80,q.y*.42+q.x*.42+q.z*.3+(n.r-.5)*.55+(m.g-.5)*.10);
 vec3 c=mix(uK[0],uK[1],smoothstep(0.,.45,b));
 c=mix(c,uK[2],smoothstep(.3,1.,b)*.93);
 c=mix(c,uK[3],smoothstep(.4,.9,n.g)*(1.-b)*.35);
 if(uRipe<1.){vec3 gr=mix(lin(vec3(.36,.50,.20)),lin(vec3(.50,.36,.24)),smoothstep(.35,1.,b)*.75);c=mix(gr,c,smoothstep(0.,1.,uRipe+(n.r-.5)*.35*(1.-uRipe)));}
 c*=.93+.14*m.r;
 vec2 g=vec2(a*11.1408,q.y*17.),f=fract(g)-.5,id=floor(g);float r=h2(id+7.);vec2 o=vec2(h2(id+3.1),h2(id+9.7))-.5;
 float dt=smoothstep(1.,.45,length(f-o*.6)/(.05+.10*r*r))*step(.3,r);
 c=mix(c,lin(vec3(.93,.72,.42)),dt*.62*(1.-smoothstep(1.05,1.2,abs(q.y))));
 c=mix(c,lin(vec3(.35,.24,.12)),smoothstep(.17,.03,length(q.xz))*step(0.,q.y)*.85);
 N=normalize(N+vec3(m.b-.5,m.a-.5,n.b-.5)*.10);
 vec2 s=sun(W,N);float d=dot(N,L);
 vec3 l=SUN*max(d,0.)*s.x+amb(N)*.62+vec3(.42,.42,.44)*uAmb*max(dot(N,V),0.);
 vec3 out_=c*l;
 out_+=uK[4]*SUN*.16*smoothstep(-.55,.25,d)*pow(1.-max(dot(N,V),0.),2.);
 vec3 R=reflect(-V,N);out_+=env(R,.24+.14*m.g)*fres(N,V,.035)*.60;
 return out_;}
// 果肉：光がしみ込み、薄い所ほど明るく透ける
vec3 flesh(vec2 uv,float h,float e,vec3 N,vec3 V,vec3 W){
 vec2 t=mix(uv*vec2(1.5,.3),vec2((uv.x+uv.y)*.55,h*.5+uv.x*.3),smoothstep(.02,.1,h));
 vec4 n=texture2D(uN,t),m=texture2D(uN,uv*.45+h*.2),w=texture2D(uN,uv*1.7+h*.9);
 vec3 c=mix(uK[5],uK[6],clamp(h*.85+(m.r-.5)*.9,0.,1.));
 c*=.86+.28*n.r;c=mix(c,lin(vec3(1.,.70,.22)),smoothstep(.55,.85,n.g)*.30);
 c*=mix(vec3(1.),vec3(1.,.80,.55),uSweet);
 N=normalize(N+vec3(n.b-.5,(w.b-.5)*.6,n.a-.5)*.30);
 vec2 s=sun(W,N);float d=dot(N,L),ao=mix(1.,.30,pow(h,.75));
 vec3 wr=clamp((vec3(d)+vec3(.55,.30,.06))/(1.+vec3(.55,.30,.06)),0.,1.);
 vec3 l=SUN*wr*mix(vec3(s.x),vec3(1.),vec3(.16,.05,.0))*.60;
 vec3 thr=exp(-s.y*vec3(4.2,8.5,26.))*(1.-smoothstep(-.1,.35,d));
 l+=SUN*thr*vec3(.62,.52,.30);
 l+=amb(N)*.66*ao+vec3(.40,.38,.34)*max(dot(N,V),0.)*ao*.8;
 l+=vec3(.55,.24,.03)*(1.-ao)*.55;
 l+=vec3(.9,.55,.12)*(pow(e,6.)*.22*(1.-h)+uGlow*.8*(1.-h));
 vec3 o=c*l;
 float ro=mix(.05,.34,smoothstep(.35,.65,w.g));vec3 R=reflect(-V,N);
 o+=env(R,ro)*fres(N,V,.04)*mix(1.25,.35,ro*3.)*uWet*ao*mix(.45,1.,s.x);
 return o;}
vec3 wood(vec2 p){
 vec4 a=texture2D(uN,p*vec2(.16,.035)+.31),b=texture2D(uN,p*vec2(2.6,.05)),d=texture2D(uN,p*vec2(7.,.11));
 float pl=floor(p.x/.92+.5);p.x+=pl*3.7;float g=p.x*7.+a.r*9.+h2(vec2(pl,3.))*9.;float r=fract(g);r=smoothstep(0.,.75,r)*(1.-smoothstep(.86,1.,r));
 vec3 c=mix(lin(vec3(.74,.52,.33)),lin(vec3(.58,.37,.21)),clamp(r*.45+(b.r-.5)*.7+.1,0.,1.));
 c*=.90+.16*h2(vec2(pl,8.));c*=1.-.20*smoothstep(.50,.80,d.g);return c;}
`;
export const SRC = {
  fruit: [`
attribute vec3 aP,aN;uniform mat4 uVP,uM;uniform vec2 uYaw;uniform float uR[24],uLf[24];uniform float uMode;
varying vec3 vW,vN,vQ,vP;varying float vF,vA,vB,vS;
void main(){vec3 p=vec3(aP.x*uYaw.x+aP.z*uYaw.y,aP.y,-aP.x*uYaw.y+aP.z*uYaw.x);
 vec3 n=vec3(aN.x*uYaw.x+aN.z*uYaw.y,aN.y,-aN.x*uYaw.y+aN.z*uYaw.x);
 float f=clamp((1.3-p.y)/2.6*23.,0.,22.99);int i=int(f);float k=fract(f);
 float r=mix(uR[i],uR[i+1],k),l=mix(uLf[i],uLf[i+1],k);vF=-1.;vS=1.;
 vA=p.x-r;vB=p.x-l;
 if(uMode>1.5){if(uMode<2.5){vF=r-p.x;p.x=max(p.x,r);vS=-1.;}else{vF=p.x-l;p.x=min(p.x,l);}vA=9.;vB=9.;}
 else if(uMode>.5){vF=max(p.x-r,l-p.x);vS=p.x>0.?1.:-1.;p.x=clamp(p.x,l,r);}
 vP=p;vQ=aP;vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*n;gl_Position=uVP*w;}`,
  COMMON + `uniform mat4 uM;uniform vec2 uYaw;uniform float uKy,uTh,uMode;uniform vec2 uSd,uSw;uniform vec2 uSeam;
varying vec3 vW,vN,vQ,vP;varying float vF,vA,vB,vS;
void main(){vec3 V=normalize(uEye-vW),N=normalize(vN),c;
 if(vF>0.){N=mat3(uM)*vec3(vS,0.,0.);
  c=flesh(vP.zy,0.,0.,N,V,vW);
  vec3 s=vec3(vP.x*uSw.x-vP.z*uSw.y,vP.y,vP.x*uSw.y+vP.z*uSw.x);
  float q=pow(abs(s.x)/uTh,2.)+pow(abs(s.z)/uSd.x,2.)+pow(abs(s.y)/uSd.y,2.4);
  float fib=texture2D(uN,vP.zy*vec2(2.6,.25)).g;
  c=mix(c,(amb(N)*.8+.7)*lin(vec3(.95,.84,.60))*(.65+.7*fib),smoothstep(2.1,.95,q)*.8);
  c=mix(c,c*vec3(1.,.8,.45),smoothstep(.05,.0,vF)*.6);
 }else{c=skin(vQ,N,V,vW);
  float s=uSeam.x>.5?abs(vA):uSeam.x<-.5?abs(vB):9.;
  if(vP.y>uKy){c=mix(c,lin(vec3(1.,.66,.14))*1.5,smoothstep(.024,.014,s));c=mix(c,vec3(.10,.018,.002),smoothstep(.012,.004,s));}}
 gl_FragColor=vec4(tone(c),1.);}`],
  lit: [`
attribute vec3 aP,aN,aD;attribute vec2 aT;uniform mat4 uVP,uM;uniform vec3 uS;varying vec3 vW,vN,vP,vD;varying vec2 vT;
void main(){vP=aP;vT=aT;vec4 w=uM*vec4(aP*uS,1.);vW=w.xyz;vN=mat3(uM)*aN;vD=aD;gl_Position=uVP*w;}`,
  COMMON + `uniform vec4 uC;varying vec3 vW,vN,vP,vD;varying vec2 vT;
void main(){vec3 V=normalize(uEye-vW),N=normalize(vN),c;float k=vD.z;
 if(k>2.5&&k<3.5){float f=texture2D(uN,vP.zy*vec2(1.3,.16)).g;c=mix(vec3(.93,.76,.44),vec3(1.,.93,.72),smoothstep(.3,.7,f))*(.74+.3*max(dot(N,V),0.));gl_FragColor=vec4(c,uC.a*(.72+.28*(1.-abs(dot(N,V)))));return;}
 if(k>3.5&&k<4.5){c=mix(vec3(.62,.22,.0),vec3(1.,.93,.45),vD.y);c=mix(c,vec3(.95,.10,.04),smoothstep(.93,1.,vD.x)*step(.93,vD.x));gl_FragColor=vec4(c,uC.a*vD.x);return;}
 if(k>8.5&&k<9.5){vec2 g=vec2(vD.x*22.,vD.y*9.);float a=abs(fract(g.x+g.y)-.5),b=abs(fract(g.x-g.y)-.5),w=.075;float m=max(smoothstep(w+.05,w-.03,a),smoothstep(w+.05,w-.03,b));m=max(m,smoothstep(.04,.02,vD.y));float kn=smoothstep(.26,.10,a+b);
  if(dot(N,V)<0.){N=-N;m*=.55;}c=vec3(.92,.90,.82)*(SUN*(.16+.30*max(dot(N,L),0.))+amb(N)*.6+.12*uAmb);gl_FragColor=vec4(tone(c),max(m,kn)*uC.a*.92);return;}
 if(k>.5&&dot(N,V)<0.)N=-N;
 if(k<.5)c=flesh(vT,vD.x,vD.y,N,V,vW);
 else if(k<1.5)c=skin(vec3(.35-vP.z*.4,vD.y*.9,vD.x*.9),N,V,vW);
 else{vec2 s=sun(vW,N);float d=max(dot(N,L),0.);vec3 al,R=reflect(-V,N);float ro=.1,f0=.04,ao=1.;
  if(k<2.5){al=lin(vec3(.955,.95,.925));float r=vD.x,n=texture2D(uN,vP.xz*.35).r-.5;r+=n*.012;
   float ink=(smoothstep(.022,.012,abs(r-1.62))*.92+smoothstep(.011,.004,abs(r-1.545))*.7)*uC.a;al=mix(al,lin(vec3(.05,.17,.36))*(.9+n),ink);
   ao=1.-.55*uC.a*smoothstep(1.32,.8,vD.x);if(uC.a<.5)ao=mix(.42,1.,smoothstep(.0,.75,vP.y));
   c=al*(SUN*d*s.x*.72+amb(N)*.62*ao+.24*ao);c+=lin(vec3(1.,.62,.15))*.16*(1.-ao);ro=.05;}
  else if(k<5.5){float br=texture2D(uN,vec2(vP.y*3.,vP.z*.05)).g-.5;N=normalize(N+vec3(0.,br*.25,0.));R=reflect(-V,N);
   c=env(R,.22)*lin(vec3(.86,.88,.90))*.40+vec3(.07)+SUN*d*.05;c*=.9+.5*br;c=mix(c,vec3(.95),vD.x*vD.x*.55);f0=0.;}
  else if(k>7.5&&k<8.5){float yg=step(5.,vD.y),t=vD.y-yg*10.;vec4 n=texture2D(uN,vP.xy*.5);float ve=smoothstep(.10,.03,abs(vD.x));float sv=.5+.5*sin((t*30.-abs(vD.x)*5.));
   al=mix(lin(vec3(.19,.36,.12)),lin(vec3(.34,.50,.17)),n.r);al=mix(al,lin(vec3(.50,.34,.20)),yg*.7);al*=.88+.12*sv;al=mix(al,al*1.7+.02,ve*.6);
   float bk=max(dot(-N,L),0.);c=al*(SUN*(d*.55*s.x+bk*.62*mix(.35,1.,s.x)*vec3(.9,1.15,.35))+amb(N)*.7+.16*uAmb);ro=.3;f0=.045;}
  else if(k>9.5&&k<10.5){c=lin(uC.rgb)*(SUN*d*.5*s.x+amb(N)*.8+.2*uAmb);f0=0.;}
  else if(k>11.5){vec4 f=texture2D(uN,vP.zy*vec2(1.6,.2)),g=texture2D(uN,vP.zy*vec2(6.,.5));al=mix(lin(vec3(.86,.68,.38)),lin(vec3(.97,.90,.70)),smoothstep(.3,.7,f.g*.7+g.r*.3));N=normalize(N+vec3(0.,0.,g.b-.5)*.5);c=al*(SUN*max(dot(N,L),0.)*s.x*.6+amb(N)*.7+.18);ro=.3;f0=.03;}
  else if(k>10.5){vec4 n=texture2D(uN,vec2(vD.x,vP.x*.35)),m=texture2D(uN,vP.xy*vec2(.9,2.6));al=mix(lin(vec3(.24,.18,.13)),lin(vec3(.50,.43,.35)),n.r*.6+m.g*.5);N=normalize(N+vec3(m.b-.5,m.a-.5,n.b-.5)*.9);d=max(dot(N,L),0.);c=al*(SUN*d*s.x*.7+amb(N)*.75+.18*uAmb);f0=0.;}
  else if(k<6.5){float g=texture2D(uN,vec2(vP.x*4.+vP.y*3.,vP.z*.4)).r;al=mix(lin(vec3(.30,.17,.10)),lin(vec3(.50,.30,.18)),smoothstep(.3,.7,g));c=al*(SUN*d*.6+amb(N)*.8+.35);ro=.25;}
  else{vec4 w=texture2D(uWD,(vW.xz+vec2(0.,vW.y*(1.-N.y)))/4.3+.5);al=w.rgb*w.rgb;N=normalize(N+vec3(w.a-.5,0.,0.)*.12);R=reflect(-V,N);
   ao=blob(vW.xz);if(uShOn<.5)s.x=ao;c=al*(SUN*d*s.x*.82+(amb(N)*.62+.16)*ao);ro=.3;f0=.03*ao;}
  if(f0>0.)c+=env(R,ro)*fres(N,V,f0)*(ro<.15?.9:.28)*mix(.5,1.,s.x);}
 gl_FragColor=vec4(tone(c),1.);}`],
  // 台所の朝：石の台と、ぼけた窓
  room: [`attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,.9999,1.);}`,
  COMMON + `varying vec2 vP;uniform vec3 uRt,uUp,uFw;uniform vec2 uTan;uniform float uTb;
void main(){vec3 d=normalize(uFw+uRt*vP.x*uTan.x+uUp*vP.y*uTan.y);
 float t=(uTb-uEye.y)/min(d.y,-.0001);vec3 p=uEye+d*t;vec2 s=d.xy/max(.2,-d.z);
 vec3 bg=lin(texture2D(uE,vec2(s.x*.62+.5,s.y*1.05+.63)).rgb);bg*=1.+.8*smoothstep(.55,1.,bg.g);
 vec3 c=bg;
 if(d.y<0.){
  vec4 n=texture2D(uN,p.xz*.11),m=texture2D(uN,p.xz*.43+n.rg*.25),f=texture2D(uN,p.xz*2.3);
  vec3 al=mix(lin(vec3(.80,.80,.75)),lin(vec3(.62,.67,.65)),smoothstep(.35,.7,n.r*.6+m.r*.4));
  al=mix(al,lin(vec3(.45,.54,.56)),smoothstep(.025,.0,abs(m.g-.5))*.35*n.g);al*=.95+.1*f.r;
  vec3 N=vec3(0.,1.,0.);vec2 q=abs(p.x)<4.5&&abs(p.z)<4.5?sun(p,N):vec2(1.,0.);
  float sh=1.-.55*smoothstep(.16,.0,length(max(abs(p.xz)-vec2(1.66,1.86),0.))-.10);
  float bar=smoothstep(.0,.35,abs(sin(p.x*.75+p.z*.5+.6))-.12);
  vec3 g=al*(SUN*.68*q.x*mix(.38,1.,bar)*.72+vec3(.42,.47,.50)*sh);
  vec3 R=reflect(d,N);vec2 rs=R.xy/max(.2,-R.z);vec3 rf=lin(texture2D(uE,vec2(rs.x*.62+.5,rs.y*.8+.5)).rgb);
  g+=rf*fres(N,-d,.04)*1.1*sh;
  c=mix(g,bg,smoothstep(9.,16.,t-length(uEye)*.35));}
 c*=1.-.28*dot(vP,vP)*.5;
 gl_FragColor=vec4(tone(c),1.);}`]
};
// 木目は最初に1回だけ描いて、絵として使い回す
SRC.bake = [SRC.room[0], COMMON + 'varying vec2 vP;void main(){vec2 p=vP*2.15;vec3 al=wood(p);vec4 n=texture2D(uN,p*vec2(1.4,.12));vec2 cu=p*mat2(.94,.34,-.34,.94);al*=1.+.35*.35*smoothstep(.70,.80,texture2D(uN,cu*vec2(3.1,.045)+.4).g);gl_FragColor=vec4(sqrt(al),n.b);}'];
// 果樹園の景色。時刻で色が変わる
SRC.sky = [SRC.room[0], 'precision highp float;varying vec2 vP;uniform sampler2D uSK;uniform vec3 uBgc;uniform vec2 uFit;void main(){vec3 c=texture2D(uSK,vP*uFit*.5+.5).rgb;c=pow(c,vec3(2.2))*uBgc*1.15;c*=1.-.16*dot(vP,vP);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}'];
SRC.copy = [SRC.room[0], 'precision mediump float;varying vec2 vP;uniform sampler2D uBG;void main(){gl_FragColor=texture2D(uBG,vP*.5+.5);}'];
for (const k of ['fruit', 'lit']) SRC[k + 'S'] = [SRC[k][0], 'precision mediump float;void main(){gl_FragColor=vec4(1.);}'];

// 質感のもとになる、つなぎ目のない模様。起動時に1回だけ計算する
function noiseTexture() {
  const S = 256, h = [new Float32Array(S * S), new Float32Array(S * S)], sm = t => t * t * (3 - 2 * t); let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  h.forEach((o, k) => { for (let f = 4 << k, a = .5; f <= 128; f *= 2, a *= .58) { const g = Float32Array.from({ length: f * f }, rnd); for (let y = 0; y < S; y++) { const v = y * f / S, j = v | 0, ty = sm(v - j), r0 = j * f, r1 = (j + 1) % f * f; for (let x = 0; x < S; x++) { const u = x * f / S, i = u | 0, tx = sm(u - i), i1 = (i + 1) % f; o[y * S + x] += a * ((g[r0 + i] * (1 - tx) + g[r0 + i1] * tx) * (1 - ty) + (g[r1 + i] * (1 - tx) + g[r1 + i1] * tx) * ty); } } } });
  h.forEach(o => { let a = 9, b = -9; for (const x of o) { if (x < a) a = x; if (x > b) b = x; } for (let i = 0; i < o.length; i++) o[i] = (o[i] - a) / (b - a); });
  const d = new Uint8Array(S * S * 4), [p, q] = h;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, r = y * S + (x + 1) % S, u = (y + 1) % S * S + x; d[i * 4] = p[i] * 255; d[i * 4 + 1] = q[i] * 255; d[i * 4 + 2] = Math.max(0, Math.min(255, 128 + (q[r] - q[i]) * 900)); d[i * 4 + 3] = Math.max(0, Math.min(255, 128 + (q[u] - q[i]) * 900)); }
  return { d, S };
}
// 奥の景色。小さく描いて引き伸ばし、写真のようにぼかす
function backdrop() {
  const c = document.createElement('canvas'), W = c.width = 128, H = c.height = 128, x = c.getContext('2d'); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ead9b8'); g.addColorStop(.6, '#dccfb2'); g.addColorStop(1, '#b8b49c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.beginPath(); x.rect(30, 0, 58, 66); x.clip(); g = x.createLinearGradient(0, 0, 0, 66); g.addColorStop(0, '#fffdf2'); g.addColorStop(.5, '#f6f6d8'); g.addColorStop(1, '#a9bd7c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const dot = (X, Y, R, col) => { const q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, col + 'cc'); q.addColorStop(.75, col + '99'); q.addColorStop(1, col + '00'); x.fillStyle = q; x.fillRect(X - R, Y - R, 2 * R, 2 * R); };
  for (let i = 0; i < 46; i++) dot(28 + r() * 62, 26 + r() * r() * 46, 3 + r() * 7, ['#7f9c55', '#a5bd6c', '#5f8248', '#d6dd9a'][i % 4]);
  for (let i = 0; i < 26; i++) dot(28 + r() * 62, 6 + r() * 50, 2 + r() * 4, ['#fffbe0', '#fff6c8', '#ffffff'][i % 3]);
  x.restore(); x.fillStyle = '#efe9da'; x.fillRect(57, 0, 4, 66); x.fillRect(27, 0, 4, 68); x.fillRect(87, 0, 4, 68); x.fillStyle = '#f7f1e2'; x.fillRect(22, 65, 74, 5); x.fillStyle = '#9c9a8a'; x.fillRect(22, 70, 74, 2);
  // 窓辺の鉢と瓶
  dot(98, 58, 10, '#8a9a5c'); x.fillStyle = '#b06f4a'; x.fillRect(93, 62, 11, 11); dot(17, 60, 8, '#c9963c'); x.fillStyle = '#c4a06a'; x.fillRect(12, 60, 9, 15);
  return c;
}
function orchard() {
  const c = document.createElement('canvas'), W = c.width = 128, H = c.height = 160, x = c.getContext('2d'); let s = 29; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const g = x.createLinearGradient(0, 0, 0, H); [[0, '#dfeedd'], [.3, '#eef3d2'], [.55, '#c5d79a'], [.8, '#8aa862'], [1, '#62804a']].forEach(q => g.addColorStop(...q)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const dot = (X, Y, R, col, a) => { const q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, col + a); q.addColorStop(.7, col + a); q.addColorStop(1, col + '00'); x.fillStyle = q; x.fillRect(X - R, Y - R, 2 * R, 2 * R); };
  for (let i = 0; i < 60; i++) { const y = r() ** .7 * H; dot(r() * W, y, 6 + r() * 14, ['#6f9450', '#8fae62', '#56783f', '#a9c377'][i % 4], y < 60 ? '44' : '88'); }
  for (let i = 0; i < 46; i++) dot(r() * W, r() * H * .75, 2 + r() * 6, ['#fbfbe0', '#fff7cf', '#e9f2b8'][i % 3], '77');
  return c;
}
// 昼の市場。しま模様の日よけと、並んだ果物の色
function street() {
  const c = document.createElement('canvas'), W = c.width = 128, H = c.height = 128, x = c.getContext('2d'); let s = 17; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const g = x.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#fff4d8'); g.addColorStop(.6, '#f3dfb4'); g.addColorStop(1, '#c9a878'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const dot = (X, Y, R, col, a) => { const q = x.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, col + a); q.addColorStop(.75, col + a); q.addColorStop(1, col + '00'); x.fillStyle = q; x.fillRect(X - R, Y - R, 2 * R, 2 * R); };
  for (let i = 0; i < 26; i++) dot(r() * W, 20 + r() * 26, 5 + r() * 9, ['#8fae62', '#b9cf86', '#6f9450'][i % 3], '88');
  for (const [X, w, col] of [[4, 26, '#4f9a94'], [40, 22, '#e2b04a'], [70, 26, '#d9785a'], [104, 24, '#6d9bb8']]) { x.fillStyle = col; x.globalAlpha = .75; x.fillRect(X, 34, w, 7); x.globalAlpha = .35; x.fillRect(X + 1, 41, w - 2, 20); x.globalAlpha = 1; }
  for (let i = 0; i < 90; i++) dot(r() * W, 60 + r() * 12, 2 + r() * 2.6, ['#f2a71e', '#e8752a', '#f6c945', '#8fae46', '#d5432c'][i % 5], 'dd');
  for (let i = 0; i < 18; i++) dot(r() * W, 14 + r() * 40, 2 + r() * 4, '#fffbe6', '88');
  for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#fff6e2' : '#f0a02a'; x.fillRect(i * 8, 0, 8, 15); x.beginPath(); x.arc(i * 8 + 4, 15, 4, 0, 7); x.fill(); }
  return c;
}
export function setup(cv, phone) {
  const o = { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot/.test(location.search) };
  const gl = cv.getContext('webgl', o); if (!gl) return null;
  const P = {}, names = { fruit: ['aP', 'aN'], lit: ['aP', 'aN', 'aD', 'aT'], room: ['aP'], bake: ['aP'], sky: ['aP'], copy: ['aP'] };
  for (const k in SRC) {
    const p = gl.createProgram();
    SRC[k].forEach((s, i) => { const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(h, `#define TAPS ${phone ? 5 : 10}\n` + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(k, gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
    names[k.replace('S', '')].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); gl.useProgram(p);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
    gl.uniform1i(u.uN, 0); gl.uniform1i(u.uE, 1); gl.uniform1i(u.uSM, 2); gl.uniform1i(u.uBG, 4); gl.uniform1i(u.uWD, 5); gl.uniform1i(u.uSK, 6);
    P[k] = { p, u };
  }
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const tex = (unit, wrap, min, mag, up) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); up(); for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, mag]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  tex(0, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, () => { const { d, S } = noiseTexture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); });
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) { gl.activeTexture(gl.TEXTURE0); gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, phone ? 2 : 8); }
  tex(1, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, backdrop()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); });
  tex(6, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, orchard()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); });
  tex(7, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, () => { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, street()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); });
  // 影の地図。使えない端末では影なしで動かす
  let shadow = null;
  if (gl.getExtension('WEBGL_depth_texture')) {
    const S = phone ? 768 : 1536, fb = gl.createFramebuffer(), N = gl.NEAREST, E = gl.CLAMP_TO_EDGE;
    const c = tex(3, E, N, N, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)), d = tex(2, E, N, N, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, S, S, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) { const bind = on => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, on ? d : null); }; shadow = { begin() { bind(false); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, S, S); gl.clear(gl.DEPTH_BUFFER_BIT); }, end() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); bind(true); } }; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  {
    const S = phone ? 1024 : 2048, t = tex(3, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)), fb = gl.createFramebuffer(), q = gl.createBuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, S, S); gl.disable(gl.DEPTH_TEST); gl.useProgram(P.bake.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.DEPTH_TEST); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, phone ? 2 : 8);
  }
  // ぼけた背景は小さく描いて引き伸ばす
  const back = { t: tex(4, gl.CLAMP_TO_EDGE, gl.LINEAR, gl.LINEAR, () => { }), fb: gl.createFramebuffer(), size() { this.w = Math.ceil(cv.width * (phone ? .4 : .6)); this.h = Math.ceil(cv.height * (phone ? .4 : .6)); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.w, this.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); },
    begin() { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.w, this.h); gl.disable(gl.DEPTH_TEST); }, end() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.bindTexture(gl.TEXTURE_2D, this.t); gl.enable(gl.DEPTH_TEST); } };
  const mesh = (m, sizes, dyn) => {
    const o = { vb: gl.createBuffer(), ib: gl.createBuffer(), sizes, st: sizes.reduce((a, b) => a + b) * 4, use: dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW };
    o.set = (v, ix) => { gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bufferData(gl.ARRAY_BUFFER, v, o.use); if (ix) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, o.use); o.n = ix.length; } };
    o.draw = (n = o.n, from = 0) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib); let off = 0;
      for (let i = 0; i < 4; i++) if (i < sizes.length) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, o.st, off); off += sizes[i] * 4; } else gl.disableVertexAttribArray(i);
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2);
    };
    if (m) o.set(m.v, m.ix); return o;
  };
  return { gl, P, mesh, shadow, back };
}
// 太陽から見た平行投影
export function sunView(cy) {
  const l = Math.hypot(...L3), L = L3.map(x => x / l), m = Math.hypot(L[2], L[0]), r = [L[2] / m, 0, -L[0] / m], u = [L[1] * r[2], L[2] * r[0] - L[0] * r[2], -L[1] * r[0]], E = 1 / 2.7, Z = -1 / 5;
  return new Float32Array([r[0] * E, u[0] * E, L[0] * Z, 0, 0, u[1] * E, L[1] * Z, 0, r[2] * E, u[2] * E, L[2] * Z, 0, 0, -u[1] * cy * E, -L[1] * cy * Z, 1]);
}
export const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
export const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
export const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
// 切り身の座標（右, 奥, 上）を世界へ
export const scale = s => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);
export const LAY = new Float32Array([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
