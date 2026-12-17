"""WUZZUF source adapter.

Fetches public WUZZUF category/search pages and converts visible job cards into
our normalized Job model. This module intentionally keeps messages short and
stores only public card-level information: title, company, location, URL,
job type/workplace, and lightweight tags.
"""

from __future__ import annotations

import html
import logging
import os
import random
import re
import time
from dataclasses import dataclass
from typing import Callable
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit

from models import Job

try:  # final project layout
    from sources.http_utils import (
        HttpTextResult,
        create_browser_session,
        fetch_session_text,
        has_configured_proxy,
    )
except ModuleNotFoundError:  # local flat-file test layout
    from http_utils import (
        HttpTextResult,
        create_browser_session,
        fetch_session_text,
        has_configured_proxy,
    )

log = logging.getLogger(__name__)

BASE_URL = "https://wuzzuf.net"
TAVILY_SEARCH_URL = "https://api.tavily.com/search"
WUZZUF_SITEMAP_URLS = (
    "https://wuzzuf.net/sitemap-job-1.xml",
    "https://wuzzuf.net/sitemap-saudi-job-1.xml",
)

# 4 basic queries/run * 4 runs/day = ~480 credits/month (< 1,000/month Tavily free tier).
WUZZUF_TAVILY_QUERIES = (
    'wuzzuf.net/jobs/p ("Software Engineer" OR "Software Developer" OR "Backend" OR "Frontend" OR "Full Stack") "job at" Egypt',
    'wuzzuf.net/jobs/p ("Flutter" OR "Android" OR "iOS" OR "Mobile" OR "DevOps" OR "Cloud" OR "QA" OR "Tester") "job at" Egypt',
    'wuzzuf.net/jobs/p ("Data Analyst" OR "Data Engineer" OR "Machine Learning" OR "AI" OR "Embedded" OR "Security") "job at" Egypt',
    'wuzzuf.net ("Internship" OR "Intern" OR "Junior" OR "UI/UX" OR "Product Manager") ("Software" OR "Developer" OR "Engineer" OR "Data") Egypt',
)

DEFAULT_TAVILY_TIME_RANGE = os.getenv("WUZZUF_TAVILY_TIME_RANGE", "week")
DEFAULT_TAVILY_MAX_RESULTS = int(os.getenv("WUZZUF_TAVILY_MAX_RESULTS", "20"))
DEFAULT_REQUEST_DELAY_SECONDS = float(os.getenv("WUZZUF_REQUEST_DELAY", "2.2"))
DEFAULT_MAX_CONSECUTIVE_FAILURES = int(os.getenv("WUZZUF_MAX_CONSECUTIVE_FAILURES", "3"))

# Public category/search pages that map to the existing Telegram community topics.
# Keep this list intentionally narrow to avoid crawling the whole site.
WUZZUF_SEARCH_URLS = [
    "https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Software-Engineering-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Information-Technology-IT-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Android-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Marketing-PR-Advertising-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Creative-Design-Art-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Analyst-Research-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Project-Program-Management-Jobs-in-Egypt",
    "https://wuzzuf.net/a/Internships-in-Egypt",
    "https://wuzzuf.net/a/work-from-home",
]

