"""Export only the trained tensors and character vocabulary for the demo."""
import json
from pathlib import Path
import torch

saved = torch.load("model.pt", map_location="cpu", weights_only=True)
metadata = {"chars": saved["chars"], "shapes": {}}
with Path("docs/model.bin").open("wb") as out:
    for name, tensor in saved["weights"].items():
        metadata["shapes"][name] = list(tensor.shape)
        out.write(tensor.numpy().astype("<f4").tobytes())
Path("docs/model.json").write_text(json.dumps(metadata))
