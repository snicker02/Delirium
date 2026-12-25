/* render.js — solid parts, printed colour.
     shadow   depth from the key light
     scene    lit ornament + view normal + piece id, true z-buffer
     ao       contact shadow from depth and normal
     finish   ink lines from depth / normal / id edges, backdrop, grade
     gather   frames with sub-pixel jitter pile up while nothing moves, which
              gives clean edges and a soft shadow for free */
import { buildAtlasLayers, ATLAS_CELL } from './atlas.js?v=1.4.0';
import { rgb } from './palette.js?v=1.4.0';
import { norm, cross, dot, sub, perp, mad } from './vec.js?v=1.4.0';

const TAU = Math.PI * 2;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
`;
const COMMON = `
uniform vec3 uPal[20]; uniform float uPoly, uRich; uniform sampler2DArray uAtl;
uint hsh(uint x){ x=x*747796405u+2891336453u; x=((x>>((x>>28u)+4u))^x)*277803737u; return (x>>22u)^x; }
float h1(uint s,uint k){ return float(hsh(s*31u+k*7919u)&0xffffffu)/16777216.; }
struct Set { vec3 mid, deep, gold, ivory, a1, a2; };
/* the colours of one piece. fam: 0 machinery, 1 host, 2 spheres */
Set pick(uint s,int fam){
  Set c; float r=h1(s,1u), q=h1(s,2u);
  c.deep=uPal[int(h1(s,3u)*3.)];
  c.gold=uPal[13+int(h1(s,4u)*1.35)];
  c.ivory=uPal[11+int(h1(s,5u)*1.6)];
  int a=int(h1(s,6u)*5.), b=(a+1+int(h1(s,7u)*4.))%5;
  c.a1=uPal[15+a]; c.a2=uPal[15+b];
  int body = q<uPoly ? (r<.74 ? 5+int(r/.74*6.) : r<.88 ? 15+(a+2)%5 : 11+int(h1(s,8u)*2.)) : 5+int(r*2.);
  if(fam==1) body = q<uPoly*.36 ? 5+int(r*6.) : 3+int(r*2.);
  if(fam==2) body = r<.5 ? 15+int(r*2.*5.)%5 : 5+int((r-.5)*2.*6.);
  c.mid=uPal[body];
  /* keep figure and ground apart: a light body wears dark ink and strong accents */
  float l=dot(c.mid,vec3(.3,.59,.11));
  if(l>.72){ c.ivory=mix(uPal[5+int(h1(s,9u)*6.)],c.ivory,.1); }
  if(distance(c.mid,c.gold)<.28) c.gold = l>.5 ? c.deep*1.35 : c.ivory;
  if(distance(c.mid,c.a1)<.22) c.a1=c.a2;
  return c;
}
vec3 paint(vec3 w,vec2 v,Set c,out float h){
  float d=clamp(1.-w.r-w.g-w.b-v.r-v.g,0.,1.);
  h=w.r*.30+w.g*.85+w.b+v.r*.75+v.g*.8;
  return c.mid*w.r+c.gold*w.g+c.ivory*w.b+c.a1*v.r+c.a2*v.g+c.deep*d;
}
const int BANDS[11]=int[11](16,17,18,19,20,8,25,27,30,24,22);
const int MEDS[17]=int[17](0,1,2,3,5,6,7,10,11,13,15,21,28,29,31,9,12);
const int CLOTH[14]=int[14](8,17,18,19,20,26,27,22,30,24,4,12,6,23);
`;
const VS = HEAD + COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in float aZ;
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3; layout(location=8) in vec4 i4;
uniform mat4 uVP, uG[6]; uniform float uT; uniform int uPass; uniform float uTile;
out vec3 vW, vN, vL; out vec2 vU; flat out vec3 vC[6]; flat out ivec4 vK; flat out vec3 vS;
/* figures bend here: hips, knees, shoulders and elbows, from where a point sits on the body */
void swing(inout vec3 p,inout vec3 n,float y0,float z0,float a){ float c=cos(a), s=sin(a); vec2 q=vec2(p.y-y0,p.z-z0); p.yz=vec2(y0+q.x*c+q.y*s,z0+q.y*c-q.x*s); n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s); }
void limbs(inout vec3 p,inout vec3 n,float ph,int mode){
  float sd=p.x<0.?-1.:1., ax=abs(p.x), S=sin(ph)*sd, C=cos(ph)*sd;
  if(mode==1){
    float leg=1.-smoothstep(.42,.54,p.y), arm=smoothstep(mix(.120,.085,smoothstep(.62,.78,p.y)),mix(.138,.120,smoothstep(.62,.78,p.y)),ax)*step(.42,p.y)*(1.-smoothstep(.80,.86,p.y)); if(arm>0.) leg=0.;
    if(leg>0.){ swing(p,n,.27,.015,-.85*max(0.,C)*(1.-smoothstep(.22,.32,p.y))); swing(p,n,.50,0.,.42*S*leg); }
    if(arm>0.){ swing(p,n,.64,0.,.45*arm*(1.-smoothstep(.59,.68,p.y))); swing(p,n,.80,0.,-.50*S*arm); }
    p.y-=.5*(1.-cos(.42*sin(ph)));
  } else if(mode==2){
    float w=max(1.-smoothstep(.30,.48,p.y),smoothstep(.78,.90,p.y)*smoothstep(.06,.12,ax)); p.y+=.085*S*w*(p.y>.6?-1.:1.);
  } else if(p.x>.11&&p.y>.76){
    float w=smoothstep(.11,.16,p.x), a=.38*sin(ph)*w, c=cos(a), s=sin(a); vec2 q=p.xy-vec2(.115,.80); p.xy=vec2(.115,.80)+vec2(c*q.x-s*q.y,s*q.x+c*q.y); n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);
  }
}
void main(){
  vec3 p=aP, n=aN; float a=i4.x*uT+i4.y, c=cos(a), s=sin(a);
  if(i4.w>.5) limbs(p,n,i4.z,int(i4.w+.5));
  if(i4.x!=0.||i4.y!=0.){ p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x); }
  vec3 c0=vec3(i0.x,i1.x,i2.x), c1=vec3(i0.y,i1.y,i2.y), c2=vec3(i0.z,i1.z,i2.z), t=vec3(i0.w,i1.w,i2.w);
  mat4 G=uG[int(i3.w)];
  vec4 w=G*vec4(c0*p.x+c1*p.y+c2*p.z+t,1.); vW=w.xyz; gl_Position=uVP*w;
  if(uPass==0) return;
  vN=mat3(G)*(c0*n.x/dot(c0,c0)+c1*n.y/dot(c1,c1)+c2*n.z/dot(c2,c2));
  vS=vec3(length(c0),length(c1),length(c2)); vL=aP;
  int z=int(aZ), mode=z/65536, k=z%65536, fam=int(i3.y); uint sd=uint(i3.x)*64u+uint(k);
  Set q=pick(sd,fam); vC[0]=q.mid; vC[1]=q.deep; vC[2]=q.gold; vC[3]=q.ivory; vC[4]=q.a1; vC[5]=q.a2;
  float r=h1(sd,11u); int m=int(r*32.); if(mode==4) m=BANDS[int(r*11.)]; if(mode==3) m=MEDS[int(r*17.)];
  vK=ivec4(mode,m,int(sd&0x7fffffu),fam);
  float tl=max(.5,floor(i3.z*uTile*2.+.5)*.5); vU=mode==3?aU:aU*vec2(tl,tl);
  if(mode==8) vU=aU;
  if(aU.x<-90.) vU=vec2(-99.,fam==1?aU.y:uTile);
}`;
const FS = HEAD + COMMON + `
in vec3 vW, vN, vL; in vec2 vU; flat in vec3 vC[6]; flat in ivec4 vK; flat in vec3 vS;
uniform mat4 uSVP; uniform mat3 uVR; uniform vec3 uEye, uSun, uShade, uGlowC; uniform sampler2DShadow uShd;
uniform float uFlat, uSheen, uRelief, uPatch, uHostTile, uSoft, uKey, uFrost;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
vec3 h33(ivec3 p){ uint s=hsh(uint(p.x+64)+hsh(uint(p.y+64)+hsh(uint(p.z+64)))); return vec3(h1(s,1u),h1(s,2u),h1(s,3u)); }
vec3 bump(vec3 n,float h,float k){
  vec3 dx=dFdx(vW), dy=dFdy(vW), r1=cross(dy,n), r2=cross(n,dx); float d=dot(dx,r1);
  vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-k*g+1e-12*n);
}
void main(){
  vec3 n=normalize(vN), V=normalize(uEye-vW); int mode=vK.x, m=vK.y; float h=.3, met=0., bk=.004, id=h1(uint(vK.z),21u); vec3 col;
  Set c; c.mid=vC[0]; c.deep=vC[1]; c.gold=vC[2]; c.ivory=vC[3]; c.a1=vC[4]; c.a2=vC[5];
  if(vK.w==1){
    if(dot(n,V)<0.) n=-n;
    /* the host wears a patchwork: cells, each with its own cloth, joined by a beaded gold seam */
    vec3 q=vW*uPatch+vec3(3.1,7.7,1.3), f=fract(q); ivec3 b=ivec3(floor(q)); float d1=9.,d2=9.; ivec3 c1=b; vec3 r1=vec3(0),r2=r1;
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec3 g=ivec3(x,y,z); vec3 r=vec3(g)+.15+.7*h33(b+g+vK.z%13)-f; float d=dot(r,r); if(d<d1){d2=d1;r2=r1;d1=d;r1=r;c1=b+g;} else if(d<d2){d2=d;r2=r;} }
    float e=dot(.5*(r1+r2),normalize(r2-r1))/uPatch;
    uint s=hsh(uint(c1.x+64)+hsh(uint(c1.y+64)+hsh(uint(c1.z+64)+uint(vK.z))));
    c=pick(s,1); m=CLOTH[int(h1(s,12u)*14.)]; id=h1(s,21u);
    vec3 a=pow(abs(n),vec3(22.)); a/=a.x+a.y+a.z; float T=uHostTile*(h1(s,13u)<.4?1.5:1.);
    vec3 w=texture(uAtl,vec3(vW.zy*T,m)).rgb*a.x+texture(uAtl,vec3(vW.xz*T,m)).rgb*a.y+texture(uAtl,vec3(vW.xy*T,m)).rgb*a.z;
    vec2 v=texture(uAtl,vec3(vW.zy*T,m+32)).rg*a.x+texture(uAtl,vec3(vW.xz*T,m+32)).rg*a.y+texture(uAtl,vec3(vW.xy*T,m+32)).rg*a.z;
    col=paint(w,v,c,h); bk=.007;
    float seam=(1.-smoothstep(.018,.024,e)), px=fwidth(e); 
    float bead=.5+.5*sin((vW.x+vW.y*1.3+vW.z*.8)*190.); bead=mix(bead,.5,smoothstep(.002,.008,px));
    vec3 sc=mix(uPal[13],uPal[11],smoothstep(.55,.8,bead)); col=mix(col,sc,seam); h=mix(h,1.1+.3*bead,seam); met=seam; if(seam>.5) id=.5;
    col=mix(col,uPal[0],(1.-smoothstep(.026,.030,e))*(1.-seam)*.85);
    col*=mix(uPal[0]*.75+.04,vec3(1.),smoothstep(.12,.78,vU.y));      // hollows go dark, so the form reads
  } else if(mode==1||mode==2){
    if(mode==1) col=c.mid; else { col=c.gold; if(dot(col,vec3(.33))<.35) col=uPal[13]; met=1.; }
    h=0.; bk=0.;
  } else if(mode==5){ col=uPal[0]*.7; h=0.; bk=0.; }
  else if(mode==7){
    /* carved bone */
    vec3 a=pow(abs(n),vec3(4.)); a/=a.x+a.y+a.z; vec3 q=vL*1.5; m=CLOTH[vK.z%14];
    vec3 w=texture(uAtl,vec3(q.zy,m)).rgb*a.x+texture(uAtl,vec3(q.xz,m)).rgb*a.y+texture(uAtl,vec3(q.xy,m)).rgb*a.z;
    vec2 v=texture(uAtl,vec3(q.zy,m+32)).rg*a.x+texture(uAtl,vec3(q.xz,m+32)).rg*a.y+texture(uAtl,vec3(q.xy,m+32)).rg*a.z;
    c.mid=uPal[3]; c.ivory=uPal[11]; c.deep=mix(uPal[3],c.deep,.55); c.gold=mix(uPal[3],c.gold,.75); col=paint(w,v,c,h); bk=.004;
  } else if(mode==6){
    float t=acos(clamp(normalize(vL).y,-1.,1.))/.62, an=atan(vL.z,vL.x)/6.2831853; float lod=log2(max(fwidth(t)*256.*2.2,1.)); vec2 u; vec3 w; vec2 v;
    c.mid=uPal[17]; c.deep=uPal[0]; c.gold=uPal[13]; c.ivory=uPal[11]; c.a1=uPal[15]; c.a2=uPal[16];
    if(t<.30){ col=uPal[0]*.45; h=0.; }
    else if(t<.36){ col=mix(uPal[13],uPal[11],step(.5,fract(an*36.))); h=1.; met=1.; }
    else if(t<.74){ u=vec2(an*12.,(t-.36)/.38); c.mid=uPal[16]; w=textureLod(uAtl,vec3(u,19),lod).rgb; v=textureLod(uAtl,vec3(u,51),lod).rg; col=paint(w,v,c,h); }
    else if(t<.78){ col=uPal[13]; h=1.1; met=1.; }
    else if(t<.95){ u=vec2(an*30.,(t-.78)/.17); c.mid=uPal[15]; w=textureLod(uAtl,vec3(u,2),lod+.6).rgb; v=textureLod(uAtl,vec3(u,34),lod+.6).rg; col=paint(w,v,c,h); }
    else if(t<1.03){ col=uPal[0]; h=0.; }
    else { u=vec2(an*22.,(t-1.03)*2.1); w=textureLod(uAtl,vec3(u,20),lod).rgb; v=textureLod(uAtl,vec3(u,52),lod).rg; c.mid=uPal[11]; c.deep=mix(uPal[11],uPal[5],.55); c.gold=mix(uPal[11],uPal[13],.6); c.ivory=uPal[12]; col=paint(w,v,c,h); }
    col=mix(col,uPal[0],.5*(1.-smoothstep(.0,.05,abs(t-1.0)))); bk=.006; id=floor(min(t,1.03)*8.)/9.;
  } else if(mode==8){
    /* the skin of an arm: a net of scales on its back, a saw-tooth hem, a row of
       discs, then plain net underneath. Lengths are in radii, so it shrinks with it */
    float a=abs(fract(vU.x+.5)-.5)*2., v=vU.y*1.25, fw=max(fwidth(vU.y)*1.25,1e-4), soft=clamp(fw*1.2,.01,.5), far=smoothstep(.25,.7,fw); vec3 mean=mix(c.mid,c.ivory,.35);
    if(a<.23){ float x=a/.23*2.; vec2 e=fract(vec2(x+v*1.1,x-v*1.1)); float edge=min(min(e.x,1.-e.x),min(e.y,1.-e.y))*.8; float ln=1.-smoothstep(.035,.035+soft,edge); col=mix(mix(c.mid,c.ivory,.25+.65*(e.x+1.-e.y)*.5),c.deep,ln*.85); h=.4+.9*smoothstep(0.,.35,edge); }
    else if(a<.26||(a>.43&&a<.46)||(a>.62&&a<.65)){ col=uPal[13]; h=1.15; met=.8; far=0.; }
    else if(a<.43){ float x=(a-.26)/.17, w=abs(fract(v)-.5)*2.; float s=smoothstep(-soft,soft,w-x); col=mix(c.deep,mix(c.gold,c.a1,step(.5,fract(v*.125))),s); mean=mix(c.deep,c.gold,.5); h=.2+.7*s; }
    else if(a<.62){ vec2 e=vec2((a-.54)/.17,fract(v*.8)-.5)*vec2(1.,1.); float l=length(e); float s=1.-smoothstep(.40-soft*.5,.40+soft*.5,l), i=1.-smoothstep(.20-soft*.5,.20+soft*.5,l); col=mix(c.deep,c.ivory,s); col=mix(col,c.a2,i); mean=mix(c.deep,c.ivory,.4); h=s*.8+i*.4; }
    else { vec2 e=fract(vec2(a*9.+v,a*9.-v)); float ed=min(min(e.x,1.-e.x),min(e.y,1.-e.y)); float ln=1.-smoothstep(.05,.05+soft,ed); col=mix(c.mid,mix(c.gold,c.ivory,.4),ln*.8); mean=c.mid; h=.3+ln*.6; }
    col=mix(col,mean,far); h=mix(h,.5,far); bk=.0035; id=floor(vU.y*.0)+h1(uint(vK.z),21u);
  } else {
    vec2 u=vU; float k=1.;
    if(vU.x<-90.){ vec3 a=abs(vL*0.+normalize(cross(dFdx(vL),dFdy(vL)))), q=vL*vS; u=a.x>a.y&&a.x>a.z?q.zy:a.y>a.z?q.xz:q.xy; vec2 ss=a.x>a.y&&a.x>a.z?vS.zy:a.y>a.z?vS.xz:vS.xy; float sz=min(ss.x,ss.y); k=clamp(1./max(sz*2.,.02),2.5,12.)*vU.y; u=u*k+.5; }
    vec3 w=texture(uAtl,vec3(u,m)).rgb; vec2 v=texture(uAtl,vec3(u,m+32)).rg; col=paint(w,v,c,h); bk=.35*min(vS.x,min(vS.y,vS.z))*.06; bk=clamp(bk,.0008,.006);
    /* a second, finer layer: pin-dots over the ground, as in the prints */
    vec2 g=fract(u*9.)-.5; float fw=length(fwidth(u))*9.; float dt=(1.-smoothstep(.17,.27,length(g)))*(1.-smoothstep(.25,.7,fw)); col=mix(col,mix(c.gold,c.ivory,.5),dt*w.r*.75);
  }
  if(bk>0.&&uRelief>0.) n=bump(n,h,bk*uRelief);
  /* light: a key with a real shadow, a sky, and very little gloss */
  vec4 sp=uSVP*vec4(vW+normalize(vN)*.006,1.); vec3 su=sp.xyz*.5+.5; float sh=0.; float px=1./float(textureSize(uShd,0).x);
  for(int y=0;y<2;y++)for(int x=0;x<2;x++) sh+=texture(uShd,vec3(su.xy+(vec2(x,y)-.5)*px*1.4,su.z-.0009)); sh*=.25;
  float nl=dot(n,uSun), lam=clamp(nl,0.,1.); lam=mix(lam,smoothstep(-.02,.42,nl),uFlat)*sh;
  float sky=.5+.5*n.y; vec3 amb=mix(uShade,vec3(.88,.90,.95),.25+sky*.6);
  vec3 L=amb*mix(.74,.84,uFlat)+vec3(.60,.565,.50)*lam*uKey;
  vec3 o=col*L; float top=max(o.r,max(o.g,o.b)); if(top>1.) o=mix(o/top,vec3(1.),.35*(1.-1./top));   // keep the hue when it is bright
  vec3 H=normalize(uSun+V); float nv=clamp(dot(n,V),0.,1.);
  o+=(met*.55+.10)*uSheen*pow(clamp(dot(n,H),0.,1.),met>.5?26.:60.)*sh*vec3(1.,.93,.78);
  o+=uGlowC*pow(1.-nv,3.)*.22*uSheen*(.4+.6*sky);
  oC=vec4(o,1.); vec3 vn=uVR*n; oN=vec4(normalize(vn).xy*.5+.5,id*.98+.01,1.);
}`;
const VQ = HEAD + `layout(location=0) in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }`;
const AO = HEAD + `
uniform sampler2D uD, uN; uniform vec4 uProj; uniform vec2 uNF; uniform float uR, uRot; out vec4 o;
float lz(float d){ return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(2.*d-1.)*(uNF.y-uNF.x)); }
vec3 at(ivec2 q,vec2 s){ float z=lz(texelFetch(uD,q,0).r); vec2 n=(vec2(q)+.5)/s*2.-1.; return vec3((n*uProj.xy+uProj.zw)*z,-z); }
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy); vec2 s=vec2(textureSize(uD,0)); if(texelFetch(uD,q,0).r>=1.){ o=vec4(1); return; }
  vec3 p=at(q,s); vec3 n; n.xy=texelFetch(uN,q,0).xy*2.-1.; n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));
  float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uRot)*6.2831853, occ=0., big=0.;
  for(int i=0;i<16;i++){
    float t=(float(i)+.5)/16., a=a0+float(i)*2.3999632; float R=i%2==0?uR:uR*4.; vec2 d=vec2(cos(a),sin(a))*sqrt(t)*R/(-p.z*uProj.xy)*.5*s;
    ivec2 e=q+ivec2(d); if(e.x<0||e.y<0||e.x>=int(s.x)||e.y>=int(s.y)) continue; vec3 v=at(e,s)-p; float l=length(v)+1e-5;
    float k=max(0.,dot(n,v/l)-.10)*(1.-smoothstep(R*.3,R*1.6,l)); if(i%2==0) occ+=k; else big+=k;
  }
  o=vec4(clamp(1.-occ/8.*1.9,0.,1.)*clamp(1.-big/8.*1.35,0.,1.));
}`;
const FIN = HEAD + COMMON + `
uniform sampler2D uC, uD, uN, uA; uniform vec2 uNF, uFull, uOff, uCen; uniform vec3 uVoid, uGlow; uniform float uInk, uInkW, uAO, uSat, uCon, uVig, uZoom, uBgAmt, uHalo, uGrain, uHaze, uSpan, uTone, uSides; uniform int uBg; uniform float uSd;
out vec4 o;
float lz(ivec2 q){ float d=texelFetch(uD,clamp(q,ivec2(0),textureSize(uD,0)-1),0).r; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(2.*d-1.)*(uNF.y-uNF.x)); }
vec4 nn(ivec2 q){ return texelFetch(uN,clamp(q,ivec2(0),textureSize(uN,0)-1),0); }
vec3 dec(vec4 a){ vec2 v=a.xy*2.-1.; return vec3(v,sqrt(max(0.,1.-dot(v,v)))); }
vec3 tile(vec2 u,int m,Set c,float lod){ float h; vec3 k=paint(textureLod(uAtl,vec3(u,m),lod).rgb,textureLod(uAtl,vec3(u,m+32),lod).rg,c,h); return k; }
vec3 back(vec2 fc){
  vec2 uv=(fc-uFull*.5)/uFull.y; float px=1./uFull.y; vec3 v=uVoid; float dk=dot(uVoid,vec3(.33)); bool pale=dk>.5;
  vec2 q=(uv-uCen); float r=length(q)/uZoom, an=atan(q.y,q.x)/6.2831853; if(uSides>0.){ float w=6.2831853/uSides, a=mod(atan(q.x,-q.y)+w*.5,w)-w*.5; r*=cos(a)/(uSides<3.5?.60:uSides<4.5?.81:.92); } vec3 col=v*(pale?mix(1.03,.93,smoothstep(.1,1.,length(uv))):mix(1.35,.55,smoothstep(.0,.95,length(uv))));
  if(uBg==3) return col;
  float amt=uBgAmt;
  { /* the ground itself is printed: a net of fine figures, two sizes */
    Set k; vec3 lo=mix(v,uPal[5],pale?.18:.38), hi=mix(v,uPal[11],pale?-.25:.40); k.mid=v*(pale?1.:.85); k.deep=v*(pale?.97:.62); k.gold=mix(v,uPal[13],.50); k.ivory=hi; k.a1=lo; k.a2=mix(v,uPal[16],.42);
    float s1=7.5; vec2 g=mat2(.866,.5,-.5,.866)*uv*s1; float ld=log2(max(1.,px*s1*256.)); int m1=MEDS[int(h1(uint(uSd)+5u,1u)*17.)], m2=CLOTH[int(h1(uint(uSd)+5u,2u)*14.)];
    vec2 e=floor(g); uint q0=hsh(uint(int(e.x)+512)+hsh(uint(int(e.y)+512)+99u)); vec3 t=tile(g,(int(e.x)+int(e.y))%2==0?m1:MEDS[int(h1(q0,1u)*17.)],k,ld);
    vec3 t2=tile(uv*17.,m2,k,log2(max(1.,px*17.*256.))); col=mix(col,mix(t,t2,.35)*mix(1.12,.72,smoothstep(.2,1.,length(uv))),.78*amt); }
  /* medallions adrift, three sizes deep */
  if(uBg!=1||r>.80) for(int L=0;L<3;L++){
    float sc=L==0?11.:L==1?6.5:3.6; vec2 g=uv*sc+vec2(float(L)*17.3+uSd,float(L)*9.1); ivec2 c=ivec2(floor(g)); 
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 e=c+ivec2(x,y); uint s=hsh(uint(e.x+512)+hsh(uint(e.y+512)+uint(L)*977u)); if(h1(s,1u)>(L==2?.42:.80)) continue;
      vec2 ctr=vec2(e)+.5+(vec2(h1(s,2u),h1(s,3u))-.5)*.62; float R=mix(.16,.52,pow(h1(s,4u),1.6)); vec2 d=g-ctr; float l=length(d); if(l>R*1.08) continue;
      float a=h1(s,5u)*6.28; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; Set k=pick(s,h1(s,6u)<.35?2:0); vec3 t=tile(d/R*.47+.5,MEDS[int(h1(s,7u)*17.)],k,log2(max(1.,px*sc/R*.5*256.)));
      float sh=.62+.5*clamp(dot(vec3(d/R,sqrt(max(0.,1.-l*l/R/R))),vec3(-.4,.55,.72)),0.,1.); t*=sh; t=mix(t,k.gold,smoothstep(R*.93,R*.96,l)); t=mix(t,uPal[0],smoothstep(R*1.0-px*sc,R*1.0+px*sc*.5,l));
      float dep=L==0?.40:L==1?.62:.85; col=mix(col,mix(v,t,dep*amt),(1.-smoothstep(R*1.08-px*sc*1.5,R*1.08,l))); } }
  if(uBg==0||uBg==1){ /* dust */ vec2 g=uv*64.; ivec2 c=ivec2(floor(g)); uint s=hsh(uint(c.x+2048)+hsh(uint(c.y+2048))); vec2 d=fract(g)-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.6; if(uBg==0||r>1.05) col=mix(col,mix(uPal[11],uPal[15+int(h1(s,5u)*5.)],.5),step(h1(s,1u),.42)*(1.-smoothstep(.09,.17,length(d)*(1.+h1(s,4u)*2.)))*.65*amt); }
  if(uHalo>0.){
    /* a wheel of ornament behind the head, ring by ring */
    float R=.93; if(r<R){ float n=9., k=floor(r/R*n), f=fract(r/R*n); uint s=hsh(uint(k)+uint(uSd)*131u+77u); Set c=pick(s,int(k)%3==1?2:0); float cnt=max(6.,floor(6.2831853*(k+.5)*(mod(k,2.)<.5?1.:.5))); 
      float lod=log2(max(1.,px/uZoom/R*n*256.)); int m=int(k)%2==0?MEDS[int(h1(s,7u)*17.)]:BANDS[int(h1(s,8u)*11.)]; vec3 t=tile(vec2(an*cnt,f),m,c,lod); t=mix(t,uPal[13],(1.-smoothstep(.03,.06,min(f,1.-f)))); t=mix(t,uPal[0],(1.-smoothstep(.008,.022,min(f,1.-f))));
      col=mix(col,mix(v*1.1,t,.30+.42*uHalo)*(.80+.34*(1.-r/R)),min(1.,uHalo*3.)); }
    else if(r<1.22){ float n=36., t=abs(fract(an*n)-.5)*2., lim=(1.22-r)/(1.22-R); float b=(1.-smoothstep(lim-.05,lim+.02,1.-t)); float g2=step(fract(an*n*.5),.5); vec3 rc=g2>.5?uPal[13]:uPal[15+int(h1(uint(uSd)+9u,3u)*5.)]; rc*=.82+.30*step(.62,fract(t*5.+r*14.)); rc=mix(rc,uPal[0],smoothstep(lim-.22,lim-.14,1.-t)); col=mix(col,mix(v,rc,.30+.5*uHalo),b*min(1.,uHalo*3.)); }
    col+=uGlow*(pale?.0:.20)*exp(-r*r*3.2)*uHalo;
  }
  return col;
}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy); vec2 fc=gl_FragCoord.xy+uOff; vec4 N=nn(q); vec3 col; 
  vec3 bg=back(fc);
  float w=uInkW; ivec2 dx=ivec2(max(1.,floor(w+.5)),0), dy=dx.yx; float ink=0.;
  float z=lz(q), l=lz(q-dx), r=lz(q+dx), u=lz(q+dy), d=lz(q-dy); vec4 a=nn(q-dx),b=nn(q+dx),e=nn(q+dy),f=nn(q-dy);
  bool geo=N.a>.5;
  float cover=(a.a+b.a+e.a+f.a)*.25;
  if(geo){
    float ao=0.,ws=0.; vec3 n0=dec(N); for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ ivec2 p=clamp(q+ivec2(x,y),ivec2(0),textureSize(uA,0)-1); float k=exp(-abs(lz(p)-z)*30.); ao+=texelFetch(uA,p,0).r*k; ws+=k; } ao/=max(ws,1e-4);
    col=texelFetch(uC,q,0).rgb; vec3 tint=mix(uPal[0]*.7+.06,vec3(1.),pow(ao,uAO)); col*=tint;
    float th=.010+.004*z*w*.35; float lap=max(l+r-2.*z,u+d-2.*z);          // positive where this pixel stands in front
    float back2=max(2.*z-l-r,2.*z-u-d);
    ink=max(smoothstep(th,th*3.,lap),.55*smoothstep(th,th*3.,back2));
    float nd=min(min(dot(n0,dec(a)),dot(n0,dec(b))),min(dot(n0,dec(e)),dot(n0,dec(f)))); ink=max(ink,.55*(1.-smoothstep(.1,.62,nd)));
    float idd=max(max(abs(N.b-b.b),abs(N.b-e.b)),0.); ink=max(ink,.62*step(.006,idd));
    /* tiny parts would drown in lines: ease off where every side is an edge */
    float busy=step(th*2.,abs(l-z))*step(th*2.,abs(r-z))*step(th*2.,abs(u-z))*step(th*2.,abs(d-z)); ink*=1.-.55*busy;
    ink=max(ink,(1.-cover)*.9);
    float hz=clamp((z-uSpan)/3.2+.35,0.,1.); col=mix(col,uVoid*(dot(uVoid,vec3(.33))>.5?1.:1.5),hz*hz*uHaze*.55);
  } else { col=bg; ink=cover>0.?.9:0.; }
  col=mix(col,uPal[0]*.42,clamp(ink*uInk,0.,1.));
  float lum=dot(col,vec3(.299,.587,.114)); col=mix(vec3(lum),col,uSat); col=pow(max(col,0.),vec3(.74/uTone)); col=(col-.45)*uCon+.45;
  vec2 vv=(fc-uFull*.5)/uFull*2.; col*=1.-uVig*.42*smoothstep(.5,1.9,dot(vv,vv));
  col+=(h1(uint(fc.x)+hsh(uint(fc.y)),3u)-.5)*uGrain*.16;
  o=vec4(clamp(col,0.,1.),1.);
}`;
const SHOW = HEAD + `uniform sampler2D uC; uniform float uN; out vec4 o; void main(){ o=vec4(texelFetch(uC,ivec2(gl_FragCoord.xy),0).rgb/uN,1.); }`;
const SHOWS = HEAD + `uniform sampler2D uC; uniform float uN; uniform vec2 uRes; out vec4 o; void main(){ o=vec4(texture(uC,gl_FragCoord.xy/uRes).rgb/uN,1.); }`;

