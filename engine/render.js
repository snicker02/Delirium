/* render.js — solid parts, printed colour.
     shadow   depth from the key light
     scene    lit ornament + view normal + piece id, true z-buffer
     ao       contact shadow from depth and normal
     finish   ink lines from depth / normal / id edges, backdrop, grade
     gather   frames with sub-pixel jitter pile up while nothing moves, which
              gives clean edges and a soft shadow for free */
import { buildAtlasLayers, ATLAS_CELL } from './atlas.js?v=2.10.0';
import { FRACTILES, drawTiles, tilesNow } from './fractiles.js?v=2.10.0';
import { rgb } from './palette.js?v=2.10.0';
import { norm, cross, dot, sub, perp, mad } from './vec.js?v=2.10.0';

const TAU = Math.PI * 2;
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
`;
const COMMON = `
uniform vec3 uPal[20]; uniform float uPoly, uRich, uFrac; uniform sampler2DArray uAtl;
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
  if(fam>=2) body = r<.5 ? 15+int(r*2.*5.)%5 : 5+int((r-.5)*2.*6.);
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
/* the fractal tiles stand behind the 2 x 32 others: 64..73, and their accents 74..83. kind: 0 any, 1 a medal, 2 a cloth */
int acc(int m){ return m<32?m+32:m+10; }
int frac(int m,uint s,int kind){ if(h1(s,31u)>=uFrac) return m; float r=h1(s,33u); return 64+(kind==1?int[5](2,5,6,7,9)[int(r*5.)]:kind==2?int[6](0,1,2,3,4,8)[int(r*6.)]:int(r*10.)); }
`;
const VS = HEAD + COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in float aZ;
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3; layout(location=8) in vec4 i4;
uniform mat4 uVP, uG[6], uM; uniform float uT, uGrow, uMorph; uniform int uPass, uOwn; uniform float uTile; uniform uint uTint; uniform vec2 uBend; uniform vec3 uWarp; uniform vec4 uHall; uniform vec2 uWind; uniform float uSea; uniform mat4 uPast[10]; uniform vec3 uSmear;
layout(location=9) in vec3 aM;
out vec3 vW, vN, vL, vP, vQ, vB; out vec2 vU, vA; flat out float vE;
/* melt and breathe, in the space of one object standing on y = -1.5 */
vec3 warp(vec3 p){
  float m=uWarp.x, b=uWarp.y, t=uWarp.z, h=max(0.,p.y+1.5), up=smoothstep(0.,.8,h); if(h<=0.) return p;
  float br=b*(.5+.5*sin(t*1.7-h*1.15)); p.xz*=1.+.11*br*up; p.y+=.045*br*h;
  if(m>0.){
    float r2=dot(p.xz,p.xz), a=atan(p.z,p.x), drip=.55+.45*sin(a*5.+1.5*sin(a*2.+t*.23)+t*.31);
    p.x+=m*.13*sin(h*2.9+t*.9)*up; p.z+=m*.13*sin(h*2.3-t*.7+1.7)*up;
    float sag=m*(.30*r2*drip+.16*h*(.6+.4*sin(t*.5)))*smoothstep(0.,1.3,h); p.y=-1.5+max(h-sag,h*.10); p.xz*=1.+m*.22*exp(-h*1.3)*up;
  } return p; }
/* the ground can curl up and over: along the way (y) or across it (x) */
vec3 curl(vec3 p,out vec2 a){ a=uBend*p.xz;
  /* a hallway: it turns about its middle like a corkscrew, and wanders */
  if(uHall.w>0.){ float t=uHall.x*p.z, c=cos(t), s=sin(t), z=p.z; vec2 k=vec2(.23,.17)*z, q=vec2(p.x,p.y-uHall.y); a=vec2(t,0.); p.xy=vec2(c*q.x-s*q.y,s*q.x+c*q.y+uHall.y)+uHall.z*vec2(1.,.8)*(sin(uWind+k)-sin(uWind)-k*cos(uWind)); return p; }
  if(uBend.y>0.){ float R=1./uBend.y, q=R-p.y; p=vec3(p.x,R-q*cos(a.y),q*sin(a.y)); } if(uBend.x>0.){ float R=1./uBend.x, q=R-p.y; p=vec3(q*sin(a.x),R-q*cos(a.x),p.z); } return p; }
 flat out vec3 vC[6]; flat out ivec4 vK; flat out vec3 vS;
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
  } else if(mode>=4&&mode<=6){
    /* animals: the feet go forward in the air and back on the ground, neighbours in turn */
    float w=clamp((.34-p.y)/.34,0.,1.)*(mode==4?1.:smoothstep(.18,.26,ax)), q=mode==4?step(0.,p.z):mode==5?floor((p.z+.33)/.22):floor((p.z+.4)/.2), f=ph+3.14159*(q+step(0.,p.x)), back=smoothstep(.24,.55,-p.z)*(1.-w)*step(.3,p.y);
    p.z+=.11*w*sin(f); p.y+=.075*w*max(0.,cos(f)); if(mode==4) p.x+=.11*back*sin(uT*2.6+i3.x);
  } else if(mode==8){
    p.z*=1.+.07*sin(ph); p.y*=1.+.05*sin(ph+1.6); if(p.y>.34&&p.z>.2) p.x+=.05*sin(uT*1.3+i3.x+sd)*(p.y-.34)*4.;
  } else if(mode==9){
    float h=max(0.,sin(ph)), low=1.-smoothstep(.0,.26,p.y); p.z-=.20*h*low*step(p.z,.02); p.y*=1.-.16*max(0.,-sin(ph*2.))*step(.001,h)+.03*sin(uT*2.2+i3.x); p.y+=.75*h-.10*h*low;
  } else if(mode==10){
    /* a jellyfish: the bell opens and shuts, and what hangs from it follows late */
    float d=max(0.,.56-p.y), k=1.+.13*sin(ph-d*2.6)*(1.-max(0.,p.y-.56)*1.6); p.xz*=k; p.y+=.05*sin(ph+1.2)*step(.5,p.y);
    p.x+=d*.26*sin(ph*.45-d*3.4+p.z*3.); p.z+=d*.26*cos(ph*.38-d*3.1+p.x*3.);
  } else if(mode==11){
    /* an octopus: a wave runs out along every arm */
    float r=length(p.xz), an=atan(p.z,p.x), w=smoothstep(.16,.95,r)*(1.-smoothstep(.34,.46,p.y)), t=.42*w*sin(ph*.7-r*3.+an*2.), c=cos(t), s=sin(t); p.xz=vec2(c*p.x-s*p.z,s*p.x+c*p.z); p.y+=w*.30*(.45+.55*sin(ph-r*4.6+floor(an*1.2732+.5)*2.1)); p.xz*=1.+.05*sin(ph*.8)*smoothstep(.4,.6,p.y);
  } else if(mode==12){
    p.x+=.16*sin(ph*3.2+p.z*4.6)*(.55-p.z);
  } else if(mode==3&&p.x>.11&&p.y>.76){
    float w=smoothstep(.11,.16,p.x), a=.38*sin(ph)*w, c=cos(a), s=sin(a); vec2 q=p.xy-vec2(.115,.80); p.xy=vec2(.115,.80)+vec2(c*q.x-s*q.y,s*q.x+c*q.y); n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);
  }
}
void main(){
  vec3 p=aP, n=aN; float a=i4.x*uT+i4.y, c=cos(a), s=sin(a);
  if(i4.w>.5) limbs(p,n,i4.w>9.5&&i4.w<13.?uT*1.9+float(uTint%997u)*1.7+i3.x:i4.z,int(i4.w+.5));
  if(i4.x!=0.||i4.y!=0.){ p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x); }
  vec3 c0=vec3(i0.x,i1.x,i2.x), c1=vec3(i0.y,i1.y,i2.y), c2=vec3(i0.z,i1.z,i2.z), t=vec3(i0.w,i1.w,i2.w);
  if(i4.w>13.5) t+=normalize(c1)*.075*sin(uT*1.7+i4.z);                       // up and down on a carousel's pole
  mat4 G=uG[int(i3.w)];
  if(uOwn==1&&uMorph>0.) p+=aM*uMorph;                                       // one form on its way to the next
  if(uGrow<1.&&uOwn==0){ float g=clamp(uGrow*1.7-h1(uint(i3.x)+uint(gl_InstanceID)*13u,5u)*.7,0.,1.); g=g*g*(3.-2.*g); p*=g*(1.+.35*sin(g*3.14159)); }
  vec3 q0=(G*vec4(c0*p.x+c1*p.y+c2*p.z+t,1.)).xyz, w0=q0, nn=mat3(G)*(c0*n.x/dot(c0,c0)+c1*n.y/dot(c1,c1)+c2*n.z/dot(c2,c2));
  if(uWarp.x+uWarp.y>0.){ vec3 m=normalize(nn), t1=normalize(cross(m,abs(m.y)<.9?vec3(0,1,0):vec3(1,0,0))), t2=cross(m,t1); w0=warp(q0); nn=cross(warp(q0+t1*.02)-w0,warp(q0+t2*.02)-w0); }
  if(uSea>0.&&uHall.w<=0.&&int(aZ)/65536==8){ float k=uSea*.13*smoothstep(.7,2.1,length(q0.xz)); w0+=k*vec3(sin(uT*.8+q0.y*1.7+q0.x),.4*sin(uT*.6+q0.x*2.),cos(uT*.7+q0.y*1.5+q0.z)); }
  vec4 w=uM*vec4(w0,1.); vW=w.xyz; vec3 bw=curl(vW,vA); vB=bw; gl_Position=uVP*vec4(uPass==0?vW:bw,1.); vP=q0; vQ=nn;
  if(uPass==0) return;
  /* smeared time: the lower on the picture, the longer ago it is seen. A height settles which moment, and the moment settles the height: twice round is enough */
  if(uSmear.z>0.) for(int k=0;k<2;k++){ float d=clamp(uSmear.x+uSmear.y*gl_Position.y/max(gl_Position.w,.02),0.,1.)*9.; int i=int(min(d,8.)); d-=float(i); gl_Position=(uPast[i]*(1.-d)+uPast[i+1]*d)*vec4(bw,1.); }
  vN=mat3(uM)*nn; vE=i4.w>3.5?1.:i4.z;
  vS=vec3(length(c0),length(c1),length(c2)); vL=aP;
  int z=int(aZ), mode=z/65536, k=z%65536, fam=int(i3.y); uint sd=(uint(i3.x)+uTint*977u)*64u+uint(k);
  if(mode==6&&i4.w>3.5) vL=vec3(aN.x,aN.z,-aN.y);                            // the eye of an animal looks where the animal does
  Set q=pick(sd,fam); vC[0]=q.mid; vC[1]=q.deep; vC[2]=q.gold; vC[3]=q.ivory; vC[4]=q.a1; vC[5]=q.a2;
  float r=h1(sd,11u); int m=int(r*32.); if(mode==4) m=BANDS[int(r*11.)]; if(mode==3) m=MEDS[int(r*17.)]; if(mode<5) m=frac(m,sd,mode==3?1:mode==4?2:0);
  vK=ivec4(mode,m,int(sd&0x7fffffu),fam);
  float tl=max(.5,floor(i3.z*uTile*2.+.5)*.5); vU=mode==3?aU:aU*vec2(tl,tl);
  if(mode==8) vU=aU;
  if(aU.x<-90.) vU=vec2(-99.,fam==1?aU.y:uTile);
}`;
const FS = HEAD + COMMON + `
in vec3 vW, vN, vL, vP, vQ, vB; in vec2 vU, vA; flat in float vE; flat in vec3 vC[6]; flat in ivec4 vK; flat in vec3 vS;
uniform vec4 uLamp; uniform float uLampX; uniform mat4 uSVP; uniform mat3 uVR; uniform vec3 uEye, uSun, uShade, uGlowC; uniform sampler2DShadow uShd;
uniform vec4 uPort; uniform float uGrow, uLive, uLiveT; uniform int uOwn; uniform float uShB;
uniform float uFlat, uSheen, uRelief, uPatch, uHostTile, uSoft, uKey, uFrost;
uniform vec4 uClip, uStreet; uniform vec2 uAt; uniform float uNight, uSeaF, uMono, uBleed, uGate, uT2;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
vec3 h33(ivec3 p){ uint s=hsh(uint(p.x+64)+hsh(uint(p.y+64)+hsh(uint(p.z+64)))); return vec3(h1(s,1u),h1(s,2u),h1(s,3u)); }
vec3 bump(vec3 n,float h,float k){
  vec3 dx=dFdx(vW), dy=dFdy(vW), r1=cross(dy,n), r2=cross(n,dx); float d=dot(dx,r1);
  vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-k*g+1e-12*n);
}
/* a direction on flat ground, as it stands where the ground has curled */
vec3 curled(vec3 v){ float c=cos(vA.y),s=sin(vA.y); v=vec3(v.x,c*v.y+s*v.z,c*v.z-s*v.y); c=cos(vA.x);s=sin(vA.x); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }
/* ornament that will not sit still: it crawls, medals turn, colors drift */
vec2 crawl(vec2 u,int mode,float id){ if(uLive<=0.) return u; float t=uLiveT*uLive*(.10+.25*fract(id*7.3))*(fract(id*3.1)<.5?-1.:1.); if(mode==3){ float c=cos(t*3.),s=sin(t*3.); u-=.5; return vec2(c*u.x-s*u.y,s*u.x+c*u.y)+.5; } return u+vec2(t,mode==4?0.:t*.6*sin(id*40.)); }
vec3 drift(vec3 c,float id){ float a=uLive*.95*sin(uLiveT*.45+id*6.2832)*min(1.,uLiveT*.25), s=sin(a), k=cos(a); vec3 e=vec3(.57735); return max(c*k+cross(e,c)*s+e*dot(e,c)*(1.-k),0.); }
float vn3(vec3 p){ ivec3 i=ivec3(floor(p)); vec3 f=fract(p); f=f*f*(3.-2.*f); float o=0.; for(int k=0;k<8;k++){ ivec3 c=ivec3(k&1,k>>1&1,k>>2); vec3 w=mix(1.-f,f,vec3(c)); c+=i+512; o+=w.x*w.y*w.z*h1(hsh(uint(c.x)+hsh(uint(c.y)+hsh(uint(c.z)))),3u); } return o; }
/* light through moving water */
float caustic(vec2 p,float t){ vec2 q=p*2.3, i=q; float c=0.; for(int n=0;n<4;n++){ float a=t*(1.-.28*float(n)); i=q+vec2(cos(a-i.x)+sin(a+i.y),sin(a-i.y)+cos(a+i.x)); c+=1./(.4+length(vec2(q.x/(sin(i.x+a)+1.6),q.y/(cos(i.y+a)+1.6)))*.0+abs(sin(i.x)+cos(i.y))*3.2); } return clamp(c*.62-.42,0.,1.6); }
void main(){
  if(uClip.w>-90.&&dot(uClip.xyz,vB)<uClip.w) discard;                       // what stands between us and a doorway into another world
  if(uOwn==2&&uGrow<1.){ ivec3 g=ivec3(floor(vP*26.)); if(h1(hsh(uint(g.x+512)+hsh(uint(g.y+512)+hsh(uint(g.z+512)))),2u)>uGrow*1.02) discard; }
  vec3 n=normalize(vN), V=uEye-vB; { float c=cos(vA.y),s=sin(vA.y); V=vec3(V.x,c*V.y-s*V.z,s*V.y+c*V.z); c=cos(vA.x);s=sin(vA.x); V=vec3(c*V.x+s*V.y,c*V.y-s*V.x,V.z); V=normalize(V); } int mode=vK.x, m=vK.y; bool port=false; float em=0., pat=-1.; vec3 lit=vec3(1.,.70,.34); float h=.3, met=0., bk=.004, id=h1(uint(vK.z),21u); vec3 col;
  Set c; c.mid=vC[0]; c.deep=vC[1]; c.gold=vC[2]; c.ivory=vC[3]; c.a1=vC[4]; c.a2=vC[5];
  if(vK.w==1){
    if(dot(n,V)<0.) n=-n;
    /* the host wears a patchwork: cells, each with its own cloth, joined by a beaded gold seam */
    vec3 q=vP*uPatch+vec3(3.1,7.7,1.3), f=fract(q); ivec3 b=ivec3(floor(q)); float d1=9.,d2=9.; ivec3 c1=b; vec3 r1=vec3(0),r2=r1;
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec3 g=ivec3(x,y,z); vec3 r=vec3(g)+.15+.7*h33(b+g+vK.z%13)-f; float d=dot(r,r); if(d<d1){d2=d1;r2=r1;d1=d;r1=r;c1=b+g;} else if(d<d2){d2=d;r2=r;} }
    float e=dot(.5*(r1+r2),normalize(r2-r1))/uPatch;
    uint s=hsh(uint(c1.x+64)+hsh(uint(c1.y+64)+hsh(uint(c1.z+64)+uint(vK.z))));
    c=pick(s,1); m=frac(CLOTH[int(h1(s,12u)*14.)],s,2); id=h1(s,21u);
    vec3 a=pow(abs(normalize(vQ)),vec3(22.)); a/=a.x+a.y+a.z; float T=uHostTile*(h1(s,13u)<.4?1.5:1.); vec2 fl=crawl(vec2(0),0,id);
    vec3 w=texture(uAtl,vec3(vP.zy*T+fl,m)).rgb*a.x+texture(uAtl,vec3(vP.xz*T+fl,m)).rgb*a.y+texture(uAtl,vec3(vP.xy*T+fl,m)).rgb*a.z;
    vec2 v=texture(uAtl,vec3(vP.zy*T+fl,acc(m))).rg*a.x+texture(uAtl,vec3(vP.xz*T+fl,acc(m))).rg*a.y+texture(uAtl,vec3(vP.xy*T+fl,acc(m))).rg*a.z;
    col=paint(w,v,c,h); if(uLive>0.) col=drift(col,id); bk=.007;
    float seam=(1.-smoothstep(.018,.024,e)), px=fwidth(e); 
    float bead=.5+.5*sin((vP.x+vP.y*1.3+vP.z*.8)*190.); bead=mix(bead,.5,smoothstep(.002,.008,px));
    vec3 sc=mix(uPal[13],uPal[11],smoothstep(.55,.8,bead)); col=mix(col,sc,seam); h=mix(h,1.1+.3*bead,seam); met=seam; if(seam>.5) id=.5;
    col=mix(col,uPal[0],(1.-smoothstep(.026,.030,e))*(1.-seam)*.85);
    pat=h; em=(1.-smoothstep(.16,.52,vU.y))*(.75+.25*sin(uT2*3.+vP.y*4.))*.8;
    col*=mix(uPal[0]*.75+.04,vec3(1.),smoothstep(.12,.78,vU.y));      // hollows go dark, so the form reads
  } else if(mode==1||mode==2||mode==10){
    if(mode==10) col=mix(uPal[11],vec3(1.),.25); else if(mode==1) col=c.mid; else { col=c.gold; if(dot(col,vec3(.33))<.35) col=uPal[13]; met=1.; }
    h=0.; bk=0.;
  } else if(mode==5){ col=uPal[0]*.7; h=0.; bk=0.; em=id<.7?.9:0.; }
  else if(mode==9){ if(dot(n,V)<0.) discard; col=uPal[0]*.4; h=0.; bk=0.; port=uGate>.5; }
  else if(mode==7){
    /* carved bone */
    vec3 a=pow(abs(n),vec3(4.)); a/=a.x+a.y+a.z; vec3 q=vL*1.5; m=CLOTH[vK.z%14];
    vec3 w=texture(uAtl,vec3(q.zy,m)).rgb*a.x+texture(uAtl,vec3(q.xz,m)).rgb*a.y+texture(uAtl,vec3(q.xy,m)).rgb*a.z;
    vec2 v=texture(uAtl,vec3(q.zy,m+32)).rg*a.x+texture(uAtl,vec3(q.xz,m+32)).rg*a.y+texture(uAtl,vec3(q.xy,m+32)).rg*a.z;
    c.mid=uPal[3]; c.ivory=uPal[11]; c.deep=mix(uPal[3],c.deep,.55); c.gold=mix(uPal[3],c.gold,.75); col=paint(w,v,c,h); bk=.004; pat=.25+h;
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
    if(t>.36&&t<.95){ em=.62; lit=col*1.9; }
    if(uPort.w>0.&&t<.30&&distance(vP,uPort.xyz)<uPort.w*1.35) port=true;
    if(vE<.99){ vec3 e=normalize(vL); float lim=1.15*vE*sqrt(max(0.,1.-e.x*e.x)), z=abs(e.z)-lim; if(z>0.){ vec2 q=vec2(e.x*3.,e.z*3.); Set k=pick(uint(vK.z)+9u,2); w=texture(uAtl,vec3(q,8)).rgb; v=texture(uAtl,vec3(q,40)).rg; col=paint(w,v,k,h); if(z<.07){ col=z<.02?uPal[0]*.5:uPal[13]; h=1.1; met=1.; } id=.97; port=false; em=0.; } }
  } else if(mode==8){
    /* the skin of an arm: a net of scales on its back, a saw-tooth hem, a row of
       discs, then plain net underneath. Lengths are in radii, so it shrinks with it */
    float a=abs(fract(vU.x+.5)-.5)*2., v=vU.y*1.25, fw=max(fwidth(vU.y)*1.25,1e-4), soft=clamp(fw*1.2,.01,.5), far=smoothstep(.25,.7,fw); vec3 mean=mix(c.mid,c.ivory,.35);
    if(a<.23){ float x=a/.23*2.; vec2 e=fract(vec2(x+v*1.1,x-v*1.1)); float edge=min(min(e.x,1.-e.x),min(e.y,1.-e.y))*.8; float ln=1.-smoothstep(.035,.035+soft,edge); col=mix(mix(c.mid,c.ivory,.25+.65*(e.x+1.-e.y)*.5),c.deep,ln*.85); h=.4+.9*smoothstep(0.,.35,edge); }
    else if(a<.26||(a>.43&&a<.46)||(a>.62&&a<.65)){ col=uPal[13]; h=1.15; met=.8; far=0.; }
    else if(a<.43){ float x=(a-.26)/.17, w=abs(fract(v)-.5)*2.; float s=smoothstep(-soft,soft,w-x); col=mix(c.deep,mix(c.gold,c.a1,step(.5,fract(v*.125))),s); mean=mix(c.deep,c.gold,.5); h=.2+.7*s; }
    else if(a<.62){ vec2 e=vec2((a-.54)/.17,fract(v*.8)-.5)*vec2(1.,1.); float l=length(e); float s=1.-smoothstep(.40-soft*.5,.40+soft*.5,l), i=1.-smoothstep(.20-soft*.5,.20+soft*.5,l); col=mix(c.deep,c.ivory,s); col=mix(col,c.a2,i); mean=mix(c.deep,c.ivory,.4); h=s*.8+i*.4; }
    else { vec2 e=fract(vec2(a*9.+v,a*9.-v)); float ed=min(min(e.x,1.-e.x),min(e.y,1.-e.y)); float ln=1.-smoothstep(.05,.05+soft,ed); col=mix(c.mid,mix(c.gold,c.ivory,.4),ln*.8); mean=c.mid; h=.3+ln*.6; }
    col=mix(col,mean,far); h=mix(h,.5,far); pat=h*.8; bk=.0035; id=floor(vU.y*.0)+h1(uint(vK.z),21u);
  } else {
    vec2 u=vU.x<-90.?vU:crawl(vU,mode,id); float k=1.;
    if(vU.x<-90.){ vec3 a=abs(vL*0.+normalize(cross(dFdx(vL),dFdy(vL)))), q=vL*vS; u=a.x>a.y&&a.x>a.z?q.zy:a.y>a.z?q.xz:q.xy; vec2 ss=a.x>a.y&&a.x>a.z?vS.zy:a.y>a.z?vS.xz:vS.xy; float sz=min(ss.x,ss.y); k=clamp(1./max(sz*2.,.02),2.5,12.)*vU.y; u=crawl(u*k+.5,mode,id); }
    vec3 w=texture(uAtl,vec3(u,m)).rgb; vec2 v=texture(uAtl,vec3(u,acc(m))).rg; col=paint(w,v,c,h);
    /* close to a fractal there is always a smaller one inside it */
    if(m>63){ float mag=length(fwidth(u))*256., z=1.-smoothstep(.35,1.1,mag); if(z>0.){ vec2 g1=dFdx(u)*5.,g2=dFdy(u)*5.; float h2; vec3 f2=paint(textureGrad(uAtl,vec3(u*5.,m),g1,g2).rgb,textureGrad(uAtl,vec3(u*5.,acc(m)),g1,g2).rg,c,h2); col=mix(col,f2,z*.42*(w.r+.35*(1.-w.r))); } } bk=.35*min(vS.x,min(vS.y,vS.z))*.06; bk=clamp(bk,.0008,.006);
    /* a second, finer layer: pin-dots over the ground, as in the prints */
    vec2 g=fract(u*9.)-.5; float fw=length(fwidth(u))*9.; float dt=(1.-smoothstep(.17,.27,length(g)))*(1.-smoothstep(.25,.7,fw)); col=mix(col,mix(c.gold,c.ivory,.5),dt*w.r*.75);
    if(uLive>0.) col=drift(col,id); pat=max(h,dt*w.r*.75);
  }
  if(vK.w==3){ em=1.; }
  if(bk>0.&&uRelief>0.) n=bump(n,h,bk*uRelief);
  /* light: a key with a real shadow, a sky, and very little gloss */
  vec4 sp=uSVP*vec4(vW+normalize(vN)*.006*uShB,1.); vec3 su=sp.xyz*.5+.5; float sh=0.; float px=1./float(textureSize(uShd,0).x);
  for(int y=0;y<2;y++)for(int x=0;x<2;x++) sh+=texture(uShd,vec3(su.xy+(vec2(x,y)-.5)*px*1.4,su.z-.0009)); sh*=.25; vec2 ed=abs(su.xy-.5)*2.; sh=mix(sh,.8,smoothstep(.86,1.,max(ed.x,ed.y)));
  float nl=dot(n,uSun), lam=clamp(nl,0.,1.); lam=mix(lam,smoothstep(-.02,.42,nl),uFlat)*sh;
  float sky=.5+.5*n.y; vec3 amb=mix(uShade,vec3(.88,.90,.95),.25+sky*.6);
  vec3 L=amb*mix(.74,.84,uFlat)+vec3(.60,.565,.50)*lam*uKey;
  /* lamps down the middle of a hallway */
  if(uLamp.w>0.){ float z0=floor((vW.z+uLamp.z)/uLamp.y+.5)*uLamp.y-uLamp.z; float g=0.; for(int i=-1;i<2;i++){ vec3 l=vec3(-uLampX,uLamp.x,z0+float(i)*uLamp.y)-vW; float d=length(l); g+=(.35+.65*clamp(dot(n,l/d),0.,1.))/(1.+2.6*d*d)*(1.-smoothstep(uLamp.y*.9,uLamp.y*1.45,abs(l.z))); } L=L*mix(.62,.8,uFlat)+vec3(1.,.86,.64)*g*uLamp.w*.62; }
  if(uSeaF>0.){ float up=.35+.65*clamp(n.y,0.,1.), c0=caustic(vW.xz+uAt+vW.y*vec2(.31,.17),uT2*.55); L*=mix(vec3(1.),uStreet.w>0.?vec3(.42,.68,.80):vec3(.58,.86,.95),uSeaF); L+=uSeaF*c0*(uStreet.w>0.?.62:1.)*up*vec3(.42,.62,.56)*sh; }
  if(uNight>0.){
    vec3 N=vec3(.23,.28,.46)*(.55+.45*sky)+vec3(.34,.43,.66)*lam; if(uLamp.w>0.) N=L*vec3(.50,.40,.36)*.95+vec3(.02,.03,.08);
    if(uStreet.w>0.){ N*=.66; vec2 P=vec2(uStreet.x), a=vW.xz+uAt, q=a-floor(a/P+.5)*P, sg=vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.); float g=0.; for(int i=0;i<4;i++){ vec2 e=sg*uStreet.y; if((i&1)==1) e.x=sg.x*(uStreet.x-uStreet.y); if(i>1) e.y=sg.y*(uStreet.x-uStreet.y); vec3 l=vec3(e.x-q.x,uStreet.z-vW.y,e.y-q.y); float d=length(l); g+=(.3+.7*clamp(dot(n,l/d),0.,1.))/(.10+3.4*d*d); } N+=vec3(1.,.66,.34)*min(g,2.2)*uStreet.w; }
    L=mix(L,N,uNight); }
  vec3 o=col*L; o=mix(o,lit*(.75+.35*clamp(dot(n,V),0.,1.)),em*uNight); float top=max(o.r,max(o.g,o.b)); if(top>1.) o=mix(o/top,vec3(1.),.35*(1.-1./top));   // keep the hue when it is bright
  vec3 H=normalize(uSun+V); float nv=clamp(dot(n,V),0.,1.);
  o+=(met*.55+.10)*uSheen*pow(clamp(dot(n,H),0.,1.),met>.5?26.:60.)*sh*vec3(1.,.93,.78);
  o+=uGlowC*pow(1.-nv,3.)*.22*uSheen*(.4+.6*sky);
  float al=em*uNight;
  if(uMono>0.){
    /* for the pen: the ornament as black and white, times the light. Two kinds of piece: black on white, and white on black */
    float k=dot(col,vec3(.3,.59,.11)), a=pat<0.?(mode==2||mode==10?1.:mode==1?smoothstep(.0,.02,fract(id*5.)-.4):smoothstep(.16,.30,k)):fract(id*9.7)<.62?1.-smoothstep(.34,.52,pat)*.96:smoothstep(.34,.52,pat); if(vK.w==1) a=smoothstep(.10,.24,pat); if(mode==5) a=0.; if(mode==7) a=smoothstep(.28,.44,pat);
    al=clamp(a*clamp(dot(L,vec3(.33))*1.02,0.,1.)+em*uNight,0.,1.)*.88;
    vec3 q=vW+vec3(uAt.x,0.,uAt.y); float b=vn3(q*1.15+vec3(0.,uT2*.05,uT2*.03))*.66+vn3(q*3.1)*.24+vn3(q*13.)*.10; if(uBleed>0.&&b<mix(.14,.90,uBleed)) al=1.;
  }
  oC=vec4(o,al); vec3 vn=uVR*curled(n); oN=vec4(normalize(vn).xy*.5+.5,id*.98+.01,port?.667:1.);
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
uniform sampler2D uC, uD, uN, uA; uniform vec2 uNF, uFull, uOff, uCen; uniform vec3 uVoid, uGlow; uniform float uInk, uInkW, uAO, uSat, uCon, uVig, uZoom, uBgAmt, uHalo, uGrain, uHaze, uSpan, uTone, uSides; uniform vec4 uFog, uIn; uniform sampler2D uP; uniform vec2 uTurn, uPan; uniform int uBg; uniform float uSd; uniform float uNight, uSea, uMono, uBleed, uT2; uniform vec4 uAir;
out vec4 o;
float vn2(vec2 p){ ivec2 i=ivec2(floor(p))+4096; vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(hsh(uint(i.x)+hsh(uint(i.y))),3u),h1(hsh(uint(i.x+1)+hsh(uint(i.y))),3u),f.x),mix(h1(hsh(uint(i.x)+hsh(uint(i.y+1))),3u),h1(hsh(uint(i.x+1)+hsh(uint(i.y+1))),3u),f.x),f.y); }
float lz(ivec2 q){ float d=texelFetch(uD,clamp(q,ivec2(0),textureSize(uD,0)-1),0).r; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(2.*d-1.)*(uNF.y-uNF.x)); }
vec4 nn(ivec2 q){ return texelFetch(uN,clamp(q,ivec2(0),textureSize(uN,0)-1),0); }
vec3 dec(vec4 a){ vec2 v=a.xy*2.-1.; return vec3(v,sqrt(max(0.,1.-dot(v,v)))); }
vec3 tile(vec2 u,int m,Set c,float lod){ float h; vec3 k=paint(textureLod(uAtl,vec3(u,m),lod).rgb,textureLod(uAtl,vec3(u,acc(m)),lod).rg,c,h); return k; }
/* a sky that is a fractal all the way down: space folded and turned inside out, again and again. It drifts, and never comes to an end */
vec3 heaven(vec2 u,float px,vec3 v,bool pale){
  float t=uT2*.04+uSd*.37, k0=1.13+.07*sin(t*1.3), a0=.5+.12*sin(t*.6); vec2 p=mat2(cos(a0),sin(a0),-sin(a0),cos(a0))*(u*2.9)+vec2(.42+.30*sin(t*.7),.36+.26*cos(t*.53)); float s=2.9; vec3 col=v*(pale?1.:.85);
  { /* the wide gaps each hold one great medal */ vec2 g=floor(.5*p+.5+.5), c=mod(p,2.)-1.; float l=length(c), R=.93, f=px*s; uint q=hsh(uint(int(g.x)+512)+hsh(uint(int(g.y)+512)+uint(uSd)*13u)); if(l<R+f){ Set k=pick(q,h1(q,6u)<.5?2:0); vec3 m=tile(c/R*.485+.5,int[5](69,73,66,70,68)[int(h1(q,8u)*5.)*int(step(.001,uFrac))],k,log2(max(1.,px*s/R*.485*256.))); if(uFrac<=0.) m=tile(c/R*.485+.5,MEDS[int(h1(q,8u)*17.)],k,log2(max(1.,px*s/R*.485*256.))); m=mix(m,uPal[13],smoothstep(R*.965-f,R*.965+f,l)); col=mix(col,mix(v,m,pale?.40:.52),1.-smoothstep(R-f,R+f,l)); } }
  for(int i=0;i<9;i++){ p=-1.+2.*fract(.5*p+.5); float r2=max(dot(p,p),1e-4), r=sqrt(r2), f=px*s*1.1, seen=1.-smoothstep(.12,.7,f); if(seen<=0.) break;
    uint q=uint(i)+uint(uSd)*7u; vec3 a=uPal[15+int(h1(q,3u)*5.)], b=uPal[5+int(h1(q,4u)*6.)]; float amt=seen*(pale?.55:.72);
    /* a wheel in every middle: rings, petals and an eye */
    float R=.52, pt=.5+.5*cos(atan(p.y,p.x)*(8.+4.*float(i%3))), d=1.-smoothstep(R-f,R+f,r), in2=1.-smoothstep(R*.70-f,R*.70+f,r), pe=1.-smoothstep(-f*2.,f*2.,r-R*(.38+.27*pt)), ey=1.-smoothstep(R*.20-f,R*.20+f,r);
    vec3 w=mix(uPal[0],b,.55); w=mix(w,mix(a,uPal[0],.45),in2); w=mix(w,mix(a,uPal[11],.35),pe); w=mix(w,uPal[13],ey); w=mix(w,uPal[13],1.-smoothstep(.016,.016+f*1.5,min(abs(r-R),abs(r-R*.70)))); col=mix(col,mix(v,w,amt),d);
    float k=k0/r2; p*=k; s*=k; }
  /* the gold threads the wheels hang on */
  float web=min(abs(p.x),abs(p.y))/s; col=mix(col,mix(v,uPal[13],.6),(1.-smoothstep(px*.6,px*2.,web))*.55); return col; }
vec3 back(vec2 fc){
  vec2 uv=(fc-uFull*.5)/uFull.y; uv=mat2(uTurn.x,uTurn.y,-uTurn.y,uTurn.x)*uv; float lu=length(uv); float px=1./uFull.y; vec3 v=uVoid; float dk=dot(uVoid,vec3(.33)); bool pale=dk>.5;
  vec2 q=(uv-uCen); float r=length(q)/uZoom, an=atan(q.y,q.x)/6.2831853; if(uSides>0.){ float w=6.2831853/uSides, a=mod(atan(q.x,-q.y)+w*.5,w)-w*.5; r*=cos(a)/(uSides<3.5?.60:uSides<4.5?.81:.92); } vec3 col=v*(pale?mix(1.03,.93,smoothstep(.1,1.,lu)):mix(1.35,.55,smoothstep(.0,.95,lu))); uv+=uPan;
  if(uBg==3) return col;
  if(uBg==4){ col=mix(col,heaven(uv,px,v,pale)*mix(1.12,.62,smoothstep(.2,1.1,lu)),min(1.,uBgAmt*1.1)); } else {
  float amt=uBgAmt;
  { /* the ground itself is printed: a net of fine figures, two sizes */
    Set k; vec3 lo=mix(v,uPal[5],pale?.18:.38), hi=mix(v,uPal[11],pale?-.25:.40); k.mid=v*(pale?1.:.85); k.deep=v*(pale?.97:.62); k.gold=mix(v,uPal[13],.50); k.ivory=hi; k.a1=lo; k.a2=mix(v,uPal[16],.42);
    float s1=7.5; vec2 g=mat2(.866,.5,-.5,.866)*uv*s1; float ld=log2(max(1.,px*s1*256.)); int m1=frac(MEDS[int(h1(uint(uSd)+5u,1u)*17.)],uint(uSd)+5u,1), m2=frac(CLOTH[int(h1(uint(uSd)+5u,2u)*14.)],uint(uSd)+6u,2);
    vec2 e=floor(g); uint q0=hsh(uint(int(e.x)+512)+hsh(uint(int(e.y)+512)+99u)); vec3 t=tile(g,(int(e.x)+int(e.y))%2==0?m1:frac(MEDS[int(h1(q0,1u)*17.)],q0,1),k,ld);
    vec3 t2=tile(uv*17.,m2,k,log2(max(1.,px*17.*256.))); col=mix(col,mix(t,t2,.35)*mix(1.12,.72,smoothstep(.2,1.,lu)),.78*amt); }
  /* medallions adrift, three sizes deep */
  if(uBg!=1||r>.80) for(int L=0;L<3;L++){
    float sc=L==0?11.:L==1?6.5:3.6; vec2 g=uv*sc+vec2(float(L)*17.3+uSd,float(L)*9.1); ivec2 c=ivec2(floor(g)); 
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 e=c+ivec2(x,y); uint s=hsh(uint(e.x+512)+hsh(uint(e.y+512)+uint(L)*977u)); if(h1(s,1u)>(L==2?.42:.80)) continue;
      vec2 ctr=vec2(e)+.5+(vec2(h1(s,2u),h1(s,3u))-.5)*.62; float R=mix(.16,.52,pow(h1(s,4u),1.6)); vec2 d=g-ctr; float l=length(d); if(l>R*1.08) continue;
      float a=h1(s,5u)*6.28; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; Set k=pick(s,h1(s,6u)<.35?2:0); vec3 t=tile(d/R*.47+.5,frac(MEDS[int(h1(s,7u)*17.)],s,1),k,log2(max(1.,px*sc/R*.5*256.)));
      float sh=.62+.5*clamp(dot(vec3(d/R,sqrt(max(0.,1.-l*l/R/R))),vec3(-.4,.55,.72)),0.,1.); t*=sh; t=mix(t,k.gold,smoothstep(R*.93,R*.96,l)); t=mix(t,uPal[0],smoothstep(R*1.0-px*sc,R*1.0+px*sc*.5,l));
      float dep=L==0?.40:L==1?.62:.85; col=mix(col,mix(v,t,dep*amt),(1.-smoothstep(R*1.08-px*sc*1.5,R*1.08,l))); } }
  if(uBg==0||uBg==1){ /* dust */ vec2 g=uv*64.; ivec2 c=ivec2(floor(g)); uint s=hsh(uint(c.x+2048)+hsh(uint(c.y+2048))); vec2 d=fract(g)-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.6; if(uBg==0||r>1.05) col=mix(col,mix(uPal[11],uPal[15+int(h1(s,5u)*5.)],.5),step(h1(s,1u),.42)*(1.-smoothstep(.09,.17,length(d)*(1.+h1(s,4u)*2.)))*.65*amt); }
  }
  if(uHalo>0.){
    /* a wheel of ornament behind the head, ring by ring */
    float R=.93; if(r<R){ float n=9., k=floor(r/R*n), f=fract(r/R*n); uint s=hsh(uint(k)+uint(uSd)*131u+77u); Set c=pick(s,int(k)%3==1?2:0); float cnt=max(6.,floor(6.2831853*(k+.5)*(mod(k,2.)<.5?1.:.5))); 
      float lod=log2(max(1.,px/uZoom/R*n*256.)); int m=int(k)%2==0?frac(MEDS[int(h1(s,7u)*17.)],s,1):frac(BANDS[int(h1(s,8u)*11.)],s,2); vec3 t=tile(vec2(an*cnt,f),m,c,lod); t=mix(t,uPal[13],(1.-smoothstep(.03,.06,min(f,1.-f)))); t=mix(t,uPal[0],(1.-smoothstep(.008,.022,min(f,1.-f))));
      col=mix(col,mix(v*1.1,t,.30+.42*uHalo)*(.80+.34*(1.-r/R)),min(1.,uHalo*3.)); }
    else if(r<1.22){ float n=36., t=abs(fract(an*n)-.5)*2., lim=(1.22-r)/(1.22-R); float b=(1.-smoothstep(lim-.05,lim+.02,1.-t)); float g2=step(fract(an*n*.5),.5); vec3 rc=g2>.5?uPal[13]:uPal[15+int(h1(uint(uSd)+9u,3u)*5.)]; rc*=.82+.30*step(.62,fract(t*5.+r*14.)); rc=mix(rc,uPal[0],smoothstep(lim-.22,lim-.14,1.-t)); col=mix(col,mix(v,rc,.30+.5*uHalo),b*min(1.,uHalo*3.)); }
    col+=uGlow*(pale?.0:.20)*exp(-r*r*3.2)*uHalo;
  }
  return col;
}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy); vec2 fc=gl_FragCoord.xy+uOff; vec4 N=nn(q); vec3 col; 
  vec3 bg=back(fc); vec2 uvs=(fc-uFull*.5)/uFull.y; float bgl=dot(bg,vec3(.3,.59,.11));
  if(uNight>0.){ vec2 g=(uvs+uPan)*46.; ivec2 c=ivec2(floor(g)); uint s=hsh(uint(c.x+2048)+hsh(uint(c.y+2048)+7u)); vec2 d=fract(g)-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.7; float st=step(h1(s,1u),.30)*(1.-smoothstep(.02,.03+.07*h1(s,4u),length(d)))*(.6+.4*sin(uT2*2.+h1(s,5u)*40.)); bg=mix(bg,bg*vec3(.34,.38,.56)+vec3(.9,.92,1.)*st,uNight); }
  if(uSea>0.) bg=mix(bg,uAir.rgb*(1.15+.9*clamp(uvs.y+uPan.y,-.9,1.2))+bg*.18,uSea*.88);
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
    if(uFog.y>0.){ float hz=1.-exp(-pow(max(0.,z-uFog.x)/uFog.y,1.5)); vec3 air=mix(mix(uVoid*(dot(uVoid,vec3(.33))>.5?1.:1.9),uGlow,.10),uAir.rgb,uAir.w); col=mix(col,air,hz*uFog.z); ink*=(1.-.8*hz)*(1.-.72*smoothstep(3.5,15.,z)); }
    else { float hz=clamp((z-uSpan)/3.2+.35,0.,1.); col=mix(col,mix(uVoid*(dot(uVoid,vec3(.33))>.5?1.:1.5),uAir.rgb,uAir.w),hz*hz*mix(uHaze*.55,.8,uAir.w)); }
  } else { col=bg; ink=cover>0.?.9:0.; }
  bool way=N.a>.6&&N.a<.75; if(way) ink=0.;
  col=mix(col,uPal[0]*.42,clamp(ink*uInk,0.,1.));
  if(uNight>0.&&uMono<.5){ /* light hangs in the air round everything that shines */
    vec2 sz=vec2(textureSize(uC,0)); float b0=log2(max(1.,uFull.y/1000.)), g=0.; vec3 gc=vec3(0.); for(int i=0;i<4;i++){ float L=b0+2.2+float(i)*1.15; vec2 j=vec2(h1(uint(gl_FragCoord.x)+hsh(uint(gl_FragCoord.y)+uint(i)),1u),h1(uint(gl_FragCoord.x)+hsh(uint(gl_FragCoord.y)+uint(i)),2u))-.5; vec4 t=textureLod(uC,(gl_FragCoord.xy+j*exp2(L)*.9)/sz,L); g+=t.a*(.9+float(i)*.35); gc+=t.rgb*t.a; }
    col+=mix(vec3(1.,.62,.28),gc/max(g,1e-3),.35)*(1.-exp(-g*.75))*.62*uNight; }
  if(uSea>0.){ /* sunbeams, bubbles and drifting specks */
    float far=geo?clamp((z-uSpan*.55)/(uFog.y>0.?6.:3.),0.,1.):1.; vec2 u=uvs+uPan*vec2(.5,.0); float x=u.x+u.y*.32, b=0.; for(int i=0;i<3;i++){ float k=5.+float(i)*4.3; b+=pow(max(0.,sin(x*k+uT2*(.13+.07*float(i))*(i==1?-1.:1.)+float(i)*2.1+sin(x*3.+uT2*.11))),5.); } col+=uSea*b*.17*smoothstep(-.55,.6,uvs.y)*(.25+.75*far)*vec3(.55,.95,.92);
    for(int L=0;L<2;L++){ float sc=L==0?9.:23.; vec2 g=(uvs+uPan*.6)*sc+vec2(0.,-uT2*(L==0?.75:.25)); ivec2 c=ivec2(floor(g)); uint s=hsh(uint(c.x+512)+hsh(uint(c.y+4096)+uint(L)*77u)); if(h1(s,1u)<(L==0?.13:.4)){ vec2 d=fract(g)-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.6-vec2(.08*sin(uT2*1.3+h1(s,4u)*30.),0.); float R=L==0?mix(.05,.17,h1(s,5u)):.05, l=length(d)/R; float v=L==0?smoothstep(.70,.95,l)*(1.-smoothstep(.95,1.08,l))+.9*(1.-smoothstep(.12,.24,length(d/R-vec2(-.4,.4)))):.45*(1.-smoothstep(.3,1.,l)); col=mix(col,vec3(.75,1.,.97),clamp(v*uSea*.7,0.,1.)); } } }
  float lum=dot(col,vec3(.299,.587,.114)); col=mix(vec3(lum),col,uSat); col=pow(max(col,0.),vec3(.74/uTone)); col=(col-.45)*uCon+.45;
  if(uMono>.5&&!way){
    float a=texelFetch(uC,q,0).a, tone; bool wet; vec2 g=uvs+uPan;
    if(geo){ wet=a>.94; float s=0.; for(int y=-1;y<1;y++)for(int x=-1;x<1;x++) s+=texelFetch(uA,clamp(q+ivec2(x,y),ivec2(0),textureSize(uA,0)-1),0).r; tone=a/.88*pow(s*.25,uAO*.9); float hz=uFog.y>0.?1.-exp(-pow(max(0.,z-uFog.x)/uFog.y,1.5)):0.; tone=mix(tone,uNight>.5?.0:1.,hz*uFog.z*.92); ink=min(ink*1.25,1.); }
    else { float v0=dot(uVoid,vec3(.3,.59,.11)); tone=clamp(.93-abs(bgl-v0)*mix(1.5,.8,smoothstep(.3,.7,v0)),.45,1.); tone=mix(tone,clamp((bgl-v0)*1.6,0.,.7),uNight); if(uSea>0.) tone=min(tone,.80); wet=uBleed>0.&&vn2(g*2.6+uT2*.03)*.66+vn2(g*7.)*.24+vn2(g*31.)*.10<mix(.14,.90,uBleed); }
    if(!wet){ float u=1000./uFull.y; vec2 c=fc*u; float wob=1.4*sin(c.x*.021+c.y*.013), h1a=abs(fract((c.x+c.y+wob)/5.6)-.5)*2., h2a=abs(fract((c.x-c.y*1.15+wob)/6.3)-.5)*2.;
      float d=smoothstep(-.16,.16,(.74-tone)*1.45-(h1a)), e=smoothstep(-.16,.16,(.44-tone)*2.0-(h2a)); d=max(max(d,e),1.-smoothstep(.06,.15,tone)); d=max(d,clamp(ink*uInk,0.,1.)); vec3 paper=mix(vec3(.955,.94,.90),vec3(.90,.92,.96),uNight); col=mix(paper,vec3(.055,.05,.065),clamp(d,0.,1.)); }
  }
  vec2 vv=(fc-uFull*.5)/uFull*2.; col*=1.-uVig*.42*smoothstep(.5,1.9,dot(vv,vv));
  col+=(h1(uint(fc.x)+hsh(uint(fc.y)),3u)-.5)*uGrain*.16;
  if(way&&uIn.z>0.){ vec2 u=(((uIn.z==1.?gl_FragCoord.xy+floor(uOff+.5):fc)-uFull*.5)/uFull.y-uIn.xy)/uIn.z*vec2(uFull.y/uFull.x,1.)+.5; col=textureGrad(uP,u,vec2(1./uFull.x/uIn.z,0.),vec2(0.,1./uFull.y/uIn.z)).rgb; }      // another one inside the pupil
  o=vec4(clamp(col,0.,1.),1.);
}`;
const SHOW = HEAD + `uniform sampler2D uC; uniform float uN; out vec4 o; void main(){ o=vec4(texelFetch(uC,ivec2(gl_FragCoord.xy),0).rgb/uN,1.); }`;
const SHOWS = HEAD + `uniform sampler2D uC; uniform float uN; uniform vec2 uRes; uniform vec4 uLens, uWin; uniform float uAsp, uThru; out vec4 o;
/* what the finished picture is looked at through. u: from the middle, in heights */
vec3 see(vec2 u){ vec2 q=u/vec2(uAsp,1.)+.5; q=1.-abs(1.-mod(q,2.)); return texture(uC,q).rgb/uN; }
/* the same where the picture is seen k times smaller: k says how wide to look */
vec3 wide(vec2 u,float k){ if(k<1.4) return see(u); vec3 c=vec3(0); float s=k/uWin.w; for(int i=0;i<9;i++) c+=see(u+(vec2(i%3,i/3)-1.)*s*.36); return c/9.; }
/* the picture hangs in a frame inside itself, and we fall towards it */
vec3 framed(vec2 u){
  const float f=.34; vec2 h=vec2(uAsp,1.)*.5, C=vec2(uAsp*.29,.28), F=C/(1.-f); float s=fract(uLens.z), k=pow(f,s); u=F+(u-F)*k;
  for(int i=0;i<9;i++){ vec2 d=abs(u-C)-h*f; float e=max(d.x,d.y), w=.020;
    if(e>w) { vec3 c=wide(u,k); return c*mix(.55,1.,smoothstep(w,w+.03,e)); }
    if(e>0.){ float t=e/w, side=d.x>d.y?sign(u.x-C.x):-sign(u.y-C.y); vec3 g=mix(vec3(.55,.33,.10),vec3(1.,.80,.40),.5+.5*sin(t*9.4)*-side*.8); g*=.75+.25*step(.12,t)*step(t,.88); return g; }
    u=(u-C)/f; k/=f; }
  return see(u); }
/* folded in half again and again, and turned a little each time */
vec3 folded(vec2 u){ float k=.8, a=uLens.z; u*=.8; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); int n=int(uLens.y); for(int i=0;i<n;i++){ u=abs(m*u)-vec2(.21,.13); u*=1.32; k*=1.32; } return wide(m*u,k); }
vec3 lens(vec2 u){
  if(uLens.x>3.5) return folded(u); if(uLens.x>2.5) return framed(u);
  if(uLens.x<.5) return see(u);
  if(uLens.x<1.5){ float n=max(2.,uLens.y), w=3.14159265/n, r=length(u), a=atan(u.y,u.x)+uLens.z; a=mod(a,2.*w); a=abs(a-w); a+=uLens.z*.37; return see(vec2(cos(a),sin(a))*r*.92); }
  /* a picture that winds into itself: a band of it, repeated on a spiral */
  float r1=.17, r2=1.02, L=log(r2/r1), tw=uLens.y; vec2 z=vec2(log(max(length(u),1e-5)),atan(u.y,u.x)); float k=tw*L/6.2831853; vec2 q=vec2(z.x+z.y*k,z.y-z.x*k)/(1.+k*k); q.x=(z.x-log(r1))+z.y*k; q.y=z.y;
  float x=q.x-uLens.z*L*.35, m=mod(x,L), e=.22*L; float ro=uLens.w; vec3 a=see(exp(m+log(r1))*vec2(cos(q.y+ro),sin(q.y+ro))*.62), b=see(exp(m-L+log(r1))*vec2(cos(q.y+ro),sin(q.y+ro))*.62);
  return m>L-e?mix(a,b,smoothstep(L-e,L,m)):a; }
void main(){ vec2 f=gl_FragCoord.xy+uWin.xy, R=uWin.zw; if(uLens.x<.5){ o=vec4(texture(uC,f/R).rgb/uN,1.); return; }
  vec3 c=vec3(0); for(int i=0;i<4;i++){ vec2 j=(vec2(i%2,i/2)-.5)*.5; vec2 u=(f+j-R*.5)/R.y; c+=uThru<1.?mix(see(u),lens(u),uThru):lens(u); } o=vec4(c*.25,1.); }`;

