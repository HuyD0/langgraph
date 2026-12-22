// Pose the three painted reliefs in camera space. Joint locations and outlines
// are in the original tiles' pixels, measured from their upper left corners.
// The platform stays attached to the root. Only the guide has a skeleton.
const T=THREE;
const poses={
  cover:{
    size:1024, neck:[574,472], wrist:[228,936], crown:[652,222],
    head:[400,172,424,64,490,65,476,0,822,0,879,194,815,339,774,358,720,446,616,536,565,515,483,371,443,317,460,254],
    coat:[0,914,87,730,154,572,382,462,396,370,463,361,577,435,725,518,700,566,762,623,709,1024,0,1024],
    hand:[228,380,354,329,450,576,382,602,353,743,493,665,537,703,417,789,455,869,409,905,313,905,246,991,167,932,167,760,254,614,297,559]
  },
  night:{
    size:704,neck:[485,284],wrist:[322,513],crown:[436,145],
    head:[304,104,332,110,355,35,383,70,437,15,524,24,589,104,561,179,538,198,534,245,486,292,427,331,405,311,364,242,344,188,304,171],
    coat:[297,575,303,520,341,486,376,516,399,434,420,393,393,349,481,290,588,266,601,348,654,476,613,704,335,704,364,623],
    hand:[190,408,210,403,230,423,247,416,271,444,288,445,279,402,295,397,328,453,340,503,316,541,248,503,215,462],
    paper:[228,325,275,309,308,389,260,408]
  },
  dawn:{
    size:704,neck:[389,333],wrist:[188,638],crown:[366,167],
    head:[196,126,218,79,251,96,253,37,282,60,318,0,454,0,510,74,518,144,476,182,487,232,457,292,411,365,374,375,312,338,261,286,254,211,198,201],
    coat:[112,704,151,554,222,481,295,440,276,380,354,313,523,297,537,376,669,425,704,490,704,704],
    hand:[135,401,150,391,193,480,204,395,221,388,231,402,228,507,255,559,232,631,194,666,156,631,130,552,153,509,168,501]
  }
};