JOB_LINK_RE = re.compile(
    r'<a\b[^>]*href=["\'](?P<href>[^"\']*/jobs/p/[^"\']+)["\'][^>]*>(?P<title>.*?)</a>',
    re.IGNORECASE | re.DOTALL,
)
CAREER_LINK_RE = re.compile(
    r'<a\b[^>]*href=["\'][^"\']*/jobs/careers/[^"\']+["\'][^>]*>(?P<company>.*?)</a>',
    re.IGNORECASE | re.DOTALL,
)
SPAN_RE = re.compile(r"<span\b[^>]*>(.*?)</span>", re.IGNORECASE | re.DOTALL)
TAG_RE = re.compile(r"<a\b[^>]*>(.*?)</a>|<span\b[^>]*>(.*?)</span>", re.IGNORECASE | re.DOTALL)
JOB_ID_RE = re.compile(r"/(?:(?:sa/)?jobs/p|internship)/([^/?#]+)", re.IGNORECASE)
JOB_POSTING_URL_RE = re.compile(
    r"^https?://(?:www\.)?wuzzuf\.net/(?:(?:sa/)?jobs/p|internship)/[^/?#]+",
    re.IGNORECASE,
)
SITEMAP_URL_RE = re.compile(
    r"<url>\s*<loc>(?P<loc>https?://wuzzuf\.net/(?:(?:sa/)?jobs/p|internship)/[^<\s]+)</loc>"
    r"(?:\s*<lastmod>(?P<lastmod>[^<]+)</lastmod>)?",
    re.IGNORECASE,
)
SEARCH_TITLE_SUFFIX_RE = re.compile(
    r"\s*(?:[–—\-|]\s*Apply on Wuzzuf\b.*|\bon Wuzzuf\b.*|\|\s*WUZZUF\b.*)$",
    re.IGNORECASE,
)
SEARCH_TITLE_AT_RE = re.compile(
    r"^(?P<title>.+?)\s+(?:(?:job|internship|position|vacancy)\s+)?at\s+"
    r"(?P<company>[^|]+?)\s*(?:\|\s*|\s+in\s+)(?P<location>.+)$",
    re.IGNORECASE,
)
SEARCH_SNIPPET_APPLY_RE = re.compile(
    r"Apply for (?:a|an)\s+(?P<title>.+?)\s+at\s+(?P<company>.+?)\s+in\s+(?P<location>[^.]+?)(?:\s+today)?\.",
    re.IGNORECASE,
)
SEARCH_SNIPPET_CATEGORY_RE = re.compile(
    r"Explore job\s+(?P<category>[^.&]+?)\s+job opportunities",
    re.IGNORECASE,
)

JOB_TYPE_PATTERNS = (
    "Full Time",
    "Part Time",
    "Internship",
    "Freelance / Project",
    "Freelance",
    "Shift Based",
    "Volunteering",
    "Full Time",
    "دوام كامل",
    "دوام جزئي",
    "تدريب عملي",
)
WORKPLACE_PATTERNS = (
    "Remote",
    "Hybrid",
    "On-site",
    "Work From Home",
    "عمل عن بُعد",
    "عمل من المنزل",
    "عمل من مقر الشركة",
    "هجين",
)
REMOTE_MARKERS = ("remote", "work from home", "عمل عن بُعد", "عمل من المنزل")


@dataclass(frozen=True)
class WuzzufFetchStats:
    """Small summary used by tests/logs."""

    pages_requested: int
    jobs_found: int


@dataclass(frozen=True)
class WuzzufSitemapCheckResult:
    """Diagnostic result from probing WUZZUF's official job sitemaps."""

    url: str
    transport: str
    status_code: int | None
    job_urls_count: int
    latest_lastmod: str
    reachable: bool


def _jittered_delay(base_delay: float) -> float:
    """Return base_delay jittered into ~[0.7x, 1.35x] (0 stays 0 for tests)."""
    if base_delay <= 0:
        return 0.0
    return base_delay * random.uniform(0.7, 1.35)


def _navigation_headers(referer: str | None = None) -> dict[str, str]:
    """Top-level document navigation headers compatible with Chrome 124 impersonation."""
    headers = {
        "Accept": (
            "text/html,application/xhtml+xml,application/xml;q=0.9,"
            "image/avif,image/webp,image/apng,*/*;q=0.8"
        ),
        "Accept-Language": "en-US,en;q=0.9,ar;q=0.8",
        "Upgrade-Insecure-Requests": "1",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "same-origin" if referer else "none",
        "Sec-Fetch-User": "?1",
    }
    if referer:
        headers["Referer"] = referer
    return headers


