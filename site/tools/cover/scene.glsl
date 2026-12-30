#version 300 es
// US cover: an imagined midtown at dusk. Every tower below is a box with a window grid. Not a real street.
precision highp float;precision highp int;
out vec4 col;uniform vec2 res;uniform vec2 off;uniform float samples;
const float PI=3.14159265;
struct Box{vec3 c;vec3 h;float yaw;float mat;float w;float f;float seed;};
const int N=26;Box B[N];
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 sun=normalize(vec3(.80,.27,-.42));
vec3 sky(vec3 d){
  float y=max(d.y,0.);
  vec3 c=mix(vec3(1.10,.64,.36),vec3(.32,.46,.64),smoothstep(0.,.30,y));
  c=mix(c,vec3(.035,.105,.24),smoothstep(.12,.92,y));
  float s=max(dot(d,sun),0.);
  c+=vec3(1.,.55,.25)*(pow(s,6.)*.30+pow(s,60.)*.6)+vec3(1.,.9,.7)*pow(s,900.)*9.;
  if(d.y>.02){vec2 q=d.xz/(d.y+.18);float n=fbm(q*1.15+vec2(3.1,7.7)+.35*fbm(q*2.3));float k=smoothstep(.50,.80,n)*smoothstep(.02,.18,d.y);
    float lit=clamp(.55+.9*(fbm(q*1.15+vec2(3.1,7.7)+sun.xz*.14)-n)*-2.2,0.,1.);
    c=mix(c,mix(vec3(.20,.25,.35),vec3(1.15,.72,.46),lit)*.98,k*.62);}
  return c;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// nearest box
float trace(vec3 ro,vec3 rd,out int id,out vec3 n,out vec3 lp,out vec3 ld,int skip){
  float best=1e9;id=-1;
  for(int i=0;i<N;i++){ if(i==skip)continue; Box b=B[i];if(b.h.x<=0.)continue;mat2 r=rot(b.yaw);vec3 o=ro-b.c;o.xz=r*o.xz;vec3 d=rd;d.xz=r*d.xz;
    vec3 m=1./d,k=abs(m)*b.h,t1=-m*o-k,t2=-m*o+k;float tn=max(max(t1.x,t1.y),t1.z),tf=min(min(t2.x,t2.y),t2.z);
    if(tn>tf||tf<0.||tn<0.||tn>best)continue;best=tn;id=i;vec3 nn=-sign(d)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz);n=nn;lp=o+d*tn;ld=d;}
  return best;}
bool shadow(vec3 p,int self){int id;vec3 a,b,c;return trace(p,sun,id,a,b,c,self)<1e8;}
vec3 fogged(vec3 c,float t,vec3 rd){float f=1.-exp(-t*.00030);return mix(c,sky(normalize(vec3(rd.x,max(rd.y,.05)*.45+.03,rd.z))),f*.85);}
// what a pane of glass sees: sky or the towers opposite, drawn simply
vec3 seen(vec3 ro,vec3 rd,int self){int id;vec3 n,lp,ld;float t=trace(ro,rd,id,n,lp,ld,self);if(id<0||rd.y<-.02)return rd.y<0.?vec3(.17,.18,.2):sky(rd);
  Box b=B[id];vec2 uv=abs(n.x)>.5?lp.zy:lp.xy;vec2 g=fract(uv/vec2(b.w,b.f));float line=step(.90,g.x)+step(.74,g.y);
  mat2 r=rot(b.yaw);vec3 wn=n;wn.xz=transpose(r)*wn.xz;float l=max(dot(wn,sun),0.);
  vec3 c=b.mat>.5?vec3(.62,.54,.45)*(.35+1.1*l)*(1.-.55*step(.35,g.x)*step(g.y,.62)):mix(vec3(.10,.18,.26),sky(reflect(rd,wn)),.55)*(1.-.35*min(line,1.))+l*.14*vec3(1.,.8,.6);
  return fogged(c,t,rd);}