const mmul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const look = (e, f, X, Y) => new Float32Array([X[0], Y[0], -f[0], 0, X[1], Y[1], -f[1], 0, X[2], Y[2], -f[2], 0, -dot(X, e), -dot(Y, e), dot(f, e), 1]);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export function createRenderer(gl) {
  const f16 = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) { const e = gl.getShaderInfoLog(o); throw new Error('Shader: ' + e); } return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Link: ' + gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const pS = prog(VS, FS), pD = prog(VS, HEAD + 'void main(){}'), pA = prog(VQ, AO), pF = prog(VQ, FIN), pP = prog(VQ, SHOW), pQ = prog(VQ, SHOWS);
  const quad = gl.createVertexArray(), qb = gl.createBuffer(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tri = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  const atl = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atl); const layers = buildAtlasLayers(), lv = Math.log2(ATLAS_CELL) + 1;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, ATLAS_CELL, ATLAS_CELL, layers.length);
  layers.forEach((l, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, ATLAS_CELL, ATLAS_CELL, 1, gl.RGBA, gl.UNSIGNED_BYTE, l.data));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

  const tex = (w, h, i, f, t, lin) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); const m = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
  const fbo = (c, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); c.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers(c.length ? c.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; };
  let SM = 0, sT, sF;
  function shadowSize(n) { if (n === SM) return; if (sT) { gl.deleteTexture(sT); gl.deleteFramebuffer(sF); } SM = n; sT = tex(n, n, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); sF = fbo([], sT); }
  function targets(w, h) {
    const c = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), n = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), d = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT), a = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    const g = f16 ? tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true) : tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
    const T = { w, h, c, n, d, a, g, fg: fbo([c, n], d), fa: fbo([a]), fs: fbo([g]) }; T.free = () => { [c, n, d, a, g].forEach(t => gl.deleteTexture(t)); [T.fg, T.fa, T.fs].forEach(f => gl.deleteFramebuffer(f)); }; return T;
  }

  /* geometry */
  const vao = (m, inst) => {
    const v = gl.createVertexArray(), b = gl.createBuffer(), i = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
    const k = gl.createBuffer(); const o = { v, b, i, k, n: m.i.length, count: 0, set(a) { gl.bindBuffer(gl.ARRAY_BUFFER, k); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); o.count = a.length / 20; }, free() { gl.deleteVertexArray(v); [b, i, k].forEach(x => gl.deleteBuffer(x)); } };
    gl.bindBuffer(gl.ARRAY_BUFFER, k); for (let j = 0; j < 5; j++) { gl.enableVertexAttribArray(4 + j); gl.vertexAttribPointer(4 + j, 4, gl.FLOAT, false, 80, j * 16); gl.vertexAttribDivisor(4 + j, 1); }
    gl.bindVertexArray(null); if (inst) o.set(inst); return o;
  };
  const lib = {}; let own = [], draws = [], rings = [], tris = 0, world = null, posed = '', arms = null, armed = '';
  const one = (seed, fam, group) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, seed, fam, 1, group, 0, 0, 0, 0]);
  function setParts(P) { for (const k in P) lib[k] = vao(P[k]); }
  function setWorld(host, g, seed) {
    world = g; posed = ''; arms = null; armed = '0|0'; own.forEach(o => o.free()); own = []; draws = []; rings = g.rings; for (const k in lib) lib[k].count = 0;
    const mine = (m, i) => { const o = vao(m, i); own.push(o); draws.push(o); };
    mine(host.mesh, one(seed % 60000, 1, 0)); if (g.baked.i.length) mine(g.baked, one(seed % 50000, 0, 0)); if (g.coils) { mine(g.coils, one((seed * 3 + 11) % 50000, 0, 0)); arms = own[own.length - 1]; } g.rings.forEach((r, i) => mine(r.mesh, one((seed + i * 97) % 50000, 2, i + 1)));
    for (const p of g.parts) { lib[p.name].set(p.data); draws.push(lib[p.name]); }
    tris = draws.reduce((s, d) => s + d.n / 3 * d.count, 0);
  }
  /* put the figures where they are at this moment */
  function people(t, share, reach) {
    const k2 = reach > 0 && t ? t + '|' + reach : '0|0'; if (arms && k2 !== armed) { armed = k2; gl.bindBuffer(gl.ARRAY_BUFFER, arms.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, world.coils.update(t, reach)); }
    const key = t + '|' + share; if (!world || key === posed) return; posed = key;
    for (const name of world.pose(t, share)) { gl.bindBuffer(gl.ARRAY_BUFFER, lib[name].k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, world.parts.find(p => p.name === name).data); }
  }
  const drawAll = () => { for (const d of draws) { gl.bindVertexArray(d.v); gl.drawElementsInstanced(gl.TRIANGLES, d.n, gl.UNSIGNED_INT, 0, d.count); } };
  const groupMats = t => { const o = new Float32Array(96); for (let i = 0; i < 6; i++) { const r = rings[i - 1], a = r ? t * r.rate : 0, k = r ? r.axis : [0, 1, 0], c0 = r ? r.c : [0, 0, 0], c = Math.cos(a), s = Math.sin(a), m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => { const x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(j => v[j] * c + x[j] * s + k[j] * d); }); const h = [0, 1, 2].map(j => c0[j] - (m[0][j] * c0[0] + m[1][j] * c0[1] + m[2][j] * c0[2])); o.set([...m[0], 0, ...m[1], 0, ...m[2], 0, ...h, 1], i * 16); } return o; };
  const uni = (P, o) => { for (const k in o) { const l = P.u[k], v = o[k]; if (l == null) continue; if (typeof v === 'number') gl.uniform1f(l, v); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v); } };
  const bind = (P, name, unit, t, arr) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(arr ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); gl.uniform1i(P.u[name], unit); };

  let pal = null, palF = new Float32Array(60);
  /* one jittered frame into T, added to what is already gathered.
     win = the part of the full picture that T covers */
  function frame(T, n, S, cam, time, win) {
    if (S.pal !== pal) { pal = S.pal; palF = new Float32Array(pal.cols.flatMap(rgb)); }
    people(time, S.movers, S.coilMove);
    const W = win.W, H = win.H, voidc = rgb(S.voidc || pal.void), glow = rgb(pal.glow), jx = halton(n + 1, 2) - .5, jy = halton(n + 1, 3) - .5;
    const f = norm(sub(cam.at, cam.eye)), X = norm(cross(f, [0, 1, 0])), Y = cross(X, f), d = cam.dist, near = Math.max(.04, d - 3.3), far = d + 4.2, tn = Math.tan(cam.fov * Math.PI / 360);
    /* the window as an off-centre frustum */
    const sx = W / H * tn, x0 = (win.x / W * 2 - 1) * sx, x1 = ((win.x + T.w) / W * 2 - 1) * sx, y0 = (win.y / H * 2 - 1) * tn, y1 = ((win.y + T.h) / H * 2 - 1) * tn;
    const ox = jx * (x1 - x0) / T.w, oy = jy * (y1 - y0) / T.h, l = x0 + ox, r = x1 + ox, b = y0 + oy, t = y1 + oy;
    const Pm = new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);
    const Vm = look(cam.eye, f, X, Y), VP = mmul(Pm, Vm), G = groupMats(time);
    /* the sun wanders a little from frame to frame: a soft shadow once gathered */
    const az = S.sunA * Math.PI / 180 + (S.sunCam ? cam.yaw : 0), el = S.sunE * Math.PI / 180; let sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
    const s1 = perp(sun), s2 = cross(sun, s1), ra = halton(n + 1, 5) * TAU, rr = Math.sqrt(halton(n + 1, 7)) * S.soft * .09, sj = norm(mad(mad(sun, s1, Math.cos(ra) * rr), s2, Math.sin(ra) * rr));
    const sX = perp(sj), sY = cross(sX, mul3(sj, -1)), sV = look(mul3(sj, 5), mul3(sj, -1), sX, cross(sX, mul3(sj, -1))), R = 2.75, sP = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / 8, 0, 0, 0, -(9 + 1) / 8, 1]), SVP = mmul(sP, sV);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    const common = P => { gl.uniform3fv(P.u.uPal, palF); uni(P, { uPoly: S.poly }); };
    /* shadow */
    gl.bindFramebuffer(gl.FRAMEBUFFER, sF); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pD.p); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.uniformMatrix4fv(pD.u.uVP, false, SVP); gl.uniformMatrix4fv(pD.u.uG, false, G); gl.uniform1f(pD.u.uT, time); gl.uniform1i(pD.u.uPass, 0); drawAll(); gl.disable(gl.POLYGON_OFFSET_FILL);
    /* scene */
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fg); gl.viewport(0, 0, T.w, T.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(pS.p); common(pS); bind(pS, 'uAtl', 0, atl, true); bind(pS, 'uShd', 1, sT);
    gl.uniformMatrix4fv(pS.u.uVP, false, VP); gl.uniformMatrix4fv(pS.u.uSVP, false, SVP); gl.uniformMatrix4fv(pS.u.uG, false, G); gl.uniformMatrix3fv(pS.u.uVR, false, new Float32Array([X[0], Y[0], -f[0], X[1], Y[1], -f[1], X[2], Y[2], -f[2]])); gl.uniform1i(pS.u.uPass, 1);
    const shade = rgb(pal.cols[0]).map(v => .50 + v * .55);
    uni(pS, { uT: time, uTile: S.tile, uEye: cam.eye, uSun: sun, uShade: shade, uGlowC: glow, uFlat: S.flat, uSheen: S.sheen, uRelief: S.relief, uPatch: S.patch, uHostTile: S.hostTile, uKey: S.key }); drawAll();
    /* contact shadow */
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fa); gl.useProgram(pA.p); bind(pA, 'uD', 0, T.d); bind(pA, 'uN', 1, T.n);
    uni(pA, { uProj: [(r - l) / 2, (t - b) / 2, (r + l) / 2, (t + b) / 2], uNF: [near, far], uR: .085, uRot: n * .6180339 % 1 }); tri();
    /* finish, added to the pile */
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fs); if (n === 0 || !f16) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } else { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    gl.useProgram(pF.p); common(pF); bind(pF, 'uAtl', 0, atl, true); bind(pF, 'uC', 1, T.c); bind(pF, 'uD', 2, T.d); bind(pF, 'uN', 3, T.n); bind(pF, 'uA', 4, T.a);
    const q = sub([0, .12, 0], cam.eye), qz = dot(q, f), cx = dot(q, X) / qz / tn / 2, cyy = dot(q, Y) / qz / tn / 2;
    uni(pF, { uNF: [near, far], uFull: [W, H], uOff: [win.x + jx, win.y + jy], uCen: [cx, cyy], uZoom: 1.95 / (Math.max(.3, qz) * tn * 2), uVoid: voidc, uGlow: glow, uInk: S.ink, uInkW: Math.max(1, S.inkW * H / 1000), uAO: S.ao, uSat: S.sat, uCon: S.con, uVig: S.vig, uBgAmt: S.bgAmt, uHalo: S.halo, uGrain: S.grain, uHaze: S.haze, uSpan: d, uTone: S.tone, uSides: S.sides || 0, uSd: S.seed % 97 });
    gl.uniform1i(pF.u.uBg, { cosmos: 0, sun: 1, print: 2, plain: 3 }[S.bg]); tri(); gl.disable(gl.BLEND);
  }
  function present(T, n, w, h, target) {
    const P = w === T.w && h === T.h ? pP : pQ; gl.bindFramebuffer(gl.FRAMEBUFFER, target || null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.p); bind(P, 'uC', 0, T.g); uni(P, { uN: f16 ? n : 1, uRes: [w, h] }); tri();
  }
  /* any size, in tiles, so big exports do not need big buffers */
  async function still(W, H, S, cam, time, samples, onStep) {
    const M = 40, full = 1536, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), N = f16 ? samples : 1;
    const tw = Math.min(W, full), th = Math.min(H, full), T = targets(tw + (W > full ? 2 * M : 0), th + (H > full ? 2 * M : 0)), mx = W > full ? M : 0, my = H > full ? M : 0;
    const oT = tex(T.w, T.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), oF = fbo([oT]), px = new Uint8Array(T.w * T.h * 4);
    try {
      let k = 0; const total = Math.ceil(W / tw) * Math.ceil(H / th);
      for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) {
        for (let n = 0; n < N; n++) { frame(T, n, S, cam, time, { W, H, x: x - mx, y: y - my }); if (n % 6 === 5) { gl.flush(); if (onStep) { onStep((k + n / N) / total); await new Promise(r => setTimeout(r)); } } }
        if (gl.isContextLost()) throw new Error('The graphics card ran out of room. Try a smaller size.');
        present(T, N, T.w, T.h, oF); gl.bindFramebuffer(gl.FRAMEBUFFER, oF); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.UNSIGNED_BYTE, px); k++;
        const w = Math.min(tw, W - x), h = Math.min(th, H - y), im = cx.createImageData(w, h);
        for (let r = 0; r < h; r++) im.data.set(px.subarray(((my + h - 1 - r) * T.w + mx) * 4, ((my + h - 1 - r) * T.w + mx + w) * 4), r * w * 4);
        for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; cx.putImageData(im, x, H - y - h);
      }
    } finally { T.free(); gl.deleteTexture(oT); gl.deleteFramebuffer(oF); }
    return cv;
  }
  return { setParts, setWorld, shadowSize, targets, frame, present, still, f16, get tris() { return tris; } };
}
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