def _build_wuzzuf_transports() -> list[tuple[str, object]]:
    """Build ordered (label, session) transports: direct first, WARP proxy fallback second.

    If WUZZUF_PROXY_URL is explicitly set, uses that dedicated proxy exclusively.
    Otherwise tries direct (bypassing ALL_PROXY/WARP via trust_env=False) first and
    includes the configured environment proxy (WARP) as an automatic fallback.
    """
    dedicated_proxy = os.getenv("WUZZUF_PROXY_URL", "").strip()
    if dedicated_proxy:
        return [("wuzzuf-proxy", create_browser_session(proxy_url=dedicated_proxy))]

    transports: list[tuple[str, object]] = [
        ("direct", create_browser_session(use_proxy=False)),
    ]
    if has_configured_proxy():
        transports.append(("warp-proxy", create_browser_session(use_proxy=True)))
    return transports


def _get_tavily_api_key() -> str:
    """Read TAVILY_API_KEY from environment or root .env fallback."""
    key = os.environ.get("TAVILY_API_KEY", "").strip()
    if key:
        return key

    env_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".env"))
    if not os.path.isfile(env_path):
        return ""
    try:
        with open(env_path, encoding="utf-8") as fh:
            for raw_line in fh:
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, _, v = line.partition("=")
                if k.strip() == "TAVILY_API_KEY":
                    val = v.strip().strip('"').strip("'")
                    if val:
                        os.environ["TAVILY_API_KEY"] = val
                        return val
    except OSError:
        return ""
    return ""


def parse_wuzzuf_search_result(result: dict) -> Job | None:
    """Convert a single Tavily search result dict for a WUZZUF job page into a Job."""
    if not isinstance(result, dict):
        return None

    raw_url = str(result.get("url") or "").strip()
    if not raw_url:
        return None
    clean_url = urljoin(BASE_URL, raw_url).split("?")[0].split("#")[0].rstrip("/")
    if not JOB_POSTING_URL_RE.match(clean_url):
        return None

    raw_title = _clean_html(str(result.get("title") or ""))
    snippet = _clean_html(str(result.get("content") or ""))

    title = ""
    company = ""
    location = ""

    cleaned_heading = SEARCH_TITLE_SUFFIX_RE.sub("", raw_title).strip(" -–—|")
    at_match = SEARCH_TITLE_AT_RE.match(cleaned_heading)
    if at_match:
        title = at_match.group("title").strip(" -–—|")
        company = at_match.group("company").strip(" -–—|")
        location = at_match.group("location").strip(" -–—|")
    elif " - " in cleaned_heading:
        parts = [p.strip() for p in cleaned_heading.split(" - ") if p.strip()]
        if len(parts) >= 3 and _looks_like_location(parts[-1]):
            title = " - ".join(parts[:-2]).strip()
            company = parts[-2]
            location = parts[-1]
        elif len(parts) == 2 and _looks_like_location(parts[-1]):
            title = parts[0]
            location = parts[1]

    # Fallback / repair using meta-description snippet ("Apply for a <Title> at <Company> in <Location> today.")
    if not title or not company or not location or title.endswith("...") or company.endswith("..."):
        snippet_match = SEARCH_SNIPPET_APPLY_RE.search(snippet)
        if snippet_match:
            if not title or title.endswith("..."):
                title = snippet_match.group("title").strip()
            if not company or company.endswith("..."):
                company = snippet_match.group("company").strip()
            if not location or location.endswith("..."):
                location = snippet_match.group("location").strip()

    if not title:
        title = cleaned_heading
    if not title:
        return None

    if company.lower() in {"confidential company", "confidential"}:
        company = "Confidential"

    # Infer country from URL slug when city-only location was extracted (e.g. "Maadi, Cairo")
    url_lower = clean_url.lower()
    if location:
        loc_lower = location.lower()
        if (url_lower.endswith("-egypt") or "/jobs/p/" in url_lower) and "egypt" not in loc_lower and "saudi" not in loc_lower:
            if any(city in loc_lower for city in ("cairo", "giza", "alexandria", "mansoura", "tanta", "maadi", "october", "sharqia", "assiut", "aswan")):
                location = f"{location}, Egypt"
        elif ("/sa/jobs/p/" in url_lower or url_lower.endswith("-saudi-arabia")) and "saudi" not in loc_lower:
            location = f"{location}, Saudi Arabia"
    else:
        location = "Saudi Arabia" if "/sa/jobs/p/" in url_lower else "Egypt"

    combined_text = f"{title} {location} {snippet}"
    job_type = _extract_job_type(combined_text)
    if "/internship/" in url_lower and "internship" not in job_type.lower():
        job_type = f"Internship | {job_type}".strip(" |")

    is_remote = _is_remote_text(combined_text)
    tags: list[str] = []
    if job_type:
        for part in job_type.split("|"):
            cleaned_part = part.strip()
            if cleaned_part and cleaned_part not in tags:
                tags.append(cleaned_part)
    cat_match = SEARCH_SNIPPET_CATEGORY_RE.search(snippet)
    if cat_match:
        category = cat_match.group("category").strip()
        if category and category not in tags:
            tags.append(category)
    if is_remote and "Remote" not in tags:
        tags.append("Remote")

    job = Job(
        title=title,
        company=company,
        location=location,
        url=clean_url,
        source="wuzzuf",
        salary="",
        job_type=job_type,
        tags=tags,
        is_remote=is_remote,
    )
    setattr(job, "source_job_id", _extract_source_job_id(clean_url))
    return job


