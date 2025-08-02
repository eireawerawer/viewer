import torch

print("Is CUDA available?", torch.cuda.is_available())
print("CUDA Device Name:", torch.cuda.get_device_name(0))
print("Memory allocated:", torch.cuda.memory_allocated(0) / 1024**2, "MB")
print("Memory reserved:", torch.cuda.memory_reserved(0) / 1024**2, "MB")