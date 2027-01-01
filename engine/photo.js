/* photo.js — a photograph of one moment of Delirium, followed ray by ray.
   What the camera sees comes from the app's own shaders, drawn anew for every sample from another point of the lens, so all
   ornament stays as fine as it is and whatever is out of focus blurs as it does through glass. From there light is
   followed for real: to the lamps, off one thing onto the next, out to the sky. For that every triangle, just as it
   stands, bent and melted, is read back from the card and sorted into a tree of boxes (bvh.js). */
import { VS, FS, COMMON, HEAD, clothOf, dressed, dressedV } from './render.js?v=2.63.1';
import { STUFF, matterOf, oneOf } from './matter.js?v=2.63.1';
import { rgb } from './palette.js?v=2.63.1';
const VQ = HEAD + 'layout(location=0) in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }', WIDE = 4096, LAMPS = 24;
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lin = c => c.map(v => v ** 2.2);
/* every corner as it stands in the picture */
const VT = VS.replace('void main(){', 'flat out uint tSd;\nvoid main(){').replace(/\}\s*$/, '  tSd=sd;\n}').replace('if(uPass==0) return;', '');
/* the surface under every pixel, without any light */
const FG = FS.replace('void main(){', () => STUFF + 'void main(){').split('  /* light: a key with a real shadow')[0].replace('layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;', `layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; layout(location=2) out vec4 oP;
vec2 oct(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.); }`) + `
  vec3 g=normalize(cross(dFdx(vB),dFdy(vB))); if(any(isnan(g))) g=normalize(curled(normalize(vN)));
  vec2 e=floor((oct(g)*.5+.5)*4095.+.5); float rough=mode==6?.12:mode==1?.42:mode==7||mode==10?.50:mode==8?.38:.58; rough=mix(rough,.27,clamp(met,0.,1.)); rough=mix(mix(mix(rough,.88,snow),.32,wet*.6),.045,pool);
  int md=vK.w==1&&met>.5?2:mode, st=snow>.4||pool>.5||gem>0.?0:stuff(id,md); if(st>0&&st<4&&mode!=10) n=normalize(mix(normalize(dot(vN,n)<0.?-vN:vN),n,uMat.y)); if(st==1){ col=metalOf(id,md,col,h); met=1.; rough=mix(.34,.06,uMat.z); } else if(st>1){ rough=mix(.40,.05,uMat.z); if(st<4&&mode!=10) col=mix(solid(id),col,uMat.y); }
  if(gem>0.){ /* inside, what the app shows; on top, a real mirror */ vec3 b0=sin(qg.yzx*1.7+qg)*.22, z=studio(normalize(reflect(refract(-V,gn1,.66),gn2)+b0))*tint*1.35+tint*.16+rim*.35+rim2*tint*.2+col*uGem.w*.4; col=mix(col,clamp(z,.04,1.),gem); met=mix(met,.34,gem); rough=mix(rough,.075,gem); n=normalize(mix(n,gn1,gem)); }
  if(mode==12){ col=mix(uPal[0]*.3,vec3(.93),ball); met=ball; rough=mix(.5,.06,ball); }
  if(mode==18){ bool gl1=(vK.y&255)==1; met=gl1?0.:1.; rough=gl1?.05:.035; if(!gl1) col=min(col,.95); }
#ifdef GLITCH
  if(uGk>0){ vec3 gc=col; float ge=0., gi=0.; glitched(gc,ge,gi,n,V,c,vec3(1.)); if(any(greaterThan(abs(gc-col),vec3(.004)))) met*=.3; col=clamp(gc,0.,1.); if(ge>em){ em=ge; lit=col*1.1; } }
#endif
  bool glow=em>.02&&mode!=11; oC=vec4(clamp(col,0.,1.),clamp(met,0.,1.)); if(glow) oC.rgb=mix(oC.rgb,lit,min(1.,em)*.7);
  oN=vec4(normalize(curled(n)),mode==11?20.:glow?1.+min(em,1.)*8.:rough); oP=vec4(vB,1.+e.x*4096.+e.y); }`;
