# Self Made GPT

[Chat](https://ved9619.github.io/self-made-gpt/) · [The Bard](https://ved9619.github.io/self-made-gpt/bard.html)

Chat runs the pretrained HuggingFaceTB/SmolLM2-360M-Instruct model in a
browser worker via Transformers.js. Sending the first message loads
approximately 365 MB of weights plus runtime files. Chat keeps up to six
recent exchanges in memory within a 4,200-character budget. New chat or
refresh clears the conversation. No inference server or API key is required.

## The Bard

A small character-level Transformer built from scratch in PyTorch, following
[Andrej Karpathy’s GPT lecture](https://www.youtube.com/watch?v=kCc8FmEb1nY)
and [companion repository](https://github.com/karpathy/ng-video-lecture).
It learns to continue text in the style of the training corpus. Expect
play-like dialogue and invented words. It has no instruction training.

## Run locally

From this directory with Python 3.12, set up a fresh checkout once.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
curl -fsSL https://raw.githubusercontent.com/karpathy/char-rnn/master/data/tinyshakespeare/input.txt -o input.txt
.venv/bin/python gpt.py train
```

With model.pt already present, go straight to generation.

```sh
.venv/bin/python gpt.py generate --prompt "ROMEO:" --length 300 --seed 7
.venv/bin/python -m unittest
```

Lower --temperature for more predictable text. Change --seed for a new sample.

## Train on your own writing

Save UTF-8 plain text as mine.txt. Use at least 650 characters and preferably
many pages. Training starts from random weights and replaces the selected
checkpoint. Keep a separate file for each experiment.

```sh
.venv/bin/python gpt.py train --data mine.txt --steps 3000 --checkpoint mine.pt
.venv/bin/python gpt.py generate --checkpoint mine.pt
```

## Follow the code

1. In train(), each distinct character gets an ID. The last 10% of the text
   is held out. Each input window has a target shifted one character ahead.
2. GPT adds character and position embeddings for up to 64 characters.
3. Each of three blocks uses four causal attention heads and a feed-forward
   network with residual connections. PyTorch handles the masked attention
   computation. The mask keeps future characters hidden.
4. AdamW updates the weights using cross-entropy. Lower validation loss
   means better predictions on sampled held-out windows.
5. generate() samples one character at a time using the latest 64 characters.

The CPU configuration uses 64 embedding dimensions and batches of 16.
Training texts, checkpoints and the virtual environment stay out of Git.

## Browser demo

GitHub Pages serves docs/. Run `.venv/bin/python export_web.py` to replace the
published weights with a compatible checkpoint before committing. Only export
models trained on text you intend to share publicly. The worker implements
the architecture above with the tanh approximation to GELU. Prompts stay
in the browser. Preview with `python3 -m http.server 8000 --directory docs`.