def fetch_wuzzuf_via_tavily(
    api_key: str | None = None,
    queries: tuple[str, ...] | list[str] = WUZZUF_TAVILY_QUERIES,
    time_range: str = DEFAULT_TAVILY_TIME_RANGE,
    max_results_per_query: int = DEFAULT_TAVILY_MAX_RESULTS,
    post_fn: Callable[[str, dict, dict[str, str]], dict | None] | None = None,
) -> list[Job]:
    """Fetch fresh WUZZUF jobs via Tavily's basic Search API (1 credit/query).

    Always connects directly (use_proxy=False) so Cloudflare WARP never interferes
    with authenticated Tavily REST API requests in GitHub Actions.
    """
    resolved_key = (api_key if api_key is not None else _get_tavily_api_key()).strip()
    if not resolved_key:
        log.info("WUZZUF: TAVILY_API_KEY not configured — skipping Tavily Search API fallback.")
        return []

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {resolved_key}",
    }

    jobs: list[Job] = []
    seen_urls: set[str] = set()
    queries_sent = 0
    owned_session = None

    try:
        if post_fn is None:
            owned_session = create_browser_session(use_proxy=False)

            def _live_post(url: str, payload: dict, hdrs: dict[str, str]) -> dict | None:
                resp = owned_session.post(
                    url,
                    json=payload,
                    headers=hdrs,
                    timeout=20,
                )
                if 200 <= resp.status_code < 300:
                    return resp.json()
                log.warning(
                    "WUZZUF Tavily search failed: HTTP %s (%s)",
                    resp.status_code,
                    (resp.text or "")[:200],
                )
                return None

            post_fn = _live_post

        for query in queries:
            payload: dict = {
                "query": query,
                "search_depth": "basic",
                "max_results": max_results_per_query,
                "include_domains": ["wuzzuf.net"],
                "include_answer": False,
            }
            if time_range:
                payload["time_range"] = time_range

            queries_sent += 1
            try:
                data = post_fn(TAVILY_SEARCH_URL, payload, headers)
            except Exception as exc:
                log.warning("WUZZUF Tavily request error on query #%d: %s", queries_sent, exc)
                continue

            if not isinstance(data, dict):
                continue

            for item in data.get("results") or []:
                job = parse_wuzzuf_search_result(item)
                if not job:
                    continue
                normalized_url = job.url.rstrip("/").lower()
                if normalized_url in seen_urls:
                    continue
                seen_urls.add(normalized_url)
                jobs.append(job)
    finally:
        if owned_session is not None:
            owned_session.close()

    log.info(
        "WUZZUF [tavily]: fetched %d unique jobs from %d basic search queries.",
        len(jobs),
        queries_sent,
    )
    return jobs


