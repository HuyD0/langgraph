// Small, hand-built 3D models. Each vertex is [east, height, depth]. The same perspective
// camera projects the roof tiles, lamps, cables and lights. No network or GPU dependency.
function landmarkMesh(city, paint) {
  const faces = [];
  const ring = (r, h, count = 12, x = 0, z = 0, angle = 0) => Array.from({length: count}, (_, i) => {
    const a = i * 2 * Math.PI / count + angle;
    return [x + r * Math.sin(a), h, z + r * Math.cos(a)];
  });
  const face = (points, color, width = 0, glow = false) => faces.push({ points, color: paint[color], width, glow });
  const line = (a, b, color, width = .014, glow = false) => face([a,b], color, width, glow);
  const shell = (a, b, colors) => {
    a.forEach((p,i) => {
      const j = (i+1) % a.length;
      face([p, a[j], b[j], b[i]], colors[i % colors.length]);
    });
  };
  function tier(r, h, top, y, colors, n = 12, x = 0, z = 0) {
    const a = ring(r, h, n, x, z), b = ring(top, y, n, x, z);
    shell(a,b,colors);
    face(b, colors[0]);
  }
  function band(r, h, color, n = 12, x = 0, z = 0) {
    const pts = ring(r, h, n, x, z);
    pts.forEach((p,i) => line(p,pts[(i+1)%n],color,.014,true));
  }
  const stone = ["slate","shadow","ink","slate","roof","steel","stone","shadow"];
  const red = ["lacquer","scarlet","lacquer","ink","lacquer","flare","scarlet","lacquer"];
  const neon = city === "t" ? "teal" : city === 1 || city === 3 ? "violet" : "rim";
  // Cut stone plinth with a fine illuminated seal around the edge.
  tier(1.09, -.16, 1.14, -.01, stone, 24);
  tier(1.13, 0, 1.06, .06, ["shadow","slate","stone"], 24);
  band(1.14, -.04, neon, 24);
  band(.96,.071,neon,24);
  for (const f of faces) f.base = true;
  function lantern(x,y,z,r) {
    const n = 10, lamp = ["flare","scarlet","lacquer","scarlet","flare","scarlet","flare","lamp","flare","gold"];
    for (const sign of [-1,1]) {
      tier(r, y, .79*r, y+sign*r*.95, lamp, n,x,z);
      tier(.65*r,y+sign*r,.64*r,y+sign*r*1.23,["ink","shadow"],n,x,z);
    }
    for (let k=-2;k<=2;k++) {
      const pts = ring(r*(1-Math.abs(k)*.065),y+k*r*.32,n,x,z);
      pts.forEach((p,i) => line(p,pts[(i+1)%n],"lacquer",.009));
    }
    line([x,y-r*1.1,z],[x,y-r*1.68,z],"flare",.025);
    line([x-r*.2,y-r*.46,z+r],[x-r*.2,y+r*.45,z+r],"lamp",.035,true);
  }
  function arch(h, span, z) {
    for (const sign of [-1,1]) {
      const x = sign * span;
      tier(.087, .06, .074, h, red, 8,x,z);
      tier(.116, .06, .116, .32, stone, 8,x,z);
      band(.094,.34,"gold",8,x,z);
      line([x,h-.36,z],[x,h-.65,z],"gold",.012);
      lantern(x*.86,h-.73,z+.12,.125);
    }
    for (const [y,w,color] of [[h-.32,.081,"scarlet"],[h,.14,"lacquer"],[h+.07,.084,"ink"],[h+.122,.014,"gold"]]) {
      for (let j=-6;j<6;j++) {
        const pt=k=>[k*span*.245,y+(y > h-.3 ? Math.pow(k/6,4)*.12 : 0),z];
        line(pt(j),pt(j+1),color,w);
      }
    }
    face([[-.1,h,z+.07],[.1,h,z+.07],[.083,h-.34,z+.07],[-.083,h-.34,z+.07]],"ink");
    line([0,h-.09,z+.08],[0,h-.25,z+.08],"lamp",.035,true);
  }
  switch(city) {
    case 0: // Sapporo. Four splayed legs, a lit observation level and a broadcast mast.
    case 4: { // Kobe. A twisted red lattice, narrow at the waist.
      const port = city === 4, n = port ? 14 : 4, count = port ? 8 : 5;
      const level = k => {
        const f = k/count;
        return ring(port ? Math.hypot(.205, (f-.52)*.96) : .15+.61*(1-f)**2, .08+f*1.74, n,0,0,.72+f*(port ? 1.1 : 0));
      };
      for (let i=0;i<count;i++) {
        const a=level(i), b=level(i+1);
        for (let k=0;k<n;k++) {
          const j=(k+1)%n;
          line(a[k],b[k],"scarlet",port ? .022 : .055);
          line(a[k],b[j],"flare",.016);
          line(a[j],b[k],"lacquer",.021);
          line(b[k],b[j],i%2 ? "gold" : "scarlet");
        }
      }
      const r=port ? .52 : .4;
      tier(r*.8,1.68,r,1.79,stone);
      tier(r,1.79,r,1.98,["gold","lamp","flare","lamp"],16);
      tier(r+.04,1.98,r,2.065,stone,16);
      band(r,1.975,"lamp",16);
      if (port) {
        tier(.45,2.06,.31,2.17,red);
        band(.29,2.175,"scarlet");
      } else {
        tier(.15,2.05,.02,2.56,red,6);
        line([0,2.56,0],[0,2.62,0],"scarlet",.04,true);
        band(.33,.73,"rim",4);
      }
      break;
    }
    case 1: // Tokyo. Two rows of festival lanterns hanging from sagging wires.
      for (const z of [-.35,.36]) {
        const y = z < 0 ? 2.11 : 1.59;
        for (const x of [-.83,.83]) {
          tier(.058,.07,.046,y+.14,stone,8,x,z);
          band(.065,y+.14,"violet",8,x,z);
        }
        const cable = x=>[x,y+.37*(x*x-.69),z];
        for (let k=-6;k<6;k++) line(cable(k*.14),cable((k+1)*.14),"ink",.026);
        for (let k=-1;k<=1;k++) {
          const [x,h] = cable(k*.54);
          line([x,h,z],[x,h-.16,z],"ink");
          lantern(x,h-.325,z,.177);
        }
      }
      for (const x of [-.54,0,.54]) line([x,.085,.4],[x,.085,.78],"flare",.023,true);
      break;
    case 2:
      arch(1.64,.55,-.53); arch(1.97,.72,.4);
      break;
    case 3: // Osaka. A circular subway bore over the tracks.
    case "t": { // Akihabara. A cable-lined octagonal passage into the platform.
      const train = city === 3, n=train ? 24 : 8;
      for (let k=0;k<4;k++) {
        const portal = (i,r) => {
          const a=(i+.5)*2*Math.PI/n;
          return [Math.cos(a)*r,1.04+Math.sin(a)*r, -.55+k*.345];
        };
        for (let i=0;i<n;i++) {
          const a=portal(i,.88), b=portal(i+1,.88);
          line(a,b,"ink",.143);
          line(portal(i,.95),portal(i+1,.95),"steel",.021);
          line(portal(i,.82),portal(i+1,.82),neon,.028,true);
          if (k) line(a,[a[0],a[1],a[2]-.345],"roof",.06);
        }
      }
      for (const x of [-.33,.33]) {
        line([x,.135,-.93],[x,.135,.93],"steel",.062);
        line([x,.17,-.93],[x,.17,.93],neon,.01,true);
      }
      break;
    }
    case 5: // Kyoto. Five flared, tiled eaves around an illuminated core.
      for (let k=0;k<5;k++) {
        const r=.9-k*.094, h=.085+k*.382;
        tier(r*.59,h,r*.59,h+.21,red,8);
        band(r*.605,h+.134,"lamp",8);
        const eave = ring(r,h+.18,12).map(([x,y,z],i)=>[x,y+(i%3===0 ? .099 : 0),z]);
        const crown = ring(r*.35,h+.417,12);
        shell(eave,crown,stone);
        eave.forEach((p,i)=>{
          line(p,eave[(i+1)%12],"gold",.027);
          line(p,crown[i],"steel",.011);
        });
      }
      line([0,1.93,0],[0,2.56,0],"gold",.037);
      for(let k=0;k<6;k++) tier(.13-k*.014,2+k*.074,.04,2.045+k*.074,["gold","lamp"],6);
      break;
  }
  return faces;
}

