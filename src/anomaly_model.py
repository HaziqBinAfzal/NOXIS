from torch import nn


class NoxisAutoencoder(nn.Module):

    def __init__(self, input_size):

        super().__init__()

        self.encoder = nn.Sequential(
            nn.Linear(input_size, 128),
            nn.GELU(),
            nn.Linear(128, 64),
            nn.GELU(),
            nn.Linear(64, 16)
        )

        self.decoder = nn.Sequential(
            nn.Linear(16, 64),
            nn.GELU(),
            nn.Linear(64, 128),
            nn.GELU(),
            nn.Linear(128, input_size)
        )

    def forward(self, x):

        return self.decoder(
            self.encoder(x)
        )