def parse_wuzzuf_sitemap_stats(xml_text: str) -> tuple[int, str]:
    """Count job URLs and find the latest <lastmod> timestamp in a WUZZUF job sitemap."""
    if not xml_text:
        return 0, ""
    count = 0
    latest_lastmod = ""
    for match in SITEMAP_URL_RE.finditer(xml_text):
        count += 1
        lastmod = (match.group("lastmod") or "").strip()
        if lastmod > latest_lastmod:
            latest_lastmod = lastmod
    return count, latest_lastmod


def check_wuzzuf_sitemaps(
    sitemap_urls: tuple[str, ...] | list[str] = WUZZUF_SITEMAP_URLS,
    transport_fetcher: Callable[[str, str], HttpTextResult] | None = None,
    transport_labels: tuple[str, ...] | None = None,
) -> list[WuzzufSitemapCheckResult]:
    """Probe WUZZUF's official XML job sitemaps across direct/proxy transports and log status."""
    results: list[WuzzufSitemapCheckResult] = []
    owned_transports: list[tuple[str, object]] = []

    try:
        if transport_fetcher is not None:
            labels = list(transport_labels or ("direct",))
            fetcher = transport_fetcher
        else:
            owned_transports = _build_wuzzuf_transports()
            session_by_label = dict(owned_transports)
            labels = [label for label, _ in owned_transports]

            def fetcher(label: str, url: str) -> HttpTextResult:
                return fetch_session_text(
                    session_by_label[label],
                    url,
                    headers=_navigation_headers(referer=f"{BASE_URL}/"),
                    transport_label=label,
                )

        for sitemap_url in sitemap_urls:
            for label in labels:
                res = fetcher(label, sitemap_url)
                count, latest_lastmod = parse_wuzzuf_sitemap_stats(res.text or "")
                reachable = bool(res.text and res.status_code == 200 and count > 0)
                item = WuzzufSitemapCheckResult(
                    url=sitemap_url,
                    transport=label,
                    status_code=res.status_code,
                    job_urls_count=count,
                    latest_lastmod=latest_lastmod,
                    reachable=reachable,
                )
                results.append(item)
                if reachable:
                    log.info(
                        "WUZZUF sitemap check [%s]: REACHABLE — %s returned HTTP %s (%d job URLs, latest_lastmod=%s)",
                        label,
                        sitemap_url,
                        res.status_code,
                        count,
                        latest_lastmod or "n/a",
                    )
                    # Once one transport reaches this sitemap, move to the next sitemap URL
                    break
                log.warning(
                    "WUZZUF sitemap check [%s]: BLOCKED — %s returned HTTP %s (parsed_urls=%d)",
                    label,
                    sitemap_url,
                    res.status_code or "network-error",
                    count,
                )
    finally:
        for _, session in owned_transports:
            session.close()

    return results