/* the blocks that have not arrived in the city of missing pieces (gthere in glitchy.js, in numbers), so that they throw no shadow either */
const hsh = x => { x = (Math.imul(x, 747796405) + 2891336453) >>> 0; x = Math.imul((x >>> ((x >>> 28) + 4)) ^ x, 277803737) >>> 0; return ((x >>> 22) ^ x) >>> 0; }, h1 = (s, k) => (hsh((Math.imul(s, 31) + k * 7919) >>> 0) & 0xffffff) / 16777216, cellOf = (x, y, z) => hsh((x + 4096 + hsh((y + 4096 + hsh((z + 4096) >>> 0)) >>> 0)) >>> 0), ramp = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const absent = ([amt, size, now, beat], at) => (x, y, z) => { const s = .74 * size, i = [x + at[0] + .137, y + .211, z + at[1] + .173].map(v => Math.floor(v / s)), id = cellOf(...i), d = Math.hypot(x, (y - 1.5) * .7, z), m = amt * (.22 + 1.15 * ramp(1.5, 13, d)) * (.5 + h1(cellOf(...i.map(v => Math.floor(v / 5))), 5)) + .07 * amt * Math.sin(now * .35 + 6.2832 * h1(id, 4)) + .16 * amt * beat; return (h1(id, 3) - m) / .1 + 1 < .4; };
const GLASSY = FS.slice(FS.indexOf('vec3 glass(vec2 p'), FS.indexOf('/* light through moving water */'));
const TRACE = HEAD + COMMON + `
precision highp usampler2D;
uniform sampler2D uC, uN, uP, uNode, uTri, uBack, uPrev, uPic; uniform vec4 uPicK; uniform usampler2D uShade; uniform float uWas;
uniform vec3 uEye, uMid, uKeyAt, uKeyCol, uTop, uBot, uBox1, uBox2, uFill, uLampCol, uSun, uGlc, uHotL; uniform float uGa; uniform vec4 uGl; uniform vec4 uLamp[${LAMPS}]; uniform int uLamps, uBounce; uniform float uKeyR, uEps, uGloss, uGlow, uCap, uNave, uT2, uExp, uSoftBack; uniform vec2 uAt, uFull, uOff, uLens, uNF; uniform vec4 uFog, uDisco; uniform vec3 uFwd, uX, uY; uniform float uTan; uniform uint uTurn; out vec4 o;
uint rs; float rnd(){ rs=rs*747796405u+2891336453u; uint w=((rs>>((rs>>28u)+4u))^rs)*277803737u; return float((w>>22u)^w)*2.3283064e-10; }
vec2 pair(int k){ /* evenly spread from frame to frame, and different from pixel to pixel */ vec2 r=vec2(rnd(),rnd()); if(k>4) return r; uint s=hsh(uint(gl_FragCoord.x)+hsh(uint(gl_FragCoord.y)+uint(k)*7919u)); vec2 a=k==0?vec2(.7548777,.5698403):k==1?vec2(.4142136,.7320508):k==2?vec2(.2360680,.6457513):k==3?vec2(.3166248,.6055513):vec2(.1231056,.3588989); return fract(vec2(h1(s,1u),h1(s,2u))+float(uTurn)*a); }
vec3 vn3o(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); float t=max(-n.z,0.); n.x+=n.x>=0.?-t:t; n.y+=n.y>=0.?-t:t; return normalize(n); }
ivec2 at(int i){ return ivec2(i%${WIDE},i/${WIDE}); }
${GLASSY}
/* the nearest triangle along a ray, or whether there is any before m */
bool trace(vec3 p,vec3 d,float m,bool any1,out int tri,out vec3 b){
  vec3 q=vec3(abs(d.x)<1e-8?1e-8:d.x,abs(d.y)<1e-8?1e-8:d.y,abs(d.z)<1e-8?1e-8:d.z), iv=1./q, oi=p*iv; int st[40]; int sp=0, k=0; tri=-1; b=vec3(0.,0.,m);
  for(int g=0;g<700;g++){
    if(k>=0){ int e=k*4; vec4 a0=texelFetch(uNode,at(e),0), a1=texelFetch(uNode,at(e+1),0), b0=texelFetch(uNode,at(e+2),0), b1=texelFetch(uNode,at(e+3),0);
      vec3 l=a0.xyz*iv-oi, h=a1.xyz*iv-oi, s=min(l,h), t=max(l,h); float n0=max(max(s.x,s.y),max(s.z,0.)), f0=min(min(t.x,t.y),min(t.z,b.z)); l=b0.xyz*iv-oi; h=b1.xyz*iv-oi; s=min(l,h); t=max(l,h); float n1=max(max(s.x,s.y),max(s.z,0.)), f1=min(min(t.x,t.y),min(t.z,b.z));
      bool x=n0<=f0*1.0000004, y=n1<=f1*1.0000004; int i0=int(a0.w), i1=int(b0.w); if(x&&y){ if(n1<n0){ int z=i0; i0=i1; i1=z; } if(sp<40) st[sp++]=i1; k=i0; continue; } if(x){ k=i0; continue; } if(y){ k=i1; continue; } }
    else { int c=-k, n=c&7, f=c>>3; for(int i=f;i<f+n;i++){ vec4 u=texelFetch(uTri,at(i*3),0), v=texelFetch(uTri,at(i*3+1),0), w=texelFetch(uTri,at(i*3+2),0); vec3 e1=vec3(u.w,v.xy), e2=vec3(v.zw,w.x), h=cross(q,e2); float D=dot(e1,h); if(abs(D)<1e-14) continue; D=1./D; vec3 s=p-u.xyz; float x=dot(s,h)*D; if(x<0.||x>1.) continue; vec3 r=cross(s,e1); float y=dot(q,r)*D; if(y<0.||x+y>1.) continue; float t=dot(e2,r)*D; if(t>0.&&t<b.z){ b=vec3(x,y,t); tri=i; if(any1) return true; } } }
    if(sp==0) break; k=st[--sp]; }
  return tri>=0; }
/* what a ray finds that leaves the scene: a soft room of light, with two big screens in it that shine on metal and glass */
vec3 room(vec3 d){ float y=d.y*.5+.5; vec3 c=mix(uBot,uTop,smoothstep(.0,1.,y)); float a=max(0.,dot(d,normalize(uKeyAt-uEye-uFwd*2.))), b=max(0.,dot(d,normalize(uX*-.8+uY*.35-uFwd*.4))); return c+uBox1*smoothstep(.80,.93,a)+uBox2*smoothstep(.84,.95,b); }
/* the surface of a triangle met on the way */
${STUFF}
void skin(int i,vec3 b,vec3 d,vec3 hit,out vec3 alb,out float met,out float rough,out vec3 em,out vec3 n,out vec3 gn){
  uvec4 a=texelFetch(uShade,at(i*2),0), c=texelFetch(uShade,at(i*2+1),0); vec4 u=texelFetch(uTri,at(i*3),0), v=texelFetch(uTri,at(i*3+1),0), w=texelFetch(uTri,at(i*3+2),0); gn=normalize(cross(vec3(u.w,v.xy),vec3(v.zw,w.x)));
  float z=1.-b.x-b.y; n=vn3o(unpackSnorm2x16(a.x))*z+vn3o(unpackSnorm2x16(a.y))*b.x+vn3o(unpackSnorm2x16(a.z))*b.y; n=dot(n,n)>1e-6?normalize(n):gn; if(dot(gn,d)>0.) gn=-gn; if(dot(n,gn)<0.) n=-n; if(dot(n,d)>-.02) n=normalize(n-d*(dot(n,d)+.02));
  vec2 uv=unpackHalf2x16(c.x)*z+unpackHalf2x16(c.y)*b.x+unpackHalf2x16(c.z)*b.y; int mode=int(c.w&255u), m=int((c.w>>8)&255u), fam=int((c.w>>16)&15u); Set s=pick(a.w,fam); float h; met=0.; rough=.6; em=vec3(0.);
  if(mode==11){ vec3 q=hit+vec3(uAt.x,0.,uAt.y); bool rose=abs(gn.z)>.5; float k=floor(q.z/4.+.5); alb=vec3(.05); vec3 g=rose?glass((q.xy-vec2(0.,5.6))/1.05,floor(q.z/4.)*2.+901.,uT2,.02):glass(vec2(q.z-k*4.,q.y-3.1)/1.15,k*2.+(q.x>0.?1.:0.),uT2,.02); em=pow(max(g,0.),vec3(2.2))*3.; return; }
  if(mode==13||mode==14){ alb=vec3(.05); em=pow(mode==13?tiles(hit.xz+uAt,hit.y>uDisco.x?1.:0.):m==250?vec3(1.,.80,.42):neon(m),vec3(2.2))*uGlow*2.4; return; }
  if(mode==17){ alb=vec3(.05); em=pow(uHotL,vec3(2.2))*uGlow*3.; return; }
  if(mode==15){ alb=pow(mix(uPal[11],uPal[17],.3),vec3(2.2)); em=alb*(uGlow*.6+uGa*.8); return; }
  if(mode==12){ alb=vec3(.85); met=1.; rough=.12; return; }
  if(mode==18){ bool gl1=m==1; alb=pow(gl1?s.mid:vec3(.93),vec3(2.2)); met=gl1?0.:1.; rough=.05; return; }
  if(mode==19){ alb=pow(mix(s.mid,mix(uPal[11],uPal[13],.4),.45)*.85,vec3(2.2)); rough=.62; return; }
  if(mode==20){ alb=pow(m==0||m==5?vec3(.55):m==2?vec3(.24,.42,.58):m==3?vec3(.30,.12,.08):m==4?vec3(.76,.88,.95):mix(s.mid,s.ivory,.5),vec3(2.2)); rough=.8; return; }
  if(mode==16){ alb=textureLod(uPic,uv,3.).rgb; alb=pow(mix(alb,ramp(dot(alb,vec3(.299,.587,.114))),uPicK.y),vec3(2.2)); return; }
  if(mode==1) alb=m>248?pow(coral(m,pow(s.mid,vec3(1./2.2))),vec3(2.2)):s.mid; else if(mode==2){ alb=s.gold; if(dot(alb,vec3(.33))<.35) alb=uPal[13]; met=1.; rough=.27; } else if(mode==5) alb=uPal[0]*.7; else if(mode==10) alb=mix(uPal[11],vec3(1.),.25); else if(mode==9) alb=uPal[0]*.4; else if(mode==7) alb=mix(uPal[3],uPal[11],.3); else if(mode==6) alb=uPal[11]; else if(fam==1||mode==8) alb=mix(s.mid,mix(s.ivory,s.gold,.4),.38);
  else { bool flat1=uv.x<-90.; vec3 t=textureLod(uAtl,vec3(flat1?hit.xy*3.+hit.z:uv,m),flat1?7.:2.5).rgb; vec2 t2=textureLod(uAtl,vec3(flat1?hit.xy*3.+hit.z:uv,acc(m)),flat1?7.:2.5).rg; alb=paint(t,t2,s,h); }
  { float id=h1(a.w&0x7fffffu,21u); int st=stuff(id,mode); if(st==1){ alb=metalOf(id,mode,alb,.6); met=1.; rough=mix(.34,.10,uMat.z); } else if(st>1){ rough=mix(.40,.10,uMat.z); if(st<4&&mode!=10) alb=mix(solid(id),alb,uMat.y); } }
  if((mode==5&&h1(a.w&0x7fffffu,21u)<.7)||fam==3) em=vec3(1.,.45,.09)*uGlow*(fam==3?3.:1.6); alb=pow(clamp(alb,0.,1.),vec3(2.2)); }
float D1(float nh,float a){ float d=nh*nh*(a*a-1.)+1.; return a*a/(3.14159*d*d); }
float V1(float nl,float nv,float a){ float k=a*.5; return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 body(vec3 l,vec3 v,vec3 n,vec3 alb,float met,float rough){ float nl=max(dot(n,l),0.), nv=max(dot(n,v),.02); vec3 h=normalize(l+v); float f=pow(1.-max(dot(h,v),0.),5.); vec3 F=mix(vec3(.045*uGloss),alb,met); F+=(1.-F)*f*(1.-rough)*min(1.,uGloss); return (alb*(1.-met)*(1.-F)/3.14159+F*D1(max(dot(n,h),0.),rough*rough)*V1(nl,nv,rough*rough))*nl; }
void main(){
  vec2 px=gl_FragCoord.xy; ivec2 q=ivec2(px-uOff); vec4 P=texelFetch(uP,q,0); rs=hsh(uint(px.x)+hsh(uint(px.y)+hsh(uTurn+77u))); vec3 rad=vec3(0.); vec4 was=uWas>0.?texelFetch(uPrev,ivec2(px),0):vec4(0.);
  vec2 uv=px/uFull+uLens; vec3 sky=textureLod(uBack,uv,uSoftBack).rgb/uExp; 
  if(P.w<.5){ o=vec4(sky,0.)+was; return; }
  vec4 A=texelFetch(uC,q,0), N=texelFetch(uN,q,0); vec3 p=P.xyz, d=normalize(p-uEye), n=normalize(N.xyz), alb=pow(A.rgb,vec3(2.2)); float e=P.w-1.; vec3 gn=vn3o(vec2(floor(e/4096.),mod(e,4096.))/4095.*2.-1.); if(dot(gn,d)>0.) gn=-gn; if(dot(n,gn)<0.) n=-n; if(dot(n,d)>-.02) n=normalize(n-d*(dot(n,d)+.02)); float met=A.a, rough=N.w, z=dot(p-uEye,uFwd);
  vec3 thr=vec3(1.), em=vec3(0.); if(rough>10.){ em=alb*(.9+uGlow*.8)*2.; alb=vec3(.05); rough=.1; } else if(rough>1.){ em=alb*(rough-1.)/8.*uGlow*2.4; rough=.4; }
  /* one loop with a single search in it: the shadow rays to the sun, the key light and a lamp, and the way on, take turns.
     Written out one after the other, the search would be pasted in at every place, and Windows would take a minute over it */
  if(uGa>0.){ /* the light within reaches everything, whatever is in between, and is strongest where it is narrow */ vec3 l=uGl.xyz-p; float w=length(l), k=(.22+.78*clamp(dot(n,l/max(w,1e-3))*.6+.4,0.,1.))/(1.+1.7*w*w/(uGl.w*uGl.w)); rad+=alb*uGlc*k*1.5*uGa/uExp; }
  int stage=0, b=0; float pick1=0.; vec2 r=vec2(0.); vec3 v=-d, s=p;
  for(int it=0;it<28;it++){
    vec3 l=vec3(0.), pend=vec3(0.); float far=1e6; bool go=false;
    if(stage==0){ rad+=min(thr*em,vec3(b==0?40.:uCap)); if(b>=uBounce){ rad+=thr*(alb*uFill); break; } v=-d; s=p+gn*uEps; r=pair(b*2); pick1=rnd(); stage=uNave>0.||uDisco.w>0.?1:2; }
    if(stage==1&&uDisco.w>0.){ /* the spots of the mirror ball */ float z0=p.z+uAt.y; vec3 c=vec3(-uAt.x,uDisco.x,floor(z0/uDisco.y+.5)*uDisco.y-uAt.y)-p; far=length(c)-uDisco.z*1.12; l=c/length(c); if(far>0.&&dot(l,n)>0.&&dot(l,gn)>0.){ vec3 g=spots(p); pend=thr*pow(g,vec3(1.6))*uGlow*2.6; go=dot(g,vec3(1.))>.002; } }
    else if(stage==1){ /* the sun behind the stained glass */ l=normalize(uSun+(vec3(rnd(),rnd(),rnd())-.5)*.012); far=(-3.9-(p.x+uAt.x))/min(l.x,-.05)-.12; if(dot(l,n)>0.&&dot(l,gn)>0.&&far>0.){ vec3 g=stained(p); pend=thr*pow(g,vec3(2.2))*uKeyCol*2.4; go=dot(g,vec3(1.))>.002; } }
    else if(stage==2){ /* the key light: a ball of light somewhere out there */ vec3 c=normalize(uKeyAt-p), t=normalize(abs(c.y)<.9?cross(c,vec3(0,1,0)):cross(c,vec3(1,0,0))), w=cross(c,t); float R=sqrt(r.x)*uKeyR, a=6.2831853*r.y; vec3 to=uKeyAt+(t*cos(a)+w*sin(a))*R-p, k=uKeyAt-uMid; float L=length(to); l=to/L; far=L-uEps*2.; pend=thr*uKeyCol*(uNave>0.||uDisco.w>0.?.16:1.)*min(2.2,dot(k,k)/(L*L)); go=true; }
    else if(stage==3){ if(uLamps>0){ /* one of the lamps, the near ones more often */ float sum=0.; int k=0; for(int i=0;i<uLamps;i++){ vec3 c=uLamp[i].xyz-p; float R=uLamp[i].w*uLamp[i].w, w=R/(dot(c,c)+R); sum+=w; if(rnd()*sum<w) k=i; } vec4 K=uLamp[k]; vec3 c=K.xyz-p; far=length(c)-K.w*1.7; l=normalize(c+(vec3(rnd(),rnd(),rnd())-.5)*K.w*.9); pend=thr*uLampCol*sum*3.; go=far>0.; } }
    else { /* and on to wherever the light may have come from */
      r=pair(b*2+1); float nv=max(dot(n,v),.02), f0=pow(1.-nv,5.); vec3 F=mix(vec3(.045*uGloss),alb,met); F+=(1.-F)*f0*(1.-rough)*min(1.,uGloss); float pS=mix(clamp(dot(F,vec3(.333))*2.,.06,.6),1.,met); vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), w=cross(n,t); float an=6.2831853*r.y;
      if(pick1<pS){ float a=rough*rough, c2=sqrt((1.-r.x)/(1.+(a*a-1.)*r.x)), s2=sqrt(max(0.,1.-c2*c2)); vec3 h=t*cos(an)*s2+w*sin(an)*s2+n*c2; l=reflect(d,h); float nl=dot(n,l); if(nl<=0.) break; thr*=F*V1(nl,nv,a)*4.*nl*max(dot(v,h),0.)/max(c2,.01)/pS; }
      else { float q1=sqrt(r.x); l=t*cos(an)*q1+w*sin(an)*q1+n*sqrt(max(0.,1.-r.x)); thr*=alb*(1.-met)*(1.-F)/(1.-pS); }
      if(dot(gn,l)<=0.) break; thr=min(thr,vec3(4.)); if(max(thr.x,max(thr.y,thr.z))<.004) break; go=true; }
    if(stage<4&&go){ go=dot(l,n)>0.&&dot(l,gn)>0.; if(go){ pend=min(pend*body(l,v,n,alb,met,rough),vec3(uCap)); go=max(pend.x,max(pend.y,pend.z))>.0008; } }
    if(go){ int tri; vec3 hit; bool any1=trace(s,l,far,stage<4,tri,hit);
      if(stage<4){ if(!any1) rad+=pend; }
      else { if(!any1){ rad+=min(thr*room(l),vec3(uCap)); break; } p=s+l*hit.z; d=l; skin(tri,hit,d,p,alb,met,rough,em,n,gn); if(uGa>0.&&b==0) rad+=thr*uGlc*exp(-hit.z*9.)*.9*uGa/uExp; if(uLamps>0&&dot(em,vec3(1.))>4.*uGlow) em=vec3(0.);      // that lamp has been counted already
        b++; stage=0; continue; } }
    stage++;
  }
  if(uFog.y>0.){ float hz=1.-exp(-pow(max(0.,z-uFog.x)/uFog.y,1.5)); rad=mix(rad,textureLod(uBack,uv,7.).rgb/uExp,hz*uFog.z); }
  if(any(isnan(rad))||any(isinf(rad))) rad=vec3(0.); o=vec4(rad,1.)+was; }`;
