/* fire.js — the dragon breathes fire.
   Tongues of light start deep in its throat, pass between the teeth and open out into a plume that curls upward; embers
   drift on ahead. Like the light ribbons (ribbons.js) they are drawn into the picture of what is in the air, so teeth
   and jaws stand in front of them, and videos, both eyes in 3D and the Darkroom have them too. It flows and never flashes. */
import { lightsOf } from './ribbons.js?v=2.43.0';
export const FIRES = { fire: 'Fire', neon: 'Neon', ice: 'Ice and violet', palette: 'From the palette' };
/* from the throat outward, hottest first */
const HOT = [[1, .93, .62], [1, .74, .22], [1, .47, .10], [.98, .24, .07], [.72, .10, .12]];
export const firesOf = (kind, cols, rgb) => !kind || kind === 'fire' ? HOT : lightsOf(kind, cols, rgb);
/* the dragon looks this far to the side (host.js). Its throat, and the way out between the jaws */
const TURN = Math.PI * .20, c = Math.cos(TURN), s = Math.sin(TURN), out = ([x, y, z]) => [c * x + s * z, y, c * z - s * x];
export const THROAT = out([0, .03, .42]), WAY = out([0, .085, .9964]), ASIDE = out([1, 0, 0]);
/* the throat goes along when the dragon breathes and melts: as warp() in render.js does it */
export function throat([m, b, t]) {
  let [x, y, z] = THROAT; const h = y + 1.5, br = b * (.5 + .5 * Math.sin(t * 1.7 - h * 1.15)), k = 1 + .11 * br; x *= k; z *= k; y += .045 * br * h;
  if (m > 0) { const r2 = x * x + z * z, a = Math.atan2(z, x), drip = .55 + .45 * Math.sin(a * 5 + 1.5 * Math.sin(a * 2 + t * .23) + t * .31); x += m * .13 * Math.sin(h * 2.9 + t * .9); z += m * .13 * Math.sin(h * 2.3 - t * .7 + 1.7); const sag = m * (.30 * r2 * drip + .16 * h * (.6 + .4 * Math.sin(t * .5))); y = -1.5 + Math.max(y + 1.5 - sag, h * .10); }
  return [x, y, z];
}
export const fires = (amt, light) => ({ tongues: Math.round((light ? 26 : 48) * (.55 + .45 * amt)), steps: light ? 28 : 48, embers: Math.round((light ? 50 : 130) * (.3 + .7 * amt)) });
export const FIRE_V = `
uniform mat4 uVP; uniform vec3 uEye3, uHue[5], uFrom, uWay, uAside; uniform float uT, uAmt, uPx; uniform int uSteps, uEmber;
out vec2 vC; out vec3 vCol; out float vA1, vKind, vS1;
vec3 heat(float u){ u=clamp(u,0.,.999)*4.; int i=int(u); return mix(uHue[i],uHue[i+1],smoothstep(0.,1.,u-float(i))); }
vec3 up1; float len1;
/* where a tongue is, s of the way out. The mouth is narrow, so nothing spreads before the teeth */
vec3 tongue(uint id,float s){
  float L=len1*(.55+.55*h1(id,1u))*(.94+.06*sin(uT*.9+h1(id,2u)*6.28)), x=s*L, o=max(0.,x-.55), wide=(.02+.46*sqrt(h1(id,3u))*pow(o,1.15)*.72+.05*smoothstep(0.,.5,x)*h1(id,4u)), a=h1(id,5u)*6.2831853+x*(h1(id,6u)-.5)*2.6+uT*(h1(id,7u)-.5)*.7, w=(.015+.13*o)*(.5+.6*h1(id,8u)), q=h1(id,9u)*6.28;
  return uFrom+uWay*x+(uAside*cos(a)*1.15+up1*sin(a)*.85)*wide+uAside*w*sin(x*5.2-uT*3.4+q)+up1*w*sin(x*4.1-uT*2.9+q*1.7)+vec3(0.,.16*o*o,0.); }
void main(){
  up1=normalize(cross(uWay,uAside)); if(up1.y<0.) up1=-up1; len1=1.35+1.65*uAmt; uint id=hsh(uint(gl_InstanceID)*173u+(uEmber==1?9001u:411u)); vec3 p, X; float w, s, e=float(gl_VertexID&1)*2.-1.;
  if(uEmber==1){ float u=fract(h1(id,1u)+uT*(.10+.12*h1(id,2u))), y=float(gl_VertexID>>1)*2.-1.; s=u; float x=.35+u*(len1*1.25), o=max(0.,x-.55), a=h1(id,3u)*6.2831853+uT*.4*(h1(id,4u)-.5); p=uFrom+uWay*x+(uAside*cos(a)+up1*sin(a))*(.03+.52*o*sqrt(h1(id,5u)))+vec3(.05*o*sin(uT*1.3+h1(id,6u)*40.),.20*o*o+.05*o*sin(uT*1.7+h1(id,7u)*40.),.05*o*cos(uT*1.1+h1(id,8u)*40.));
    vec3 V=uEye3-p; float D=length(V); V/=D; X=normalize(cross(V,vec3(0.,1.,0.))); vec3 Y=cross(X,V); w=max(mix(.022,.085,pow(h1(id,9u),3.)),D/uPx*1.6); p+=(X*e+Y*y)*w; vC=vec2(e,y); vKind=2.; vA1=smoothstep(0.,.15,u)*(1.-smoothstep(.55,1.,u))*smoothstep(.15,.7,D); vCol=heat(.10+u*.62); }
  else { s=float(gl_VertexID>>1)/float(uSteps); p=tongue(id,s); vec3 q=tongue(id,s+.02), T=normalize(q-p), V=uEye3-p; float D=length(V); V/=D; X=normalize(cross(T,V)); bool sheet=gl_InstanceID%2==0; float swell=smoothstep(0.,.30,s)*pow(1.-s,.75);
    w=sheet?(.045+.24*swell*(.6+.6*h1(id,10u))):max(.013+.022*swell,D/uPx*1.5); if(sheet) w*=smoothstep(-.02,.12,1.-s); p+=X*w*e; vC=vec2(s,e); vKind=sheet?0.:1.;
    vA1=smoothstep(0.,.07,s)*(1.-smoothstep(sheet?.62:.5,1.,s))*smoothstep(.25,.9,D)*(sheet?.62*mix(.22,1.15,smoothstep(.02,.60,s)):.95*mix(.5,1.25,s)); vCol=heat(s*(.70+.45*h1(id,11u))+.06*h1(id,12u)); }
  vS1=h1(id,13u); gl_Position=uVP*vec4(p,1.); }`;
