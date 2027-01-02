/* render.js — solid parts, printed colour.
     shadow   depth from the key light
     scene    lit ornament + view normal + piece id, true z-buffer
     ao       contact shadow from depth and normal
     finish   ink lines from depth / normal / id edges, backdrop, grade
     gather   frames with sub-pixel jitter pile up while nothing moves, which
              gives clean edges and a soft shadow for free */
import { SKIES } from './skies.js?v=2.66.0';
import { SKIES2, FAR } from './skies2.js?v=2.66.0';
import { CURLS } from './curls.js?v=2.66.0';
import { LIES, LEAF, FALLS, FLAKE, AIR } from './weather.js?v=2.66.0';
import { buildAtlasLayers, ATLAS_CELL } from './atlas.js?v=2.66.0';
import { FRACTILES, drawTiles, tilesNow } from './fractiles.js?v=2.66.0';
import { rgb } from './palette.js?v=2.66.0';
import { norm, cross, dot, sub, perp, mad } from './vec.js?v=2.66.0';
import { DANCERS } from './people.js?v=2.66.0';
import { RED, CYAN } from './stereo.js?v=2.66.0';
import { rollers, ROUND } from './rolling.js?v=2.66.0';
import { through } from './place.js?v=2.66.0';
import { BREAK_V, BREAK_F } from './breaks.js?v=2.66.0';
import { rockets, framed, sparksOf, SHOT_V, SHOT_F, STEPS as SHOTSTEPS } from './fireworks.js?v=2.66.0';
import { FLAME_V, FLAME_F, SPARKS, ROWS, flameMesh, firesIn, lampsIn, ringOf, beaconOn } from './flames.js?v=2.66.0';
import { FIRE_V, FIRE_F, fires, firesOf, throat, WAY, ASIDE } from './fire.js?v=2.66.0';
import { GLITCH_V, GLITCH_F, GLITCH_D, GLITCH_P } from './glitchy.js?v=2.66.0';
import { RIB_V, RIB_F, STRIPS, plan as ribbonPlan, lightsOf } from './ribbons.js?v=2.66.0';
import { matterOf, oneOf, surfaceOf, finishOf } from './matter.js?v=2.66.0';

