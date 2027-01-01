/* breaks.js — how the words on the stand give way to the next: they fall to rubble, unwind into ribbons or blow away as sand, and the
   next come about the same way, backwards. All of it follows from how far along it is, so it can be stopped, turned back and filmed.
   uBreak: [1 rubble, 2 ribbons, 3 sand, 4 the grains of the sand; how far, 0 whole to 1 gone; the size of a grain; 1 going or -1 coming] */
export const CHANGES = { melt: 'Melt', crumble: 'Crumble', ribbons: 'Ribbons', sand: 'Sand' }, CHANGE = ['melt', 'crumble', 'ribbons', 'sand'];
/* the one going, the one coming, and how much of the second shows, u from 0 to 1 */
export function halves(u) { const c = x => Math.max(0, Math.min(1, x)), e = x => x * x * (3 - 2 * x); return { a: c(u / .66), b: c((1 - u) / .66), f: e(c((u - .36) / .28)) }; }
const SHARED = `
uniform vec4 uBreak; const float BP=.27;
float bn(vec3 p,uint k){ ivec3 i=ivec3(floor(p))+512; return h1(hsh(uint(i.x)+hsh(uint(i.y)+hsh(uint(i.z)))),k); }
/* when it reaches a place: along a ribbon from the top down, and for sand from the side the wind comes from */
float unwound(vec3 p){ float v=(p.y+1.5)/BP+atan(p.z,p.x)/6.2831853, L=floor(v)-atan(p.z,p.x)/6.2831853; return smoothstep(0.,1.,clamp(uBreak.y*1.9-.9*(1.-clamp(L*BP/3.8,0.,1.)),0.,1.)); }
float blown(vec3 p){ float d=.62*clamp(.5+uBreak.w*p.x/5.2,0.,1.)+.14*sin(p.y*2.3+p.z*1.7)*.5+.07; return clamp((uBreak.y*1.02-d)/.30,0.,1.); }
`;
export const BREAK_V = SHARED + `
vec3 spun(vec3 v,vec3 k,float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
/* p: a point where it stands, n: its direction, o: the foot of the piece it belongs to, if that is one that keeps its shape */
void broken(inout vec3 p,inout vec3 n,vec3 o,bool piece,uint id){
  float u=uBreak.y; int kind=int(uBreak.x+.5); if(kind==0||u<=0.) return;
  if(kind==1){ vec3 c=o; if(!piece){ vec3 w=p*2.7+.35*sin(p.yzx*2.1+1.3), g=floor(w); c=(g+.5)/2.7; id=hsh(uint(int(g.x)+512)+hsh(uint(int(g.y)+512)+hsh(uint(int(g.z)+512)))); } if(c.y<-1.42) return;
    float r=h1(id,1u), r2=h1(id,2u), t=clamp((u-.46*(1.-clamp((c.y+1.5)/3.6,0.,1.))-.12*r)/.42,0.,1.), a=6.2831853*h1(id,3u), R=length(c.xz), heap=-1.5+.10+.30*r2*exp(-R*R*.35); vec3 ax=normalize(vec3(h1(id,4u),h1(id,5u),h1(id,6u))-.5+1e-3), d=c; d.y=mix(c.y,min(c.y,heap),t*t); d.xz=c.xz*(1.+.16*t)+vec2(cos(a),sin(a))*(.10+.34*r)*t;
    float s=1.-(piece?.35:.22)*t; p=d+spun((p-c)*s,ax,t*(1.2+2.6*r2)); n=spun(n,ax,t*(1.2+2.6*r2)); return; }
  if(kind==2){ vec3 c=piece?o:p; if(c.y<-1.42) return; float t=unwound(c), a=t*1.5, w=(floor((c.y+1.5)/BP+atan(c.z,c.x)/6.2831853)-atan(c.z,c.x)/6.2831853), co=cos(a), si=sin(a); vec3 q=c; float R=length(c.xz), k=mix(1.,(R*.10+1.55+.30*sin(w*1.7+u*2.))/max(R,.12),t); k=min(k,1.+t*9.); q.xz=mat2(co,si,-si,co)*c.xz*k; q.y+=t*(.16*sin(w*6.2831853*2.+u*4.)+.20*sin(w*2.3+u*2.)+.12);
    if(piece){ float s=max(0.,1.-1.7*t); p=q+vec3(mat2(co,si,-si,co)*(p-c).xz,(p-c).y).xzy*s; } else p=q; n.xz=mat2(co,si,-si,co)*n.xz; return; }
  if(kind==4){ float t=blown(p); if(p.y<-1.42||t<=0.||t>=1.){ p=vec3(0.,-90.,0.); return; } uint g=hsh(uint(gl_VertexID)*3u+id); float r=h1(g,1u), r2=h1(g,2u), f=t*t*(.9+1.5*r); p+=vec3(uBreak.w*f*1.9,f*(.55*r2-.05)+.16*t*sin(p.x*3.+t*5.+r*6.),f*.7*(r-.5)+.18*t*sin(p.y*4.+t*4.)); return; }
  if(piece&&o.y>=-1.42){ float t=blown(o); p=o+(p-o)*(1.-smoothstep(.25,1.,t)*.6); }
}
float grain(vec3 p){ return 1.-smoothstep(.55,1.,blown(p)); }
`;
/* what is no longer there. p: where it was, w: where it is now */
export const BREAK_F = SHARED + `
bool gone(vec3 p,vec3 w,vec3 n,bool mesh){
  int kind=int(uBreak.x+.5); if(kind==0||uBreak.y<=0.||p.y<-1.42) return false;
  if(kind==4){ vec2 c=gl_PointCoord-.5; return dot(c,c)>.25; }
  if(kind==3) return bn(p*30.,7u)*.55+bn(p*9.,8u)*.45<blown(p)*1.04;
  if(mesh){ float a=length(dFdx(w))+length(dFdy(w)), b=length(dFdx(p))+length(dFdy(p)); if(kind==1&&a>b*1.5+1e-5) return true;
    if(kind==2){ float v=(p.y+1.5)/BP+atan(p.z,p.x)/6.2831853, t=unwound(p); if(abs(normalize(n).y)>.72+.5*(1.-smoothstep(0.,.30,t))) return true; if(abs(fract(v)-.5)>.5*(1.-.62*t)*(1.-smoothstep(.80,1.,t))) return true; } }
  return false; }
`;