// Rotate model-space vertices about the vertical axis and pitch the eye down toward the base.
function tourProject([x,y,z], camera) {
  const side = camera.cos*x - camera.sin*z, front = camera.sin*x + camera.cos*z;
  const dy = y-1.1, depth = camera.tilt*dy + camera.level*front;
  const scale = camera.unit * 6 / (6-depth);
  return [camera.x + side*scale, camera.y + (camera.tilt*front-camera.level*dy)*scale, depth, scale];
}

function tourDraw(canvas, faces, yaw, pitch, zoom, inline = false) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const w=canvas.width, h=canvas.height;
  const narrow=w/h<2.2;
  const camera = { x:w*(inline ? .5 : .265), y:h*(inline ? .53 : narrow ? .456 : .49),
    unit: Math.min(h*(inline ? .29 : narrow ? .233 : .255),w*(inline ? .28 : .154))*zoom,
    cos:Math.cos(yaw), sin:Math.sin(yaw), tilt:Math.sin(pitch), level:Math.cos(pitch) };
  g.clearRect(0,0,w,h);
  const stack = faces.map(({points, ...style}) => {
    const pts = points.map(p=>tourProject(p,camera));
    return { ...style, pts, depth:pts.reduce((sum,p)=>sum+p[2],0)/pts.length };
  });
  // The tiny building always stands above the plinth, including its far feet.
  stack.sort((a,b)=>Number(!!b.base)-Number(!!a.base) || a.depth-b.depth);
  g.lineJoin = g.lineCap = "round";
  for (const {pts,color,width,glow} of stack) {
    g.beginPath();
    pts.forEach(([x,y],i)=>i ? g.lineTo(x,y) : g.moveTo(x,y));
    g.strokeStyle = g.fillStyle = color;
    if (width) {
      if (glow) { g.shadowBlur = h*.018; g.shadowColor = color; }
      g.lineWidth=Math.max(1,width*pts[0][3]); g.stroke();
      if (glow) g.shadowBlur=0;
    } else {
      g.closePath(); g.fill(); g.lineWidth=.65; g.stroke();
    }
  }
}