const TAU = Math.PI * 2, UNCUT = []; export const dressedV = k => k & 8 ? VS.replace(HEAD, HEAD + '#define GLITCH\n') : VS;
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
`;
export const COMMON = `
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
  /* the limits are soft, because a palette may be on its way to another one */
  c.ivory=mix(c.ivory,mix(uPal[5+int(h1(s,9u)*6.)],c.ivory,.1),smoothstep(.705,.735,l));
  c.gold=mix(mix(c.ivory,c.deep*1.35,smoothstep(.485,.515,l)),c.gold,smoothstep(.265,.295,distance(c.mid,c.gold)));
  c.a1=mix(c.a2,c.a1,smoothstep(.205,.235,distance(c.mid,c.a1)));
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
/* a light value in the colors of the palette, from its darkest to its lightest */
vec3 ramp(float l){ float x=clamp(l,0.,1.)*6.; int L[8]=int[8](0,2,5,8,15,13,11,12), i=int(x); return mix(uPal[L[i]],uPal[L[i+1]],smoothstep(0.,1.,x-float(i))); }
/* the fractal tiles stand behind the 2 x 32 others: 64..73, and their accents 74..83. kind: 0 any, 1 a medal, 2 a cloth */
int acc(int m){ return m<32?m+32:m+10; }
int frac(int m,uint s,int kind){ if(h1(s,31u)>=uFrac) return m; float r=h1(s,33u); return 64+(kind==1?int[5](2,5,6,7,9)[int(r*5.)]:kind==2?int[6](0,1,2,3,4,8)[int(r*6.)]:int(r*10.)); }
`;
export const VS = HEAD + COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; layout(location=3) in float aZ;
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3; layout(location=8) in vec4 i4;
uniform mat4 uVP, uG[8], uM; uniform float uT, uGrow, uMorph; uniform int uPass, uOwn; uniform float uTile; uniform uint uTint; uniform vec2 uBend; uniform vec3 uWarp; uniform vec4 uHall; uniform vec2 uWind; uniform float uSea; uniform mat4 uPast[10]; uniform vec3 uSmear; uniform float uBall; uniform vec4 uRing, uEcho; uniform vec2 uRing2;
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
  /* a little planet, or with a bend the other way the inside of a hollow one. Shapes stay true and only get smaller with distance */
  if(uBall!=0.){ float r=length(p.xz), t=r*uBall*.5, l=1./(1.+t*t); a=r>1e-5?p.xz/r*2.*atan(t):vec2(0.); return vec3(p.xz*l*(1.+p.y*l*uBall),p.y*l*l*(1.-t*t)-.5*uBall*r*r*l).xzy; }
  /* a hallway: it turns about its middle like a corkscrew, and wanders */
  if(uHall.w>0.){ float t=uHall.x*p.z, c=cos(t), s=sin(t), z=p.z; vec2 k=vec2(.23,.17)*z, q=vec2(p.x,p.y-uHall.y); a=vec2(t,0.); p.xy=vec2(c*q.x-s*q.y,s*q.x+c*q.y+uHall.y)+uHall.z*vec2(1.,.8)*(sin(uWind+k)-sin(uWind)-k*cos(uWind)); return p; }
  if(uBend.y>0.){ float R=1./uBend.y, q=R-p.y; p=vec3(p.x,R-q*cos(a.y),q*sin(a.y)); } if(uBend.x>0.){ float R=1./uBend.x, q=R-p.y; p=vec3(q*sin(a.x),R-q*cos(a.x),p.z); } return p; }
/* stairs that close on themselves. They are built as a flight that rises all the way round; here the climb is let out again
   on the far side, so that it always goes up where the traveller stands and still comes back to where it began */
float around(vec2 q){ bool s=abs(q.x)>=abs(q.y); float r=s?q.y/q.x:-q.x/q.y; return ((s?(q.x>0.?0.:2.):(q.y>0.?1.:3.))+.5+.5*r)*.25; }
vec3 ring(vec3 p){ float u=around(p.xz-uRing.xy), y=p.y-uRing2.x*u; p.y=y-uRing2.x*floor(y/uRing2.x+.5)+uRing.w*sin((u-uRing.z)*6.2831853)+uRing2.y; return p; }
 flat out vec3 vC[6]; flat out ivec4 vK; flat out vec3 vS;
/* figures bend here: hips, knees, shoulders and elbows, from where a point sits on the body */
void swing(inout vec3 p,inout vec3 n,float y0,float z0,float a){ float c=cos(a), s=sin(a); vec2 q=vec2(p.y-y0,p.z-z0); p.yz=vec2(y0+q.x*c+q.y*s,z0+q.y*c-q.x*s); n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s); }
/* where a foot is asked to be, and the angles of thigh and shin that bring it there: the knee always bends forward */
vec2 goal(float v){ return vec2(floor(v/4096.),mod(v,4096.))/1024.-2.; }
vec2 bent(vec2 t){
  vec2 d=vec2(t.x+.03-.50,t.y); float D=clamp(length(d),.10,.468), a0=atan(d.y,-d.x), a=a0+acos(clamp((.0531+D*D-.0578)/(.461*D),-1.,1.));
  vec2 e=D*vec2(-cos(a0),sin(a0))-.2305*vec2(-cos(a),sin(a)); return vec2(a-.065,atan(e.y,-e.x)+.062); }
void limbs(inout vec3 p,inout vec3 n,float ph,int mode){
  if(mode==1&&i4.x>0.){
    /* somebody who knows the ground: feet first, the rest of the leg follows. The arm swings against the leg on its side */
    vec2 gl=goal(i4.x), gr=goal(i4.y); bool cloth=int(aZ)==40; float ax=abs(p.x), hi=smoothstep(.62,.78,p.y), leg=1.-smoothstep(.42,.54,p.y), arm=cloth?0.:smoothstep(mix(.120,.085,hi),mix(.138,.120,hi),ax)*step(.42,p.y)*(1.-smoothstep(.80,.86,p.y));
    if(arm>0.){ swing(p,n,.64,0.,.45*arm*(1.-smoothstep(.59,.68,p.y))); swing(p,n,.80,0.,-1.25*clamp(p.x>0.?gl.y:gr.y,-.42,.42)*arm); }
    else if(cloth){ vec2 l=bent(gl), r=bent(gr); swing(p,n,.50,0.,mix(r.x,l.x,smoothstep(-.09,.09,p.x))*leg*.92); }
    else if(leg>0.){ vec2 b=bent(p.x>0.?gl:gr); float y=p.y; swing(p,n,.03,0.,-b.y*(1.-smoothstep(.045,.085,y))); swing(p,n,.27,.015,(b.y-b.x)*(1.-smoothstep(.22,.32,y))); swing(p,n,.50,0.,b.x*leg); }
    return;
  }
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
/* dancing, for anybody who stands. Two steps to a bar of the hips, one dip of the knees to every beat, and the arms as the pose
   they were made in asks for. Everybody keeps the same time, and each has a way of their own */
uniform float uDance, uShades, uGone; uniform vec3 uLight; uniform int uFolk; const float BEAT=5.76;
void tilt(inout vec3 p,inout vec3 n,vec2 o,float a){ float c=cos(a), s=sin(a); vec2 q=p.xy-o; p.xy=o+vec2(c*q.x-s*q.y,s*q.x+c*q.y); n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y); }
void dance(inout vec3 p,inout vec3 n,uint k){
  float r=h1(k,41u), r2=h1(k,42u), b=uT*BEAT+(h1(k,43u)-.5)*.4+(h1(k,44u)<.5?0.:3.14159), S=sin(b), dip=.5-.5*cos(2.*b), lo=(.016+.034*r)*dip, hop=uFolk==4&&r2<.45?.10*(1.-dip)*(1.-dip):0., up=mix(.035,.10,r2), sd=p.x<0.?-1.:1., ax=abs(p.x);
  float hi=smoothstep(.62,.78,p.y), leg=1.-smoothstep(.42,.54,p.y), arm=smoothstep(mix(.120,.085,hi),mix(.138,.120,hi),ax)*step(.42,p.y)*(1.-smoothstep(.80,.86,p.y)), high=smoothstep(.108,.155,ax)*step(.70,p.y); bool cloth=int(aZ)==40, hair=int(aZ)==65542||int(aZ)==131084;
  if(cloth){ vec2 l=bent(vec2(lo+up*max(0.,S),.5*up*max(0.,S))), q=bent(vec2(lo+up*max(0.,-S),.5*up*max(0.,-S))); swing(p,n,.50,0.,mix(q.x,l.x,smoothstep(-.09,.09,p.x))*leg*.8); }
  else if(p.y>.42&&!hair&&(uFolk==1||uFolk==5?arm:high)>0.){
    if(uFolk==1){ swing(p,n,.64,0.,(1.35+.35*S*sd)*arm*(1.-smoothstep(.59,.68,p.y))); swing(p,n,.80,0.,(.10-.42*S*sd)*arm); tilt(p,n,vec2(sd*.115,.80),sd*(.22+.16*S*sd)*arm); }
    else if(uFolk==5){ swing(p,n,.80,0.,(.25+.62*(r<.5?S*sd:cos(2.*b)*.7))*arm); tilt(p,n,vec2(sd*.115,.80),sd*(.12+.14*S*sd)*arm); }
    else if(uFolk==4) tilt(p,n,vec2(sd*.115,.80),(r<.55?.36*S:sd*(.16-.30*cos(2.*b)))*high);
    else if(p.x>0.) tilt(p,n,vec2(.115,.80),(uFolk==3?.12*S-1.75*smoothstep(-.45,.45,sin(b*.5+r*6.3)):-.30*S)*high);
  }
  else if(leg>0.&&ax<.135){ vec2 q=bent(vec2(lo+up*max(0.,S*sd),.5*up*max(0.,S*sd))); float y=p.y; swing(p,n,.03,0.,-q.y*(1.-smoothstep(.045,.085,y))); swing(p,n,.27,.015,(q.y-q.x)*(1.-smoothstep(.22,.32,y))); swing(p,n,.50,0.,q.x*leg); }
  /* hips one way, shoulders the other */
  float y=p.y, a=S*(.24*smoothstep(.08,.50,y)-.44*smoothstep(.52,.78,y)), c=cos(a), s=sin(a); p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x); n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);
  p.x+=S*(.050*smoothstep(.02,.50,y)-.034*smoothstep(.55,.80,y)+.018*smoothstep(.84,1.,y)); p.y+=hop-lo;
}
/* a shadow with a life of its own: some dance, some wave, and some go for a walk and come back. In the shadow pass (0) such a person
   throws none; pass 3 draws it as a figure that lies on the ground, pointing away from the light */
bool alive(inout vec3 p,inout vec3 n){
  if((uPass!=0&&uPass!=3)||uShades<=0.||!(uFolk>0||i4.w==1.||i4.w==3.)) return false; uint k=uint(i3.x)*7u+uTint*131u; if(h1(k,61u)>.30+.70*uShades||uGone>0.&&i3.x+1.==uGone){ if(uPass==3) p=vec3(0.); return uPass==3; } if(uPass==0){ p=vec3(0.); return true; }
  float r=h1(k,62u), w=fract(uT/(13.+9.*h1(k,63u))+h1(k,64u)), e=smoothstep(.04,.34,w)*(1.-smoothstep(.62,.94,w)), on=smoothstep(0.,.06,w)*(1.-smoothstep(.94,1.,w)), sd=p.x<0.?-1.:1.;
  if(r<.36&&uFolk>0) dance(p,n,k);
  else if(r<.62){ float ax=abs(p.x), hi=smoothstep(.62,.78,p.y), arm=smoothstep(mix(.120,.085,hi),mix(.138,.120,hi),ax)*step(.42,p.y)*(1.-smoothstep(.80,.86,p.y)); tilt(p,n,vec2(sd*.115,.80),sd*(2.25+.45*sin(uT*3.6+r*40.+sd))*arm*on); p.x+=.05*sin(uT*1.8+r*40.)*p.y*on; }
  else { limbs(p,n,uT*5.2,1); float a=(h1(k,65u)*2.-1.)*2.2, b=a+3.14159*smoothstep(.44,.52,w), c=cos(b), s=sin(b); p.xz=mix(p.xz,vec2(c*p.x+s*p.z,c*p.z-s*p.x),on); p.xz+=vec2(sin(a),cos(a))*2.4*e; }
  p*=1.+.30*on; mat3 A=mat3(uM)*mat3(uG[int(i3.w)]); vec3 l=normalize(uLight), s=vec3(dot(l,normalize(A*vec3(i0.x,i1.x,i2.x))),dot(l,normalize(A*vec3(i0.y,i1.y,i2.y))),dot(l,normalize(A*vec3(i0.z,i1.z,i2.z)))); vec2 d=-s.xz/max(length(s.xz),1e-3)*clamp(length(s.xz)/max(abs(s.y),.2),.85,1.35);
  p=vec3(p.x+d.x*p.y,.02,p.z+d.y*p.y); return true; }
${BREAK_V}
#ifdef GLITCH
${GLITCH_V}
uniform float uBehind; uniform vec3 uEye;
#endif
void main(){
  vec3 p=aP, n=aN; if(alive(p,n)){} else if(uFolk>0&&uDance>0.&&(i4.w==0.||i4.w==3.)){ uint k=uint(i3.x)*7u+uTint*131u; if(h1(k,45u)<uDance) dance(p,n,k); else if(i4.w==3.) limbs(p,n,i4.z,3); } else if(i4.w>.5) limbs(p,n,i4.w>9.5&&i4.w<13.?uT*1.9+float(uTint%997u)*1.7+i3.x:i4.z,int(i4.w+.5));
  if(uGone>0.&&uFolk>0&&i3.x+1.==uGone) p=vec3(0.);                          // is a giant just now, and drawn apart
  float a=i4.w==1.?0.:i4.x*uT+i4.y, c=cos(a), s=sin(a);
  if(i4.w!=1.&&(i4.x!=0.||i4.y!=0.)){ p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x); }
  vec3 c0=vec3(i0.x,i1.x,i2.x), c1=vec3(i0.y,i1.y,i2.y), c2=vec3(i0.z,i1.z,i2.z), t=vec3(i0.w,i1.w,i2.w);
  if(i4.w>13.5) t+=normalize(c1)*.075*sin(uT*1.7+i4.z);                       // up and down on a carousel's pole
  mat4 G=uG[int(i3.w)];
  if(uOwn==1&&uMorph>0.) p+=aM*uMorph;                                       // one form on its way to the next
  if(uGrow<1.&&uOwn==0){ float g=clamp(uGrow*1.7-h1(uint(i3.x)+uint(gl_InstanceID)*13u,5u)*.7,0.,1.); g=g*g*(3.-2.*g); p*=g*(1.+.35*sin(g*3.14159)); }
  vec3 q0=(G*vec4(c0*p.x+c1*p.y+c2*p.z+t,1.)).xyz, w0=q0, nn=mat3(G)*(c0*n.x/dot(c0,c0)+c1*n.y/dot(c1,c1)+c2*n.z/dot(c2,c2));
  if(uWarp.x+uWarp.y>0.){ vec3 m=normalize(nn), t1=normalize(cross(m,abs(m.y)<.9?vec3(0,1,0):vec3(1,0,0))), t2=cross(m,t1); w0=warp(q0); nn=cross(warp(q0+t1*.02)-w0,warp(q0+t2*.02)-w0); }
  if(uBreak.x>0.) broken(w0,nn,uOwn==0?(G*vec4(t,1.)).xyz:w0,uOwn==0,uint(i3.x)*7u+uint(gl_InstanceID)*13u);
  if(uSea>0.&&uHall.w<=0.&&int(aZ)/65536==8){ float k=uSea*.13*smoothstep(.7,2.1,length(q0.xz)); w0+=k*vec3(sin(uT*.8+q0.y*1.7+q0.x),.4*sin(uT*.6+q0.x*2.),cos(uT*.7+q0.y*1.5+q0.z)); }
  vec4 w=uM*vec4(w0,1.); if(uRing2.x>0.) w.xyz=ring(w.xyz);
  /* an echo: it swells about its own feet and drifts off the way its head points */
  if(uEcho.x>0.){ vec3 o=(uM*vec4(uOwn==2?vec3(0.,q0.y,0.):(G*vec4(t,1.)).xyz,1.)).xyz; if(uRing2.x>0.) o=ring(o); vec3 up=uOwn==2?vec3(0.):mat3(uM)*c1*uEcho.z; w.xyz=o+(w.xyz-o)*uEcho.y+up+uEcho.w*length(up)*vec3(sin(float(int(i3.x)%97)*1.3+uEcho.x*3.),0.,cos(float(int(i3.x)%89)*2.1+uEcho.x*2.6)); }
#ifdef GLITCH
  if(uGk>0) glitched(w.xyz,(uM*(G*vec4(t,1.))).xyz,uOwn==0);
#endif
  vW=w.xyz; vec3 bw=curl(vW,vA); vB=bw; gl_Position=uVP*vec4(uPass==0?vW:bw,1.); vP=q0; vQ=nn;
  if(uBreak.x>3.5) gl_PointSize=clamp(uBreak.z/max(gl_Position.w,.1)*(1.-.6*blown(q0)),1.,12.);
  if(uPass==0) return;
  /* smeared time: the lower on the picture, the longer ago it is seen. A height settles which moment, and the moment settles the height: twice round is enough */
  if(uSmear.z>0.) for(int k=0;k<2;k++){ float d=clamp(uSmear.x+uSmear.y*gl_Position.y/max(gl_Position.w,.02),0.,1.)*9.; int i=int(min(d,8.)); d-=float(i); gl_Position=(uPast[i]*(1.-d)+uPast[i+1]*d)*vec4(bw,1.); }
  { vec3 a=uM[0].xyz,b=uM[1].xyz,d=uM[2].xyz,e=cross(b,d); vN=(e*nn.x+cross(d,a)*nn.y+cross(a,b)*nn.z)*(dot(a,e)<0.?-1.:1.); }     // right for things that lean, too
#ifdef GLITCH
  /* two surfaces in one plane: the one seen from behind gives way to the one that faces us (a house cut open shows both), and of two copies the later one (uBehind).
     Only counted as further off, it stays where it is on the picture. .07: twice the nearest distance, glitch.js */
  gl_Position.z+=.07*(uBehind+(dot(vN,uEye-vW)<0.?.00045:0.))/max(gl_Position.w,.05);
#endif
  vE=i4.w>3.5?1.:i4.z;
  vS=vec3(length(c0),length(c1),length(c2)); vL=aP;
  int z=int(aZ), mode=z/65536, k=z%65536, fam=int(i3.y); uint sd=(uint(i3.x)+uTint*977u)*64u+uint(k);
  if(mode==6&&i4.w>3.5) vL=vec3(aN.x,aN.z,-aN.y);                            // the eye of an animal looks where the animal does
  Set q=pick(sd,fam); vC[0]=q.mid; vC[1]=q.deep; vC[2]=q.gold; vC[3]=q.ivory; vC[4]=q.a1; vC[5]=q.a2;
  float r=h1(sd,11u); int m=int(r*32.); if(mode==4) m=BANDS[int(r*11.)]; if(mode==3) m=MEDS[int(r*17.)]; if(mode<5) m=frac(m,sd,mode==3?1:mode==4?2:0); if(mode==14||mode==17||mode==18||mode==20||(mode==1&&k>248)) m=k;
  if(i4.w==0.&&i4.x==0.&&i3.w==0.) m|=256;                                   // stays where it is, so what is painted on it may belong to its place
  vK=ivec4(mode,m,int(sd&0x7fffffu),fam);
  float tl=max(.5,floor(i3.z*uTile*2.+.5)*.5); vU=mode==3?aU:aU*vec2(tl,tl);
  if(mode==8||mode==11||mode==16||mode==17||mode==20) vU=aU;
  if(aU.x<-90.) vU=vec2(-99.,fam==1?aU.y:uTile);
}`;
export const FS = HEAD + COMMON + `
in vec3 vW, vN, vL, vP, vQ, vB; in vec2 vU, vA; uniform float uBall; flat in float vE; flat in vec3 vC[6]; flat in ivec4 vK; flat in vec3 vS;
uniform float uDimK, uUnd; uniform vec4 uLamp; uniform float uLampX; uniform mat4 uSVP; uniform mat3 uVR; uniform vec3 uEye, uSun, uShade, uGlowC; uniform sampler2DShadow uShd; uniform float uShG;
uniform sampler2D uPic; uniform vec4 uPicK; uniform vec4 uPort; uniform float uGrow, uLive, uLiveT; uniform int uOwn; uniform float uShB;
uniform float uFlat, uSheen, uRelief, uPatch, uHostTile, uSoft, uKey, uFrost; uniform vec4 uGem;
uniform vec3 uGrd; uniform vec4 uCut[12]; uniform int uCutN; uniform vec4 uOwnUp, uTube; uniform vec4 uClip, uStreet, uDisco, uGl; uniform float uNave, uGa; uniform vec2 uAt; uniform float uNight, uSeaF, uMono, uBleed, uGate, uT2; uniform vec4 uWx, uForge; uniform vec3 uHot1, uHot2, uHot3; uniform sampler2D uEnv; uniform vec2 uHalf; float snow=0., wet=0., pool=0.;
${LEAF}
#ifdef FLOW
${CURLS}
#else
const vec3 uFlo=vec3(0.); int flows(uint s,float up){ return 0; }
#endif
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
vec3 h33(ivec3 p){ uint s=hsh(uint(p.x+64)+hsh(uint(p.y+64)+hsh(uint(p.z+64)))); return vec3(h1(s,1u),h1(s,2u),h1(s,3u)); }
vec3 bump(vec3 n,float h,float k){
  vec3 dx=dFdx(vW), dy=dFdy(vW), r1=cross(dy,n), r2=cross(n,dx); float d=dot(dx,r1);
  vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(d)*n-k*g+1e-12*n);
}
/* a direction on flat ground, as it stands where the ground has curled */
vec3 tip(vec3 v,float k){ float a=length(vA); if(a<1e-5) return v; vec2 d=vA/a; float c=cos(a), s=sin(a)*k, w=dot(v.xz,d); vec2 h=v.xz+d*(w*(c-1.)+v.y*s); return vec3(h.x,v.y*c-w*s,h.y); }
vec3 curled(vec3 v){ if(uBall!=0.) return tip(v,1.); float c=cos(vA.y),s=sin(vA.y); v=vec3(v.x,c*v.y+s*v.z,c*v.z-s*v.y); c=cos(vA.x);s=sin(vA.x); return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z); }
/* ornament that will not sit still: it crawls, medals turn, colors drift */
vec2 crawl(vec2 u,int mode,float id){ if(uLive<=0.) return u; float t=uLiveT*uLive*(.10+.25*fract(id*7.3))*(fract(id*3.1)<.5?-1.:1.); if(mode==3){ float c=cos(t*3.),s=sin(t*3.); u-=.5; return vec2(c*u.x-s*u.y,s*u.x+c*u.y)+.5; } return u+vec2(t,mode==4?0.:t*.6*sin(id*40.)); }
vec3 drift(vec3 c,float id){ float a=uLive*.95*sin(uLiveT*.45+id*6.2832)*min(1.,uLiveT*.25), s=sin(a), k=cos(a); vec3 e=vec3(.57735); return max(c*k+cross(e,c)*s+e*dot(e,c)*(1.-k),0.); }
float vn3(vec3 p){ ivec3 i=ivec3(floor(p)); vec3 f=fract(p); f=f*f*(3.-2.*f); float o=0.; for(int k=0;k<8;k++){ ivec3 c=ivec3(k&1,k>>1&1,k>>2); vec3 w=mix(1.-f,f,vec3(c)); c+=i+512; o+=w.x*w.y*w.z*h1(hsh(uint(c.x)+hsh(uint(c.y)+hsh(uint(c.z)))),3u); } return o; }
/* round dents with a rim, strewn through space: what a surface cuts of them are its craters */
float vn2f(float x){ int i=int(floor(x)); float f=x-floor(x); return mix(h1(hsh(uint(i+77)),3u),h1(hsh(uint(i+78)),3u),f*f*(3.-2.*f)); }
float crat(vec3 p,uint s){ ivec3 b=ivec3(floor(p-.5)); float o=0.; for(int k=0;k<8;k++){ ivec3 c=b+ivec3(k&1,k>>1&1,k>>2); uint q=hsh(uint(c.x+512)+hsh(uint(c.y+512)+hsh(uint(c.z+512)+s))); if(h1(q,5u)>.62) continue; float R=mix(.16,.46,h1(q,4u)*h1(q,6u)); vec3 e=vec3(c)+.5+(vec3(h1(q,1u),h1(q,2u),h1(q,3u))-.5)*.5-p; float d=length(e)/R; if(d<1.6) o+=R*(d<1.?-1.+1.55*d*d*d:.55*exp(-(d-1.)*5.)*smoothstep(1.6,1.2,d)); } return o; }
/* planets (space.js), worked out from the direction out of their middle. k: 0 a moon, 1 a giant of gas, 2 seas and lands, 3 lava, 4 ice, 5 the ground of the moon, 7 rings. d: that direction, or a place on the ground; f: how much of it one pixel is; g: how much it shines by itself */
vec3 globe(int k,vec3 d,float f,uint s,Set c,float t,vec2 u,out float h,out float g){
  h=0.; g=0.; vec3 o=vec3(h1(s,31u),h1(s,32u),h1(s,33u))*17.; float fine=1.-smoothstep(.02,.10,f);
  if(k==0||k==5){ vec3 q=k==5?d:d*2.2+o; float a=vn3(q*(k==5?.5:.9)), b=vn3(q*(k==5?2.1:3.1)+4.), e=crat(q*(k==5?2.4:1.15),s)*1.3+crat(q*(k==5?6.:2.9)+7.,s)*.55*(1.-smoothstep(.05,.2,f*(k==5?6.:6.4))); if(fine>0.) e+=fine*(crat(q*(k==5?17.:7.4)+3.,s)*.22+(vn3(q*(k==5?38.:21.))-.5)*.05);
    vec3 m=mix(vec3(.66,.67,.70),mix(c.ivory,c.mid,.45),k==5?.20:.38); m*=mix(.52,1.,smoothstep(.34,.60,a*.75+b*.25)); h=.5+e; return m*(.80+.95*clamp(e+.12,-.35,.35)); }
  if(k==1){ float w=vn3(d*vec3(2.2,7.,2.2)+o+vec3(t*.02,0.,0.)), v=vn3(d*vec3(4.5,19.,4.5)+o+vec3(0.,0.,t*.03)+w*2.), y=d.y*5.2+(w-.5)*1.3+(v-.5)*.55+o.x, i=floor(y), r=smoothstep(.32,.68,y-i); uint a=hsh(uint(int(i)+99)+s), b=hsh(uint(int(i)+100)+s); vec3 P[5]=vec3[5](c.mid,c.ivory,c.a1,c.gold,mix(c.a2,c.ivory,.4)); vec3 q=mix(P[int(h1(a,1u)*5.)],P[int(h1(b,1u)*5.)],r); q=mix(q,mix(c.ivory,c.deep,step(.5,w)),(abs(v-.5))*.85);
    vec3 e=normalize(vec3(cos(o.y),.32*sin(o.z*3.)+.12,sin(o.y))), z=d-e; float l=length(z*vec3(1.,1.9,1.))/.34; if(l<1.35){ float an=atan(z.y*1.9,length(z.xz)*sign(z.x*e.z-z.z*e.x)); q=mix(mix(c.a1,c.gold,.5+.5*sin(l*17.-an*2.+t*.05)),q,smoothstep(.72,1.2,l+.12*v)); } h=v*.3; return mix(q,vec3(dot(q,vec3(.33))),.08); }
  if(k==2){ vec3 q=d*1.7+o; float w=vn3(q*1.3+3.), a=vn3(q+w*.7)*.55+vn3(q*2.3)*.27+vn3(q*5.1)*.13+fine*(vn3(q*12.)-.5)*.10+.02, e=smoothstep(.505,.505+.012+f*2.,a), y=abs(d.y)+(a-.5)*.35; vec3 sea=mix(vec3(.03,.16,.42),uPal[5],.22); sea=mix(sea,vec3(.10,.50,.66),smoothstep(.40,.51,a)*.75); vec3 ld=mix(vec3(.20,.46,.20),vec3(.72,.62,.36),smoothstep(.28,.62,vn3(q*1.9+8.))); ld=mix(ld,c.a2,.14)*(.70+.65*vn3(q*9.)); ld=mix(ld,vec3(.42,.36,.32),smoothstep(.62,.72,a)); vec3 m=mix(sea,ld,e); m=mix(m,vec3(.94,.97,1.),smoothstep(.80,.85,y));
    vec3 z=d*2.6+o+vec3(t*.012,0.,-t*.008); float x=vn3(z+vn3(z*1.7)*1.5)*.6+vn3(z*vec3(3.,5.,3.))*.28+vn3(z*9.)*.12*fine+.06*(1.-fine); m=mix(m,vec3(.98),smoothstep(.52,.68,x)*.92); h=a*e*.5+smoothstep(.52,.68,x)*.5; return m; }
  if(k==3){ vec3 q=d*2.6+o; float w=vn3(q*1.2+5.), a=abs(vn3(q*1.5+w*1.6)-.5)*2., b=abs(vn3(q*3.7+w*2.+t*.01)-.5)*2., r=min(a*1.2,b*1.05+.10); g=1.-smoothstep(.03,.20+f*2.,r); h=smoothstep(.05,.45,r)*.8; vec3 m=mix(uPal[0]*.6+vec3(.07,.05,.05),c.deep,.3)*(.6+.8*vn3(q*6.)); return mix(m,mix(vec3(.95,.24,.04),vec3(1.,.80,.30),smoothstep(.35,1.,g)),g); }
  if(k==4){ vec3 q=d*2.4+o; float w=vn3(q*1.5), a=1.-smoothstep(.0,.07+f*3.,abs(vn3(q*1.3+w*1.9)-.5)), b=1.-smoothstep(.0,.05+f*4.,abs(vn3(q*2.9+w*2.6+9.)-.5)); vec3 m=mix(vec3(.72,.88,.98),mix(c.ivory,vec3(.90,.96,1.),.5),smoothstep(.3,.7,w)); h=.5-.35*max(a,b*.6); return mix(m,mix(vec3(.20,.46,.70),c.mid,.35),max(a*.75,b*.42)*(.4+.6*fine)); }
  /* the rings: fine tracks, some thin, some gone */ float x=u.x*17., i=floor(x), r=x-i; uint a=hsh(uint(int(i))+s), b=hsh(uint(int(i)+1)+s); vec3 m=mix(mix(c.ivory,c.gold,h1(a,1u)),mix(mix(c.ivory,c.gold,h1(b,1u)),c.mid,h1(b,2u)*.6),smoothstep(.6,1.,r)); float e=h1(a,3u); g=e<.16?-1.:0.; float n=vn2f(u.x*160.); m*=.72+.45*mix(.5,n,1.-smoothstep(.002,.008,f)); h=.3; if(u.x>.985||u.x<.012) m=uPal[13]; return m; }
/* the cathedral's windows (nave.js): a kaleidoscope that opens like a flower, ring after ring from the middle. soft: how far the leads are blurred */
/* the ground of the modulus city (modulus.js): which square of which square a point lies in, all the way down.
   uDm: half as wide and as deep as the largest square, and the angle; uDs: where the copies are moved to, and how far they have slid by now;
   uDc: the two ways a color changes on the way down; uDn: how small a block may be, 1 for a mirrored side of a cube, how strong the colors are, half as wide as that side */
uniform vec4 uDm, uDs, uDc, uDn; vec2 around2(vec2 p){ return p-2.*floor(p*.5+.5); }
vec3 cloth6(float v){ v=fract(v)*6.; int i=int(v); return mix(uPal[5+i],uPal[5+(i+1)%6],smoothstep(.15,.85,fract(v))); }
vec3 glass(vec2 p,float id,float t,float soft){
  uint s=hsh(uint(int(id)+4096)); float n=6.+2.*floor(h1(s,1u)*4.), r=length(p), w=3.14159/n, a=atan(p.x,p.y)+t*.012*(h1(s,2u)<.5?-1.:1.); a=abs(mod(a,2.*w)-w)/w;
  float u=(r+.04)*2.9-t*.045, k=floor(u), f=u-k; uint q=hsh(s+uint(int(k)+8192)); float b=.5-.5*cos(3.14159*(h1(q,4u)<.5?a:1.-a)), e=mix(.16,.84,b)*(.80+.20*sin(t*.13+k*1.7)), v=f-e;
  float m=h1(q,5u)<.5?a:1.-a, c=length(vec2((m)*w*r*2.9,f-.5))-.20-.05*sin(t*.11+k);
  int i=int(h1(q,6u)*11.), j=(i+2+int(h1(q,7u)*7.))%11, l=(i+j+3)%11; vec3 A=uPal[i<6?5+i:9+i], B=uPal[j<6?5+j:9+j], C=uPal[l<6?5+l:9+l];
  float x=min(min(f,1.-f),abs(v)), y=soft+.006; vec3 o=mix(A,B,smoothstep(-y,y,v)); o=mix(o,mix(C,uPal[11],.35),1.-smoothstep(-y,y,c)); x=min(x,abs(c));
  float g=max(o.r,max(o.g,o.b)); o=mix(vec3(dot(o,vec3(.33))),o,1.35)/max(g,.2); o=clamp(o,.02,1.2); return o*mix(1.,smoothstep(.018,.034+soft,x+soft*.6),1.-min(1.,soft*7.)); }
/* what comes through the window that a line to the sun goes through */
vec3 stained(vec3 w){ vec3 p=w+vec3(uAt.x,0.,uAt.y), d=uSun; float t=(-3.9-p.x)/min(d.x,-.05); if(t<0.) return vec3(1.); p+=d*t; float k=floor(p.z/4.+.5), z=p.z-k*4., h=max(0.,p.y-3.9), W=sqrt(max(0.,3.3856-h*h))-.69; float in1=smoothstep(-.03,.05,W-abs(z))*smoothstep(-.03,.05,p.y-1.); return in1>0.?in1*glass(vec2(z,p.y-3.1)/1.15,k*2.,uT2,.05):vec3(0.); }
/* the disco (disco.js): a mirror ball in the middle of every room throws spots of light, and the floor and the ceiling are lit tiles.
   All of it wanders and turns slowly. uDisco: how high the ball hangs, how far to the next one, how big it is, on or off */
vec3 coral(int k,vec3 c){ return mix(k==250?vec3(.22,.52,.90):k==251?vec3(.36,.72,.93):k==252?vec3(.12,.29,.68):k==249?vec3(.86,.60,.17):k==254?vec3(.97,.95,.90):k==255?vec3(.80,.13,.11):vec3(.62,.84,.95),c,k>253||k==249?.05:.14); }
float ball=1.; vec3 neon(int k){ vec3 c=uPal[15+k%5]; float g=max(c.r,max(c.g,c.b)); c=mix(vec3(dot(c,vec3(.33))),c,1.6)/max(g,.2); return clamp(c,.03,1.15); }
vec3 tiles(vec2 p,float up){ vec2 q=p; q.y-=floor(q.y/uDisco.y+.5)*uDisco.y; float r=length(q); vec2 g=floor(p/.34); uint s=hsh(uint(int(g.x)+512)+hsh(uint(int(g.y)+4096)+uint(up*7.)));
  float a=uT2*.42-r*1.5+h1(s,1u)*2.2, k=floor(a/6.2831853), w=.5-.5*cos(a); vec3 c=neon(int(h1(s+uint(int(k)+64)*7u,2u)*5.)); return c*(.07+.93*w); }
vec3 spots(vec3 w){ vec3 q=w+vec3(uAt.x,0.,uAt.y); q-=vec3(0.,uDisco.x,floor(q.z/uDisco.y+.5)*uDisco.y); float d=length(q); q/=max(d,1e-4); float th=acos(clamp(q.y,-1.,1.))*5.73, i=floor(th), n=max(1.,floor(36.*sin((i+.5)/5.73)+.5)), ph=(atan(q.z,q.x)+uT2*.085)/6.2831853*n, j=mod(floor(ph),n);
  uint s=hsh(uint(int(i)*64+int(j))+77u); vec2 e=vec2(fract(ph)-.5,fract(th)-.5); float o=1.-smoothstep(.20,.42,length(e)); return h1(s,3u)<.72?mix(neon(int(h1(s,4u)*5.)),vec3(1.),.22)*o*2.3/(.55+.17*d*d):vec3(0.); }
/* light through moving water */
float caustic(vec2 p,float t){ vec2 q=p*2.3, i=q; float c=0.; for(int n=0;n<4;n++){ float a=t*(1.-.28*float(n)); i=q+vec2(cos(a-i.x)+sin(a+i.y),sin(a-i.y)+cos(a+i.x)); c+=1./(.4+length(vec2(q.x/(sin(i.x+a)+1.6),q.y/(cos(i.y+a)+1.6)))*.0+abs(sin(i.x)+cos(i.y))*3.2); } return clamp(c*.62-.42,0.,1.6); }
/* cut glass. uGem: how much of it, what is made of it (0 the form, 1 the machinery, 2 everything), how small the facets are, how much of the ornament shows through.
   There is no real room around the object, so the facets mirror and bend a made-up one: a dark studio with long lamps and the palette's own lights */
vec3 studio(vec3 d){ float y=d.y*.5+.5, a=atan(d.x,d.z); vec3 c=mix(uPal[0]*.16,mix(uPal[5],vec3(.50,.66,.95),.6)*.46,smoothstep(.25,1.,y)); c+=vec3(.93,.97,1.)*(smoothstep(.80,.93,sin(a*2.+.7+d.y*1.3))*smoothstep(-.25,.35,d.y)*1.25+smoothstep(.86,.96,d.y)*.8);
  c+=mix(uPal[15],vec3(.72,.50,1.),.70)*smoothstep(.72,1.,sin(a*3.+2.1-d.y*2.))*.75; c+=mix(uPal[17],vec3(.35,.88,1.),.70)*smoothstep(.72,1.,sin(a*3.-1.4+d.y*2.6))*.75; return c+uGlowC*.10; }
/* the nearest and the second nearest of the points strewn about p: a facet, and how far it is to its edge */
float cut(vec3 p,out uint who){ ivec3 b=ivec3(floor(p-.5)); float d1=9., d2=9.; who=0u; for(int k=0;k<8;k++){ ivec3 c=b+ivec3(k&1,k>>1&1,k>>2); uint q=hsh(uint(c.x+512)+hsh(uint(c.y+512)+hsh(uint(c.z+512)))); vec3 e=vec3(c)+.5+(vec3(h1(q,1u),h1(q,2u),h1(q,3u))-.5)*.8-p; float d=dot(e,e); if(d<d1){ d2=d1; d1=d; who=q; } else if(d<d2) d2=d; } return sqrt(d2)-sqrt(d1); }
#ifdef FUR
/* cats (cats.js). z: whose coat it is; l: the place on the piece itself, which for a cat is its own body. w 0-10 are the cat, the rest is what they live among.
   Every finish asks for its noise in the same four places: a graphics card is quicker to learn it that way */
vec3 hue11(uint k){ int i=int(k%11u); return i<6?uPal[5+i]:uPal[9+i]; }
vec3 coat(int w,vec3 l,vec3 p,vec2 u,vec3 sz,Set c,uint z,vec3 v,inout vec3 n,out float h,out float bk,out float met,out float glow){
  h=.5; bk=0.; met=0.; glow=0.; vec3 o=vec3(.03,.025,.03), warm=mix(vec3(1.,.72,.34),uGlowC,.35); float ax=abs(l.x), zf=float(z%50u), r3=h1(z,3u);
  /* where to ask */
  vec3 q=l*62., qa, qb, qj=l*7.+zf, g=l; float R=0., an=0.; bool cat=w<11, wood=w==12||w==13; vec3 e=vec3(0.); int lg=0; bool end=false;
  if(w==0||w==9) q.z=l.z*10.; else if(w==8) q.y=l.y*11.; else if(w==4) q=vec3(l.x*70.,l.y*13.,l.z*70.); else if(w==2||w==3) q=vec3(l.x*75.,l.y*15.,l.z*75.); else if(w==5) q=vec3(l.x*90.,l.y*9.,l.z*20.);
  else if(w==1){ e=l-vec3(0.,-.03,.24); R=length(e); q=e/max(R,1e-3)*34.+vec3(0.,0.,R*16.); }
  else if(w==6){ e=normalize(l-vec3(l.x<0.?-.098:.098,.036,.158)); q=vec3(l.x*150.,l.y*60.,l.z*60.); vec2 y=e.xy; y.x+=l.x<0.?.10:-.10; R=length(y); an=atan(y.y,y.x); qj=vec3(an*7.,R*3.,2.); g=vec3(y,0.); }
  else if(wood){ vec3 s=l*sz; lg=sz.x>sz.z*1.02?0:2; g=lg==0?s.xyz:s.zyx; end=abs(lg==0?n.x:n.z)>.8; q=vec3(g.x*3.,g.y*48.,g.z*48.)+zf; qj=vec3(g.x*1.3,g.y*9.,g.z*9.)+zf; }
  else if(w==14) q=vec3(l.x*60.+l.y*138.,l.y*184.,l.z*60.); else if(w==15) q=l*40.; else if(w==16){ q=p*26.; qj=vec3(p.x*.55,p.y*1.2,p.z*.55); } else if(w==18){ q=l*26.; qj=l*2.3+zf; } else if(w==19){ q=l*21.; qj=vec3(atan(l.y,l.x)*14.,l.z*3.,2.); } else if(w==21) q=l*70.;
  float fq=length(fwidth(q)), A=vn3(q), B=vn3(q*2.3+7.), J=vn3(qj), hr=mix(A*.62+B*.38,.5,smoothstep(.6,1.7,fq));
  if(cat){
    int t=int(h1(z,1u)*8.); float r=h1(z,2u), white=t==2||t==6?1.:t==0||t==1?step(.45,r)*.9:t==5?1.:0.; vec3 a, d; bool black=t==3||t==6;
    if(t==0){ a=vec3(.60,.43,.26); d=vec3(.13,.085,.055); } else if(t==1){ a=vec3(.93,.56,.22); d=vec3(.62,.25,.07); } else if(t==2){ a=vec3(.52,.51,.49); d=vec3(.10,.10,.12); } else if(t==3){ a=vec3(.085,.075,.085); d=vec3(.035,.03,.04); } else if(t==4){ a=vec3(.95,.86,.72); d=vec3(.82,.64,.44); } else if(t==5){ a=vec3(.94,.89,.80); d=vec3(.10,.08,.08); } else if(t==6){ a=vec3(.075,.07,.085); d=vec3(.035,.03,.04); } else { a=vec3(.90,.82,.70); d=vec3(.25,.17,.13); }
    a=mix(a,c.mid*dot(a,vec3(.5))*1.5,.10);
    if(w==6){ /* an eye. It looks where the head does; the slit is narrow by day; and now and then the lids come down, slowly */
      float k=h1(z,5u); vec3 ir=k<.45?vec3(.46,.72,.16):k<.75?vec3(.95,.72,.14):k<.9?vec3(.18,.62,.48):vec3(.30,.58,.88); if(t==7) ir=vec3(.30,.60,.95);
      o=mix(ir*1.15,ir*.42,smoothstep(.45,.80,R)); o=mix(o,vec3(1.,.90,.45),.38*(1.-smoothstep(.18,.50,R))); o*=.74+.5*J; float wd=mix(.13,.36,uNight)*sqrt(max(0.,1.-pow(g.y/.66,2.))); o=mix(vec3(.012,.010,.016),o,smoothstep(wd-.03,wd+.05,abs(g.x))); o=mix(o,vec3(.02,.016,.02),smoothstep(.76,.86,R));
      o=mix(o,vec3(1.),1.-smoothstep(.08,.15,length(e.xy-vec2(-.20,.34)))); glow=.55*smoothstep(.9,.6,R); met=.8;
      float y=fract(uT2/(7.+6.*k)+k*9.), shut=smoothstep(.0,.05,y)*(1.-smoothstep(.09,.17,y)); shut=max(shut,h1(z,6u)<.16&&sz.x<1.5?.86:.10+.16*h1(z,7u)); float lid=1.-1.75*shut, low=-1.+.28*shut; if(e.y>lid||e.y<low){ o=(black?a*2.1+warm*.03:mix(a,d,.10)*1.12)*(.8+.3*hr)*smoothstep(-.02,.10,abs(e.y-lid)); glow=0.; met=0.; } else o*=mix(.35,1.,smoothstep(.0,.16,lid-e.y)); return o; }
    if(w==5){ o=mix(vec3(.90,.52,.46),black?vec3(.30,.18,.19):vec3(.90,.52,.46),.6); if(l.y>.05) o=mix(o,a,.25)*(.72+.6*hr)+warm*.10; return o; }
    if(w==7){ met=.3; return vec3(.95,.92,.86); }
    float s=0., wt=0.; bool mouth=false;
    if(w==0){ s=smoothstep(.10,.42,sin(l.z*23.+J*3.6+ax*5.)*smoothstep(1.06,.70,l.y+.02)); s=max(s,smoothstep(.075,.03,ax)*step(.84,l.y)); wt=max(smoothstep(.70,.60,l.y+.05*J),smoothstep(.44,.62,l.z)*smoothstep(1.00,.84,l.y+.08*J)); }
    else if(w==8){ s=smoothstep(.12,.45,sin(l.y*25.-l.z*9.+J*3.6)); wt=max(smoothstep(.10,.20,l.z+.05*J)*smoothstep(.135,.085,ax),smoothstep(.10,.06,l.y)*step(.05,l.z)); }
    else if(w==9){ s=smoothstep(.12,.45,sin(l.z*24.+J*3.8+ax*4.)); wt=smoothstep(.26,.36,l.z)*smoothstep(.34,.22,l.y); }
    else if(w==1){ /* the M on the brow, lines past the eyes, rings on the cheeks */
      s=smoothstep(.25,.60,cos(ax*88.)*.9+(J-.5)*.8)*smoothstep(.055,.13,l.y)*smoothstep(-.06,.05,l.z); s=max(s,smoothstep(.30,.65,sin(l.y*62.+ax*34.+J*2.)*smoothstep(.10,.16,ax)*smoothstep(.09,.03,l.y))); s=max(s,smoothstep(.2,.55,sin(l.z*40.+J*3.))*smoothstep(.02,-.06,l.z)); s=max(s,smoothstep(.074,.060,length(vec3(ax,l.y,l.z)-vec3(.098,.036,.170))));
      wt=max(smoothstep(.13,.06,length(vec2(ax*.9,l.y+.085)))*step(.05,l.z),smoothstep(-.10,-.15,l.y)); wt=max(wt,smoothstep(.034,.016,ax-.02*smoothstep(.1,0.,l.y))*smoothstep(.14,.08,l.y)*step(.1,l.z)*step(.5,h1(z,8u)));
      if(l.z>.17) mouth=max(smoothstep(.0045,.0015,ax)*step(l.y,-.035)*step(-.075,l.y),smoothstep(.0046,.0018,abs(l.y+.072+.021*sin(min(ax/.068,1.)*2.75)))*step(ax,.068))>.3; }
    else if(w==4) s=smoothstep(.0,.5,sin(l.y*62.832+1.));
    else { s=w==10?0.:smoothstep(.15,.5,sin(l.y*48.+J*2.)); wt=w==10?1.:w==3?smoothstep(-.20,-.26,l.y+.05*J):0.; }
    if(t==5){ float m=.5+.24*(sin(l.x*9.+zf)+sin(l.z*7.+zf*2.+l.y*4.)*.8+sin(l.y*8.+zf*3.)*.5)+(J-.5)*.3; o=w>1&&w<4||w==10?a:w==4?(sin(zf)>0.?d:vec3(.90,.47,.15)):mix(mix(a,vec3(.90,.47,.15),smoothstep(.60,.63,m)),d,smoothstep(.34,.31,m)); o=mix(o,a,wt*.8); }
    else if(t==7){ float pt=w==1?smoothstep(.17,.06,length(l-vec3(0.,-.03,.20)))+smoothstep(.19,.25,l.y):w==4||w==10||w==3?1.:w==2?.35:0.; o=mix(a,d,clamp(pt,0.,1.)*.88); }
    else { o=mix(a,d,s*(black||t==4?.55:.92)); o=mix(o,vec3(.96,.92,.85),wt*white); if(t<3) o=mix(o,mix(a,vec3(1.,.93,.82),.55),wt*(1.-white)*.7); }
    if(mouth) o=vec3(.10,.05,.05);
    o*=.56+.86*hr; h=hr; bk=.0045*max(sz.x,.4); /* low sun in the fur */ o+=warm*pow(1.-clamp(abs(dot(n,v)),0.,1.),2.2)*(black?.34:.42)*(.55+.9*hr); n=normalize(n+(hr-.5)*vec3(.5,.7,.5)); return o; }
  if(wood){ /* a block of wood: long grain on four sides, rings on the ends. Each is from another tree */
    float fw=length(fwidth(g*34.)), ring=end?.5+.5*sin(length(g.yz-vec2(-.1,.2)*(.3+h1(z,6u)))*85.+J*4.):.5+.5*sin((g.y+g.z*.6)*34.+J*13.); ring=mix(ring,.5,smoothstep(.5,1.6,fw)); vec3 a=mix(vec3(.80,.49,.20),vec3(.93,.68,.34),r3), d=mix(vec3(.42,.20,.07),vec3(.55,.30,.12),h1(z,4u)); a=mix(a,uPal[3]*vec3(1.,.8,.55),.18); o=mix(d,a,.30+.45*ring+.35*hr)*(.78+.34*h1(z,5u)); vec3 m=(.5-abs(l))*sz; if(max(ax,max(abs(l.y),abs(l.z)))<.503) o=mix(o*1.35+warm*.08,o,smoothstep(.0,.016,min(min(max(m.x,m.y),max(m.y,m.z)),max(m.x,m.z)))); h=.35*ring+.5*hr; bk=.004*(1.-smoothstep(.5,1.6,fw)); met=.30; return o; }
  if(w==14){ float y=l.y*46., s=abs(sin(3.14159*(y+u.x*.17))), fw=fwidth(y); o=mix(vec3(.50,.36,.20),vec3(.88,.73,.48),mix(s,.6,smoothstep(.4,1.,fw)))*(.8+.35*hr); h=s; bk=.004*(1.-smoothstep(.3,.9,fw)); return o; }
  if(w==15){ vec3 g1=floor(l*1.6+3.); uint k=hsh(uint(g1.x+g1.y*7.+g1.z*31.)+z); float y=dot(l,normalize(vec3(h1(k,1u),h1(k,2u),h1(k,3u))-.5))*44., s=abs(sin(y)), fw=fwidth(y); s=mix(s,.65,smoothstep(.5,1.6,fw)); vec3 a=hue11(z); o=mix(a*.34,mix(a,vec3(1.),.10)*1.1,s)*(.85+.3*hr); h=s; bk=.012*sz.x*(1.-smoothstep(.4,1.4,fw)); return o; }
  if(w==16){ /* hills with scales like a pangolin, green in the hollows and golden where the sun lies */
    vec2 g2=p.xz*4.4; float r0=ceil(g2.y)+1., x=g2.x+.5*mod(r0,2.), dx=fract(x)-.5, ed=g2.y-(r0-1.12-sqrt(max(0.,.25-dx*dx))); bool up=ed>0.; if(!up){ r0-=1.; x=g2.x+.5*mod(r0,2.); dx=fract(x)-.5; } uint s=hsh(uint(int(floor(x))+4096)*131u+uint(int(r0)+4096)); float fw=length(fwidth(g2)), far=smoothstep(.35,1.1,fw); o=mix(mix(vec3(.05,.30,.20),vec3(.14,.52,.30),h1(s,2u)*(1.-far)+.5*far),mix(vec3(.78,.44,.10),vec3(.95,.70,.22),h1(s,3u)),smoothstep(.42,.76,J+.24*(h1(s,4u)-.5)*(1.-far)+.07*p.y)); o=mix(o,uPal[5+int(s%6u)],.16); o*=.72+.45*hr; float sh=up?smoothstep(0.,.14+fw,ed):smoothstep(-.02,-.34,ed)*.75+.25; o*=mix(mix(.42,1.12,sh),.88,far); h=mix(up?.6+.4*sh:.25,.5,far); bk=.020*(1.-far); met=.35; return o; }
  if(w==17){ /* a feather: barbs that slant away from the quill, and three colors along it */
    float y=u.y, x=u.x; vec3 a=r3<.55?vec3(.98,.42,.08):r3<.8?vec3(.10,.62,.36):vec3(.98,.70,.18), d=r3<.55?vec3(.55,.10,.03):r3<.8?vec3(.02,.24,.18):vec3(.72,.24,.04); a=mix(a,hue11(z),.18); float y1=(y-x*.16)*150., s=mix(.5+.5*sin(y1),.5,smoothstep(.8,2.4,fwidth(y1))); o=mix(d,a,smoothstep(.0,.75,y+.30*x)); o=mix(o,mix(vec3(.04,.55,.46),uPal[16],.3),smoothstep(.13,.07,length(vec2(x*.13,(y-.80)*.75)))*step(r3,.8)*.8); o*=.62+.62*s; o+=warm*.16*smoothstep(.6,1.,x); h=s; glow=.12; return o; }
  if(w==18){ /* the globes: a skin of leaves with a varnish on it */
    vec3 q1=l*7.+float(z%13u); uint s; float e1=cut(q1,s), f=length(fwidth(q1)), far=smoothstep(.6,1.8,f); o=mix(mix(vec3(.10,.34,.17),vec3(.62,.24,.05),smoothstep(.42,.60,J)),vec3(.95,.62,.16),h1(s,4u)*.45); o=mix(o,hue11(s),.14); float ve=1.-smoothstep(.0,.05,abs(dot(fract(q1)-.5,normalize(vec3(h1(s,5u),h1(s,6u),h1(s,7u))-.5)))); o*=.62+.55*hr+.15*ve*(1.-far); float g1=(1.-smoothstep(.02,.10+f*.4,e1))*(1.-far); o=mix(o,vec3(.03,.05,.03),g1*.8); h=1.-g1; bk=.010*(1.-far); met=.9; return o; }
  if(w==19){ float a=.22+.78*smoothstep(.1,-.9,l.z), g1=smoothstep(.72,.86,A)*(1.-smoothstep(.5,1.5,fq)); o=mix(vec3(.02,.10,.10),mix(vec3(.05,.66,.56),uPal[16],.25),a*smoothstep(.25,.80,J))*(.7+.5*hr); o+=warm*(g1*.9+.16*smoothstep(.70,.95,J)); glow=.6; h=J; return o; }
  if(w==20){ o=mix(hue11(z/7u),vec3(1.,.62,.12),.45); o=mix(o*.7,o*1.25,smoothstep(.3,1.05,l.y)); met=.9; glow=.12; return o; }
  if(w==21){ o=mix(c.mid,vec3(.90,.80,.62),.35)*(.60+.75*hr); h=hr; bk=.006; return o; }
  return o; }
#endif
#ifdef TILE
/* broken tile, stone and glass (mosaic.js): shards of tile strewn through space and cut by whatever surface they lie on, so they follow every curve.
   w: which of them, p: a place in the world's own measure, u: the place on the piece, z: a number of the piece's own */
vec3 hue11(uint k){ int i=int(k%11u); return i<6?uPal[5+i]:uPal[9+i]; }
vec3 daylit(vec3 p){ vec3 a=mix(vec3(.13,.42,.90),vec3(.12,.76,.60),.5+.5*sin(p.z*.785+.4)), b=mix(vec3(1.,.70,.16),vec3(.95,.26,.14),.5+.5*sin(p.z*.785+2.)); a=mix(a,vec3(.46,.34,.88),.55*smoothstep(.2,1.,sin(p.z*.785+3.6))); b=mix(b,vec3(.90,.34,.52),.4*smoothstep(.3,1.,sin(p.z*.785+5.))); return mix(b,a,smoothstep(-1.5,1.5,-p.x)); }
/* the old house (mansion.js): dark wood, damask, carpet, boards, the ground of a painting, a window with the moon behind it, painted skin, and a sheet that glows a little */
vec3 aged(int w,vec3 p,vec2 u,Set c,uint z,inout float met,inout float glow){
  float a=vn3(p*3.1), b, n; /* every finish asks for its noise in the same three places: a card is quicker to learn it that way */
  vec3 q1=p*vec3(38.,5.,38.)+a*3., o; if(w==1) q1=p*vec3(1.7,.6,1.7)+9.; else if(w==2) q1=p*90.; else if(w==3) q1=vec3(p.x*60.,1.,p.z*6.); else if(w==5) q1=vec3(u.x*2.2,u.y*1.4,2.); else if(w==6) q1=p*23.; b=vn3(q1); n=b; met=.08;
  if(w==0){ o=mix(vec3(.085,.044,.028),vec3(.200,.108,.062),b*.75+a*.25); o=mix(o,o*(.4+1.6*uPal[13]),.3); met=.34; }
  else if(w==1){ /* damask: one figure over and over, every other row moved by half */
    vec2 q=u*vec2(2.1,1.45); float r=floor(q.y); q.x+=.5*mod(r,2.); vec2 f=fract(q)-.5; float x=abs(f.x), y=f.y, fw=length(fwidth(q)), far=smoothstep(.20,.75,fw), e=.012+fw*.7;
    float body=x-(.17*sqrt(max(0.,1.-pow(y/.40,2.)))*(1.-.45*y)), leaf=length(vec2(x-.24+.25*y*y,(y+.10)*.62))-.085, d=min(min(abs(body+.035)-.014,leaf),min(length(vec2(x,(y+.05)*.7))-.050,length(vec2(x-.5,(y-.1)*.8))-.07)); d=min(d,abs(length(vec2(x-.09,y-.26))-.055)-.013);
    vec3 g=mix(uPal[5]*.34,vec3(.060,.045,.070),.35), m=mix(uPal[6]*.52,uPal[13]*.45,.35); float k=1.-smoothstep(-e,e,d); k=mix(k,.36,far); o=mix(g,m,k)*(.66+.62*a); o*=1.-.35*smoothstep(.55,.85,n); met=.10+.25*k; }
  else if(w==2){ /* a runner: two borders and a row of diamonds */
    float x=abs(u.x), y=fract(u.y)-.5, fw=max(fwidth(u.x),fwidth(u.y)), e=.02+fw, d=abs(x)*.62+abs(y)*1.0; vec3 g=uPal[7]*.42+vec3(.05,.0,.0), h=uPal[13]*.62, k=uPal[8]*.38; o=g; o=mix(o,k,1.-smoothstep(.34,.34+e,d)); o=mix(o,h,(1.-smoothstep(.015,.015+e,abs(d-.34)))*.9); o=mix(o,h,1.-smoothstep(.07,.07+e,d)); float q=abs(x-.80); o=mix(o,k,1.-smoothstep(.10,.10+e,q)); o=mix(o,h,(1.-smoothstep(.02,.02+e,abs(q-.10)))*.9); o=mix(o,mix(g,h,.25),smoothstep(.4,1.2,fw)); o*=.82+.3*n*(1.-smoothstep(.01,.03,length(fwidth(p)))); met=0.; }
  else if(w==3){ /* floorboards */
    vec2 q=vec2(p.x*9.,p.z*1.1); float r=floor(q.x); q.y+=h1(hsh(uint(int(r)+512)),1u)*7.; uint s=hsh(uint(int(r)+512)*31u+uint(int(floor(q.y))+512)); float e=min(.5-abs(fract(q.x)-.5),(.5-abs(fract(q.y)-.5))*8.), fw=length(fwidth(q)), g=(1.-smoothstep(.02,.06+fw*.6,e))*(1.-smoothstep(.5,1.4,fw)); o=mix(vec3(.13,.070,.040),vec3(.27,.155,.085),h1(s,2u)*.6+.4*n)*(.75+.4*a)*(1.-.75*g); met=.42; }
  else if(w==4){ o=mix(vec3(.25,.17,.10),vec3(.045,.032,.028),smoothstep(.15,1.15,length(u)))*(.75+.5*a); o=mix(o,uPal[5+int(z%6u)]*.3,.35); met=.30; }
  else if(w==5){ /* the moon behind leaded panes and bare branches */
    vec3 k=mix(vec3(.20,.30,.52),vec3(.50,.66,.92),clamp(u.y,0.,1.)*.7+.2*a); float d=length(vec2(u.x-.25,(u.y-.72)*2.2)); k=mix(k,vec3(.96,.98,1.),1.-smoothstep(.20,.24,d)); k+=vec3(.25,.30,.38)*exp(-d*2.2); float br=abs(n-.5); k=mix(k,vec3(.02,.03,.06),(1.-smoothstep(.010,.030,br))*smoothstep(1.,.35,u.y)*.85); o=k; glow=.92; }
  else if(w==6){ float k=h1(hsh(z),3u); o=mix(vec3(.90,.72,.56),vec3(.66,.70,.58),k)*(.78+.34*a); o=mix(o,vec3(.70,.28,.20),.22*smoothstep(.55,.9,n)); met=.28; }
  else { float f=.5+.5*sin(u.y*43.98+u.x*4.); o=mix(vec3(.46,.55,.68),vec3(.88,.93,.97),mix(1.,f,smoothstep(.25,.6,u.x)*.75))*(.86+.18*a)*(1.-.35*smoothstep(.55,1.,u.x)); glow=.20; }
  return o; }
vec3 tiled(int w,vec3 p,vec2 u,Set c,uint z,inout vec3 n,out float h,out float bk,out float met,out float glow){
  h=.5; bk=0.; met=0.; glow=0.; vec3 o; uint s;
  if(w<12||w==25||w==26){ /* tile */
    vec3 q=p*(w==7||w==8?9.:17.); float fw=length(fwidth(q)), far=smoothstep(.55,1.7,fw), e=cut(q+17.3,s), r=h1(s,4u), a=vn3(p*1.25+float(z%64u)*.37); uint k=uint(a*7.)+z; vec3 m;
    if(w==0||w==7){ o=hue11(k+uint(r*r*4.)*3u); m=mix(hue11(k),hue11(k+3u),.3); }
    else if(w==1){ o=mix(uPal[11],vec3(.97,.96,.93),.6); m=o*.96; if(h1(s,5u)<.09) o=hue11(z+uint(r*11.)); }
    else if(w==2||w==8){ o=mix(c.mid,h1(s,5u)<.18?c.ivory:c.a1,h1(s,5u)<.30?.7:.12*r); m=mix(c.mid,c.ivory,.12); }
    else if(w==3){ vec3 g=mix(vec3(.05,.30,.62),vec3(.10,.62,.56),smoothstep(.25,.75,a+(r-.5)*.5)); g=mix(g,vec3(.36,.70,.28),smoothstep(.55,.9,a+(h1(s,6u)-.5)*.6)); o=mix(g,uPal[5+int(z%6u)],.30); m=o; if(h1(s,5u)<.10) o=mix(uPal[11],vec3(1.),.3); }
    else if(w==4){ vec3 g=mix(vec3(.95,.66,.12),vec3(.90,.32,.10),smoothstep(.25,.75,a+(r-.5)*.6)); o=mix(g,uPal[15+int(z%5u)],.25); m=o; if(h1(s,5u)<.10) o=mix(uPal[11],vec3(1.),.3); }
    else if(w==5){ o=mix(uPal[13],vec3(.92,.70,.24),.5)*(.8+.4*r); m=mix(uPal[13],vec3(.92,.70,.24),.5); met=.9; }
    else if(w==6){ int i=int(floor(u.x)); o=(i&1)==0?mix(uPal[11],vec3(1.),.4):hue11(z+uint(i>>1)*3u); m=o; }
    else if(w==25){ ivec2 i=ivec2(floor(u)); o=((i.x+i.y)&1)==0?mix(uPal[11],vec3(1.),.3):mix(c.mid,c.ivory,.22); m=o; }
    else if(w==26){ float x=u.y*4., f=abs(fract(u.x)-.5)*2.; int i=int(x+f*1.1); o=i>=4?mix(uPal[11],vec3(1.),.4):hue11(z+uint(i)*4u); m=o; }
    else { o=hue11(z+uint(w)); m=o; }
    o*=.80+.36*h1(s,7u); float g=1.-smoothstep(.035,.075+fw*.45,e); o=mix(o,mix(m,uPal[11],.10)*.93,far); g*=1.-far; o=mix(o,mix(uPal[11],vec3(.80,.76,.68),.6)*.62,g); h=1.-g; bk=.0035*(1.-far); if(met<.1) met=.42*(1.-g);
    n=normalize(n+(vec3(h1(s,8u),h1(s,9u),h1(s,10u))-.5)*.34*(1.-far)); return o; }
  if(w==15){ /* scales of glazed clay, like the back of a dragon */
    float fw=length(fwidth(u)), far=smoothstep(.35,1.1,fw), r0=ceil(u.y)+1., x=u.x+.5*mod(r0,2.), dx=fract(x)-.5, ed=u.y-(r0-1.12-sqrt(max(0.,.25-dx*dx))); bool up=ed>0.; if(!up){ r0-=1.; x=u.x+.5*mod(r0,2.); dx=fract(x)-.5; } s=hsh(uint(int(floor(x))+4096)*131u+uint(int(r0)+4096)); float v=vn3(p*1.1+float(z%16u))+.25*(h1(s,3u)-.5)*(1.-far); o=mix(mix(vec3(.10,.42,.66),vec3(.16,.66,.50),smoothstep(.2,.5,v)),mix(vec3(.62,.36,.66),vec3(.93,.52,.30),smoothstep(.6,.85,v)),smoothstep(.45,.65,v)); o=mix(o,uPal[5+int(z+uint(v*6.))%6],.32);
    o*=.82+.34*h1(s,4u)*(1.-far); float sh=up?smoothstep(0.,.10+fw,ed):smoothstep(-.02,-.30,ed)*.75+.25; o*=mix(mix(.55,1.05,sh),.90,far); h=mix(up?.6+.4*sh:.25,.5,far); bk=.010*(1.-far); met=.65; return o; }
  if(w==21){ /* rough stones, as they came out of the hill */
    vec3 q=p*vec3(8.5,10.,8.5); float fw=length(fwidth(q)), far=smoothstep(.6,1.8,fw), e=cut(q+5.1,s), a=vn3(p*19.); o=mix(vec3(.60,.46,.31),vec3(.78,.66,.48),h1(s,4u))*(.72+.45*a); o=mix(o,uPal[3],.22); float g=(1.-smoothstep(.02,.16+fw*.4,e))*(1.-far); o=mix(o,vec3(.27,.20,.14),g*.75); h=mix(smoothstep(0.,.35,e),.6,far)+.18*a*(1.-far); bk=.014*(1.-far); return o*mix(1.,.93,far); }
  if(w==28){ float a=vn3(p*vec3(3.,1.,3.)); o=mix(mix(vec3(.10,.14,.34),uPal[0],.4),daylit(p)*.42,.45)*(.7+.6*a); vec2 q=fract(p.xz*7.)-.5; s=hsh(uint(int(floor(p.x*7.))+512)*77u+uint(int(floor(p.z*7.))+512)); float g=(1.-smoothstep(.06,.12,length(q-(vec2(h1(s,1u),h1(s,2u))-.5)*.6)))*step(h1(s,3u),.45)*(1.-smoothstep(.2,.7,length(fwidth(p.xz*7.)))); o=mix(o,vec3(1.,.84,.45),g); glow=g; return o; }
  if(w==12||w==13||w==16||w==20||w==27){ /* sandstone, limestone, and the stone of the grove, which takes the color of the windows */
    float a=vn3(p*2.6), b=vn3(p*vec3(11.,17.,11.)), fw=length(fwidth(p*17.)); b=mix(b,.5,smoothstep(.4,1.2,fw)); o=w==12?mix(vec3(.80,.66,.46),uPal[3],.35):w==13?mix(vec3(.88,.79,.64),uPal[11],.30):mix(vec3(.90,.86,.78),uPal[11],.35); o*=.80+.20*a+.18*b; h=b*.6; bk=.003;
    if(w>=16){ float hi=smoothstep(.2,4.2,p.y); vec3 l=daylit(p+vec3(0.,0.,p.y*.35)); float k=w==27?.82*smoothstep(.35,.75,vn3(vec3(p.x*1.2,3.,p.z*1.6))):.48+.32*smoothstep(.35,.75,vn3(p*.9+3.)); k*=.45+.65*smoothstep(.0,1.7,abs(p.x)); o=mix(o,o*(l*1.35+.12),k); if(w!=27) o*=.86; if(w==20){ o*=fract(u.x*.5)<.5?1.12:.70; float g=1.-smoothstep(.12,.62,u.y+.20*(b-.5)); o=mix(o,mix(uPal[13],vec3(1.,.80,.36),.6),g*.85); met=g*.8; glow=.30*g; } if(w==27){ o*=.90; vec2 g=abs(fract(u)-.5); float f=max(fwidth(u.x),fwidth(u.y)), j=smoothstep(.47-f,.49+f*.5,max(g.x,g.y))*(1.-smoothstep(.3,.8,f)); o*=1.-.35*j; h=1.-j; met=.5; } } return o; }
  if(w==17){ /* stained glass: one side of the grove has the colors of the morning, the other those of the evening */
    vec3 q=p*vec3(5.5,4.2,5.5); float fw=length(fwidth(q)), far=smoothstep(.6,1.8,fw), e=cut(q+2.7,s), r=h1(s,4u); vec3 l=daylit(p+vec3(0.,0.,(r-.5)*2.6*(1.-far)+p.y*.5)); l=mix(l,h1(s,5u)<.10?vec3(1.,.97,.80):hue11(s),(h1(s,5u)<.10?.8:.16)*(1.-far)); o=l*(.70+.60*h1(s,6u)*(1.-far)+.3*far); o*=.90+.14*sin(uT2*.21+r*40.); float g=(1.-smoothstep(.03,.07+fw*.5,e))*(1.-far); o=mix(o,vec3(.05,.045,.06),g*.92); glow=1.; return o*1.12; }
  if(w==22){ o=mix(vec3(1.,.93,.70),uGlowC,.25)*1.1; glow=1.; return o; }
  if(w==18){ /* plaster like water with the light on it, strewn with round tiles */
    vec3 q=p*10.; float fw=length(fwidth(q)), far=smoothstep(.5,1.5,fw), e=cut(q+9.,s), a=vn3(p*vec3(.9,.7,.9)+2.), b=vn3(p*2.6); o=mix(mix(vec3(.93,.92,.86),vec3(.50,.74,.80),smoothstep(.35,.62,a)),mix(vec3(.56,.72,.44),vec3(.93,.72,.42),b),smoothstep(.52,.80,a)); o=mix(o,c.mid,.18); o*=.90+.14*b; vec3 d=mix(hue11(s),vec3(.24,.50,.78),.35); float g=smoothstep(.26,.32+fw*.2,e)*step(.45,h1(s,5u)); o=mix(o,mix(d,o,far*.7),g*.85); h=g; bk=.003*(1.-far); met=.3*g; return o; }
  if(w==19){ /* six-sided paving with the swirls of the sea in it */
    vec2 a=vec2(1.,1.7320508), g1=mod(u,a)-a*.5, g2=mod(u+a*.5,a)-a*.5; bool one=dot(g1,g1)<dot(g2,g2); vec2 g=one?g1:g2, i=u-g; vec2 ag=abs(g); float e=.5-max(ag.x,dot(ag,vec2(.5,.8660254))), fw=length(fwidth(u)), far=smoothstep(.25,.8,fw); s=hsh(uint(int(floor(i.x*2.+.5))+4096)*97u+uint(int(floor(i.y*2.+.5))+4096)); float t=length(g-.18*vec2(cos(h1(s,2u)*6.28),sin(h1(s,2u)*6.28))), l=sin(t*30.+atan(g.y,g.x)*2.); l=mix(l,0.,smoothstep(.06,.18,fw)); o=mix(vec3(.42,.58,.56),mix(vec3(.62,.64,.56),uPal[3],.4),h1(s,3u)); o*=.92+.13*l; float j=(1.-smoothstep(.012,.035+fw,e))*(1.-far); o*=1.-.45*j; h=(.5+.3*l)*(1.-j); bk=.004*(1.-far); met=.15; return o; }
  if(w>=32&&w<40){ /* a window: panes with a cross between them, a curtain or two, and in some of them somebody has a lamp on at night */
    vec2 q=u-.5; float a=h1(uint(w)*37u+z,3u), fw=length(fwidth(u)), sky=smoothstep(-.4,.5,q.y+.35*sin(q.x*5.+a*9.)*.3+.22*(vn3(p*2.3)-.5)); vec3 g=mix(mix(vec3(.05,.09,.16),uPal[0],.4),mix(vec3(.38,.60,.78),uPal[4],.25),sky*.72); float cu=a<.55?1.:0., cx=abs(q.x)-(.22+.10*sin(q.y*4.+a*6.)); vec3 cl=mix(hue11(z+uint(w)),uPal[11],.45)*(.62+.25*sin(q.x*70.)*(1.-smoothstep(.02,.08,fw))); g=mix(g,cl*.8,cu*smoothstep(0.,.02+fw,cx)); vec3 warm=mix(vec3(1.,.72,.34),vec3(1.,.86,.56),q.y+.5); float on1=a<.62?1.:0.; g=mix(g,mix(warm,cl*1.3,cu*smoothstep(0.,.02+fw,cx)*.6),uNight*on1);
    float bar=min(abs(q.x),min(abs(q.y-.12),abs(abs(q.x)-.27)+step(q.y,.12)*9.)), b=1.-smoothstep(.014,.020+fw*.7,bar); o=mix(g,mix(uPal[1],vec3(.20,.13,.09),.5),b*.92); h=b; bk=.004; met=.6*(1.-b); glow=uNight*on1*(1.-b)*.95; return o; }
  if(w==14){ o=mix(vec3(.075,.078,.085),uPal[0],.3); met=.5; return o; }
  if(w==23){ float a=vn3(p*3.1), b=vn3(p*15.); o=mix(vec3(.20,.36,.13),vec3(.46,.55,.20),a*.6+b*.4); o=mix(o,c.mid,.10)*(.75+.4*b); h=b; bk=.012*(1.-smoothstep(.02,.08,length(fwidth(p)))); return o; }
  if(w==24){ float a=vn3(vec3(p.xz*4.,uT2*.25)), b=vn3(vec3(p.xz*9.+3.,uT2*.35)); o=mix(vec3(.08,.42,.55),vec3(.55,.88,.88),smoothstep(.45,.8,a*.6+b*.5)); h=a; bk=.006; met=.9; return o; }
  o=c.mid; return o; }
#endif
${BREAK_F}
#ifdef GLITCH
${GLITCH_F}
#endif
void main(){
  if(uHalf.x!=0.&&(vW.x-uHalf.y)*uHalf.x<0.) discard;                       // a totem: each side draws its own half
  for(int i=0;i<uCutN;i++) if(dot(uCut[i].xyz,vW)<uCut[i].w) discard;           // a slice between two mirrors, or what a window lets through
  if(uCutN<0){ int k=0; for(int i=0;i<-uCutN;i++) if(dot(uCut[i].xyz,vW)>uCut[i].w) k++; if(k==-uCutN) discard; }           // or everything but what lies beyond a window
  if(uClip.w>-90.&&dot(uClip.xyz,vB)<uClip.w) discard;                       // what stands between us and a doorway into another world
  if(uBreak.x>0.&&gone(vP,vW,vQ,uOwn>0)) discard;
  if(uOwn==2&&uGrow<1.){ ivec3 g=ivec3(floor(vP*26.)); if(h1(hsh(uint(g.x+512)+hsh(uint(g.y+512)+hsh(uint(g.z+512)))),2u)>uGrow*1.02) discard; }
  vec3 n=normalize(vN), V=uEye-vB; if(uBall!=0.) V=normalize(tip(V,-1.)); else { float c=cos(vA.y),s=sin(vA.y); V=vec3(V.x,c*V.y-s*V.z,s*V.y+c*V.z); c=cos(vA.x);s=sin(vA.x); V=vec3(c*V.x+s*V.y,c*V.y-s*V.x,V.z); V=normalize(V); } int mode=vK.x, m=vK.y&255; bool port=false, still1=vK.y>255; float fpx=max(length(dFdx(vP)),length(dFdy(vP))), big1=1.05; int fl1=0; vec4 sc1=vec4(0.); vec2 sb=vec2(0.); float em=0., pat=-1.; vec3 lit=vec3(1.,.70,.34); float own1=0., h=.3, met=0., bk=.004, id=h1(uint(vK.z),21u); vec3 col;
  Set c; c.mid=vC[0]; c.deep=vC[1]; c.gold=vC[2]; c.ivory=vC[3]; c.a1=vC[4]; c.a2=vC[5];
  if(vK.w==1){
    if(dot(n,V)<0.) n=-n;    /* the host wears a patchwork: cells, each with its own cloth, joined by a beaded gold seam */
    vec3 q=vP*uPatch+vec3(3.1,7.7,1.3), f=fract(q); ivec3 b=ivec3(floor(q)); float d1=9.,d2=9.; ivec3 c1=b; vec3 r1=vec3(0),r2=r1;
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec3 g=ivec3(x,y,z); vec3 r=vec3(g)+.15+.7*h33(b+g+vK.z%13)-f; float d=dot(r,r); if(d<d1){d2=d1;r2=r1;d1=d;r1=r;c1=b+g;} else if(d<d2){d2=d;r2=r;} }
    float e=dot(.5*(r1+r2),normalize(r2-r1))/uPatch;
    uint s=hsh(uint(c1.x+64)+hsh(uint(c1.y+64)+hsh(uint(c1.z+64)+uint(vK.z))));
    c=pick(s,1); m=frac(CLOTH[int(h1(s,12u)*14.)],s,2); id=h1(s,21u);
    vec3 a=pow(abs(normalize(vQ)),vec3(22.)); a/=a.x+a.y+a.z; float T=uHostTile*(h1(s,13u)<.4?1.5:1.); vec2 fl=crawl(vec2(0),0,id);
    vec3 w=texture(uAtl,vec3(vP.zy*T+fl,m)).rgb*a.x+texture(uAtl,vec3(vP.xz*T+fl,m)).rgb*a.y+texture(uAtl,vec3(vP.xy*T+fl,m)).rgb*a.z;
    vec2 v=texture(uAtl,vec3(vP.zy*T+fl,acc(m))).rg*a.x+texture(uAtl,vec3(vP.xz*T+fl,acc(m))).rg*a.y+texture(uAtl,vec3(vP.xy*T+fl,acc(m))).rg*a.z;
    col=paint(w,v,c,h); bk=.007; if(uFlo.x+uFlo.y>0.) fl1=flows(s,0.); if(fl1==0&&uLive>0.) col=drift(col,id);
    float seam=(1.-smoothstep(.018,.024,e)), px=fwidth(e); 
    float bead=.5+.5*sin((vP.x+vP.y*1.3+vP.z*.8)*190.); bead=mix(bead,.5,smoothstep(.002,.008,px));
    vec3 sc=mix(uPal[13],uPal[11],smoothstep(.55,.8,bead)); if(uFlo.x>=.98&&fl1==1) { seam=0.; e=9.; } sc1=vec4(sc,seam); sb=vec2(1.1+.3*bead,(1.-smoothstep(.026,.030,e))*(1.-seam)*.85); if(fl1==0){ col=mix(col,sc,seam); h=mix(h,sb.x,seam); met=seam; if(seam>.5) id=.5;
    col=mix(col,uPal[0],sb.y); }
    pat=h; em=(1.-smoothstep(.16,.52,vU.y))*(.75+.25*sin(uT2*3.+vP.y*4.))*.8;
    if(fl1==0) col*=mix(uPal[0]*.75+.04,vec3(1.),smoothstep(.12,.78,vU.y));      // hollows go dark, so the form reads
  } else if(mode==1||mode==2||mode==10){
    if(mode==10) col=mix(uPal[11],vec3(1.),.25); else if(mode==1){
#ifdef TILE
      int fk=vK.y&65279; if(fk>=61440&&fk<61520){ if(fk>=61448&&fk<61456){ col=aged(fk-61448,vP,vU,c,uint(vK.z),met,own1); }
      else if(fk<61456){ /* steel and bone that look the same in every palette, stained and worn: bonework.js */
        int w=fk-61440; vec3 q=vP*2.1; float a=vn3(q), b=vn3(q*5.3+a*2.), g=vn3(vec3(q.x*9.,q.y*1.4,q.z*9.)); col=w==0?vec3(.235,.268,.280):w==1?vec3(.42,.46,.47):w==2?vec3(.78,.74,.63):w==3?vec3(.50,.45,.37):w==4?vec3(.060,.066,.074):w==5?vec3(.40,.37,.31):vec3(.46,.36,.21); col*=.56+.52*a+.36*b*g; col=mix(col,vec3(.13,.105,.075),smoothstep(.56,.80,a*.7+g*.4)*(w==2||w==3||w==5?.55:.30)); col=mix(col,c.mid*dot(col,vec3(.5)),.20); met=w==1||w==6?1.:w==0?.55:w==4?.75:w==5?.45:.12; }
      else { /* flat paint: neighbors differ, and one thing has other colors than the next: canvas.js */ int w=fk-61456, z=int(hsh(uint(((vK.z-vK.y)&8388607)>>6))%11u); float lum=dot(uGrd,vec3(.3,.59,.11)); bool dim=lum<.34; vec3 gr=dim?uGrd*1.5+.025:uGrd*.88; /* on a dark ground the lines are light */ if(w==(dim?18:16)) col=mix(uPal[0]*.30,vec3(.05,.045,.06),.6); else if(w==16||w==18) col=mix(uPal[11],vec3(1.),.2); else { int i=(z+(w>19?w-20:w)*4)%11; col=i<6?uPal[5+i]:uPal[9+i]; if(w==17){ col=gr; id=.42; } if(w>19) col=mix(gr,col,.50); if(w==17||w>19){ vec2 p=(vW.xz+uAt)*95.; float fw=length(fwidth(p)); col*=.97+.05*sin(p.x)*sin(p.y)*(1.-smoothstep(.6,2.2,fw))+.05*vn3(vec3(vW.x+uAt.x,0.,vW.z+uAt.y)*1.7); } } } }
    else
#endif
      col=(vK.y|256)==60256?mix(uPal[0]*.16,vec3(.035,.03,.045),.6):m>248?coral(m,c.mid):c.mid; } else { col=c.gold; col=mix(uPal[13],col,smoothstep(.335,.365,dot(col,vec3(.33)))); met=1.; }
    h=0.; bk=0.;
#ifdef TILE
    if(mode==1&&(vK.y&65279)==61440&&vU.x>-90.){ /* the walls: ducts side by side, bound together, with a plate, a round lid or slats here and there */
      vec2 g=vU*vec2(1.,1.), cell=floor(g*vec2(.5,.5)), f=fract(g*.5); uint s=hsh(uint(int(cell.x)+64)*211u+uint(int(cell.y)+64)); float r=h1(s,1u), fw=max(length(fwidth(g)),1e-4), d=0.;
      float duct=sqrt(max(0.,1.-pow(fract(g.y*2.)*2.-1.,2.))), ring1=smoothstep(.30,.42,abs(fract(g.x)-.5)); d=mix(duct*.75,1.,ring1*.55*duct);
      vec2 e=abs(f-.5); if(r<.20){ float l=length((f-.5)*vec2(1.,1.)); d=l<.44?(.55+.45*smoothstep(.0,.05,abs(l-.30))*step(l,.42)-.30*step(l,.12)):d*.6; } else if(r<.38){ float in1=step(max(e.x,e.y),.42); d=mix(d*.55,.35+.65*abs(fract(f.x*6.)-.5)*2.*step(max(e.x,e.y),.36)+.4*step(.36,max(e.x,e.y)),in1); } else if(r<.50){ float in1=step(max(e.x,e.y),.44); d=mix(d,.72+.28*step(length(abs(f-.5)-.36),.035),in1); }
      d=mix(d,.62,smoothstep(.35,1.3,fw)); h=d; bk=.020*(1.-smoothstep(.25,1.,fw)); col*=.24+1.75*d; met=.35+.35*d; }
    if(mode==1){ int fk=vK.y&65279; if(fk>=61520&&fk<61568){ float sheen; col=tiled(fk-61520,vP,vU,c,uint(vK.z),n,h,bk,sheen,own1); met=sheen; int w=fk-61520; if(w==12||w==13||w==16||w==19||w==21||w==23||w==27||w==28) id=.10+.029*float(w); } }
#endif
#ifdef FUR
    if(mode==1){ int fk=vK.y&65279; if(fk>=61600&&fk<61632){ float sheen; int w=fk-61600; uint z=uint((vK.z-fk)>>6); col=coat(w,vL,vP,vU,vS,c,z,V,n,h,bk,sheen,own1); met=sheen; if(w<11) id=fract(float(z%89u)*.137+.05*float(w==1||w==5||w==7?1:0)); else if(w==16) id=.31; } }
#endif

  } else if(mode==5){ col=uPal[0]*.7; h=0.; bk=0.; em=id<.7?.9:0.; }
  else if(mode==9){ if(dot(n,V)<0.) discard; col=uPal[0]*.4; h=0.; bk=0.; port=uGate>.5; }
  else if(mode==11){ vec3 q=vW+vec3(uAt.x,0.,uAt.y); bool rose=abs(n.z)>.5; float k=floor(q.z/4.+.5); col=rose?glass((q.xy-vec2(0.,5.6))/1.05,floor(q.z/4.)*2.+901.,uT2,0.):glass(vec2(q.z-k*4.,q.y-3.1)/1.15,k*2.+(q.x>0.?1.:0.),uT2,0.); h=0.; bk=0.; pat=dot(col,vec3(.33)); }
  else if(mode==12){
    /* the mirror ball: every little glass shows the piece of the floor, or of the ceiling, that it is turned to */
    vec3 e=normalize(vL); float c0=uT2*.085, rows=26., th=acos(clamp(e.y,-1.,1.))/3.14159*rows, i=floor(th), m1=max(3.,floor(2.*rows*sin((i+.5)/rows*3.14159)+.5)), ph=(atan(e.z,e.x)+c0)/6.2831853*m1, j=floor(ph)+.5; float a=j/m1*6.2831853-c0, b=(i+.5)/rows*3.14159; vec3 f=vec3(sin(b)*cos(a),cos(b),sin(b)*sin(a)); f=dot(f,n)<.2?n:f; f=normalize(f+(h33(ivec3(int(i),int(mod(j,m1)),3))-.5)*.07);
    vec3 r=reflect(-V,f), q=vW+vec3(uAt.x,0.,uAt.y); vec2 g=vec2(fract(ph),fract(th)); float fw=max(fwidth(e.y),length(fwidth(e.xz)))*rows*.32, line=smoothstep(0.,.10+fw,min(min(g.x,1.-g.x),min(g.y,1.-g.y))); vec2 p=q.xz+r.xz*(r.y<0.?q.y:2.*uDisco.x-q.y)/max(abs(r.y),.06); float rz=length(vec2(p.x,p.y-floor(p.y/uDisco.y+.5)*uDisco.y));
    uint wl=hsh(uint(int(floor(r.y*7.))+64)*97u+uint(int(floor(atan(r.z,r.x)*3.2))+64)); vec3 wc=uPal[5+int(h1(wl,1u)*6.)]*.55+spots(q+r*1.8-vec3(uAt.x,0.,uAt.y))*.35; col=mix(wc,tiles(p,r.y<0.?0.:1.)*1.05,(1.-smoothstep(1.9,2.3,rz))*smoothstep(.04,.2,abs(r.y))); col+=vec3(1.,.97,.9)*(pow(max(0.,dot(r,normalize(vec3(.6,.5,-.6)))),40.)+pow(max(0.,dot(r,normalize(vec3(-.7,-.3,.6)))),40.)); col=mix(uPal[0]*.3,col,mix(line,.8,clamp(fw*1.4-.3,0.,1.))); n=f; h=0.; bk=0.; pat=dot(col,vec3(.33)); ball=line; }
  else if(mode==13){ vec2 q=vW.xz+uAt, g=abs(fract(q/.34)-.5); float fw=max(fwidth(q.x),fwidth(q.y))/.34, e=max(g.x,g.y), in1=1.-smoothstep(.44-fw,.44+fw,e); lit=tiles(q,vW.y>uDisco.x?1.:0.)*mix(1.12,.72,smoothstep(.0,.44,e)); col=mix(uPal[0]*.5,lit,mix(in1,.8,clamp(fw*2.-.6,0.,1.))); lit=col; em=1.; h=0.; bk=0.; pat=dot(col,vec3(.33)); }
  else if(mode==17){ /* liquid iron: it runs, and a dark skin breaks up on it. Bars and doors only glow, and that slowly */ int hk=vK.y&255; bool run1=hk==0||hk==8, deep1=hk==1||hk==4||hk==5; vec3 q=run1?vec3(vU.x*3.4,vU.y*2.1-uT2*.34,uT2*.13):vec3(vL*3.+uT2*.10); float a=vn3(q), b=vn3(q*2.7+vec3(a*1.6,0.,3.)), k=smoothstep(.50,.74,a*.62+b*.48); col=mix(mix(uHot3,uHot2,.45),mix(uHot2,uHot1,.55),smoothstep(.30,.72,b)); col=mix(col,uHot1,smoothstep(.64,.84,b)*.8); col=mix(col,uHot3*.36,k*(run1?.85:.30)); if(deep1) col=mix(mix(uHot2,uHot3,.35)*(.75+.35*b),uHot3*.20,smoothstep(.10,hk==1?.92:.5,vL.y+a*.22)); lit=col; em=1.; h=0.; bk=0.; pat=.3+.4*b; }
  else if(mode==18){ /* a ball that rolls: a mirror, plain or with a tint, or glass with ribbons of color in it. What it shows comes further down */ vec3 e=normalize(vL); h=0.; bk=0.; if((vK.y&255)==0){ vec3 q=c.mid/max(.3,max(c.mid.r,max(c.mid.g,c.mid.b))); col=id<.50?vec3(.97,.98,1.):id<.68?vec3(1.,.84,.52):mix(vec3(1.),q,.62); }
    else { float w=vn3(e*2.6+id*9.)*2.2+e.y*2.6, a=atan(e.z,e.x)*2.+w*2., b=sin(a), f=sin(a*.5+1.3+w), fw=fwidth(b)+.02; col=mix(c.mid,c.deep,.35); col=mix(col,c.ivory,smoothstep(.42-fw,.42+fw,b)); col=mix(col,c.a1,smoothstep(.72-fw,.72+fw,b)); col=mix(col,c.a2,smoothstep(.55-fw,.55+fw,f)); } pat=dot(col,vec3(.33)); }
  else if(mode==19){
    vec2 q=vL.xz, gx=dFdx(q), gy=dFdy(q), q0=q; float size=sqrt(uDm.x*uDm.y), road=1.; vec2 way1=vec2(0.);
    if(uDn.y>.5&&uDn.y<1.5){ vec2 s=vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.); q*=s; gx*=s; gy*=s; if(q.y>q.x){ q=q.yx; gx=gx.yx; gy=gy.yx; } road=min(q.y/.80,(uDn.w-q.x)/.72); way1=q; q/=uDm.xy; gx/=uDm.xy; gy/=uDm.xy; }
    mat2 back=mat2(uDm.z,uDm.w,-uDm.w,uDm.z); float k1=1., v=0., w1=1., deep=9., fine=9., px=0.; vec2 at=q, a1=gx, a2=gy; uint s=77u, s0=0u; bool done=false; float fines=0., open=1., f0=1., px0=0.; vec2 at0=q;
    for(int l=0;l<(uDn.y>1.5?0:9);l++){
      vec2 sh=uDs.xy+(l>0?uDs.zw:vec2(0.)); bool first=uDm.z<=uDm.w; float sm=min(uDm.z,uDm.w), bg=max(uDm.z,uDm.w); vec2 oc=vec2(1.,-1.)+sh, os=sh;
      vec2 p=q-(first?oc:os), d=around2(p), u=back*d/sm; float kk=sm; bool c1=first; vec2 cell=(p-d)*.5;
      if(max(abs(u.x),abs(u.y))>1.){ c1=!first; kk=bg; p=q-(c1?oc:os); d=around2(p); vec2 e=vec2(d.x<0.?2.:-2.,d.y<0.?2.:-2.); float b=99.; vec2 d0=d; for(int j=0;j<4;j++){ vec2 t=d0+e*vec2(j&1,j>>1), x=back*t/bg; float r=max(abs(x.x),abs(x.y)); if(r<b){ b=r; u=x; d=t; } } cell=(p-d)*.5; }
      k1*=kk; a1=back*a1/kk; a2=back*a2/kk; q=u; vec2 cc=c1?uDc.xy:uDc.zw; v+=w1*cc.y; w1*=cc.x; float e=(1.-max(abs(u.x),abs(u.y)))*k1*size, pw=max(length(a1),length(a2)); /* how much of a square one pixel is */
      if(!done){ if(l==0){ if(uDn.y<.5) road=min(road,e/.86); } deep=min(deep,e+(1.-open)*.3); if(open<1.) fine=min(fine,e/(k1*size)+open*.3); s=hsh(s*31u+uint(int(cell.x)+32)*64u+uint(int(cell.y)+32)+(c1?4096u:0u)); if(2.*k1*size<uDn.x||l>=7){ done=true; at=u; px=pw; } else if(2.*k1*size<uDn.x*1.085){ /* only just cut: the whole one still shows through */ float f=smoothstep(1.,1.085,2.*k1*size/uDn.x); if(f<f0){ f0=f; s0=s; at0=u; px0=pw; } open*=f; } }
      else { fines=1.-smoothstep(.10,.28,pw); if(fines<=0.) break; fine=min(fine,mix(9.,e/(k1*size),fines)); if(k1*size<.30) break; }
    }
    /* the city that is turned inside out (spherical.js). uDm: the ring, the exponent, how far the inside is turned, from ring to ring; uDs: from street to street, how far below the middle of a ball its plain lies, where the first ring is.
       A point goes back out of every ring it is in, to where it came from. ks: how much larger a pixel is there */
    float ks=1., haze=0.; vec3 thin1=vec3(0.);
    /* the bowl without an edge (sheets.js). vU: where in the disc. uDm: how far beside the first street one stands and how high up in the rows, how long 1 is, uDs.x: which row that is. Every row of the plan has twice as many squares as the next one up */
    if(uDn.y>2.5){ float r2=min(dot(vU,vU),.99999), e=1.-vU.y, dd=2./(vU.x*vU.x+e*e), x=vU.x*dd+uDm.x, y=max(e*dd-1.,1e-6), lv=uDm.y+log2(y), n0=floor(lv), w=exp2(n0-uDm.y); q0=vU; ks=2.*uDm.z/(1.-r2); px=length(fwidth(vU))*ks; vec2 t=vec2(x/w*2.,(lv-n0)*2.), id2=floor(t), f=t-id2; float dl=min((.5-abs(f.x-.5))*.5*uDm.z*w/y,(.5-abs(f.y-.5))*.34657*uDm.z);
      float nr=mod(n0+uDs.x,10.); s=hsh(uint(int(mod(id2.x,16.)))+hsh(uint(int(nr*2.+id2.y)+91))); v=nr*.3+id2.y*.15; thin1=cloth6(v)*.85; at=f*2.-1.; way1=vec2(x/w,lv-n0)*uDm.z*vec2(1.,.7); road=dl/.40; deep=dl-.40; haze=smoothstep(.5,2.4,px); px*=.55; w1=0.; }
    else if(uDn.y>1.5){ bool orb=(vK.y&255)==1; q0=orb?uDs.y*vL.xz/max(-vL.y,1e-4):vW.xz+uAt-vec2(0.,uDs.z); q=q0; float rg=9.; if(!orb) for(int l=0;l<4;l++){ vec2 c0=floor(q/uDm.w+.5)*uDm.w, d=q-c0; float r=max(length(d),.02); rg=min(rg,abs(r-uDm.x)/.75); if(r>=uDm.x) break; float f=pow(uDm.x/r,uDm.y/(uDm.y-1.)); d=mat2(cos(uDm.z),-sin(uDm.z),sin(uDm.z),cos(uDm.z))*d; q=c0+d*f; ks*=f; v+=.37; }
      vec2 cell=floor(q/uDs.x), g=q-(cell+.5)*uDs.x; float dl=uDs.x*.5-max(abs(g.x),abs(g.y)); s=hsh(uint(int(cell.x)+4096)+hsh(uint(int(cell.y)+4096))); thin1=cloth6(v+.18)*.85; v+=h1(s,3u)*.5; at=g/(uDs.x*.5-uDs.w); way1=q; road=min(dl/uDs.w,rg); deep=min(dl-uDs.w,(rg-1.)*.75); px=length(fwidth(q0))*ks*.4; haze=smoothstep(.35,1.5,px); w1=0.; }
    v+=w1*.5; vec3 hue=cloth6(v); c=pick(s,1); m=frac(CLOTH[int(h1(s,12u)*14.)],s,2); id=h1(s,21u); float T=2.; vec2 fl=crawl(vec2(0.),0,id);
    c.mid=mix(c.mid,hue,uDn.z); c.a1=mix(c.a1,cloth6(v+.33),uDn.z*.7); vec2 u=(at*.5+.5)*T+fl; vec3 w=textureGrad(uAtl,vec3(u,m),vec2(px*.5*T,0.),vec2(0.,px*.5*T)).rgb; vec2 vv=textureGrad(uAtl,vec3(u,acc(m)),vec2(px*.5*T,0.),vec2(0.,px*.5*T)).rg; col=paint(w,vv,c,h);
    if(f0<1.){ Set c0=pick(s0,1); int m0=frac(CLOTH[int(h1(s0,12u)*14.)],s0,2); float h0; c0.mid=mix(c0.mid,hue,uDn.z); c0.a1=mix(c0.a1,cloth6(v+.33),uDn.z*.7); vec2 u0=(at0*.5+.5)*T+crawl(vec2(0.),0,h1(s0,21u)); vec2 g0=vec2(px0*.5*T,0.); vec3 w0=textureGrad(uAtl,vec3(u0,m0),g0,g0.yx).rgb; vec2 v0=textureGrad(uAtl,vec3(u0,acc(m0)),g0,g0.yx).rg; col=mix(paint(w0,v0,c0,h0),col,f0); h=mix(h0,h,f0); }
    float fw=max(fwidth(q0.x)+fwidth(q0.y),1e-5)*(uDn.y>1.5?ks:uDn.y>.5?1.:size); col=mix(col,hue*(.40+.75*h),uDn.z*.6); float ln=1.-smoothstep(.014,.034,fine); col=mix(col*.84,uPal[0]*.8,ln*.62*min(1.,.2/fw));
    /* a kerb round every block, and paving on the wide streets */
    float thin=min(1.,.09/fw), kerb=(1.-smoothstep(.055-fw*.5,.055+fw,deep))*thin; col=mix(col,uPal[13]*.9,kerb); h=mix(h,1.1,kerb); met=kerb*.8;
    if(road<1.){ vec2 g=(uDn.y>.5?way1:back*(q0*uDm.xy))*5.4; float ro=floor(g.y); g.x+=.5*mod(ro,2.); vec2 e=abs(fract(g)-.5); float f=fw*5.4, jt=smoothstep(.40-f,.47+f*.5,max(e.x,e.y))*(1.-smoothstep(.3,.9,f)); uint z=hsh(uint(int(floor(g.x))+4096)+hsh(uint(int(ro)+4096))); vec3 st=mix(uPal[5+int(h1(z,1u)*3.)],uPal[11],.30+.30*h1(z,2u))*.72; st=mix(st,uPal[0]*.6,jt*.85); id=.35; float rim=smoothstep(.90-fw,.90+fw*.5,road)*thin; st=mix(st,uPal[13],rim); col=st; h=mix(1.-jt,1.2,rim); met=rim*.8; }
    if(haze>0.){ col=mix(col,thin1,haze); h*=1.-haze; met*=1.-haze; } bk=.004*(1.-haze); pat=road<1.?.4:h; if(uLive>0.) col=drift(col,id); }
  else if(mode==20){ int k=vK.y&255; vec3 d=k==5?vec3(vW.x+uAt.x,vW.y,vW.z+uAt.y):normalize(vL); float f=length(fwidth(d)), g; if(k==7) f=length(fwidth(vU.x)); col=globe(k,d,f,k==5?7u:uint(vK.z),c,uT2,vU,h,g); if(k==7&&g<0.) discard; bk=k==5?.075:k==7?0.:(k==0?.085:.020)*vS.x*(1.-smoothstep(.02,.09,f)); id=.5; pat=.2+.6*dot(col,vec3(.33)); if(k==3){ em=g; lit=col*1.3; } if(uLive>0.) col=drift(col,.4); }
  else if(mode==14){ col=(vK.y&255)==250?mix(uGlowC,vec3(1.,.93,.72),.35)*1.08:(vK.y&255)==251?vec3(1.,.74,.10):neon(vK.y&255); lit=col*1.25; em=1.; h=0.; bk=0.; }
  else if(mode==15){ /* paving that shines by itself: rows of stones, each a little different */ vec2 q=vU*vec2(1.,1.); float ro=floor(q.y); q.x+=.5*mod(ro,2.); vec2 e=abs(fract(q)-.5); float fw=max(fwidth(vU.x),fwidth(vU.y)), jt=smoothstep(.40-fw,.47+fw*.5,max(e.x,e.y)); uint s=hsh(uint(int(floor(q.x))+4096)+hsh(uint(int(ro)+4096))); col=mix(uPal[11],mix(uGlowC,uPal[17],.35),.25+.55*h1(s,1u)); col=mix(col,col*mix(uPal[13],uPal[1],.35),jt*(1.-smoothstep(.3,.9,fw))*.8); h=1.-jt; bk=.003; em=.55; lit=col*1.1; pat=.3+.4*(1.-jt); }
  else if(mode==16){
    /* somebody's own picture (relief.js): its colors, and over them as much ornament as was asked for, cut in where the picture is light or dark */
    vec3 t=texture(uPic,vU).rgb, b=textureLod(uPic,vU,uPicK.z).rgb; float l=dot(t,vec3(.299,.587,.114)), lb=dot(b,vec3(.299,.587,.114)); t=mix(t,ramp(l),uPicK.y); int k=int(lb*4.99); uint s=hsh(uint(k)+91u); m=frac(CLOTH[int(h1(s,12u)*14.)],s,2);
    c.mid=t; c.deep=t*.42; c.gold=mix(t,uPal[13],.42)*1.12; c.ivory=mix(t,uPal[11],.55); c.a1=mix(t,uPal[15+k%5],.45); c.a2=mix(t,uPal[15+(k+2)%5],.45); vec2 u=crawl(vP.xz*uPicK.w,0,h1(s,21u)); float h2; vec3 w=texture(uAtl,vec3(u,m)).rgb; vec2 v=texture(uAtl,vec3(u,acc(m))).rg; vec3 o=paint(w,v,c,h2);
    col=mix(t,o,uPicK.x); h=mix(l*.5,h2,uPicK.x); bk=.005; if(uLive>0.) col=drift(col,h1(s,21u)*.6); pat=l; }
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
    if(uFlo.x+uFlo.y>0.&&mode==0&&still1){ big1=uOwn==2?.7:min(.7,max(vS.x,max(vS.y,vS.z))*.95); if(big1>.05) fl1=flows(uint(vK.z),uOwn==2?normalize(vQ).y:0.); }
    vec2 u=vU.x<-90.?vU:crawl(vU,mode,id); float k=1.;
    if(vU.x<-90.){ vec3 a=abs(vL*0.+normalize(cross(dFdx(vL),dFdy(vL)))), q=vL*vS; u=a.x>a.y&&a.x>a.z?q.zy:a.y>a.z?q.xz:q.xy; vec2 ss=a.x>a.y&&a.x>a.z?vS.zy:a.y>a.z?vS.xz:vS.xy; float sz=min(ss.x,ss.y); k=clamp(1./max(sz*2.,.02),2.5,12.)*vU.y; u=crawl(u*k+.5,mode,id); }
    vec3 w=texture(uAtl,vec3(u,m)).rgb; vec2 v=texture(uAtl,vec3(u,acc(m))).rg; col=paint(w,v,c,h);
    /* close to a fractal there is always a smaller one inside it */
    if(m>63){ float mag=length(fwidth(u))*256., z=1.-smoothstep(.35,1.1,mag); if(z>0.){ vec2 g1=dFdx(u)*5.,g2=dFdy(u)*5.; float h2; vec3 f2=paint(textureGrad(uAtl,vec3(u*5.,m),g1,g2).rgb,textureGrad(uAtl,vec3(u*5.,acc(m)),g1,g2).rg,c,h2); col=mix(col,f2,z*.42*(w.r+.35*(1.-w.r))); } } bk=.35*min(vS.x,min(vS.y,vS.z))*.06; bk=clamp(bk,.0008,.006);
    /* a second, finer layer: pin-dots over the ground, as in the prints */
    vec2 g=fract(u*9.)-.5; float fw=length(fwidth(u))*9.; float dt=(1.-smoothstep(.17,.27,length(g)))*(1.-smoothstep(.25,.7,fw)); col=mix(col,mix(c.gold,c.ivory,.5),dt*w.r*.75);
    if(uLive>0.) col=drift(col,id); pat=max(h,dt*w.r*.75);
  }

#ifdef FLOW
  if(fl1>0){ bool ho=vK.w==1; if(fl1==1){ if(ho) c=pick(uint(vK.z),1); col=curls(vP,normalize(vQ),big1*uFlo.z,uint(vK.z),c,fpx,h,met,id); bk=.011*big1*uFlo.z; } else { col=marble(ho||uOwn==2?vP:vP/max(big1*2.,.2),h,id); bk=.004; }
    pat=h; if(uLive>0.) col=drift(col,id); if(ho){ col=mix(mix(col,sc1.rgb,sc1.a),uPal[0],sb.y); h=mix(h,sb.x,sc1.a); met=max(met,sc1.a); if(sc1.a>.5) id=.5; col*=mix(uPal[0]*.75+.04,vec3(1.),smoothstep(.12,.78,vU.y)); } }
#endif
  if(vK.w==3){ em=1.; if(uDisco.w>0.) lit=neon(vK.z%5); }
  if(bk>0.&&uRelief>0.) n=bump(n,h,bk*uRelief);
${LIES}  float gem=0., rim=0., rim2=0.; vec3 gn1=n, gn2=n, tint=vec3(1.), qg=vec3(0.); if(uGem.x>0.&&uMono<.5&&mode!=6&&vK.w!=3&&(mode<11||mode==16)&&(uGem.y>1.5||(vK.w==1||mode==7||mode==16)==(uGem.y<.5))){
    gem=uGem.x*(1.-snow); bool big=vK.w==1||mode==7||mode==16; float sz=max(vS.x,max(vS.y,vS.z)); vec3 q=big?vP*uGem.z*3.7:vL*max(1.4,min(4.5,sz*uGem.z*8.)); q=vec3(.80*q.x+.60*q.y,.80*q.y-.60*q.x,q.z)*vec3(1.35,.62,1.2); uint w; float e=cut(q+31.7,w); vec3 g=normalize(vN); if(dot(g,V)<0.) g=-g; vec3 r1=vec3(h1(w,4u),h1(w,5u),h1(w,6u))-.5; gn1=normalize(g+r1*(big?1.5:.9)); if(dot(gn1,V)<.05) gn1=normalize(gn1+V*(.06-dot(gn1,V)));
    float fw=length(fwidth(q)); rim=(1.-smoothstep(.0,.035+fw*.9,e))*(1.-smoothstep(.35,1.1,fw)); /* what lies behind the front facets: others, further in, seen bent. They slide as one moves past, and that is what looks like depth */
    uint w2; vec3 q2=q*1.25+refract(-V,gn1,.66)*(big?1.1:.7)+7.3; float e2=cut(q2,w2); gn2=normalize(-g+(vec3(h1(w2,4u),h1(w2,5u),h1(w2,6u))-.5)*1.9); rim2=(1.-smoothstep(0.,.05+fw*1.2,e2))*(1.-smoothstep(.30,.9,fw)); qg=q2;
    float nv1=clamp(dot(gn1,V),0.,1.); vec3 film=.5+.5*cos(6.2831853*(vec3(.02,.30,.62)+nv1*.85+h1(w,7u)*.30+h1(w2,7u)*.22)); vec3 pc=c.mid/max(.35,max(c.mid.r,max(c.mid.g,c.mid.b))); tint=mix(mix(vec3(.66,.80,1.),vec3(.82,.76,1.),h1(w2,8u)),film,.26); tint=mix(tint,pc,.10+.35*uGem.w); }
  /* light: a key with a real shadow, a sky, and very little gloss */
  vec4 sp=uSVP*vec4(vW+normalize(vN)*.006*uShB,1.); vec3 su=sp.xyz*.5+.5; float sh=0.; float px=1./float(textureSize(uShd,0).x);
  for(int y=0;y<2;y++)for(int x=0;x<2;x++) sh+=texture(uShd,vec3(su.xy+(vec2(x,y)-.5)*px*1.4,su.z-.0009)); sh*=.25; vec2 ed=abs(su.xy-.5)*2.; sh=mix(sh,.8,smoothstep(.86,1.,max(ed.x,ed.y))); if(uUnd>0.) sh=mix(sh,.92,smoothstep(1.68,1.95,-vW.y)); /* where the light only grazes a wall, shadows grow long and ragged */ if(uShG>0.) sh=mix(1.,sh,smoothstep(.16,.46,abs(dot(normalize(vN),uSun))));
  float nl=dot(n,uSun), sky=.5+.5*n.y; if(uTube.w>0.){ vec2 rr=uTube.xy-vW.xy; vec3 in1=vec3(rr/max(length(rr),1.5),0.); sky=.5+.5*dot(n,in1); nl=dot(n,normalize(in1*.72-vec3(0.,0.,uTube.z*.7))); sh=.96; } if(uOwnUp.w>0.){ sky=.5+.5*dot(n,uOwnUp.xyz); nl=dot(n,normalize(uOwnUp.xyz*.8+uSun*.45)); sh=.96; } float lam=clamp(nl,0.,1.); lam=mix(lam,smoothstep(-.02,.42,nl),uFlat)*sh*(1.-.22*uWx.x-.26*uWx.y-.40*uWx.z);
  vec3 amb=mix(uShade,vec3(.88,.90,.95),.25+sky*.6);
  vec3 L=amb*mix(.74,.84,uFlat)+vec3(.60,.565,.50)*lam*uKey;
  if(uNave>0.) L=amb*mix(.54,.64,uFlat)+stained(vW)*lam*2.1*uKey;
  if(uDisco.w>0.){ vec2 q=vW.xz+uAt; q.y-=floor(q.y/uDisco.y+.5)*uDisco.y; float in1=1.-smoothstep(1.6,3.4,length(q)), hi=2.*uDisco.x; vec3 bx=vec3(0.,uDisco.x,0.)-vec3(vW.x+uAt.x,vW.y,q.y); float nb=dot(n,normalize(bx));
    vec3 up=(tiles(vW.xz+uAt,0.)*.6+neon(1)*.18)/(1.25+vW.y*vW.y*2.2)*(.55-.45*n.y), dn=(tiles(vW.xz+uAt,1.)*.6+neon(3)*.18)/(1.25+(hi-vW.y)*(hi-vW.y)*2.2)*(.55+.45*n.y);
    L=amb*vec3(.27,.24,.34)*(.75+.25*nb)+vec3(.20,.18,.21)*uKey*max(0.,nb)*mix(.55,1.,sh)+(up+dn)*mix(.35,1.,in1)+spots(vW)*smoothstep(-.05,.5,nb)*mix(.4,1.,sh)*uKey*1.25; }
  /* lamps down the middle of a hallway */
  if(uLamp.w>0.){ float z0=floor((vW.z+uLamp.z)/uLamp.y+.5)*uLamp.y-uLamp.z; float g=0.; for(int i=-1;i<2;i++){ vec3 l=vec3(-uLampX,uLamp.x,z0+float(i)*uLamp.y)-vW; float d=length(l); g+=(.35+.65*clamp(dot(n,l/d),0.,1.))/(1.+2.6*d*d)*(1.-smoothstep(uLamp.y*.9,uLamp.y*1.45,abs(l.z))); } L=L*mix(.62,.8,uFlat)+vec3(1.,.86,.64)*g*uLamp.w*.62; }
  if(uSeaF>0.){ float up=.35+.65*clamp(n.y,0.,1.), c0=caustic(vW.xz+uAt+vW.y*vec2(.31,.17),uT2*.55); L*=mix(vec3(1.),uStreet.w>0.?vec3(.42,.68,.80):vec3(.58,.86,.95),uSeaF); L+=uSeaF*c0*(uStreet.w>0.?.62:1.)*up*vec3(.42,.62,.56)*sh; }
  if(uNight>0.&&uDisco.w<=0.){
    vec3 N=vec3(.23,.28,.46)*(.55+.45*sky)+vec3(.34,.43,.66)*lam; if(uLamp.w>0.) N=L*vec3(.50,.40,.36)*.95+vec3(.02,.03,.08);
    if(uTube.w>0.){ float r=length(uTube.xy-vW.xy); N=N*.8+vec3(1.,.70,.40)*(.30+.70*clamp(nl,0.,1.))*1.9/(1.+.030*r*r); }
    if(uOwnUp.w>0.) N=N*.8+vec3(1.,.70,.40)*(.25+.75*clamp(nl,0.,1.))*uOwnUp.w;
    if(uStreet.w>0.){ N*=.66; vec2 P=vec2(uStreet.x), a=vW.xz+uAt, q=a-floor(a/P+.5)*P, sg=vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.); float g=0.; for(int i=0;i<4;i++){ vec2 e=sg*uStreet.y; if((i&1)==1) e.x=sg.x*(uStreet.x-uStreet.y); if(i>1) e.y=sg.y*(uStreet.x-uStreet.y); vec3 l=vec3(e.x-q.x,uStreet.z-vW.y,e.y-q.y); float d=length(l); g+=(.3+.7*clamp(dot(n,l/d),0.,1.))/(.10+3.4*d*d); } N+=vec3(1.,.66,.34)*min(g,2.2)*uStreet.w; }
    L=mix(L,N,uNight); }
  /* a light deep inside, or at the far end of a world: it comes from behind and below what is outermost */
  if(uGa>0.){ vec3 l=uGl.xyz-vW; float d=length(l), k=(.22+.78*clamp(dot(n,l/max(d,1e-3))*.6+.4,0.,1.))/(1.+1.7*d*d/(uGl.w*uGl.w)); L=L*mix(1.,.66,uGa)+mix(uGlowC,vec3(1.),.22)*k*1.55*uGa; }
  /* the foundry: light from the channel that runs along the way, and from the doors on both sides */
  if(uForge.w>0.){ vec3 w=vec3(vW.x+uAt.x,vW.y,vW.z+uAt.y); vec2 d=vec2(uForge.z-w.x,-.55-w.y); float r=length(d), g=(.22+.78*max(0.,dot(n.xy,d/max(r,.05))))/(.75+2.4*r*r)*.8; float z0=floor(w.z/uForge.x)*uForge.x; for(int s=-1;s<2;s+=2){ vec3 l=vec3(float(s)*uForge.y,-.02,z0+uForge.x*.5)-w; float e=length(l), k=float(s)*3.+floor(w.z/uForge.x)*1.7; g+=(.18+.82*max(0.,dot(n,l/max(e,.05))))/(.55+1.1*e*e)*(1.-smoothstep(uForge.x*.32,uForge.x*.5,abs(l.z)))*(.90+.10*sin(uT2*2.1+k)); } L=L*.86+mix(uHot1,uHot2,.78)*g*1.05*uForge.w; }
  L*=uDimK; float sh1=max(uNight,uGa*.9); vec3 o=col*L; o=mix(o,lit*(.75+.35*clamp(dot(n,V),0.,1.)),em*sh1); if(mode==15) o=mix(o,col*1.08,.5*(1.-uNight*.4)); float top=max(o.r,max(o.g,o.b)); if(top>1.) o=mix(o/top,vec3(1.),.35*(1.-1./top));   // keep the hue when it is bright
  if(own1>0.) o=mix(o,col*mix(1.12,.84,uNight),own1);      /* glass with the day behind it */
  if(mode==11) o=col*mix(1.18,.80,uNight); if(mode==12) o=col; if(mode==13||mode==14||mode==17) o=min(lit,1.2); if(mode==14&&(vK.y&255)==251) o=col*mix(.62,1.12,clamp(.45+.35*n.y+.30*dot(n,uSun),0.,1.));      /* a key to be found: gold, also in the shade */
 
  if(mode==20&&(vK.y&255)<5){ /* it has a day side and a night side, and air that catches the light at its edge */ int k=vK.y&255; float a=dot(normalize(vN),uSun), day=smoothstep(-.62,.30,a); o*=mix(.36,1.12,day); if(k==3) o=mix(o,lit,em*.9); float r=pow(1.-clamp(dot(n,V),0.,1.),2.6); o+=(k==1?mix(c.ivory,uGlowC,.4)*.45:k==2?vec3(.35,.62,1.)*.95:k==4?vec3(.55,.80,1.)*.5:vec3(0.))*r*(.12+.88*day); }
  if(mode==18){ /* the picture as it is without the balls, folded together: ahead in the middle of its half, behind too, the sides at the rim. Where there is only sky, lights */
    vec3 r=reflect(-V,n), rv=uVR*curled(r); vec2 u=.5+.49*rv.xy/(1.+abs(rv.z)); vec2 ts=vec2(textureSize(uEnv,0)); float lod=clamp(log2(max(length(dFdx(u*ts)),length(dFdy(u*ts)))),0.,6.); vec3 e=textureLod(uEnv,u,lod).rgb, sk=studio(r)*mix(.75,.45,uNight)+uPal[5]*.10; e=mix(sk,e,smoothstep(.0,.035,max(e.r,max(e.g,e.b))));
    float fr=pow(1.-clamp(dot(n,V),0.,1.),4.), low=mix(.50,1.,smoothstep(-.95,-.10,n.y)), sp=pow(clamp(dot(r,uSun),0.,1.),90.)*sh; bool gl1=(vK.y&255)==1; e=pow(e,vec3(.92))*1.12*low; { /* a lamp or two of its own, whatever there is to mirror */ float a=atan(r.x,r.z); e+=vec3(.95,.98,1.)*(smoothstep(.86,.96,sin(a*2.+.7+r.y*1.3))*smoothstep(.02,.45,r.y)*(1.-smoothstep(.80,.92,r.y))*.55+smoothstep(.93,.97,r.y)*.35)*mix(1.,.5,uNight); } o=gl1?mix(col*L*1.02,e,.10+.75*fr)+vec3(1.,.98,.94)*(sp*1.4+.30*smoothstep(.93,.97,dot(r,normalize(uSun+vec3(-.5,.5,.2))))):e*mix(col,vec3(1.),fr*.7)+vec3(1.,.98,.94)*sp*1.6; o=min(o,1.2); pat=dot(o,vec3(.33)); }
  vec3 H=normalize(uSun+V); float nv=clamp(dot(n,V),0.,1.);
  if(mode!=18) o+=(met*.55+.10)*uSheen*pow(clamp(dot(n,H),0.,1.),met>.5?26.:60.)*sh*vec3(1.,.93,.78)*(1.-snow); o+=wet*(1.-pool)*pow(1.-nv,3.)*.20*vec3(.72,.80,.92)*(1.-.5*uNight);
  o+=uGlowC*pow(1.-nv,3.)*.22*uSheen*(.4+.6*sky);
  if(gem>0.){
    vec3 R=reflect(-V,gn1); float f=.05+.95*pow(1.-clamp(dot(gn1,V),0.,1.),4.); vec3 bend=sin(qg.yzx*1.7+qg)*.22, T0=refract(-V,gn1,.66), B0=reflect(T0,gn2)+bend; vec3 a1=studio(normalize(B0)), a2=studio(normalize(B0+gn2*.16)), thru=vec3(a1.r,mix(a1.g,a2.g,.5),a2.b); R=normalize(R+bend*.5); float shade1=mix(.55,1.,sh)*(.55+.45*clamp(dot(gn1,uSun)*.5+.6,0.,1.))*mix(1.,.62,uNight);
    vec3 z=thru*tint*1.25+col*L*mix(.03,.62,uGem.w)+tint*.03; z=mix(z,studio(R)*1.15,clamp(f+.10,0.,1.)); z*=shade1; z+=rim*mix(vec3(1.),tint,.35)*.55*shade1+vec3(1.,.98,.95)*pow(clamp(dot(gn1,H),0.,1.),70.)*sh*2.; z+=rim2*tint*.20*shade1; z+=uGlowC*uGa*.35*(1.-f);
    float m1=max(z.r,max(z.g,z.b)); if(m1>1.) z=mix(z/m1,vec3(1.),.5*(1.-1./m1)); o=mix(o,z,gem*(1.-em)); }
#ifdef GLITCH
  if(uGk>0) glitched(o,em,id,n,V,c,L);
#endif
  float al=em*sh1; if(mode==12) al=.30*pat; if(mode==13) al*=.22; if(mode==14) al*=.8; if(mode==18) al=0.; if(mode==17) al*=.55;
  if(uMono>0.){
    /* for the pen: the ornament as black and white, times the light. Two kinds of piece: black on white, and white on black */
    float k=dot(col,vec3(.3,.59,.11)), a=pat<0.?(mode==2||mode==10?1.:mode==1?smoothstep(.0,.02,fract(id*5.)-.4):smoothstep(.16,.30,k)):fract(id*9.7)<.62?1.-smoothstep(.34,.52,pat)*.96:smoothstep(.34,.52,pat); if(vK.w==1) a=smoothstep(.10,.24,pat); if(mode==16) a=smoothstep(.10,.66,pat*(1.-.45*uPicK.x*(1.-smoothstep(.1,.5,h)))); if(mode==5) a=0.; if(mode==7) a=smoothstep(.28,.44,pat);
    al=clamp(a*clamp(dot(L,vec3(.33))*1.02,0.,1.)+em*uNight,0.,1.)*.88;
    vec3 q=vW+vec3(uAt.x,0.,uAt.y); float b=vn3(q*1.15+vec3(0.,uT2*.05,uT2*.03))*.66+vn3(q*3.1)*.24+vn3(q*13.)*.10; if(uBleed>0.&&b<mix(.14,.90,uBleed)) al=1.;
  }
  oC=vec4(o,al); vec3 vn=uVR*curled(n); oN=vec4(normalize(vn).xy*.5+.5,id*.98+.01,port?.667:pool>.5&&uMono<.5?.851:1.); if(uBreak.x>3.5){ oC.rgb=oC.rgb*2.1+.05; oN=vec4(.5,.5,.5,1.); }
}`;
/* the same, with ornament that flows (curls.js). It takes the card longer to prepare, so that happens in the background, and only once somebody wants it */
export const flowing = S => (S.paisley || 0) + (S.marble || 0) > 0, withFlow = f => f.replace(HEAD, HEAD + '#define FLOW\n'), GLITCHY = new Set(['signal', 'pixels', 'copies', 'missing', 'corrupt']), TILED = new Set(['canvas', 'bonework', 'mansion', 'mosaic', 'grove', 'casas', 'cats']), /* which of the four programs a picture needs: 1 ornament that flows, 2 the tile, stone and paint of a few worlds, which nobody else has to wait for, 4 the fur of the cats, 8 what the glitch cities do */ clothOf = S => (flowing(S) ? 1 : 0) + (S.place === 'cats' ? 4 : TILED.has(S.place) ? 2 : GLITCHY.has(S.place) ? 8 : 0), dressed = (f, k) => { if (k & 1) f = withFlow(f); if (k & 8) return f.replace(HEAD, HEAD + '#define GLITCH\n'); return k & 6 ? f.replace(HEAD, HEAD + (k & 4 ? '#define FUR\n' : '#define TILE\n')) : f; }, /* which program the sky needs: 0 the plain one, 1 that of skies.js, and each of skies2.js has its own */ highSky = S => FAR[S.bg] || (S.bg === 'web' || S.bg === 'evening' || S.bg === 'space' ? 1 : 0), withSky = (f, k) => f.replace(HEAD, HEAD + (k > 1 ? '#define NEWSKY ' + k + '\n' : '#define SKY\n'));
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
uniform sampler2D uC, uD, uN, uA; uniform vec2 uNF, uFull, uOff, uCen; uniform vec3 uVoid, uGlow; uniform float uInk, uInkW, uAO, uSat, uCon, uVig, uZoom, uBgAmt, uHalo, uGrain, uHaze, uSpan, uTone, uSides; uniform vec4 uFog, uIn; uniform float uWide; uniform sampler2D uP; uniform vec2 uTurn, uPan; uniform int uBg; uniform float uSd; uniform float uNight, uSea, uMono, uBleed, uT2, uSkyT, uGa; uniform vec4 uGc; uniform vec4 uAir, uWx, uPj, uLie; uniform vec3 uCe, uCx, uCy, uCz; uniform int uWn, uWf; uniform sampler2D uW, uL; uniform float uLone, uRib, uVi, uBack;
/* for two eyes: how far the backdrop is shifted, and what a thing at distance z is shifted by. uDome: a headset looks round, so there the backdrop is a sphere (on, the way that is ahead, one pixel). uHub, uHubN: where the wheel hangs */
uniform vec2 uSky; uniform vec3 uDeep, uDome, uHubN; uniform vec4 uHub;
out vec4 o;
float vn2(vec2 p){ ivec2 i=ivec2(floor(p))+4096; vec2 f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(hsh(uint(i.x)+hsh(uint(i.y))),3u),h1(hsh(uint(i.x+1)+hsh(uint(i.y))),3u),f.x),mix(h1(hsh(uint(i.x)+hsh(uint(i.y+1))),3u),h1(hsh(uint(i.x+1)+hsh(uint(i.y+1))),3u),f.x),f.y); }
float lz(ivec2 q){ float d=texelFetch(uD,clamp(q,ivec2(0),textureSize(uD,0)-1),0).r; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(2.*d-1.)*(uNF.y-uNF.x)); }
vec4 nn(ivec2 q){ return texelFetch(uN,clamp(q,ivec2(0),textureSize(uN,0)-1),0); }
vec3 dec(vec4 a){ vec2 v=a.xy*2.-1.; return vec3(v,sqrt(max(0.,1.-dot(v,v)))); }
uniform vec2 uGat;${GLITCH_P}${AIR}vec3 tile(vec2 u,int m,Set c,float lod){ float h; vec3 k=paint(textureLod(uAtl,vec3(u,m),lod).rgb,textureLod(uAtl,vec3(u,acc(m)),lod).rg,c,h); return k; }
/* a sky that is a fractal all the way down: space folded and turned inside out, again and again. It drifts, and never comes to an end */
vec3 heaven(vec2 u,float px,vec3 v,bool pale){
  float t=uSkyT*.04+uSd*.37, k0=1.13+.07*sin(t*1.3), a0=.5+.12*sin(t*.6); vec2 p=mat2(cos(a0),sin(a0),-sin(a0),cos(a0))*(u*2.9)+vec2(.42+.30*sin(t*.7),.36+.26*cos(t*.53)); float s=2.9; vec3 col=v*(pale?1.:.85);
  { /* the wide gaps each hold one great medal */ vec2 g=floor(.5*p+.5+.5), c=mod(p,2.)-1.; float l=length(c), R=.93, f=px*s; uint q=hsh(uint(int(g.x)+512)+hsh(uint(int(g.y)+512)+uint(uSd)*13u)); if(l<R+f){ Set k=pick(q,h1(q,6u)<.5?2:0); vec3 m=tile(c/R*.485+.5,int[5](69,73,66,70,68)[int(h1(q,8u)*5.)*int(step(.001,uFrac))],k,log2(max(1.,px*s/R*.485*256.))); if(uFrac<=0.) m=tile(c/R*.485+.5,MEDS[int(h1(q,8u)*17.)],k,log2(max(1.,px*s/R*.485*256.))); m=mix(m,uPal[13],smoothstep(R*.965-f,R*.965+f,l)); col=mix(col,mix(v,m,pale?.40:.52),1.-smoothstep(R-f,R+f,l)); } }
  for(int i=0;i<9;i++){ p=-1.+2.*fract(.5*p+.5); float r2=max(dot(p,p),1e-4), r=sqrt(r2), f=px*s*1.1, seen=1.-smoothstep(.12,.7,f); if(seen<=0.) break;
    uint q=uint(i)+uint(uSd)*7u; vec3 a=uPal[15+int(h1(q,3u)*5.)], b=uPal[5+int(h1(q,4u)*6.)]; float amt=seen*(pale?.55:.72);
    /* a wheel in every middle: rings, petals and an eye */
    float R=.52, pt=.5+.5*cos(atan(p.y,p.x)*(8.+4.*float(i%3))), d=1.-smoothstep(R-f,R+f,r), in2=1.-smoothstep(R*.70-f,R*.70+f,r), pe=1.-smoothstep(-f*2.,f*2.,r-R*(.38+.27*pt)), ey=1.-smoothstep(R*.20-f,R*.20+f,r);
    vec3 w=mix(uPal[0],b,.55); w=mix(w,mix(a,uPal[0],.45),in2); w=mix(w,mix(a,uPal[11],.35),pe); w=mix(w,uPal[13],ey); w=mix(w,uPal[13],1.-smoothstep(.016,.016+f*1.5,min(abs(r-R),abs(r-R*.70)))); col=mix(col,mix(v,w,amt),d);
    float k=k0/r2; p*=k; s*=k; }
  /* the gold threads the wheels hang on */
  float web=min(abs(p.x),abs(p.y))/s; col=mix(col,mix(v,uPal[13],.6),(1.-smoothstep(px*.6,px*2.,web))*.55); return col; }
