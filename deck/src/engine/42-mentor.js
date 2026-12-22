// One live reaction at a time. Borrow a tiny square of the main canvas
// before the room draws. A new WebGL context per answer exhausts iOS.
let actor,canvas,mood,clock,elapsed;
function release(){
  actor?.dispose();
  actor=null;
  canvas=null;
}
function show(el,response){
  if(!el || !Deck.world.ok || !document.getElementById("shiftGuide")) return;
  release();
  el.querySelector(".reaction")?.remove();
  canvas=document.createElement("canvas");
  canvas.width=canvas.height=108;
  canvas.setAttribute("aria-hidden","true");
  mood=response;
  canvas.className="reaction "+response;
  el.prepend(canvas);
  clock=elapsed=0;
}
function frame(dt){
  if(!canvas) return;
  if(!canvas.isConnected || elapsed>2.6) return release();
  const pass=mood==="pass";
  if(!actor) {
    actor=Deck.nightSet.create(pass?5:0,null);
    actor.greet(mood);
  }
  clock+=dt;
  if(elapsed && clock<1/24) return;
  const gl=Deck.world.renderer,ratio=gl.getPixelRatio(),size=canvas.width/ratio;
  const width=size*(pass?1.56:1.93);
  const x=size*.5-width*(pass?.53:.617),y=size*.5-width*(pass?.293:.26);
  gl.setScissorTest(true);
  try{
    gl.setScissor(0,0,size,size);
    actor.frame(clock,{}, {x,y:innerHeight-size+y,width,height:width});
    canvas.getContext("2d").drawImage(gl.domElement,0,gl.domElement.height-108,108,108,0,0,108,108);
  }finally{
    gl.setScissorTest(false);
  }
  elapsed+=clock;
  clock=0;
}
Deck.mentor={show,frame};
