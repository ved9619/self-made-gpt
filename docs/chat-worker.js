let generator, TextStreamer;
async function load() {
  const lib = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js');
  lib.env.allowLocalModels = false;
  lib.env.backends.onnx.wasm.numThreads = 1;
  TextStreamer = lib.TextStreamer;
  let last = -1;
  generator = await lib.pipeline('text-generation','HuggingFaceTB/SmolLM2-360M-Instruct',{
    device:'wasm', dtype:'q8',
    progress_callback(p) {
      if (p.status !== 'progress' || !p.file.endsWith('.onnx')) return;
      const percent = Math.floor(p.loaded / 364564671 * 100);
      if (percent !== last) postMessage({status:'Loading model · '+percent+'%'});
      last = percent;
    }
  });
}
self.onmessage = async ({data})=>{
  try {
    if (!generator) await load();
    postMessage({status:'Thinking…'});
    const streamer = new TextStreamer(generator.tokenizer,{
      skip_prompt:true, skip_special_tokens:true,
      callback_function:chunk=>postMessage({chunk})
    });
    await generator(data,{
      max_new_tokens:256, do_sample:false, repetition_penalty:1.08, streamer
    });
    postMessage({done:true});
  } catch (error) {
    console.error(error);
    postMessage({failed:true});
  }
};
