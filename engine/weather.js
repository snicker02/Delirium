/* weather.js — snow, rain, fog and falling leaves. What lies on things is painted by the surface shader, fog and the mirror in
   the puddles by the finish; what falls is here: small flat things in a box of air that goes along with the camera. The box
   stands still in the world and only wraps round at its edges, so whoever travels passes the flakes, and there is no beginning or end */
export const WEATHER = { none: 'Clear', snow: 'Snow', rain: 'Rain', fog: 'Fog', leaves: 'Falling leaves' };
/* the worlds that have a sky */
export const OPEN = new Set(['stand', 'city', 'planet', 'fair', 'paper', 'stairs', 'forest', 'canyon', 'foundry', 'marbles', 'clouds', 'picture', 'temple', 'isles', 'pagodas', 'toys', 'music', 'canvas', 'casas', 'land', 'cats', 'mosaic', 'maze', 'folding', 'clockwork', 'slicing']);
/* [snow, rain, fog, leaves], each 0 to 1, or null where there is none */
export function weatherOf(q, place) { const i = ['snow', 'rain', 'fog', 'leaves'].indexOf(q.weather); if (i < 0 || !(q.wamt > 0) || !OPEN.has(place) || q.water > 0 || q.dive || q.nest) return null; const w = [0, 0, 0, 0]; w[i] = q.wamt; return w; }

