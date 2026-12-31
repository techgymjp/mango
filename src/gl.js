// 小さな描画部品。外部ライブラリは使わない。
const NOISE = `
float h3(vec3 p){p=fract(p*vec3(.1031,.103,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){return .5+.25*(sin(p.x*3.1+sin(p.y*2.3))+sin(p.y*2.7+sin(p.z*3.7+p.x)));}
`;
const LIGHT = `precision highp float;
uniform vec3 uEye;uniform float uGlow;
const vec3 L=vec3(-.42,.68,-.6);
${NOISE}
vec3 skin(vec3 q,vec3 N,vec3 V){
  float b=smoothstep(-.5,1.1,q.y*.55+q.x*.5+q.z*.35+ns(q*1.6)*.7-.25);
  vec3 c=mix(vec3(.98,.66,.13),vec3(.83,.16,.10),b*.9);
  c=mix(c,vec3(.95,.78,.22),smoothstep(.2,1.1,-q.x*.6-q.y*.5)*.6);
  vec3 g=q*17.;vec3 f=fract(g)-.5;float r=h3(floor(g));
  c+=vec3(.16,.13,.05)*smoothstep(.2,.05,length(f))*step(.55,r);
  c=mix(c,vec3(.33,.22,.10),smoothstep(1.225,1.246,q.y));
  float d=dot(N,L);
  vec3 o=c*(.56+.5*max(d,0.)+.22*max(dot(N,V),0.));
  float F=pow(1.-max(dot(N,V),0.),3.);
  o+=vec3(1.,.72,.42)*F*(.18+.5*max(d+.35,0.));
  o+=vec3(1.,.95,.85)*(pow(max(dot(N,normalize(L+V)),0.),28.)*.4+pow(max(dot(N,normalize(vec3(.5,.6,.6))),0.),60.)*.22);
  return o;}
vec3 flesh(float h,float e,vec3 N,vec3 V,vec3 q){
  float d=dot(N,L);
  vec3 c=mix(vec3(1.,.73,.13),vec3(.98,.47,.02),smoothstep(0.,1.,h));
  c*=.965+.05*ns(q*vec3(9.,3.,9.));
  vec3 o=c*(.74+.34*clamp((d+.5)/1.5,0.,1.));
  o=mix(o,o*vec3(1.,.72,.45)+vec3(.05,.0,.0),(1.-clamp(d*1.4+.25,0.,1.))*.75);
  o*=mix(vec3(1.),vec3(.86,.55,.40),h*h);
  float t=pow(max(dot(V,normalize(-L+N*.35)),0.),2.)*(1.-h*.8);
  o+=vec3(1.,.50,.04)*t*.42;
  o+=vec3(1.,.62,.12)*(pow(e,8.)*.10*(1.-h)+uGlow*(.32*(1.-h)));
  o+=vec3(1.,.97,.82)*pow(max(dot(N,normalize(L+V)),0.),46.)*.42;
  float F=pow(1.-max(dot(N,V),0.),3.);o+=vec3(1.,.7,.2)*F*.13;
  return o;}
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
  LIGHT + `uniform mat4 uM;uniform vec2 uYaw;uniform float uKy,uTh,uMode;uniform vec2 uSeam;
varying vec3 vW,vN,vQ,vP;varying float vF,vA,vB,vS;
void main(){vec3 V=normalize(uEye-vW),N=normalize(vN),c;
 if(vF>0.){N=mat3(uM)*vec3(vS,0.,0.);
  c=flesh(.12,0.,N,V,vP);
  vec3 s=vec3(vP.x*uYaw.x-vP.z*uYaw.y,vP.y,vP.x*uYaw.y+vP.z*uYaw.x);
  float q=pow(abs(s.x)/uTh,2.)+pow(s.z/.66,2.)+pow(abs(s.y)/.98,2.4);
  float fib=.5+.5*sin(vP.z*60.+sin(vP.y*9.)*2.);
  c=mix(c,vec3(.98,.86,.52)*(.9+.12*fib),smoothstep(2.1,.95,q)*.75);
  c=mix(c,vec3(.95,.72,.2),smoothstep(.05,.0,vF)*.4);
 }else{c=skin(vQ,N,V);
  float s=uSeam.x>.5?abs(vA):uSeam.x<-.5?abs(vB):9.;
  if(vP.y>uKy)c=mix(c,vec3(1.,.62,.08),smoothstep(.026,.012,s));
  if(vP.y>uKy)c=mix(c,vec3(.45,.13,.02),smoothstep(.010,.003,s));}
 gl_FragColor=vec4(c,1.);}`],
  lit: [`