const TONE = `vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
/* the light that film turns into this color */
vec3 unfilm(vec3 y){ y=min(y,vec3(.97)); vec3 a=2.51-2.43*y, b=.03-.59*y, c=-.14*y; return (-b+sqrt(max(b*b-4.*a*c,0.)))/(2.*a); }`;
/* what stands behind it all: Delirium's own sky, or a studio wall far out of focus */
const BACK = HEAD + COMMON + TONE + `uniform sampler2D uS; uniform vec2 uRes; uniform float uOwn2, uBokeh, uDim; uniform vec3 uTop, uBot; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/uRes; vec3 c=pow(texture(uS,u).rgb,vec3(2.2))*uDim; if(uOwn2<.5){ float A=uRes.x/uRes.y; vec2 v=(u-.5)*vec2(A,1.); c=mix(uBot,uTop,smoothstep(-.6,.65,v.y)); c=mix(c,uTop*1.25,.6*exp(-dot(v,v)*3.5));
  for(int k=0;k<2;k++){ float n=k==0?3.2:6.; vec2 g=v*n+vec2(7.3*float(k),2.7), i=floor(g); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 e=i+vec2(x,y); uint s=hsh(uint(int(e.x)+300)+hsh(uint(int(e.y)+300)+uint(k)*91u)); if(h1(s,1u)>.5) continue; float r=mix(.18,.42,h1(s,2u)), l=length(g-e-.5-(vec2(h1(s,3u),h1(s,4u))-.5)*.6)/r; vec3 t=pow(uPal[15+int(h1(s,5u)*5.)],vec3(2.2)); c+=(1.-smoothstep(.90,1.,l))*(.7+.3*smoothstep(.6,.95,l))*mix(t,uTop,.4)*uBokeh*(.10+.22*h1(s,6u)); } } }
  o=vec4(unfilm(min(c,vec3(.97))),1.); }`;
