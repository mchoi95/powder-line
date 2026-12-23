// Shader code shared by every surface so snow, trees and rider sit in the same light.
export const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform vec3 uSun, uSunCol, uSkyAmb, uGroundAmb, uCam; uniform float uTime;
uniform sampler2D tHeight, tNorm, tSnow, tShade, tNoise;
uniform vec4 uCore;      // x0, z0, 1/cell, cell
uniform vec2 uCoreN;     // cells in the wrapping textures
uniform sampler2D tOwn, tOver; uniform vec4 uOver; uniform vec2 uOverN; uniform ivec4 uSec; // which section sits where; the whole mountain at 7 m
uniform vec4 uWx;        // cloud cover, fog per metre, night, how far the cloud has opened
uniform vec3 uGap;       // where it opens (x, z) and the height of the cloud lying in the valley
uniform vec3 uFogCol, uFlood; uniform sampler2D tFlood;
float sat(float x){ return clamp(x,0.,1.); }
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 hash32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec2 coreUV(vec2 xz){ return ((xz-uCore.xy)*uCore.z+.5)/uCoreN; }
// is the detailed section under this point on the GPU?
float ready(vec2 xz){ vec2 c=(xz-uCore.xy)*uCore.z; if(min(c.x,c.y)<2.||c.x>float(uSec.x)*128.-3.||c.y>float(uSec.y)*128.-3.) return 0.; ivec2 s=ivec2(floor(c/128.)); // the outer rim would read the far side of the wrapping textures
  vec4 o=texelFetch(tOwn,s%uSec.z,0)*255.; return abs(o.x-float(s.x))+abs(o.y-float(s.y))<.5&&o.z>.5?1.:0.; }
vec2 overUV(vec2 xz){ return ((xz-uOver.xy)*uOver.z+.5)/uOverN; }

