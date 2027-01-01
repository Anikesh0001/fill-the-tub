// Draws the glass by following light through it, pixel by pixel: air, glass, water, in whatever order the ray meets them.
import { G } from './water.js';
const FS = `#version 300 es
precision highp float;
uniform vec2 R; uniform float S, T, D, V, Full; uniform vec3 N, U; uniform sampler2D E; out vec4 O;
const float r0=${G.r0.toFixed(3)}, r1=${G.r1.toFixed(3)}, B=${G.base.toFixed(3)}, W=${G.wall.toFixed(3)}, H=${(G.base + G.h).toFixed(3)}, K=${((G.r1 - G.r0) / G.h).toFixed(5)};
const float o0=r0-K*B+W;
float ri(float y){return r0+K*(y-B);} float ro_(float y){return o0+K*y;}
mat3 M;
vec3 env(vec3 d,float l){d=M*d;vec2 u=vec2(atan(d.z,d.x)/6.28318+.5,acos(clamp(d.y,-1.,1.))/3.14159);vec3 c=textureLod(E,u,l).rgb;return c*c*6.;}
int med(vec3 p){
  float r=length(p.xz); if(p.y<0.||p.y>H||r>ro_(p.y))return 0;
  if(p.y>B&&r<ri(p.y))return (Full>.5&&dot(N,p-vec3(0,B,0))<D)?2:0;
  return 1;}
void cone(vec3 o,vec3 d,float a,float y0,float y1,inout float t,inout int id,int me){
  float q=a+K*o.y; float A=dot(d.xz,d.xz)-K*K*d.y*d.y,b=dot(o.xz,d.xz)-K*d.y*q,c=dot(o.xz,o.xz)-q*q,h=b*b-A*c; if(h<0.||abs(A)<1e-6)return; h=sqrt(h);
  for(int i=0;i<2;i++){float x=(-b+(i==0?-h:h))/A,y=o.y+d.y*x; if(x>.002&&x<t&&y>=y0&&y<=y1){t=x;id=me;}}}
void disc(vec3 o,vec3 d,float y,float a,float b,inout float t,inout int id,int me){
  float x=(y-o.y)/d.y; if(x>.002&&x<t){float r=length((o+d*x).xz); if(r>=a&&r<=b){t=x;id=me;}}}
float ior(int m){return m==0?1.:m==1?1.5:1.333;}
vec3 wave(vec3 p){float a=V; float t=T;
  float gx=cos(p.x*2.1+t*9.)*.5+cos(p.x*1.1+p.z*2.7-t*7.)*.6+cos((p.x+p.z)*4.3+t*13.)*.25, gz=cos(p.z*2.4-t*8.)*.5+cos(p.z*1.3-p.x*2.2+t*10.)*.6+cos((p.x-p.z)*4.7-t*12.)*.25;
  return normalize(N+vec3(gx,0,gz)*a);}
vec3 trace(vec3 o,vec3 d,out bool hit){
  vec3 thr=vec3(1),col=vec3(0); int m=0; hit=false; vec3 first=d;
  for(int i=0;i<10;i++){
    float t=1e5; int id=0;
    cone(o,d,o0,0.,H,t,id,1); cone(o,d,r0-K*B,B,H,t,id,2);
    disc(o,d,0.,0.,o0,t,id,3); disc(o,d,B,0.,r0,t,id,4); disc(o,d,H,ri(H),ro_(H),t,id,5);
    if(Full>.5){float dn=dot(N,d),x=(D-dot(N,o-vec3(0,B,0)))/dn; if(x>.002&&x<t){vec3 p=o+d*x; if(p.y>B&&p.y<H&&length(p.xz)<ri(p.y)){t=x;id=6;}}}
    if(id==0){ if(!hit)return vec3(0); col+=thr*env(d,i<2?1.6:.8); return col; }
    hit=true; vec3 p=o+d*t,n;
    if(m==2)thr*=exp(-t*vec3(.050,.014,.010)); if(m==1)thr*=exp(-t*vec3(.030,.012,.020));
    if(id==1||id==2)n=normalize(vec3(p.x,-K*length(p.xz),p.z));
    else if(id==5){float c=(length(p.xz)-ri(H))/W*2.-1.;n=normalize(vec3(p.x/length(p.xz)*c*1.3,1.,p.z/length(p.xz)*c*1.3));}
    else if(id==3){float r=length(p.xz)/o0;n=normalize(vec3(p.xz*.35*smoothstep(.55,1.,r)*-1.,-1.).xzy);}
    else if(id==4){n=normalize(vec3(-p.x*.05,1.,-p.z*.05));}
    else n=wave(p);
    if(dot(n,d)>0.)n=-n;
    int m2=med(p+d*.004); float e=ior(m)/ior(m2); if(m2==m){o=p+d*.003;continue;}
    float c=-dot(n,d),f0=(ior(m)-ior(m2))/(ior(m)+ior(m2));f0*=f0;
    vec3 q=refract(d,n,e); float F=f0+(1.-f0)*pow(1.-clamp(c,0.,1.),5.);
    if(dot(q,q)<.5){d=reflect(d,n);o=p+d*.003;continue;}
    if(i<3)col+=thr*F*env(reflect(d,n),1.); thr*=1.-F; d=q; o=p+d*.003; m=m2;
  }
  return col+thr*env(d,2.);
}
void main(){
  vec3 up=normalize(U); { float k=1./(1.+max(up.y,-.9)); vec3 a=vec3(-up.z,0,up.x); mat3 X=mat3(0,a.z,-a.y,-a.z,0,a.x,a.y,-a.x,0); M=mat3(1)+X+X*X*k; }
  float cy=cos(4.75),sy=sin(4.75); M=mat3(cy,0,-sy,0,1,0,sy,0,cy)*M;
  float pi=.30; vec3 f=vec3(0,-sin(pi),-cos(pi)),u=vec3(0,cos(pi),-sin(pi)),r=vec3(1,0,0); vec3 C=vec3(0,H*.47+.75,0)-f*40.;
  vec3 c=vec3(0);
  for(int s=0;s<2;s++){
    vec2 q=(gl_FragCoord.xy-.5*R+(s==0?vec2(-.25,.25):vec2(.25,-.25)))/S;
    vec3 d=normalize(f*40.+r*q.x+u*q.y); bool h; vec3 g=trace(C,d,h);
    vec3 b=env(normalize(f*9.+r*q.x+u*(q.y+3.)),3.6)*.34; c+=h?g:b;
  }
  c*=.5; vec2 v=gl_FragCoord.xy/R-.5; c*=1.-dot(v,v)*.55;
  c*=1.4; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/160.; O=vec4(c,1);
}`;
export function glass(cv) {
  const gl = cv.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID==1?3:-1,gl_VertexID==2?3:-1),0,1);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p), gl.getShaderInfoLog(gl.getAttachedShaders(p)[1])); return null; }
  gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
  const u = k => gl.getUniformLocation(p, k), U = Object.fromEntries(['R', 'S', 'T', 'D', 'V', 'Full', 'N', 'U'].map(k => [k, u(k)]));
  const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([110, 100, 92]));
  const im = new Image(), g = { ready: false, q: 1 };
  im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); g.ready = true; };
  im.src = 'img/room-light.webp';
  let slow = 0, n = 0;
  g.draw = (w, up, t, dt) => {
    // drop the resolution on slow phones rather than dropping frames
    if (dt > .024) slow++; if (dt > .09) slow += 4; if (++n >= 40 || slow > 40) { if (slow > 16 && g.q > .22) g.q *= slow > 40 ? .6 : .8; slow = n = 0; }
    const dp = Math.min(devicePixelRatio || 1, 2) * g.q, W = Math.round(cv.clientWidth * dp), H = Math.round(cv.clientHeight * dp);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H); gl.uniform2f(U.R, W, H); gl.uniform1f(U.S, Math.min(W * .80 / 7.4, H * .52 / 11)); gl.uniform1f(U.T, t % 600); gl.uniform1f(U.D, w.d); gl.uniform1f(U.V, Math.min(.16, .004 + w.speed * .035)); gl.uniform1f(U.Full, w.ml > 0 ? 1 : 0); gl.uniform3fv(U.N, w.n); gl.uniform3fv(U.U, up);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return g;
}
