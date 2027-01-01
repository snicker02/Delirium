/* fireworks.js — slow fireworks in the sky, behind everything that stands before it. A rocket climbs, opens like a flower and
   drifts down. Where each of them is follows from the time alone, so a saved picture or video has just what was on the screen.
   Nothing flashes: a burst takes its time to grow bright, and longer to go out. */
export const SPARKLE = { all: 'All kinds', round: 'Round flowers', willow: 'Golden willows', ring: 'Rings', palm: 'Palms' };
const KINDS = ['round', 'willow', 'ring', 'palm', 'double'], RISE = 1.5, OPEN = 5.2, TAU = Math.PI * 2;
export const LASTS = RISE + OPEN, STEPS = 9;
const rnd = (a, b) => { let x = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 4294967296; }, step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/* every rocket there is at this moment. wide: all round the traveler, or else only behind the object on its stand.
   booms: the moments of the beats, when one more opens. Out: { x, y from -1 to 1 or the way round in turns and its height, age since it opened, kind, hue, id, gain, big } */
export function rockets(t, { amt, size = 1, high = 1, kind = 'all', wide = false, booms = [], few = false }) {
  const out = [], n = wide ? few ? 16 : 30 : few ? 9 : 15;
  const one = (id, x, y, age, gain) => { if (gain < .01) return; const k = kind === 'all' ? KINDS[Math.floor(rnd(id, 5) * KINDS.length)] : kind === 'round' && rnd(id, 5) < .35 ? 'double' : kind; out.push({ id, x, y: y * high, age, gain, kind: KINDS.indexOf(k), hue: Math.floor(rnd(id, 6) * 5), big: size * (.72 + .6 * rnd(id, 7)) * (k === 'willow' ? 1.15 : k === 'ring' ? .9 : 1) }); };
  for (let k = 0; k < n; k++) {
    const P = 7.4 + 2.6 * rnd(k, 1), u = t / P + k * .7548777 % 1, m = Math.floor(u), age = (u - m) * P - RISE, id = (m & 65535) * 31 + k * 7919 + 11; if (age > OPEN) continue;
    const r = rnd(id, 3), gain = step(r - .08, r + .12, amt * 1.12); one(id, wide ? (k + .15 + .7 * rnd(id, 8)) / n : ((k * .618034 + .13 * rnd(id, 8)) % 1) * 2 - 1, wide ? .26 + .62 * rnd(id, 9) : .18 + .66 * rnd(id, 9), age, gain);
  }
  if (amt > 0) for (const b of booms) { const age = t - b.t; if (age < 0 || age > OPEN) continue; const q = wide ? few ? 2 : 4 : 1; for (let k = 0; k < q; k++) { const id = b.id * 613 + k * 97 + 5; one(id, wide ? (k + rnd(id, 8)) / q : rnd(id, 8) * 1.8 - .9, wide ? .26 + .62 * rnd(id, 9) : .18 + .66 * rnd(id, 9), age, Math.min(1, .35 + amt)); } }
  return out;
}
/* how many lines of light each kind is made of */
export const sparksOf = (kind, few) => Math.round([110, 84, 54, 22, 130][kind] * (few ? .6 : 1));
/* the frame a burst is drawn in: where it is seen from the eye, what is right and up there, and how big it is */
export function framed(r, { wide, X, Y, f, tn, aspect }) {
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (!wide) { const w = tn * Math.min(1, aspect * 1.25); return { c: f.map((v, i) => v + X[i] * r.x * tn * aspect * .92 + Y[i] * r.y * tn), a: X, b: Y, r: .56 * w * r.big, rise: (r.y + 1.1) * tn }; }
  const az = r.x * TAU, el = Math.min(1.25, r.y * .78), c = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], a = norm(cross(c, [0, 1, 0])), b = cross(a, c); return { c, a, b, r: .34 * r.big, rise: el + .1 };
}
export const SHOT_V = `
uniform mat4 uVP; uniform vec3 uEye3, uC0, uA0, uB0; uniform vec4 uShot; uniform vec2 uWide0; uniform int uKind, uMany, uId; out vec2 vC; out float vLit, vPart, vAge;
/* where a spark is at an age: fast at first, then the air holds it and it sinks */
vec3 at(vec3 d,float a,float k,float fall){ return d*(1.-exp(-a*k))+vec3(0.,-fall*(a-.9*(1.-exp(-a*1.1))),0.); }
void main(){
  uint id=hsh(uint(uId)*3u+7u), s=hsh(id+uint(gl_InstanceID)*13u); float age=uShot.x, R=uShot.y, px=uShot.w, v=float(gl_VertexID/2)/${STEPS.toFixed(1)}, e=float(gl_VertexID&1)*2.-1.; vC=vec2(v,e); vAge=age; vPart=0.; vec3 p; float wide;
  if(gl_InstanceID==0){ /* the soft light in the air round it */ vec2 q=vec2(v*2.-1.,e)*(age<0.?.0:1.9); p=vec3(q,0.); vPart=2.; vC=q/1.9; vLit=smoothstep(0.,.9,age)*exp(-max(age,0.)*.95); vec2 m=q*R; gl_Position=uVP*vec4(uEye3+(uC0+uA0*m.x+uB0*m.y)*10.,1.); gl_Position.z=gl_Position.w*.99999; return; }
  if(age<0.){ /* on its way up */ vPart=1.; if(gl_InstanceID>2){ gl_Position=vec4(2.,2.,2.,1.); vLit=0.; return; }
    float u=1.+age/${RISE.toFixed(2)}, tail=u-.34*(1.-v)*(gl_InstanceID==1?1.:.6), w=1.-(1.-tail)*(1.-tail); if(tail<0.) w=tail*2.; float sway=(h1(id,4u)-.5)*.10*uShot.z; vec2 m=vec2(sway*(1.-w)+sin(tail*9.+float(gl_InstanceID))*.004*uShot.z*(1.-v), -uShot.z*(1.-w)); m.x+=e*max(px*.8,.0016*uShot.z)*(.3+.7*v); vLit=.95*v*v*smoothstep(0.,.15,u)*smoothstep(0.,-.35,age); gl_Position=uVP*vec4(uEye3+(uC0+uA0*m.x+uB0*m.y)*10.,1.); gl_Position.z=gl_Position.w*.99999; return; }
  float n=float(uMany), i=float(gl_InstanceID)-.5, k=1.9, fall=.055, tail=.42, life=3.4+1.2*h1(s,2u); float y=1.-2.*i/n, a=i*2.39996+h1(id,3u)*6.; vec3 d=vec3(sqrt(max(0.,1.-y*y))*cos(a),y,sqrt(max(0.,1.-y*y))*sin(a)); d*=.90+.16*h1(s,1u);
  if(uKind==1){ k=1.35; fall=.155; tail=1.15; life=4.6; d*=.86; d.y+=.12; }
  else if(uKind==2){ float t=i/n*6.2831853, c=h1(id,8u)*6.283, l=.35+.9*h1(id,9u); vec3 q=vec3(cos(t),sin(t)*cos(l),sin(t)*sin(l)); d=vec3(q.x*cos(c)-q.y*sin(c),q.x*sin(c)+q.y*cos(c),q.z); tail=.34; fall=.05; }
  else if(uKind==3){ float t=(i+.6*h1(s,3u))/n*6.2831853; d=vec3(cos(t)*(.75+.3*h1(s,4u)),.42+.55*h1(s,5u),sin(t)*.7); fall=.20; tail=1.0; k=1.5; life=4.4; }
  else if(uKind==4&&gl_InstanceID%3==0){ d*=.48; vPart=.5; }
  float a1=max(0.,age-tail*(1.-v)*min(1.,.25+age*.8)); p=at(d,a1,k,fall); vec3 q=at(d,a1+.06,k,fall); vec2 g=(q-p).xy; g=length(g)>1e-5?normalize(g):vec2(0.,1.); wide=max(px*(uKind==3?1.9:1.25)/R,(uKind==3?.021:.0115)*(.35+.65*v)); vec2 m=(p.xy+vec2(-g.y,g.x)*e*wide)*R;
  float glim=.80+.20*sin(age*(2.1+h1(s,6u))+h1(s,7u)*40.); vLit=smoothstep(0.,.45,age)*(1.-smoothstep(life*.45,life,age))*v*(.35+.65*v)*glim*(.72+.28*d.z);
  gl_Position=uVP*vec4(uEye3+(uC0+uA0*m.x+uB0*m.y)*10.,1.); gl_Position.z=gl_Position.w*.99999; }`;
export const SHOT_F = `
in vec2 vC; in float vLit, vPart, vAge; uniform vec3 uHue[5]; uniform int uTone0, uKind; uniform float uPale, uGain; out vec4 o;
void main(){ vec3 c=uHue[uTone0], c2=uHue[(uTone0+2)%5]; float a;
  if(vPart>1.5){ float l=length(vC); a=pow(max(0.,1.-l),2.2)*.30*vLit*(1.-.75*uPale); }
  else if(vPart>.9){ a=exp(-vC.y*vC.y*2.5)*vLit; c=mix(c,vec3(1.,.86,.62),.7); }
  else { float x=exp(-vC.y*vC.y*2.2); a=x*vLit*2.1; if(vPart>.3) c=c2; if(uKind==1) c=mix(c,vec3(1.,.76,.36),.55); float hot=(1.-smoothstep(.15,1.5,vAge))*.45+smoothstep(.86,1.,vC.x)*.35; c=mix(c,vec3(1.,.97,.90),clamp(hot*(1.-.7*uPale),0.,1.)); }
  a*=uGain; if(a<.003) discard; o=vec4(c*min(a,1.4),clamp(a*mix(.25,.95,uPale),0.,1.)); }`;