def fetch_wuzzuf(
    search_urls: list[str] | None = None,
    max_pages_per_search: int = 1,
    http_getter: Callable[[str], str | None] | None = None,
    request_delay: float | None = None,
    max_consecutive_failures: int = DEFAULT_MAX_CONSECUTIVE_FAILURES,
    check_sitemap_on_empty: bool | None = None,
    transport_fetcher: Callable[[str, str, dict[str, str]], HttpTextResult] | None = None,
    transport_labels: tuple[str, ...] | None = None,
    sleep_fn: Callable[[float], None] = time.sleep,
) -> list[Job]:
    """Fetch public WUZZUF pages and return normalized jobs.

    Args:
        search_urls: Optional override for tests or targeted runs.
        max_pages_per_search: Number of paginated pages to read per category.
        http_getter: Optional injectable 1-arg getter for legacy/simple unit tests.
        request_delay: Base delay in seconds between requests (jittered); defaults to 0 when
            http_getter is injected, or WUZZUF_REQUEST_DELAY (~2.2s) in live runs.
        max_consecutive_failures: Stop HTML crawl after this many consecutive blocked pages.
        check_sitemap_on_empty: Run official sitemap diagnostic check if 0 HTML jobs are fetched.
        transport_fetcher: Optional injectable (transport_label, url, headers) -> HttpTextResult for tests.
        transport_labels: Optional transport names paired with transport_fetcher.
        sleep_fn: Injectable sleep function for deterministic tests.
    """
    if max_pages_per_search < 1:
        raise ValueError("max_pages_per_search must be >= 1")

    using_injected_getter = http_getter is not None or transport_fetcher is not None
    effective_delay = (
        (0.0 if using_injected_getter else DEFAULT_REQUEST_DELAY_SECONDS)
        if request_delay is None
        else request_delay
    )
    if effective_delay < 0:
        raise ValueError("request_delay must be >= 0")

    should_check_sitemap = (
        (not using_injected_getter)
        if check_sitemap_on_empty is None
        else check_sitemap_on_empty
    ) or os.getenv("WUZZUF_FORCE_SITEMAP_CHECK") == "1"

    force_tavily = os.getenv("WUZZUF_FORCE_TAVILY") == "1"
    if force_tavily and http_getter is None and transport_fetcher is None:
        log.info("WUZZUF: WUZZUF_FORCE_TAVILY=1 set — fetching directly via Tavily Search API.")
        return fetch_wuzzuf_via_tavily()

    urls = search_urls or WUZZUF_SEARCH_URLS
    jobs: list[Job] = []
    seen_urls: set[str] = set()
    pages_requested = 0
    consecutive_failures = 0
    circuit_tripped = False

    owned_transports: list[tuple[str, object]] = []
    try:
        if http_getter is not None:
            labels = ["injected"]
        elif transport_fetcher is not None:
            labels = list(transport_labels or ("direct",))
        else:
            owned_transports = _build_wuzzuf_transports()
            session_by_label = dict(owned_transports)
            labels = [label for label, _ in owned_transports]
            log.info(
                "WUZZUF: initialized transports=%s (trying %s first)",
                labels,
                labels[0],
            )

            def _live_transport_fetch(label: str, target_url: str, hdrs: dict[str, str]) -> HttpTextResult:
                return fetch_session_text(
                    session_by_label[label],
                    target_url,
                    headers=hdrs,
                    transport_label=label,
                )

            transport_fetcher = _live_transport_fetch

        active_idx = 0
        last_referer: str | None = None

        def _fetch_via_transport(idx: int, target_url: str) -> HttpTextResult:
            label = labels[idx]
            hdrs = _navigation_headers(referer=last_referer)
            return transport_fetcher(label, target_url, hdrs)

        for base_url in urls:
            if circuit_tripped:
                break

            for page_idx in range(max_pages_per_search):
                if pages_requested > 0 and effective_delay > 0:
                    sleep_fn(_jittered_delay(effective_delay))

                url = _with_start(base_url, page_idx * 20)
                pages_requested += 1

                if http_getter is not None:
                    page_html = http_getter(url)
                else:
                    res = _fetch_via_transport(active_idx, url)
                    page_html = res.text

                    if not page_html and len(labels) > 1:
                        # Automatic fallback between direct (WARP-bypassed) and warp-proxy
                        for candidate_idx in range(len(labels)):
                            if candidate_idx == active_idx:
                                continue
                            log.warning(
                                "WUZZUF [%s]: failed (status=%s) for %s — testing fallback transport [%s]",
                                labels[active_idx],
                                res.status_code or "network-error",
                                url,
                                labels[candidate_idx],
                            )
                            alt_res = _fetch_via_transport(candidate_idx, url)
                            if alt_res.text:
                                log.info(
                                    "WUZZUF [%s]: fallback transport succeeded — switching active transport to [%s]",
                                    labels[candidate_idx],
                                    labels[candidate_idx],
                                )
                                active_idx = candidate_idx
                                page_html = alt_res.text
                                break

                if not page_html:
                    consecutive_failures += 1
                    log.warning(
                        "WUZZUF: no response for %s (consecutive failures: %d/%d)",
                        url,
                        consecutive_failures,
                        max_consecutive_failures,
                    )
                    if max_consecutive_failures > 0 and consecutive_failures >= max_consecutive_failures:
                        log.warning(
                            "WUZZUF: circuit breaker tripped after %d consecutive failed pages — stopping HTML requests.",
                            consecutive_failures,
                        )
                        circuit_tripped = True
                        break
                    continue

                consecutive_failures = 0
                last_referer = url
                parsed = parse_wuzzuf_html(page_html, page_url=url)
                for job in parsed:
                    normalized_url = job.url.rstrip("/").lower()
                    if normalized_url in seen_urls:
                        continue
                    seen_urls.add(normalized_url)
                    jobs.append(job)
    finally:
        for _, session in owned_transports:
            session.close()

    log.info("WUZZUF: fetched %s jobs from %s page requests.", len(jobs), pages_requested)

    if not jobs and not using_injected_getter:
        tavily_key = _get_tavily_api_key()
        if tavily_key:
            log.info(
                "WUZZUF: HTML category pages returned 0 jobs — falling back to Tavily Search API..."
            )
            tavily_jobs = fetch_wuzzuf_via_tavily(api_key=tavily_key)
            if tavily_jobs:
                return tavily_jobs

    if should_check_sitemap and (not jobs or os.getenv("WUZZUF_FORCE_SITEMAP_CHECK") == "1"):
        log.info("WUZZUF: running official XML sitemap reachability check...")
        if transport_fetcher is not None and http_getter is None and not owned_transports:
            check_wuzzuf_sitemaps(
                transport_fetcher=lambda lbl, s_url: transport_fetcher(
                    lbl, s_url, _navigation_headers(referer=f"{BASE_URL}/")
                ),
                transport_labels=tuple(labels),
            )
        else:
            check_wuzzuf_sitemaps()

    return jobs


