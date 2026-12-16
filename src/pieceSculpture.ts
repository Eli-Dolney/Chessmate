import * as T from 'three';
import type {PieceSymbol} from 'chess.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {PieceStyle} from './appearance';

type Profile = [radius:number, height:number][];
type Layer = 'body'|'inlay'|'carving';
export type Sculpture = Partial<Record<Layer,T.BufferGeometry>>;

// Model units are one square. Combine the small turned and carved parts by
// finish so that a complete figure takes at most three draw calls.
export function sculpt(type:PieceSymbol,style:PieceStyle):Sculpture {
 const angular=style==='future', cut=angular||style==='crystal';
 const cosmic=style==='galaxy',carved=style==='wood',electric=style==='neon';
 const jewel=style==='crystal',gold=style==='gilded',metal=style==='metal';
 const china=style==='porcelain',ice=style==='frosted';
 const sides=angular?8:cut?12:32;
 const parts:Record<Layer,T.BufferGeometry[]>={body:[],inlay:[],carving:[]};
 function add(shape:T.BufferGeometry,layer:Layer='body'){
  parts[layer].push(shape);
  return shape;
 }
 function turn(profile:Profile,layer:Layer='body',segments=sides){
  return add(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments),layer);
 }
 function bead(r:number,x:number,y:number,z:number,layer:Layer='body',segments=cut?10:18){
  return add(new T.SphereGeometry(r,segments,Math.max(6,Math.ceil(segments*.65))).translate(x,y,z),layer);
 }
 function line(points:number[][],radius:number,layer:Layer='carving'){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
  add(new T.TubeGeometry(curve,12,radius,6,false),layer);
 }
 function band(r:number,h:number,width=.022){
  turn([[r-.012,h-width],[r,h-width*.48],[r,h+width*.48],[r-.012,h+width]],'inlay');
 }
 function orbit(r:number,h:number,tilt=0,width=.016,rotation=0){
  add(new T.TorusGeometry(r,width,6,32).rotateX(Math.PI/2).rotateZ(tilt).rotateY(rotation).translate(0,h,0),'inlay');
 }
 function jewels(count:number,r:number,h:number,size:number){
  for(let i=0;i<count;i++){
   const a=i*2*Math.PI/count;
   bead(size,r*Math.cos(a),h,r*Math.sin(a),'inlay',8);
  }
 }
 function spike(x:number,y:number,z:number,depth:number,height:number,angle:number){
  add(new T.ConeGeometry(depth,height,cut?4:8).rotateZ(-.22).rotateY(-angle).translate(x,y,z),'inlay');
 }
 const radius={p:.297,n:.345,b:.339,r:.36,q:.365,k:.378}[type]+(carved?.024:0);
 const foot:Profile=cosmic
  ?[[0,0],[radius-.087,0],[radius-.026,.036],[radius,.082],[radius-.019,.118],[radius-.099,.16],[radius-.155,.237]]
  :carved
  ?[[0,0],[radius-.048,0],[radius-.011,.017],[radius,.044],[radius,.083],[radius-.013,.108],
    [radius-.045,.119],[radius-.052,.142],[radius-.028,.151],[radius-.025,.171],[radius-.047,.205],[radius-.073,.237]]
  :electric||metal
  ?[[0,.001],[radius-.019,.001],[radius,.028],[radius,.082],[radius-.071,.086],[radius-.071,.139],
    [radius-.016,.144],[radius-.016,.182],[radius-.099,.192],[radius-.099,.237]]
  :jewel
  ?[[0,0],[radius-.055,0],[radius,.079],[radius-.06,.128],[radius-.023,.17],[radius-.111,.237]]
  :china||ice
  ?[[0,0],[radius-.055,0],[radius-.02,.016],[radius,.062],[radius-.009,.124],[radius-.054,.185],[radius-.113,.237]]
  :angular
  ?[[0,0],[radius-.035,0],[radius,.04],[radius,.095],[radius-.052,.14],[radius-.052,.189],[radius-.098,.237]]
  :[[0,0],[radius-.035,0],[radius-.008,.016],[radius,.045],[radius,.071],[radius-.012,.088],
    [radius-.033,.098],[radius-.033,.121],[radius-.012,.136],[radius-.017,.163],
    [radius-.045,.194],[radius-.09,.216],[radius-.098,.237]];
 if(cosmic){
  orbit(radius+.002,.079,0,.015);
  orbit(radius-.043,.154,0,.012);
 }else if(metal||electric){
  band(radius-.051,.113,.03);
  if(metal)jewels(10,radius-.012,.049,.018);
 }else if(jewel)band(radius-.004,.08,.019);
 else if(china||ice)band(radius-.005,.111,china?.023:.009);
 else if(carved)band(radius-.036,.13,.016);
 else band(angular?radius-.04:radius-.024,.11,angular?.028:.017);
 const royal=type==='q'||type==='k';
 if(type==='p'||type==='b'||royal){
  const collar={p:.46,b:.695,q:.805,k:.86}[type];
  const lip=type==='p'?.18:royal?.226:.213;
  // Each family has its own section, from carved balusters to an open
  // clockwork cage. Keep the seating height common for interchangeable heads.
  const stem:Profile=cosmic
   ?[[.104,.285],[.061,collar-.117],[.067,collar-.09],[.139,collar-.047],[.154,collar-.026],[.124,collar],[0,collar]]
   :carved
   ?[[lip+.018,.255],[lip-.024,.279],[lip-.043,.305],[lip-.03,collar-.115],[lip+.005,collar-.091],
     [lip+.015,collar-.074],[lip+.007,collar-.062],[lip-.011,collar-.045],[lip+.025,collar-.027],[lip+.023,collar],[0,collar]]
   :china
   ?[[lip-.05,.285],[lip-.085,.333],[lip-.105,collar-.092],[lip-.053,collar-.056],
     [lip+.01,collar-.028],[lip+.023,collar],[0,collar]]
   :ice
   ?[[lip-.055,.32],[lip-.063,collar-.13],[lip-.029,collar-.044],[lip-.02,collar],[0,collar]]
   :metal
   ?[[lip-.042,.26],[lip-.042,.293],[lip-.096,.307],[lip-.096,collar-.069],[lip+.011,collar-.063],
     [lip+.011,collar-.011],[lip-.033,collar],[0,collar]]
   :electric
   ?[[0,.237]]
   :jewel
   ?[[lip-.066,.31],[lip-.023,collar-.112],[lip+.013,collar-.067],[lip-.042,collar],[0,collar]]
   :angular
   ?[[lip-.058,.3],[lip-.099,collar-.105],[lip,collar-.045],[lip,collar],[0,collar]]
   :[[lip-.025,.278],[lip-.067,.333],[lip-.085,collar-.11],[lip-.078,collar-.075],
     [lip-.028,collar-.047],[lip-.006,collar-.042],[lip+.004,collar-.019],
     [lip-.006,collar],[lip-.054,collar+.012],[0,collar+.012]];
  turn([...foot,...stem]);
  if(electric){
   turn([[0,collar-.047],[lip-.02,collar-.047],[lip,collar-.025],[lip,collar],[0,collar]]);
   for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.44;
    const bend=(r:number,h:number)=>[Math.cos(a)*r,h,Math.sin(a)*r];
    line([bend(lip-.037,.213),bend(.083,(collar+.195)*.5),bend(lip-.026,collar-.024)],.028,'inlay');
   }
   orbit(lip,collar-.018,0,.015);
  }else if(cosmic){
   orbit(.149,collar-.025,0,.017);
  }else if(gold){
   jewels(10,lip-.026,collar-.048,.033);
   if(royal||type==='b'){
    for(let i=0;i<10;i++){
     const a=i*Math.PI/5;
     const at=(r:number,h:number)=>[Math.cos(a)*r,h,Math.sin(a)*r];
     line([at(radius-.128,.245),at(lip-.065,.368),at(lip-.08,collar-.124),at(lip-.055,collar-.065)],.018,'inlay');
    }
   }
  }else if(ice||china)orbit(lip-(china?.004:.032),collar-.032,0,.014);
  else if(carved)band(lip+.01,collar-.072,.013);
  else if(metal)band(lip+.013,collar-.04,.013);
  else if(jewel)band(lip+.013,collar-.069,.014);
  else if(type!=='p'||angular)band(lip-.025,collar-.049,.015);
 }
 if(type==='p'){
  if(cosmic){
   bead(.17,0,.686,0,'body',24);
   orbit(.265,.686,.42,.021,.24);
   bead(.039,-.228,.579,.053,'inlay',10);
  }else if(angular)add(new T.OctahedronGeometry(.212).scale(1,1.08,1).translate(0,.713,0));
  else if(jewel)turn([[0,.445],[.12,.467],[.224,.64],[.224,.68],[.085,.797],[0,.815]]);
  else if(china)turn([[0,.448],[.134,.448],[.188,.522],[.19,.606],[.16,.694],[.098,.759],[0,.81]]);
  else if(ice)bead(.203,0,.606,0,'body',24);
  else if(carved){
   bead(.199,0,.622,0,'body',24);
   turn([[0,.8],[.075,.807],[.062,.839],[0,.864]],'inlay');
  }else{
   bead(.185,0,.62,0,'body',24);
   if(electric||metal)orbit(.184,.613,0,electric?.017:.011);
   if(gold)jewels(9,.119,.492,.021);
  }
 }
 if(type==='r'){
  // Six curved merlons follow the circuit of a hollow tower.
  const tower:Profile=cosmic||electric
   ?[[.155,.298],[.126,.528],[.156,.606],[.265,.649],[.275,.684]]
   :carved||gold
   ?[[.272,.266],[.24,.362],[.234,.529],[.263,.567],[.27,.601],[.245,.626],[.302,.689]]
   :cut||metal
   ?[[.241,.261],[.188,.563],[.271,.612],[.271,.679]]
   :[[.237,.28],[.212,.47],[.214,.57],[.233,.59],[.243,.623],[.277,.659]];
  turn([...foot,...tower,[.303,.696],[.304,.781],[.291,.795],[.183,.795],[.17,.774],[.17,.723],[0,.723]]);
  if(cosmic){
   orbit(.307,.552,.29,.019,.3);
   bead(.087,0,.844,0,'inlay',14);
  }else if(electric||metal||angular){
   band(.276,.646,.025);
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    line([[.252*Math.cos(a),.216,.252*Math.sin(a)],[.216*Math.cos(a),.445,.216*Math.sin(a)],
     [.252*Math.cos(a),.635,.252*Math.sin(a)]],.017,'inlay');
   }
  }else band(carved||gold?.27:.245,carved||gold?.592:.619);
  add(new T.CircleGeometry(.17,24).rotateX(-Math.PI/2).translate(0,.726,0),'carving');
  const count=cosmic||angular?4:gold||china?8:6;
  const span=(Math.PI*2/count)*(carved?.69:.6);
  for(let i=0;i<count;i++){
   const a=i*Math.PI*2/count-span/2;
   const merlon=new T.Shape();
   merlon.absarc(0,0,.293,a,a+span,false);
   merlon.absarc(0,0,.197,a+span,a,true);
   merlon.closePath();
   add(new T.ExtrudeGeometry(merlon,{depth:cosmic||angular?.211:carved?.121:.136,steps:1,curveSegments:3,
    bevelEnabled:true,bevelSize:.009,bevelThickness:.011,bevelSegments:1})
    .rotateX(-Math.PI/2).translate(0,.795,0));
  }
 }
 if(type==='b'){
  // The mitre narrows to a finial. Follow its varying radius on both faces
  // so the incised line meets the curved surface all the way to its edge.
  const cap:Profile=angular||jewel
   ?[[0,.677],[.106,.686],[.202,.817],[.21,.895],[.031,1.145],[0,1.196]]
   :carved||china
   ?[[0,.68],[.169,.697],[.209,.759],[.216,.862],[.185,.948],[.107,1.014],[.058,1.097],[0,1.116]]
   :cosmic
   ?[[0,.725],[.136,.756],[.166,.84],[.158,.927],[.117,.992],[.042,1.117],[0,1.215]]
   :[[0,.68],[.115,.69],[.171,.755],[.197,.831],[.187,.911],[.151,.993],
   [.096,1.065],[.039,1.123],[0,1.135]];
  turn(cap);
  for(const sign of [-1,1]){
   const points:number[][]=[];
   for(let i=0;i<=14;i++){
    const t=i/14,y=.804+.226*t,x=-.095+.18*t;
    const k=cap.findIndex(([,h])=>h>=y);
    const [r0,h0]=cap[k-1],[r1,h1]=cap[k],r=T.MathUtils.lerp(r0,r1,(y-h0)/(h1-h0));
    points.push([x,y,sign*Math.sqrt(Math.max(.0001,r*r-x*x))]);
   }
   line(points,cut?.021:.018);
  }
  if(cosmic)orbit(.273,.914,.63,.018,.48);
  else if(electric)orbit(.223,.843,-.36,.018);
  else if(angular||jewel)orbit(.21,.889,0,.014);
  else bead(carved?.071:.052,0,carved||china?1.105:1.143,0,'inlay',12);
 }
 if(type==='k'){
  if(cosmic){
   bead(.167,0,1.057,0,'body',24);
   orbit(.274,1.057,.35,.019,.18);
   orbit(.277,1.057,-.35,.019,-.18);
  }else if(angular||jewel){
   turn([[0,.841],[.123,.845],[.272,1.056],[.161,1.168],[.084,1.217],[0,1.217]]);
   band(.272,1.057,.018);
  }else if(carved||gold){
   turn([[0,.837],[.153,.844],[.185,.89],[.197,.942],[.267,.989],[.277,1.033],
    [.234,1.065],[.211,1.11],[.164,1.159],[.092,1.188],[.078,1.219],[0,1.219]]);
   band(.276,1.014,.017);
   if(gold)jewels(12,.226,1.084,.031);
  }else{
   turn([[0,.834],[.154,.841],[.165,.913],[.236,1.024],[.248,1.08],[.235,1.12],
    [.196,1.148],[.115,1.171],[.084,1.188],[.078,1.222],[0,1.222]]);
   band(.246,1.106,.02);
  }
  const cross=new T.Shape();
  cross.moveTo(-.05,0);
  for(const [x,y] of [[.05,0],[.043,.128],[.158,.115],[.158,.206],[.043,.194],
   [.055,.31],[-.055,.31],[-.043,.194],[-.158,.206],[-.158,.115],[-.043,.128]])cross.lineTo(x,y);
  cross.closePath();
  add(new T.ExtrudeGeometry(cross,{depth:.079,bevelEnabled:true,bevelSize:.012,bevelThickness:.013,
   bevelSegments:cut?1:3,steps:1}).translate(0,1.20,-.0395),cosmic||electric||gold?'inlay':'body');
 }
 if(type==='q'){
  turn([[0,.78],[.127,.81],[.175,.864],[.19,.914],[.174,.938],[.107,.949],[0,.949]]);
  band(.195,.915,.018);
  if(cosmic||cut||electric){
   const count=cosmic?7:angular?5:8;
   for(let i=0;i<count;i++){
    const angle=i*Math.PI*2/count;
    spike(.208*Math.cos(angle),1.065,.208*Math.sin(angle),cosmic?.056:.086,cosmic?.364:.34,angle);
   }
   if(cosmic)orbit(.295,1.055,.15,.014);
   if(jewel||angular)add(new T.OctahedronGeometry(.154).scale(1,1.57,1).translate(0,1.105,0));
   else bead(.126,0,1.123,0,'body',22);
  }else{
  // A continuous scalloped circlet with raised tips and an inner velvet cap.
  const crown=new T.LatheGeometry([[.158,.922],[.189,.923],[.229,1.068],[.202,1.061],[.158,.922]]
   .map(([x,y])=>new T.Vector2(x,y)),48);
  const p=crown.getAttribute('position');
  for(let i=0;i<p.count;i++){
   if(p.getY(i)<1)continue;
   const theta=Math.atan2(p.getX(i),p.getZ(i));
   const rise=Math.pow((1+Math.cos(theta*8))/2,1.6);
   p.setXYZ(i,p.getX(i)*(1+.13*rise),p.getY(i)+.125*rise,p.getZ(i)*(1+.13*rise));
  }
  crown.computeVertexNormals();
  add(crown);
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   bead(.038,.243*Math.sin(a),1.202,.243*Math.cos(a),'inlay',10);
  }
  bead(.153,0,1.01,0);
  bead(carved?.095:.073,0,1.192,0,'inlay',14);
  if(gold)jewels(12,.215,1.038,.031);
  }
 }
 if(type==='n'){
  turn([...foot,[.254,.254],[.262,.28],[.238,.298],[0,.298]]);
  // Horizontal elliptical sections carve the arched neck, jaw, nose and
  // forehead as one volume. The snout faces +X before the army is oriented.
  const sections=[
   [.266,-.242,.219,.209],[.305,-.248,.2,.199],[.389,-.26,.104,.181],
   [.482,-.269,.061,.158],[.574,-.265,.07,.142],[.656,-.25,.108,.147],
   [.725,-.228,.168,.161],[.794,-.188,.202,.161],[.859,-.133,.18,.142],
   [.92,-.063,.126,.115],[.956,.012,.076,.061],[.964,.039,.04,.001]
  ];
  if(cosmic){
   orbit(.307,.469,.44,.015,.09);
   add(new T.ConeGeometry(.062,.28,8).rotateZ(-.58).translate(.192,1.005,0),'inlay');
   for(let i=0;i<4;i++){
    add(new T.ConeGeometry(.072,.21,6).rotateZ(1.04).translate(-.316+i*.026,.555+i*.097,0),'inlay');
   }
  }
  if(carved||gold||angular||electric){
   for(let i=0;i<5;i++){
    const h=.447+i*.084,x=-.262+Math.pow(i/4,2)*.092;
    add(new T.ConeGeometry(.061,angular||electric?.219:.139,6).rotateZ(.96).translate(x,h,0),carved?'body':'inlay');
   }
  }
  const count=cut?10:24;
  const neck=new T.LatheGeometry(sections.map(([y])=>new T.Vector2(1,y)),count);
  const pos=neck.getAttribute('position');
  for(let i=0;i<pos.count;i++){
   const [y,min,max,depth]=sections[i%sections.length];
   pos.setXYZ(i,(max+min)/2+pos.getX(i)*(max-min)/2,y,pos.getZ(i)*depth*(carved?1.12:1));
  }
  neck.computeVertexNormals();
  add(neck);
  add(new T.SphereGeometry(1,cut?12:20,12).scale(.218,.096,.113).rotateZ(-.59).translate(.218,.775,0));
  add(new T.SphereGeometry(1,cut?12:20,12).scale(.092,.085,.119).rotateZ(-.35).translate(.329,.683,0));
  // A fluted crest and tapered ears leave a recognizable profile from above.
  const mane=new T.Shape();
  mane.moveTo(-.22,.299);mane.lineTo(-.305,.344);
  mane.bezierCurveTo(-.349,.6,-.269,.908,-.056,.957);
  mane.lineTo(.021,.954);mane.bezierCurveTo(-.135,.83,-.227,.72,-.22,.299);
  add(new T.ExtrudeGeometry(mane,{depth:.088,bevelEnabled:true,bevelSize:.011,
   bevelThickness:.017,bevelSegments:2,curveSegments:8}).translate(0,0,-.044),'inlay');
  for(const s of [-1,1]){
   const ear=new T.ConeGeometry(.062,.2,cut?5:10).scale(1,1,.67);
   add(ear.rotateZ(.19).rotateX(.23*s).translate(.004,.976,.073*s));
   bead(.023,.128,.847,.127*s,'carving',10);
   bead(.016,.359,.69,.111*s,'carving',8);
   line([[.385,.65,.072*s],[.325,.645,.103*s],[.271,.674,.108*s]],.008);
   line([[-.195,.367,.133*s],[-.17,.517,.127*s],[-.115,.694,.156*s],[-.036,.844,.143*s]],.011,'inlay');
  }
 }
 const result:Sculpture={};
 for(const layer of Object.keys(parts) as Layer[]){
  const shapes=parts[layer];
  if(!shapes.length)continue;
  // Extrusions have no index. Add a sequential one so the turned parts can
  // retain shared vertices (and their smooth normals) in the merged mesh.
  for(const shape of shapes)if(!shape.index)shape.setIndex(Array.from({length:shape.getAttribute('position').count},(_,i)=>i));
  result[layer]=mergeGeometries(shapes);
  shapes.forEach(shape=>shape.dispose());
 }
 return result;
}
