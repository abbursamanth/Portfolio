/* Every shader in the world. Units: 1 = 10 cm. He sits at the origin, 9.7 tall, facing +z. */
export const noise = /* glsl */ `
#define TAU 6.2831853
vec4 four(vec2 u){vec3 q=vec3(u*2048.,1.);vec4 p=fract(q.xyxy*vec4(.1031,.1030,.0973,.1099)+.317);p+=dot(p,p.wzxy+33.33);return fract((p.xxyz+p.yzzw)*p.zywx);} // four even random numbers per grain
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
uniform sampler2D uNoise;
// smooth noise from one lookup: the green channel is the red one, a layer up
float vn(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);vec2 u=i.xy+vec2(37.,239.)*i.z+f.xy;vec2 g=textureLod(uNoise,(u+.5)/256.,0.).rg;return mix(g.x,g.y,f.z);}
float fbm(vec3 p){return vn(p)*.52+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.14+vn(p*8.3)*.07;}
vec3 fire(float x){return vec3(3.2*smoothstep(0.,.4,x),2.3*smoothstep(.12,.8,x)*x,.75*pow(x,3.2));}
`
export const common = /* glsl */ `
uniform float uTime,uS,uWater,uBeat,uFog,uMirror,uFlood;uniform vec3 uLight,uLightCol,uLow,uTop,uSun,uSunCol;uniform float uSunR;
float near(float k,float w){return smoothstep(w,0.,abs(uS-k));}
`
const world = /* glsl */ `varying vec3 vW,vN;varying vec2 vUv;`

/* ---------- sky ---------- */
export const skyVert = /* glsl */ `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`
export const sunFn = /* glsl */ `
// how much of the sun's disc lies along a ray
vec2 sunAt(vec3 ro,vec3 rd){if(uSunR<.05)return vec2(0);vec3 q=uSun-ro;float d=length(q),a=acos(clamp(dot(rd,q/d),-1.,1.)),r=asin(min(.99,uSunR/d));
 return vec2(smoothstep(r*1.006,r*.994,a),exp(-max(0.,a-r)/(r*.9)));}`
export const skyFrag = /* glsl */ `${noise}${common}${sunFn}varying vec3 vD;uniform float uStars;
void main(){vec3 d=normalize(vD);float h=d.y;
 vec3 c=mix(uLow,uTop,smoothstep(-.02,.5,h));c+=uLow*.9*exp(-abs(h)*9.);
 float cl=fbm(vec3(d.x*3./(abs(h)+.25),h*7.,d.z*3./(abs(h)+.25)+uTime*.012));c*=.62+.8*cl;
 vec2 s=sunAt(cameraPosition,d);
 float skin=fbm(d*34.+1.7)*.5+.5;
 c+=uSunCol*(s.x*(1.15*mix(.82,1.,skin))+s.y*.17*(.6+.6*cl));
 vec3 g=d*150.,ig=floor(g);float st=h3(ig),r=length(fract(g)-.5);c+=uStars*step(.9965,st)*smoothstep(.32,0.,r)*(.5+.5*sin(uTime*(1.+st*9.)+st*90.))*smoothstep(-.05,.3,h)*(1.-s.x)*vec3(.9,.92,1.)*1.6;
 gl_FragColor=vec4(c,1);}`

/* ---------- him, the stones, the heart, the brain ---------- */
export const bodyVert = /* glsl */ `${common}${world}uniform float uBeatAmt;
void main(){vec3 p=position,n=normal;vUv=uv;
 #ifdef USE_INSTANCING
 p=(instanceMatrix*vec4(p,1.)).xyz;n=mat3(instanceMatrix)*n;
 #endif
 #ifdef BREATH
 p+=n*uv.y*.085*(.5+.5*sin(uTime*1.05));
 #endif
 #ifdef HEART
 float sq=uBeat*uBeatAmt;p*=1.+vec3(.055,.03,.055)*sq;p=mix(p,p*(.96+.02*sin(p.y*9.)),sq*.8);float a=sq*.10*(p.y-.3);p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
 #endif
 vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`
export const bodyFrag = /* glsl */ `${noise}${common}${world}
uniform vec3 uTint;uniform float uMelt,uRim,uInner,uGloss,uKind;uniform vec3 uSeat,uSeatCol;
void main(){
 if(uMirror>.5&&vW.y<uWater)discard;
 float m=fbm(vW*2.3+vec3(0,-uTime*.12,0)),edge=0.;
 #ifndef SOLID
 float cut=uMelt*1.18-.09;float k=m*.8+.1;if(k<cut)discard;edge=smoothstep(cut+.075,cut,k)*step(.001,uMelt);
 #endif
 vec3 V=normalize(cameraPosition-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 vec3 q=uLight-vW;float dl=length(q);vec3 L=q/dl;float nv=max(0.,dot(N,V));
 float grain=fbm(vW*11.);
 vec3 c=uTint*(uLow*(.35+.45*N.y)+uTop*.6+.006);
 float wrap=max(0.,(dot(N,L)+.18)/1.18);
 c+=uTint*uLightCol*wrap*.62*(.75+.5*grain);
 float back=.35+.65*smoothstep(-.35,.9,dot(-V,L));
 float rim=pow(1.-nv,2.6)*smoothstep(-.45,.75,dot(N,L)*.7+back*.45);
 c+=uLightCol*rim*uRim*back*(.7+.6*grain);
 vec3 H=normalize(L+V);c+=uLightCol*pow(max(0.,dot(N,H)),mix(18.,70.,uGloss))*uGloss*.8;
 // light from under the skin, at the seat that is awake
 float sd=length((vW-uSeat)*vec3(1.,1.,.75));float vein=smoothstep(.022,.0,abs(fbm(vW*1.7+9.)-.5));
 c+=uSeatCol*uInner*(exp(-sd*sd/.55)*.9+exp(-sd*sd/6.)*(.10+1.3*vein*step(uS,5.4)))*(.5+.5*nv);
 c+=mix(uLightCol,vec3(1.),.25)*edge*1.7;
 if(uKind>2.5){ // brain: folds stay dark, thoughts run over it
  float fold=smoothstep(.0,.9,nv);float w=0.;
  for(int i=0;i<5;i++){float fi=float(i),t=uTime*.36+fi*.37,id=floor(t);vec3 o=normalize(vec3(h1(id*3.1+fi)-.5,h1(id*5.7+fi)*.8-.2,h1(id*7.3+fi)-.5))*.62;float d=length((vW-uSeat)-o),f=fract(t);w+=exp(-pow((d-f*1.25)/.032,2.))*(1.-f)*(1.-f);}
  c=c*.8+uLightCol*(.05*pow(1.-nv,1.6))+uSeatCol*w*.9*(.45+.9*grain)*fold;}
 else if(uKind>1.5){ // heart: wet muscle
  c+=uTint*uSeatCol*.16*uBeat*nv;c*=.35+.9*pow(nv,.8);float f=smoothstep(.35,.65,vn(vec3(vW.x*9.,vW.y*3.,vW.z*9.)*3.));c*=.82+.3*f;}
 // the sea throws light back up, and the air takes the far things
 c+=uTint*uLightCol*uFlood*.10*smoothstep(3.,.0,vW.y-uWater)*(.5+.5*sin(vW.x*3.+uTime*1.7+sin(vW.z*4.+uTime)));
 c=mix(c,uLow*.8,1.-exp(-uFog*length(cameraPosition-vW)));
 gl_FragColor=vec4(c,1);}`

