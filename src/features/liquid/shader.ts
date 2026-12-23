/** Fragment shader of the liquid drop. One source, two programs: `#define CR 0` is the drop, `#define CR 1` the crystal. */
export const FRAGMENT = String.raw`precision highp float;
uniform vec2 R,Y,K;
uniform float T,L,C,W,S,N,G;
uniform vec3 A1,A2,AB;
uniform vec3 V,BG,KEY;
uniform vec4 E;
uniform float B,Q;
#if CR
#define NB 4
#else
#define NB 1
#endif
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float sat(float x){return clamp(x,0.,1.);}
float soft(vec2 p,vec2 c,vec2 s,float b){vec2 q=abs(p-c)-s;return (1.-smoothstep(-b,b,q.x))*(1.-smoothstep(-b,b,q.y));}
vec3 env(vec3 r){
  vec2 s=r.xy/(abs(r.z)+.4);
  float key=soft(s,vec2(-.95,1.05),vec2(.42,.36),.07),st=soft(s,vec2(1.7,.1),vec2(.13,1.0),.08),bot=soft(s,vec2(.2,-1.7),vec2(1.1,.14),.16);
  float up=smoothstep(-1.,1.,r.y),rim=smoothstep(.62,1.,length(r.xy));
  vec3 day=mix(BG*vec3(.86,.94,.925),vec3(1.),smoothstep(.10,.80,up));
  day=mix(day,BG*vec3(.52,.72,.69),rim*(1.-.75*smoothstep(-.1,.8,r.y))*.62);
  day+=KEY*(key*.9+st*.7+bot*.25);
  vec3 nig=BG*1.2+KEY*(.035+.13*smoothstep(.35,1.,up))+A1*.05*rim;
  nig+=KEY*(key*2.1+st*1.7)+A1*bot*.8+KEY*.20*rim*smoothstep(-.4,.6,r.y);
  return mix(day,nig,N);
}
vec3 P1n;
/* the body in its own space: a unit sphere that nine pairs of planes cut into a crystal as C goes to 1 */
#if CR
void slab(vec3 n,float d,vec3 o,vec3 r,inout float a,inout float b,inout vec3 na,inout vec3 nb){
  float k=dot(n,r),m=dot(n,o);if(abs(k)<1e-4)k=1e-4;float g=k<0.?-1.:1.;
  float x=(-d*g-m)/k,y=(d*g-m)/k;if(x>a){a=x;na=-n*g;}if(y<b){b=y;nb=n*g;}
}
#endif
void hit(vec3 o,vec3 r,out float a,out float b,out vec3 na,out vec3 nb){
  float R2=1.;
#if CR
  R2+=smoothstep(.45,1.,C);
#endif
  float k=dot(o,r),h=max(k*k-dot(o,o)+R2*R2,0.);h=sqrt(h);a=-k-h;b=-k+h;na=normalize(o+r*a);nb=normalize(o+r*b);
#if CR
  if(C>.004){
    float e=smoothstep(0.,.8,C),dp=mix(1.03,.70,e),dc=mix(1.03,.78,e);
    slab(vec3(1.,0.,0.),dp,o,r,a,b,na,nb);slab(vec3(.5,0.,.866),dp,o,r,a,b,na,nb);slab(vec3(-.5,0.,.866),dp,o,r,a,b,na,nb);
    slab(vec3(.788,.616,0.),dc,o,r,a,b,na,nb);slab(vec3(-.788,.616,0.),dc,o,r,a,b,na,nb);
    slab(vec3(.394,.616,.682),dc,o,r,a,b,na,nb);slab(vec3(-.394,.616,.682),dc,o,r,a,b,na,nb);
    slab(vec3(.394,.616,-.682),dc,o,r,a,b,na,nb);slab(vec3(-.394,.616,-.682),dc,o,r,a,b,na,nb);
  }
#endif
}
float lev(vec3 p,float l){return smoothstep(0.,.5,C)*3.+mix(-1.06,1.06,l)+dot(p.xz,K)+(.012+.022*W)*(sin(p.x*3.3+T*1.7)+.7*sin(p.z*4.1-T*1.3+p.x));}
/* p: screen point where the body has radius 1; px: one pixel there */
vec4 ball(vec2 p,float px,float l,float big){
  float rr=length(p);
  if(C<.004&&rr>1.+px)return vec4(0.);
  float al=C<.004?1.-smoothstep(1.-px*1.1,1.+px*.1,rr):1.;
  vec3 o=vec3(p*(C<.004?min(1.,(1.-px*.3)/max(rr,1e-4)):1.),2.6),r=vec3(0.,0.,-1.);
  o.yz*=rot(Y.y);r.yz*=rot(Y.y);o.xz*=rot(Y.x+C*(.35+T*.35));r.xz*=rot(Y.x+C*(.35+T*.35));
  mat2 bx=rot(-Y.x-C*(.35+T*.35)),by=rot(-Y.y);
  float a,b;vec3 n,m;hit(o,r,a,b,n,m);if(b<=a)return vec4(0.);
  vec3 p0=o+r*a,vn=n;float cs=sat(-dot(r,n)),fr=.03+.97*pow(1.-cs,5.);
  vec3 rl=reflect(r,n);rl.xz*=bx;rl.yz*=by;vec3 refl=env(rl);
  vec3 d=refract(r,n,1./1.22),q=p0+d*1e-3,acc=vec3(0.),tr=vec3(1.);float liq=0.,len=0.;
  float s0=lev(p0,l)-p0.y,top=0.,dep=0.;vec3 ab=AB*mix(1.,.86,N)*mix(1.,.75,C);
  for(int i=0;i<NB;i++){
    float x,y;vec3 nx,ny;hit(q,d,x,y,nx,ny);y=max(y,0.);vec3 q1=q+d*y;
    float f0=lev(q,l)-q.y,f1=lev(q1,l)-q1.y,w=f0>0.?(f1>0.?1.:f0/(f0-f1)):(f1>0.?f1/(f1-f0):0.);
    if(i==0){top=smoothstep(-px*2.,px*2.,f1)*smoothstep(-px*2.,px*2.,-f0);vec3 e=mix(q,q1,.5);dep=sat((lev(e,l)-e.y)*.62);}
    len+=y;liq+=y*w;tr=exp(-ab*liq*1.05);
#if CR
    /* The same light path without branches: some AMD drivers mix up neighbouring pixels when they leave this loop at different steps. */
    vec3 u=refract(d,-ny,1.22),u0=refract(d,-ny,1.185),u2=refract(d,-ny,1.255);float out1=step(.01,dot(u,u));
    u0=mix(u,u0,step(.01,dot(u0,u0)));u2=mix(u,u2,step(.01,dot(u2,u2)));
    u.xz*=bx;u.yz*=by;u0.xz*=bx;u0.yz*=by;u2.xz*=bx;u2.yz*=by;vec3 c1=env(u);
    acc+=out1*tr*(i<NB-1?mix(1.,.80,C):1.)*mix(vec3(env(u0).r,c1.g,env(u2).b),c1,N*.6)*(i==0?1.:.28);
    d=reflect(d,-ny);q=q1+d*1e-3;
#else
    vec3 u=refract(d,-ny,1.22);
    if(dot(u,u)>.01){
      vec3 u0=refract(d,-ny,1.185),u2=refract(d,-ny,1.255);if(dot(u0,u0)<.01)u0=u;if(dot(u2,u2)<.01)u2=u;
      u.xz*=bx;u.yz*=by;u0.xz*=bx;u0.yz*=by;u2.xz*=bx;u2.yz*=by;vec3 c1=env(u);
      float ex=C>.004&&i<NB-1?mix(1.,.80,C):1.;
      acc+=(1.-acc*0.)*tr*ex*mix(vec3(env(u0).r,c1.g,env(u2).b),c1,N*.6)*(i==0?1.:.28);if(C<.004||i==NB-1)break;
      d=reflect(d,-ny);tr*=.28;q=q1+d*1e-3;
    }else{d=reflect(d,-ny);q=q1+d*1e-3;if(C<.004){vec3 z=d;z.xz*=bx;z.yz*=by;acc+=tr*env(z);break;}}
#endif
  }
  vec3 vN=n;vN.xz*=bx;vN.yz*=by;
  float vN0=vN.y+vN.x*-.5;float lit=.62+.38*sat(dot(vN,normalize(vec3(-.4,.8,.5))));
  dep=mix(dep,.5-.5*vN0*.7,C);vec3 deep=mix(A1*mix(1.04,.98,C),A2*mix(1.,.7,N),dep*(1.-.18*C)*(1.-.45*B));
  float body=1.-exp(-liq*mix(1.15,1.7,N));
  /* light gathered at the far wall of the liquid, like a lit gem */
  float ca=pow(sat(dot(vN,normalize(vec3(.50,-.62,.60)))),5.)*body;
  vec3 col=acc*mix(vec3(1.),vec3(.955,.985,.977),sat(len*.6)*(1.-N));
  col=mix(col,col*.35+deep*lit*mix(1.,1.25+1.1*C,N*.6),body*mix(.92,.70,C));
  col+=ca*A1*mix(.55,.60,N)*KEY;
  if(C<.99){
    float k=1.-C;
    col=mix(col,mix(A1*.80+.24,A1*.62+.06,N),top*k*(1.-B)*mix(.50,.55,N)*(.75+.25*sat(.5-p.x*.6)));
    float men=exp(-pow(s0/max(.016,px*.9),2.));col+=men*k*(1.-B)*mix(vec3(.30,.36,.34),A1*.45+.10,N)*step(.02,l)*step(l,.99);
    float und=exp(-pow((s0-.05)/.045,2.));col*=1.-und*k*(1.-B)*.16*step(.02,l)*step(l,.99);
    if(big>.5&&B<.5)for(int i=0;i<7;i++){
      float fi=float(i),h=fract(T*(.050+.013*fi)+fi*.377),y=mix(-.86,1.02,h);vec2 c=vec2(sin(fi*2.4+1.)*.52*sqrt(max(1.-y*y,0.))+.02*sin(T*1.6+fi*2.),y);float rb=.014+.016*fract(fi*.618),e=length(p-c),lv=mix(-1.06,1.06,l)-c.y;
      float g=smoothstep(rb+px,rb-px*.2,e)*smoothstep(0.,.12,lv)*k;col+=g*(smoothstep(rb*.35,rb,e)*.34+smoothstep(rb*.5,0.,length(p-c-vec2(-rb,rb)*.35))*.7)*mix(vec3(1.),A1+.3,.35);
    }
  }
  col=mix(col,refl,fr);
  /* window light on the shoulder, plus a crisp glint */
  vec2 h=vN.xy/(1.+vN.z);
  float win=soft(h*rot(.62),vec2(-.02,.565),vec2(.215,.052),.045)*(1.-C);col+=win*KEY*mix(.62,.42,N);
  float arc=soft(vec2(atan(h.y,h.x),length(h)),vec2(-.72,.80),vec2(.42,.012),.05)*(1.-C);col+=arc*KEY*mix(.42,.40,N);
  vec3 lh=normalize(vec3(-.55,.95,.75));col+=KEY*pow(sat(dot(reflect(-lh,vN),vec3(0.,0.,1.))),520.)*mix(.9,3.,C);
  col+=C*KEY*pow(sat(dot(reflect(-lh,vN),vec3(0.,0.,1.))),14.)*.30;
  /* thin dark line that glass always has at its edge */
  float ed=smoothstep(.90,.995,rr)*(1.-C);col*=1.-ed*vec3(.30,.20,.21)*(1.-N)*(1.-.4*body);col+=ed*N*KEY*.16*(.4+.6*sat(vN.y+.4));
  P1n=vN;return vec4(col,1.)*al;
}
vec2 shape(vec2 p){
  float z=V.z;if(z>.0005){float a=dot(p,V.xy);vec2 e=V.xy*a;p=e/(1.+z)+(p-e)*sqrt(1.+z);}
  float w=W*.030*(sin(p.x*2.3+T*1.1)*sin(p.y*2.0-T*.9)+.55*sin(p.x*1.4-p.y*1.9+T*.7));p*=1.+w;
  if(B>.5){p.y+=.16;p.x-=.05*sin(T*1.5)*smoothstep(.3,1.5,p.y)*W;float t=max(p.y,0.)/1.42;p.y=p.y>0.?p.y/mix(1.,1.42,smoothstep(0.,.55,t)):p.y;float cw=sqrt(max(1.-p.y*p.y,0.)),u=sat(p.y);p.x*=1.+1.05*u*u*u*(1.-.30*u)+0.*cw;}
  return p;
}
vec4 scene(vec2 uv,float px){
  float gy=mix(-1.18,-1.10,B);
  vec2 g=(uv-vec2(0.,gy))/vec2(.74,.070);float g2=dot(g,g),fade=(1.-smoothstep(1.2,1.5,abs(uv.x)))*(1.-smoothstep(1.38,1.5,abs(uv.y)));
  float sh=(exp(-g2*1.1)*.26+exp(-g2*4.5)*.20)*G*fade;vec2 gc=(uv-vec2(.10,gy-.012))/vec2(.40,.034);float gl=exp(-dot(gc,gc)*1.6)*G*fade*sat(L*1.6+C);
  vec4 o=vec4(mix(A2*.5+.02,vec3(0.),N)*sh,sh);o+=vec4(A1*gl*mix(.34,.42,N),gl*mix(.30,.16,N))*(1.-o.a);
  float sc=mix(.985,.86,B);
  for(int k=0;k<3;k++){
    vec2 c=vec2(0.),q;float r=sc,l=L;
    if(k==0)q=shape(uv/sc);
    else{
      if(S<.01||B>.5||C>.5)break;
      if(k==1){c=vec2(1.17+.04*sin(T*.37),.60+.13*sin(T*.5));r=.135*S*1.036;l=.46;}else{c=vec2(-1.10+.05*sin(T*.35),-.62+.10*sin(T*.4+1.));r=.075*S;l=.80;}
      q=(uv-c)/r;if(dot(q,q)>1.3)continue;
    }
    vec4 b=ball(q,px/r,l,k==0?1.:0.);
    if(k==0&&B>.5&&b.a>0.&&P1n.z>0.){
    vec2 c=uv-vec2(0.,-.14)-E.zw*vec2(.13,.10);vec2 e=vec2(abs(c.x)-.255,c.y);
    float hh=.150*E.x+.012;vec2 k=e;k.y-=clamp(k.y,-hh,hh);float a=length(k)-.080;a=max(a,mix(-9.,e.y-.045-e.x*.22,step(.5,Q)));
    vec2 m=e-vec2(0.,-.07);if(E.y<0.)m.y=-(e.y-.05);float ar=abs(length(m)-.125)-.040;ar=max(ar,-m.y-.02);
    float d=mix(a,ar,smoothstep(.35,.65,abs(E.y))),eye=1.-smoothstep(-px*.6,px*.6,d),sd=exp(-max(d,0.)*22.)*.22;
    b.rgb=mix(b.rgb*(1.-sd*(1.-N)*.5)+sd*A1*N*.5,mix(vec3(1.),vec3(.95,1.,.985),N),eye*b.a);
  }
    o=b+o*(1.-b.a);
  }
  return o;
}
void main(){
  float px=3./R.y;vec2 uv=(gl_FragCoord.xy*2.-R)/R.y*1.5;vec4 o;
#if CR
  o=vec4(0.);for(int k=0;k<4;k++){float f=float(k);vec2 e=vec2(mod(f,2.)*2.-1.,floor(f*.5)*2.-1.);e=vec2(e.x+e.y*.4,e.y-e.x*.4)*px*.2;o+=scene(uv+e,px)*.25;}
#else
  o=scene(uv,px);
#endif
  float z=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;o.rgb+=z*o.a/255.;
  gl_FragColor=clamp(o,0.,1.);
}`;

export const VERTEX = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
