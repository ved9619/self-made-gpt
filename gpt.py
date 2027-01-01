"""A character-level decoder trained to predict the next character."""
import argparse
from pathlib import Path

import torch
from torch import nn
from torch.nn import functional as F


class Block(nn.Module):
    def __init__(self, width, heads):
        super().__init__()
        self.heads = heads
        self.norm1 = nn.LayerNorm(width)
        self.qkv = nn.Linear(width, 3 * width, bias=False)
        self.project = nn.Sequential(nn.Linear(width, width), nn.Dropout(0.1))
        self.mlp = nn.Sequential(
            nn.LayerNorm(width), nn.Linear(width, 4 * width), nn.GELU(),
            nn.Linear(4 * width, width), nn.Dropout(0.1)
        )

    def forward(self, x):
        b, t, c = x.shape
        # Split each token into independent attention heads.
        q, k, v = self.qkv(self.norm1(x)).view(
            b, t, 3, self.heads, c // self.heads
        ).permute(2, 0, 3, 1, 4)
        attention = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.project(attention.transpose(1, 2).reshape(b, t, c))
        return x + self.mlp(x)


class GPT(nn.Module):
    def __init__(self, vocab, context=64, width=64, heads=4, layers=3):
        super().__init__()
        self.context = context
        self.token = nn.Embedding(vocab, width)
        self.position = nn.Embedding(context, width)
        self.decoder = nn.Sequential(
            *(Block(width, heads) for _ in range(layers)),
            nn.LayerNorm(width), nn.Linear(width, vocab)
        )

    def forward(self, ids):
        positions = torch.arange(ids.size(1), device=ids.device)
        return self.decoder(self.token(ids) + self.position(positions))


def train(args):
    text = Path(args.data).read_text(encoding="utf8")
    chars = sorted(set(text))
    index = {ch: i for i, ch in enumerate(chars)}
    ids = torch.tensor([index[ch] for ch in text], dtype=torch.long)
    split = int(len(ids) * 0.9)
    model = GPT(len(chars))
    if len(ids) - split <= model.context or len(chars) < 2:
        raise SystemExit("Use at least 650 characters with two distinct symbols.")
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.001)
    print(sum(p.numel() for p in model.parameters()), "parameters")

    def loss(data):
        starts = torch.randint(len(data) - model.context, (16,))
        windows = data[starts[:, None] + torch.arange(model.context + 1)]
        logits = model(windows[:, :-1])
        return F.cross_entropy(logits.flatten(0, 1), windows[:, 1:].flatten())

    for step in range(args.steps + 1):
        if step % 250 == 0 or step == args.steps:
            model.eval()
            with torch.no_grad():
                val = torch.stack([loss(ids[split:]) for _ in range(10)]).mean()
            print(f"step {step} validation loss {val:.3f}", flush=True)
            model.train()
        if step == args.steps:
            break
        optimizer.zero_grad(set_to_none=True)
        loss(ids[:split]).backward()
        optimizer.step()
    torch.save({"chars": chars, "weights": model.state_dict()}, args.checkpoint)


@torch.inference_mode()
def generate(args):
    saved = torch.load(args.checkpoint, map_location="cpu", weights_only=True)
    chars = saved["chars"]
    model = GPT(len(chars)).eval()
    model.load_state_dict(saved["weights"])
    prompt = args.prompt or ("\n" if "\n" in chars else chars[0])
    unknown = set(prompt) - set(chars)
    if unknown:
        raise SystemExit(f"Characters absent from training text: {sorted(unknown)}")
    ids = torch.tensor([[chars.index(ch) for ch in prompt]])
    print(prompt, end="")
    for _ in range(args.length):
        logits = model(ids[:, -model.context:])[:, -1]
        token = torch.multinomial((logits / args.temperature).softmax(-1), 1)
        print(chars[token.item()], end="", flush=True)
        ids = torch.cat((ids, token), dim=1)
    print()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["train", "generate"])
    parser.add_argument("--checkpoint", default="model.pt")
    parser.add_argument("--data", default="input.txt")
    parser.add_argument("--steps", type=int, default=2000)
    parser.add_argument("--prompt", default="")
    parser.add_argument("--length", type=int, default=400)
    parser.add_argument("--temperature", type=float, default=0.85)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    if args.steps < 1 or args.length < 0 or not 0 < args.temperature < float("inf"):
        parser.error("Use positive steps and temperature and nonnegative length.")
    torch.set_num_threads(2)
    torch.manual_seed(args.seed)
    (train if args.action == "train" else generate)(args)
