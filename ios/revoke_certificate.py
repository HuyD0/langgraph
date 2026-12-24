"""Revoke the development certificate a GitHub Actions upload made (.github/workflows/ios-testflight.yml).

A fresh runner makes one certificate per archive, and a team may hold only a few. Only a development
certificate that is in this job's own keychain AND was issued after the job began is revoked. If more than
one fits, none is: this job's cannot be told apart. The log is public, so no name or serial is printed.
"""

from __future__ import annotations

import datetime
import os
import sys
import time
from pathlib import Path

import jwt
import requests
from cryptography import x509
from cryptography.x509.oid import NameOID

API = "https://api.appstoreconnect.apple.com/v1/certificates"
DEVELOPMENT = ("Apple Development", "iPhone Developer")


def made_by_this_job(pem: bytes, started: int) -> set[str]:
    """Serial numbers of the development certificates issued since the job began (epoch seconds)."""
    if started <= 0 or b"BEGIN CERTIFICATE" not in pem:
        return set()
    # A certificate's start time can sit a little before the request that made it.
    since = datetime.datetime.fromtimestamp(started, datetime.timezone.utc) - datetime.timedelta(minutes=5)
    found = set()
    for cert in x509.load_pem_x509_certificates(pem):
        names = cert.subject.get_attributes_for_oid(NameOID.COMMON_NAME)
        if names and str(names[0].value).startswith(DEVELOPMENT) and cert.not_valid_before_utc >= since:
            found.add(format(cert.serial_number, "X"))
    return found


def token(key: str, key_id: str, issuer: str) -> str:
    now = int(time.time())
    return jwt.encode({"iss": issuer, "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"},
                      key, algorithm="ES256", headers={"kid": key_id, "typ": "JWT"})


def revoke(serials: set[str], headers: dict[str, str]) -> str:
    """Revoke the one certificate this job made. Returns what happened, in words safe for a public log."""
    if not serials:
        return "This job made no development certificate. Nothing to revoke."
    if len(serials) > 1:
        return ("::warning::More than one certificate was issued since this job began, so none was revoked. "
                "Remove the spare ones at developer.apple.com.")
    listed = requests.get(API, headers=headers, timeout=30,
                          params={"filter[certificateType]": "DEVELOPMENT,IOS_DEVELOPMENT", "limit": 200})
    if not listed.ok:
        return f"::warning::Apple did not list the certificates (HTTP {listed.status_code}). Nothing was revoked."
    wanted = next(iter(serials)).lstrip("0")
    for entry in listed.json()["data"]:
        if (entry["attributes"].get("serialNumber") or "").strip().upper().lstrip("0") == wanted:
            gone = requests.delete(f"{API}/{entry['id']}", headers=headers, timeout=30)
            if gone.status_code == 204:
                return "Revoked the development certificate this job made."
            return f"::warning::Apple did not revoke this job's certificate (HTTP {gone.status_code})."
    return "This job's development certificate is already gone."


if __name__ == "__main__":
    mine = made_by_this_job(Path(sys.argv[1]).read_bytes(), int(os.environ.get("JOB_STARTED") or 0))
    key = Path(os.environ["DRILL_ASC_KEY_PATH"]).read_text(encoding="utf-8")
    signed = token(key, os.environ["DRILL_ASC_KEY_ID"], os.environ["DRILL_ASC_ISSUER_ID"])
    try:
        print(revoke(mine, {"Authorization": f"Bearer {signed}"}))
    except requests.RequestException:  # its text holds Apple's id for the certificate
        print("::warning::Could not reach Apple, so this job's certificate may still be there. "
              "Check for spare ones at developer.apple.com.")