export const FIRE_F = `
in vec2 vC; in vec3 vCol; in float vA1, vKind, vS1; uniform float uPale, uT, uGain; out vec4 o;
void main(){ float x=abs(vC.y), a, hot;
  if(vKind>1.5){ float l=length(vC); a=exp(-l*l*3.2)*.55+smoothstep(.55,.30,l); a*=smoothstep(1.,.75,l); hot=smoothstep(.45,.1,l)*.75; }
  else if(vKind<.5){ /* a tongue: licks run outward along it, and its hem is ragged */ float s=vC.x, y=vC.y+.28*sin(s*11.-uT*4.2+vS1*40.)*s, f=.5+.5*sin(y*7.+vS1*30.+sin(s*8.-uT*3.6+vS1*9.)*1.6), g=.5+.5*sin(s*13.-uT*5.+vS1*50.+y*2.); float hem=.96-.34*g*s; a=(.26+.55*f*f+.35*g*g*f)*smoothstep(hem,hem-.38,x); hot=.30*f*g*(1.-s); }
  else { a=exp(-x*x*5.)*.55+.8*exp(-x*x*40.); a*=.55+.45*sin(vC.x*9.-uT*4.5+vS1*40.); hot=.6*exp(-x*x*60.)*(1.-vC.x); }
  a*=vA1*uGain; if(a<.004) discard; vec3 c=mix(vCol,vec3(1.,.98,.90),clamp(hot,0.,1.)); o=vec4(c*min(a,1.2),clamp(a*mix(.55,.95,uPale),0.,1.)); }`;