/* the vortex: two sets of patterned bands, woven over and under each other, that wind down into a light */
vec3 vortexSky(vec2 u,float px,vec3 v,bool pale){
  float r=max(length(u),1e-4), a=atan(u.y,u.x)/6.2831853, N=26., k=N/6.2831853, lr=log(r)*(1.+.10*sin(uSkyT*.05))+uSkyT*.045, tw=.55*log(r+.05); float s=a*N+lr*k+tw, q=a*N-lr*k*.72+tw; float i=floor(s), j=floor(q), fs=s-i, fq=q-j, f=px/r*k*1.4; bool up=mod(i+j,2.)<.5; float ws=1.-smoothstep(.41-f,.41+f,abs(fs-.5)), wq=1.-smoothstep(.41-f,.41+f,abs(fq-.5)); float ld=log2(max(1.,f*256.));
  vec3 col=v*.30; for(int p=0;p<2;p++){ bool first=(p==0)!=up; float w=first?ws:wq, t=first?fs:fq, l=first?q:s, c=first?fq:fs; if(w<=0.) continue; uint h=hsh(uint(int(mod(first?i:j,N)))+(first?31u:97u)+uint(uSd)*7u); Set m=pick(h,h1(h,6u)<.4?2:0);
    vec3 x=tile(vec2(l*.5,(t-.09)/.82),frac(BANDS[int(h1(h,8u)*11.)],h,2),m,ld); float e=abs(t-.5)*2.; x=mix(x,uPal[13],smoothstep(.66,.70,e)*(1.-smoothstep(.76,.80,e))); float sd=(.55+.45*sqrt(max(0.,1.-e*e*1.3)))*(p==0?.62:.80+.28*sin(c*3.14159)); col=mix(col,x*sd,w*(p==0||e<.86?1.:1.)); }
  col=mix(v,col,pale?.72:.95); float g=exp(-r*7.5), far=1.-smoothstep(.02,.42,r); col=mix(col,uGlow*(.75+.45*g),far*.78); col=mix(col,vec3(1.,.985,.94)*(pale?1.:1.08),smoothstep(.10,.015,r)); return col; }
