// Six matching illustrations with one depth field per shot. A real camera
// travels along a short rail. The sheet, weather and light have separate depths.
const T=THREE, side=129, clamp=T.MathUtils.clamp;
const fragments=[
  // Arrival. Reflections of the eye and the ticket fall on the nearby sleeve.
  `vec2 eye=p-vec2(.626,.296);
   col=eyelid(col,(p*704.-vec2(438.,211.))/21.,-.34,vec3(.84,.707,.63));
   col+=(1.-lid)*flare(eye,ice,.68+.42*pulse);
   vec2 q=p-vec2(.375,.508);
   float fire=sin(24.*q.y+time*3.)*.2+sin(47.*q.x-6.*time)*.1+.74;
   col+=ice*exp(-9.*length(q))*fire*.43;
   col+=ice*exp(-length((p-vec2(.55,.67))*vec2(12.,16.)))*.16*fire;`,
  // The generator is drawing power only while the warehouse is running.
  `vec2 q=p-vec2(.50,.509);
   float radius=length(q);
   float cyan=clamp(2.*(col.g-col.r)+.3*col.b,0.,1.);
   float current=.62+.32*sin(atan(q.y,q.x)*5.+time*3.)+.06*sin(17.*time);
   vec3 off=mix(vec3(.04,.065,.095),col*.72,.84)*(1.-cyan*.56);
   col=mix(col+ice*cyan*current*.42+ice*.08*exp(-radius*4.),off,done);
   col+=vec3(.95,.54,.16)*exp(-length(q)*55.)*done;
   // The rim counts down from the end of the query. The engine itself stays on until cutoff.
   if (remaining > 0.) {
     float arc = fract(.25 + atan(q.y,q.x)/6.2831853);
     float rim = 1.-smoothstep(.003,.008,abs(radius-.231));
     col += ice * rim * step(arc,remaining) * .84;
   }`,
  // A train crosses the near track. The network map wakes up on edit.
  `vec2 q=p-vec2(.726,.344);
   float line=clamp((col.g-col.r)*3.,0.,1.)*exp(-length(q)*4.);
   float scan=exp(-abs(q.x-.23*sin(time*1.7))*34.);
   col+=ice*line*(.5+.4*pulse+1.3*scan+.45*done);
   float k=fract(time*.133);
   vec2 headlight=vec2(.523-.279*k,.435+.145*k*k);
   vec2 ray=(p-headlight)*vec2(1.,.43);
   col+=flare(ray,vec3(1.,.79,.46),.32*sin(k*3.14159));
   col+=ice*exp(-length((p-vec2(.627,.726))*vec2(6.,18.)))*(.23+.39*done);`,
  // The painting already contains a red lamp. Cover its lens and reflected
  // light for both waiting and resolved plans. Only a resolution lights green.
  `vec2 red=p-vec2(.507,.363),green=p-vec2(.508,.576);
   float lens=1.-smoothstep(.046,.081,length(red));
   float redCast=1.-smoothstep(.1,.34,length(red));
   vec3 housing=vec3(.068,.075,.086)+col.g*.08+col.b*.09;
   // Keep the lightness of the sky and metal underneath the red reflection.
   vec3 neutral=vec3(min(col.r,col.g*.94),col.g,col.b);
   col=mix(col,mix(neutral,housing,lens),redCast*(1.-danger));
   col+=flare(red,vec3(1.,.09,.018),.46+.24*pulse)*danger;
   col+=vec3(.11,.98,.66)*done*(.77*(1.-smoothstep(.039,.068,length(green)))+exp(-9.*length(green))*.35);
   col+=flare(green,vec3(.2,.97,.72),done);
   col+=vec3(.08,.35,.22)*done*exp(-length((green-vec2(-.09,.36))*vec2(13.,6.)));`,
  // Verification lights up the cab and its dials.
  `vec2 q=p-vec2(.393,.664);
   col+=ice*exp(-length(q)*10.)*(.13+.28*done+.04*pulse);
   col+=vec3(.2,1.,.7)*done*exp(-length(q-vec2(-.217,.068))*51.);
   col+=vec3(1.,.53,.17)*exp(-length(p-vec2(.53,.4))*8.)*.33*done;`,
  // Morning. The warm reflection is tied to the far track.
  `col=eyelid(col,(p*704.-vec2(410.,223.))/24.,-.26,vec3(.96,.745,.646));
   col+=(1.-lid)*flare(p-vec2(.578,.313),ice,.26+.15*pulse);
   col+=flare(p-vec2(.405,.483),vec3(1.,.63,.27),.26+.12*pulse);
   col+=vec3(.94,.56,.22)*(.18+.06*pulse)*exp(-length(p-vec2(.37,.54))*4.);`
];
function sculpt(image,depth,index) {
  const control=index===2;
  const g=new T.PlaneGeometry(1,1,side-1,side-1);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i);
    // Project the wide control room onto the curved window and closer desk.
    const edge=.064-.27*x*x;
    const z=control ? 1.23-.58*T.MathUtils.smoothstep(edge-y,0,.3)-.34*x*x :
      1.22-.46*depth.charCodeAt(index*pos.count+i)/255;
    pos.setXYZ(i,x*(control?2.333:1)*z,y*z,-z);
  }
  g.computeBoundingSphere();
  const guide=index===0||index===5, tile=guide?Number(index===5):index-1;
  const ink=new T.Texture(image);
  const upload=()=>{ ink.needsUpdate=true; };
  if(image.complete&&image.naturalWidth) upload();
  else image.addEventListener("load",upload,{once:true});
  const mat=new T.ShaderMaterial({
    uniforms:{ink:{value:ink},arrival:{value:-1},time:{value:0},done:{value:0},danger:{value:0},remaining:{value:0},tile:{value:control?new T.Vector4(0,0,1,1):new T.Vector4(
      tile%2/2,guide?0:tile>=2?0:0.5,0.5,guide?1:0.5
    )}},
    vertexShader:`
      ${Deck.guide.vertex}
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(posed(),1.);
      }`,
    fragmentShader:`
      uniform sampler2D ink;
      uniform vec4 tile;
      uniform float time,done,danger,arrival,remaining;
      ${guide?Deck.guide.expression:""}
      varying vec2 st;
      const vec3 ice=vec3(.08,.67,1.);
      vec3 flare(vec2 q,vec3 light,float power){
        return light*power*(.84*exp(-length(q)*62.)+.55*exp(-length(q*vec2(11.,360.)))+.19*exp(-length(q)*10.));
      }
      void main(){
        vec2 uv=mix(vec2(.007),vec2(.993),st);
        vec2 p=vec2(uv.x,1.-uv.y);
        vec3 col=texture2D(ink,tile.xy+uv*tile.zw).rgb;
        float pulse=.5+.5*sin(2.6*time);
        ${fragments[index]}
        // Follow the seal along a bowed path to the practical light in
        // each painting. The leading spark arrives before the reflection.
        if(arrival>=0. && arrival<1.){
          vec2 dest=${["vec2(.375,.508)","vec2(.5,.509)","vec2(.726,.344)","vec2(.507,.363)","vec2(.393,.664)","vec2(.405,.483)"][index]};
          float f=1.-pow(1.-min(1.,arrival*1.32),2.);
          vec2 head=mix(vec2(.02,.56),dest,f);
          float u=clamp((p.x-.02)/(dest.x-.02),0.,1.);
          float d=p.y-mix(.56,dest.y,u)+.15*sin(u*3.14159);
          head.y-=.15*sin(f*3.14159);
          float tail=exp(-abs(d)*230.)*smoothstep(f-.34,f,u)*step(p.x,head.x);
          float a=smoothstep(0.,.09,arrival)*(1.-smoothstep(.61,1.,arrival));
          col+=flare(p-head,ice,a)+ice*tail*a*.72;
          col+=ice*exp(-8.*length(p-dest))*a*f*.34;
        }
        float fade=smoothstep(0.,.09,st.x)*smoothstep(.0,.08,st.y);
        gl_FragColor=vec4(col*fade,1.);
      }`
  });
  const mesh=guide?Deck.guide.bind(g,mat,index===0?"night":"dawn"):new T.Mesh(g,mat);
  mesh.name="Station relief";
  return mesh;
}
// World-space rain and embers. The depth buffer hides the weather behind
// nearer objects. A second plane of soft sparks follows the ticket in flight.
function atmosphere(scene,index) {
  const wet=index===0||index===3, sparks=index===0||index===1;
  const count=wet?310:72, data=new Float32Array(3*count*(wet?2:1));
  const hash=i=>Math.abs(Math.sin(271.77*i+3.2)*781.39)%1;
  const geo=new T.BufferGeometry();
  const points=new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position",points);
  const common={transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false};
  const rain=new T.LineBasicMaterial({...common,color:0x9ad9ff,opacity:.19});
  const dust=new T.PointsMaterial({...common,color:index===1?0x6fdcff:0xffd898,size:.005,opacity:.58});
  const field=wet?new T.LineSegments(geo,rain):new T.Points(geo,dust);
  field.frustumCulled=false;
  scene.add(field);
  let light;
  if(sparks) {
    const path=new T.BufferGeometry();
    path.setAttribute("position",new T.BufferAttribute(new Float32Array(63*3),3).setUsage(T.DynamicDrawUsage));
    light=new T.Points(path,new T.PointsMaterial({...common,color:0x73edff,size:.005,opacity:.79}));
    light.frustumCulled=false;
    scene.add(light);
  }
  for(const m of [field,light]) if(m?.isPoints) {
    m.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
        diffuseColor.a*=1.-smoothstep(.06,.50,length(gl_PointCoord-.5));
        #include <opaque_fragment>`);
    };
  }
  return (t,done)=>{
    for(let i=0;i<count;i++){
      const d=.54+.62*hash(3*i),phase=(hash(3*i+1)+t*(wet?.74:-.036)*(1.7-d))%1;
      const y=.55-1.1*(phase<0?phase+1:phase);
      const x=1.18*(hash(3*i+2)-.5)+(wet?.13*y:.035*Math.cos(i+t*.87));
      points.setXYZ(wet?2*i:i,x*d,y*d,-d);
      if(wet) points.setXYZ(2*i+1,(x+.004)*d,(y+.031)*d,-d);
    }
    points.needsUpdate=true;
    if(!light) return;
    light.material.opacity=(1-done)*.84;
    const stream=light.geometry.attributes.position;
    for(let i=0;i<63;i++) {
      const f=(hash(i)+t*.56)%1;
      const phi=f*4.8+hash(i+99)*1.8+t;
      const r=index===0?.046+f*.018:.17+hash(i+37)*.12;
      const z=.72+r*.66*Math.sin(phi);
      stream.setXYZ(i,((index===0?-.126:0)+r*Math.cos(phi))*z,
        (index===0?-.043+.22*f:r*Math.sin(phi))*z,-z);
    }
    stream.needsUpdate=true;
  };
}
// One silent trip through Akihabara. The clip already contains the painted cab.
// Keep the same frame at a review stop. The painted tile also works without a decoder.
function cabWindow(uniforms) {
  const video=document.getElementById("cabLoop");
  if(!video) return null;
  const still=uniforms.ink.value, tile=uniforms.tile.value.clone();
  let texture,playing=false;
  video.muted=true;
  document.addEventListener("visibilitychange",pause);
  video.addEventListener("pause",onPause);
  function onPause() { playing=false; }
  function pause() {
    if(playing) video.pause();
    playing=false;
  }
  return {
    frame(status,mission) {
      const s=Deck.state;
      const active=(status==="Planning" || status==="Applying") && !document.hidden &&
        (mission || (!s.paused && !s.looking &&
        !s.still && !Deck.cine.held && !(s.delay>0) && s.p<1 &&
        !document.body.classList.contains("has-cksheet") && !Deck.shift.active));
      if(active && !playing && !video.error) {
        playing=true;
        video.play().catch(()=>{}); // The painting remains if autoplay is unavailable.
      } else if(!active) pause();
      // A decoder can report ready before a video frame has reached the GPU.
      // Keep the original painting until playback has actually started.
      if(status!==undefined && !s.still && video.currentTime>0 && video.readyState>=video.HAVE_CURRENT_DATA && !video.error) {
        if(!texture) {
          texture=new T.VideoTexture(video);
          // The clip is shared by every cab step. A paused clip sends no new frame,
          // so ask for the frame it already holds or the window stays black.
          texture.needsUpdate=true;
        }
        uniforms.ink.value=texture;
        uniforms.tile.value.set(0,0,1,1);
      } else {
        uniforms.ink.value=still;
        uniforms.tile.value.copy(tile);
      }
    },
    dispose() {
      pause();
      document.removeEventListener("visibilitychange",pause);
      video.removeEventListener("pause",onPause);
      texture?.dispose();
      uniforms.ink.value=still;
    }
  };
}
function create(index,view) {
  const guide=document.getElementById("shiftGuide"), rooms=document.getElementById("shiftRooms");
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.1,3);
  const image=index===2?document.querySelector('img[data-view="dispatch"]'):index===0||index===5?guide:rooms;
  const relief=sculpt(image,index===2?"":atob(guide.dataset.depth),index);
  scene.add(relief);
  const u=relief.material.uniforms,weather=atmosphere(scene,index);
  const cab=index===4 && !view ? cabWindow(u) : null;
  const renderer=Deck.world.renderer;
  scene.background=new T.Color(getComputedStyle(document.body).getPropertyValue("--bg").trim());
  let time=0,aimX=0,aimY=0,focus=0,start=-10;
  return {
    arrive(){start=time;},
    greet(mood){relief.greet?.(mood);},
    point(x,y){aimX=clamp(x,-1,1);aimY=clamp(y,-1,1);},
    frame(dt,state,region) {
      cab?.frame(state.runState,state.mission);
      time+=dt;
      const w=innerWidth,h=innerHeight;
      const rect=region||(view?view.getBoundingClientRect():w<=760?
        {x:0,y:0,width:w,height:h*.51}:{x:w*.36,y:0,width:w*.64,height:h});
      const span=Math.max(1,rect.width,rect.height);
      focus=T.MathUtils.damp(focus,state.focus||0,4.9,dt);
      const x=rect.x+rect.width/2-(index===2?.29*span:0),y=rect.y+rect.height/2-span*.034*focus;
      // The arrival spark otherwise lights the waiting lens or a stopped wheel.
      u.arrival.value=(index===3 && state.signal==="unlit") || state.rest ? -1 : (time-start)/1.18;
      const entry=Math.exp(-time*2.8),travel=0.0035*Math.sin(time*.48);
      const target=Number(!![false,state.short,state.proposed,state.signal==="green",state.verified,false][index]);
      u.time.value=time;
      u.remaining.value=state.remaining || 0;
      // Never flash the previous answer, even on the first frame after Back.
      u.danger.value=Number(state.signal==="red");
      u.done.value=index===3 || state.rest ? target : T.MathUtils.damp(u.done.value,target,4.8,dt);
      const zoom=cab && state.runState!==undefined ? 1.046 : 1.046+.125*focus+.035*entry+.009*Math.sin(time*.35)+.03*u.done.value;
      camera.position.x=T.MathUtils.damp(camera.position.x,aimX*.032+travel+.015*entry,5,dt);
      camera.position.y=T.MathUtils.damp(camera.position.y,aimY*.024+.002*Math.sin(.8*time),5,dt);
      if(cab && state.runState!==undefined) camera.position.set(0,0,0);
      camera.lookAt(0,0,-.97);
      camera.fov=2*Math.atan(h/(2*span*zoom))*180/Math.PI;
      camera.setViewOffset(w,h,w/2-x,h/2-y,w,h);
      relief.poseGuide?.(time,camera.position.x*22,camera.position.y*27);
      weather(time,u.done.value);
      renderer.render(scene,camera);
    },
    dispose(){
      cab?.dispose();
      relief.skeleton?.dispose();
      relief.material.uniforms.ink.value.dispose();
      scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    }
  };
}
// Continue the same station sequence through chapter title cards. The
// technical diagram returns when the next step needs interactive geometry.
let chapter, previous;
function titleCard(dt) {
  Deck.mentor.frame(dt);
  const body=document.body;
  const kind=body.dataset.card;
  const active=(kind==="chapter"||kind==="final"||kind==="ticket")&&!body.classList.contains("looking")&&document.getElementById("shiftGuide");
  const id=active ? Deck.current().id : "";
  const first=id ? Deck.journey.setting(id,0,{}) : null;
  const stop=first?.room;
  if(previous!==id){
    previous=id;
    chapter?.dispose();
    chapter=null;
    body.classList.toggle("station-title",stop!==undefined);
    if(stop!==undefined) chapter=create(stop,null);
  }
  chapter?.frame(dt,{signal:first?.light});
  const lesson=Deck.journey.frame(dt);
  return !!chapter||lesson;
}
Deck.nightSet={create,titleCard};