// Smooth the blend at joints and just outside the silhouette, including
// fine hair and the gaps between fingers. Calculated once per set, never per frame.
function weight(poly,x,y,pad) {
  let inside=false, nearest=Infinity;
  for(let i=0,j=poly.length-2;i<poly.length;j=i,i+=2){
    const ax=poly[j],ay=poly[j+1],dx=poly[i]-ax,dy=poly[i+1]-ay;
    if((ay>y)!==(poly[i+1]>y)&&x<ax+dx*(y-ay)/dy) inside=!inside;
    const t=T.MathUtils.clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);
    nearest=Math.min(nearest,(x-ax-t*dx)**2+(y-ay-t*dy)**2);
  }
  return 1-T.MathUtils.smoothstep((inside?-1:1)*Math.sqrt(nearest),-pad*.17,pad);
}
const pulse=(t,center,width)=>Math.exp(-(((t-center)/width)**2));
function bind(g,material,name) {
  const def=poses[name],size=def.size,cover=name==="cover",dawn=name==="dawn";
  const inset=cover?0:.007;
  const {position,uv}=g.attributes,span=Math.sqrt(position.count)-1;
  const mesh=new T.SkinnedMesh(g,material), bones=[];
  mesh.frustumCulled=false;
  function joint(label,parent,point) {
    const b=new T.Bone();
    b.name=label;
    if(point) {
      const [x,y]=point.map(p=>Math.round(span*(p/size-inset)/(1-2*inset)));
      b.position.fromBufferAttribute(position,x+y*(span+1));
      parent.worldToLocal(b.position);
    }
    parent.add(b);
    bones.push(b);
    return b;
  }
  const base=joint("Platform",mesh),spine=joint("Spine",base,[size*.54,size*.85]);
  const head=joint("Head",spine,def.neck),hair=joint("Crown",head,def.crown);
  const wrist=joint("Wrist",spine,def.wrist);
  const ticket=def.paper?joint("Ticket",base,[265,358]):null;
  const paperZ=ticket?.position.z;
  const faceZ=head.position.z+spine.position.z, palmZ=wrist.position.z+spine.position.z;
  const ids=new T.Uint16BufferAttribute(new Uint16Array(position.count*4),4);
  const weights=new T.Float32BufferAttribute(new Float32Array(position.count*4),4);
  for(let i=0;i<position.count;i++){
    const x=size*(inset+uv.getX(i)*(1-2*inset)),y=size*(inset+(1-uv.getY(i))*(1-2*inset));
    const body=weight(def.coat,x,y,size*.076);
    const face=weight(def.head,x,y,size*.068);
    const palm=weight(def.hand,x,y,size*.056);
    const paper=ticket?weight(def.paper,x,y,30):0;
    // A flat ticket can rotate, but it must not bend with the depth of the
    // tracks behind it. Ease the rim onto its own plane. Limit outliers
    // around wisps of hair and fingers so they rotate with the joint.
    const depth=position.getZ(i);
    const center=face>palm ? faceZ : palmZ;
    const margin=cover ? .108 : .082;
    const near=T.MathUtils.clamp(depth,center-margin,center+margin);
    let z=T.MathUtils.lerp(depth,near,Math.max(face,palm));
    if(paper>palm) z=T.MathUtils.lerp(z,paperZ,paper);
    position.setXYZ(i,(uv.getX(i)-.5)*-z,(uv.getY(i)-.5)*-z,z);
    // Keep the long edges of the frame covered as the actor moves.
    const edge=T.MathUtils.smoothstep(Math.min(x,y,size-x,size-y),0,size*.049);
    if(Math.max(palm,paper)>face){
      const w=Math.max(palm,paper)*edge, rest=(1-w)*body*edge;
      ids.setXYZW(i,paper>palm?5:4,1,0,0);
      weights.setXYZW(i,w,rest,1-w-rest,0);
    } else {
      const w=face*edge,rest=(1-w)*body*edge;
      const tuft=1-T.MathUtils.smoothstep(y,0,def.crown[1]+10);
      ids.setXYZW(i,2,3,1,0);
      weights.setXYZW(i,w*(1-tuft),w*tuft,rest,1-w-rest);
    }
  }
  g.setAttribute("skinIndex",ids);
  g.setAttribute("skinWeight",weights);
  mesh.bind(new T.Skeleton(bones));
  const restSpine=spine.position.clone(),restWrist=wrist.position.clone(),restPaper=ticket?.position.clone();
  let lastTap=-10,tilt=false;
  material.uniforms.lid={value:0};
  mesh.greet=mood=>{tilt=mood==="clue";lastTap=material.uniforms.time.value;};
  mesh.poseGuide=(t,lookX=0,lookY=0)=>{
    const beat=t%8.7,reply=t-lastTap;
    const lean=tilt?pulse(reply,.65,.46):0;
    const nod=Math.max(pulse(beat,1.23,.31),tilt?0:pulse(reply,.31,.21)*1.4);
    const breath=Math.sin(t*1.71-.3),offer=Math.max(pulse(beat,1.65,.92),pulse(reply,.55,.44));
    const wave=(s)=>Math.sin((s-.28)*7)*pulse(s,.88,.65);
    const blink=(s)=>1-T.MathUtils.smoothstep(Math.abs(s),.025,.14);
    material.uniforms.lid.value=Math.max(blink(beat-1.15),blink(beat-4.86),blink(beat-5.19)*.76,blink(reply-.23));
    spine.position.y=restSpine.y+.0048*breath;
    spine.rotation.x=.013*breath;
    head.rotation.set(.051*nod-.013*breath-.021*lookY,
      .034*Math.sin(1.26*t)+.034*lookX+(cover?1:-1)*.043*offer,
      -.072*lean+(cover?-1:1)*(.015*Math.sin(1.53*t)+.026*nod)+.011*lookX);
    hair.rotation.set(.017*Math.sin(t*2.68),.014*Math.sin(t*2.07),.021*Math.sin(t*2.4+.6)+.032*nod);
    wrist.position.y=restWrist.y+.003*Math.sin(1.71*t-.9)+.006*offer;
    wrist.position.z=restWrist.z+(cover ? .022 : .009)*offer;
    wrist.rotation.set(.032*offer,.035*Math.sin(1.8*t),
      dawn ? .057*T.MathUtils.clamp(wave(beat)+wave(reply),-1,1)+.017*breath:.02*Math.sin(1.87*t)+.024*offer);
    if(ticket){
      ticket.position.y=restPaper.y+.009*Math.sin(t*2.32)+.01*offer;
      ticket.rotation.set(.068*Math.sin(t*2.2),.084*Math.cos(t*1.76),.076*Math.sin(t*2.4));
    }
  };
  return mesh;
}

const vertex=`
  #include <common>
  #include <skinning_pars_vertex>
  vec3 posed(){
    #include <begin_vertex>
    #include <skinbase_vertex>
    #include <skinning_vertex>
    return transformed;
  }
`;

// Occlude the iris behind a sweeping upper lid. The lower lash stays in
// place and the eye light follows the same openness as the visible iris.
const expression=`
  uniform float lid;
  vec3 eyelid(vec3 paint,vec2 q,float slope,vec3 skin) {
    if(lid<=0.||abs(q.x)>1.15||abs(q.y)>1.4) return paint;
    q.y-=slope*q.x;
    float span=max(0.,1.-q.x*q.x);
    float upper=-.56*pow(span,.66),lower=.37*span;
    float edge=mix(upper,lower,lid);
    float rim=1.-smoothstep(.93,1.11,abs(q.x));
    float area=smoothstep(upper-.25,upper-.07,q.y)*(1.-smoothstep(edge-.04,edge+.05,q.y));
    vec3 shade=skin*(.83+.17*smoothstep(upper,lower+.01,q.y));
    float lash=1.-smoothstep(.022,.091,abs(q.y-edge));
    vec3 shut=mix(paint,shade,area);
    return mix(paint,mix(shut,vec3(.13,.087,.14),lash),rim*smoothstep(0.,.26,lid));
  }
`;
Deck.guide={bind,vertex,expression};