/* ---------- ground, the cut face, roots ---------- */
export const dune = /* glsl */ `float dune(vec2 p){float d=length(p);return (fbm(vec3(p*.052,2.))-.42)*13.*smoothstep(8.,64.,d)*mix(1.,.10,smoothstep(-14.,10.,p.y))+(vn(vec3(p*.33,5.))-.5)*.34*smoothstep(3.,9.,d);}`
export const groundVert = /* glsl */ `${noise}${common}${dune}${world}
void main(){vec3 p=position;p.y+=dune(p.xz)*(1.-.94*uFlood)-.02;vec2 e=vec2(.35,0);float f=1.-.94*uFlood;
 vN=normalize(vec3((dune(p.xz-e.xy)-dune(p.xz+e.xy))*f,.7,(dune(p.xz-e.yx)-dune(p.xz+e.yx))*f));vW=p;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
export const groundFrag = /* glsl */ `${noise}${common}${world}uniform float uCut;
void main(){float crack=uCut+fbm(vec3(vW.x*.5,0,3.))*2.4-1.+.35*vn(vec3(vW.x*3.,1,1));if(vW.z>crack)discard;
 vec3 V=normalize(cameraPosition-vW),L=normalize(uLight-vW);float d=length(vW.xz);
 float rip=sin(vW.z*3.4+fbm(vec3(vW.xz*.32,1.))*9.)*.5+.5,gr=vn(vW*9.);
 vec3 N=normalize(vN+vec3(gr-.5,0,(rip-.5)*.9)*.42*smoothstep(60.,8.,d));
 float lit=max(0.,dot(N,L)),gl=pow(max(0.,1.-dot(N,V)),4.);
 vec3 s=vec3(.40,.27,.19);vec3 c=s*(uLow*.6+uTop*.4)+s*uLightCol*lit*.85+uLightCol*gl*.10*smoothstep(-.2,.6,dot(-V,L));
 c*=.72+.42*gr;c*=mix(.22,1.,smoothstep(2.,6.5,length(vW.xz*vec2(.8,1.)-vec2(0,.8))));
 c+=uLightCol*exp(-abs(vW.z-crack)*3.2)*.35*step(uCut,40.);
 c=mix(c,uLow*.95+uLow*uLightCol*.12,1.-exp(-uFog*1.5*length(cameraPosition-vW)));gl_FragColor=vec4(c,1);}`
export const soilFrag = /* glsl */ `${noise}${common}${world}uniform float uCut,uGrow;
void main(){vec2 p=vW.xy;float top=0.;if(p.y>top+.05*vn(vec3(p.x*2.,1,1)))discard;
 float dep=-p.y,b=dep+fbm(vec3(p.x*.12,dep*.3,1.))*5.;float n=fbm(vec3(p*1.1,4.)),fine=vn(vec3(p*13.,2.));
 vec3 c=mix(vec3(.23,.085,.045),vec3(.10,.035,.03),smoothstep(0.,13.,b));c=mix(c,vec3(.30,.13,.07),smoothstep(.42,.5,sin(b*1.15)*.5*n+n*.62)*.55);
 // stones set in the clay
 vec2 g=p*.55+vec2(0,n*.6),ig=floor(g);float st=h3(vec3(ig,3.)),r=length((fract(g)-.5-vec2(h1(st*9.)-.5,h1(st*5.)-.5)*.4)*vec2(1.,1.35));float stone=smoothstep(.30,.26,r+n*.10)*step(.62,st);
 c=mix(c,vec3(.17,.12,.11)*(1.25-r*2.6),stone);c*=.5+.8*fine*n+.35*n;
 float warm=exp(-length(p*vec2(.5,.36))*.42)*uGrow;c*=uLow*2.+uLightCol*(.16+1.5*warm);c*=mix(1.,.3,smoothstep(8.,30.,dep));
 c+=uLightCol*.16*exp(-dep*2.4);
 c=mix(c,uLow*.25,1.-exp(-uFog*.8*length(cameraPosition-vW)));gl_FragColor=vec4(c,1);}`
export const rootVert = /* glsl */ `varying vec2 vUv;varying vec3 vW,vN;attribute vec2 aRoot;varying vec2 vR;void main(){vUv=uv;vR=aRoot;vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
export const rootFrag = /* glsl */ `${noise}${common}varying vec2 vUv,vR;varying vec3 vW,vN;uniform float uGrow,uFade;
void main(){float at=vR.x;if(at>uGrow*1.02||uFade<.01)discard;if(uMirror>.5)discard;
 float tip=smoothstep(.14,.0,uGrow-at),nv=abs(dot(normalize(cameraPosition-vW),normalize(vN)));
 float sap=pow(.5+.5*sin(at*34.+uTime*2.6+vR.y*TAU),14.);
 vec3 c=vec3(.10,.045,.03)*(.3+nv)+uLightCol*(.11+tip*1.5*step(uGrow,.995)+sap*1.0)*(.35+nv)*mix(1.,.5,at);
 gl_FragColor=vec4(c*uFade,1);}`

/* ---------- sea ---------- */
export const waterVert = /* glsl */ `varying vec3 vW;varying vec4 vC;uniform float uWater;void main(){vW=vec3(position.x,uWater,position.z);vC=projectionMatrix*viewMatrix*vec4(vW,1.);gl_Position=vC;}`
export const waterFrag = /* glsl */ `${noise}${common}${sunFn}varying vec3 vW;varying vec4 vC;uniform sampler2D uSky;uniform vec4 uRing[6];uniform float uRain,uHum,uCut;uniform vec3 uMode;
float ring(vec2 p,vec2 c,float age,float sp){float d=length(p-c),r=age*sp;return sin((d-r)*5.5)*exp(-pow((d-r)*1.1,2.))*exp(-age*.75);}
float ht(vec2 p){float d=length(p);float h=(vn(vec3(p*.55,uTime*.5))-.5)*.16+(vn(vec3(p*1.7+4.,uTime*.8))-.5)*.05;h*=smoothstep(1.,14.,d)*.9+.1;h*=1.-uHum*.8;
 h+=.045*sin(d*2.2-uTime*2.1)*exp(-d*.075)*(1.-uHum);
 for(int i=0;i<6;i++)if(uRing[i].w>0.)h+=.16*ring(p,uRing[i].xy,uTime-uRing[i].z,3.4);
 if(uRain>.01)for(int k=0;k<2;k++){vec2 g=p*(.42+.21*float(k))+float(k)*7.3,ig=floor(g);float r=h3(vec3(ig,float(k))),t=uTime*(.6+.3*r)+r*9.;float id=floor(t);vec2 c=vec2(h1(id+r*31.),h1(id*1.7+r*17.))*.5+.25;float dd=length(fract(g)-c),a=fract(t);h+=uRain*.13*sin((dd-a*.45)*42.)*exp(-pow((dd-a*.45)*13.,2.))*(1.-a);}
 h+=uHum*.05*sin(d*uMode.z*1.6-uTime*7.)*exp(-d*.09);return h;}
void main(){if(uFlood<.004&&uWater<-13.)discard;
 vec2 p=vW.xz;float dist=length(cameraPosition-vW);vec3 V=(cameraPosition-vW)/dist;
 vec2 e=vec2(.05+dist*.0015,0);float h0=ht(p);vec3 N=normalize(vec3(h0-ht(p+e.xy),e.x,h0-ht(p+e.yx)));N=normalize(mix(N,vec3(0,1,0),smoothstep(30.,160.,dist)*.8));
 bool below=cameraPosition.y<uWater;
 vec2 uv=vC.xy/vC.w*.5+.5;vec3 c;
 if(below){float k=pow(1.-abs(V.y),2.);c=mix(uSunCol*.5+uLightCol*.55,uLow*.7,k)*(.55+2.4*smoothstep(.04,.0,abs(N.x+N.z)));gl_FragColor=vec4(c,.85);return;}
 vec3 r=texture2D(uSky,clamp(uv+N.xz*vec2(.55,.75)/(1.+dist*.02),.002,.998)).rgb;
 float f=.035+.965*pow(1.-max(0.,dot(V,N)),4.2);
 vec3 deep=uLow*.10+uTop*.35;c=mix(deep,r,clamp(f*1.05+.06,0.,1.));
 vec3 L=normalize(uSun-vW),H=normalize(L+V);if(uSunR>.05)c+=uSunCol*pow(max(0.,dot(N,H)),240.)*2.6;
 vec3 q=uLight-vW;float dl=length(q);c+=uLightCol*pow(max(0.,dot(N,normalize(q/dl+V))),110.)*.9*exp(-dl*.03);
 c+=uLightCol*max(0.,h0)*.9*exp(-length(p)*.05)*(.25+uHum);
 c=mix(c,uLow*1.5,max((1.-exp(-uFog*1.2*dist))*.8,smoothstep(60.,330.,dist)*.96));
 gl_FragColor=vec4(c,smoothstep(0.,.03,uFlood));}`

/* ---------- flame around him ---------- */
export const flameVert = /* glsl */ `varying vec2 vP;uniform vec3 uRight;void main(){vP=position.xy;vec3 w=uRight*position.x+vec3(0.,position.y,0.)+vec3(0,0,.2);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
export const flameFrag = /* glsl */ `${noise}${common}varying vec2 vP;uniform float uBurn;
void main(){if(uBurn<.01)discard;if(uMirror>.5&&vP.y<uWater)discard;vec2 p=vP;float y=p.y;
 float w1=fbm(vec3(p.x*.42,y*.30-uTime*2.1,uTime*.35)),w2=fbm(vec3(p.x*.9+w1*2.2,y*.55-uTime*3.3,4.+uTime*.5));
 float x=p.x+(w1-.5)*(1.2+y*.42);float wide=mix(4.7,1.7,smoothstep(0.,9.,y))*mix(1.,.45,smoothstep(8.,17.,y))+.8;
 float body=1.-smoothstep(.0,1.,abs(x)/wide);float top=mix(3.,14.,uBurn);
 float f=body*1.35+(w2-.56)*2.1-smoothstep(0.,1.,y/top)*1.25-.12;f*=smoothstep(-.3,.6,y);f=clamp(f,0.,1.)*uBurn;
 gl_FragColor=vec4(fire(f)*f*.62,1.);}`

/* ---------- birds ---------- */
export const birdVert = /* glsl */ `${noise}${common}attribute vec4 aR;uniform float uFly;uniform vec3 uFrom;varying float vL;
vec3 path(float t){float a=aR.x*TAU+t*(.32+.22*aR.y),u=clamp(uFly*1.5-aR.z*.5,0.,1.);u=u*u*(3.-2.*u);
 float rad=mix(.3,5.+aR.y*17.,u),y=mix(uFrom.y,3.+aR.w*17.+u*8.*aR.z+uFly*uFly*22.,u);
 vec3 p=vec3(cos(a)*rad,y+sin(t*.7+aR.x*30.)*1.1*u,sin(a)*rad);p+=(vec3(vn(vec3(t*.4,aR.x*9.,1.)),vn(vec3(t*.4,aR.x*9.,5.)),vn(vec3(t*.4,aR.x*9.,8.)))-.5)*5.*u;return p;}
void main(){vec3 a=path(uTime),b=path(uTime+.06),f=normalize(b-a+1e-5),r=normalize(cross(f,vec3(0,1,0))),up=cross(r,f);
 float fl=sin(uTime*(10.+aR.y*5.)+aR.x*40.)*.8*(.6+.4*sin(uTime*.7+aR.w*9.)),s=(.20+.16*aR.w)*smoothstep(.02,.3,clamp(uFly*1.5-aR.z*.5,0.,1.))*smoothstep(1.,.93,uFly);
 vec3 p=position;float w=abs(p.x);p.y+=w*fl-w*w*fl*.35;s*=smoothstep(3.,9.,length(cameraPosition-a));vec3 q=a+(r*p.x+up*p.y+f*p.z)*s*1.7;
 vL=.45+.55*fl*sign(p.x+.001)*.4+.35*w;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`
export const birdFrag = /* glsl */ `${common}varying float vL;uniform float uFly;void main(){if(uFly<.004||uFly>.996)discard;gl_FragColor=vec4((uLightCol*.34+.2)*(.35+vL),1);}`

/* ---------- his name, cut out of the sun ---------- */
export const nameVert = /* glsl */ `varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`
export const nameFrag = /* glsl */ `${noise}${common}${sunFn}varying vec2 vUv;varying vec3 vW;uniform sampler2D uMap;uniform float uGone;
void main(){float n=fbm(vec3(vW.xy*1.5-vec2(uTime*.3,0),uTime*.15));vec2 off=vec2((n-.2)*uGone*.07,0.);float a=texture2D(uMap,vUv-off*vec2(1.,.4)).r;
 a*=smoothstep(uGone*1.5-.35,uGone*1.5-.1,n*.9+.05+vUv.x*.12);if(a<.01||uMirror>.5)discard;
 float s=smoothstep(.35,.8,sunAt(cameraPosition,normalize(vW-cameraPosition)).x);gl_FragColor=vec4(mix(vec3(.80,.72,.58),vec3(.035,.026,.02),s),a);}`

/* ---------- drifting dust close to the lens ---------- */
export const dustVert = /* glsl */ `${noise}${common}attribute vec4 aR;uniform float uPx,uFocus,uBox;varying float vA;
void main(){vec3 b=vec3(uBox,uBox*.7,uBox);vec3 p=aR.xyz*b+vec3(uTime*.35,sin(uTime*.2+aR.w*30.)*.6+uTime*.12*(aR.w-.3),uTime*.12)*(uBox/40.);p=cameraPosition+mod(p-cameraPosition,b)-b*.5;
 vec4 v=viewMatrix*vec4(p,1.);float d=max(.02,-v.z);gl_Position=projectionMatrix*v;float s=uBox*.0011*(.5+aR.w),c=uBox*.0016*abs(d-uFocus)/uFocus*1.6;c=min(c,uBox*.012);
 float px=(s+c)*uPx/d;gl_PointSize=clamp(px,1.2,64.);vA=min(1.,s*s/((s+c)*(s+c))*2.8+.02)*smoothstep(uBox*.5,uBox*.32,d)*smoothstep(.0,uBox*.05,d);if(uMirror>.5||p.y<uWater&&cameraPosition.y>uWater)vA=0.;}`
export const dustFrag = /* glsl */ `${common}varying float vA;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.8,r)*(.72+.4*smoothstep(.5,1.,r));if(vA*a<.004)discard;gl_FragColor=vec4((uLightCol*.7+uLow)*vA*a*.55,1.);}`

/* ---------- the quarter of a million grains ---------- */
export const grain = /* glsl */ `
uniform float uGrow,uBurn,uLids,uPupil,uHum,uPlace;uniform vec3 uMode;
// chapter 5: how hard the plate shakes at a point. Sand leaves where it shakes and rests where it does not.
float plate(vec2 p){float r=length(p),a=atan(p.y,p.x);return cos(uMode.x*a)*sin(r*uMode.y+.6)*smoothstep(.6,5.,r)+.85*cos(r*uMode.z);}
`
export const simFrag = /* glsl */ `precision highp float;precision highp int;layout(location=0) out vec4 oP;layout(location=1) out vec4 oV;
in vec2 vUv;uniform sampler2D tP,tV,tBody,tHeart,tBrain,tRoot,tVein;uniform float uDt,uKick;uniform vec4 uHand;uniform vec3 uHandV;
${noise}${common}${grain}
vec3 curl(vec3 p){float e=.35;vec3 o=vec3(0,31.4,71.7);
 #define N3(q) vec3(vn(q+o.x),vn(q+o.y),vn(q+o.z))
 vec3 y1=N3(p+vec3(0,e,0)),y0=N3(p-vec3(0,e,0)),x1=N3(p+vec3(e,0,0)),x0=N3(p-vec3(e,0,0)),z1=N3(p+vec3(0,0,e)),z0=N3(p-vec3(0,0,e));
 return vec3((y1.z-y0.z)-(z1.y-z0.y),(z1.x-z0.x)-(x1.z-x0.z),(x1.y-x0.y)-(y1.x-y0.x))/(2.*e);}
