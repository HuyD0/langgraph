// Station miniatures. Bake the cel shadows, skylight and edge highlights into
// vertices. Each rigid part takes a single draw, including the fine detailing.
(() => {
  const V = THREE.Vector3, up = new V(0, 1, 0);
  const shape = () => {
    const pos = [], rgb = [];
    const normal = new V(), a = new V(), b = new V();
    function tri(p, q, r, paint, unlit = false) {
      normal.crossVectors(a.subVectors(q, p), b.subVectors(r, p)).normalize();
      const c = new THREE.Color(paint);
      if (!unlit) {
        const key = normal.y * 0.67 + normal.z * 0.57 - normal.x * 0.49;
        const shade = key > 0.58 ? 1 : key > 0.07 ? 0.72 : 0.42;
        c.multiplyScalar(shade);
        c.b += 0.026 * (1 - shade);
        if (normal.x < -0.7) c.b += 0.062;
      }
      for (const v of [p, q, r]) {
        pos.push(v.x, v.y, v.z);
        rgb.push(c.r, c.g, c.b);
      }
    }
    const grid = (rings, paint, unlit) => {
      for (let j = 1; j < rings.length; j++) {
        const lo = rings[j - 1], hi = rings[j];
        for (let i = 0; i < lo.length; i++) {
          const n = (i + 1) % lo.length;
          tri(lo[i], lo[n], hi[i], paint, unlit);
          tri(hi[i], lo[n], hi[n], paint, unlit);
        }
      }
    };
    // A stack of elliptical cross sections, bottom to top. An optional warp
    // bends the profile around a cheek, a hair strand or an asymmetric hem.
    function loft(rows, paint, n = 14, warp, unlit = false) {
      grid(rows.map(([y, rx, rz, x = 0, z = 0], j) => Array.from({length:n}, (_, i) => {
        const t = i * Math.PI * 2 / n;
        const v = new V(x + Math.sin(t) * rx, y, z + Math.cos(t) * rz);
        if (warp) warp(v, j, t);
        return v;
      })), paint, unlit);
    }
    function box(x, y, z, w, h, d, c, tilt = 0, lit = false) {
      const ring = (dx, dz, dy) => [[-dx,dz],[dx,dz],[dx,-dz],[-dx,-dz]].map(([u, v]) =>
        new V(x + u * Math.cos(tilt) - dy * Math.sin(tilt), y + dy * Math.cos(tilt) + u * Math.sin(tilt), z + v));
      grid([ring(0, 0, -h/2), ring(w/2, d/2, -h/2), ring(w/2, d/2, h/2), ring(0, 0, h/2)], c, lit);
    }
    function ball(x, y, z, w, h, d, c, lit = false, n = 10) {
      loft(Array.from({ length: 9 }, (_, i) => {
        const angle = (i / 8 - 0.5) * Math.PI;
        return [y + h * Math.sin(angle), w * Math.cos(angle), d * Math.cos(angle), x, z];
      }), c, n, null, lit);
    }
    function rod(p, q, r, c, end = r, lit = false, n = 8) {
      const start = new V(...p), axis = new V(...q).sub(start).normalize();
      const rot = new THREE.Quaternion().setFromUnitVectors(up, axis);
      const ring = (point, rad) => Array.from({length:n}, (_, i) => {
        const t = 2 * Math.PI * i / n;
        return new V(rad * Math.sin(t), 0, rad * Math.cos(t)).applyQuaternion(rot).add(point);
      });
      const stop = new V(...q);
      grid([ring(start,0),ring(start,r),ring(stop,end),ring(stop,0)], c, lit);
    }
    function mesh(parent, name) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(rgb, 3));
      const part = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
      part.name = name;
      parent.add(part);
      return part;
    }
    return { loft, box, ball, rod, mesh };
  };
  Deck.miniature = shape;
})();
// The buildings sit along the back of the model table. Leave the centre
// clear for the real file, the plan, and the route taken by a query.
(() => {
  const ink = 0x142034, iron = 0x334963, roof = 0x455e77, steel = 0x869bb1;
  const glass = 0x24445c, copper = 0xba7651, ivory = 0xffd396, blue = 0x86d7de;
  function fan(m, x, y, z, r) {
    const disc = (bottom, top, size, fill) =>
      m.rod([x,y+bottom*r,z],[x,y+top*r,z],size*r,fill,size*r,false,16);
    disc(0,0.48,1,steel);
    disc(0.46,0.53,0.86,ink);
    disc(0.52,0.64,0.26,roof);
    for (let i=0;i<6;i++) {
      const t = Math.PI*i/3;
      m.rod([x,y+0.55*r,z],[x+Math.sin(t)*0.76*r,y+0.55*r,z+Math.cos(t)*0.76*r],0.04*r,roof,0.088*r);
    }
  }
  function cabin(m, x, y, z, span, height, depth, count, light) {
    m.box(x,y+height/2,z,span,height,depth,iron);
    m.box(x,y+height*0.61,z,span+0.04,height*0.44,depth+0.04,ink);
    const cell = span/count;
    for (let j=0;j<count;j++) {
      m.box(x+cell*(j-count/2+0.5),y+height*0.61,z+depth/2+0.024,
        cell*0.78,height*0.32,0.016, j%5===0?glass:j%3===2?steel:light,0,true);
    }
    for (const s of [-1,1]) {
      m.box(x+s*(span/2+0.024),y+height*0.61,z,0.016,height*0.32,depth*0.69,glass);
      m.box(x+s*(span/2-0.038),y+height/2,z+depth/2+0.045,0.058,height,0.08,roof);
    }
    m.box(x,y+height*0.33,z,span+0.12,0.048,depth+0.12,steel);
    m.box(x,y+height,z,span+0.36,0.1,depth+0.33,ink);
    m.box(x,y+height+0.07,z,span+0.38,0.048,depth+0.35,roof);
    m.box(x,y+height+0.125,z,span+0.06,0.075,depth+0.13,iron);
  }
  function mast(m,x,y,z,h) {
    // Railway catenary and ceramic insulators
    m.box(x,y+0.1,z,0.21,0.22,0.22,iron);
    m.rod([x,y,z],[x,y+h,z],0.047,steel,0.026);
    m.box(x,y+h*0.78,z,0.89,0.055,0.065,iron);
    for (const side of [-1,1]) {
      const xx = x+side*0.34;
      m.rod([x,y+h*0.61,z],[xx,y+h*0.78,z],0.022,roof);
      m.rod([xx,y+h*0.78,z],[xx,y+h*0.78+0.1,z],0.045,steel);
    }
    m.box(x,y+h,z,0.065,0.09,0.065,ivory,0,true);
  }
  Deck.stationBuildings = (parent, id, w, d, y) => {
    const m = Deck.miniature(), z = -d/2+0.77;
    if (id === "github") {
      cabin(m,0,y,z,3.48,0.88,0.96,11,ivory);
      cabin(m,-0.74,y+1.02,z,1.48,0.48,0.67,5,ivory);
      m.box(0,y+0.43,z+0.84,3.96,0.066,0.77,roof);
      for (let j=-2;j<=2;j++) m.box(j*0.89,y+0.21,z+1.10,0.065,0.44,0.065,steel);
      mast(m,1.92,y,z+0.27,1.97);
    } else if (id === "spacelift") {
      const x = -0.66;
      // A tapering support tower with a glazed observation room
      for (const side of [-1,1]) {
        for (const t of [-1,1]) {
          m.rod([x+side*0.7,y,z+t*0.45],[x+side*0.37,y+1.36,z+t*0.27],0.081,roof,0.055);
          m.rod([x+side*0.62,y+0.18,z+t*0.43],[x-side*0.38,y+1.26,z+t*0.27],0.035,steel);
        }
      }
      m.box(x,y+1.24,z,1.78,0.14,1.19,roof);
      cabin(m,x,y+1.31,z,1.46,0.65,0.9,6,ivory);
      mast(m,x-0.3,y+2.05,z,0.93);
      m.box(x+1.69,y+0.45,z,0.44,0.9,0.61,iron);
      m.rod([x+1.69,y+0.88,z],[x+1.69,y+1.62,z],0.04,steel);
      m.box(x+1.69,y+1.56,z,0.29,0.62,0.25,ink);
      for (let i=0;i<3;i++) m.rod([x+1.69,y+1.38+i*0.18,z+0.12],[x+1.69,y+1.38+i*0.18,z+0.16],0.06,i===1?ivory:glass,0.063,true);
    } else if (id === "databricks") {
      cabin(m,0.72,y,z,4.68,0.77,0.93,16,blue);
      for (let i=0;i<5;i++) fan(m,i*0.75-0.8,y+0.93,z,0.301);
      for (let i=0;i<3;i++) {
        const x = -2.35-0.55*i, h = 1.59-i*0.26;
        m.rod([x,y,z],[x,y+h,z],0.236,roof,0.218,false,12);
        for (const level of [0.22,h-0.3,h-0.12]) m.rod([x,y+level,z],[x,y+level+0.07,z],0.241,steel,0.241);
        m.rod([x,y+h,z],[x,y+h+0.03,z],0.18,ink);
        m.rod([x,y+0.5,z],[x,y+0.5,z+0.66],0.075,copper);
      }
      m.rod([-3.45,y+0.5,z+0.66],[2.97,y+0.5,z+0.66],0.082,copper);
      mast(m,3.55,y,z,1.86);
    } else {
      // Azure is the bridge supporting the workspace.
      for (const s of [-1,1]) {
        const edge = s*(d/2-0.08);
        m.box(0,0.076,edge,w-1.2,0.18,0.22,iron);
        for (let i=0;i<24;i++) {
          const x = (i-11.5)*(w-1.3)/24;
          m.box(x,0.075,edge+0.12*s,0.075,0.18,0.04,steel,i%2?0.47:-0.47);
          if (i%4===1) m.box(x+0.2,0.11,edge+0.12*s,0.15,0.035,0.028,ivory,0,true);
        }
      }
    }
    const model = m.mesh(parent,"Station · "+id);
    model.userData.noFrame = true;
    return model;
  };

  // The lamp and active slots on the front still belong to the simulation.
  Deck.coolingPlant = (parent, dims, units) => {
    const m = Deck.miniature();
    const y = dims.PH + units*dims.BH + (units-1)*dims.GAP;
    m.box(0,y,0,1.995,0.058,1.07,iron);
    m.box(0,y+0.04,0,2.041,0.04,1.08,steel);
    m.box(0,y+0.093,0,1.866,0.074,0.95,roof);
    m.box(0,y+0.135,0,1.74,0.024,0.84,iron);
    for (const x of [-0.28,0.31]) fan(m,x,y+0.142,-0.012,0.253);
    for (const s of [-1,1]) {
      m.box(s*0.93,(y+0.08)/2,0,0.09,y-0.08,0.93,iron);
      for (const t of [-1,1]) m.box(s*0.915,(y+0.08)/2,t*0.49,0.058,y-0.08,0.067,steel);
      for (let j=0;j<6;j++) m.box(s*0.983,(y+0.08)/2,-0.343+j*0.134,0.03,y-0.26,0.055,roof);
      m.rod([0.69,y+0.143,s*0.31],[0.69,y+0.26,s*0.31],0.071,steel);
      m.rod([0.69,y+0.26,s*0.31],[0.69,y+0.26,0],0.065,copper);
    }
    for (let i=0;i<2;i++) {
      const x=-0.79+i*0.14, h=y+0.48-0.12*i;
      m.rod([x,y+0.12,-0.302],[x,h,-0.302],0.055,steel);
      m.rod([x,h-0.065,-0.302],[x,h,-0.302],0.063,copper);
    }
    m.box(0,0.107,0,1.99,0.073,1.063,roof);
    m.box(0,y-0.062,0.51,1.84,0.019,0.025,copper);
    m.mesh(parent,"Warehouse cooling plant");
  };
})();

