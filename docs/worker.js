const weights = {};
let chars;

function load(meta, buffer) {
  chars = meta.chars;
  let offset = 0;
  for (const [name, shape] of Object.entries(meta.shapes)) {
    const size = shape.reduce((a,b) => a*b);
    weights[name] = new Float32Array(buffer, offset, size);
    offset += size*4;
  }
  if (offset !== buffer.byteLength) throw Error("Incomplete model");
}

function linear(name, x) {
  const w = weights[name+'.weight'], b = weights[name+'.bias'];
  const y = new Float32Array(w.length/x.length);
  for (let i=0,k=0; i<y.length; i++) {
    let s = b ? b[i] : 0;
    for (let j=0; j<x.length; j++) s += w[k++]*x[j];
    y[i] = s;
  }
  return y;
}

function norm(name,x) {
  const mean = x.reduce((a,b)=>a+b,0)/64;
  const sd = Math.sqrt(x.reduce((a,b)=>a+(b-mean)**2,0)/64+1e-5);
  return x.map((v,i)=>(v-mean)/sd*weights[name+'.weight'][i]+weights[name+'.bias'][i]);
}

function softmax(a) {
  const peak = Math.max(...a);
  let total = 0;
  for (let i=0;i<a.length;i++) total += a[i] = Math.exp(a[i]-peak);
  return a.map(v=>v/total);
}

// Each row attends only to earlier rows and itself, in four groups of 16.
function attention(rows,t) {
  const result = new Float32Array(64);
  for (let h=0;h<64;h+=16) {
    const scores = [];
    for (let j=0;j<=t;j++) {
      let dot = 0;
      for (let i=h;i<h+16;i++) dot += rows[t][i]*rows[j][64+i];
      scores.push(dot/4);
    }
    const probs = softmax(scores);
    for (let j=0;j<=t;j++)
      for (let i=h;i<h+16;i++) result[i] += probs[j]*rows[j][128+i];
  }
  return result;
}

function logits(text) {
  let xs = [...text.slice(-64)].map((ch,t)=>{
    const start = chars.indexOf(ch)*64;
    return weights['token.weight'].slice(start,start+64)
      .map((v,i)=>v+weights['position.weight'][64*t+i]);
  });
  for (let layer=0;layer<3;layer++) {
    const p = 'decoder.'+layer+'.';
    const rows = xs.map(x=>linear(p+'qkv',norm(p+'norm1',x)));
    // Only the final position feeds the output classifier.
    if (layer===2) xs = xs.slice(-1);
    xs = xs.map((x,t)=>{
      const a = linear(p+'project.0',attention(rows,layer===2 ? rows.length-1 : t));
      const y = x.map((v,i)=>v+a[i]);
      const hidden = linear(p+'mlp.1',norm(p+'mlp.0',y));
      const out = linear(p+'mlp.3',hidden.map(v=>0.5*v*(1+Math.tanh(0.79788456*(v+0.044715*v**3)))));
      return y.map((v,i)=>v+out[i]);
    });
  }
  return linear('decoder.4',norm('decoder.3',xs[0]));
}

if (typeof self !== 'undefined') {
  Promise.all([fetch('model.json').then(r=>r.json()),fetch('model.bin').then(r=>r.arrayBuffer())])
    .then(args=>{ load(...args); postMessage({chars}); })
    .catch(()=>postMessage({error:true}));
  self.onmessage = ({data:{text,temp,count}})=>{
    for (let i=0;i<count;i++) {
      const probs = softmax(logits(text).map(v=>v/temp));
      let r = Math.random(), j = 0;
      while (j<chars.length-1 && (r-=probs[j])>0) j++;
      text += chars[j];
      postMessage({token:chars[j]});
    }
    postMessage({done:true});
  };
}
