import torch
from torch import nn


class ResidualBlock(nn.Module):

    def __init__(self, width):
        super().__init__()

        self.layers = nn.Sequential(
            nn.Linear(width, width),
            nn.LayerNorm(width),
            nn.GELU(),
            nn.Dropout(0.15),
            nn.Linear(width, width)
        )

        self.norm = nn.LayerNorm(width)

    def forward(self, x):
        return self.norm(x + self.layers(x))


class NoxisNetwork(nn.Module):

    def __init__(self, input_size, classes=10):
        super().__init__()

        self.network = nn.Sequential(
            nn.Linear(input_size, 256),
            nn.LayerNorm(256),
            nn.GELU(),
            ResidualBlock(256),
            ResidualBlock(256),
            nn.Linear(256, 128),
            nn.LayerNorm(128),
            nn.GELU(),
            nn.Dropout(0.15),
            nn.Linear(128, 64),
            nn.GELU(),
            nn.Linear(64, classes)
        )

    def forward(self, x):
        return self.network(x)