vec3 shade(vec3 ro,vec3 rd){
  int id;vec3 n,lp,ld;float t=trace(ro,rd,id,n,lp,ld,-1);
  if(id<0)return rd.y<0.?vec3(.15,.17,.2):sky(rd);
  Box b=B[id];mat2 inv=transpose(rot(b.yaw));vec3 p=ro+rd*t;vec3 wn=n;wn.xz=inv*wn.xz;
  bool side=abs(n.x)>.5;vec2 uv=side?vec2(lp.z*sign(n.x),lp.y+b.h.y):vec2(-lp.x*sign(n.z),lp.y+b.h.y);
  float wide=side?b.h.z:b.h.x;uv.x+=wide;
  vec2 k=vec2(side?ld.z*sign(n.x):-ld.x*sign(n.z),ld.y)/max(abs(dot(ld,n)),.02);
  vec3 tu=side?vec3(0,0,sign(n.x)):vec3(-sign(n.z),0,0);tu.xz=inv*tu.xz;
  bool dark=shadow(p+wn*.05,id);float l=dark?0.:max(dot(wn,sun),0.);
  if(abs(n.y)>.5)return fogged(vec3(.3)*(.4+l),t,rd);
  vec3 c;vec2 cell=floor(uv/vec2(b.w,b.f)),g=fract(uv/vec2(b.w,b.f));float r1=hash(cell+b.seed*17.),r2=hash(cell*1.7+b.seed*31.);
  vec3 amb=vec3(.22,.29,.40);
  if(b.mat>.5){ // limestone piers with recessed windows
    float d=.55,u0=uv.x-k.x*d,pw=b.w*.42;float x=mod(uv.x,b.w),x0=mod(u0,b.w);
    bool front=x0<pw;bool cross=floor((uv.x-pw)/b.w)!=floor((u0-pw)/b.w)&&!front;
    float grain=.93+.07*noise(uv*vec2(3.,9.));vec3 stone=vec3(.80,.70,.58)*grain;
    if(front){c=stone*(amb*.72+l*vec3(1.75,1.28,.88));if(fract(uv.y/b.f)<.035)c*=.8;}
    else if(floor(uv.x/b.w)!=floor(u0/b.w)||x<pw){vec3 sn=tu*(k.x>0.?-1.:1.);float sl=dark?0.:max(dot(sn,sun),0.);c=stone*(amb*.5+sl*vec3(1.6,1.2,.85));}
    else{bool sp=g.y>.62;float blind=step(.90,r1)*.6;c=sp?stone*.55*(amb*.6+l*.7*vec3(1.6,1.2,.85)):mix(vec3(.05,.07,.10)+blind*vec3(.20,.19,.17),sky(reflect(rd,wn)),.28);if(!sp&&r2>.955)c+=vec3(1.,.55,.20)*.7;}
  }else{
    float d=b.mat<.1?.32:.16,u0=uv.x-k.x*d,v0=uv.y-k.y*d;
    float th=.075;float edge=abs(uv.x/b.w-floor(uv.x/b.w+.5))*b.w;
    bool fin=floor(uv.x/b.w)!=floor(u0/b.w)||min(mod(u0,b.w),b.w-mod(u0,b.w))<th*.5;
    float depth=0.;if(fin){float bd=k.x>0.?floor(uv.x/b.w)*b.w:ceil(uv.x/b.w)*b.w;depth=clamp((uv.x-bd)/(uv.x-u0+1e-5),0.,1.);}
    float sp=smoothstep(.735,.74,g.y);float tr=step(g.y,.018)+step(abs(g.y-.737),.010);
    // each pane leans and bows by its own hair's breadth
    vec2 jit=(vec2(r1,r2)-.5)*.012+(g-vec2(.5,.37))*vec2(.010,.014)*(hash(cell+9.)-.3)*2.;
    vec3 gn=normalize(wn+tu*jit.x+vec3(0,1,0)*jit.y);vec3 rf=reflect(rd,gn);
    float cs=max(dot(-rd,gn),0.);float fr=.10+.90*pow(1.-cs,4.);fr=mix(fr,1.,.22);
    vec3 room=mix(vec3(.030,.055,.085),vec3(.10,.14,.17),r1*r1);if(r2>.88)room+=vec3(.05,.05,.045)*step(.30+.5*r1,g.y);if(r1>.975&&g.y<.73)room+=vec3(1.1,.62,.24)*.8;
    vec3 glass=room*(1.-fr)+seen(p+wn*.06,rf,id)*fr*mix(vec3(.70,.90,1.06),vec3(.80,.99,1.02),fract(b.seed*3.7));
    glass=mix(glass,glass*.62+vec3(.05,.07,.09),sp*.62);
    float gl=dark?0.:pow(max(dot(rf,sun),0.),600.);glass+=vec3(1.,.75,.45)*gl*4.;
    glass+=l*vec3(.09,.07,.05);
    vec3 al=vec3(.72,.76,.80);c=glass;
    if(tr>0.)c=al*(amb*.5+l*vec3(.9,.7,.5))*.8;
    if(fin){vec3 sn=tu*(k.x>0.?-1.:1.);float sl=dark?0.:max(dot(sn,sun),0.);bool face=min(mod(u0,b.w),b.w-mod(u0,b.w))<th*.5;
      c=al*(face?amb*.75+l*vec3(1.5,1.12,.78):amb*(.35+.35*depth)+sl*vec3(1.35,1.,.7)*(.5+.5*depth));}
  }
  // corner posts and roof line
  float e=min(uv.x,2.*wide-uv.x);if(e<.35&&b.mat<.5)c=vec3(.70,.74,.78)*(amb*.7+l*vec3(1.4,1.05,.75));
  if(2.*b.h.y-uv.y<b.f*.9&&b.mat<.5)c=mix(c,vec3(.62,.67,.72)*(amb*.6+l*vec3(1.3,1.,.7)),.75);
  return fogged(c,t,rd);}