const mmul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const look = (e, f, X, Y) => new Float32Array([X[0], Y[0], -f[0], 0, X[1], Y[1], -f[1], 0, X[2], Y[2], -f[2], 0, -dot(X, e), -dot(Y, e), dot(f, e), 1]);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

/* lean: a phone. Smaller buffers for big pictures, so that they fit beside everything else on the card */
export function createRenderer(gl, lean) {
  const f16 = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) { const e = gl.getShaderInfoLog(o); throw new Error('Shader: ' + e); } return o; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Link: ' + gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const pS = prog(VS, FS), pD = prog(VS, HEAD + 'void main(){}'), pA = prog(VQ, AO), pF = prog(VQ, FIN), pP = prog(VQ, SHOW), pQ = prog(VQ, SHOWS);
  const quad = gl.createVertexArray(), qb = gl.createBuffer(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tri = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  const atl = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atl); let woven = false; const layers = buildAtlasLayers(), lv = Math.log2(ATLAS_CELL) + 1;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.RGBA8, ATLAS_CELL, ATLAS_CELL, layers.length + 2 * FRACTILES.length);
  layers.forEach((l, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, ATLAS_CELL, ATLAS_CELL, 1, gl.RGBA, gl.UNSIGNED_BYTE, l.data));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

  /* the fractal tiles come a moment later; until then everything wears the others */
  const weave = L => { if (woven || gl.isContextLost()) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, atl); L.forEach((l, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layers.length + i, ATLAS_CELL, ATLAS_CELL, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(l.data.buffer))); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); woven = true; };
  if (tilesNow()) weave(tilesNow()); const tiles = drawTiles(ATLAS_CELL).then(weave);

  const tex = (w, h, i, f, t, lin) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); const m = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
  const fbo = (c, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); c.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers(c.length ? c.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; };
  let SM = 0, sT, sF;
  function shadowSize(n) { if (n === SM) return; if (sT) { gl.deleteTexture(sT); gl.deleteFramebuffer(sF); } SM = n; sT = tex(n, n, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); sF = fbo([], sT); }
  function targets(w, h) {
    const c = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), n = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), d = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT), a = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
    const g = f16 ? tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true) : tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true);
    const T = { w, h, c, n, d, a, g, fg: fbo([c, n], d), fa: fbo([a]), fs: fbo([g]) }; T.free = () => { [c, n, d, a, g].forEach(t => gl.deleteTexture(t)); [T.fg, T.fa, T.fs].forEach(f => gl.deleteFramebuffer(f)); }; return T;
  }

  /* geometry. A part's mesh is on the card once; every world has its own list of where the parts are */
  const buffers = m => { const b = gl.createBuffer(), i = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); return { b, i, n: m.i.length }; };
  const vao = (g, inst) => {
    const v = gl.createVertexArray(), k = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i);
    gl.bindBuffer(gl.ARRAY_BUFFER, k); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW); for (let j = 0; j < 5; j++) { gl.enableVertexAttribArray(4 + j); gl.vertexAttribPointer(4 + j, 4, gl.FLOAT, false, 80, j * 16); gl.vertexAttribDivisor(4 + j, 1); }
    gl.bindVertexArray(null); return { v, k, b: g.b, n: g.n, count: inst.length / 20 };
  };
  /* plainer copies of a mesh for when it is small on the picture: corners that fall into one box become one */
  function plainer(m, r, steps = lean ? [34, 20, 10, 5] : [20, 10, 5]) {
    if (m.i.length < 240) return []; const V = m.v, out = []; for (const c of steps) {
      const h = r * 2 / c, at = new Map(), rep = new Uint32Array(V.length / 9); for (let i = 0; i < rep.length; i++) { const o = i * 9, n = [V[o + 3], V[o + 4], V[o + 5]], a = n.map(Math.abs), k = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2, key = (Math.round(V[o] / h) + 40) + (Math.round(V[o + 1] / h) + 40) * 128 + (Math.round(V[o + 2] / h) + 40) * 16384 + (k * 2 + (n[k] > 0 ? 1 : 0)) * 2097152 + V[o + 8] * 16777216; let q = at.get(key); if (q === undefined) at.set(key, q = i); rep[i] = q; }
      const place = new Map(), spot = new Uint32Array(rep.length); for (let i = 0; i < rep.length; i++) { const o = i * 9, key = (Math.round(V[o] / h) + 40) + (Math.round(V[o + 1] / h) + 40) * 128 + (Math.round(V[o + 2] / h) + 40) * 16384; let q = place.get(key); if (q === undefined) place.set(key, q = i); spot[i] = q; }
      const I = [], had = new Set(); for (let i = 0; i < m.i.length; i += 3) { const [a, b, d] = [m.i[i], m.i[i + 1], m.i[i + 2]], s = [spot[a], spot[b], spot[d]]; if (s[0] === s[1] || s[1] === s[2] || s[0] === s[2]) continue; const id = s.sort((x, y) => x - y).join(); if (had.has(id)) continue; had.add(id); I.push(rep[a], rep[b], rep[d]); }
      if (I.length > m.i.length * .8) continue; const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW); out.push({ i: b, n: I.length, c });
    } return out;
  }
  const lib = {}; let tris = 0, solo = null, drawn = 0, tally = null;
  const one = (seed, fam, group) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, seed, fam, 1, group, 0, 0, 0, 0]);
  function setParts(P) { for (const k in P) { lib[k] = buffers(P[k]); lib[k].r = P[k].v.reduce((m, v, i) => i % 9 < 3 ? Math.max(m, Math.abs(v)) : m, 0); lib[k].less = plainer(P[k], lib[k].r); } }
  /* a grown object on the card. far: a plainer form for when it is a long way off */
  const hostFar = lean ? 7 : 13, bakedFar = lean ? 7 : 24;
  function upload(host, g, seed, far) {
    const own = [], W = { draws: [], rings: g.rings, g, posed: '', armed: '0|0', eyeKey: '' };
    const mine = (m, i, kind, o) => { const q = buffers(m), d = Object.assign(vao(q, i), { kind, own: 1 }, o); own.push(() => { gl.deleteVertexArray(d.v); [q.b, q.i, d.k].forEach(x => gl.deleteBuffer(x)); }); W.draws.push(d); return d; };
    if (host) { W.form = mine(host.mesh, one(seed % 60000, 1, 0), 'host', far ? { max: hostFar } : null); if (far) mine(far, one(seed % 60000, 1, 0), 'host', { min: hostFar }); }
    if (g.baked.i.length) mine(g.baked, one(seed % 50000, 0, 0), 'baked', g.keep || !far ? { max: 1e9 } : { max: bakedFar }); if (far && !g.keep && g.baked.i.length) { const p = plainer(g.baked, 2.6, [36])[0]; if (p) { const d = mine({ v: g.baked.v, i: new Uint32Array(0) }, one(seed % 50000, 0, 0), 'baked', { min: bakedFar, n: p.n }); gl.bindVertexArray(d.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.i); gl.bindVertexArray(null); own.push(() => gl.deleteBuffer(p.i)); } } if (g.coils) W.arms = mine(g.coils, one((seed * 3 + 11) % 50000, 0, 0), 'baked', { max: 34 });
    g.rings.forEach((r, i) => mine(r.mesh, one((seed + i * 97) % 50000, 2, i + 1), 'baked', { max: 60 }));
    const alive = new Set(g.actors ? g.pose(0, 0) : []); alive.add('eyeball');
    for (const q of g.parts) {
      /* big ones first, so that from afar only the start of the list is drawn. Whoever moves keeps their place */
      const d = q.data, n = q.n, size = i => Math.hypot(d[i * 20], d[i * 20 + 4], d[i * 20 + 8]) + Math.hypot(d[i * 20 + 1], d[i * 20 + 5], d[i * 20 + 9]) + Math.hypot(d[i * 20 + 2], d[i * 20 + 6], d[i * 20 + 10]);
      let a = d, sizes = null; if (!alive.has(q.name)) { const o = Array.from({ length: n }, (_, i) => [size(i) / 3 * lib[q.name].r, i]).sort((x, y) => y[0] - x[0]); a = new Float32Array(d.length); o.forEach(([, i], k) => a.set(d.subarray(i * 20, i * 20 + 20), k * 20)); sizes = Float32Array.from(o, x => x[0]); }
      const e = Object.assign(vao(lib[q.name], a), { kind: 'part', name: q.name, sizes, i: lib[q.name].i, less: lib[q.name].less, flesh: sizes ? 0 : n ? size(0) / 3 * lib[q.name].r : 0 }); own.push(() => { gl.deleteVertexArray(e.v); gl.deleteBuffer(e.k); }); W.draws.push(e);
    }
    W.tris = W.draws.reduce((t, d) => t + (d.min ? 0 : d.n / 3 * d.count), 0); W.free = () => own.forEach(f => f());
    /* the eyes, as they rest */
    const ey = g.parts.find(q => q.name === 'eyeball'); W.eyes = ey ? { rest: ey.data.slice(), data: ey.data, vao: W.draws.find(d => d.name === 'eyeball'), wide: g.eyeWide || [] } : null;
    return W;
  }
  /* a second shape for the form itself: aM is the way there */
  function morphTo(W, delta) { const d = W.form, k = gl.createBuffer(); gl.bindVertexArray(d.v); gl.bindBuffer(gl.ARRAY_BUFFER, k); gl.bufferData(gl.ARRAY_BUFFER, delta, gl.STATIC_DRAW); gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); const f = W.free; W.free = () => { f(); gl.deleteBuffer(k); }; }
  function setWorld(host, g, seed, far) { if (solo) solo.free(); solo = upload(host, g, seed, far); tris = solo.tris; return solo; }
  /* put the figures where they are at this moment */
  function people(W, t, share, reach) {
    const g = W.g, k2 = reach > 0 && t ? t + '|' + reach : '0|0'; if (W.arms && k2 !== W.armed) { W.armed = k2; gl.bindBuffer(gl.ARRAY_BUFFER, W.arms.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.coils.update(t, reach)); }
    const key = t + '|' + share; if (!g.actors || key === W.posed) return; W.posed = key;
    for (const name of g.pose(t, share)) { gl.bindBuffer(gl.ARRAY_BUFFER, W.draws.find(d => d.name === name).k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.parts.find(q => q.name === name).data); }
  }
  /* eyes turn to `to` (in the object's own space), as far as their sockets let them, and blink */
  function gaze(W, to, amt, t, shy) {
    const e = W.eyes; if (!e) return; const key = [amt, t, ...(to || [])].map(v => +(+v).toFixed(3)).join(); if (key === W.eyeKey) return; W.eyeKey = key; const D = e.data, Q = e.rest;
    for (let i = 0; i < D.length; i += 20) {
      const col = c => [Q[i + c], Q[i + 4 + c], Q[i + 8 + c]], Y0 = col(1), s = Math.hypot(...Y0), Y = norm(Y0), c = [Q[i + 3], Q[i + 7], Q[i + 11]], wide = e.wide[i / 20] || .42; let y = Y, open = 1;
      if (to && amt > 0) { const d = norm(sub(to, c)), a = Math.acos(Math.max(-1, Math.min(1, dot(d, Y)))), b = Math.min(a, wide) * amt; if (a > 1e-3) { const o = norm(mad(d, Y, -dot(d, Y))); y = norm(mad(mul3(Y, Math.cos(b)), o, Math.sin(b))); } }
      const sd = Q[i + 12] * .618 % 1; if (t > 0) { const p = (t * (.16 + .1 * sd) + sd * 7) % 1; open = 1 - Math.max(0, 1 - Math.abs(p - .5) / .022); if (wide > .8) { const lid = Math.max(0, Math.min(1, 1.6 + 2.4 * Math.sin(t * .35 + sd * 40))); open = Math.min(open, lid); if (shy && to) { const d = norm(sub(to, c)); open = Math.min(open, dot(d, Y) > .985 ? .05 : 1); } } }
      const W0 = norm(col(2)), w = norm(mad(W0, y, -dot(W0, y))), x = cross(y, w); [x, y, w].forEach((v, k) => { D[i + k] = v[0] * s; D[i + 4 + k] = v[1] * s; D[i + 8 + k] = v[2] * s; }); D[i + 18] = open;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, e.vao.k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
  }
  /* px: how many pixels one unit covers at distance 1. near: distance to the eye */
  let plain1 = lean ? 1.7 : 1;            // how soon the plainer copies step in: a phone's pixels are small
  const drawItem = (P, it, px, shadow, small) => {
    const L = it.scale || 1, D = it.dist ? lean ? Math.max(1.1 * L, it.dist) : it.dist : it.lod || 0, thin = it.even || it.lod ? 0 : D, see = it.see == null ? it.dist || 0 : it.see;          // even: no thinner with distance than its size on the picture asks for
    for (const d of it.W.draws) {
      if (see > (d.max || 1e9) * L || d.min && see < d.min * L) continue; let n = d.count;
      if (it.hide && d.kind !== 'host') continue;
      if (D > 0) { const lim = small * (lean && it.dist ? plain1 * plain1 / 2.9 : 1) * (shadow ? 2 : 1 + thin / 9) * D / px / L; if (d.sizes) { if (d.sizes[0] < lim * (shadow ? 2 : 1 + thin / 12)) continue; let a = 0, b = n; while (a < b) { const m = a + b >> 1; d.sizes[m] >= lim ? a = m + 1 : b = m; } n = a; } else if (d.kind === 'part' && d.flesh < lim) continue; }
      if (!n) continue; let m = d.n; if (d.less) { const s = D <= 0 ? 1e9 : (d.sizes ? d.sizes[lean && n < 24 ? 0 : Math.min(n - 1, n >> 3)] : d.flesh) * L * px / D * 2; let I = d.i; for (const q of d.less) if (s / q.c < (shadow ? 7 : d.sizes ? 2.1 * plain1 * (lean && it.dist ? 1.3 : 1) : lean ? 3.6 : 3)) { I = q.i; m = q.n; } gl.bindVertexArray(d.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, I); }
      if (P.u.uOwn) gl.uniform1i(P.u.uOwn, d.kind === 'host' ? 1 : d.kind === 'baked' ? 2 : 0); gl.bindVertexArray(d.v); gl.drawElementsInstanced(gl.TRIANGLES, m, gl.UNSIGNED_INT, 0, n); drawn += m / 3 * n; if (tally) { const k = (d.name || d.kind) + (shadow ? ' shadow' : ''); tally[k] = (tally[k] || 0) + m / 3 * n / 1e6; }
    }
  };
  const groupMats = (rings, t) => { const o = new Float32Array(96); for (let i = 0; i < 6; i++) { const r = rings[i - 1], a = r ? t * r.rate : 0, k = r ? r.axis : [0, 1, 0], c0 = r ? r.c : [0, 0, 0], c = Math.cos(a), s = Math.sin(a), m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => { const x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(j => v[j] * c + x[j] * s + k[j] * d); }); const h = [0, 1, 2].map(j => c0[j] - (m[0][j] * c0[0] + m[1][j] * c0[1] + m[2][j] * c0[2])); o.set([...m[0], 0, ...m[1], 0, ...m[2], 0, ...h, 1], i * 16); } return o; };
  const uni = (P, o) => { for (const k in o) { const l = P.u[k], v = o[k]; if (l == null) continue; if (typeof v === 'number') gl.uniform1f(l, v); else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else gl.uniform4fv(l, v); } };
  const bind = (P, name, unit, t, arr) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(arr ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); gl.uniform1i(P.u[name], unit); };

  let shKey = '', shOf = null, shAge = 0, shVP = null, last = null;
  let pal = null, palF = new Float32Array(60);
  /* one jittered frame into T, added to what is already gathered.
     win = the part of the full picture that T covers */
  function frame(T, n, S, cam, time, win) {
    const nj = win.j == null ? n : win.j;                              // which of the small shifts this frame gets
    if (S.pal !== pal) { pal = S.pal; palF = new Float32Array(pal.cols.flatMap(rgb)); }
    const scene = cam.scene || { items: [{ W: solo, M: EYE }] }, items = scene.items, bend = scene.bend || [0, 0], hl = scene.hall, city = !!scene.far, morph = scene.morph || 0, grown = scene.grown == null ? 1 : scene.grown;
    const seen = new Set(); for (const it of items) if (!seen.has(it.W)) { seen.add(it.W); if (!it.dist || it.dist < 22) people(it.W, time, S.movers, S.coilMove); }
    if (cam.look !== undefined) for (const W of seen) { const it = items.filter(q => q.W === W).reduce((a, b) => (b.dist || 0) < (a.dist || 0) ? b : a); if ((it.dist || 0) < 20) gaze(W, it.inv ? it.inv(cam.look || cam.eye) : cam.look || cam.eye, cam.look === null ? 0 : S.gaze == null ? 0 : S.gaze, S.gaze > 0 && cam.look !== null ? time : 0, cam.shy); }
    const W = win.W, H = win.H, night = S.night || 0, sea = S.water || 0, voidc = rgb(S.voidc || pal.void).map((v, i) => v + ([.020, .028, .070][i] - v) * night * .8), glow = rgb(pal.glow), jx = halton(nj + 1, 2) - .5, jy = halton(nj + 1, 3) - .5;
    const f = norm(sub(cam.at, cam.eye)), X = norm(cross(f, cam.up || [0, 1, 0])), Y = cross(X, f), d = cam.dist, near = scene.near || Math.max(.04, d - 3.3), far = scene.far || d + 4.2, tn = Math.tan(cam.fov * Math.PI / 360);
    /* the window as an off-centre frustum */
    const sx = W / H * tn, x0 = (win.x / W * 2 - 1) * sx, x1 = ((win.x + T.w) / W * 2 - 1) * sx, y0 = (win.y / H * 2 - 1) * tn, y1 = ((win.y + T.h) / H * 2 - 1) * tn;
    const ox = jx * (x1 - x0) / T.w, oy = jy * (y1 - y0) / T.h, l = x0 + ox, r = x1 + ox, b = y0 + oy, t = y1 + oy;
    const Pm = new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);
    const Vm = look(cam.eye, f, X, Y), VP = mmul(Pm, Vm), past = new Float32Array(160), smear = cam.past ? 1 : 0, rate = S.ringMove == null ? 1 : S.ringMove;
    if (smear) cam.past.forEach((c, i) => { const f = norm(sub(c.at, c.eye)), X = norm(cross(f, c.up || [0, 1, 0])); past.set(mmul(Pm, look(c.eye, f, X, cross(X, f))), i * 16); });
    /* on a phone one object, too, is drawn no finer than its pixels show */
    if (lean && !city) for (const it of items) if (!it.dist) it.lod = Math.max(.3, d - 1.3) ;
    const mats = new Map(); for (const W of seen) mats.set(W, groupMats(W.rings, time * rate));
    /* the sun wanders a little from frame to frame: a soft shadow once gathered */
    const az = S.sunA * Math.PI / 180 + (S.sunCam && !city ? cam.yaw : 0), el = S.sunE * Math.PI / 180; let sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
    const s1 = perp(sun), s2 = cross(sun, s1), ra = halton(nj + 1, 5) * TAU, rr = Math.sqrt(halton(nj + 1, 7)) * S.soft * .09, sj = norm(mad(mad(sun, s1, Math.cos(ra) * rr), s2, Math.sin(ra) * rr));
    const sX = perp(sj), sY = cross(sX, mul3(sj, -1)), sh = scene.shadow || [0, 0, 0, 2.75], R = sh[3], depth = R * 2.91, sV = look(mad(sh, sj, R * 1.82), mul3(sj, -1), sX, cross(sX, mul3(sj, -1))), sP = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / depth, 0, 0, 0, -(R * .364 * 2 + depth) / depth, 1]), SVP = mmul(sP, sV);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    const common = P => { gl.uniform3fv(P.u.uPal, palF); uni(P, { uPoly: S.poly, uFrac: woven ? S.fracpat || 0 : 0 }); };
    const px = (cam.pxH || H) / (2 * tn), warp = [S.melt || 0, (S.breathe || 0) + (cam.beat || 0) * .9, time];
    const each = (P, list, small) => { uni(P, { uSea: sea, uT: time, uWarp: warp, uGrow: grown, uMorph: morph, uBend: P === pD ? [0, 0] : bend, uHall: hl ? [hl.twist, hl.mid, hl.amp, 1] : [0, 0, 0, 0], uWind: hl ? [hl.px, hl.py] : [0, 0] }); let G = null; for (const it of list) { if (it.W !== G) { G = it.W; gl.uniformMatrix4fv(P.u.uG, false, mats.get(G)); } gl.uniformMatrix4fv(P.u.uM, false, it.M); if (P.u.uTint) gl.uniform1ui(P.u.uTint, it.tint || 0); if (P.u.uGate) gl.uniform1f(P.u.uGate, it.gate || 0); drawItem(P, it, px, P === pD, small); } }; drawn = 0;
    /* shadow. A phone keeps it for three frames, as long as nothing but time and the camera has moved */
    const sk = lean && !city && !scene.near && !morph && grown === 1 ? [T.w, T.h, SM, S.sunA, S.sunE, S.sunCam ? cam.yaw : 0, S.soft, Math.round(S.melt * 9), Math.round(S.breathe * 9), sea, S.ringMove, S.movers, items.length].join() : ''; if (!sk || sk !== shKey || shOf !== items[0].W || ++shAge > 2) {
    shKey = sk; shOf = items[0].W; shAge = 0; shVP = SVP; gl.bindFramebuffer(gl.FRAMEBUFFER, sF); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(pD.p); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.uniformMatrix4fv(pD.u.uVP, false, SVP); gl.uniform1i(pD.u.uPass, 0); each(pD, grown < .6 ? items.map(q => ({ ...q, hide: true })) : city ? items.filter(q => q.sun).map(q => ({ ...q, see: q.dist, dist: q.even ? q.dist * 1.5 : Math.max(q.dist * 1.5, 5) })) : items, lean ? city ? 6 : 1.2 : 3.2); gl.disable(gl.POLYGON_OFFSET_FILL); }
    /* scene */
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fg); gl.viewport(0, 0, T.w, T.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(pS.p); common(pS); bind(pS, 'uAtl', 0, atl, true); bind(pS, 'uShd', 1, sT);
    gl.uniformMatrix4fv(pS.u.uVP, false, VP); gl.uniformMatrix4fv(pS.u.uSVP, false, shVP); gl.uniformMatrix3fv(pS.u.uVR, false, new Float32Array([X[0], Y[0], -f[0], X[1], Y[1], -f[1], X[2], Y[2], -f[2]])); gl.uniform1i(pS.u.uPass, 1); uni(pS, { uSmear: [1 - (win.y + T.h / 2) / H, -.5 * T.h / H, smear] }); if (smear) gl.uniformMatrix4fv(pS.u.uPast, false, past);
    const shade = rgb(pal.cols[0]).map(v => (.50 + v * .55) * (city ? 1.32 : 1));
    uni(pS, { uLamp: scene.lamps || [0, 1, 0, 0], uLampX: scene.shift || 0, uT: time, uTile: S.tile, uEye: cam.eye, uSun: sun, uShade: shade, uGlowC: glow, uFlat: S.flat, uSheen: S.sheen, uRelief: S.relief, uPatch: S.patch, uHostTile: S.hostTile, uKey: S.key, uLive: S.living || 0, uLiveT: time + (cam.beatT || 0), uShB: R / 2.75, uPort: cam.port || [0, 0, 0, 0], uClip: cam.clip || [0, 0, 0, -99], uStreet: scene.street || [0, 0, 0, 0], uAt: scene.at || [0, 0], uNight: night, uSeaF: sea, uMono: S.mono ? 1 : 0, uBleed: S.bleed || 0, uT2: time }); each(pS, items, city ? S.fine || 1.6 : lean ? .7 : 0);
    if (night && !S.mono) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.generateMipmap(gl.TEXTURE_2D); T.mip = true; } else if (T.mip) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); T.mip = false; }
    /* contact shadow */
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fa); gl.useProgram(pA.p); bind(pA, 'uD', 0, T.d); bind(pA, 'uN', 1, T.n);
    uni(pA, { uProj: [(r - l) / 2, (t - b) / 2, (r + l) / 2, (t + b) / 2], uNF: [near, far], uR: city ? .12 : .085, uRot: nj * .6180339 % 1 }); tri();
    /* finish, added to the pile */
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fs); if (n === 0 || !f16) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } else { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    gl.useProgram(pF.p); common(pF); bind(pF, 'uAtl', 0, atl, true); bind(pF, 'uC', 1, T.c); bind(pF, 'uD', 2, T.d); bind(pF, 'uN', 3, T.n); bind(pF, 'uA', 4, T.a); bind(pF, 'uP', 5, cam.inner ? cam.inner.tex : T.c);
    const yr = Math.atan2(X[1], Y[1]);
    const q = sub([0, .12, 0], cam.eye), qz = dot(q, f), cx = city ? 0 : dot(q, X) / qz / tn / 2, cyy = city ? 0 : dot(q, Y) / qz / tn / 2;
    uni(pF, { uNF: [near, far], uFull: [W, H], uOff: [win.x + jx, win.y + jy], uCen: [cx, cyy], uZoom: 1.95 / (Math.max(.3, qz) * tn * 2), uVoid: voidc, uGlow: glow, uInk: S.ink, uInkW: Math.max(1, S.inkW * H / 1000), uAO: S.ao * (city ? .7 : 1), uSat: S.sat, uCon: S.con, uVig: S.vig, uBgAmt: S.bgAmt, uHalo: city ? 0 : S.halo, uGrain: S.grain, uHaze: S.haze, uSpan: d, uTone: S.tone, uSides: S.sides || 0, uFog: scene.fog || [0, 0, 0, 0], uIn: cam.inner ? cam.inner.at : [0, 0, 0, 0], uPan: cam.pan || [0, 0], uTurn: cam.up ? [Math.cos(yr), Math.sin(yr)] : [1, 0], uSd: S.seed % 97, uNight: night, uSea: sea, uMono: S.mono ? 1 : 0, uBleed: S.bleed || 0, uT2: time, uAir: sea ? [...[.030, .200, .245].map((v, i) => v * (1 - night * .72) + voidc[i] * .12), Math.max(sea, night)] : night ? [...[.055, .070, .135].map((v, i) => v + voidc[i] * .3), night] : [0, 0, 0, 0] });
    gl.uniform1i(pF.u.uBg, { cosmos: 0, sun: 1, print: 2, plain: 3, fractal: 4 }[S.bg]); tri(); gl.disable(gl.BLEND);
  }
  function present(T, n, w, h, target, lens) {
    const P = !lens && w === T.w && h === T.h ? pP : pQ; gl.bindFramebuffer(gl.FRAMEBUFFER, target || null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.p); bind(P, 'uC', 0, T.g); uni(P, { uN: f16 ? n : 1, uWin: [0, 0, w, h], uAsp: w / h, uLens: lens ? lens.slice(0, 4) : [0, 0, 0, 0], uThru: lens && lens[4] != null ? lens[4] : 1 }); tri();
  }
  /* until the card has caught up. Without this a long job piles up faster than a phone can draw it, and the browser takes the card away */
  const caughtUp = () => new Promise(ok => {
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush(); if (!s) { setTimeout(ok); return; }
    const look = () => { if (!gl.isContextLost() && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 15000) setTimeout(look, 1); else { gl.deleteSync(s); ok(); } }; setTimeout(look);
  });
  /* has the card finished what it was given? Then the next frame shows what the hand does now, not what it did a while ago */
  const mark = () => { if (last) gl.deleteSync(last.s); const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); last = s && { s, t: performance.now() }; };
  const idle = () => { if (!last) return true; if (gl.clientWaitSync(last.s, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - last.t < 2000) return false; gl.deleteSync(last.s); last = null; return true; };
  const noRoom = () => { if (gl.isContextLost()) throw new Error('The graphics card ran out of room. Try a smaller size.'); };
  /* any size, in tiles, so big exports do not need big buffers */
  async function still(W, H, S, cam, time, samples, onStep, lens) {
    const cv = await plain(W, H, S, cam, time, samples, onStep); if (!lens) return cv;
    /* the lens looks at the whole picture, so that has to be finished first */
    const src = gl.createTexture(), t = lean ? 1024 : 2048, o = tex(t, t, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), oF = fbo([o]), px = new Uint8Array(t * t * 4), cx = cv.getContext('2d');
    try {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
      for (let y = 0; y < H; y += t) for (let x = 0; x < W; x += t) {
        const w = Math.min(t, W - x), h = Math.min(t, H - y); gl.bindFramebuffer(gl.FRAMEBUFFER, oF); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(pQ.p); bind(pQ, 'uC', 0, src); uni(pQ, { uN: 1, uWin: [x, y, W, H], uAsp: W / H, uLens: lens.slice(0, 4), uThru: lens[4] != null ? lens[4] : 1 }); tri();
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const im = cx.createImageData(w, h); for (let r = 0; r < h; r++) im.data.set(px.subarray((h - 1 - r) * w * 4, (h - r) * w * 4), r * w * 4); cx.putImageData(im, x, H - y - h);
      }
    } finally { gl.deleteTexture(src); gl.deleteTexture(o); gl.deleteFramebuffer(oF); } return cv;
  }
  /* a scene kept as a picture, to be seen inside something else */
  const wells = [];
  function room(k, w, h) { let q = wells[k]; if (!q || q.w !== w || q.h !== h) { if (q) { q.T.free(); gl.deleteTexture(q.tex); gl.deleteFramebuffer(q.f); } const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true); q = wells[k] = { w, h, T: targets(w, h), tex: t, f: fbo([t]) }; } return q; }
  function finishWell(q, n) { present(q.T, n, q.w, q.h, q.f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT)); return q.tex; }
  function well(k, w, h, S, cam, time, n) { const q = room(k, w, h); for (let i = 0; i < n; i++) frame(q.T, i, S, cam, time, { W: w, H: h, x: 0, y: 0 }); return finishWell(q, n); }
  /* another place, seen from where a doorway puts the camera: one frame with the shifts of frame j, or n gathered */
  function peek(k, w, h, S, cam, time, n, j) { const q = room(k, w, h); for (let i = 0; i < n; i++) frame(q.T, i, S, cam, time, { W: w, H: h, x: 0, y: 0, ...(n === 1 ? { j } : {}) }); return finishWell(q, n); }
  async function plain(W, H, S, cam, time, samples, onStep) {
    const M = S.night ? 160 : 40, full = lean ? 1400 : 1536, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true }), N = f16 ? samples : 1;
    const tw = Math.ceil(W / Math.ceil(W / full)), deep = lean ? Math.max(256, Math.floor(1.4e6 / (tw + (W > full ? 2 * M : 0))) - 2 * M) : full, th = Math.ceil(H / Math.ceil(H / deep)), T = targets(tw + (W > full ? 2 * M : 0), th + (H > deep ? 2 * M : 0)), mx = W > full ? M : 0, my = H > deep ? M : 0;
    const oT = tex(T.w, T.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), oF = fbo([oT]), px = new Uint8Array(T.w * T.h * 4);
    try {
      let k = 0, some = 1, due = 1, t0 = performance.now(); const total = Math.ceil(W / tw) * Math.ceil(H / th);
      for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) {
        for (let n = 0; n < N; n++) { frame(T, n, S, cam, time, { W, H, x: x - mx, y: y - my }); if (--due <= 0) { await caughtUp(); noRoom(); if (onStep) onStep((k + n / N) / total); const ms = performance.now() - t0; some = ms < 70 ? Math.min(6, some * 2) : ms > 160 ? Math.max(1, some >> 1) : some; due = some; t0 = performance.now(); } }
        noRoom();
        present(T, N, T.w, T.h, oF); gl.bindFramebuffer(gl.FRAMEBUFFER, oF); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.UNSIGNED_BYTE, px); k++;
        const w = Math.min(tw, W - x), h = Math.min(th, H - y), im = cx.createImageData(w, h);
        for (let r = 0; r < h; r++) im.data.set(px.subarray(((my + h - 1 - r) * T.w + mx) * 4, ((my + h - 1 - r) * T.w + mx + w) * 4), r * w * 4);
        for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; cx.putImageData(im, x, H - y - h);
      }
    } finally { T.free(); gl.deleteTexture(oT); gl.deleteFramebuffer(oF); }
    return cv;
  }
  return { tiles, get woven() { return woven; }, caughtUp, mark, idle, rough(v) { plain1 = v; }, setParts, setWorld, upload, morphTo, well, peek, shadowSize, targets, frame, present, still, f16, get solo() { return solo; }, get tris() { return tris; }, get drawn() { return drawn; }, tally(on) { const t = tally; tally = on ? {} : null; return t; } };
}
const EYE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