const SMALL = HEAD + `uniform sampler2D uC; uniform vec2 uRes; out vec4 o; void main(){ ivec2 s=textureSize(uC,0), q=ivec2(gl_FragCoord.xy/uRes*vec2(s)); vec4 c=vec4(0.); int k=max(1,int(float(s.y)/uRes.y)); for(int y=0;y<4;y++)for(int x=0;x<4;x++){ vec4 t=texelFetch(uC,min(q+ivec2(x,y)*k/4,s-1),0); c+=t; } o=c/16.; }`;
const DEVELOP = HEAD + TONE + `uniform sampler2D uC, uB, uFly; uniform float uFlies, uN, uExp, uGrain, uVig, uSat, uCon, uBloom, uRaw2, uVi; uniform vec2 uRes; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 s=vec2(textureSize(uC,0)), u=gl_FragCoord.xy/uRes; vec3 c=(s==uRes?texelFetch(uC,ivec2(gl_FragCoord.xy),0):texture(uB,u)).rgb/uN; if(s!=uRes){ ivec2 q=ivec2(u*s); c=texelFetch(uC,q,0).rgb/uN; } vec3 g=vec3(0.); for(int i=0;i<4;i++) g+=textureLod(uB,u,float(i)*1.2+.8).rgb/uN*.25; c=mix(c,g,uBloom*.16); c+=max(g-1.2/uExp,0.)*uBloom*.5;
  c=pow(film(c*uExp),vec3(1./2.2)); float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.-2.*c),uCon); if(uVi>0.){ vec3 k=max(mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.28),0.)*1.22; k=k/(1.+max(max(k.r,max(k.g,k.b))-.80,0.)*.62); c=mix(c,min(k,1.),uVi); } if(uFlies>0.){ vec4 k=min(texture(uFly,u)*uFlies,1.); c=c*(1.-k.a)+k.rgb; } vec2 v=(u-.5)*2.; c*=1.-uVig*.40*smoothstep(.35,1.9,dot(v,v)); float k=1000./uRes.y; vec2 f=floor(gl_FragCoord.xy*min(1.,k*1.4)); c+=(h(f)+h(f+17.)-1.)*uGrain*.075*(1.-abs(l-.45)); o=vec4(clamp(c+(h(f+5.)-.5)/255.,0.,1.),1.); }`;
/* sixteen-bit floats, two in one number */
const f1 = new Float32Array(1), u1 = new Uint32Array(f1.buffer), half = v => { f1[0] = v; const x = u1[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112; if (e <= 0) return s; if (e > 30) return s | 0x7bff; return s | e << 10 | x >>> 13 & 1023; };
const octa = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = b; } const f = v => Math.round(clamp(v, -1, 1) * 32767) & 65535; return (f(x) | f(y) << 16) >>> 0; };
export const LIGHTS = { auto: 'Whatever suits it', left: 'From the left', right: 'From the right', back: 'From behind', front: 'From the front', top: 'From above' };
const FROM = { left: [-.85, .6, -.25], right: [.85, .6, -.25], back: [-.35, .75, .85], front: [-.4, .55, -.9], top: [.1, 1, .05] }, REACH = [6, 2.4, 1.2, .7, .4];
export const LOOK = { blur: .45, light: 'auto', key: 1, fill: 1, soft: .5, warm: .5, lamps: 1, gloss: 1, exposure: 0, back: 'own', bokeh: .5, closer: 0, grain: .25, vig: .5, sat: 1.05, con: .25, bloom: .4, focus: null };
const FINISH = new Set(['exposure', 'grain', 'vig', 'sat', 'con', 'bloom']), halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