/* for the surface shader, once its color is known and before any light falls on it */
export const LIES = `
  if(uWx.x+uWx.y+uWx.w>0.&&mode!=9&&(mode<11||mode>15)){
    vec3 w=vW+vec3(uAt.x,0.,uAt.y), g=normalize(vN); if(dot(g,V)<0.) g=-g; float up=g.y, b1=vn3(w*1.7), b2=vn3(w*9.);
    if(uWx.x>0.){
      snow=smoothstep(.66-.50*uWx.x,.84-.40*uWx.x,up+(b2-.5)*.34)*smoothstep(.0,.16,b1*.65+b2*.35-(.70-.62*uWx.x));
      col=mix(col,vec3(.90,.94,1.)*(.90+.10*b2),snow*.95); n=normalize(mix(n,g+vec3(b2-.5,0.,b1-.5)*.25,snow*.85)); met*=1.-snow; if(pat>=0.) pat=mix(pat,.8,snow); }
    if(uWx.y>0.){
      float a=min(1.,uWx.y*1.4); wet=a*(.35+.65*smoothstep(.1,.9,up)); col=pow(max(col,0.),vec3(1.+.22*wet))*(1.-.16*wet);
      pool=smoothstep(.985,.998,up)*smoothstep(0.,.05,vn3(vec3(w.x*1.25,3.,w.z*1.25))*.72+vn3(vec3(w.x*4.1,7.,w.z*4.1))*.28-(.67-.20*uWx.y));
      if(pool>0.){ /* rings where the drops go in */ vec2 e=vec2(0.); for(int i=0;i<2;i++){ vec2 q=w.xz*(i==0?5.:8.3)+float(i)*3.7, c=floor(q); uint s=hsh(uint(int(c.x)+4096)+hsh(uint(int(c.y)+4096)+uint(i)*91u)); float t=uT2*.75+h1(s,1u), k=fract(t); s=hsh(s+uint(int(floor(t))&1023)); vec2 d=q-c-.5-(vec2(h1(s,2u),h1(s,3u))-.5)*.4; float l=length(d)+1e-4; e+=d/l*sin((l-k*.42)*42.)*smoothstep(.09,.0,abs(l-k*.42))*(1.-k)*smoothstep(.0,.06,k); }
        col*=1.-.62*pool; n=normalize(mix(n,normalize(vec3(e.x*.16,1.,e.y*.16)),pool)); met*=1.-pool; h=0.; } }
    if(uWx.w>0.&&up>.55) for(int i=0;i<2;i++){
      vec2 q=w.xz*(i==0?7.:10.)+float(i)*5.3, c=floor(q); uint s=hsh(uint(int(c.x)+4096)+hsh(uint(int(c.y)+4096)+uint(i)*57u+uint(int(floor(w.y*2.)+64.))*7u)); if(h1(s,1u)>uWx.w*(.25+.95*b1)) continue;
      float a=h1(s,2u)*6.2832; vec2 d=q-c-.5-(vec2(h1(s,3u),h1(s,4u))-.5)*.3; d=mat2(cos(a),sin(a),-sin(a),cos(a))*d; float x=d.x/.40, y=abs(d.y)-.21*(1.-x*x)*(1.+.25*x), f=max(fwidth(d.x)+fwidth(d.y),1e-4); if(abs(x)>1.) continue; float k=1.-smoothstep(-f,f*.5,y); if(k<=0.) continue;
      vec3 t=leaf(h1(s,5u)); t*=.80+.25*smoothstep(.0,.05,abs(d.y)); col=mix(col,t,k); met*=1.-k; n=normalize(mix(n,g,k*.8)); id=mix(id,.1+.8*h1(s,6u),step(.5,k)); if(pat>=0.) pat=mix(pat,h1(s,5u)<.5?.2:.8,k); }
  }
`;
/* what color a leaf has: autumn, leaning towards the palette */
export const LEAF = `vec3 leaf(float r){ vec3 a=r<.25?vec3(.80,.30,.09):r<.5?vec3(.90,.56,.12):r<.75?vec3(.62,.20,.11):vec3(.72,.62,.18); return mix(a,uPal[15+int(fract(r*7.3)*5.)],.30); }
`;
/* the box of air. uIn3: its middle, its edge length. uMade: where that is in the world, a whole number of boxes left out */
export const FALLS = `
uniform mat4 uVP; uniform vec4 uIn3; uniform vec3 uMade, uEye3, uSide, uRise; uniform float uT, uBit, uPx, uStrong; uniform int uKind; flat out float vR; out vec2 vC; out float vA2;
void main(){
  uint s=hsh(uint(gl_InstanceID)*3u+17u); vec3 r=vec3(h1(s,1u),h1(s,2u),h1(s,3u)); float q=h1(s,4u), a=h1(s,5u)*6.2832, B=uIn3.w; vR=h1(s,6u); vC=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vec3 v=uKind==0?vec3(.10,-.24-.20*q,.05):uKind==1?vec3(.35,-4.6-1.2*q,.15):vec3(.26,-.26-.16*q,.10); vec3 sway=uKind==1?vec3(0.):vec3(sin(uT*(.5+.5*q)+a),0.,cos(uT*(.4+.5*vR)+a*2.))*(uKind==0?.10:.22);
  vec3 o=mod(r*B+v*B/6.*uT+sway-uMade,B)-B*.5, p=uIn3.xyz+o, to=p-uEye3; float D=length(to), sz=uBit*(.55+.9*q), one=uPx*sz/max(D,.05), grow=max(1.,1.15/max(one,.01)); vec3 m=abs(o)/B; vA2=uStrong*(1.-smoothstep(.40,.5,max(m.x,max(m.y,m.z))))*smoothstep(.02,.07,D/B)/(uKind==1?grow:grow*grow);
  vec3 X=uSide, Y=uRise; if(uKind==1){ Y=normalize(v); X=normalize(cross(Y,to)); X*=sz*.10*max(1.,1.1/max(one*.10,.01)); vA2*=grow*min(1.,one*.10/1.1+.25); Y*=sz*2.6; }
  else if(uKind==3){ float t=uT*(.7+.8*q)+a, c=cos(t), d=sin(t), e=cos(t*.7+q*9.), f=sin(t*.7+q*9.); X=vec3(c,d*f,d*e)*sz*grow; Y=vec3(0.,e,-f)*sz*grow; }
  else { float c=cos(a+uT*.3*(q-.5)), d=sin(a+uT*.3*(q-.5)); vec3 x=X; X=(X*c+Y*d)*sz*grow; Y=(Y*c-x*d)*sz*grow; }
  gl_Position=vA2<.004?vec4(2.,2.,2.,1.):uVP*vec4(p+X*vC.x+Y*vC.y,1.);
}`;
export const FLAKE = LEAF + `uniform int uKind; uniform float uDim; flat in float vR; in vec2 vC; in float vA2; out vec4 o;
void main(){ float l=length(vC), f=max(fwidth(vC.x)+fwidth(vC.y),1e-4), a; vec3 c;
  if(uKind==0){ float n=abs(fract(atan(vC.y,vC.x)/1.0472+.5)-.5)*2., star=max(1.-smoothstep(.10,.10+f,n*l),(1.-smoothstep(.07,.07+f,abs(abs(n*l-(l-.45)*.9))))*step(.45,l)*step(l,.85)); a=mix((1.-smoothstep(.55,1.,l)),max(star,1.-smoothstep(.20,.20+f,l))*(1.-smoothstep(.95-f,.95,l)),1.-smoothstep(.05,.16,f)); c=vec3(.96,.98,1.); }
  else if(uKind==1){ a=(1.-abs(vC.y))*(1.-vC.x*vC.x)*.42; c=vec3(.80,.88,.98); }
  else { float y=abs(vC.y)-.52*(1.-vC.x*vC.x)*(1.+.25*vC.x), k=1.-smoothstep(-f*.5,f*.5,y); a=k; c=leaf(vR)*(gl_FrontFacing?1.:.78)*(.82+.22*smoothstep(.02,.07,abs(vC.y))); c=mix(c,uPal[0]*.42,smoothstep(-.10-f,-.10,y)*step(f,.5)); }
  a*=vA2; o=vec4(c*uDim*a,a); }`;