def parse_wuzzuf_html(page_html: str, page_url: str = BASE_URL) -> list[Job]:
    """Parse visible WUZZUF job cards from a search/category HTML page."""
    if not page_html:
        return []

    matches = list(JOB_LINK_RE.finditer(page_html))
    jobs: list[Job] = []
    seen_urls: set[str] = set()

    for index, match in enumerate(matches):
        href = html.unescape(match.group("href"))
        title = _clean_html(match.group("title"))
        if not title:
            continue

        url = urljoin(BASE_URL, href).split("?")[0]
        if url in seen_urls:
            continue
        seen_urls.add(url)

        next_start = matches[index + 1].start() if index + 1 < len(matches) else len(page_html)
        card_html = page_html[match.end():next_start]
        company, location = _extract_company_location(card_html)
        job_type = _extract_job_type(card_html)
        is_remote = _is_remote_text(card_html)
        tags = _extract_tags(card_html)

        job = Job(
            title=title,
            company=company,
            location=location,
            url=url,
            source="wuzzuf",
            salary="",
            job_type=job_type,
            tags=tags,
            is_remote=is_remote,
        )
        # Dynamic attribute used by db.py if present; Job dataclass has no source_job_id field yet.
        setattr(job, "source_job_id", _extract_source_job_id(url))
        jobs.append(job)

    return jobs