attribute vec3 aP,aN,aD;uniform mat4 uVP,uM;uniform vec3 uS;varying vec3 vW,vN,vP;varying vec3 vD;
void main(){vP=aP;vec4 w=uM*vec4(aP*uS,1.);vW=w.xyz;vN=mat3(uM)*aN;vD=aD;gl_Position=uVP*w;}`,
  LIGHT + `uniform vec4 uC;varying vec3 vW,vN,vP;varying vec3 vD;
void main(){vec3 V=normalize(uEye-vW),N=normalize(vN),c;float k=vD.z,a=1.;
 if(k<.5)c=flesh(vD.x,vD.y,N,V,vP);
 else if(k<1.5){if(dot(N,V)<0.)N=-N;c=skin(vec3(.35-vP.z*.4,vD.y*.9,vD.x*.9),N,V);}
 else if(k<2.5){if(dot(N,V)<0.)N=-N;float d=.5+.5*dot(N,L);c=uC.rgb*(.66+.38*d);
   float r=vD.x;c=mix(c,vec3(.16,.42,.55),uC.a*smoothstep(.018,.008,abs(r-1.62)));c=mix(c,vec3(.16,.42,.55),uC.a*.55*smoothstep(.014,.004,abs(r-1.55)));
   c*=1.-.42*uC.a*smoothstep(1.35,.75,r);
   c+=pow(max(dot(N,normalize(L+V)),0.),50.)*.35;}
 else if(k<3.5){float f=.5+.5*sin(vP.z*34.+sin(vP.y*4.+vP.z*3.));c=mix(vec3(.98,.87,.60),vec3(1.,.95,.76),f)*(.7+.35*max(dot(N,V),0.));a=uC.a*(.75+.25*(1.-abs(dot(N,V))));}
 else if(k<4.5){c=mix(vec3(.80,.33,.0),vec3(1.,.93,.45),vD.y);c=mix(c,vec3(.95,.12,.05),smoothstep(.93,1.,vD.x)*step(.93,vD.x));a=uC.a*vD.x;}
 else if(k<5.5){if(dot(N,V)<0.)N=-N;float s=pow(max(dot(N,normalize(L+V)),0.),8.);c=mix(vec3(.60,.68,.72),vec3(.93,.96,.97),clamp(s+vD.x*.6+vP.y*.6,0.,1.));}
 else {if(dot(N,V)<0.)N=-N;c=vec3(.33,.19,.12)*(.8+.5*max(dot(N,L),0.));}
 gl_FragColor=vec4(c,a);}`],
  // 台所の朝：窓あかりと、木のまな板
  room: [`attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,.9999,1.);}`,
  `precision highp float;varying vec2 vP;uniform vec3 uEye,uRt,uUp,uFw;uniform vec2 uTan;uniform vec4 uSh[3];uniform float uTb;