vec4 pick(sampler2D t,float a){return texture(t,vec2(fract(a*61.7),a));}
struct G{vec3 p;float b,jump,k,n;}; // place, brightness, 1 = reappear there, stiffness, turbulence
bool born(float l,float rate){return l<uDt*rate*1.2;}
G goal(int c,vec4 r){G g=G(vec3(0),.3,0.,16.,.6);vec3 body=texture(tBody,vUv).xyz;
 if(c==0){ // dust in the wind, some of it blown off his shoulders
  if(r.z<.42){float sp=.10+.12*r.x,l=fract(r.y+uTime*sp);g.p=body+vec3(l*l*13.,l*1.6+sin(l*7.+r.x*20.)*.5*l,(r.w-.5)*5.*l);g.b=(1.-l)*(1.-l)*.55*smoothstep(0.,.05,l);g.jump=float(born(l,sp));}
  else{float sp=.018+.03*r.w,l=fract(r.x+uTime*sp);g.p=vec3((l-.5)*110.,.1+pow(r.w,5.)*13.,(r.y-.5)*70.-6.);g.p.y+=sin(g.p.x*.16+r.y*20.)*.35;g.b=.16*sin(l*3.1416);g.jump=float(born(l,sp));}}
 else if(c==1){ // sap climbing the roots
  if(r.z<.80){float row=(floor(r.x*96.)+.5)/96.,sp=.05+.05*r.w,l=fract(r.y-uTime*sp);float u=l*uGrow;g.p=texture(tRoot,vec2(u*.985+.007,row)).xyz;float w=.03+.22*pow(r.w,6.);g.p+=(vec3(h1(r.x*77.),h1(r.y*77.),h1(r.w*77.))-.5)*w*2.*(1.2-u);g.b=(.16+.75*pow(r.w,5.))*smoothstep(0.,.3,uGrow)+.8*smoothstep(.12,0.,uGrow-u)*step(uGrow,.99)*smoothstep(0.,.3,uGrow);g.jump=float(l>1.-uDt*sp*1.2);g.n=.12;g.k=40.;}
  else{g.p=vec3((r.x-.5)*44.,-r.y*19.,5.6+r.w*7.);g.p.x+=sin(uTime*.2+r.w*40.)*.6;g.p.y+=mod(uTime*.25+r.w*3.,3.);g.b=.12;}}
 else if(c==2){ // rain, and the skin of the sea
  if(r.z<.30){float sp=.75+.5*r.w,l=fract(r.x*17.+uTime*sp);vec2 q=(vec2(r.x,r.y)-.5)*vec2(62.,52.);g.p=vec3(q.x-l*1.2,uWater+(1.-l)*24.,q.y);g.b=.5;g.jump=float(born(l,sp));g.k=90.;g.n=0.;}
  else{float R=1.2+34.*pow(r.x,.75),a=r.y*TAU+uTime*.02;g.p=vec3(cos(a)*R,uWater,sin(a)*R);float w=sin(R*2.2-uTime*2.1);g.p.y+=.07+.10*w*exp(-R*.06)+.05*sin(g.p.x*.8+uTime);g.b=.04+.62*pow(max(0.,w),4.)*exp(-R*.07)+.5*pow(r.w,22.);g.n=.05;g.k=30.;}}
 else if(c==3){ // he burns
  float sp=.24+.42*r.w,l=fract(r.x*13.+uTime*sp);
  if(r.z<.74){float h=l*l*(4.+9.*r.y)+l*1.6;g.p=body;g.p.xz*=1.-.55*smoothstep(0.,1.,l)*smoothstep(1.,8.,body.y+h);g.p.y+=h;g.p.x+=(vn(vec3(g.p.xy*.5-vec2(0,uTime*2.),r.w*3.))-.5)*3.4*l;g.p.z+=(vn(vec3(g.p.zy*.5-vec2(0,uTime*2.),9.))-.5)*2.6*l;g.b=pow(1.-l,1.5)*.85*uBurn+.05;}
  else{sp*=.42;l=fract(r.x*13.+uTime*sp);float a=r.y*TAU+l*3.+uTime*.1,R=1.2+(3.+l*15.)*r.w*r.w*(r.z-.74)/.26;g.p=vec3(cos(a)*R,uWater+l*(12.+16.*r.y),sin(a)*R);g.p.xz+=(vec2(vn(vec3(g.p.xy*.22,uTime*.25+r.w)),vn(vec3(g.p.zy*.22,uTime*.25+7.)))-.5)*9.*l;g.b=(1.-l)*1.1*uBurn*step(.35,h1(floor(uTime*9.+r.w*99.)));}
  g.jump=float(born(l,sp));g.k=34.;g.n=1.6;}
 else if(c==4){ // the beat travels out along the vessels
  if(r.z<.34){vec3 q=texture(tHeart,vUv).xyz;q*=1.+uBeat*vec3(.055,.03,.055)+.002+.05*pow(r.w,22.);g.p=vec3(0,4.75,.35)+q*.86;g.b=.012+.5*pow(r.w,14.)*(.4+uBeat);g.k=130.;g.n=.03;}
  else if(r.z<.84){float row=(floor(r.x*64.)+.5)/64.,sp=.16+.10*r.w,l=fract(r.y+uTime*sp);vec4 v=texture(tVein,vec2(l*.985+.007,row));float w=(.02+.10*r.w*r.w)*(1.+l*1.6);g.p=v.xyz+(vec3(h1(r.x*77.),h1(r.y*77.),h1(r.w*77.))-.5)*w*2.;
   float ph=fract(uTime/1.15-l*1.5);g.b=.07+.95*exp(-ph*9.)*(1.-l*.6);g.jump=float(born(l,sp));g.k=60.;g.n=.08;}
  else{g.p=body*(1.+.006*uBeat);g.b=.10;g.n=.08;}}
 else if(c==5){float R=1.2+13.6*sqrt(r.x),a=r.y*TAU;g.p=vec3(cos(a)*R,uWater+.12,sin(a)*R);g.b=.17+.3*pow(r.w,8.);g.n=.0;g.k=14.;
  if(r.z>.94){float l=fract(r.x*7.+uTime*.16);float A=r.y*TAU;g.p=vec3(cos(A)*(.5+l*l*16.),mix(6.4,.6,l),sin(A)*(.5+l*l*16.));g.b=.4*(1.-l);g.jump=float(born(l,.16));}}
 else if(c==6){ // iris and lids
  vec3 C=vec3(0.,7.75,-7.);
  if(r.z<.74){float a=r.x*TAU,q=pow(r.y,.85),R=mix(uPupil,5.4,q);float fib=vn(vec3(cos(a)*13.,sin(a)*13.,1.)),fib2=vn(vec3(cos(a)*44.,sin(a)*44.,q*2.));a+=(vn(vec3(a*7.,q*4.,uTime*.12))-.5)*.10*(1.-q);
   g.p=C+vec3(cos(a)*R,sin(a)*R,-1.3*(1.-q)*(1.-q)+.2*fib2);g.b=.05+.62*pow(fib,2.2)*(.35+fib2)*(1.-.55*q)+.5*exp(-pow((q-.03)/.04,2.))*.6+.32*exp(-pow((q-.97)/.05,2.));}
  else{float x=(r.x*2.-1.),s=r.y<.5?1.:-1.,k=pow(r.w,3.);g.p=C+vec3(x*10.6,s*(1.-x*x)*(5.9*uLids+.05)*(1.+k*.16),.6+.5*(1.-x*x));g.b=(.42*(1.-k)+.05)*(1.2-abs(x));}
  float lim=(1.-pow(min(1.,abs(g.p.x)/10.6),2.))*5.9*uLids+.03;float yy=g.p.y-C.y;if(abs(yy)>lim&&r.z<.74){g.p.y=C.y+sign(yy)*lim;g.b*=.25;}
  g.n=.06;g.k=20.;}
 else if(c==7){ // thoughts jumping between places in the brain
  vec3 C=vec3(0.,8.12,.42);float Z=.80;
  if(r.z<.40){g.p=C+texture(tBrain,vUv).xyz*Z*(1.004+.03*pow(r.w,14.));g.b=.05+.5*pow(r.w,14.);g.k=60.;g.n=.01;}
  else if(r.z<.80){float n=floor(r.x*420.),sp=.20+.25*h1(n);float ph=uTime*sp+h1(n*3.),id=floor(ph),l=fract(ph);vec3 A=pick(tBrain,h1(n*1.3+id*.17)).xyz,B=pick(tBrain,h1(n*2.9+id*.31)).xyz;float u=clamp(l*1.35-r.y*.35,0.,1.);
   vec3 m=(A+B)*.5;m=normalize(m+vec3(.001,.12,0))*(1.12+.5*length(A-B)*.55);g.p=C+Z*mix(mix(A,m,u),mix(m,B,u),u);g.p+=(vec3(h1(r.w*7.),h1(r.w*9.),h1(r.w*13.))-.5)*.012;g.b=.75*sin(u*3.1416)*(1.-r.y)*(1.-r.y);g.jump=float(born(l,sp));g.k=300.;g.n=0.;}
  else{float a=r.x*TAU,R=1.4+5.*r.w;g.p=C+vec3(cos(a)*R,(r.y-.5)*5.,sin(a)*R);g.b=.10;g.n=.1;}}
 else{ // a thousand petals, each one placed by the golden angle
  float i=floor(r.x*1000.)+1.,a=i*2.3999632+uTime*.018,R=.50*sqrt(i),q=r.y*TAU,len=.30+R*.075,wid=len*.44;vec2 e=vec2(cos(a),sin(a)),o=vec2(-e.y,e.x);
  float fill=r.z<.72?1.:sqrt(r.w);float s=sin(q);vec2 pt=e*(R*uPlace+cos(q)*len*fill)+o*s*abs(s)*wid*fill*(1.-.25*cos(q));
  g.p=vec3(pt.x,9.4+pt.y,-24.+R*R*.016+.35*sin(uTime*.6-R*.55));float wv=pow(.5+.5*sin(R*.75-uTime*.9),3.);g.b=(r.z<.72?.55:.16)*(.55+.9*wv)*mix(1.5,.8,R/16.);g.n=.03;g.k=11.;}
 return g;}