def _extract_company_location(card_html: str) -> tuple[str, str]:
    """Extract company and location from the area after a WUZZUF title link."""
    company = ""
    company_match = CAREER_LINK_RE.search(card_html)
    if company_match:
        company = _clean_html(company_match.group("company")).strip(" -")

    # The location is usually the first span after the company career link.
    search_area = card_html[company_match.end():] if company_match else card_html
    location = ""
    for span_match in SPAN_RE.finditer(search_area):
        candidate = _clean_html(span_match.group(1)).strip(" -")
        if _looks_like_location(candidate):
            location = candidate
            break

    # Fallback for compact/plain snippets: "Company - Cairo, Egypt".
    if not company or not location:
        text = _clean_html(card_html)
        fallback = re.search(r"(?P<company>[^\n|]+?)\s+-\s+(?P<location>[^\n]+?(?:Egypt|مصر|Saudi Arabia|السعودية))", text, re.IGNORECASE)
        if fallback:
            company = company or fallback.group("company").strip()
            location = location or fallback.group("location").strip()

    return company, location


def _extract_job_type(card_html: str) -> str:
    values = []
    text = _clean_html(card_html)
    for pattern in JOB_TYPE_PATTERNS + WORKPLACE_PATTERNS:
        if pattern.lower() in text.lower() and pattern not in values:
            values.append(pattern)
    return " | ".join(values[:3])


def _extract_tags(card_html: str, limit: int = 18) -> list[str]:
    tags: list[str] = []
    blocked = {"apply", "view", "log in", "get started"}

    for match in TAG_RE.finditer(card_html):
        raw = match.group(1) or match.group(2) or ""
        text = _clean_html(raw)
        if not text:
            continue
        if text.lower() in blocked:
            continue
        if _looks_like_noise_tag(text):
            continue
        if text not in tags:
            tags.append(text)
        if len(tags) >= limit:
            break

    return tags


def _with_start(url: str, start: int) -> str:
    """Add/replace WUZZUF pagination start parameter."""
    if start <= 0:
        return url
    split = urlsplit(url)
    pairs = [(k, v) for k, v in parse_qsl(split.query, keep_blank_values=True) if k != "start"]
    pairs.append(("start", str(start)))
    return urlunsplit((split.scheme, split.netloc, split.path, urlencode(pairs), split.fragment))


def _extract_source_job_id(url: str) -> str:
    match = JOB_ID_RE.search(url)
    return match.group(1) if match else ""


def _is_remote_text(raw_html: str) -> bool:
    text = _clean_html(raw_html).lower()
    return any(marker in text for marker in REMOTE_MARKERS)


def _looks_like_location(text: str) -> bool:
    lowered = text.lower()
    location_markers = (
        "egypt",
        "مصر",
        "cairo",
        "giza",
        "alexandria",
        "saudi",
        "riyadh",
        "jeddah",
        "remote",
    )
    return any(marker in lowered for marker in location_markers)


def _looks_like_noise_tag(text: str) -> bool:
    lowered = text.lower()
    if len(text) > 70:
        return True
    if "jobs and careers at" in lowered:
        return True
    if lowered.endswith("ago"):
        return True
    if re.search(r"\b\d+\s*-\s*\d+\s+yrs?\b", lowered):
        return True
    return False


def _clean_html(value: str) -> str:
    """Remove tags/entities and normalize whitespace."""
    value = re.sub(r"<script\b.*?</script>", " ", value, flags=re.IGNORECASE | re.DOTALL)
    value = re.sub(r"<style\b.*?</style>", " ", value, flags=re.IGNORECASE | re.DOTALL)
    value = re.sub(r"<[^>]+>", " ", value)
    value = html.unescape(value)
    value = re.sub(r"\s+", " ", value)
    return value.strip()