// A close view of the first dispatch. The host supplies 129 x 129 depth
// samples in image order. Reproject each sample into camera space once.
// Moving the camera reveals the different distances to the hand, face and train.
Deck.createDispatch = function (scene) {
  const image = document.getElementById("dispatchArt");
  if (!image || !image.dataset.depth) return null;
  const depth = atob(image.dataset.depth), n = 128;
  if (depth.length !== (n+1)*(n+1)) return null;
  const geometry = new THREE.PlaneGeometry(1,1,n,n);
  const position = geometry.attributes.position;
  for (let i=0; i<position.count; i++) {
    const z = 1.2 - 0.48 * depth.charCodeAt(i) / 255;
    position.setXYZ(i,position.getX(i)*z,position.getY(i)*z,-z);
  }
  geometry.computeBoundingSphere();
  const tex = new THREE.Texture(image);
  const u = {
    ink: { value:tex }, time: { value:0 }, drift: { value:new THREE.Vector2() },
    frame: { value:new THREE.Vector4() }, phone: { value:0 }
  };
  const surface = Deck.guide.bind(geometry,new THREE.ShaderMaterial({
    uniforms:u, depthWrite:false, depthTest:false, transparent:true,
    vertexShader:`
      ${Deck.guide.vertex}
      uniform vec4 frame;
      uniform vec2 drift;
      varying vec2 coord;
      void main(){
        coord=uv;
        vec3 body=posed();
        float distanceZ = -body.z;
        vec2 plane = body.xy + drift*(distanceZ - 0.95);
        gl_Position=vec4(plane*frame.xy + frame.zw*distanceZ,0.0,distanceZ);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D ink;
      uniform float time, phone;
      ${Deck.guide.expression}
      void main(){
        vec2 p=vec2(coord.x,1.0-coord.y);
        vec3 art=texture2D(ink,coord).rgb;
        // Light from the iris, with a brief lens streak and a slower reflection on the ticket.
        vec2 eye=p-vec2(0.693,0.352);
        art=eyelid(art,(p*1024.-vec2(715.,364.))/30.,.15,vec3(.84,.638,.574));
        float wave=0.5+0.5*sin(time*2.15);
        float burst=pow(wave,6.0);
        float d=length(eye);
        vec3 cyan=vec3(0.12,0.73,1.0);
        art+=(1.-lid)*cyan*((0.26+0.22*wave)*exp(-d*51.0)+0.47*burst*exp(-length(eye*vec2(12.,425.))));
        vec2 ticket=p-vec2(0.324,0.47);
        float aura=exp(-length(ticket*vec2(8.0,6.0)));
        art+=vec3(0.05,0.26,0.3)*aura*(0.55+0.4*sin(time*1.8));
        // Rain in front of the platform, clear of the eye.
        float x=(p.x+0.24*p.y)*53.0;
        float seed=fract(sin(floor(x)*37.3)*1984.17);
        float drop=fract(p.y*2.2+seed*6.0-time*(1.45+seed));
        float lane=abs(fract(x)-0.08-0.84*seed);
        art+=vec3(0.34,0.7,0.96)*0.21*smoothstep(0.11,0.29,d)*
             (1.0-smoothstep(0.0,0.045,lane))*(1.0-smoothstep(0.0,0.15,drop));
        float left=mix(smoothstep(0.0,0.26,p.x),1.0,phone);
        float bottom=1.0-smoothstep(mix(0.71,0.76,phone),1.0,p.y);
        float top=smoothstep(0.0,0.19,p.y);
        gl_FragColor=vec4(art*mix(0.42,1.0,top)*bottom,left);
      }`
  }),"cover");
  surface.name="First dispatch";
  surface.renderOrder=10000;
  surface.visible=false;
  scene.add(surface);
  let px=0,py=0;
  function aim(e) {
    if (!surface.visible) return;
    px=e.clientX/innerWidth-0.5;
    py=0.5-e.clientY/innerHeight;
  }
  window.addEventListener("pointermove",aim,{passive:true});
  window.addEventListener("click",e=>{
    if (!surface.visible || Deck.shift.active || e.target.closest("button,a,dialog")) return;
    const f=u.frame.value;
    const x=(2*e.clientX/innerWidth-1-f.z)/f.x;
    const y=(1-2*e.clientY/innerHeight-f.w)/f.y;
    if (Math.hypot(x-.12,y-.2)<.21) surface.greet();
  });
  const ready = () => image.complete && !!image.naturalWidth;
  let hit, lastWidth, lastHeight;
  return { ready, update(w,h,t,quiet) {
    surface.visible=Deck.current()?.id==="mission" && !Deck.state.looking && ready();
    if (!surface.visible) return;
    if (!tex.version) tex.needsUpdate = true;
    const small = w<=760, size = small ? Math.max(w*1.04,h*0.56) : Math.max(w*0.64,Math.min(h,w*0.72));
    const midX = small ? w*0.48 : w*0.705;
    const midY = small ? Math.min(h*0.279,size*0.49) : Math.min(h*0.5,size*0.5);
    if (!hit?.isConnected || lastWidth !== w || lastHeight !== h) {
      hit = document.querySelector(".dispatch-hit");
      if (hit) {
        lastWidth=w;
        lastHeight=h;
        Object.assign(hit.style, {
          width: Math.max(44,size*0.136)+"px", height: Math.max(44,size*0.24)+"px",
          left: midX-size*0.172+"px", top: midY-size*0.036+"px"
        });
      }
    }
    u.phone.value = Number(small);
    u.frame.value.set(2*size/w,2*size/h,2*midX/w-1,1-2*midY/h);
    u.time.value = quiet ? 0 : t;
    const drift = u.drift.value;
    if (quiet) drift.set(0,0);
    else {
      drift.x += 0.075*(px*0.047+0.012*Math.sin(t*0.68)-drift.x);
      drift.y += 0.075*(py*0.032+0.007*Math.sin(t*0.92)-drift.y);
    }
    surface.poseGuide(u.time.value,drift.x*20,drift.y*20);
  }};
};
