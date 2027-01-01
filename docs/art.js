// A stippled sun above a field of engraved waves.
{
 const c=document.querySelector('canvas').getContext('2d');
 let seed=17;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 const circle=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2)};
 for(let i=0;i<240;i++){
   c.fillStyle='rgba(255,219,186,'+rand()+')';
   circle(300+rand()*1100,rand()*540,rand()*2);c.fill();
 }
 c.strokeStyle='#efa48263';
 for(const r of [192,204,278]){circle(905,292,r);c.stroke()}
 const sun=c.createLinearGradient(0,115,0,453);
 sun.addColorStop(0,'#ffe1ae');sun.addColorStop(.65,'#ff966e');sun.addColorStop(1,'#993d61');
 circle(905,292,167);c.fillStyle=sun;c.fill();
 c.save();c.clip();
 c.fillStyle='#571d4033';
 for(let i=0;i<38000;i++) c.fillRect(738+rand()*334,125+rand()*334,1.6,1.6);
 c.restore();
 for(const [x,y,r] of [[580,212,25],[1120,103,16],[1220,279,34],[754,88,11],[460,300,12]]){
   c.fillStyle='#ffd4a7';c.beginPath();c.moveTo(x,y-r*1.5);
   for(let i=0;i<4;i++){c.quadraticCurveTo(x,y,x+[r,0,-r,0][i],y+[0,1.5*r,0,-1.5*r][i])}
   c.fill();
 }
 for(let j=0;j<85;j++){
   c.beginPath();
   for(let x=0;x<=1400;x+=4){
     const y=397+j*3.7+48*Math.sin(x/138+j*.051)+28*Math.sin(x/76-j*.047)+10*Math.sin(x/43+j*.025);
     c.lineTo(x,y);
   }
   c.strokeStyle=j%4?'#db807d':'#ffd1a1';c.lineWidth=1.5;c.stroke();
   c.lineTo(1400,800);c.lineTo(0,800);c.fillStyle='#1b1525';c.fill();
 }
 const fade=c.createLinearGradient(0,0,1400,0);
 fade.addColorStop(0,'transparent');fade.addColorStop(.36,'black');fade.addColorStop(.87,'black');fade.addColorStop(1,'transparent');
 c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,1400,580);
}