void main(){vec4 P=texture(tP,vUv),V=texture(tV,vUv);vec4 r=four(vUv);
 float s=clamp(uS+(r.w-.5)*.12,0.,8.);int c=min(7,int(floor(s)));float f=s-float(c),m=smoothstep(.36,.66,f);
 G g;if(m<=0.)g=goal(c,r);else if(m>=1.)g=goal(c+1,r);else{G a=goal(c,r),b=goal(c+1,r);g=G(mix(a.p,b.p,m),mix(a.b,b.b,m),0.,mix(min(a.k,30.),min(b.k,30.),m)*.55,mix(a.n,b.n,m)+5.*m*(1.-m)*min(1.,.15+length(a.p-b.p)*.12));}
 vec3 p=P.xyz,v=V.xyz;
 if(g.jump>.5||uKick>.5){oP=vec4(uKick>1.5?p:g.p,g.b);oV=vec4(0);return;}
 vec3 d=g.p-p;float D=2.*sqrt(g.k)*.82;
 float w5=c==5?1.-m:c==4?m:0.;
 if(w5>.98&&r.z<=.94&&length(p.xz)<15.2&&length(p.xz)>.8){ // free sand on a shaking plate
  vec2 q=p.xz,e=vec2(.05,0);float z0=plate(q);vec2 gr=vec2(pow(plate(q+e.xy),2.)-pow(plate(q-e.xy),2.),pow(plate(q+e.yx),2.)-pow(plate(q-e.yx),2.))/(2.*e.x);
  float an=h1(r.x*9.+uTime*3.7+vUv.y)*TAU;vec2 a2=-gr*7.*uHum/(1.+.35*length(gr))+vec2(cos(an),sin(an))*abs(z0)*34.*uHum;
  v.xz+=(a2+d.xz*2.2)*uDt;v.xz*=exp(-5.*uDt);v.y+=(d.y+abs(z0)*.28*uHum*h1(r.y*7.+uTime))*60.*uDt;v.y*=exp(-12.*uDt);g.b=mix(.30,.05,smoothstep(.04,.45,abs(z0)))+.25*pow(r.w,14.);}
 else{v+=(d*g.k+curl(p*.32+vec3(0,uTime*.12,0))*g.n*7.)*uDt;v*=exp(-D*uDt);}
 // the visitor's hand
 vec3 hd=p-uHand.xyz;float hr=uHand.w,hh=exp(-dot(hd,hd)/(hr*hr));v+=(normalize(hd+1e-4)*hr*7.+uHandV*2.4)*hh*uDt*step(.001,hr)*8.;
 p+=v*uDt;oP=vec4(p,mix(P.w,g.b,1.-exp(-uDt*7.)));oV=vec4(v,0);}`

export const grainVert = /* glsl */ `${noise}${common}uniform sampler2D tP,tV;uniform float uPx,uFocus,uDof,uGain;attribute vec2 aAt;varying vec3 vC;varying float vA;
vec3 tone(int c,vec4 r,float b,vec3 p){
 if(c==3)return fire(clamp(b*1.25,0.,1.))*1.0;
 if(c==4){vec3 red=vec3(1.,.16,.11);return r.z<.34?mix(red,vec3(1.,.55,.4),r.w)*1.2:r.z<.84?mix(red*1.4,uLightCol,smoothstep(.0,3.4,length(p-vec3(0,4.75,.3)))):uLightCol*.7;}
 if(c==1)return mix(uLightCol,vec3(1.,.72,.38),r.w*r.w);
 if(c==6)return r.z<.74?mix(vec3(1.,.70,.42),uLightCol*1.15,smoothstep(2.1,3.9,length(p-vec3(0,7.75,-7.)))):uLightCol*1.1;
 if(c==7)return r.z<.40?uLightCol:r.z<.8?mix(vec3(1.,.74,.42),vec3(.62,.72,1.),step(.5,h1(floor(r.x*420.)*7.)))*1.5:uLightCol;
 if(c==8)return mix(vec3(1.,.90,.66),vec3(1.,.38,.42),smoothstep(1.,17.,length(p.xy-vec2(0,9.4))));
 return uLightCol;}