export class Photo {
  /* take(w, h): the settings and the camera to photograph, as the app's own moment() gives them */
  constructor(gl, R, take, time, lean) { Object.assign(this, { gl, R, take, time, lean }); this.n = 0; this.live = true; if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('This device cannot follow light: its graphics lack floating-point pictures.'); this.blend = !!gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear'); this.most = lean ? 520000 : 1900000;
    const K = R.bench; this.pT = K.prog(VT, HEAD + 'void main(){}', ['vB', 'vN', 'vU', 'vK', 'tSd']); this.pG = K.prog(VS, FG); this.pR = K.prog(VQ, TRACE); this.pB = K.prog(VQ, BACK); this.pS = K.prog(VQ, SMALL); this.pD = K.prog(VQ, DEVELOP); this.strip = lean ? .02 : .04; }
  /* ── the scene, once ── */
  async open(w, h, step = () => {}) {
    const T0 = performance.now(), log = this.log = {}; const stamp = k => { log[k] = Math.round(performance.now() - T0); };
    const { gl, R } = this; this.free(); this.W = w; this.H = h; const { st, c } = this.take(w, h); const cloth = clothOf(st); if (cloth !== (this.cloth || 0)) { this.cloth = cloth; gl.deleteProgram(this.pG.p); this.pG = R.bench.prog(dressedV(cloth), dressed(FG, cloth)); const bent = !!(cloth & 8); if (bent !== !!this.bent) { this.bent = bent; gl.deleteProgram(this.pT.p); this.pT = R.bench.prog(bent ? VT.replace(HEAD, HEAD + '#define GLITCH\n') : VT, HEAD + 'void main(){}', ['vB', 'vN', 'vU', 'vK', 'tSd']); } } this.st = st; this.c = c; step(.05); await R.ready({ bg: st.bg }); const T = this.T0 = R.targets(8, 8), go = f => R.frame(T, 0, st, c, this.time(), { W: w, H: h, x: 0, y: 0, alt: f });
    /* how fine may the shapes be, so that everything fits? */
    let n = 0; for (const p of this.lean ? [700, 500, 350, 240, 160] : [1300, 1000, 750, 550, 400, 280, 180]) { c.pxH = p; n = 0; go(X => { gl.useProgram(this.pT.p); X.sink((d, I, m, k) => { n += m / 3 * k; }); X.each(this.pT, X.items, X.least); X.sink(null); }); if (n <= this.most) break; }
    let Z; go(X => { Z = X; }); this.Z = { scene: Z.scene, time: Z.time, voidc: Z.voidc, glow: Z.glow, pal: Z.pal, sun: Z.sun, night: Z.night, sea: Z.sea, near: Z.near, far: Z.far, tn: Z.tn, ga: Z.ga, lit: Z.lit, hot: Z.hot };
    this.cap = Math.min(n, this.most); this.sizes(); this.whole(null); const V = this.view(12, 9); this.pts = V.filter(q => q); const F = this.focusAt(this.look && this.look.focus);
    const P = new Float32Array(this.cap * 9), S = new Uint32Array(this.cap * 8); stamp('view'); step(.15); let got = this.corners(go, P, S); for (let i = 0; !got.n && i < 3 && !gl.isContextLost(); i++) { await new Promise(r => setTimeout(r, 400)); got = this.corners(go, P, S); }      // a card with too much to do may hand back nothing
    this.count = got.n; if (!got.n) throw new Error(gl.isContextLost() ? 'The graphics card was too busy. Please open the photo again.' : 'There is nothing in this picture to photograph.'); stamp('corners'); step(.35);
    const { f, X, Y } = this.cam(0), list = []; this.names = []; const mid = this.Z.scene.wall ? c.at.slice() : this.pts.length ? add([0, 0, 0], this.pts.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / this.pts.length) : add(c.eye, f, F); this.mid = mid;
    const box = this.Z.scene.room;      // in a closed cube the light keeps away from the walls, or it would burn a white patch into one
    for (const k in FROM) for (const r of REACH) { const v = FROM[k], l = len(v), D = Math.max(F, .6) * r; list.push([0, 1, 2].map(i => mid[i] + (X[i] * v[0] + Y[i] * v[1] + f[i] * v[2]) / l * D).map((p, i) => box ? Math.max(box[0][i] - box[1], Math.min(box[0][i] + box[1], p)) : p)); this.names.push([k, r]); }
    const near = this.pts.map(p => add(p, sub(c.eye, p), .004)), W = new Worker(new URL('./bvh.js?v=2.63.1', import.meta.url), { type: 'module' }); const V2 = await new Promise((ok, no) => { W.onmessage = e => ok(e.data); W.onerror = e => no(new Error(e.message || 'The scene could not be sorted.')); W.postMessage({ P, S, n: got.n, points: near, lights: list }, [P.buffer, S.buffer]); }).finally(() => W.terminate());
    if (!this.live) return this; if (gl.isContextLost()) throw new Error('The graphics card ran out of room. Try a smaller size.'); stamp('tree'); step(.8); this.reach = V2.reach; this.spots = list; this.lamps = got.lamps;
    const put = (A, per, i, f, t) => { const n = A.length / 4, hh = Math.ceil(n / WIDE), x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, i, WIDE, hh); const full = Math.floor(n / WIDE); if (full) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, WIDE, full, f, t, A.subarray(0, full * WIDE * 4)); if (n > full * WIDE) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, full, n - full * WIDE, 1, f, t, A.subarray(full * WIDE * 4)); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST)); return x; };
    this.tN = put(V2.nodes, 4, gl.RGBA32F, gl.RGBA, gl.FLOAT); this.tT = put(V2.tris, 3, gl.RGBA32F, gl.RGBA, gl.FLOAT); this.tS = put(V2.shade, 2, gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT); step(1); this.exp = 1; this.set(this.look || {}); return this;
  }
  /* the picture's size can change without sorting the scene again, as long as its shape stays */
  sizes() {
    const { gl, R, W, H } = this, K = R.bench; (this.bufs || []).forEach(f => f()); this.bufs = []; const tex = (w, h, i, f, t, lin) => { const x = K.tex(w, h, i, f, t, lin); this.bufs.push(() => gl.deleteTexture(x)); return x; }, fb = (c, d) => { const x = K.fbo(c, d); this.bufs.push(() => gl.deleteFramebuffer(x)); return x; };
    const most = this.lean ? 1024 : 2048; this.tw = Math.min(W, most); this.th = Math.min(H, this.lean ? 1024 : 1536); const { tw, th } = this; this.g = [tex(tw, th, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE), tex(tw, th, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT), tex(tw, th, gl.RGBA32F, gl.RGBA, gl.FLOAT)]; this.fG = fb(this.g, tex(tw, th, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT));
    this.a = Array.from({ length: this.blend ? 1 : 2 }, () => { const t = tex(W, H, gl.RGBA32F, gl.RGBA, gl.FLOAT); return { t, f: fb([t]) }; }); this.sw = Math.max(16, Math.round(W / 4)); this.sh = Math.max(16, Math.round(H / 4)); this.b = tex(this.sw, this.sh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true); this.fB = fb([this.b]); this.n = 0;
    const k = Math.min(1, 1400 / Math.max(W, H)); this.kw = Math.round(W * k); this.kh = Math.round(H * k); this.k = tex(this.kw, this.kh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true); this.fK = fb([this.k]);
    /* the sky on its own */
    const Q = R.targets(this.kw, this.kh), s = tex(this.kw, this.kh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, true), fs = fb([s]); for (let i = 0; i < 4; i++) R.frame(Q, i, { ...this.st, vivid: 0, ink: 0, vig: 0, grain: 0, mono: false, echo: 0 }, { ...this.c, inner: null }, this.time(), { W: this.kw, H: this.kh, x: 0, y: 0, empty: true }); R.present(Q, 4, this.kw, this.kh, fs); this.sky = s; Q.free(); this.fly = null; this.flyAt = ''; this.bufs.push(() => { if (this.fly) gl.deleteTexture(this.fly); this.fly = null; });
  }
  /* what is in the air is laid over the finished photo. It is seen from where the camera is now, so that it comes closer along with the rest */
  air() {
    const { gl, R } = this, key = this.move.map(v => v.toFixed(5)).join(); if (this.fly && key === this.flyAt) return; this.flyAt = key; const wx = this.st.wx; if (wx && wx[0] + wx[1] + wx[3] > 0 || this.st.swirl > 0 || this.st.fire > 0 || this.st.flames > 0 || ['foundry', 'portals', 'orbit', 'moon'].includes(this.st.place)) { if (this.fly) gl.deleteTexture(this.fly); const Q = R.targets(this.kw, this.kh); R.frame(Q, 0, { ...this.st, echo: 0 }, { ...this.cam(0).c, inner: null }, this.time(), { W: this.kw, H: this.kh, x: 0, y: 0 }); const t = this.fly = Q.air; Q.air = null; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)); Q.free(); }
  }
  /* the camera of sample i: somewhere on the lens. F: how far away it is sharp */
  cam(i, F, A = 0) {
    const c = this.c, norm = v => v.map(x => x / len(v)), X3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], f = norm(sub(c.at, c.eye)), X = norm(X3(f, c.up || [0, 1, 0])), Y = X3(X, f), r = Math.sqrt(halton(i + 1, 11)) * A, a = halton(i + 1, 13) * Math.PI * 2, x = r * Math.cos(a), y = r * Math.sin(a), go = this.move || [0, 0, 0], d = [0, 1, 2].map(j => go[j] + X[j] * x + Y[j] * y);
    return { c: { ...c, eye: add(c.eye, d), at: add(c.at, d), ahead: Math.max(0, dot(go, f)), least: (this.F || 0) * .04 }, f, X, Y, sh: A ? [-x / F, -y / F] : [0, 0] };
  }
  /* what the camera sees, into the part of the picture that starts at x, y */
  surface(i, q, x = 0, y = 0) {
    const { gl, R, pG } = this, K = R.bench; q ||= this.cam(i, 1); R.frame({ w: this.tw, h: this.th }, i, this.st, q.c, this.time(), { W: this.W, H: this.H, x, y, sh: q.sh, alt: X => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); gl.viewport(0, 0, this.tw, this.th); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); for (let k = 0; k < 3; k++) gl.clearBufferfv(gl.COLOR, k, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]); gl.useProgram(pG.p); X.common(pG); K.bind(pG, 'uAtl', 0, K.atl, true); gl.uniformMatrix4fv(pG.u.uVP, false, X.VP); gl.uniform1i(pG.u.uPass, 1); X.surface(pG); X.each(pG, X.items, X.least); this.jit = X.jit; } });
  }
  /* all of the picture at once, for measuring: one bigger than a tile is made smaller, as a tile alone would show no more than its corner */
  whole(q) { const { W, H } = this, k = Math.min(1, this.tw / W, this.th / H); this.mw = Math.max(1, Math.floor(W * k)); this.mh = Math.max(1, Math.floor(H * k)); this.W = this.mw; this.H = this.mh; try { this.surface(0, q); } finally { this.W = W; this.H = H; } }
  /* where in the scene the points of a grid lie */
  view(nx, ny) { const { gl } = this, o = [], b = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); gl.readBuffer(gl.COLOR_ATTACHMENT2); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { gl.readPixels(Math.floor((i + .5) / nx * this.mw), Math.floor((j + .5) / ny * this.mh), 1, 1, gl.RGBA, gl.FLOAT, b); o.push(b[3] > .5 ? [b[0], b[1], b[2]] : null); } gl.readBuffer(gl.COLOR_ATTACHMENT0); return o; }
  /* how far away the thing at this spot of the picture is (0..1 from the lower left), or whatever is near the middle */
  focusAt(p) {
    /* somebody in the picture is what it is about */
    if (!p && this.c.me) { const { f } = this.cam(0), d = dot(sub(this.c.me, add(this.c.eye, this.move || [0, 0, 0])), f); if (d > .05) return d; }
    const { gl } = this, { f } = this.cam(0), eye = add(this.c.eye, this.move || [0, 0, 0]), b = new Float32Array(4), deep = (x, y) => { gl.readPixels(clamp(Math.floor(x * this.mw), 0, this.mw - 1), clamp(Math.floor(y * this.mh), 0, this.mh - 1), 1, 1, gl.RGBA, gl.FLOAT, b); return b[3] > .5 ? dot(sub([b[0], b[1], b[2]], eye), f) : 0; };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fG); gl.readBuffer(gl.COLOR_ATTACHMENT2); const L = []; if (p) { const d = deep(p[0], p[1]); if (d > 0) L.push(d); } else for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (Math.hypot(i, j) < 3.7) { const d = deep(.5 + i * .085, .52 + j * .075); if (d > 0) L.push(d); }
    gl.readBuffer(gl.COLOR_ATTACHMENT0); L.sort((a, b) => a - b); return L.length ? L[Math.floor(L.length * .28)] : this.F || Math.max(.4, this.c.dist || 3);
  }
  /* all triangles, read back as they stand */
  corners(go, P, S) {
    const { gl, R, pT } = this, SIZE = 52, room = this.lean ? 12e6 : 40e6, buf = gl.createBuffer(), tf = gl.createTransformFeedback(), thin = new Map(), junk = [], data = new ArrayBuffer(Math.floor(room / SIZE) * SIZE), F = new Float32Array(data), U = new Uint32Array(data), lamps = new Map(), gk = this.Z.scene.glitch, lost = gk && gk.kind === 4 ? absent(gk.x, this.Z.scene.at || [0, 0]) : null; let used = 0, todo = [], n = 0; gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, buf); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, data.byteLength, gl.STREAM_READ);
    const flush = () => { if (!used) return; gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null); gl.bindBuffer(gl.COPY_READ_BUFFER, buf); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, new Uint8Array(data, 0, used)); gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      for (const { at, c, k, half: hv, cut, gap } of todo) for (let j = 0; j < k; j++) { const o = at + j * c.nv * 13; if ((U[o + 11] | 0) === 3) { let x = 0, y = 0, z = 0, r = 0; const m = Math.min(c.nv, 60); for (let i = 0; i < m; i++) { const q = o + Math.floor(i * c.nv / m) * 13; x += F[q] / m; y += F[q + 1] / m; z += F[q + 2] / m; } for (let i = 0; i < m; i++) { const q = o + Math.floor(i * c.nv / m) * 13; r = Math.max(r, Math.hypot(F[q] - x, F[q + 1] - y, F[q + 2] - z)); } const key = [x, y, z].map(v => Math.round(v * 40)).join(); if (Number.isFinite(x + y + z)) lamps.set(key, [x, y, z, r]); }
        for (let i = 0; i < c.I.length && n < this.cap; i += 3) { const q = [o + c.I[i] * 13, o + c.I[i + 1] * 13, o + c.I[i + 2] * 13], p = n * 9, s = n * 8; let bad = false; for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const v = F[q[a] + b]; if (!(Math.abs(v) < 1e5)) bad = true; P[p + a * 3 + b] = v; } if (bad) continue; if (lost) { const m = a => (P[p + a] + P[p + 3 + a] + P[p + 6 + a]) / 3, x = m(0), y = m(1), z = m(2); if (Math.hypot(P[p] - x, P[p + 1] - y, P[p + 2] - z) < .5 && lost(x, y, z)) continue; } if (hv) { let out = 0; for (let a = 0; a < 3; a++) if ((P[p + a * 3] - hv[1]) * hv[0] < 0) { P[p + a * 3] = hv[1]; out++; } if (out === 3) continue; } if (gap) { let all = true; for (const [x, y, z, w] of gap) for (let a = 0; a < 3 && all; a++) if (P[p + a * 3] * x + P[p + a * 3 + 1] * y + P[p + a * 3 + 2] * z < w) all = false; if (all) continue; } if (cut) { let gone = false; for (const [x, y, z, w] of cut) { let out = 0; for (let a = 0; a < 3; a++) { const e = P[p + a * 3] * x + P[p + a * 3 + 1] * y + P[p + a * 3 + 2] * z - w; if (e < 0) { P[p + a * 3] -= x * e; P[p + a * 3 + 1] -= y * e; P[p + a * 3 + 2] -= z * e; out++; } } if (out === 3) { gone = true; break; } } if (gone) continue; } for (let a = 0; a < 3; a++) { S[s + a] = octa(F[q[a] + 3], F[q[a] + 4], F[q[a] + 5]); S[s + 4 + a] = half(F[q[a] + 6]) | half(F[q[a] + 7]) << 16; } S[s + 3] = U[q[0] + 12]; S[s + 7] = U[q[0] + 8] & 255 | (U[q[0] + 9] & 255) << 8 | (U[q[0] + 11] & 15) << 16; n++; } }
      used = 0; todo = []; gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); };
    /* only the corners that this copy of the mesh uses */
    const slim = (d, I, m) => { let c = thin.get(I); if (c && c.b0 === d.b) return c; gl.bindVertexArray(null); gl.bindBuffer(gl.COPY_READ_BUFFER, I); const ix = new Uint32Array(m); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, ix); gl.bindBuffer(gl.COPY_READ_BUFFER, d.b); const all = new Float32Array(gl.getBufferParameter(gl.COPY_READ_BUFFER, gl.BUFFER_SIZE) / 4); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, all); let mo = null; if (d.kind === 'host' && d.mk) { mo = new Float32Array(all.length / 3); gl.bindBuffer(gl.COPY_READ_BUFFER, d.mk); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, mo); } gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      const map = new Int32Array(all.length / 9).fill(-1), v = [], J = new Uint32Array(m); let nv = 0; for (let i = 0; i < m; i++) { const k = ix[i]; if (map[k] < 0) { map[k] = nv++; for (let j = 0; j < 9; j++) v.push(all[k * 9 + j]); for (let j = 0; j < 3; j++) v.push(mo ? mo[k * 3 + j] : 0); } J[i] = map[k]; } const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); junk.push(() => gl.deleteBuffer(b)); c = { b, b0: d.b, nv, I: J }; thin.set(I, c); return c; };
    go(X => { gl.bindFramebuffer(gl.FRAMEBUFFER, this.T0.fg); gl.useProgram(pT.p); X.common(pT); gl.uniform1i(pT.u.uPass, 1); gl.uniformMatrix4fv(pT.u.uVP, false, X.VP); X.surface(pT); gl.uniform3f(pT.u.uSmear, 0, 0, 0); gl.enable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); const v = gl.createVertexArray();
      X.sink((d, I, m, k, it) => { if (!m) return; const c = slim(d, I, m); if (!c.nv) return; const top = Math.max(1, Math.floor(data.byteLength / SIZE / c.nv)); for (let first = 0; first < k; first += top) { const g = Math.min(top, k - first), size = g * c.nv * SIZE; if (size > data.byteLength) return; if (used + size > data.byteLength) flush(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, c.b); [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 1, 32], [9, 3, 36]].forEach(([l, q, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, q, gl.FLOAT, false, 48, o); gl.vertexAttribDivisor(l, 0); }); gl.bindBuffer(gl.ARRAY_BUFFER, d.k); for (let j = 0; j < 5; j++) { gl.enableVertexAttribArray(4 + j); gl.vertexAttribPointer(4 + j, 4, gl.FLOAT, false, 80, j * 16 + first * 80); gl.vertexAttribDivisor(4 + j, 1); } gl.bindBuffer(gl.ARRAY_BUFFER, null);
        gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf, used, size); gl.beginTransformFeedback(gl.POINTS); gl.drawArraysInstanced(gl.POINTS, 0, c.nv, g); gl.endTransformFeedback(); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); todo.push({ at: used / 4, c, k: g, half: it && it.half, cut: it && it.cut, gap: it && it.gap }); used += size; } });
      X.each(pT, X.items, X.least); X.sink(null); flush(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.disable(gl.RASTERIZER_DISCARD); gl.bindVertexArray(null); gl.deleteVertexArray(v); });
    gl.deleteTransformFeedback(tf); gl.deleteBuffer(buf); junk.forEach(f => f()); return { n, lamps: [...lamps.values()] };
  }
  /* the lens: how far away it is sharp, how much closer it went, how far it is open */
  lens(L, Z, c, f, X, Y) {
    this.move = [0, 0, 0]; this.whole(this.cam(0)); let F = this.focusAt(L.focus);
    /* closer: towards what is sharp, so that it stays where it is in the picture */
    if (L.closer > 0) { const u = L.focus ? [(L.focus[0] - .5) * 2 * Z.tn * this.W / this.H, (L.focus[1] - .5) * 2 * Z.tn] : [0, 0], k = F * L.closer; this.move = [0, 1, 2].map(i => (f[i] + X[i] * u[0] + Y[i] * u[1]) * k); F -= k; }
    this.F = F; this.air(); this.A = F * Z.tn * .075 * L.blur ** 1.6;
    /* what stands right in front of the lens may blur, but not to a smear over the whole picture */
    { const eye = add(c.eye, this.move), D = this.view(12, 9).filter(q => q).map(q => dot(sub(q, eye), f)).sort((a, b) => a - b), d = D[Math.floor(D.length * .06)] || F; if (d < F) this.A = Math.min(this.A, (.012 + .05 * L.blur) * 2 * Z.tn / (1 / Math.max(d, F * .02) - 1 / F)); }
    /* a town seen from far off is flat to a lens: open it until what is in front and behind does blur, as in a photo of a model town */
    if (Z.scene.back) { const eye = add(c.eye, this.move), wide = Z.tn * this.W / this.H, D = this.view(12, 9).filter(q => q).map(q => sub(q, eye)).map(v => [dot(v, f), Math.abs(dot(v, X)), Math.abs(dot(v, Y))]).filter(([d, x, y]) => d > F * .02 && x < d * wide * 1.02 && y < d * Z.tn * 1.02).map(q => q[0]).sort((a, b) => a - b), deep = Math.max(...[.08, .92].map(q => Math.abs(1 / F - 1 / (D[Math.floor(D.length * q)] || F)))); if (deep > 1e-6) this.A = Math.max(this.A, Math.min(F * .2, .075 * L.blur ** 2.5 * Z.tn / deep)); }
  }
  /* ── how it is to look ── */
  set(v, kept) {
    /* what only changes how it is developed needs no new light */
    if (this.tN && this.look && this.n && this.metered && Object.keys(v).length && Object.keys(v).every(k => FINISH.has(k) || JSON.stringify(v[k]) === JSON.stringify(this.look[k]))) { this.look = { ...this.look, ...v }; this.show(); return; }
    this.look = { ...LOOK, ...this.look, ...v }; if (!this.tN) return; const { gl, look: L, Z, c } = this, K = this.R.bench, { f, X, Y } = this.cam(0);
    if (kept) { Object.assign(this, kept); this.air(); } else this.lens(L, Z, c, f, X, Y); const F = this.F;
    /* the light: where the wish says, as far out as it still reaches what is seen */
    let best = null; this.names.forEach(([k, r], i) => { if (L.light !== 'auto' && k !== L.light) return; const s = Math.min(.75, this.reach[i]) * (.72 + .28 * Math.min(1, r / 2)) * (L.light === 'auto' ? { left: 1, right: 1, back: .8, front: .66, top: .82 }[k] : 1) + i * -1e-6; if (!best || s > best.s) best = { s, i }; }); this.spot = best.i; this.keyAt = this.spots[best.i]; const D = len(sub(this.keyAt, this.mid)), pal = Z.pal, void1 = lin(pal.void ? rgb(this.st.voidc || pal.void) : Z.voidc), glow = lin(rgb(pal.glow)), dim = 1 - Z.night * .86;
    const warm = [1 + .16 * (L.warm * 2 - 1) + .06, 1, 1 - .34 * (L.warm * 2 - 1) - .08], big = Math.max(...void1, .01), tint = void1.map(q => q / big), G = this.U = { uKeyAt: this.keyAt, uKeyR: D * (.03 + .22 * L.soft * L.soft + .05 * L.soft), uKeyCol: warm.map(q => q * 9.5 * L.key * (1 - Z.night * .80)), uTop: tint.map((q, i) => (.30 * q + .75) * [.92, .98, 1.1][i] * L.fill * .46 * dim), uBot: tint.map((q, i) => (.16 * q + .13 + glow[i] * .08) * L.fill * .46 * dim), uBox1: warm.map(q => q * 2.6 * L.key * dim), uBox2: [1.3, 1.6, 2.1].map(q => q * L.fill * dim), uFill: [.30, .31, .34].map(q => q * L.fill * dim), uGloss: L.gloss, uMat: [matterOf(this.st), this.st.matArt, this.st.polish, 0], uOne: oneOf(this.st), uCap: this.lean ? 5 : 9, uGlow: L.lamps * Math.max(Z.night, .25), uLampCol: [1, .56, .22].map(q => q * L.lamps * (Z.night > 0 ? 8 : 5) * Math.max(Z.night, Z.scene.lamps ? .8 : .1)) };
    /* bad weather: the sun goes behind clouds and the whole sky gives the light */
    if (this.st.wx) { const [a, b, z] = this.st.wx, k = 1 - Math.min(.78, .9 * b + .85 * z + .25 * a), up = 1 + .55 * b + .7 * z + .2 * a; G.uKeyR *= 1 + 5 * b + 5 * z + a; G.uKeyCol = G.uKeyCol.map(q => q * k); G.uBox1 = G.uBox1.map(q => q * k); for (const n of ['uTop', 'uBot', 'uFill']) G[n] = G[n].map((q, i) => q * up * (1 + (b + z) * [-.06, .01, .08][i])); }
    if (Z.sea) { const m = [.42, .80, .92]; for (const k of ['uKeyCol', 'uTop', 'uBot', 'uFill']) G[k] = G[k].map((q, i) => q * (1 + (m[i] - 1) * Z.sea)); }
    const eye = add(c.eye, this.move); this.near = this.lamps.filter(l => l[3] > .004).map(l => { const d = len(sub(l, add(eye, f, F * .6))); return { l, w: l[3] ** 2 / (d * d + .2) }; }).sort((a, b) => b.w - a.w).slice(0, LAMPS).map(q => q.l);
    /* the backdrop, as light */
    const p = this.pB, acc = lin(rgb(pal.cols[16])), hue = i => .55 * void1[i] / big * .16 + acc[i] * .16 + .02; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fK); gl.viewport(0, 0, this.kw, this.kh); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p.p); K.pal(p); K.bind(p, 'uS', 0, this.sky); K.uni(p, { uRes: [this.kw, this.kh], uOwn2: L.back === 'own' ? 1 : 0, uBokeh: L.bokeh, uDim: 1, uTop: [0, 1, 2].map(i => hue(i) * dim), uBot: [0, 1, 2].map(i => hue(i) * .18 * dim) }); K.tri(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.k); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.MIRRORED_REPEAT));
    this.n = 0; this.metered = false; this.job = null;
  }
  /* ── one more sample, or as much of one as fits into ms ── */
  *sample() {
    const { gl, R, pR, W, H, Z, U } = this, K = R.bench, i = this.n, q = this.cam(i, this.F, this.A), eye = q.c.eye, N = gl.TEXTURE0; let to = this.a[0], from = this.a[1] || null; if (from && i % 2) [to, from] = [from, to];
    for (let y = 0; y < H; y += this.th) for (let x = 0; x < W; x += this.tw) { this.surface(i, q, x, y); const w = Math.min(this.tw, W - x), h = Math.min(this.th, H - y);
      for (let s = 0; s < h;) { const k = Math.min(h - s, Math.max(4, Math.ceil(this.strip * h)));
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y + s, w, k); gl.disable(gl.DEPTH_TEST); if (!i) gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); if (this.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND); gl.viewport(x, y, this.tw, this.th); gl.useProgram(pR.p); K.pal(pR); K.uni(pR, { uPoly: this.st.poly, uFrac: 1 });
        K.bind(pR, 'uC', 1, this.g[0]); K.bind(pR, 'uN', 2, this.g[1]); K.bind(pR, 'uP', 3, this.g[2]); K.bind(pR, 'uNode', 4, this.tN); K.bind(pR, 'uTri', 5, this.tT); K.bind(pR, 'uShade', 6, this.tS); K.bind(pR, 'uBack', 7, this.k); K.bind(pR, 'uPrev', 8, from ? from.t : this.k); K.bind(pR, 'uAtl', 0, K.atl, true); this.R.pictured(pR, this.st, 9);
        gl.uniform4fv(pR.u.uLamp, new Float32Array(LAMPS * 4).map((_, j) => (this.near[j >> 2] || [0, 0, 0, 0])[j & 3])); gl.uniform1i(pR.u.uLamps, U.uLampCol[0] > .3 ? this.near.length : 0); gl.uniform1i(pR.u.uBounce, this.lean ? 3 : 4); gl.uniform1ui(pR.u.uTurn, i); gl.uniform2f(pR.u.uOff, x, y);
        K.uni(pR, { ...U, uMid: this.mid, uEye: eye, uFwd: q.f, uX: q.X, uY: q.Y, uTan: Z.tn, uEps: Math.max(2e-4, this.F * 1.6e-4), uNF: [this.F, 0], uSun: Z.sun, uHotL: Z.hot, uNave: Z.scene.nave || 0, uDisco: Z.scene.disco || [0, 1, 0, 0], uGa: Z.ga || 0, uGl: Z.lit ? Z.lit.slice(0, 4) : [0, -99, 0, .1], uGlc: lin(rgb(Z.pal.glow)), uAt: Z.scene.at || [0, 0], uT2: Z.time, uExp: this.exp, uWas: from && i ? 1 : 0, uSoftBack: Math.max(0, Math.log2(1 + Math.min(.16, this.A / this.F / Z.tn) * this.kh * .16)), uFull: [W, H], uLens: [q.sh[0] / (2 * Z.tn * W / H), q.sh[1] / (2 * Z.tn)], uFog: this.fog() }); K.tri(); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); s += k; yield k / H; } }
    this.n++; this.top = to;
  }
  /* fog out of doors, or the haze a place has anyway */
  fog() { const z = this.st.wx ? this.st.wx[2] : 0, F = this.Z.scene.fog; const o = this.Z.scene.back || 0; return !z ? F ? [F[0] + o, ...F.slice(1)] : [0, 0, 0, 0] : F ? [.4 + o, 12 - 8 * z, .95, 0] : [Math.max(.2, (this.c.dist || 6) - 2.4), 9 - 5 * z, .9, 0]; }
  /* works for about ms, and says how many samples there are */
  async work(ms = 30) {
    const { gl, R } = this, t0 = performance.now(); do { this.job ||= this.sample(); const t = performance.now(), r = this.job.next(); if (r.done) { this.job = null; if (this.n === 5 && !this.metered) this.meter(); } else { await R.caughtUp(); if (gl.isContextLost()) throw new Error('The graphics card ran out of room. Try a smaller size.'); const d = performance.now() - t; if (d > 90) this.strip = Math.max(.01, this.strip * .6); else if (d < 25) this.strip = Math.min(1, this.strip * 1.5); } } while (performance.now() - t0 < ms && this.live); return this.n;
  }
  small() { const { gl } = this, K = this.R.bench, p = this.pS; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fB); gl.viewport(0, 0, this.sw, this.sh); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p.p); K.bind(p, 'uC', 0, this.top.t); K.uni(p, { uRes: [this.sw, this.sh] }); K.tri(); }
  /* a light meter: the bright part of what stands there gets a light tone that still has room above it */
  meter() { const { gl } = this, w = this.sw, h = this.sh, b = new Float32Array(w * h * 4), L = []; this.small(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, b); for (let i = 0; i < b.length; i += 4 * 7) if (b[i + 3] > this.n * .5) L.push((.3 * b[i] + .59 * b[i + 1] + .11 * b[i + 2]) / this.n); L.sort((a, b) => a - b); const hi = L[Math.floor(L.length * .86)] || .5, mid = L[Math.floor(L.length * .5)] || .2; this.exp = clamp(Math.min((this.Z.night ? .26 : .60) / Math.max(hi, .01), (this.Z.night ? .045 : .17) / Math.max(mid, .004)), .15, 12); this.metered = true; this.n = 0; }
  /* develop what has been gathered, on the canvas (or into f) */
  show(w = this.W, h = this.H, f = null) { if (!this.top || !this.n) return; const { gl, pD: p, look: L } = this, K = this.R.bench; this.small(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.b); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p.p); K.bind(p, 'uC', 0, this.top.t); K.bind(p, 'uB', 1, this.b); K.bind(p, 'uFly', 2, this.fly || this.b); K.uni(p, { uFlies: this.fly ? (this.st.wx && this.st.wx[1] > 0 ? 2.4 : 1) : 0, uN: this.n, uExp: this.exp * 2 ** L.exposure, uGrain: L.grain, uVig: L.vig, uSat: L.sat, uCon: L.con, uBloom: L.bloom, uVi: this.st.vivid || 0, uRes: [w, h] }); K.tri(); }
  /* keep: the same photo in another size, so the lens stays as it was */
  resize(w, h, keep) { this.W = this.gl.canvas.width = w; this.H = this.gl.canvas.height = h; this.job = null; this.top = null; const { st, c } = this.take(w, h); const was = this.c, same = this.F && ['eye', 'at', 'up'].every(k => JSON.stringify(c[k]) === JSON.stringify(was[k])); this.st = st; this.c = { ...c, pxH: was.pxH }; this.sizes(); this.set({}, keep && same ? { move: this.move, F: this.F, A: this.A } : null); }
  free() { const { gl } = this; (this.bufs || []).forEach(f => f()); this.bufs = []; for (const k of ['tN', 'tT', 'tS']) { if (this[k]) gl.deleteTexture(this[k]); this[k] = null; } if (this.T0) this.T0.free(); this.T0 = null; this.job = null; this.top = null; this.n = 0; }
  close() { this.live = false; this.free(); for (const k of ['pT', 'pG', 'pR', 'pB', 'pS', 'pD']) this.gl.deleteProgram(this[k].p); }
}
