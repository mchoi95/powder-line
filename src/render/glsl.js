// Shader code shared by every surface so snow, trees and rider sit in the same light.
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform vec3 uSun, uSunCol, uSkyAmb, uGroundAmb, uCam; uniform float uTime;
uniform sampler2D tHeight, tNorm, tSnow, tShade, tNoise;
uniform vec4 uCore;      // x0, z0, 1/cell, cell
uniform vec2 uCoreN;     // samples
float sat(float x){ return clamp(x,0.,1.); }
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hash32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec2 coreUV(vec2 xz){ return ((xz-uCore.xy)*uCore.z+.5)/uCoreN; }

vec3 skyColor(vec3 d){
  float y=max(d.y,0.), m=max(dot(d,uSun),0.);
  vec3 zen=vec3(.030,.105,.36), mid=vec3(.10,.26,.66), hor=vec3(.42,.60,.86);
  vec3 c=mix(mid,zen,smoothstep(.12,.75,y)); c=mix(hor,c,1.-exp(-y*8.));
  float az=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz)),0.);
  c+=vec3(1.,.72,.42)*(.24*pow(az,5.)*exp(-y*6.)+.09*pow(m,8.)+.35*pow(m,70.));
  return c*1.12;
}
vec3 aerial(vec3 col, vec3 wp){
  vec3 v=wp-uCam; float d=length(v); v/=max(d,1e-3);
  // thin blue air everywhere, a shallow cold haze lying on the valley floor
  float h0=uCam.y, h1=wp.y, k=1./150.; float dh=h1-h0;
  float valley=(abs(dh)<1.?exp(-(h0-170.)*k):(exp(-(h0-170.)*k)-exp(-(h1-170.)*k))/(dh*k));
  float t=d*(1./62000.)+d*valley*(1./30000.);
  float m=max(dot(v,uSun),0.);
  vec3 fog=mix(vec3(.24,.42,.78),vec3(.40,.57,.84),exp(-max(v.y,0.)*8.))+vec3(1.,.7,.42)*(.24*pow(m,6.)+.10*pow(m,30.));
  return mix(fog*1.05,col,exp(-t*vec3(.86,1.,1.24)));
}
`;

export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow tCas0, tCas1; uniform mat4 uCasM0, uCasM1; uniform vec4 uCasP; // texel0, texel1, fade start, fade end
float casc(highp sampler2DShadow s, vec3 p, float t, float r){
  float a=0.; 
  float th=hash12(gl_FragCoord.xy)*6.283; mat2 R=mat2(cos(th),-sin(th),sin(th),cos(th));
  vec2 k[8]=vec2[8](vec2(-.33,.12),vec2(.21,-.42),vec2(.52,.33),vec2(-.18,-.71),vec2(-.78,-.21),vec2(.86,-.19),vec2(.05,.88),vec2(-.62,.66));
  for(int i=0;i<8;i++) a+=texture(s,vec3(p.xy+R*k[i]*t*r,p.z)); return a*.125;
}
// x: direct sun after everything, y: how much of that loss is open terrain shade
float sunVis(vec3 wp, vec3 n, float up){
  vec2 uv=coreUV(wp.xz); vec2 sh=texture(tShade,uv).rg; vec2 e=min(uv,1.-uv); float in_=step(0.,min(e.x,e.y));
  float terr=1.-smoothstep(-.8,2.2,sh.r*60.-up); terr=mix(1.,terr,in_);
  float tree=mix(1.,sh.g,in_*(1.-smoothstep(1.,13.,up)));
  float d=distance(wp,uCam), f=smoothstep(uCasP.z,uCasP.w,d);
  if(f<1.){
    vec3 q=wp+n*(.03+d*.0012); vec3 p=(uCasM0*vec4(q,1.)).xyz; float c;
    vec3 a=abs(p-.5);
    if(max(a.x,a.y)<.48&&p.z<1.) c=casc(tCas0,p-vec3(0,0,.0006),uCasP.x,2.6);
    else { p=(uCasM1*vec4(q,1.)).xyz; a=abs(p-.5); c=max(a.x,a.y)<.49&&p.z<1.?casc(tCas1,p-vec3(0,0,.0012),uCasP.y,1.7):tree; }
    tree=mix(c,tree,f);
  }
  return terr*tree;
}
`;

export const HEIGHT_VS = /* glsl */ `
uniform sampler2D tMid; uniform vec4 uMid; uniform vec2 uMidN;
float hCore(vec2 xz){
  vec2 u=(xz-uCore.xy)*uCore.z, i=clamp(floor(u+.5),vec2(1.),uCoreN-2.), f=clamp(u-i,-.5,.5);
  vec2 a=.5*(.5-f)*(.5-f), b=.75-f*f, c=.5*(.5+f)*(.5+f); ivec2 q=ivec2(i); float r=0.;
  #define H(x,y) texelFetch(tHeight,q+ivec2(x,y),0).r
  r+=a.y*(a.x*H(-1,-1)+b.x*H(0,-1)+c.x*H(1,-1)); r+=b.y*(a.x*H(-1,0)+b.x*H(0,0)+c.x*H(1,0)); r+=c.y*(a.x*H(-1,1)+b.x*H(0,1)+c.x*H(1,1));
  return r;
}
float hMid(vec2 xz){ vec2 u=clamp(xz*uMid.z+uMid.xy,vec2(0.),uMidN-1.001), i=floor(u), f=u-i; ivec2 q=ivec2(i);
  return mix(mix(texelFetch(tMid,q,0).r,texelFetch(tMid,q+ivec2(1,0),0).r,f.x),mix(texelFetch(tMid,q+ivec2(0,1),0).r,texelFetch(tMid,q+ivec2(1,1),0).r,f.x),f.y); }
bool inCore(vec2 xz){ vec2 u=(xz-uCore.xy)*uCore.z; return u.x>3.&&u.y>3.&&u.x<uCoreN.x-4.&&u.y<uCoreN.y-4.; }
float terrainH(vec2 xz){ return inCore(xz)?hCore(xz):hMid(xz); }
`;
