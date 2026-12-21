"""
Shared HTTP helpers with session reuse, optional SOCKS5 proxy (Cloudflare WARP),
timeouts, and error handling.
"""

import logging
import os
from dataclasses import dataclass
from curl_cffi import requests
from config import REQUEST_TIMEOUT

log = logging.getLogger(__name__)

def get_configured_proxy_url() -> str | None:
    """Return the active proxy URL from environment variables, if any."""
    return (
        os.environ.get("ALL_PROXY")
        or os.environ.get("HTTPS_PROXY")
        or os.environ.get("HTTP_PROXY")
    )


def has_configured_proxy() -> bool:
    """Return True when an environment proxy (e.g. Cloudflare WARP) is configured."""
    return bool(get_configured_proxy_url())


_proxy_url = get_configured_proxy_url()
_proxies = (
    {"http": _proxy_url, "https": _proxy_url}
    if _proxy_url
    else None
)

_CHROME_IMPERSONATE = "chrome124"


def create_browser_session(
    use_proxy: bool = True,
    proxy_url: str | None = None,
    impersonate: str = _CHROME_IMPERSONATE,
) -> requests.Session:
    """Create a curl_cffi Chrome session, optionally bypassing environment proxies.

    Setting trust_env=False ensures libcurl does not silently read ALL_PROXY /
    HTTPS_PROXY / HTTP_PROXY when use_proxy=False.
    """
    effective_proxy = proxy_url if proxy_url else (get_configured_proxy_url() if use_proxy else None)
    proxies = {"http": effective_proxy, "https": effective_proxy} if effective_proxy else None
    return requests.Session(
        impersonate=impersonate,
        proxies=proxies,
        trust_env=False,
    )


_session = create_browser_session(use_proxy=True)


def get_json(url: str, params: dict = None, headers: dict = None,
             timeout: int = REQUEST_TIMEOUT) -> dict | list | None:
    """GET request returning parsed JSON, or None on error."""
    try:
        resp = _session.get(url, params=params, headers=headers, timeout=timeout)
        resp.raise_for_status()
        return resp.json()
    except requests.errors.RequestsError as e:
        log.warning(f"GET {url} failed: {e}")
        return None
    except ValueError as e:
        log.warning(f"JSON parse error for {url}: {e}")
        return None


def post_json(url: str, payload: dict = None, headers: dict = None,
              timeout: int = REQUEST_TIMEOUT) -> dict | list | None:
    """POST request with JSON body, returning parsed JSON or None."""
    try:
        resp = _session.post(url, json=payload, headers=headers, timeout=timeout)
        resp.raise_for_status()
        return resp.json()
    except requests.errors.RequestsError as e:
        log.warning(f"POST {url} failed: {e}")
        return None
    except ValueError as e:
        log.warning(f"JSON parse error for {url}: {e}")
        return None


def get_text(url: str, params: dict = None, headers: dict = None,
             timeout: int = REQUEST_TIMEOUT) -> str | None:
    """GET request returning raw text, or None on error."""
    is_xhr = bool(headers and headers.get("Sec-Fetch-Mode") == "cors")
    default_headers = False if is_xhr else None
    try:
        resp = _session.get(
            url,
            params=params,
            headers=headers,
            timeout=timeout,
            default_headers=default_headers,
        )
        resp.raise_for_status()
        return resp.text
    except requests.errors.RequestsError as e:
        log.warning(f"GET text {url} failed: {e}")
        return None


@dataclass(frozen=True)
class HttpTextResult:
    """HTTP text response wrapper preserving status and Retry-After metadata."""

    text: str | None
    status_code: int | None = None
    retry_after: float | None = None


def _parse_retry_after(value: str | None, max_seconds: float = 120.0) -> float | None:
    if not value:
        return None
    try:
        parsed = float(value.strip())
    except ValueError:
        return None
    if parsed <= 0:
        return None
    return min(parsed, max_seconds)


def fetch_session_text(
    session: requests.Session,
    url: str,
    params: dict = None,
    headers: dict = None,
    timeout: int = REQUEST_TIMEOUT,
    transport_label: str = "",
) -> HttpTextResult:
    """Stateful GET using an existing session (retaining cookies) with status metadata."""
    is_xhr = bool(headers and headers.get("Sec-Fetch-Mode") == "cors")
    default_headers = False if is_xhr else None
    prefix = f"[{transport_label}] " if transport_label else ""
    try:
        resp = session.get(
            url,
            params=params,
            headers=headers,
            timeout=timeout,
            default_headers=default_headers,
        )
        retry_after = _parse_retry_after(resp.headers.get("Retry-After"))
        if 200 <= resp.status_code < 300:
            return HttpTextResult(
                text=resp.text,
                status_code=resp.status_code,
                retry_after=retry_after,
            )
        log.warning(f"GET text {prefix}{url} failed: HTTP Error {resp.status_code}")
        return HttpTextResult(
            text=None,
            status_code=resp.status_code,
            retry_after=retry_after,
        )
    except requests.errors.RequestsError as e:
        log.warning(f"GET text {prefix}{url} failed: {e}")
        return HttpTextResult(text=None, status_code=None, retry_after=None)


def fetch_text_ephemeral(
    url: str,
    params: dict = None,
    headers: dict = None,
    timeout: int = REQUEST_TIMEOUT,
) -> HttpTextResult:
    """Stateless GET returning status-aware HttpTextResult using a fresh Chrome session."""
    is_xhr = bool(headers and headers.get("Sec-Fetch-Mode") == "cors")
    default_headers = False if is_xhr else None
    try:
        with requests.Session(impersonate=_CHROME_IMPERSONATE, proxies=_proxies) as session:
            resp = session.get(
                url,
                params=params,
                headers=headers,
                timeout=timeout,
                default_headers=default_headers,
                discard_cookies=True,
            )
            retry_after = _parse_retry_after(resp.headers.get("Retry-After"))
            if 200 <= resp.status_code < 300:
                return HttpTextResult(
                    text=resp.text,
                    status_code=resp.status_code,
                    retry_after=retry_after,
                )
            log.warning(f"GET text {url} failed: HTTP Error {resp.status_code}")
            return HttpTextResult(
                text=None,
                status_code=resp.status_code,
                retry_after=retry_after,
            )
    except requests.errors.RequestsError as e:
        log.warning(f"GET text {url} failed: {e}")
        return HttpTextResult(text=None, status_code=None, retry_after=None)


def get_text_ephemeral(
    url: str,
    params: dict = None,
    headers: dict = None,
    timeout: int = REQUEST_TIMEOUT,
) -> str | None:
    """Stateless GET using a fresh Chrome session and empty cookie jar per call."""
    return fetch_text_ephemeral(
        url,
        params=params,
        headers=headers,
        timeout=timeout,
    ).text
