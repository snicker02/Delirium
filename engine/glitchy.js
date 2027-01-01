/* glitchy.js — what the card does for the cities of glitch.js. uGk: which of them. uGx: how broken, how large the pieces, the time, the beat.
   Everything hangs on places in the world, never on the screen: so nothing swims or flickers when one moves */
const BOTH = `
uniform int uGk; uniform vec4 uGx;
uint gcell(ivec3 c){ return hsh(uint(c.x+4096)+hsh(uint(c.y+4096)+hsh(uint(c.z+4096)))); }
float gfar(vec3 w){ return length(vec3(w.x,(w.y-1.5)*.7,w.z)); }
/* pixels: how coarse it is there. x: the step, y: how far on the way to the next, twice as large; z: how much */
vec3 gstep(float d){ float k=smoothstep(2.,22.,d)*min(1.,uGx.x*1.5+.25*uGx.w), s=uGx.y*(.16+1.15*uGx.x)*k, l=log2(max(s,.012)/.012), n=floor(l); return vec3(.012*exp2(n),smoothstep(.15,.85,l-n),smoothstep(.0,.16,k)*smoothstep(0.,.08,uGx.x)); }
/* the wave: 0 where all is well, 1 in the middle of it. It comes towards the traveller's start, and heals behind */
float gwave(vec3 a){ float L=26., u=fract((a.z*.94+a.x*.34-uGx.z*.85)/L), w=.34+.36*uGx.x; return smoothstep(0.,.17,u)*(1.-smoothstep(w*.55,w,u))*min(1.,uGx.x*1.6)*(1.+.35*uGx.w); }
/* missing pieces: how much of a block is there, 0 none, 1 all. g: where in it, -1 to 1 */
float gthere(vec3 a,float d,out vec3 g,out uint id){ float s=.74*uGx.y; vec3 q=(a+vec3(.137,.211,.173))/s, i=floor(q); g=(q-i)*2.-1.; id=gcell(ivec3(i)); float h=h1(id,3u), b=h1(gcell(ivec3(floor(i/5.))),5u), m=uGx.x*(.22+1.15*smoothstep(1.5,13.,d))*(.5+1.*b)+.07*uGx.x*sin(uGx.z*.35+6.2832*h1(id,4u))+.16*uGx.x*uGx.w; return clamp((h-m)/.10+1.,0.,1.); }
`;
export const GLITCH_V = BOTH + `
uniform vec2 uAt;
void glitched(inout vec3 w,vec3 o,bool part){
  vec3 at=vec3(uAt.x,0.,uAt.y);
  if(uGk==2){ vec3 st=gstep(gfar(w)); if(st.z<=0.) return; vec3 a=w+at;
    /* columns that have run down, each by its own length */
    vec2 c=floor(a.xz/(.34*uGx.y)); uint q=gcell(ivec3(int(c.x),7,int(c.y))); float r=h1(q,2u), far=smoothstep(4.,20.,gfar(w)); a.y-=max(0.,a.y-.05)*far*uGx.x*(.50*r*r+.06*r*sin(uGx.z*.3+r*40.)+.10*uGx.w*r);
    vec3 b=mix((floor(a/st.x)+.5)*st.x,(floor(a/(2.*st.x))+.5)*2.*st.x,st.y); b.y=max(b.y,min(a.y,.0)); a=mix(a,b,st.z*smoothstep(.02,.12,a.y)); w=a-at; }
  else if(uGk==5){ vec3 a=(part?o:w)+at; float e=gwave(a); if(e<=0.) return; float s=1.0*uGx.y; vec3 c=floor((part?a:vec3(a.x*.0,a.y,a.z*.0))/s); uint q=gcell(ivec3(c)+ivec3(0,0,part?0:int(floor(a.x/5.4))*7+int(floor(a.z/5.4))*31)); float k=e*uGx.x*uGx.y*smoothstep(.10,.9,a.y), on=part?1.:smoothstep(.35,.45,h1(q,9u));
    vec3 v=vec3(h1(q,1u),h1(q,2u),h1(q,3u))*2.-1.; v.y*=part?.8:.15; w+=v*k*(part?1.15:.62)*on; if(part) w=mix(w,o+v*k*1.15+(w-o).zxy,0.)+(w-o)*k*.8*h1(q,4u); }
}
`;
/* in the shadow: what is not there throws none */
export const GLITCH_D = BOTH + `
in vec3 vW; uniform vec2 uAt; void main(){ if(uGk==4){ vec3 g; uint id; vec3 a=vW+vec3(uAt.x,0.,uAt.y); float e=gthere(a,gfar(vW),g,id); if(max(abs(g.x),max(abs(g.y),abs(g.z)))>e*1.02) discard; } }
`;
export const GLITCH_F = BOTH + `
vec3 gtone(uint q,Set c){ float r=h1(q,11u); return r<.30?c.mid:r<.48?c.deep:r<.60?c.gold:r<.74?c.ivory:r<.88?c.a1:c.a2; }
/* one block of a melting wall: its color, and the streak it belongs to, that creeps down */
vec3 gblock(vec3 a,vec3 n,float s,Set c,out float k){ vec3 i=floor((a-n*s*.3)/s); uint col=gcell(ivec3(int(i.x),3,int(i.z))); float r=h1(col,1u), L=s*(2.+15.*r*r), y=(a.y-n.y*s*.3)+uGx.z*.16*(.3+h1(col,2u))*uGx.x+r*50.; uint q=gcell(ivec3(int(i.x),int(floor(y/L)),int(i.z))); k=h1(q,5u); return gtone(q,c)*(.78+.4*h1(q,6u)); }
void glitched(inout vec3 o,inout float em,inout float id,vec3 n,vec3 V,Set c,vec3 L){
  vec3 a=vW+vec3(uAt.x,0.,uAt.y), m=normalize(vN); float d=gfar(vW); vec3 glow=uPal[15+int(h1(uint(vK.z),77u)*4.99)]; glow=clamp(glow/max(.3,max(glow.r,max(glow.g,glow.b))),.05,1.1);
  if(uGk==1){ if(uCutN>0&&dot(m,V)<-.02){ /* one looks into a cut: it is filled with plain color, and fine lines */ float fw=fwidth(a.y)*26., s=mix(.5+.5*sin(a.y*163.),.5,smoothstep(.6,2.,fw)); o=mix(c.deep,c.mid,.45)*(.50+.35*s); em=0.; id=.3; } }
  else if(uGk==2){ vec3 st=gstep(d); if(st.z>0.){ vec3 g=normalize(cross(dFdx(vW),dFdy(vW))); g=abs(g.y)>.6?vec3(0.,sign(g.y),0.):abs(g.x)>abs(g.z)?vec3(sign(g.x),0.,0.):vec3(0.,0.,sign(g.z)); if(dot(g,V)<0.) g=-g; float k1,k2, s=max(st.x*2.,.12*uGx.y); vec3 b1=gblock(a,g,s,c,k1), b2=gblock(a,g,s*2.,c,k2); vec3 lt=min(L*(.72+.20*dot(g,uSun)+.12*g.y),vec3(1.2));
      float t=smoothstep(2.2,11.,d)*min(1.,uGx.x*1.5+.2*uGx.w), e1=smoothstep(1.-t,1.18-t,k1), e2=smoothstep(1.-t,1.18-t,k2); o=mix(mix(o,b1*lt,e1*.92),mix(o,b2*lt,e2*.92),st.y); } }
  else if(uGk==4){ vec3 g; uint q; float e=gthere(a,d,g,q); vec3 b=abs(g); float r=max(b.x,max(b.y,b.z)); if(r>e*1.02){ vec3 w=abs(m); vec2 u=w.y>w.x&&w.y>w.z?g.xz:w.x>w.z?g.zy:g.xy; uint big=gcell(ivec3(floor((a+vec3(.137,.211,.173))/(.74*uGx.y*4.)))); float k=h1(big,8u), fw=max(length(fwidth(a))/(.37*uGx.y),1e-4); bool low=a.y<.06;
      if(k<(low?.10:.30)){ /* the squares that stand for a picture that was not found */ vec2 p=floor((u*.5+.5)*4.); float s=mod(p.x+p.y,2.); s=mix(s,.5,smoothstep(.25,.9,fw*2.)); o=mix(uPal[0]*.45+.03,mix(glow,vec3(1.),.08),s)*(.55+.45*clamp(dot(L,vec3(.33)),.3,1.)); em=.35*s; id=.2; }
      else if(k<(low?.55:.78)){ /* only its lines */ vec2 f=abs(u), t=abs(fract(u*1.)-.5)*2.; float l=max(f.x,f.y), dg=abs(u.x-u.y)*.7, th=.045+fw*.8; float line=max(smoothstep(1.-th*1.6,1.-th*.6,l),1.-smoothstep(th*.3,th,dg)); if(line<.5) discard; o=mix(glow,vec3(1.),.15); em=1.; id=.9; }
      else discard; }
    else if(e<.999){ float x=smoothstep(e-.10,e*1.02,r)*(1.-e*.7); o=mix(o,glow,x*.8); em=max(em,x*.7); } }
  else if(uGk==5){ float e=min(1.,gwave(a)); if(e>0.){ float s=.62*uGx.y; vec3 i=floor((a-m*.02+.013)/s), f=(a-m*.02+.013)/s-i; uint q=gcell(ivec3(i)); float r=h1(q,1u), on=smoothstep(.0,.55,e-h1(q,2u)*.45)*smoothstep(0.,.2,uGx.x); vec3 x=o;
      if(r<.14) x=o.gbr*1.1; else if(r<.26) x=o.brg*1.1; else if(r<.36) x=clamp(uPal[11]*.95-o,0.,1.)*.9; else if(r<.60) x=gtone(q,c)*min(L,vec3(1.1)); else if(r<.80){ float l=f.y*6.+h1(q,4u)*3.+uGx.z*.25, w=fwidth(l); x=mix(o*.35,glow*.9,mix(smoothstep(.45-w,.55+w,abs(fract(l)-.5)*2.),.5,smoothstep(.3,1.,w))); } else if(r<.88){ vec3 z=floor(f*4.); x=mix(uPal[0]*.5,glow,mod(z.x+z.y+z.z,2.)*.85)*min(L,vec3(1.)); }
      o=mix(o,x,on); em=mix(em,0.,on*.5); } }
}
`;
/* the colors come apart where a band has slid, or where the wave is */
export const GLITCH_P = `
uniform int uGk; uniform vec4 uGx, uGs[18];
vec3 gsplit(vec3 col,ivec2 q,float z,vec2 uv){ vec2 t=(uv*2.-1.)*uPj.xy+uPj.zw; vec3 w=uCe+(uCz+uCx*t.x+uCy*t.y)*z; w.xz+=uGat; float s=0.;
  if(uGk==1){ int k=0; for(;k<17;k++) if(w.y<uGs[k].x) break; s=dot(uGs[k].yz,vec2(.7,.9))*.050; }
  else { float L=26., u=fract((w.z*.94+w.x*.34-uGx.z*.85)/L), m=.34+.36*uGx.x; s=smoothstep(0.,.17,u)*(1.-smoothstep(m*.55,m,u))*min(1.,uGx.x*1.6)*.055*(h1(hsh(uint(int(floor(w.y/(.62*uGx.y)))+99)),3u)-.3)*smoothstep(.05,.4,w.y); }
  float px=clamp(s/(max(z,.3)*uWide)*uFull.y,-uFull.y*.012,uFull.y*.012); if(abs(px)<.3) return col; float i=floor(px), f=px-i; ivec2 a=ivec2(int(i),0), b=a+ivec2(1,0);
  vec4 r0=texelFetch(uC,clamp(q+a,ivec2(0),textureSize(uC,0)-1),0), r1=texelFetch(uC,clamp(q+b,ivec2(0),textureSize(uC,0)-1),0), b0=texelFetch(uC,clamp(q-a,ivec2(0),textureSize(uC,0)-1),0), b1=texelFetch(uC,clamp(q-b,ivec2(0),textureSize(uC,0)-1),0);
  float g0=step(.5,nn(q+a).a), g1=step(.5,nn(q-a).a); col.r=mix(col.r,mix(r0.r,r1.r,f),.9*g0); col.b=mix(col.b,mix(b0.b,b1.b,f),.9*g1); return col; }
`;