void main(){vec4 P=texture2D(tP,aAt);vec3 vel=texture2D(tV,aAt).xyz;vec4 r=four(aAt);
 float s=clamp(uS+(r.w-.5)*.12,0.,8.);int c=min(7,int(floor(s)));float m=smoothstep(.36,.66,s-float(c));
 vec4 v=viewMatrix*vec4(P.xyz,1.);float d=max(.01,-v.z);gl_Position=projectionMatrix*v;
 float size=(c==7&&m<.5||c==6&&m>.6?.0052:c==4&&m<.5||c==3&&m>.6?.010:.034)*(.7+.9*r.w*r.w);
 float coc=min(uDof*abs(d-uFocus)/uFocus,uFocus*.02);float want=(size+coc)*uPx/d,px=clamp(want,1.15,34.);gl_PointSize=px;
 vA=P.w*uGain*min(1.,size*size/((size+coc)*(size+coc))+.015)*min(1.,(want*want)/(px*px)+.12)*smoothstep(.0,uFocus*.06,d);
 vA*=exp(-uFog*.7*d);if(uMirror>.5&&P.y<uWater)vA=0.;
 vec3 a=tone(c,r,P.w,P.xyz);vC=m<=0.?a:mix(a,tone(c+1,r,P.w,P.xyz),m);}`
export const grainFrag = /* glsl */ `varying vec3 vC;varying float vA;void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q)*4.;if(r>1.||vA<.002)discard;gl_FragColor=vec4(vC*vA*(1.-r*r),1.);}`

/* ---------- the lens ---------- */
export const fullVert = /* glsl */ `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0,1);}`
export const downFrag = /* glsl */ `varying vec2 vUv;uniform sampler2D tex;uniform vec2 px;uniform float first;
vec3 s(vec2 o){vec3 c=min(texture2D(tex,vUv+o*px).rgb,vec3(14.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.45,1.5,l);c/=1.+l*.05;}return c;}
void main(){gl_FragColor=vec4(s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625,1);}`
export const upFrag = /* glsl */ `varying vec2 vUv;uniform sampler2D tex,add;uniform vec2 px;uniform float amt;
void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=texture2D(tex,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.*amt+texture2D(add,vUv).rgb,1);}`
export const rayFrag = /* glsl */ `varying vec2 vUv;uniform sampler2D tex;uniform vec2 at;uniform float amt,streak;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 c=vec3(0);float j=h(gl_FragCoord.xy);if(amt>.01){vec2 d=(at-vUv)*.82/28.;vec2 p=vUv+d*j;float w=1.;for(int i=0;i<28;i++){c+=min(texture2D(tex,p).rgb,vec3(3.))*w;p+=d;w*=.955;}c*=amt/28.;}
 vec3 s=vec3(0);if(streak>.01){for(int i=-12;i<=12;i++){float x=float(i)+j-.5;s+=max(vec3(0),texture2D(tex,vUv+vec2(x*.022,0)).rgb-.55)*exp(-x*x*.018);}s*=streak*.075;}
 gl_FragColor=vec4(c+s,1);}`
export const lensFrag = /* glsl */ `varying vec2 vUv;uniform sampler2D tex,bloom,rays;uniform float uTime,glow,speed,under,expo,flash,fade,aspect;uniform vec3 tint,wash;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=vUv,c=uv-.5;if(under>.01){uv+=vec2(sin(uv.y*17.+uTime*1.7),cos(uv.x*15.+uTime*1.3))*.0055*under;}
 float r2=dot(c,c),ca=.0009+.0062*r2+abs(speed)*.0035;vec3 col=vec3(0);float j=h(gl_FragCoord.xy+fract(uTime));
 int n=abs(speed)>.03?7:1;for(int i=0;i<7;i++){if(i>=n)break;float k=n>1?(float(i)+j-.5)/7.:0.;vec2 o=uv-c*k*speed*.13*smoothstep(.02,.4,r2);col+=vec3(texture2D(tex,o+c*ca).r,texture2D(tex,o).g,texture2D(tex,o-c*ca).b);}col/=float(n);
 vec3 b=texture2D(bloom,uv).rgb;col+=b*glow+texture2D(rays,uv).rgb;
 col=mix(col,tint*(.10+.9*dot(col,vec3(.4)))+tint*.12,under*.75);
 col*=expo*mix(1.,.36,smoothstep(.10,.62,dot(c*vec2(min(1.,aspect*.75),1.),c*vec2(min(1.,aspect*.75),1.))*1.7));
 col=aces(col*.92);col=mix(col,wash,flash);col*=fade;
 col=pow(col,vec3(1./2.2));float g=h(gl_FragCoord.xy*.7+fract(uTime*7.3)*91.)-.5;col+=g*.042*(1.-.6*dot(col,vec3(.33)));
 gl_FragColor=vec4(col,1);}`

/* ---------- a chakra: petals, ring, yantra and seed sound, drawn in light and always facing you ---------- */
const petal = /* glsl */ `
float leaf(float t){return pow(max(0.,1.-t),.62)*(.78+.42*sin(t*3.1416));}`
export const wheelVert = /* glsl */ `varying vec2 vP;uniform vec3 uAt;uniform float uSize,uBack;void main(){vP=position.xy;vec4 v=viewMatrix*vec4(uAt,1.);v.z-=uBack;v.xy+=position.xy*uSize;gl_Position=projectionMatrix*v;}`
export const wheelFrag = /* glsl */ `${noise}${common}${petal}varying vec2 vP;uniform float uN,uKind,uOpen,uLit,uShow;uniform vec3 uCol;uniform sampler2D uGlyph;
float px;
float ln(float d,float w){return 1.-smoothstep(w-px*.3,w+px,abs(d))+.3*exp(-abs(d)/(w*4.+px));}
float tri(vec2 p,float r){return max(p.y,max(-.5*p.y+.866*p.x,-.5*p.y-.866*p.x))-r;}
void main(){if(uShow<.004)discard;vec2 p=vP;px=max(length(dFdx(p)),1e-4);float r=length(p),a=atan(p.y,p.x);
 // asleep: a bead of light
 float bead=exp(-r*r*26.)*1.5+exp(-r*4.2)*.35+ln(r-.42,.03)*.5;
 vec3 lightc=mix(uCol,vec3(1.,.95,.86),.55);float o=uOpen,l=0.,fill=0.;
 if(o>.01){
  float breathe=.5+.5*sin(uTime*1.1);int layers=uKind>6.5?4:1;
  for(int i=0;i<4;i++){if(i>=layers)break;float fi=float(i),n=layers>1?14.+fi*9.:uN,in_=layers>1?.40+fi*.13:.50,len=(layers>1?.24:.46)*o*(1.+.03*breathe);
   float rot=(n<3.?0.:uTime*.10*(mod(fi,2.)<.5?1.:-1.)+(1.-o)*4.)+(n<3.?0.:1.5708),sec=TAU/n,ph=mod(a-rot+sec*.5,sec)-sec*.5,t=(r-in_)/len,half_=min(sec*.5,.60);
   if(t>-.05&&t<1.15){float d=(abs(ph)-half_*leaf(clamp(t,0.,1.)))*r;if(t>1.)d=max(d,(t-1.)*len);if(t>=0.){l+=ln(d,.0065)*.95;float in2=1.-smoothstep(-.05,0.,d);fill+=in2*(.10+.55*pow(.5+.5*sin(t*7.-uTime*2.6+fi),5.))*(1.-t*.5);l+=ln(d+.045,.003)*.35*step(d,0.);}}}
  l+=ln(r-.50,.006)+ln(r-.465,.003)*.7;
  // the outer ring turns the other way
  float tk=mod(a+uTime*.16,TAU/72.)-TAU/144.;l+=(1.-smoothstep(.004,.010,abs(tk)*r))*(1.-smoothstep(.006,.012,abs(r-1.10)))*.7*o;l+=ln(r-1.16,.0025)*.45*o;
  float y=9.;
  if(uKind<1.5){y=abs(max(abs(p.x),abs(p.y))-.31);y=min(y,abs(tri(p*vec2(1,1)+vec2(0,.02),.105)));}
  else if(uKind<2.5){float c1=r-.36,c2=length(p-vec2(0,.13))-.31;y=abs(max(c1,-c2));}
  else if(uKind<3.5)y=abs(tri(p,.20));
  else if(uKind<4.5)y=min(abs(tri(p,.19)),abs(tri(-p,.19)));
  else if(uKind<5.5)y=min(abs(tri(p,.205)),abs(r-.19));
  else if(uKind<6.5)y=min(abs(tri(p,.19)),abs(r-.40));
  if(y<8.)l+=ln(y,.007)*.9;
  if(uKind<6.5){float gs=uKind<1.5?.30:.40;vec2 g=p/gs+.5;if(uKind<1.5)g.y-=0.;if(g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.)l+=texture2D(uGlyph,g).r*1.5;}
  else l+=exp(-r*r*50.)*1.6;
 }
 float body=l*smoothstep(0.,.35,o)+fill*o;
 vec3 c=lightc*l*1.15*smoothstep(0.,.35,o)+uCol*fill*o*1.5+uCol*exp(-r*2.6)*.30*o*(.8+.4*sin(uTime*2.2));
 c+=mix(uCol*1.7+.35,mix(uCol*2.,vec3(1.8,1.6,1.3),.35),uLit)*bead*mix(.8,1.,uLit)*(1.-smoothstep(.05,.5,o));
 c*=1.-smoothstep(1.2,1.5,r);gl_FragColor=vec4(c*uShow,1.);}`
export const wheelGrainVert = /* glsl */ `${noise}${common}${petal}attribute vec4 aR;uniform vec3 uAt,uCol;uniform float uSize,uBack,uN,uKind,uOpen,uShow,uPx;varying vec3 vC;
void main(){float r,a,b;
 if(aR.w<.55){float n=uKind>6.5?41.:uN,sec=TAU/n,t=fract(aR.y+uTime*(.10+.1*aR.z)),k=floor(aR.x*n),s=aR.z<.5?-1.:1.;r=.5+.46*uOpen*t;a=(n<3.?0.:uTime*.10+(1.-uOpen)*4.+1.5708)+k*sec+s*min(sec*.5,.60)*leaf(t);r+=(aR.w-.27)*.03;b=.9*sin(t*3.1416);}
 else{float l=fract(aR.y+uTime*(.09+.10*aR.z));r=mix(2.5,.05,l*l*(.4+.6*l));a=aR.x*TAU+uTime*.12+7.*pow(l,2.);b=smoothstep(0.,.25,l)*smoothstep(1.,.86,l)*.8;r+=(vn(vec3(aR.x*30.,uTime*.4,aR.z*9.))-.5)*.25*(1.-l);}
 vec4 v=viewMatrix*vec4(uAt,1.);v.z-=uBack;v.xyz+=vec3(cos(a)*r,sin(a)*r,(aR.z-.5)*.35*step(.55,aR.w))*uSize;gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(uSize*.013*(.6+aR.x)*uPx/-v.z,1.2,7.);vC=mix(uCol,vec3(1.,.93,.8),.45*aR.x)*b*uOpen*uShow*.9;}`
export const wheelGrainFrag = /* glsl */ `varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q)*4.;if(r>1.)discard;gl_FragColor=vec4(vC*(1.-r),1.);}`
/* the channel that joins them, filling with light as you climb */
export const channelFrag = /* glsl */ `${noise}${common}varying vec2 vP;uniform float uTo,uShow;
void main(){if(uShow<.01)discard;float d=abs(vP.x+.03*sin(vP.y*3.-uTime*2.)*step(vP.y,uTo)),on=smoothstep(.12,-.05,vP.y-uTo);float flow=pow(.5+.5*sin(vP.y*4.2-uTime*4.),6.);
 vec3 c=vec3(1.,.86,.62)*((1.-smoothstep(.008,.022,d))*(.16+on*(.75+1.4*flow))+exp(-d*13.)*on*(.16+.35*flow));gl_FragColor=vec4(c*uShow,1.);}`

/* thought leaving the brain: noise at first, a clean wave by the time it reaches you */
export const wireVert = /* glsl */ `${noise}${common}attribute vec3 aFrom;attribute vec4 aW;uniform float uShow,uPx;uniform vec3 uC;varying float vT,vS;varying vec4 vW;
vec3 path(float t){vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 float lane=(aW.x-.5)*1.5,k=smoothstep(0.,.42,t),out_=smoothstep(.12,.5,t),clean=smoothstep(.3,.85,t);
 float wave=sin(t*(26.+aW.y*16.)-uTime*(2.4+aW.y))*.035*(.6+.8*sin(t*5.-uTime*.7+aW.x*9.)),rough=(vn(vec3(t*46.-uTime*3.,aW.x*50.,1.))-.5)*.15;
 vec3 far=uC+aW.w*R*(.55+t*3.1)+U*(lane+mix(rough,wave,clean)*out_);
 vec3 near=aFrom+normalize(aFrom-uC)*t*.9;return mix(near,far,k);}