void set(int i,float x,float z,float hx,float hz,float top,float yaw,float mat,float w,float f,float seed,float base){B[i]=Box(vec3(x,(top+base)/2.,z),vec3(hx,(top-base)/2.,hz),yaw,mat,w,f,seed);}
void main(){
  for(int i=0;i<N;i++)B[i].h=vec3(-1);
    set(0, 96.,  88., 24., 30., 232., .12, 0.0, 1.5, 4.0, 1.3, 0.);
  set(1, 58., 176., 18., 18., 214., .03, 0.3, 1.6, 4.1, 2.1, 0.);
  set(2, 18., 262., 23., 23., 150., .03, 1.0, 3.2, 4.0, 5.1, 0.);
  set(3, 18., 262., 17., 17., 214., .03, 1.0, 3.2, 4.0, 5.2,150.);
  set(4, 18., 262., 11., 11., 258., .03, 1.0, 3.2, 4.0, 5.3,214.);
  set(5, 18., 262.,  5.5, 5.5, 284., .03, 1.0, 2.5, 4.0, 5.4,258.);
  set(6, 18., 262.,  .8,  .8, 330., .03, 0.3, 2.0, 9.0, 5.5,284.);
  set(7,128., 250., 26., 26., 286., .03, 0.3, 1.5, 4.2, 6.7, 0.);
  set(8,-66., 214., 21., 24., 138., .05, 0.3, 1.7, 4.0, 7.7, 0.);
  set(9,-40., 380., 24., 20., 236., .03, 0.0, 1.6, 4.0, 8.3, 0.);
  set(10, 84., 400., 28., 22., 262., .03, 0.3, 1.8, 4.0, 9.9, 0.);
  set(11,-150., 330., 28., 26., 150., .0, 0.3, 1.6, 4.0, 3.9, 0.);
  set(12,210., 330., 26., 26., 230., .0, 1.0, 3.0, 4.0, 4.4, 0.);
  set(13,-190., 220., 26., 24., 88., .0, 1.0, 3.0, 4.0, 4.9, 0.);
  set(14,-104., 460., 26., 24., 196., .0, 1.0, 3.0, 4.0, 5.9, 0.);
  vec3 sum=vec3(0);vec2 px=gl_FragCoord.xy+off;int S=int(samples);
  for(int a=0;a<S;a++)for(int q=0;q<S;q++){
    vec2 j=(vec2(a,q)+.5+.6*(vec2(hash(px+float(a*7+q)),hash(px*1.3+float(a+q*5)))-.5))/float(S);
    vec2 uv=(px+j-res*.5)/res.x*2.;
    vec3 ro=CAM;float pitch=PITCH,yaw=YAW;vec3 f=vec3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)),r=vec3(cos(yaw),0,-sin(yaw)),u=cross(f,r);
    vec3 rd=normalize(f*FOC+r*uv.x+u*(uv.y+SHIFT));
    vec3 c=shade(ro,rd);sum+=min(c,vec3(3.));}
  vec3 c=sum/float(S*S);
  c*=1.08;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(c,vec3(1./1.30));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06);
  c+=(hash(px)-.5)/255.;col=vec4(c,1);}