/* clouds and waves, row before row, every crest a curl. The nearer rows drift faster */
vec3 cloudSky(vec2 u,float px,vec3 v,bool pale){
  float d=.150, y0=.30; vec3 top=mix(v,uPal[6],pale?.10:.25), low=mix(uGlow,uPal[4],.4); vec3 col=mix(low,top,smoothstep(.12,1.05,u.y)); { vec2 q=u-vec2(.42,.56); float r=length(q); int m=frac(MEDS[int(h1(uint(uSd)+3u,1u)*17.)],uint(uSd)+3u,1); Set k=pick(uint(uSd)+3u,2); k.mid=uGlow; if(r<.17){ col=mix(tile(q/.17*.47+.5,m,k,log2(max(1.,px/.17*128.))),uGlow,.35); col=mix(col,uPal[13],smoothstep(.150,.158,r)); } else { float ray=.5+.5*cos(atan(q.y,q.x)*24.+uSkyT*.05); col+=uGlow*(.16+.16*ray)*exp(-(r-.17)*4.5)*(pale?.3:1.); } }
  int sure=int(floor((y0-u.y)/d)); for(int a=3;a>=0;a--){ int k=sure+a; if(k<0) continue; float w=.30+.10*h1(uint(k)+uint(uSd)*5u+40u,1u), x=u.x/w+float(k)*.5+uSkyT*(.006+.004*float(min(k,8)))*(k%2==0?1.:-1.)+7.; float yb=y0-float(k)*d; bool in1=false; vec3 c=col; float best=9.;
    for(int e=1;e>=-1;e--){ float i=floor(x)+float(e); uint s=hsh(uint(int(i)+4096)+hsh(uint(k)+uint(uSd)*11u)); float R=mix(.50,.74,h1(s,1u)); vec2 q=vec2(x-i-.5,(u.y-yb)/w-.18+.10*sin(uSkyT*.12+h1(s,2u)*6.28)); float l=length(q); if(l>=R||l/R>=best) continue; best=l/R; in1=true; float side=h1(s,3u)<.5?1.:-1., an=atan(q.y,q.x*side)/6.2831853, z=l/R, sp=pow(z,.72)*3.6-an, f=fract(sp), fw=px/w/R*3.6; vec3 A=mix(uPal[5+int(h1(s,4u)*6.)],uPal[11],k<3?.45:.12), B=mix(uPal[11],uPal[12],h1(s,5u)); 
      float ln=smoothstep(.5-fw,.5+fw,f)*(1.-smoothstep(1.-fw,1.,f)); Set m=pick(s,2); vec3 pt=tile(vec2(an*12.*floor(z*3.+1.),f*2.),frac(BANDS[int(h1(s,8u)*11.)],s,2),m,log2(max(1.,fw*256.))); c=mix(mix(A,pt,.55),B,ln); c=mix(c,uPal[0],(1.-smoothstep(.03,.03+fw,min(f,abs(f-.5))))*.55); c=mix(c,uPal[13],smoothstep(.935,.945,z)); c=mix(c,uPal[0],smoothstep(.985-fw,.99,z)); c*=.72+.34*clamp(q.y/R+.5,0.,1.); }
    if(!in1&&u.y<yb){ uint s=hsh(uint(k)+uint(uSd)*3u); Set m=pick(s,0); c=tile(vec2(x*3.,(u.y-yb)/w*3.),frac(CLOTH[int(h1(s,8u)*14.)],s,2),m,log2(max(1.,px/w*768.)))*.7; in1=true; }
    if(in1){ col=mix(c,low,.55*exp(-float(k)*.42)); break; } }
  return col; }