vec3 clearSky(vec3 d){
  float y=max(d.y,0.), m=max(dot(d,uSun),0.);
  vec3 zen=vec3(.030,.105,.36), mid=vec3(.10,.26,.66), hor=vec3(.42,.60,.86);
  vec3 c=mix(mid,zen,smoothstep(.12,.75,y)); c=mix(hor,c,1.-exp(-y*8.));
  float az=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz)),0.);
  c+=vec3(1.,.72,.42)*(.24*pow(az,5.)*exp(-y*6.)+.09*pow(m,8.)+.35*pow(m,70.));
  return c*1.12;
}
// a ragged hole in the storm, centred on the peak across the valley
float gapAt(vec3 v){
  if(uWx.w<=0.) return 0.;
  float a=acos(clamp(dot(normalize(v.xz+1e-5),uGap.xy),-1.,1.)); vec2 q=v.xz/(abs(v.y)+.5);
  float w=texture(tNoise,q*.10+uTime*.0011).b-.5+.45*(texture(tNoise,q*.33-uTime*.0017).b-.5);
  float r=length(vec2(a/.92,(v.y-.06)/.40))+w*.95; float o=uWx.w; return smoothstep(0.,.12,o)*(1.-smoothstep(.62,1.05,r/mix(.35,1.08,o)));
}
vec3 stormSky(vec3 v){
  float y=max(v.y,0.); vec3 c=mix(uFogCol,uFogCol*vec3(.80,.83,.88),smoothstep(0.,.8,y));
  if(uWx.z>.5) return c+uFlood*(.017*exp(-y*3.6)+.002);
  return c+uSunCol*(.05*pow(max(dot(v,uSun),0.),3.)+.02);
}
vec3 skyColor(vec3 d){
  if(uWx.x<=0.) return clearSky(d);
  if(uWx.z>.5) return stormSky(d);
  float a=1.-dot(normalize(d.xz+1e-5),uGap.xy); return mix(clearSky(d),stormSky(d),uWx.x*(1.-uWx.w*smoothstep(.45,.15,a))); // reflections: a soft version of the hole will do
}
// the light that matters here: the sun, or at night the floodlights around this spot
void key(vec3 wp, float up, out vec3 C, out vec3 D){
  C=uSunCol; D=uSun; if(uWx.z<.5) return;
  vec4 f=texture(tFlood,coreUV(wp.xz))*ready(wp.xz); C=uSunCol+uFlood*f.r*(1.-.85*smoothstep(8.,15.,up)); D=normalize(vec3(f.g,max(f.a,.12),f.b));
}
vec3 haze(vec3 col, vec3 wp);
vec3 aerial(vec3 col, vec3 wp){
  if(uWx.x<=0.) return haze(col,wp);
  vec3 v=wp-uCam; float d=length(v); v/=max(d,1e-3); float near=smoothstep(140.,420.,d), g=near>0.?gapAt(v)*near:0., k=uWx.y*mix(1.,.003,g*g);
  if(uWx.z<.5) col=haze(col,wp); 
  // cloud left lying in the valley once the sky opens
  float dh=wp.y-uCam.y, q=1./90.; float sea=(abs(dh)<1.?exp(-(uCam.y-uGap.z)*q):(exp(-(uCam.y-uGap.z)*q)-exp(-(wp.y-uGap.z)*q))/(dh*q))*uWx.w*d*(1./2600.)*smoothstep(300.,2500.,d);
  vec3 f=stormSky(v)+uSunCol*uWx.w*.10; return mix(f,col,exp(-d*k-min(sea,8.)));
}
vec3 haze(vec3 col, vec3 wp){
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
  vec2 uv=coreUV(wp.xz); vec2 sh=texture(tShade,uv).rg; float in_=ready(wp.xz);
  float terr=1.-smoothstep(-.8,2.2,(in_>.5?sh.r:texture(tOver,overUV(wp.xz)).b)*60.-up);
  float tree=mix(1.,sh.g,in_*(1.-smoothstep(1.,13.,up)));
  if(uWx.z>.5) terr=tree=1.;
  float d=distance(wp,uCam), f=smoothstep(uCasP.z,uCasP.w,d);
  if(f<1.){
    vec3 q=wp+n*(.03+d*.0012); vec3 p=(uCasM0*vec4(q,1.)).xyz; float c;
    vec3 a=abs(p-.5);
    if(max(a.x,a.y)<.48&&p.z<1.) c=casc(tCas0,p-vec3(0,0,.0006),uCasP.x,2.6);
    else { p=(uCasM1*vec4(q,1.)).xyz; a=abs(p-.5); c=max(a.x,a.y)<.49&&p.z<1.?casc(tCas1,p-vec3(0,0,.0012),uCasP.y,1.7):tree; }
    tree=mix(c,tree,f);
  }
  if(uWx.z>.5) return mix(.30,1.,tree);
  return terr*tree;
}
`;

export const HEIGHT_VS = /* glsl */ `
uniform sampler2D tMid, tOverH; uniform vec4 uMid; uniform vec2 uMidN;
float hCore(vec2 xz){
  vec2 u=(xz-uCore.xy)*uCore.z, i=floor(u+.5), f=clamp(u-i,-.5,.5);
  vec2 a=.5*(.5-f)*(.5-f), b=.75-f*f, c=.5*(.5+f)*(.5+f); ivec2 q=ivec2(i), m=ivec2(uCoreN)-1; float r=0.;
  #define H(x,y) texelFetch(tHeight,(q+ivec2(x,y))&m,0).r
  r+=a.y*(a.x*H(-1,-1)+b.x*H(0,-1)+c.x*H(1,-1)); r+=b.y*(a.x*H(-1,0)+b.x*H(0,0)+c.x*H(1,0)); r+=c.y*(a.x*H(-1,1)+b.x*H(0,1)+c.x*H(1,1));
  return r;
}
float hRing(vec2 xz){ vec2 u=clamp(xz*uMid.z+uMid.xy,vec2(0.),uMidN-1.001), i=floor(u), f=u-i; ivec2 q=ivec2(i);
  return mix(mix(texelFetch(tMid,q,0).r,texelFetch(tMid,q+ivec2(1,0),0).r,f.x),mix(texelFetch(tMid,q+ivec2(0,1),0).r,texelFetch(tMid,q+ivec2(1,1),0).r,f.x),f.y); }
float hMid(vec2 xz){ vec2 u=(xz-uOver.xy)*uOver.z; if(u.x<1.||u.y<1.||u.x>uOverN.x-3.||u.y>uOverN.y-3.) return hRing(xz); vec2 i=floor(u), f=u-i; ivec2 q=ivec2(i);
  return mix(mix(texelFetch(tOverH,q,0).r,texelFetch(tOverH,q+ivec2(1,0),0).r,f.x),mix(texelFetch(tOverH,q+ivec2(0,1),0).r,texelFetch(tOverH,q+ivec2(1,1),0).r,f.x),f.y); }
float terrainH(vec2 xz){ return ready(xz)>.5?hCore(xz):hMid(xz); }
`;
