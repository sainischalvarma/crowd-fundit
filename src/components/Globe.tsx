import { useEffect, useRef, useState } from 'react';
import { Pause, Play, GraduationCap, Heart, Leaf } from 'lucide-react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import land from 'world-atlas/land-110m.json';

const rad = Math.PI / 180;
type Point = [number, number, number];
const xyz = (lng: number, lat: number): Point => [
  Math.cos(lat * rad) * Math.sin(lng * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lng * rad)
];
let dots: Point[] | undefined;

// Sample the geographic polygons once, then rotate only their 3D coordinates.
function landDots() {
  if (dots) return dots;
  const mask = document.createElement('canvas');
  mask.width = 1440;
  mask.height = 720;
  const ctx = mask.getContext('2d')!;
  const atlas = land as unknown as Topology<{land: GeometryCollection}>;
  for (const item of feature(atlas, atlas.objects.land).features) {
    const geometry = item.geometry;
    if (geometry.type !== 'MultiPolygon' && geometry.type !== 'Polygon') continue;
    for (const polygon of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) {
      ctx.beginPath();
      for (const ring of polygon) {
        ring.forEach(([x,y], i) => ctx[i ? 'lineTo' : 'moveTo']((180+x)*4,(90-y)*4));
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
  }
  const pixels = ctx.getImageData(0,0,1440,720).data;
  dots = [];
  for (let y = -80; y < 84; y += 1.18) {
    const step = 1.22 / Math.cos(y*rad);
    for (let x = -180; x < 180; x += step) {
      const pixel = Math.floor((90-y)*4)*1440 + Math.floor((x+180)*4);
      if (pixels[4*pixel+3] > 80) dots.push(xyz(x,y));
    }
  }
  return dots;
}

const hubs = [[-74,41],[-46,-23],[-1,51],[2,6],[36,-1],[77,23],[103,1],[117,40],[139,36],[18,-34],[55,25],[-17,15],[12,42],[29,41],[86,54],[-99,20],[151,-34]].map(([x,y])=>xyz(x,y));
const routes = [[0,2],[1,11],[2,5],[2,3],[3,4],[4,5],[5,6],[6,8],[9,10],[10,7],[11,12],[13,14],[15,1],[6,16],[7,0]];
export default function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);
  const angle = useRef(39);
  const [paused,setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext('2d');
    if (!c) return;
    const points = landDots();
    let id = 0, last = 0, drag: number | null = null, visible = true, time = 0;
    const tilt = 18 * rad, st = Math.sin(tilt), ct = Math.cos(tilt);
    const size = Math.min(1350, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)));
    canvas.width = canvas.height = size || 750;
    c.setTransform(canvas.width/600,0,0,canvas.height/600,canvas.width/2,canvas.height/2);
    const radius = 230;
    function draw(ctx: CanvasRenderingContext2D) {
      const a = angle.current*rad, ca = Math.cos(a), sa = Math.sin(a);
      const project = ([x,y,z]: Point): Point => {
        const depth = z*ca + x*sa;
        return [(x*ca - z*sa)*radius, (depth*st-y*ct)*radius, depth*ct+y*st];
      };
      const circle = (x:number,y:number,r:number) => {
        ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fill();
      };
      ctx.clearRect(-300,-300,600,600);
      const ocean = ctx.createRadialGradient(-90,-135,10,0,0,237);
      ocean.addColorStop(0,'#16ae8e'); ocean.addColorStop(.52,'#047767');
      ocean.addColorStop(.91,'#02453f'); ocean.addColorStop(1,'#058c73');
      ctx.fillStyle = ocean;
      circle(0,0,radius);
      ctx.save(); ctx.clip();
      ctx.lineWidth = .65; ctx.strokeStyle = 'rgba(178,255,229,.22)';
      ctx.beginPath();
      for (let i=-180;i<180;i+=15) {
        for (const parallel of [false,true]) {
          if (parallel && Math.abs(i)>=90) continue;
          let pen = false;
          for (let n=-180;n<=180;n+=4) {
            if (!parallel && Math.abs(n)>90) continue;
            const [x,y,z] = project(parallel ? xyz(n,i) : xyz(i,n));
            if (z>=0) ctx[pen ? 'lineTo':'moveTo'](x,y);
            pen=z>=0;
          }
        }
      }
      ctx.stroke();
      ctx.fillStyle = '#85f0bb';
      ctx.beginPath();
      for (const point of points) {
        const [x,y,z] = project(point);
        if (z<=0) continue;
        const r = .55+1.23*Math.sqrt(z);
        ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);
      }
      ctx.fill();
      const shade = ctx.createLinearGradient(-140,-210,120,215);
      shade.addColorStop(0,'#b7ffda55'); shade.addColorStop(.4,'#fff0'); shade.addColorStop(1,'#00152c99');
      ctx.fillStyle = shade; ctx.fillRect(-235,-235,470,470);
      ctx.restore();
      const pins = hubs.map(project);
      routes.forEach(([from,to],i)=>{
        const [x,y,z] = pins[from], [u,v,d] = pins[to];
        if (z<0 || d<0) return;
        const t = (time*.24 + i*.31)%1, s=1-t;
        const mx=(x+u)/2+(v-y)*.23, my=(y+v)/2-Math.hypot(x-u,y-v)*.42;
        ctx.lineWidth=1.25;ctx.strokeStyle='#e7fff3bb';ctx.beginPath();
        ctx.moveTo(x,y);ctx.quadraticCurveTo(mx,my,u,v);ctx.stroke();
        ctx.fillStyle='#fff9af';circle(s*s*x+2*t*s*mx+t*t*u,s*s*y+2*t*s*my+t*t*v,2.7);
      });
      for (const [x,y,z] of pins) {
        if (z<.04) continue;
        ctx.fillStyle='#fff6ae44';circle(x,y,11);
        ctx.fillStyle='#fff';circle(x,y,5);
        ctx.fillStyle='#ffb340';circle(x,y,3.4);
      }
    }
    const frame = (now:number) => {
      if (!visible || paused) return;
      if (now-last>=40) {
        const dt=Math.min(.08,(now-last)/1000);
        time+=dt;last=now;
        if (drag===null) angle.current+=dt*1.5;
        draw(c);
      }
      id=requestAnimationFrame(frame);
    };
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;cancelAnimationFrame(id);
      if (visible && !paused) id=requestAnimationFrame(frame);
    });
    observer.observe(canvas);
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX;};
    canvas.onpointermove=e=>{
      if (drag===null) return;
      angle.current-=(e.clientX-drag)*180/canvas.clientWidth;
      drag=e.clientX;draw(c);
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onkeydown=e=>{
      if (e.key==='ArrowLeft'||e.key==='ArrowRight') {
        e.preventDefault();angle.current+=e.key==='ArrowRight'?12:-12;draw(c);
      }
    };
    draw(c);
    return ()=>{observer.disconnect();cancelAnimationFrame(id);canvas.onpointerdown=canvas.onpointermove=canvas.onkeydown=canvas.onlostpointercapture=null;};
  },[paused]);
  return <div className="planet">
    <div className="orbit" aria-hidden="true"/><div className="orbit second" aria-hidden="true"/>
    <canvas ref={ref} tabIndex={0} role="img" aria-label="Illustration of global connections. Drag or use the left and right arrow keys to rotate." />
    <span className="cause-icon school"><GraduationCap /></span>
    <span className="cause-icon love"><Heart fill="currentColor" /></span>
    <span className="cause-icon green"><Leaf /></span>
    <button type="button" className="motion" onClick={()=>setPaused(!paused)} aria-label={paused?'Play globe animation':'Pause globe animation'}>
      {paused?<Play size={15}/>:<Pause size={15}/>}
    </button>
  </div>;
}
