// Draws the fine light trails once per layout. The travelling tips repaint 24 times a second.
// Runs in a worker where the browser allows it (see signal.ts), so keep this file free of DOM access.
type Surface = HTMLCanvasElement | OffscreenCanvas;
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Layout = { width: number; height: number; ratio: number };
export type Field = { layout(next: Layout): void; play(on: boolean): void };

export function createField(canvas: Surface, plate: Surface): Field | undefined {
  const ctx = canvas.getContext('2d') as Context | null;
  const base = plate.getContext('2d') as Context | null;
  if (!ctx || !base) return;
  let width = 0, height = 0, playing = false, frame = 0, last = 0, elapsed = 0;
  type Wire = { side: number; start: number; bend: number; end: number; speed: number; phase: number };
  let paths: Wire[] = [];

  function point(w: Wire, t: number) {
    const y = w.start * (1-t)**3 + w.bend * 3*t*(1-t)**2 + w.end*t*t*(3-2*t);
    return [width/2 + w.side * width * (.51 - .52*t), height*y];
  }
  function build(next: Layout) {
    ({ width, height } = next);
    if (!width || !height || !ctx || !base) return;
    const scale = Math.min(1.6, next.ratio, 2000 / width);
    plate.width = canvas.width = Math.round(width * scale);
    plate.height = canvas.height = Math.round(height * scale);
    base.scale(scale,scale);
    ctx.scale(scale,scale);
    let seed = 127;
    const rand = () => ((seed = Math.imul(48271, seed) >>> 0) / 4294967296);
    paths = [];
    base.globalCompositeOperation = 'lighter';
    for (const side of [-1,1]) {
      for (let j=0;j<3;j++) {
        for (let i=0;i<(width<700?48:82);i++) {
          const depth = (rand()-.5);
          const scatter = depth**3 * 4;
          const w = {
            side, start: [.24,.66,.55][j]+scatter*.36+side*.05,
            bend: [.76,.29,.64][j]+depth*.12,
            end: [.46,.69,.34][j]+scatter*.16,
            speed: rand()*.08+.04, phase: rand(),
          };
          if (i%6===0) paths.push(w);
          base.beginPath();
          for(let p=0; p<=100;p++) {
            const [x,y] = point(w,p/100);
            base.lineTo(x,y);
          }
          base.lineWidth = i%8===0 ? 3 : .5 + rand()*.55;
          base.strokeStyle = 'rgba(255,167,61,' + ((i%8===0 ? .012 : .11)*rand()) + ')';
          base.stroke();
          for (let k=0;k<12;k++) {
            const [x,y] = point(w,rand());
            const size = rand()**5*1.4+.4;
            base.fillStyle = 'rgba(255,206,132,' + (rand()*.55) + ')';
            base.fillRect(x,y + (rand()-.5)*height*.16,size,size);
          }
        }
      }
    }
    draw();
  }
  function draw() {
    if (!ctx) return;
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(plate,0,0,width,height);
    ctx.globalCompositeOperation = 'lighter';
    for(const wire of paths) {
      const t = (wire.phase+elapsed*wire.speed)%1;
      const [x,y] = point(wire,t);
      const tail = Math.max(0,t-.1);
      const gradient = ctx.createLinearGradient(point(wire,tail)[0],0,x,0);
      gradient.addColorStop(0,'#ffe1ab00');
      gradient.addColorStop(1,'#ffd99cb8');
      ctx.beginPath();
      for(let step=0;step<=10;step++) {
        const [u,v] = point(wire,tail+(t-tail)*step/10);
        ctx.lineTo(u,v);
      }
      ctx.strokeStyle = gradient;
      ctx.stroke();
      ctx.fillStyle = '#ffdeb1';
      ctx.fillRect(x-1,y-1,2,2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function tick(now: number) {
    if (now-last>=40) {
      elapsed += Math.min(now-last,60)/1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  return {
    layout: build,
    play(on) {
      if (on === playing) return;
      playing = on;
      cancelAnimationFrame(frame);
      if (on) frame = requestAnimationFrame(tick);
    },
  };
}