/* for the finish: the ray through a pixel, what a puddle shows, and fog */
export const AIR = `
float vn3(vec3 p){ ivec3 i=ivec3(floor(p)); vec3 f=fract(p); f=f*f*(3.-2.*f); float o=0.; for(int k=0;k<8;k++){ ivec3 c=ivec3(k&1,k>>1&1,k>>2); vec3 w=mix(1.-f,f,vec3(c)); c+=i+512; o+=w.x*w.y*w.z*h1(hsh(uint(c.x)+hsh(uint(c.y)+hsh(uint(c.z)))),3u); } return o; }
vec2 along(vec2 px){ return (px/vec2(textureSize(uD,0))*2.-1.)*uPj.xy+uPj.zw; }
/* where a point in front of the camera lies on the picture, and how far it is behind what is seen there */
vec2 seenAt(vec3 q,out float g){ g=0.; if(q.z>-uNF.x) return vec2(-1.); vec2 s=(q.xy/-q.z-uPj.zw)/uPj.xy*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) return vec2(-1.); g=-q.z-lz(ivec2(s*vec2(textureSize(uD,0)))); return s; }
/* a puddle: follow the mirrored ray over the picture until it runs into something; else it shows the sky */
vec3 mirror(vec2 px,float z,vec3 n,vec3 col){
  vec3 P=vec3(along(px)*z,-z), d=normalize(P), r=reflect(d,n); float t=.03, was=0., k=uWn>12?1.24:1.52; vec2 S=vec2(textureSize(uD,0)); vec3 c=mix(uVoid*1.7+.05,mix(uGlow,vec3(.72,.80,.92),.7),.34+.30*(1.-abs(dot(n,-d))))*(1.-.62*uNight);
  bool front=true; for(int i=0;i<uWn;i++){ float g, a=was, b=t; vec2 e=seenAt(P+r*t,g); if(e.x<0.) break;
    if(g>0.&&front){ /* it went behind something: where exactly? */ for(int j=0;j<5;j++){ float m=(a+b)*.5, h; vec2 y=seenAt(P+r*m,h); if(y.x>=0.&&h>0.){ b=m; e=y; g=h; } else a=m; }
      if(g<.03+b*.10&&nn(ivec2(e*S)).a>.5){ vec2 m=min(e,1.-e); c=mix(c,texelFetch(uC,ivec2(e*S),0).rgb,smoothstep(0.,.06,min(m.x,m.y))); break; } }
    front=g<=0.; was=t; t*=k; }
  return mix(col,c,mix(.34,.94,pow(1.-max(0.,dot(n,-d)),2.5))); }
/* banks of fog that lie low and drift */
float bank(vec2 px,float z0,float z1){ vec2 a=along(px); vec3 d=uCz+uCx*a.x+uCy*a.y; float s=0., n=float(uWf), len=length(d); for(int i=0;i<uWf;i++){ float z=mix(z0,z1,(float(i)+.2+.6*h1(uint(px.x)+hsh(uint(px.y)),7u))/n); vec3 p=uCe+d*z; float h=max(0.,p.y-uLie.x)*uLie.y; vec3 w=(p+vec3(uLie.zw,0.).xzy)*.55*uLie.y+vec3(uT2*.05,-uT2*.012,uT2*.03); s+=exp(-h*.75)*smoothstep(.22,.78,vn3(w)*.7+vn3(w*2.7+4.)*.3)*2.; } return s/n*(z1-z0)*len*uLie.y; }
`;