${NOISE}
void main(){vec3 d=normalize(uFw+uRt*vP.x*uTan.x+uUp*vP.y*uTan.y);vec3 c;
 float t=(uTb-uEye.y)/d.y;vec3 p=uEye+d*t;
 if(d.y<-.001&&p.z>-5.5){
  vec3 cl=mix(vec3(.55,.80,.80),vec3(.86,.95,.90),smoothstep(3.,-5.,p.z));
  vec2 tl=abs(fract(p.xz*.62+.5)-.5);cl*=1.-.07*smoothstep(.478,.492,max(tl.x,tl.y));
  vec2 q=abs(p.xz-vec2(0.,.1))-vec2(1.55,1.75);float b=length(max(q,0.))-.28;
  float g=ns(vec3(p.x*1.4,p.z*.35,2.));float gr=sin((p.x+g*.35)*34.)*.5+.5;
  vec3 w=mix(vec3(.90,.71,.47),vec3(.80,.57,.34),gr*.35+g*.3);w+=.05*smoothstep(-.06,-.02,b);
  cl*=1.-.35*smoothstep(.45,.0,length(max(abs(p.xz-vec2(.12,.26))-vec2(1.55,1.75),0.))-.2);
  c=mix(w,cl,smoothstep(-.008,.012,b));
  float lt=p.x*.9+p.z*.25;c+=vec3(.13,.10,.04)*smoothstep(-.9,-.3,sin(lt*1.5+.8))*smoothstep(4.,-3.,p.z);
  for(int i=0;i<3;i++){vec2 s=(p.xz-uSh[i].xy)/uSh[i].z;c*=1.-uSh[i].w*smoothstep(1.25,.35,length(s-vec2(.1,.16)))*vec3(.8,1.,1.05);}
 }else{
  float x=d.x/max(.2,-d.z),y=d.y/max(.2,-d.z);
  c=mix(vec3(.72,.90,.89),vec3(.93,.97,.90),smoothstep(-.3,.5,y));
  vec2 w=vec2(x+.06,y-.17);vec2 a=abs(w)-vec2(.24,.27);
  float win=smoothstep(.05,-.03,max(a.x,a.y));
  float bar=smoothstep(.004,.018,abs(w.x))*smoothstep(.004,.018,abs(w.y+.02));
  vec3 sky=mix(vec3(.98,.96,.78),vec3(1.,1.,.96),smoothstep(-.2,.3,w.y));
  sky=mix(sky,vec3(.72,.87,.66),smoothstep(.02,-.1,w.y+.09+.03*sin(x*31.)+.02*sin(x*57.))*.6);
  c=mix(c,mix(vec3(.88,.90,.82),sky,bar),win);
  c+=vec3(.20,.16,.07)*exp(-dot(w,w)*9.);
  c=mix(c,vec3(.80,.92,.88),smoothstep(-.02,-.12,y)*.6);
 }
 gl_FragColor=vec4(c,1.);}`]
};
export function setup(cv) {
  const o = { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot/.test(location.search) };
  const gl = cv.getContext('webgl', o); if (!gl) return null;
  const P = {};
  const names = { fruit: ['aP', 'aN'], lit: ['aP', 'aN', 'aD'], room: ['aP'] };
  for (const k in SRC) {
    const p = gl.createProgram();
    SRC[k].forEach((s, i) => { const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(k, gl.getShaderInfoLog(h)); gl.attachShader(p, h); });
    names[k].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
    P[k] = { p, u };
  }
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const mesh = (m, sizes, dyn) => {
    const o = { vb: gl.createBuffer(), ib: gl.createBuffer(), sizes, st: sizes.reduce((a, b) => a + b) * 4, use: dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW };
    o.set = (v, ix) => { gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bufferData(gl.ARRAY_BUFFER, v, o.use); if (ix) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, o.use); o.n = ix.length; } };
    o.draw = (n = o.n, from = 0) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, o.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.ib); let off = 0;
      for (let i = 0; i < 3; i++) if (i < sizes.length) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, sizes[i], gl.FLOAT, false, o.st, off); off += sizes[i] * 4; } else gl.disableVertexAttribArray(i);
      gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, from * 2);
    };
    if (m) o.set(m.v, m.ix); return o;
  };
  return { gl, P, mesh };
}
export const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
export const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
export const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
// 切り身の座標（右, 奥, 上）を世界へ
export const LAY = new Float32Array([1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1]);