#ifdef SKY
${SKIES}
#endif
#ifdef NEWSKY
${SKIES2}
#endif
vec3 ray(){ vec2 t=(gl_FragCoord.xy/uFull*2.-1.)*uPj.xy+uPj.zw; return normalize(uCz+uCx*t.x+uCy*t.y); }
/* once round is there and back again, so it has no seam */
vec2 dome(vec3 d){ return vec2(-asin(clamp(sin(atan(d.x,d.z)-uDome.y),-1.,1.)),asin(clamp(d.y,-1.,1.)))/1.2; }
/* which of the prints behind it are wanted: the fine pattern, the medallions, the dust */
uniform vec3 uBgArt;
vec3 back(vec2 uv){
  bool all=uDome.x>0.; uv=mat2(uTurn.x,uTurn.y,-uTurn.y,uTurn.x)*uv; float lu=all?.42:length(uv); float px=all?uDome.z:1./uFull.y; vec3 v=uVoid; float dk=dot(uVoid,vec3(.33)); bool pale=dk>.5;
  vec2 q=(uv-uCen); if(all){ vec3 d=ray(); float k=dot(d,uHubN); vec3 h=uCe+d*(dot(uHub.xyz-uCe,uHubN)/max(k,1e-3))-uHub.xyz, a=normalize(cross(uHubN,vec3(0.,1.,0.))); q=k>.02?vec2(dot(h,a),dot(h,cross(a,uHubN)))*uHub.w:vec2(99.); } float r=length(q)/uZoom, an=atan(q.y,q.x)/6.2831853; if(uSides>0.){ float w=6.2831853/uSides, a=mod(atan(q.x,-q.y)+w*.5,w)-w*.5; r*=cos(a)/(uSides<3.5?.60:uSides<4.5?.81:.92); } vec3 col=v*(pale?mix(1.03,.93,smoothstep(.1,1.,lu)):mix(1.35,.55,smoothstep(.0,.95,lu))); uv+=uPan;
  if(uBg==3) return col;
  if(uBg==4){ col=mix(col,heaven(uv,px,v,pale)*mix(1.12,.62,smoothstep(.2,1.1,lu)),min(1.,uBgAmt*1.1)); }
  else if(uBg==5) col=mix(col,vortexSky(uv-uCen,px,v,pale)*mix(1.06,.62,smoothstep(.35,1.2,lu)),min(1.,uBgAmt*1.2)); else if(uBg==6) col=mix(col,cloudSky(uv,px,v,pale)*mix(1.,.80,smoothstep(.4,1.2,lu)),min(1.,uBgAmt*1.2)); 
#ifdef SKY
  else if(uBg==7) col=webSky(all?uv-uCen:q/uZoom,all?px:px/uZoom,v,pale)*mix(1.06,.66,smoothstep(.35,1.2,lu)); else if(uBg==8) col=mix(col,eveSky(uv,px,v,pale),min(1.,uBgAmt*1.4)); else if(uBg==9) col=mix(col,deepSky(uv,px,v,pale),min(1.,uBgAmt*1.4));
#endif
#ifdef NEWSKY
  else if(uBg==NEWSKY) col=mix(col,newSky(uv,px,v,pale)*mix(1.04,.74,smoothstep(.40,1.25,lu)),min(1.,uBgAmt*1.4));
#endif
  else if(uBg<7){
  float amt=uBgAmt;
  if(uBgArt.x>.5){ /* the ground itself is printed: a net of fine figures, two sizes */
    Set k; vec3 lo=mix(v,uPal[5],pale?.18:.38), hi=mix(v,uPal[11],pale?-.25:.40); k.mid=v*(pale?1.:.85); k.deep=v*(pale?.97:.62); k.gold=mix(v,uPal[13],.50); k.ivory=hi; k.a1=lo; k.a2=mix(v,uPal[16],.42);
    float s1=7.5; vec2 g=mat2(.866,.5,-.5,.866)*uv*s1; float ld=log2(max(1.,px*s1*256.)); int m1=frac(MEDS[int(h1(uint(uSd)+5u,1u)*17.)],uint(uSd)+5u,1), m2=frac(CLOTH[int(h1(uint(uSd)+5u,2u)*14.)],uint(uSd)+6u,2);
    vec2 e=floor(g); uint q0=hsh(uint(int(e.x)+512)+hsh(uint(int(e.y)+512)+99u)); vec3 t=tile(g,(int(e.x)+int(e.y))%2==0?m1:frac(MEDS[int(h1(q0,1u)*17.)],q0,1),k,ld);
    vec3 t2=tile(uv*17.,m2,k,log2(max(1.,px*17.*256.))); col=mix(col,mix(t,t2,.35)*mix(1.12,.72,smoothstep(.2,1.,lu)),.78*amt); }
  /* medallions adrift, three sizes deep. Each turns at its own pace and floats a little, and the near ones wander further */
  if(uBgArt.y>.5&&(uBg!=1||r>.80)) for(int L=0;L<3;L++){
    float sc=L==0?11.:L==1?6.5:3.6; float at=float(L)*2.1; vec2 g=uv*sc+vec2(float(L)*17.3+uSd,float(L)*9.1)+(vec2(sin(uSkyT*.047+at),cos(uSkyT*.039+at))-vec2(sin(at),cos(at)))*(.22+.14*float(L)); ivec2 c=ivec2(floor(g)); 
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ ivec2 e=c+ivec2(x,y); uint s=hsh(uint(e.x+512)+hsh(uint(e.y+512)+uint(L)*977u)); if(h1(s,1u)>(L==2?.42:.80)) continue;
      vec2 ctr=vec2(e)+.5+(vec2(h1(s,2u),h1(s,3u))-.5)*.62; { float w=h1(s,9u)*6.28; ctr+=.09*(vec2(sin(uSkyT*.21+w),cos(uSkyT*.17+w))-vec2(sin(w),cos(w)))*.5; } float R=mix(.16,.52,pow(h1(s,4u),1.6)); vec2 d=g-ctr; float l=length(d); if(l>R*1.08) continue;
      float a=h1(s,5u)*6.28+uSkyT*(.05+.11*h1(s,10u))*(h1(s,11u)<.5?-1.:1.); d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; Set k=pick(s,h1(s,6u)<.35?2:0); vec3 t=tile(d/R*.47+.5,frac(MEDS[int(h1(s,7u)*17.)],s,1),k,log2(max(1.,px*sc/R*.5*256.)));
      float sh=.62+.5*clamp(dot(vec3(d/R,sqrt(max(0.,1.-l*l/R/R))),vec3(-.4,.55,.72)),0.,1.); t*=sh; t=mix(t,k.gold,smoothstep(R*.93,R*.96,l)); t=mix(t,uPal[0],smoothstep(R*1.0-px*sc,R*1.0+px*sc*.5,l));
      float dep=L==0?.40:L==1?.62:.85; col=mix(col,mix(v,t,dep*amt),(1.-smoothstep(R*1.08-px*sc*1.5,R*1.08,l))); } }
  if(uBgArt.z>.5&&uBg<2){ /* dust */ vec2 g=(uv+.02*vec2(sin(uSkyT*.043),1.-cos(uSkyT*.037)))*64.; ivec2 c=ivec2(floor(g)); uint s=hsh(uint(c.x+2048)+hsh(uint(c.y+2048))); vec2 d=fract(g)-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.6; if(uBg==0||r>1.05) col=mix(col,mix(uPal[11],uPal[15+int(h1(s,5u)*5.)],.5),step(h1(s,1u),.42)*(1.-smoothstep(.09,.17,length(d)*(1.+h1(s,4u)*2.)))*.65*amt); }
  }
  if(uHalo>0.){
    /* a wheel of ornament behind the head, ring by ring */
    float R=.93; if(r<R){ float n=9., k=floor(r/R*n), f=fract(r/R*n); uint s=hsh(uint(k)+uint(uSd)*131u+77u); Set c=pick(s,int(k)%3==1?2:0); float cnt=max(6.,floor(6.2831853*(k+.5)*(mod(k,2.)<.5?1.:.5))); 
      float lod=log2(max(1.,px/uZoom/R*n*256.)); int m=int(k)%2==0?frac(MEDS[int(h1(s,7u)*17.)],s,1):frac(BANDS[int(h1(s,8u)*11.)],s,2); float go=uSkyT*(.0035+.0045*h1(s,9u))*(int(k)%2==0?1.:-1.); vec3 t=tile(vec2((an+go)*cnt,f),m,c,lod); t=mix(t,uPal[13],(1.-smoothstep(.03,.06,min(f,1.-f)))); t=mix(t,uPal[0],(1.-smoothstep(.008,.022,min(f,1.-f))));
      col=mix(col,mix(v*1.1,t,.30+.42*uHalo)*(.80+.34*(1.-r/R)),min(1.,uHalo*3.)); }
    else if(r<1.22){ an=fract(an+uSkyT*.0022); float n=36., t=abs(fract(an*n)-.5)*2., lim=(1.22-r)/(1.22-R); float b=(1.-smoothstep(lim-.05,lim+.02,1.-t)); float g2=step(fract(an*n*.5),.5); vec3 rc=g2>.5?uPal[13]:uPal[15+int(h1(uint(uSd)+9u,3u)*5.)]; rc*=.82+.30*step(.62,fract(t*5.+r*14.)); rc=mix(rc,uPal[0],smoothstep(lim-.22,lim-.14,1.-t)); col=mix(col,mix(v,rc,.30+.5*uHalo),b*min(1.,uHalo*3.)); }
    col+=uGlow*(pale?.0:.20)*exp(-r*r*3.2)*uHalo;
  }
  return col;
}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy); vec2 fc=gl_FragCoord.xy+uOff; vec4 N=nn(q); vec3 col; 
  vec2 flat0=(fc-uFull*.5)/uFull.y, uvs=uDome.x>0.?dome(ray()):flat0-uSky; vec3 bg=back(uvs); float bgl=dot(bg,vec3(.3,.59,.11));
  if(uNight>0.){ vec2 g=(uvs+uPan)*46.; ivec2 c=ivec2(floor(g)); uint s=hsh(uint(c.x+2048)+hsh(uint(c.y+2048)+7u)); vec2 d=fract(g)-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.7; float st=step(h1(s,1u),.30)*(1.-smoothstep(.02,.03+.07*h1(s,4u),length(d)))*(.6+.4*sin(uT2*2.+h1(s,5u)*40.)); bg=mix(bg,bg*vec3(.34,.38,.56)+vec3(.9,.92,1.)*st,uNight); }
  float shine=0.; if(uGa>0.){ vec2 q=(flat0-uGc.xy)/uGc.z; float r2=dot(q,q); shine=(.95*exp(-r2*2.6)+.50*exp(-r2*.45))*uGc.w; bg=mix(bg*(1.-.35*uGa),mix(uGlow,vec3(1.,.98,.92),.55*exp(-r2*5.))*1.08,clamp(shine*uGa,0.,1.)); }
  if(uSea>0.) bg=mix(bg,uAir.rgb*(1.15+.9*clamp(uvs.y+uPan.y,-.9,1.2))+bg*.18,uSea*.88);
  float w=uInkW; ivec2 dx=ivec2(max(1.,floor(w+.5)),0), dy=dx.yx; float ink=0.;
  float z=lz(q), l=lz(q-dx), r=lz(q+dx), u=lz(q+dy), d=lz(q-dy); vec4 a=nn(q-dx),b=nn(q+dx),e=nn(q+dy),f=nn(q-dy);
  bool geo=N.a>.5, pool=N.a>.8&&N.a<.92; if(uWx.y>0.){ a.a=a.a>.8?1.:a.a; b.a=b.a>.8?1.:b.a; e.a=e.a>.8?1.:e.a; f.a=f.a>.8?1.:f.a; }
  float cover=(a.a+b.a+e.a+f.a)*.25;
  if(geo){
    float ao=0.,ws=0.; vec3 n0=dec(N); for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ ivec2 p=clamp(q+ivec2(x,y),ivec2(0),textureSize(uA,0)-1); float k=exp(-abs(lz(p)-z)*30.); ao+=texelFetch(uA,p,0).r*k; ws+=k; } ao/=max(ws,1e-4);
    col=texelFetch(uC,q,0).rgb; if(uGk==1||uGk==5) col=gsplit(col,q,z,gl_FragCoord.xy/uFull); vec3 tint=mix(uPal[0]*.7+.06,vec3(1.),pow(ao,uAO*(1.-.45*uVi))); col*=tint; if(uGa>0.) col=mix(col,uGlow*(.30+1.1*col),smoothstep(.30,1.05,1.-ao)*.62*uGa*(uFog.y>0.?.75:min(1.,.35+shine))); if(pool) col=mirror(gl_FragCoord.xy,z,n0,col); if(uLone>0.) col=mix(col,col*mix(uPal[0],vec3(.16),.5)*.9,.86*texelFetch(uL,q,0).r);
    float th=.010+.004*z*w*.35; float lap=max(l+r-2.*z,u+d-2.*z);          // positive where this pixel stands in front
    float back2=max(2.*z-l-r,2.*z-u-d);
    ink=max(smoothstep(th,th*3.,lap),.55*smoothstep(th,th*3.,back2));
    float nd=min(min(dot(n0,dec(a)),dot(n0,dec(b))),min(dot(n0,dec(e)),dot(n0,dec(f)))); ink=max(ink,.55*(1.-smoothstep(.1,.62,nd)));
    float idd=max(max(abs(N.b-b.b),abs(N.b-e.b)),0.); ink=max(ink,.62*step(.006,idd));
    /* tiny parts would drown in lines: ease off where every side is an edge */
    float busy=step(th*2.,abs(l-z))*step(th*2.,abs(r-z))*step(th*2.,abs(u-z))*step(th*2.,abs(d-z)); ink*=1.-.55*busy;
    ink=max(ink,(1.-cover)*.9);
    if(uFog.y>0.){ float hz=1.-exp(-pow(max(0.,z-uBack-uFog.x)/uFog.y,1.5)); vec3 air=mix(mix(uVoid*(dot(uVoid,vec3(.33))>.5?1.:1.9),uGlow,.10),uAir.rgb,uAir.w); air=mix(air,mix(uGlow,vec3(1.,.98,.92),.35)*1.05,clamp(shine*1.1,0.,1.)*uGa); col=mix(col,air,hz*uFog.z); ink*=(1.-.8*hz)*(1.-.72*smoothstep(3.5,15.,z-uBack)); }
    else { float hz=clamp((z-uSpan)/3.2+.35,0.,1.); col=mix(col,mix(uVoid*(dot(uVoid,vec3(.33))>.5?1.:1.5),uAir.rgb,uAir.w),hz*hz*mix(uHaze*.55,.8,uAir.w)*(1.-.7*uVi)); }
  } else { col=bg; ink=cover>0.?.9:0.; }
  bool way=N.a>.6&&N.a<.75; if(way) ink=0.;
  /* a land that ends melts into the sky before it does (uFog.w: where it is gone) */
  float melt=uFog.w>0.?smoothstep(.60,.96,(geo?z:min(min(l,r),min(u,d)))*length(vec3(uDome.x>0.?(gl_FragCoord.xy/uFull*2.-1.)*uPj.xy+uPj.zw:flat0*uWide,1.))/uFog.w):0.; ink*=1.-melt;
  col=mix(col,uPal[0]*.42,clamp(ink*uInk,0.,1.)); if(geo) col=mix(col,bg,melt);
  if((uNight>0.||uGa>0.)&&uMono<.5){ /* light hangs in the air round everything that shines */
    vec2 sz=vec2(textureSize(uC,0)); float b0=log2(max(1.,uFull.y/1000.)), g=0.; vec3 gc=vec3(0.); for(int i=0;i<4;i++){ float L=b0+2.2+float(i)*1.15; vec2 j=vec2(h1(uint(gl_FragCoord.x)+hsh(uint(gl_FragCoord.y)+uint(i)),1u),h1(uint(gl_FragCoord.x)+hsh(uint(gl_FragCoord.y)+uint(i)),2u))-.5; vec4 t=textureLod(uC,(gl_FragCoord.xy+j*exp2(L)*.9)/sz,L); g+=t.a*(.9+float(i)*.35); gc+=t.rgb*t.a; }
    col+=mix(vec3(1.,.62,.28),gc/max(g,1e-3),.35)*(1.-exp(-g*.75))*.62*max(uNight,uGa*.7); if(uGa>0.) col+=uGlow*shine*uGa*(1.-uNight*.5)*(geo?.07:.05); }
  if(uSea>0.){ /* sunbeams, bubbles and drifting specks */
    float far=geo?clamp((z-uBack-uSpan*.55)/(uFog.y>0.?6.:3.),0.,1.):1.; vec2 u=uvs+uPan*vec2(.5,.0); float x=u.x+u.y*.32, b=0.; for(int i=0;i<3;i++){ float k=5.+float(i)*4.3; b+=pow(max(0.,sin(x*k+uT2*(.13+.07*float(i))*(i==1?-1.:1.)+float(i)*2.1+sin(x*3.+uT2*.11))),5.); } col+=uSea*b*.17*smoothstep(-.55,.6,uvs.y)*(.25+.75*far)*vec3(.55,.95,.92);
    for(int L=0;L<2;L++){ float sc=L==0?9.:23.; vec2 g=(uvs+uPan*.6)*sc+vec2(0.,-uT2*(L==0?.75:.25)); ivec2 c=ivec2(floor(g)); uint s=hsh(uint(c.x+512)+hsh(uint(c.y+4096)+uint(L)*77u)); if(h1(s,1u)<(L==0?.13:.4)){ vec2 d=fract(g)-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.6-vec2(.08*sin(uT2*1.3+h1(s,4u)*30.),0.); float R=L==0?mix(.05,.17,h1(s,5u)):.05, l=length(d)/R; float v=L==0?smoothstep(.70,.95,l)*(1.-smoothstep(.95,1.08,l))+.9*(1.-smoothstep(.12,.24,length(d/R-vec2(-.4,.4)))):.45*(1.-smoothstep(.3,1.,l)); col=mix(col,vec3(.75,1.,.97),clamp(v*uSea*.7,0.,1.)); } } }
  vec4 fly=vec4(0.); if(uWx.x+uWx.y+uWx.w+uRib>0.) fly=texelFetch(uW,q,0);
  if(uWx.y>0.) col*=1.-uWx.y*vec3(.10,.07,.02); float fogged=0.;
  if(uWx.x+uWx.y+uWx.z>0.&&!way){ float s=uFog.y>0.?.2+uBack:max(.2,uSpan-2.6), e=uFog.y>0.?26.+uBack:uSpan+3.2; fogged=1.-exp(-bank(gl_FragCoord.xy,s,geo?clamp(z,s+.01,e):e)*(uWx.z*uWx.z*1.15+uWx.z*.12+.05*uWx.x+.09*uWx.y)*(uFog.y>0.?.80:.62)); fogged*=.94; if(uMono<.5) col=mix(col,mix(mix(uVoid,vec3(.70,.74,.80),.62),uGlow,.16)*mix(vec3(1.),vec3(.30,.34,.46),uNight),fogged); }
  if(uMono<.5) col=col*(1.-fly.a)+fly.rgb;
  float lum=dot(col,vec3(.299,.587,.114)); col=mix(vec3(lum),col,uSat); col=pow(max(col,0.),vec3(.74/uTone)); col=(col-.45)*uCon+.45;
  if(uVi>0.&&uMono<.5){ /* bright and clean, as in fresh print: open lights, full colors, no gray veil */ vec3 c=max(col,0.); float Y=dot(c,vec3(.299,.587,.114)); c=max(mix(vec3(Y),c,1.32),0.)*1.30; c=c/(1.+max(max(c.r,max(c.g,c.b))-.80,0.)*.62); c=mix(c,c*c*(3.-2.*min(c,1.)),.45); col=mix(col,c,uVi); }
  if(uMono>.5&&!way){
    float a=texelFetch(uC,q,0).a, tone; bool wet; vec2 g=uvs+uPan;
    if(geo){ wet=a>.94; float s=0.; for(int y=-1;y<1;y++)for(int x=-1;x<1;x++) s+=texelFetch(uA,clamp(q+ivec2(x,y),ivec2(0),textureSize(uA,0)-1),0).r; tone=a/.88*pow(s*.25,uAO*.9); if(uLone>0.) tone*=1.-.85*texelFetch(uL,q,0).r; float hz=uFog.y>0.?1.-exp(-pow(max(0.,z-uBack-uFog.x)/uFog.y,1.5)):0.; tone=mix(tone,uNight>.5?.0:1.,hz*uFog.z*.92); ink=min(ink*1.25,1.); }
    else { float v0=dot(uVoid,vec3(.3,.59,.11)); tone=clamp(.93-abs(bgl-v0)*mix(1.5,.8,smoothstep(.3,.7,v0)),.45,1.); tone=mix(tone,clamp((bgl-v0)*1.6,0.,.7),uNight); if(uSea>0.) tone=min(tone,.80); wet=uBleed>0.&&vn2(g*2.6+uT2*.03)*.66+vn2(g*7.)*.24+vn2(g*31.)*.10<mix(.14,.90,uBleed); }
    tone=mix(tone,uNight>.5?.25:1.,fogged); ink*=1.-fogged; if(!wet){ float u=1000./uFull.y; vec2 c=(fc+vec2(uDeep.x/(geo?z:uDeep.z)+uDeep.y,0.))*u; float wob=1.4*sin(c.x*.021+c.y*.013), h1a=abs(fract((c.x+c.y+wob)/5.6)-.5)*2., h2a=abs(fract((c.x-c.y*1.15+wob)/6.3)-.5)*2.;
      float d=smoothstep(-.16,.16,(.74-tone)*1.45-(h1a)), e=smoothstep(-.16,.16,(.44-tone)*2.0-(h2a)); d=max(max(d,e),1.-smoothstep(.06,.15,tone)); d=max(d,clamp(ink*uInk,0.,1.)); vec3 paper=mix(vec3(.955,.94,.90),vec3(.90,.92,.96),uNight); col=mix(paper,vec3(.055,.05,.065),clamp(d,0.,1.)); col=mix(col,uWx.x>0.?paper:vec3(.08),fly.a); }
  }
  vec2 vv=(fc-uFull*.5)/uFull*2.; col*=1.-uVig*(1.-.65*uVi)*.42*smoothstep(.5,1.9,dot(vv,vv));
  col+=(h1(uint(fc.x)+hsh(uint(fc.y)),3u)-.5)*uGrain*.16;
  if(way&&uIn.z>0.){ vec2 u=(((uIn.z==1.?gl_FragCoord.xy+floor(uOff+.5):fc)-uFull*.5)/uFull.y-uIn.xy)/uIn.z*vec2(uFull.y/uFull.x,1.)+.5; col=textureGrad(uP,u,vec2(1./uFull.x/uIn.z,0.),vec2(0.,1./uFull.y/uIn.z)).rgb; }      // another one inside the pupil
  o=vec4(clamp(col,0.,1.),1.);
}`;
/* echoes are light, laid over the finished picture: bright along the edges, clear in the middle */
const GLOW = HEAD + `in vec3 vB, vN; in vec2 vA; uniform vec3 uEye, uTone3; uniform float uBall; out vec4 o;
void main(){ vec3 n=normalize(vN), V=uEye-vB; if(uBall!=0.){ float a=length(vA); if(a>1e-5){ vec2 d=vA/a; float c=cos(a), s=sin(a), w=dot(n.xz,d); n=vec3(n.xz+d*(w*(c-1.)+n.y*s),n.y*c-w*s).xzy; } }
  float e=1.-abs(dot(n,normalize(V))); o=vec4(uTone3*(.12+.88*e*e*e),0.); }`;
/* those figures: only where there is something right under them to lie on */
const LONE = HEAD + `uniform sampler2D uD; uniform vec2 uNF; out vec4 o; float lz(float d){ return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(2.*d-1.)*(uNF.y-uNF.x)); }
void main(){ float z=lz(gl_FragCoord.z), s=lz(texelFetch(uD,ivec2(gl_FragCoord.xy),0).r), k=s-z; if(k<-.012-.004*z||k>.020+.006*z) discard; o=vec4(1.); }`;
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

/* two eyes on one canvas. uWay 0: each in its box (x, y, w, h). 1: one over the other, for red and cyan glasses. 2: just the first, for a headset */
const JOIN = HEAD + `uniform sampler2D uA, uB; uniform float uN; uniform int uWay; uniform vec4 uBoxA, uBoxB; uniform mat3 uRed, uCyan; out vec4 o;
vec3 at(sampler2D t,vec4 b){ vec3 c=vec3(0); for(int i=0;i<8;i++) c+=texture(t,(gl_FragCoord.xy-b.xy+vec2(float(i%4)*.25-.375,i<4?-.25:.25))/b.zw).rgb; return c/(8.*uN); }
bool in1(vec4 b){ vec2 p=gl_FragCoord.xy-b.xy; return p.x>=0.&&p.y>=0.&&p.x<b.z&&p.y<b.w; }
void main(){ if(uWay==1){ vec3 l=pow(at(uA,uBoxA),vec3(2.2)), r=pow(at(uB,uBoxB),vec3(2.2)); o=vec4(pow(clamp(uRed*l+uCyan*r,0.,1.),vec3(1./2.2)),1.); return; }
  o=vec4(in1(uBoxA)?at(uA,uBoxA):uWay==0&&in1(uBoxB)?at(uB,uBoxB):vec3(0.),1.); }`;
/* how far things are, for 32 × 18 spots of the picture: two bytes each, and a third that says whether there is anything */
const FARS = HEAD + `uniform sampler2D uD; uniform vec2 uNF; out vec4 o; void main(){ vec2 s=vec2(textureSize(uD,0)); float d=texelFetch(uD,ivec2(gl_FragCoord.xy/vec2(32.,18.)*s),0).r, z=2.*uNF.x*uNF.y/(uNF.y+uNF.x-(2.*d-1.)*(uNF.y-uNF.x)), v=clamp((log2(z)+10.)/20.,0.,1.)*255.; o=vec4(floor(v)/255.,fract(v),d<1.?1.:0.,1.); }`;

const mmul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const WHOLE = [0, 0];
const len3 = v => Math.hypot(v[0], v[1], v[2]);
const look = (e, f, X, Y) => new Float32Array([X[0], Y[0], -f[0], 0, X[1], Y[1], -f[1], 0, X[2], Y[2], -f[2], 0, -dot(X, e), -dot(Y, e), dot(f, e), 1]);
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

/* the moments that still have an echo at time t: one every GAP seconds, each LIFE seconds long */
const GAP = .5, LIFE = 3, LIVE = 6;
export const moments = (t, lean) => { const gap = lean ? GAP * 1.5 : GAP, L = [], j = Math.floor(t / gap); for (let i = 0; i <= LIVE; i++) { const at = (j - i) * gap, age = t - at; if (age < LIFE) L.push({ at, age, k: ((j - i) % 4200 + 4200) % 4200 }); } return L; };

/* lean: a phone. Smaller buffers for big pictures, so that they fit beside everything else on the card */
export function createRenderer(gl, lean) {
  const f16 = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) { const e = gl.getShaderInfoLog(o); throw new Error('Shader: ' + e); } return o; };
  const prog = (v, f, caught) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); if (caught) gl.transformFeedbackVaryings(p, caught, gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Link: ' + gl.getProgramInfoLog(p)); return named(p); }, named = p => { const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const pE = prog(VS, GLOW), pS0 = prog(VS, FS), pD = prog(VS, HEAD + 'void main(){}'), pA = prog(VQ, AO), pF0 = prog(VQ, FIN), pP = prog(VQ, SHOW), pQ = prog(VQ, SHOWS); let pW = null, pR = null, pFw = null, pFl = null, pFm = null, pL = null, dim = null, dimB = null, dimG = null; pD.dark = true; const bare = gl.createVertexArray();
  const quiet = gl.getExtension('KHR_parallel_shader_compile'); const pV = {}; const pFS = {}; let onCraft = null; /* metal and glass, each plain, and with ornament that flows or a sky of the second kind */ const pM = {}, pN = {}; const coming = {}; const heardOf = new Set();
  /* what things are made of right now: painted, until the other shaders are there */
  const matNow = S => { const m = matterOf(S); return m && pM[clothOf(S)] && pN[highSky(S)] ? m : 0; };
  /* null when all is there, else something to wait for */
  function ready(S) { const w = [], f = clothOf(S), k = highSky(S); if (matterOf(S)) { if (onCraft && !coming['matter' + f]) onCraft(); if (!pM[f]) w.push(brew('matter' + f, dressedV(f), () => surfaceOf(dressed(FS, f)), p => { pM[f] = p; })); if (!pN[k]) w.push(brew('around' + k, VQ, () => finishOf(k ? withSky(FIN, k) : FIN), p => { pN[k] = p; })); } if (f && !pV[f]) { if (f > 1 && onCraft && !coming['cloth' + f]) onCraft(true); w.push(brew('cloth' + f, dressedV(f), () => dressed(FS, f), p => { pV[f] = p; })); } if (k && !pFS[k]) w.push(brew('sky' + k, VQ, () => withSky(FIN, k), p => { pFS[k] = p; })); return w.length ? Promise.all(w) : null; }
  function brew(k, vs, fs, put) { return coming[k] ||= (async () => { const p = gl.createProgram(), s = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs()]].map(([t, x]) => { const o = gl.createShader(t); gl.shaderSource(o, x); gl.compileShader(o); gl.attachShader(p, o); return o; }); gl.linkProgram(p); if (quiet) while (!gl.isContextLost() && !gl.getProgramParameter(p, quiet.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 40)); if (gl.isContextLost()) return; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Shader: ' + (gl.getProgramInfoLog(p) || s.map(o => gl.getShaderInfoLog(o)).join())); s.forEach(o => gl.deleteShader(o)); put(named(p)); heardOf.forEach(f => f()); })(); }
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
    const T = { w, h, c, n, d, a, g, fg: fbo([c, n], d), fa: fbo([a]), fs: fbo([g]), fe: fbo([g], d) }; T.free = () => { [c, n, d, a, g, T.air, T.lone, T.m, T.bc, T.bd].forEach(t => t && gl.deleteTexture(t)); [T.fg, T.fa, T.fs, T.fe, T.fw, T.fl, T.fm, T.fb].forEach(f => f && gl.deleteFramebuffer(f)); }; return T;
  }

  /* a picture of one's own. Past its edges the card finds the mirror image */
  let pict = null, pictSize = 1; function picture(src) {
    if (pict) gl.deleteTexture(pict); pict = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, pict); if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255])); pictSize = src ? Math.max(src.width, src.height) : 1;
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT)); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  } picture(null);
  const pictured = (P, S, unit) => { if (P.u.uPic === undefined) return; bind(P, 'uPic', unit, pict); uni(P, { uPicK: [S.rprint || 0, S.rhue || 0, Math.max(0, Math.log2(pictSize) - 5.5), 1.5 * (S.tile || 1)] }); };

  /* geometry. A part's mesh is on the card once; every world has its own list of where the parts are */
  const buffers = m => { const b = gl.createBuffer(), i = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW); return { b, i, n: m.i.length, vn: m.v.length / 9 }; };
  const vao = (g, inst) => {
    const v = gl.createVertexArray(), k = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, g.b);
    [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.i);
    gl.bindBuffer(gl.ARRAY_BUFFER, k); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW); for (let j = 0; j < 5; j++) { gl.enableVertexAttribArray(4 + j); gl.vertexAttribPointer(4 + j, 4, gl.FLOAT, false, 80, j * 16); gl.vertexAttribDivisor(4 + j, 1); }
    gl.bindVertexArray(null); return { v, k, b: g.b, i: g.i, n: g.n, vn: g.vn, count: inst.length / 20 };
  };
  /* plainer copies of a mesh for when it is small on the picture: corners that fall into one box become one */
  function plainer(m, r, steps = lean ? [34, 20, 10, 5] : [20, 10, 5]) {
    /* a part may bring its own plainer copies */
    if (m.own) return m.own.map(q => { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, q.i, gl.STATIC_DRAW); return { i: b, n: q.i.length, c: q.c }; });
    if (m.i.length < 240) return []; const V = m.v, out = []; for (const c of steps) {
      const h = r * 2 / c, at = new Map(), rep = new Uint32Array(V.length / 9); for (let i = 0; i < rep.length; i++) { const o = i * 9, n = [V[o + 3], V[o + 4], V[o + 5]], a = n.map(Math.abs), k = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2, key = (Math.round(V[o] / h) + 40) + (Math.round(V[o + 1] / h) + 40) * 128 + (Math.round(V[o + 2] / h) + 40) * 16384 + (k * 2 + (n[k] > 0 ? 1 : 0)) * 2097152 + V[o + 8] * 16777216; let q = at.get(key); if (q === undefined) at.set(key, q = i); rep[i] = q; }
      const place = new Map(), spot = new Uint32Array(rep.length); for (let i = 0; i < rep.length; i++) { const o = i * 9, key = (Math.round(V[o] / h) + 40) + (Math.round(V[o + 1] / h) + 40) * 128 + (Math.round(V[o + 2] / h) + 40) * 16384; let q = place.get(key); if (q === undefined) place.set(key, q = i); spot[i] = q; }
      const I = [], had = new Set(); for (let i = 0; i < m.i.length; i += 3) { const [a, b, d] = [m.i[i], m.i[i + 1], m.i[i + 2]], s = [spot[a], spot[b], spot[d]]; if (s[0] === s[1] || s[1] === s[2] || s[0] === s[2]) continue; const id = s.sort((x, y) => x - y).join(); if (had.has(id)) continue; had.add(id); I.push(rep[a], rep[b], rep[d]); }
      if (I.length > m.i.length * .8) continue; const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW); out.push({ i: b, n: I.length, c });
    } return out;
  }
  const lib = {}; let tris = 0, solo = null, own = null, drawn = 0, tally = null, sink = null;
  const one = (seed, fam, group) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, seed, fam, 1, group, 0, 0, 0, 0]);
  const make = (k, m) => { const q = lib[k] = buffers(m); q.r = m.v.reduce((m, v, i) => i % 9 < 3 ? Math.max(m, Math.abs(v)) : m, 0); q.less = m.whole ? null : plainer(m, q.r); /* openwork would tear */ };
  let later = null; function setParts(P) { if (Object.getOwnPropertyNames(P).length > Object.keys(P).length) later = P; for (const k in P) make(k, P[k]); }          // people wait until somebody needs them
  /* a grown object on the card. far: a plainer form for when it is a long way off */
  const hostFar = lean ? 7 : 13, bakedFar = lean ? 7 : 24;
  function upload(host, g, seed, far) {
    const own = [], W = { draws: [], rings: g.rings, g, posed: '', armed: '0|0', eyeKey: '' };
    const mine = (m, i, kind, o) => { const q = buffers(m), d = Object.assign(vao(q, i), { kind, own: 1 }, o); own.push(() => { gl.deleteVertexArray(d.v); [q.b, q.i, d.k].forEach(x => gl.deleteBuffer(x)); }); W.draws.push(d); return d; };
    if (host) { W.form = mine(host.mesh, one(seed % 60000, 1, 0), 'host', far ? { max: hostFar } : null); if (far) mine(far, one(seed % 60000, 1, 0), 'host', { min: hostFar }); }
    if (g.baked.i.length) mine(g.baked, one(seed % 50000, 0, 0), 'baked', g.keep || !far ? { max: 1e9 } : { max: bakedFar }); if (far && !g.keep && g.baked.i.length) { const p = plainer(g.baked, 2.6, [36])[0]; if (p) { const d = mine({ v: g.baked.v, i: new Uint32Array(0) }, one(seed % 50000, 0, 0), 'baked', { min: bakedFar, n: p.n, i: p.i }); gl.bindVertexArray(d.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.i); gl.bindVertexArray(null); own.push(() => gl.deleteBuffer(p.i)); } } if (g.coils) W.arms = mine(g.coils, one((seed * 3 + 11) % 50000, 0, 0), 'baked', { max: 34 });
    g.rings.forEach((r, i) => r.mesh && mine(r.mesh, one((seed + i * 97) % 50000, 2, i + 1), 'baked', { max: 60, turns: true }));
    const alive = new Set(g.actors ? g.pose(0, 0) : []); alive.add('eyeball');
    for (const q of g.parts) {
      if (!lib[q.name]) make(q.name, later[q.name]);
      /* big ones first, so that from afar only the start of the list is drawn. Whoever moves keeps their place */
      const d = q.data, n = q.n, size = i => Math.hypot(d[i * 20], d[i * 20 + 4], d[i * 20 + 8]) + Math.hypot(d[i * 20 + 1], d[i * 20 + 5], d[i * 20 + 9]) + Math.hypot(d[i * 20 + 2], d[i * 20 + 6], d[i * 20 + 10]);
      let a = d, sizes = null; if (!alive.has(q.name)) { const o = Array.from({ length: n }, (_, i) => [size(i) / 3 * lib[q.name].r, i]).sort((x, y) => y[0] - x[0]); a = new Float32Array(d.length); o.forEach(([, i], k) => a.set(d.subarray(i * 20, i * 20 + 20), k * 20)); sizes = Float32Array.from(o, x => x[0]); }
      const e = Object.assign(vao(lib[q.name], a), { kind: 'part', name: q.name, folk: DANCERS[q.name.split('.')[0]] || 0, sizes, i: lib[q.name].i, less: lib[q.name].less, flesh: sizes ? 0 : n ? size(0) / 3 * lib[q.name].r : 0 }); if (sizes && n) { let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const R = (Math.abs(d[i * 20 + 4]) + Math.abs(d[i * 20 + 5]) + Math.abs(d[i * 20 + 6])) * lib[q.name].r, y = d[i * 20 + 7]; lo = Math.min(lo, y - R); hi = Math.max(hi, y + R); } e.ys = d.subarray(0, n * 20).some((v, i) => i % 20 === 15 && v !== 0) ? null : [lo, hi]; } own.push(() => { gl.deleteVertexArray(e.v); gl.deleteBuffer(e.k); }); W.draws.push(e);
    }
    W.tris = W.draws.reduce((t, d) => t + (d.min ? 0 : d.n / 3 * d.count), 0); W.free = () => own.forEach(f => f());
    /* the eyes, as they rest */
    const ey = g.parts.find(q => q.name === 'eyeball'); W.eyes = ey ? { rest: ey.data.slice(), data: ey.data, vao: W.draws.find(d => d.name === 'eyeball'), wide: g.eyeWide || [] } : null;
    return W;
  }
  /* a second shape for the form itself: aM is the way there */
  function morphTo(W, delta) { const d = W.form, k = d.mk = gl.createBuffer(); gl.bindVertexArray(d.v); gl.bindBuffer(gl.ARRAY_BUFFER, k); gl.bufferData(gl.ARRAY_BUFFER, delta, gl.STATIC_DRAW); gl.enableVertexAttribArray(9); gl.vertexAttribPointer(9, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); const f = W.free; W.free = () => { f(); gl.deleteBuffer(k); }; }
  function setWorld(host, g, seed, far) { if (own) own.free(); own = solo = upload(host, g, seed, far); tris = solo.tris; return solo; }
  /* another one on the stand for a while, and the usual one again when there is none. swap: another one for good; the one before is handed back */
  function lend(W) { solo = W || own; tris = solo ? solo.tris : 0; } function swap(W) { const was = own; own = W; lend(null); return was; }
  /* put the figures where they are at this moment */
  function people(W, t, share, reach) {
    const g = W.g, k2 = reach > 0 && t ? t + '|' + reach : '0|0'; if (W.arms && k2 !== W.armed) { W.armed = k2; gl.bindBuffer(gl.ARRAY_BUFFER, W.arms.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.coils.update(t, reach)); }
    const key = t + '|' + share; if (!g.actors || key === W.posed) return; W.posed = key;
    for (const name of g.pose(t, share)) { gl.bindBuffer(gl.ARRAY_BUFFER, W.draws.find(d => d.name === name).k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.parts.find(q => q.name === name).data); }
  }
  /* balls that roll: a list of their own, made when somebody asks for it, and where they are now */
  function roll(W, t, amt) {
    const g = W.g, a = g.flights && g.flights.length ? Math.round((amt || 0) * 20) / 20 : 0; if (!g.runs && !a && !W.balls) return; let b = W.balls;
    if (!b || b.amt !== a) { if (b) b.free(); const q = rollers(g, a); b = W.balls = { amt: a, q, at: null, d: q ? q.sets.map(s => Object.assign(vao(lib[s.name], s.data), { kind: 'part', name: s.name, folk: 0, sizes: null, less: lib[s.name].less, flesh: s.most })) : [] }; W.draws.push(...b.d); const f = W.free0 ||= W.free; b.free = () => { W.draws = W.draws.filter(d => !b.d.includes(d)); b.d.forEach(d => { gl.deleteVertexArray(d.v); gl.deleteBuffer(d.k); }); }; W.free = () => { W.balls.free(); f(); }; W.posed = ''; }
    if (b.q && b.at !== t) { b.at = t; b.q.write(t); b.q.sets.forEach((s, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b.d[i].k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data); }); }
  }
  /* the picture before the balls are in it, for them to mirror: always small, with smaller copies */
  let env = null, envIs = ''; function reflectNow(T) { const h = lean ? 320 : 560, w = Math.max(16, Math.round(h * T.w / T.h)); if (!env || env.w !== w || env.h !== h) { if (env) { gl.deleteTexture(env.t); gl.deleteFramebuffer(env.f); } gl.activeTexture(gl.TEXTURE3); const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); env = { w, h, t, f: fbo([t]) }; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.fg); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, env.f); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, env.t); gl.generateMipmap(gl.TEXTURE_2D); }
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
  let light = false, plain1 = lean ? 1.7 : 1;            // how soon the plainer copies step in: a phone's pixels are small
  const LIVELY = new Set(['stand', 'walk', 'climb', 'point', 'fever', 'cheer', 'groove']);
  /* sand: every corner of the words that has come loose flies by itself */
  const WHOLE4 = [0, 0, 0, 1]; function grains(P, items, brk, turned) {
    gl.uniform4fv(P.u.uBreak, [4, ...brk.slice(1)]); if (turned) gl.uniformMatrix4fv(P.u.uG, false, turned); const many = lean || light ? 24000 : 90000;
    for (const it of items) if (it.W === solo) { gl.uniformMatrix4fv(P.u.uM, false, it.M); for (const d of solo.draws) { if (!d.vn || d.min || d.turns) continue; gl.uniform1i(P.u.uOwn, d.kind === 'host' ? 1 : d.kind === 'baked' ? 2 : 0); if (P.u.uFolk) gl.uniform1i(P.u.uFolk, d.folk || 0); gl.bindVertexArray(d.v); gl.drawArraysInstanced(gl.POINTS, 0, d.kind === 'host' ? d.vn : Math.min(d.vn, many), Math.min(d.count, Math.max(1, Math.ceil(many / 3 / d.vn)))); } }
    gl.bindVertexArray(null); gl.uniform4fv(P.u.uBreak, WHOLE4);
  }
  let hold = false; const drawItem = (P, it, px, shadow, small, only) => {
    const L = it.scale || 1, D = it.lens ? it.lens : it.dist ? lean ? Math.max((it.close || 1.1) * L, it.dist) : it.dist : it.lod || 0, thin = it.even || it.lod ? 0 : D, see = it.see == null ? it.dist || 0 : it.see;          // even: no thinner with distance than its size on the picture asks for
    for (const d of it.W.draws) {
      if (hold && !shadow && !sink && ROUND.has(d.name)) continue; if (only && !only(d)) continue; if (it.band && d.ys && (d.ys[1] < it.band[0] || d.ys[0] > it.band[1])) continue; if (see > (d.max || 1e9) * L || d.min && see < d.min * L) continue; let n = d.count;
      if (it.hide && d.kind !== 'host') continue;
      if (D > 0) { const lim = small * (lean && it.dist ? plain1 * plain1 / 2.9 : 1) * (shadow ? 2 : 1 + thin / 9) * D / px / L; if (d.sizes) { if (d.sizes[0] < lim * (shadow ? 2 : 1 + thin / 12)) continue; let a = 0, b = n; while (a < b) { const m = a + b >> 1; d.sizes[m] >= lim ? a = m + 1 : b = m; } n = a; } else if (d.kind === 'part' && d.flesh < lim) continue; }
      if (!n) continue; let m = d.n, J = d.i; if (d.less) { const s = D <= 0 ? 1e9 : (d.sizes ? d.sizes[lean && n < 24 ? 0 : Math.min(n - 1, n >> 3)] : d.flesh) * L * px / D * 2; let I = d.i; for (const q of d.less) if (s / q.c < (it.rough || 1) * (shadow ? 7 : d.sizes ? 2.1 * plain1 * (lean && it.dist ? 1.3 : 1) : lean ? 3.6 : 3)) { I = q.i; m = q.n; } J = I; if (!sink) gl.bindVertexArray(d.v); if (!sink) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, I); }
      if (P.u.uOwn) gl.uniform1i(P.u.uOwn, d.kind === 'host' ? 1 : d.kind === 'baked' ? 2 : 0); if (P.u.uFolk) gl.uniform1i(P.u.uFolk, d.folk || 0); if (sink) { sink(d, J, m, n, it); continue; } gl.bindVertexArray(d.v); gl.drawElementsInstanced(gl.TRIANGLES, m, gl.UNSIGNED_INT, 0, n); drawn += m / 3 * n; if (tally) { const k = (d.name || d.kind) + (shadow ? ' shadow' : ''); tally[k] = (tally[k] || 0) + m / 3 * n / 1e6; }
    }
  };
  /* ── giants ── now and then somebody who has nothing over their head grows until they tower over everything, looks round, and shrinks again.
     Who and when is settled by the time alone, so it is the same in every picture of that moment */
  const dice = (a, b) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 29, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function roomy(W) {
    const g = W.g, F = g.field, L = []; for (const q of g.parts) { if (!DANCERS[q.name.split('.')[0]]) continue; const D = q.data; for (let i = 0; i < q.n; i++) {
      const o = i * 20, up = [D[o + 1], D[o + 5], D[o + 9]], size = Math.hypot(...up) || 9, p = [D[o + 3], D[o + 7], D[o + 11]]; if (up[1] < size * .985 || D[o + 15] || D[o + 19] === 1 || p[1] < -1.52) continue; const free = (y, r) => Math.hypot(p[0], p[2]) > 2.45 || p[1] + y > 2.3 || F.sd([p[0], p[1] + y, p[2]]) > r;
      for (const h of [3.0, 2.5, 2.1, 1.7, 1.4, 1.1]) { let ok = true; for (let k = .15; k < 1.1 && ok; k += .1) ok = free(h * k, h * (k < .35 ? .09 : .14)); if (ok) { L.push({ name: q.name, i, h, y: p[1], x: p[0], z: p[2], size }); break; } } } }
    /* on the stand they stay inside the picture and do not hide the form; over a city the roofs come first */
    const rank = f => L.map(q => ({ ...q, ...f(q) })).filter(q => q.h > q.size * 4).sort((a, b) => b.w - a.w).slice(0, 7); return { stand: rank(q => { const h = Math.min(q.h, 1.75 - q.y, 2.3); return { h, w: h + .45 * Math.abs(q.x) + 1.6 * Math.min(0, q.z + .1) - (Math.abs(q.x) < .9 && q.z > .5 ? 1.2 : 0) }; }), city: rank(q => ({ w: q.y + q.h })) };
  }
  function giant(it, t, often) {
    const W = it.W; if (!W.g.field || it.hide) return null; const far = !!it.sun || !!it.tint, id = it.tint || 0, T = 58 - 26 * often, u = t / T + (id ? dice(id, 3) : -.02), slot = Math.floor(u), f = u - slot; if (id && dice(id, slot) > .22 + .5 * often) return null;
    const e = (x => x * x * x * (x * (x * 6 - 15) + 10)), up = e(Math.max(0, Math.min(1, (f - .05) / .37))) * (1 - e(Math.max(0, Math.min(1, (f - .58) / .37)))); if (up < 1e-4) return null; W.roomy ||= roomy(W); const L = far ? W.roomy.city : W.roomy.stand, c = L[Math.floor(dice(slot + 5, id + 9) * L.length)]; if (!c) return null;
    const row = W.g.parts.find(q => q.name === c.name).data.slice(c.i * 20, c.i * 20 + 20), s = Math.exp(Math.log(c.h / c.size) * up); for (let i = 0; i < 12; i++) if (i % 4 < 3) row[i] *= s;
    let v = (W.giants ||= {})[c.name]; if (!v) { if (!lib[c.name]) make(c.name, later[c.name]); v = W.giants[c.name] = Object.assign(vao(lib[c.name], row), { kind: 'part', name: c.name, folk: DANCERS[c.name.split('.')[0]] }); const free = W.free; W.free = () => { free(); gl.deleteVertexArray(v.v); gl.deleteBuffer(v.k); }; }
    gl.bindBuffer(gl.ARRAY_BUFFER, v.k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, row); return { id: row[12] + 1, v, s, name: c.name, h: c.h, up };
  }
  const alone = (P, { v }, it) => { if (P.u.uGone) gl.uniform1f(P.u.uGone, 0); if (P.u.uOwn) gl.uniform1i(P.u.uOwn, 0); if (P.u.uFolk) gl.uniform1i(P.u.uFolk, v.folk); if (sink) { sink(v, v.i, v.n, 1, it); return; } gl.bindVertexArray(v.v); gl.drawElementsInstanced(gl.TRIANGLES, v.n, gl.UNSIGNED_INT, 0, 1); drawn += v.n / 3; };
  const groupMats = (rings, t) => { const o = new Float32Array(128); for (let i = 0; i < 8; i++) { const r = rings[i - 1], a = r ? t * r.rate : 0, k = r ? r.axis : [0, 1, 0], c0 = r ? r.c : [0, 0, 0], c = Math.cos(a), s = Math.sin(a), m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => { const x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(j => v[j] * c + x[j] * s + k[j] * d); }); const h = [0, 1, 2].map(j => c0[j] - (m[0][j] * c0[0] + m[1][j] * c0[1] + m[2][j] * c0[2])); o.set([...m[0], 0, ...m[1], 0, ...m[2], 0, ...h, 1], i * 16); } return o; };
  /* where a piece ends: at the planes it brings along, or at the edges of the window it is seen through, for whichever eye looks */
  const cutting = (P, it, eye) => { const k = it.pane || it.hole ? through(it.pane || it.hole, eye) : it.cut || UNCUT; gl.uniform1i(P.u.uCutN, it.hole ? -k.length : k.length); if (k.length) gl.uniform4fv(P.u.uCut, k.flat()); };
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
    const seen = new Set(); for (const it of items) if (!seen.has(it.W)) { seen.add(it.W); if (!it.dist || it.dist < 22 || it.W.g && it.W.g.always) { roll(it.W, time, S.balls); people(it.W, time, S.movers, S.coilMove); } }
    const rolls = !win.empty && [...seen].some(W => W.balls && W.balls.d.length);
    /* one tile of a big picture sees only a part of it, but the balls mirror all: so that is drawn once, small */
    if (rolls && !win.mirror && !win.alt && (T.w < win.W || T.h < win.H || matNow(S) > 1)) { const k = [time, ...cam.eye, ...cam.at, win.W, win.H, S.balls, items.length].join(); if (k !== envIs) { const h = lean ? 320 : 560, E = targets(Math.max(16, Math.round(h * win.W / win.H)), h); frame(E, 0, S, cam, time, { W: E.w, H: h, x: 0, y: 0, mirror: true, anew: true }); E.free(); envIs = k; } } else if (rolls) envIs = '';
    if (cam.look !== undefined) for (const W of seen) { const it = items.filter(q => q.W === W).reduce((a, b) => (b.dist || 0) < (a.dist || 0) ? b : a); if ((it.dist || 0) < 20) gaze(W, it.inv ? it.inv(cam.look || cam.eye) : cam.look || cam.eye, cam.look === null ? 0 : S.gaze == null ? 0 : S.gaze, S.gaze > 0 && cam.look !== null ? time : 0, cam.shy); }
    /* the light within: where it is, how far it reaches, how strong the world itself has it */
    const flame = S.fire > 0 && S.host === 'dragon' && S.place === 'stand' && !S.morph && !S.dive && !S.nest ? S.fire : 0;
    const jaws = flame && !(S.glow > 0) ? mad(throat([S.melt || 0, S.breathe || 0, time]), WAY, .95) : null, lit = jaws ? [...jaws, .62, .42 * flame] : scene.glow || (city ? null : [0, .05, 0, 1.25, 0]), g0 = lit ? lit[4] : 0, ga = Math.min(1, g0 + (S.glow || 0) * (1 - g0));
    const W = win.W, H = win.H, night = S.night || 0, sea = S.water || 0, voidc = rgb(S.voidc || pal.void).map((v, i) => v + ([.020, .028, .070][i] - v) * night * .8), glow = rgb(pal.glow), jx = halton(nj + 1, 2) - .5, jy = halton(nj + 1, 3) - .5;
    const f = norm(sub(cam.at, cam.eye)), X = norm(cross(f, cam.up || [0, 1, 0])), Y = cross(X, f), d = cam.dist, near0 = scene.near || Math.max(.04, d - 3.3), near = cam.ahead ? Math.min(near0, Math.max(.04, cam.least || 0, near0 - cam.ahead)) : near0, far = scene.far || scene.wall || d + 4.2, tn = Math.tan(cam.fov * Math.PI / 360);
    /* the window as an off-centre frustum */
    const sx = W / H * tn, x0 = (win.x / W * 2 - 1) * sx, x1 = ((win.x + T.w) / W * 2 - 1) * sx, y0 = (win.y / H * 2 - 1) * tn, y1 = ((win.y + T.h) / H * 2 - 1) * tn;
    T.near = near; T.far = far; const off = cam.off || 0, sh0 = win.sh ? win.sh[0] : 0, sh1 = win.sh ? win.sh[1] : 0;
    const ox = jx * (x1 - x0) / T.w + (win.sh ? win.sh[0] : 0), oy = jy * (y1 - y0) / T.h + (win.sh ? win.sh[1] : 0), l = x0 + ox, r = x1 + ox, b = y0 + oy, t = y1 + oy;
    const Pm = new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, (r + l) / (r - l), (t + b) / (t - b), -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);
    const Vm = look(cam.eye, f, X, Y), VP = mmul(Pm, Vm), past = new Float32Array(160), smear = cam.past ? 1 : 0, rate = S.ringMove == null ? 1 : S.ringMove;
    if (smear) cam.past.forEach((c, i) => { const f = norm(sub(c.at, c.eye)), X = norm(cross(f, c.up || [0, 1, 0])); past.set(mmul(Pm, look(c.eye, f, X, cross(X, f))), i * 16); });
    /* on a phone one object, too, is drawn no finer than its pixels show */
    if ((lean || light) && !city) for (const it of items) if (!it.dist && !it.wall) it.lod = Math.max(.3, d - 1.3) ;
    const mats = new Map(); for (const W of seen) mats.set(W, groupMats(W.rings, time * rate));
    /* the sun wanders a little from frame to frame: a soft shadow once gathered */
    const az = S.sunA * Math.PI / 180 + (S.sunCam && !city ? cam.yaw : 0), el = S.sunE * Math.PI / 180; let sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; if (scene.light) sun = norm(scene.light);
    const s1 = perp(sun), s2 = cross(sun, s1), ra = halton(nj + 1, 5) * TAU, rr = Math.sqrt(halton(nj + 1, 7)) * S.soft * (scene.graze ? .016 : .09), sj = norm(mad(mad(sun, s1, Math.cos(ra) * rr), s2, Math.sin(ra) * rr));
    const sX = perp(sj), sY = cross(sX, mul3(sj, -1)), sh = scene.shadow || [0, 0, 0, 2.75], R = sh[3], depth = R * 2.91, sV = look(mad(sh, sj, R * 1.82), mul3(sj, -1), sX, cross(sX, mul3(sj, -1))), sP = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / depth, 0, 0, 0, -(R * .364 * 2 + depth) / depth, 1]), SVP = mmul(sP, sV);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    const gli = scene.glitch, common = P => { gl.uniform3fv(P.u.uPal, palF); if (P.u.uGk) { gl.uniform1i(P.u.uGk, gli ? gli.kind : 0); if (gli) uni(P, { uGx: gli.x, uAt: scene.at || [0, 0] }); } uni(P, { uPoly: S.poly, uFrac: woven ? S.fracpat || 0 : 0 }); };
    const px = (cam.pxH || H) / (2 * tn), warp = [(S.melt || 0) * (scene.back ? .22 : 1), (S.breathe || 0) + (cam.beat || 0) * .9, time];
    const brk = cam.brk && cam.brk[0] && cam.brk[1] > 0 ? [cam.brk[0], cam.brk[1], px * .021, cam.brk[2] || 1] : null, dancing = S.dance || scene.disco ? Math.min(1, S.movers * 1.34) : 0, big = S.giants || 0, wx = S.wx || [0, 0, 0, 0], each = (P, list, small, only, own) => { uni(P, { uDance: dancing, uShades: P.dark || P === pL ? S.shades || 0 : 0, uEcho: [0, 1, 0, 0], uBall: P.dark ? 0 : scene.ball || 0, uRing2: [0, 0], uSea: sea, uT: time, uWarp: warp, uGrow: grown, uMorph: morph, uBend: P.dark ? [0, 0] : bend, uHall: hl ? [hl.twist, hl.mid, hl.amp, 1] : [0, 0, 0, 0], uWind: hl ? [hl.px, hl.py] : [0, 0] }); let G = null, rung, cutNow = UNCUT, upNow = null; if (P.u.uCut) gl.uniform1i(P.u.uCutN, 0); if (P.u.uOwnUp) gl.uniform4f(P.u.uOwnUp, 0, 0, 0, 0); let backNow = 0; for (const it of list) { /* back: whoever has more of it gives way where two surfaces share a place */ const back = P.dark ? 0 : it.back || 0; if (back !== backNow) { backNow = back; if (back) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(back * .1, back * 2); } else gl.disable(gl.POLYGON_OFFSET_FILL); } if (P.u.uBehind) gl.uniform1f(P.u.uBehind, back * .0003); if (it.W !== G) { G = it.W; gl.uniformMatrix4fv(P.u.uG, false, mats.get(G)); } gl.uniformMatrix4fv(P.u.uM, false, it.M); if (P.u.uHalf) gl.uniform2fv(P.u.uHalf, it.half || WHOLE); if (P.u.uCut) { const k = it.pane || it.hole || it.cut || UNCUT; if (k !== cutNow) { cutNow = k; cutting(P, it, cam.eye); } } if (P.u.uOwnUp && it.up !== upNow) { upNow = it.up; gl.uniform4fv(P.u.uOwnUp, upNow ? [...upNow, .62] : [0, 0, 0, 0]); } const tall = big && !own ? giant(it, time, big) : null; if (P.u.uGone) gl.uniform1f(P.u.uGone, tall ? tall.id : 0); if (it.ring !== rung) { rung = it.ring; uni(P, rung ? { uRing: rung.a, uRing2: rung.b } : { uRing2: [0, 0] }); } if (P.u.uTint) gl.uniform1ui(P.u.uTint, it.tint || 0); if (P.u.uBreak) gl.uniform4fv(P.u.uBreak, brk && it.W === solo ? brk : WHOLE4); if (P.u.uGate) gl.uniform1f(P.u.uGate, it.gate || 0); if (P.u.uDimK) gl.uniform1f(P.u.uDimK, it.dim || 1); if (own) own(it); else drawItem(P, it, px, P.dark, small, only); if (tall && !only) alone(P, tall, it); } if (backNow) gl.disable(gl.POLYGON_OFFSET_FILL); }; drawn = 0; const half = items.some(q => q.half);
    const shade = rgb(pal.cols[0]).map(v => (.50 + v * .55) * (city ? 1.32 : 1)), least = (city ? S.fine || 1.6 : lean ? .7 : light ? .5 : 0) * (light ? 1.7 : 1);      // light: the smallest parts stay away
    const hues = firesOf(S.fireC, pal.cols, rgb), flames = S.flames || 0, forge = scene.forge, burns = flames > 0 || !!forge || !!scene.sparks;
    const surface = P => { pictured(P, S, 2); uni(P, { uGrd: voidc, uForge: forge || [1, 0, 0, 0], uHot1: hues[1], uHot2: hues[2], uHot3: hues[3], uFlo: [S.paisley || 0, S.marble || 0, S.curlS || 1], uGem: [S.glass || 0, S.glassOn === 'form' && scene.formless ? 2 : { form: 0, works: 1, all: 2 }[S.glassOn] || 0, S.glassCut || 1, S.glassThru == null ? .35 : S.glassThru], uLamp: scene.lamps || [0, 1, 0, 0], uLampX: scene.shift || 0, uT: time, uTile: S.tile, uEye: cam.eye, uSun: sun, uShade: shade, uUnd: S.under && !scene.far ? 1 : 0, uGlowC: glow, uFlat: S.flat, uSheen: S.sheen, uRelief: S.relief, uPatch: S.patch, uHostTile: S.hostTile, uKey: S.key, uLive: S.living || 0, uLiveT: time + (cam.beatT || 0), uShB: R / 2.75, uShG: scene.graze || 0, uPort: cam.port || [0, 0, 0, 0], ...(scene.modulus || {}), uTube: scene.tube || [0, 0, 0, 0], uClip: cam.clip || [0, 0, 0, -99], uStreet: scene.street || [0, 0, 0, 0], uAt: scene.at || [0, 0], uNave: scene.nave || 0, uDisco: scene.disco || [0, 1, 0, 0], uNight: night, uSeaF: sea, uMono: S.mono ? 1 : 0, uBleed: S.bleed || 0, uT2: time, uWx: wx, uGa: ga, uGl: lit ? lit.slice(0, 4) : [0, -99, 0, .1], uMat: [matterOf(S), S.matArt || 0, S.polish == null ? .85 : S.polish, 0], uOne: oneOf(S) }); };
    /* photo.js draws the same things in its own way */
    if (win.alt) { win.alt({ each, common, surface, items, least, scene, time, VP, sun, night, sea, voidc, glow, pal, near, far, tn, ga, lit, hot: hues[1], sink: f => { sink = f; } }); return; }
    /* shadow. A phone keeps it for three frames, as long as nothing but time and the camera has moved */
    const sk = (lean || light) && !city && (!scene.near || scene.framed) && !morph && !brk && grown === 1 ? [T.w, T.h, SM, S.sunA, S.sunE, S.sunCam ? cam.yaw : 0, S.soft, Math.round(S.melt * 9), Math.round(S.breathe * 9), sea, S.ringMove, S.movers, items.length].join() : ''; /* the second eye sees the shadows of the first */ if (win.again) ; else if (win.anew || !sk || sk !== shKey || shOf !== items[0].W || ++shAge > 2) {
    shKey = sk; shOf = items[0].W; shAge = 0; shVP = SVP; gl.bindFramebuffer(gl.FRAMEBUFFER, sF); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); if (half && !dim) { dim = prog(VS, HEAD + 'in vec3 vW; uniform vec2 uHalf; void main(){ if(uHalf.x!=0.&&(vW.x-uHalf.y)*uHalf.x<0.) discard; }'); dim.dark = true; } if (brk && !dimB) { dimB = prog(VS, HEAD + 'in vec3 vW, vP, vQ; uniform vec2 uHalf; uniform int uOwn;' + COMMON + BREAK_F + 'void main(){ if(uHalf.x!=0.&&(vW.x-uHalf.y)*uHalf.x<0.) discard; if(uBreak.x>0.&&gone(vP,vW,vQ,uOwn>0)) discard; }'); dimB.dark = true; } if (scene.glitch && !dimG) { dimG = prog(dressedV(8), HEAD + COMMON + GLITCH_D); dimG.dark = true; } const pK = scene.glitch ? dimG : brk ? dimB : half ? dim : pD; gl.useProgram(pK.p); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    gl.uniformMatrix4fv(pK.u.uVP, false, SVP); gl.uniform1i(pK.u.uPass, 0); if (gli) common(pK); each(pK, grown < .6 ? items.map(q => ({ ...q, hide: true })) : !city ? items.filter(q => !q.bright) : city ? items.filter(q => q.sun).map(q => ({ ...q, see: q.dist, dist: q.even ? q.dist * 1.5 : Math.max(q.dist * 1.5, 5), ...(q.lens ? { lens: q.lens * 1.5 } : {}) })) : items, lean ? city ? 6 : 1.2 : 3.2); gl.disable(gl.POLYGON_OFFSET_FILL); }
    /* scene */ ready(S); const mat = matNow(S), pS = mat ? pM[clothOf(S)] : pV[clothOf(S)] || (TILED.has(S.place) || GLITCHY.has(S.place)) && (pV[clothOf(S) & 14] || pV[clothOf(S) | 1]) || pS0, pF = mat ? pN[highSky(S)] : pFS[highSky(S)] || pF0;
    if (mat && !T.m) { const rgba = () => tex(T.w, T.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); T.m = rgba(); T.bc = rgba(); T.bd = tex(T.w, T.h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); T.fm = fbo([T.c, T.n, T.m], T.d); T.fb = fbo([T.bc], T.bd); }
    const into = mat ? T.fm : T.fg;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.viewport(0, 0, T.w, T.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(pS.p); common(pS); bind(pS, 'uAtl', 0, atl, true); bind(pS, 'uShd', 1, sT); if (mat) { bind(pS, 'uBeh', 4, T.bc); bind(pS, 'uBehD', 5, T.bd); uni(pS, { uMatPx: H / (2 * tn) }); }
    gl.uniformMatrix4fv(pS.u.uVP, false, VP); gl.uniformMatrix4fv(pS.u.uSVP, false, shVP); gl.uniformMatrix3fv(pS.u.uVR, false, new Float32Array([X[0], Y[0], -f[0], X[1], Y[1], -f[1], X[2], Y[2], -f[2]])); gl.uniform1i(pS.u.uPass, 1); uni(pS, { uSmear: [1 - (win.y + T.h / 2) / H, -.5 * T.h / H, smear] }); if (smear) gl.uniformMatrix4fv(pS.u.uPast, false, past);
    bind(pS, 'uEnv', 3, env ? env.t : pict); surface(pS); hold = rolls; if (!win.empty) each(pS, items, least); hold = false; if (brk && brk[0] === 3 && !win.empty) grains(pS, items, brk, mats.get(solo));
    /* the glass comes last, and looks at a copy of what is there already: the balls too, unless this is the picture they mirror */
    const last = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.fm); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fb); gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fm); uni(pS, { uMat: [mat, S.matArt || 0, S.polish == null ? .85 : S.polish, 1] }); hold = rolls; each(pS, items, least); hold = false; };
    if (mat > 1 && !win.empty && win.mirror) last();
    if (rolls) { if (win.mirror || mat < 2 && T.w >= W && T.h >= H) reflectNow(T); if (win.mirror) return; gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.viewport(0, 0, T.w, T.h); bind(pS, 'uAtl', 0, atl, true); bind(pS, 'uShd', 1, sT); bind(pS, 'uEnv', 3, env.t); each(pS, items.filter(q => q.W.balls && q.W.balls.d.length), least, d => ROUND.has(d.name)); }
    if (mat > 1 && !win.empty) last();
    if ((night || ga) && !S.mono) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.generateMipmap(gl.TEXTURE_2D); T.mip = true; } else if (T.mip) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); T.mip = false; }
    /* shadows that live: a mask for the finish */
    if (S.shades > 0) {
      if (!T.lone) { T.lone = tex(T.w, T.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); T.fl = fbo([T.lone]); } if (!pL) pL = prog(VS, LONE); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fl); gl.viewport(0, 0, T.w, T.h); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(pL.p); bind(pL, 'uD', 0, T.d);
      gl.uniformMatrix4fv(pL.u.uVP, false, VP); gl.uniform1i(pL.u.uPass, 3); uni(pL, { uLight: sun, uNF: [near, far], uSmear: [1 - (win.y + T.h / 2) / H, -.5 * T.h / H, smear] }); if (smear) gl.uniformMatrix4fv(pL.u.uPast, false, past); if (!win.empty) each(pL, items.filter(it => !it.out && (it.dist || 0) < 16), least, d => d.kind === 'part' && LIVELY.has(d.name.split('.')[0])); gl.enable(gl.DEPTH_TEST);
    }
    /* what falls, in a picture of its own, behind whatever stands in front of it */
    const swirl = S.swirl || 0, falls = !win.empty && wx[0] + wx[1] + wx[3] > 0, party = S.fworks || 0, airy = wx[0] + wx[1] + wx[3] + swirl + flame + party + (burns ? 1 : 0) > 0; if (falls || swirl || flame || burns || party || airy && !T.air) {
      if (!T.air) { T.air = tex(T.w, T.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); T.fw = fbo([T.air], T.d); } if (!pW) pW = prog(HEAD + COMMON + FALLS, HEAD + COMMON + FLAKE); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fw); gl.viewport(0, 0, T.w, T.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (party && !win.empty) { if (!pFw) pFw = prog(HEAD + COMMON + SHOT_V, HEAD + SHOT_F); const few = lean || light, wide = city || cam.dome != null, L = rockets(time, { amt: party, size: S.fwsize, high: S.fwhigh, kind: S.fwkind, wide, booms: S.booms, few }), aspect = W / H, pale = S.mono ? 1 : Math.max(0, Math.min(1, (dot(voidc, [.3, .59, .11]) * (1 - night) - .22) / .3));
        gl.useProgram(pFw.p); gl.uniformMatrix4fv(pFw.u.uVP, false, VP); gl.uniform3fv(pFw.u.uHue, lightsOf(S.fwC, pal.cols, rgb).flat()); uni(pFw, { uEye3: cam.eye, uPale: pale, uGain: 1 }); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(bare);
        for (const r of L) { const g = framed(r, { wide, X, Y, f, tn, aspect }); if (dot(g.c, f) / len3(g.c) < Math.cos(Math.min(3.1, Math.atan(tn * Math.hypot(1, aspect)) + g.r * 1.4 + .1)) && r.age > 0) continue; const many = sparksOf(r.kind, few); uni(pFw, { uC0: g.c, uA0: g.a, uB0: g.b, uShot: [r.age, g.r, g.rise, 2 * tn / H], uGain: r.gain }); gl.uniform1i(pFw.u.uKind, r.kind); gl.uniform1i(pFw.u.uMany, many); gl.uniform1i(pFw.u.uId, r.id); gl.uniform1i(pFw.u.uTone0, r.hue); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SHOTSTEPS * 2 + 2, r.age < 0 ? 3 : many + 1); }
        gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); }
      if (falls) { const kind = wx[0] ? 0 : wx[1] ? 1 : 3, amt = Math.max(...wx), B = scene.back ? 13 : city ? 6.5 : 7, mid = scene.back ? mad(cam.eye, f, scene.back - 2.5) : city ? mad(cam.eye, f, 2.4) : mad(cam.at, f, -Math.min(d * .5, 3.4)), at = scene.at || [0, 0], count = Math.round([3400, 2600, 0, 620][kind] * (.25 + .75 * amt) * (lean || light ? .34 : 1)); gl.useProgram(pW.p); common(pW); gl.uniformMatrix4fv(pW.u.uVP, false, VP); gl.uniform1i(pW.u.uKind, kind);
        uni(pW, { uIn3: [...mid, B], uMade: [mid[0] + at[0], mid[1], mid[2] + at[1]].map(v => (v % B + B) % B), uEye3: cam.eye, uSide: X, uRise: Y, uT: time, uBit: (kind === 0 ? .024 : kind === 1 ? .070 : .052) * (city ? .62 : 1), uPx: px, uStrong: kind === 3 ? 1 : .55 + .45 * amt, uDim: 1 - night * .42 }); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(bare); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); }
      if (swirl && !win.empty) { if (!pR) pR = prog(HEAD + COMMON + RIB_V, HEAD + RIB_F); const tight = scene.tight || 0, P = ribbonPlan(swirl, city, lean || light, tight), at = scene.at || [0, 0], pale = Math.max(0, Math.min(1, (dot(voidc, [.3, .59, .11]) * (1 - night) - .22) / .3)); gl.useProgram(pR.p); gl.uniformMatrix4fv(pR.u.uVP, false, VP); gl.uniform1i(pR.u.uSteps, P.steps); gl.uniform1i(pR.u.uTown, city ? 1 : 0); gl.uniform3fv(pR.u.uHue, lightsOf(S.swirlC, pal.cols, rgb).flat());
        uni(pR, { uEye3: scene.back ? mad(cam.eye, f, scene.back - 2) : cam.eye, uTight: tight, uCell: [tight ? tight * 4 : 5.2, scene.back ? 3 : Math.max(.8, Math.min(cam.eye[1], 2.4)), at[0], at[1]], uT: time, uWide1: S.swirlW == null ? 1 : S.swirlW, uAmt: swirl, uPx: px, uPale: S.mono ? 1 : pale, uGain: .55 + .60 * swirl }); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(bare); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, P.steps * 2 + 2, P.loops * STRIPS); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); }
      if (burns && !win.empty) {
        if (!pFm) { pFm = prog(VS.slice(0, VS.lastIndexOf('void main(){')) + FLAME_V, HEAD + COMMON + FLAME_F); lib.flame1 = buffers(flameMesh()); } const pale = Math.max(0, Math.min(1, (dot(voidc, [.3, .59, .11]) * (1 - night) - .22) / .3)), reach = lean || light ? 11 : 24, few = lean || light, fog = scene.fog || [0, 0, 0];
        const lot = (W, k, make) => { const L = W.burn ||= {}; if (L[k] === undefined) { const D = make(), v = L[k] = D.length ? vao(lib.flame1, D) : null; if (v) { const f = W.free; W.free = () => { f(); gl.deleteVertexArray(v.v); gl.deleteBuffer(v.k); }; } } return L[k]; };
        gl.useProgram(pFm.p); common(pFm); gl.uniformMatrix4fv(pFm.u.uVP, false, VP); if (smear) gl.uniformMatrix4fv(pFm.u.uPast, false, past); gl.uniform3fv(pFm.u.uHue, hues.flat()); uni(pFm, { uEye3: cam.eye, uRise1: Y, uPale: S.mono ? 1 : pale, uGain: 1, uFar: city ? fog[2] ? [(scene.back || 0) + fog[0], (scene.back || 0) + fog[0] + fog[1] * .85, fog[2], 0] : [12, 26, 1, 0] : [90, 99, 0, 0], uSmear: [1 - (win.y + T.h / 2) / H, -.5 * T.h / H, smear] });
        gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const go = (v, tall, sparks) => { if (!v) return; gl.uniform1f(pFm.u.uTall, tall); gl.uniform1f(pFm.u.uFat, tall > 1 ? 1 + (tall - 1) * .6 : 1); gl.bindVertexArray(v.v); gl.drawElementsInstanced(gl.TRIANGLES, 6 * (2 * ROWS + sparks), gl.UNSIGNED_INT, 0, v.count); };
        each(pFm, items.filter(it => !it.out && (it.dist || 0) < reach), 0, null, it => { const W = it.W, near = (it.dist || 0) < 7; if (W.g.fires && W.g.fires.length) go(lot(W, 'own', () => firesIn(W.g)), 1, near ? few ? 3 : SPARKS : 0); if (flames) { go(lot(W, 'lamps', () => lampsIn(W.g)), (.45 + .75 * flames) * (scene.street ? 1.6 : 1), near && !few && flames > .5 ? 2 : 0); if (!city && W.form) go(lot(W, 'ring', () => ringOf(1.46, -1.52, few ? 26 : 40)), .35 + .9 * flames, few ? 1 : 3); if (city && W.form) go(lot(W, 'top', () => beaconOn(W.g)), .5 + .7 * flames, near ? few ? 2 : 5 : 0); } });
        gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); }
      if (flame && !win.empty) { if (!pFl) pFl = prog(HEAD + COMMON + FIRE_V, HEAD + FIRE_F); const F = fires(flame, lean || light), pale = Math.max(0, Math.min(1, (dot(voidc, [.3, .59, .11]) * (1 - night) - .22) / .3)); gl.useProgram(pFl.p); gl.uniformMatrix4fv(pFl.u.uVP, false, VP); gl.uniform1i(pFl.u.uSteps, F.steps); gl.uniform3fv(pFl.u.uHue, firesOf(S.fireC, pal.cols, rgb).flat());
        uni(pFl, { uEye3: cam.eye, uFrom: throat(warp), uWay: WAY, uAside: ASIDE, uT: time, uAmt: flame, uPx: px, uPale: S.mono ? 1 : pale, uGain: .62 + .3 * flame }); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(bare);
        gl.uniform1i(pFl.u.uEmber, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, F.steps * 2 + 2, F.tongues); gl.uniform1i(pFl.u.uEmber, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, F.embers); gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true); } }
    /* contact shadow */
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, T.fa); gl.useProgram(pA.p); bind(pA, 'uD', 0, T.d); bind(pA, 'uN', 1, T.n);
    uni(pA, { uProj: [(r - l) / 2, (t - b) / 2, (r + l) / 2, (t + b) / 2], uNF: [near, far], uR: city ? .12 : .085, uRot: nj * .6180339 % 1 }); tri();
    /* finish, added to the pile */
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fs); if (n === 0 || !f16) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } if (f16 && win.much != null) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, win.much); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE); } else if (n && f16) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); }
    gl.useProgram(pF.p); common(pF); if (mat) bind(pF, 'uM', 8, T.m); bind(pF, 'uAtl', 0, atl, true); bind(pF, 'uC', 1, T.c); bind(pF, 'uD', 2, T.d); bind(pF, 'uN', 3, T.n); bind(pF, 'uA', 4, T.a); bind(pF, 'uP', 5, cam.inner ? cam.inner.tex : T.c); bind(pF, 'uW', 6, T.air || T.a); bind(pF, 'uL', 7, T.lone || T.a); uni(pF, { uLone: S.shades > 0 ? 1 : 0, uRib: swirl + flame + party + (burns ? 1 : 0) }); gl.uniform1i(pF.u.uWn, lean || light ? 12 : 26); gl.uniform1i(pF.u.uWf, lean || light ? 3 : 6);
    const yr = Math.atan2(X[1], Y[1]);
    const q = sub([0, .12, 0], cam.eye), qz = dot(q, f), /* with two eyes the wheel hangs a little behind the object, and the sky far behind that */ dome = cam.dome != null, sky = city ? 1e9 : d * 1.55, cx = city ? 0 : ((dot(q, X) + off) / qz - off / (d * 1.25) - sh0) / tn / 2, cyy = city ? 0 : (dot(q, Y) / qz - sh1) / tn / 2, lift = dome ? [0, 0] : [(-off / sky - sh0) / tn / 2, -sh1 / tn / 2], hub = dome && cam.hub ? cam.hub : null;
    if (ga) { let c = [0, 0, city ? .30 : 1.95 / (Math.max(.3, qz) * tn * 2) * .95, 1]; if (scene.glow) { const v = sub(lit, cam.eye), z = dot(v, f), k = z / (len3(v) || 1); c = [(dot(v, X) / Math.max(z, .05) - sh0) / tn / 2, (dot(v, Y) / Math.max(z, .05) - sh1) / tn / 2, .30 * .7 / tn, Math.max(0, Math.min(1, k * 2.2 - .2))]; } else if (city) c = [-sh0 / tn / 2, (-Math.tan(Math.asin(Math.max(-.99, Math.min(.99, f[1])))) - sh1) / tn / 2, .26 * .7 / tn, .85]; else c = [cx, cyy, c[2], 1]; uni(pF, { uGc: c }); }
    uni(pF, { uWide: 2 * tn, uGa: jaws ? 0 : ga, uNF: [near, far], uFull: [W, H], uOff: [win.x + jx, win.y + jy], uCen: dome || city ? [0, 0] : [cx - lift[0], cyy - lift[1]], uSky: lift, uDeep: [off / tn / 2 * H, sh0 / tn / 2 * H, sky], uDome: [dome ? 1 : 0, cam.dome || 0, 2 * tn / 1.2 / H], uHub: hub ? [...hub.p, 1 / (hub.d * 1.2)] : [0, 0, 0, 1], uHubN: hub ? hub.n : [0, 0, 1], uPj: [(r - l) / 2, (t - b) / 2, (r + l) / 2, (t + b) / 2], uCe: cam.eye, uCx: X, uCy: Y, uCz: f, uZoom: hub ? 1.95 / (hub.r * 1.2) : 1.95 / (Math.max(.3, qz) * tn * 2), uVoid: voidc, uGlow: glow, uInk: S.ink, uInkW: Math.max(1, S.inkW * H / 1000), uAO: S.ao * (city ? .7 : 1), uSat: S.sat, uCon: S.con, uVig: S.vig, uBgAmt: S.bgAmt, uBgArt: [S.bgNet === false ? 0 : 1, S.bgMed === false ? 0 : 1, S.bgDust === false ? 0 : 1], uHalo: city || dome && !hub ? 0 : S.halo, uGrain: S.grain, uHaze: S.haze, uVi: S.vivid || 0, uBack: scene.back || 0, uSpan: scene.back ? 9 : d, uTone: S.tone, uSides: S.sides || 0, uFog: scene.fog || [0, 0, 0, 0], uIn: cam.inner ? cam.inner.at : [0, 0, 0, 0], uPan: !dome && cam.pan || [0, 0], uTurn: cam.up && !dome ? [Math.cos(yr), Math.sin(yr)] : [1, 0], uSd: S.seed % 97, uNight: night, uSea: sea, uMono: S.mono ? 1 : 0, uBleed: S.bleed || 0, uT2: time, uSkyT: S.skyMove === false ? 0 : time, uAir: sea ? [...[.030, .200, .245].map((v, i) => v * (1 - night * .72) + voidc[i] * .12), Math.max(sea, night)] : night ? [...[.055, .070, .135].map((v, i) => v + voidc[i] * .3), night] : [0, 0, 0, 0] });
    if (gli) { uni(pF, { uGat: scene.at, uPj: [(r - l) / 2, (t - b) / 2, (r + l) / 2, (t + b) / 2], uCe: cam.eye, uCx: X, uCy: Y, uCz: f }); if (gli.bands && pF.u.uGs) gl.uniform4fv(pF.u.uGs, gli.bands); }
    if (wx.some(v => v)) { const at = scene.at || [0, 0]; uni(pF, { uWx: wx, uPj: [(r - l) / 2, (t - b) / 2, (r + l) / 2, (t + b) / 2], uCe: cam.eye, uCx: X, uCy: Y, uCz: f, uLie: [city ? 0 : -1.5, city ? .5 : .8, at[0], at[1]] }); } else uni(pF, { uWx: [0, 0, 0, 0] });
    gl.uniform1i(pF.u.uBg, { cosmos: 0, sun: 1, print: 2, plain: 3, fractal: 4, vortex: 5, clouds: 6, web: 7, evening: 8, space: 9, ...FAR }[S.bg]); tri(); gl.disable(gl.BLEND);
    if (S.echo > 0 || scene.echoes) echoes(T, S, cam, scene, items, { time, px, bend, hl, sea, dancing, warp, VP, past, smear: [1 - (win.y + T.h / 2) / H, -.5 * T.h / H, smear], rate, voidc, glow, n });
  }
  /* ── echo trails ── whoever moves leaves a glowing copy behind every half second, which drifts up, swells and fades.
     A copy belongs to its moment, not to the frames drawn so far, so a saved picture has the same ones, and it is posed only once */
  function stamp(W, slot, at, S, arms) {
    const L = W.echo ||= []; let e = L[slot]; const key = at + '|' + S.movers + '|' + (arms ? S.coilMove : 0); if (e && e.key === key) return e;
    const g = W.g, names = g.actors ? g.pose(at, S.movers).filter(k => !g.mute || !g.mute.has(k)) : [];
    if (!e) { e = L[slot] = { draws: [] }; const own = []; for (const name of names) { const d = W.draws.find(q => q.name === name); if (d) { const q = vao({ b: d.b, i: lib[name].i, n: lib[name].n }, g.parts.find(p => p.name === name).data); gl.bindVertexArray(null); e.draws.push({ ...d, v: q.v, k: q.k, name, sizes: null }); own.push(() => { gl.deleteVertexArray(q.v); gl.deleteBuffer(q.k); }); } } const f = W.free; W.free = () => { f(); own.forEach(x => x()); }; }
    else for (const d of e.draws) { gl.bindBuffer(gl.ARRAY_BUFFER, d.k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, g.parts.find(p => p.name === d.name).data); }
    if (arms && W.arms && S.coilMove > 0) { const v = g.coils.update(at, S.coilMove); if (!e.arms) { const b = buffers({ v, i: g.coils.i }), q = vao(b, one(1, 0, 0)); e.arms = { ...W.arms, v: q.v, b: b.b }; const f = W.free; W.free = () => { f(); gl.deleteVertexArray(q.v); [b.b, b.i, q.k].forEach(x => gl.deleteBuffer(x)); }; } else { gl.bindBuffer(gl.ARRAY_BUFFER, e.arms.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v); } W.armed = ''; }
    W.posed = ''; e.key = key; return e;
  }
  function echoes(T, S, cam, scene, items, o) {
    const amt = Math.min(1, S.echo || 0), dark = S.mono || dot(o.voidc, [.3, .59, .11]) > .42; if (amt <= 0) return; const solo1 = !scene.far, seenW = new Set(), reach = scene.back ? 24 : lean ? 5 : 7;      // seen from far off, the people are small: their trails reach further and are brighter
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fe); gl.viewport(0, 0, T.w, T.h); gl.useProgram(pE.p); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); if (dark) gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
    gl.uniformMatrix4fv(pE.u.uVP, false, o.VP); gl.uniform1i(pE.u.uPass, 1); uni(pE, { uEye: cam.eye, uDance: o.dancing, uSmear: o.smear, uSea: o.sea, uWarp: o.warp, uGrow: 1, uMorph: 0, uBend: o.bend, uBall: scene.ball || 0, uHall: o.hl ? [o.hl.twist, o.hl.mid, o.hl.amp, 1] : [0, 0, 0, 0], uWind: o.hl ? [o.hl.px, o.hl.py] : [0, 0], uRing2: [0, 0] }); if (o.smear[2]) gl.uniformMatrix4fv(pE.u.uPast, false, o.past);
    const list = items.filter(it => (it.W.g.actors || it.W.rings.length || it.W.arms) && !it.out && (it.dist || 0) < reach * (it.scale || 1) + 1), moved = scene.echoes || [];
    for (const { at, age, k } of moments(o.time, lean)) {
      const a = age / LIFE, fade = Math.min(1, age / .45) * (1 - a) * (1 - a) * amt, c = pal.cols[pal.cols.length - 1 - k * 3 % 8], col = rgb(c), top = Math.max(...col, .05), tone = col.map((v, i) => (v / top * .75 + o.glow[i] * .25) * fade * (dark ? .34 : .95)); if (fade < .004) continue;
      uni(pE, { uT: at }); let rung, big; const each1 = (it, draws, e) => { gl.uniformMatrix4fv(pE.u.uM, false, it.M); gl.uniform2fv(pE.u.uHalf, it.half || WHOLE); cutting(pE, it, cam.eye); if (it.ring !== rung) { rung = it.ring; uni(pE, rung ? { uRing: rung.a, uRing2: rung.b } : { uRing2: [0, 0] }); } const gain = solo1 ? draws === big ? 3 : draws.length && draws[0].name ? 2.4 : 1.1 : 1, far = scene.back ? 1.7 : Math.max(0, 1 - (it.dist || 0) / (reach * (it.scale || 1) + 1)); uni(pE, { uEcho: e, uTone3: tone.map(v => v * gain * (solo1 ? 1 : far * far)) }); drawItem(pE, { ...it, W: { draws }, hide: false, see: 0, rough: solo1 ? 1 : lean ? 6 : 2 }, o.px, false, lean && !solo1 ? 7 : 2); };
      for (const it of list) {
        const W = it.W, arms = !!W.arms && (solo1 || (it.dist || 0) < 3); gl.uniformMatrix4fv(pE.u.uG, false, groupMats(W.rings, at * o.rate));
        const e = stamp(W, k % (LIVE + 1), at, S, arms); if (e.draws.length) each1(it, e.draws, [age + .001, 1 + a * (.5 + amt * (solo1 || scene.back ? 2.6 : 1.3)), .25 + a * (.7 + amt * (solo1 || scene.back ? 3 : 1.5)), .28]);
        big = W.draws.filter(d => d.turns); if (big.length && o.rate) each1(it, big, [age + .001, 1 + a * .42 * amt + .004, 0, 0]);
        if (arms && e.arms) each1(it, [e.arms], [age + .001, 1 + a * .4 * amt + .004, 0, 0]);
      }
      for (const it of moved) if (it.k === k) { if (!seenW.has(it.W)) seenW.add(it.W); gl.uniformMatrix4fv(pE.u.uG, false, groupMats(it.W.rings, at * o.rate)); each1(it, it.W.draws, [age + .001, 1 + a * (.3 + amt * .7), a * .5, .2]); }
    }
    for (const it of list) people(it.W, o.time, S.movers, S.coilMove); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
  }
  function present(T, n, w, h, target, lens) {
    const P = !lens && w === T.w && h === T.h ? pP : pQ; gl.bindFramebuffer(gl.FRAMEBUFFER, target || null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(P.p); bind(P, 'uC', 0, T.g); uni(P, { uN: f16 ? n : 1, uWin: [0, 0, w, h], uAsp: w / h, uLens: lens ? lens.slice(0, 4) : [0, 0, 0, 0], uThru: lens && lens[4] != null ? lens[4] : 1 }); tri();
  }
  /* two pictures as one. P: see plan() in stereo.js. box: only the first, there on the target */
  let pJ = null, pG = null, spots = null; const RED1 = [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => RED[i]), CYAN1 = [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => CYAN[i]);
  function pair([A, B], n, w, h, P, target, box) {
    pJ ||= prog(VQ, JOIN); if (P && P.way === 'anaglyph' && P.swap) [A, B] = [B, A]; const b = P ? P.boxes.map(q => [q.x, h - q.y - q.h, q.w, q.h]) : [box, box].map(q => [q.x, q.y, q.w, q.h]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target || null); if (box) gl.viewport(box.x, box.y, box.w, box.h); else gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(pJ.p); bind(pJ, 'uA', 0, A.g); bind(pJ, 'uB', 1, (B || A).g); gl.uniform1i(pJ.u.uWay, box ? 2 : P.way === 'anaglyph' ? 1 : 0);
    uni(pJ, { uN: f16 ? n : 1, uBoxA: b[0], uBoxB: b[1] }); gl.uniformMatrix3fv(pJ.u.uRed, false, RED1); gl.uniformMatrix3fv(pJ.u.uCyan, false, CYAN1); tri();
  }
  /* how near the nearest things in T are, leaving out a few odd bits. now: wait for the answer. Otherwise it is asked here, and heard a few frames later */
  const nearest = px => { const L = []; for (let i = 0; i < px.length; i += 4) if (px[i + 2] > 127) L.push((px[i] + px[i + 1] / 255) / 255); if (L.length < 12) return null; L.sort((a, b) => a - b); return Math.pow(2, L[Math.floor(L.length * .05)] * 20 - 10); };
  function gauge(T, now) {
    if (!pG) { pG = prog(VQ, FARS); spots = { t: tex(32, 18, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), b: gl.createBuffer(), s: null }; spots.f = fbo([spots.t]); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, spots.b); gl.bufferData(gl.PIXEL_PACK_BUFFER, 32 * 18 * 4, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }
    if (!now && spots.s) return; gl.bindFramebuffer(gl.FRAMEBUFFER, spots.f); gl.viewport(0, 0, 32, 18); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(pG.p); bind(pG, 'uD', 0, T.d); uni(pG, { uNF: [T.near, T.far] }); tri();
    if (now) { const px = new Uint8Array(32 * 18 * 4); gl.readPixels(0, 0, 32, 18, gl.RGBA, gl.UNSIGNED_BYTE, px); return nearest(px); }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, spots.b); gl.readPixels(0, 0, 32, 18, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); spots.s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  }
  /* how far in everything is, in a part of the picture (0 to 1, from the bottom left): w × h distances, Infinity for the sky */
  let pZ = null; function depths(T, w, h, [x0, y0, x1, y1] = [0, 0, 1, 1]) {
    pZ ||= prog(VQ, FARS.replace('uniform vec2 uNF;', 'uniform vec2 uNF; uniform vec4 uPart; uniform vec2 uGrid;').replace('ivec2(gl_FragCoord.xy/vec2(32.,18.)*s)', 'ivec2(clamp(mix(uPart.xy,uPart.zw,gl_FragCoord.xy/uGrid),0.,.9999)*s)')); const t = tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), f = fbo([t]), px = new Uint8Array(w * h * 4);
    gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(pZ.p); bind(pZ, 'uD', 0, T.d); uni(pZ, { uNF: [T.near, T.far], uPart: [x0, y0, x1, y1], uGrid: [w, h] }); tri(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(t); gl.deleteFramebuffer(f);
    return Float32Array.from({ length: w * h }, (_, i) => px[i * 4 + 2] > 127 ? Math.pow(2, (px[i * 4] + px[i * 4 + 1] / 255) / 255 * 20 - 10) : Infinity);
  }
  function heard() { if (!spots || !spots.s || gl.clientWaitSync(spots.s, 0, 0) === gl.TIMEOUT_EXPIRED) return null; gl.deleteSync(spots.s); spots.s = null; const px = new Uint8Array(32 * 18 * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, spots.b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return nearest(px); }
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
  async function still(W, H, S, cam, time, samples, onStep, lens, sh) {
    await ready(S);
    const cv = await plain(W, H, S, cam, time, samples, onStep, sh); if (!lens) return cv;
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
  function well(k, w, h, S, cam, time, n, sh) { const q = room(k, w, h); for (let i = 0; i < n; i++) frame(q.T, i, S, cam, time, { W: w, H: h, x: 0, y: 0, sh }); return finishWell(q, n); }
  /* another place, seen from where a doorway puts the camera: one frame with the shifts of frame j, or n gathered */
  function peek(k, w, h, S, cam, time, n, j, sh) { const q = room(k, w, h); for (let i = 0; i < n; i++) frame(q.T, i, S, cam, time, { W: w, H: h, x: 0, y: 0, sh, ...(n === 1 ? { j } : {}) }); return finishWell(q, n); }
  async function plain(W, H, S, cam, time, samples, onStep, sh) {
    const M = S.night ? 160 : 40, full = lean ? 1400 : 1536, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d', { willReadFrequently: true }), N = f16 ? samples : 1;
    const tw = Math.ceil(W / Math.ceil(W / full)), deep = lean ? Math.max(256, Math.floor(1.4e6 / (tw + (W > full ? 2 * M : 0))) - 2 * M) : full, th = Math.ceil(H / Math.ceil(H / deep)), T = targets(tw + (W > full ? 2 * M : 0), th + (H > deep ? 2 * M : 0)), mx = W > full ? M : 0, my = H > deep ? M : 0;
    const oT = tex(T.w, T.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), oF = fbo([oT]), px = new Uint8Array(T.w * T.h * 4);
    try {
      let k = 0, some = 1, due = 1, t0 = performance.now(); const total = Math.ceil(W / tw) * Math.ceil(H / th);
      for (let y = 0; y < H; y += th) for (let x = 0; x < W; x += tw) {
        for (let n = 0; n < N; n++) { frame(T, n, S, cam, time, { W, H, x: x - mx, y: y - my, sh }); if (--due <= 0) { await caughtUp(); noRoom(); if (onStep) onStep((k + n / N) / total); const ms = performance.now() - t0; some = ms < 70 ? Math.min(6, some * 2) : ms > 160 ? Math.max(1, some >> 1) : some; due = some; t0 = performance.now(); } }
        noRoom();
        present(T, N, T.w, T.h, oF); gl.bindFramebuffer(gl.FRAMEBUFFER, oF); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.UNSIGNED_BYTE, px); k++;
        const w = Math.min(tw, W - x), h = Math.min(th, H - y), im = cx.createImageData(w, h);
        for (let r = 0; r < h; r++) im.data.set(px.subarray(((my + h - 1 - r) * T.w + mx) * 4, ((my + h - 1 - r) * T.w + mx + w) * 4), r * w * 4);
        for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; cx.putImageData(im, x, H - y - h);
      }
    } finally { T.free(); gl.deleteTexture(oT); gl.deleteFramebuffer(oF); }
    return cv;
  }
  const bench = { prog, tex, fbo, uni, bind, tri, atl, pal: P => { if (palF) gl.uniform3fv(P.u.uPal, palF); } };
  return { bench, ready, /* may this world be shown, or would it be in the wrong clothes still? */ worn: S => !TILED.has(S.place) && !GLITCHY.has(S.place) || !!pV[clothOf(S)] || !!pV[clothOf(S) & 14] || !!pV[clothOf(S) | 1], set onCraft(f) { onCraft = f; }, onReady(f) { heardOf.add(f); }, tiles, picture, pictured, get woven() { return woven; }, caughtUp, mark, idle, rough(v) { plain1 = v; }, light(v) { light = v; }, setParts, setWorld, lend, swap, get own() { return own; }, upload, morphTo, well, peek, shadowSize, targets, frame, present, pair, gauge, depths, heard, still, f16, get solo() { return solo; }, get tris() { return tris; }, get drawn() { return drawn; }, tally(on) { const t = tally; tally = on ? {} : null; return t; } };
}
const EYE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
