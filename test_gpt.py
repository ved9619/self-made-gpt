import unittest

import torch

from gpt import GPT


class ModelTests(unittest.TestCase):
    def test_future_tokens_cannot_change_prefix(self):
        model = GPT(5).eval()
        logits = model(torch.tensor([[1, 2, 3], [1, 2, 4]]))
        self.assertEqual(logits.shape, (2, 3, 5))
        torch.testing.assert_close(logits[0, :2], logits[1, :2])

    def test_gradients_reach_every_parameter(self):
        model = GPT(5)
        model(torch.tensor([[1, 2, 3]])).square().mean().backward()
        for p in model.parameters():
            self.assertTrue(torch.isfinite(p.grad).all())