void main(){vT=aW.z;vS=position.y;vW=aW;vec4 a=viewMatrix*vec4(path(vT),1.),b=viewMatrix*vec4(path(vT+.004),1.);vec2 d=normalize(b.xy-a.xy+1e-6);a.xy+=vec2(-d.y,d.x)*position.y*-a.z*.0042;gl_Position=projectionMatrix*a;}`
export const wireFrag = /* glsl */ `${common}varying float vT,vS;varying vec4 vW;uniform float uShow;
void main(){float core=1.-smoothstep(.0,1.,abs(vS)),run=fract(vT*1.3-uTime*(.16+.12*vW.y)+vW.x*7.),pulse=pow(run,18.)+.25*pow(run,5.);
 float on=(1.-smoothstep(uShow*1.3-.3,uShow*1.3,vT))*smoothstep(0.,.04,vT);vec3 c=mix(vec3(.62,.42,1.),vec3(1.,.72,.42),smoothstep(.15,.8,vT));gl_FragColor=vec4(c*core*(.34+2.6*pulse)*on*(1.-.5*vT),1.);}`

/* ---------- the projects: pictures lit by the scene they stand in ---------- */
export const photoFrag = /* glsl */ `${noise}${common}varying vec2 vUv;varying vec3 vW;uniform sampler2D uMap;uniform float uIn,uGlow,uOwn;uniform vec3 uR,uUp;
void main(){if(uMirror>.5&&vW.y<uWater)discard;
 vec2 uv=vUv;if(uGlow>.5)uv.y+=sin(uv.x*11.-uTime*1.5)*.012*smoothstep(0.,.3,uv.x)*smoothstep(1.,.7,uv.x);
 vec4 t=texture2D(uMap,uv);float n=fbm(vW*(3.4/length(uUp))+vec3(0,-uTime*.1,0))*.8+.1,cut=(1.-uIn)*1.18-.09;if(n<cut||t.a<.01)discard;if(uGlow<.5&&t.a<.12)discard;
 float edge=smoothstep(cut+.09,cut,n)*(1.-smoothstep(.97,1.,uIn));
 vec3 lc=uLightCol;float ll=max(dot(lc,vec3(.33)),1e-3);vec3 hue=lc/ll;
 if(uGlow>1.5){gl_FragColor=vec4(0.,0.,0.,t.a*.78*(1.-edge)*uIn);return;} // only a shadow: the grains draw the rest
 if(uGlow>.5){float run=.55+.75*pow(.5+.5*sin(uv.x*7.-uTime*2.2),4.);vec3 c=mix(hue,vec3(1.,.93,.82),.55)*1.25*run;float a=t.a*(1.-edge);gl_FragColor=vec4(c*a+hue*edge*t.a*2.,0.);return;}
 // its own colours fade toward the light it stands in
 vec3 c=pow(t.rgb,vec3(2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,.62);vec3 self=c*mix(vec3(1.),hue,.42)*uOwn;
 vec2 to=normalize(vec2(dot(uLight-vW,normalize(uR)),dot(uLight-vW,normalize(uUp)))+1e-4);
 float side=clamp(.5+dot(to,vUv-.5)*1.15,0.,1.);
 vec3 lit=mix(vec3(1.),hue,.72)*min(ll,1.5)*mix(.3,1.05,side*side)+uLow*.55+uTop*.35;
 c*=lit*(.82+.36*fbm(vW*(26./length(uUp))));
 // light catching the edges that face it
 vec2 px=to*vec2(length(uUp)/length(uR),1.);float rim=clamp(t.a-texture2D(uMap,uv+px*.011).a,0.,1.)+.5*clamp(t.a-texture2D(uMap,uv+px*.03).a,0.,1.);
 c+=lc*rim*1.1;
 // what is under it throws its colour back up, and it grows dark where it stands
 c+=t.rgb*hue*uFlood*.10*smoothstep(.45,0.,vUv.y)*(.6+.4*sin(vW.x*3.+uTime*1.7));c=c*mix(.5,1.,smoothstep(0.,.18,vUv.y))+self;
 c+=mix(lc,vec3(1.),.25)*edge*1.8;
 c=mix(c,uLow*.8,1.-exp(-uFog*2.*length(cameraPosition-vW)));
 gl_FragColor=vec4(c*t.a,t.a);}`

/* an object rebuilt from grains: each one carries the brightness of its spot, and drifts in from the scene */
export const relicVert = /* glsl */ `${noise}${common}attribute vec4 aC;attribute float aK;uniform float uIn,uPx,uOwn;uniform vec3 uUp;varying vec3 vC;
void main(){float k=smoothstep(aK*.55,aK*.55+.45,uIn),off=1.-k,sz=length(uUp);vec4 w=modelMatrix*vec4(position,1.);
 vec3 q=vec3(position.xy*3.,aK*4.+uTime*.12);vec3 fl=vec3(vn(q+3.),vn(q+17.),vn(q+31.))-.5;
 w.xyz+=fl*sz*(.004+off*off*1.7)+vec3(1.,-.25,0.)*sz*off*off*.9;
 vec4 v=viewMatrix*w;gl_Position=projectionMatrix*v;gl_PointSize=clamp(sz*.0044*(.7+.7*aK)*uPx/-v.z,1.,4.);
 vec3 lc=uLightCol;vec3 hue=lc/max(dot(lc,vec3(.33)),1e-3);float l=dot(aC.rgb,vec3(.3,.59,.11));
 float tw=.78+.35*sin(uTime*(1.+2.*aK)+aK*40.);
 float hot=clamp(l*.9+aC.a*aC.a*.85,0.,1.);vC=mix(hue*.35,mix(hue,vec3(1.,.66,.34),.6)*1.5,hot)*(.12+hot)*tw;vC*=k*(.35+.65*k)*uOwn;}`
export const relicFrag = /* glsl */ `varying vec3 vC;void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q)*4.;if(r>1.)discard;gl_FragColor=vec4(vC*(1.-r*.7),1.);}`
