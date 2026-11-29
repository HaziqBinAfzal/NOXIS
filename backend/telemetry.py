import subprocess

import psutil
import torch


def snapshot():

    memory = psutil.virtual_memory()

    result = {
        "cpu_percent": psutil.cpu_percent(),
        "cpu_threads": psutil.cpu_count(),
        "ram_total_gib": memory.total / 1024**3,
        "ram_used_gib": memory.used / 1024**3,
        "ram_percent": memory.percent,
        "cuda_available": torch.cuda.is_available(),
        "gpu": None
    }

    if torch.cuda.is_available():

        result["gpu"] = {
            "name": torch.cuda.get_device_name(0),
            "cuda_runtime": torch.version.cuda,
            "torch_allocated_mib":
                torch.cuda.memory_allocated() / 1024**2,
            "utilization_percent": None,
            "temperature_c": None,
            "memory_used_mib": None,
            "memory_total_mib": None
        }

        try:

            output = subprocess.check_output(
                [
                    "nvidia-smi",
                    "--query-gpu=utilization.gpu,"
                    "temperature.gpu,memory.used,memory.total",
                    "--format=csv,noheader,nounits"
                ],
                text=True,
                timeout=2
            )

            values = output.splitlines()[0].split(",")

            keys = [
                "utilization_percent",
                "temperature_c",
                "memory_used_mib",
                "memory_total_mib"
            ]

            for key, value in zip(keys, values):

                try:
                    result["gpu"][key] = float(value.strip())
                except ValueError:
                    pass

        except (
            OSError,
            subprocess.SubprocessError,
            IndexError
        ):
            pass

    return result
