#!/usr/bin/env python3
"""Generate an ed25519 SSH keypair for GitHub push (no ssh-keygen available)."""
import os
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.hazmat.primitives import serialization

SSH_DIR = os.path.expanduser("~/.ssh")
KEY_PATH = os.path.join(SSH_DIR, "id_ed25519")
PUB_PATH = KEY_PATH + ".pub"
COMMENT = "scp5000-rpg-deploy"

os.makedirs(SSH_DIR, mode=0o700, exist_ok=True)
# fix perms in case dir existed with wrong perms
os.chmod(SSH_DIR, 0o700)

if os.path.exists(KEY_PATH):
    print(f"[skip] key already exists: {KEY_PATH}")
else:
    key = Ed25519PrivateKey.generate()
    pem = key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.OpenSSH,
        encryption_algorithm=serialization.NoEncryption(),
    )
    with open(KEY_PATH, "wb") as f:
        f.write(pem)
    os.chmod(KEY_PATH, 0o600)

    pub = key.public_key().public_bytes(
        encoding=serialization.Encoding.OpenSSH,
        format=serialization.PublicFormat.OpenSSH,
    ) + b" " + COMMENT.encode() + b"\n"
    with open(PUB_PATH, "wb") as f:
        f.write(pub)
    os.chmod(PUB_PATH, 0o644)
    print(f"[ok] private key written: {KEY_PATH} (0600)")

print(f"[ok] public key written: {PUB_PATH} (0644)")
print()
print("=" * 72)
print("PUBLIC KEY — add this to GitHub:")
print("=" * 72)
with open(PUB_PATH) as f:
    print(f.read(), end="")
print("=" * 72)
