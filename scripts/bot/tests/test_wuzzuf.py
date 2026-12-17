import os
import unittest
from unittest.mock import patch

from sources.http_utils import HttpTextResult, create_browser_session
from sources.wuzzuf import (
    _build_wuzzuf_transports,
    _with_start,
    check_wuzzuf_sitemaps,
    fetch_wuzzuf,
    parse_wuzzuf_html,
    parse_wuzzuf_sitemap_stats,
)

SAMPLE_HTML = """
<html><body>
  <div class="job-card">
    <h2><a href="/jobs/p/abc123-Backend-Developer-Linket-Cairo-Egypt">Backend Developer</a></h2>
    <a class="company" href="/jobs/careers/Linket-Egypt-123">Linket -</a>
    <span class="location">Cairo, Egypt</span>
    <span>2 days ago</span>
    <span>Full Time</span><span>Remote</span>
    <a>Experienced</a> · <a>IT/Software Development</a> · <a>AWS</a> · <a>Node.js</a> · <a>Software Engineering</a>
  </div>
  <div class="job-card">
    <h2><a href="https://wuzzuf.net/jobs/p/def456-Front-End-Developer-Internship-3D-Diagnostix-Cairo-Egypt?utm_source=x">Front End Developer Internship</a></h2>
    <a href="/jobs/careers/3D-Diagnostix-Egypt-456">3D Diagnostix -</a>
    <span>Cairo, Egypt</span>
    <span>Internship</span><span>Remote</span>
    <a>Student</a> · <a>IT/Software Development</a> · <a>HTML</a> · <a>CSS</a> · <a>JavaScript</a> · <a>React</a>
  </div>
  <div class="job-card duplicate">
    <h2><a href="/jobs/p/abc123-Backend-Developer-Linket-Cairo-Egypt">Backend Developer</a></h2>
    <a href="/jobs/careers/Linket-Egypt-123">Linket -</a>
    <span>Cairo, Egypt</span>
  </div>
</body></html>
"""

PLAIN_FALLBACK_HTML = """
<div>
  <h2><a href="/jobs/p/xyz789-Graphic-Designer-Cairo-Egypt">Graphic Designer</a></h2>
  Design Co - Giza, Egypt
  <span>Full Time</span><span>On-site</span>
  <a>Creative/Design/Art</a><a>Graphic Design</a><a>Figma</a>
</div>
"""


class WuzzufSourceTests(unittest.TestCase):
    def test_parse_wuzzuf_html_extracts_jobs(self):
        jobs = parse_wuzzuf_html(SAMPLE_HTML)
        self.assertEqual(len(jobs), 2)

        first = jobs[0]
        self.assertEqual(first.title, "Backend Developer")
        self.assertEqual(first.company, "Linket")
        self.assertEqual(first.location, "Cairo, Egypt")
        self.assertEqual(first.url, "https://wuzzuf.net/jobs/p/abc123-Backend-Developer-Linket-Cairo-Egypt")
        self.assertEqual(first.source, "wuzzuf")
        self.assertTrue(first.is_remote)
        self.assertIn("Full Time", first.job_type)
        self.assertIn("Remote", first.job_type)
        self.assertIn("IT/Software Development", first.tags)
        self.assertIn("Node.js", first.tags)
        self.assertEqual(getattr(first, "source_job_id"), "abc123-Backend-Developer-Linket-Cairo-Egypt")

    def test_parse_wuzzuf_html_cleans_absolute_url_tracking_and_detects_internship(self):
        jobs = parse_wuzzuf_html(SAMPLE_HTML)
        second = jobs[1]
        self.assertEqual(second.title, "Front End Developer Internship")
        self.assertEqual(second.company, "3D Diagnostix")
        self.assertTrue(second.url.startswith("https://wuzzuf.net/jobs/p/def456"))
        self.assertNotIn("utm_source", second.url)
        self.assertIn("Internship", second.job_type)
        self.assertTrue(second.is_remote)
        self.assertIn("React", second.tags)

    def test_parse_wuzzuf_html_fallback_company_location(self):
        jobs = parse_wuzzuf_html(PLAIN_FALLBACK_HTML)
        self.assertEqual(len(jobs), 1)
        self.assertEqual(jobs[0].company, "Design Co")
        self.assertEqual(jobs[0].location, "Giza, Egypt")
        self.assertFalse(jobs[0].is_remote)
        self.assertIn("On-site", jobs[0].job_type)

    def test_with_start_adds_or_replaces_pagination(self):
        self.assertEqual(
            _with_start("https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt", 20),
            "https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt?start=20",
        )
        self.assertEqual(
            _with_start("https://wuzzuf.net/a/Jobs?foo=1&start=20", 40),
            "https://wuzzuf.net/a/Jobs?foo=1&start=40",
        )
        self.assertEqual(
            _with_start("https://wuzzuf.net/a/Jobs?foo=1", 0),
            "https://wuzzuf.net/a/Jobs?foo=1",
        )

    def test_fetch_wuzzuf_uses_injected_getter_and_deduplicates_across_pages(self):
        requested_urls = []

        def fake_getter(url):
            requested_urls.append(url)
            return SAMPLE_HTML

        jobs = fetch_wuzzuf(
            search_urls=["https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt"],
            max_pages_per_search=2,
            http_getter=fake_getter,
        )

        self.assertEqual(len(jobs), 2)
        self.assertEqual(requested_urls, [
            "https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt",
            "https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt?start=20",
        ])

    def test_fetch_wuzzuf_rejects_invalid_page_count(self):
        with self.assertRaises(ValueError):
            fetch_wuzzuf(max_pages_per_search=0, http_getter=lambda _: "")
        with self.assertRaises(ValueError):
            fetch_wuzzuf(request_delay=-0.5, http_getter=lambda _: "")

    def test_direct_session_bypasses_env_warp_proxy_and_orders_direct_first(self):
        env_patch = {
            "ALL_PROXY": "socks5://127.0.0.1:40000",
            "HTTPS_PROXY": "socks5://127.0.0.1:40000",
            "HTTP_PROXY": "socks5://127.0.0.1:40000",
            "WUZZUF_PROXY_URL": "",
        }
        with patch.dict(os.environ, env_patch, clear=False):
            direct_sess = create_browser_session(use_proxy=False)
            proxy_sess = create_browser_session(use_proxy=True)
            try:
                self.assertFalse(direct_sess.trust_env)
                self.assertEqual(direct_sess.proxies, {})
                self.assertFalse(proxy_sess.trust_env)
                self.assertEqual(
                    proxy_sess.proxies,
                    {"http": "socks5://127.0.0.1:40000", "https": "socks5://127.0.0.1:40000"},
                )
            finally:
                direct_sess.close()
                proxy_sess.close()

            transports = _build_wuzzuf_transports()
            try:
                self.assertEqual([label for label, _ in transports], ["direct", "warp-proxy"])
            finally:
                for _, sess in transports:
                    sess.close()

    def test_fetch_wuzzuf_falls_back_when_first_transport_gets_403_and_paces_requests(self):
        calls = []
        sleeps = []

        def fake_transport_fetcher(label, url, headers):
            calls.append((label, url, dict(headers)))
            if label == "direct":
                return HttpTextResult(text=None, status_code=403)
            return HttpTextResult(text=SAMPLE_HTML, status_code=200)

        jobs = fetch_wuzzuf(
            search_urls=[
                "https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt",
                "https://wuzzuf.net/a/Android-Jobs-in-Egypt",
            ],
            request_delay=2.0,
            transport_fetcher=fake_transport_fetcher,
            transport_labels=("direct", "warp-proxy"),
            sleep_fn=sleeps.append,
        )

        self.assertEqual(len(jobs), 2)
        # Slept once between page 1 and page 2 (jittered around 2.0s)
        self.assertEqual(len(sleeps), 1)
        self.assertGreaterEqual(sleeps[0], 1.4)
        self.assertLessEqual(sleeps[0], 2.7)

        # Page 2 should use warp-proxy directly after switching active transport
        page2_calls = [c for c in calls if "Android-Jobs-in-Egypt" in c[1]]
        self.assertEqual(len(page2_calls), 1)
        self.assertEqual(page2_calls[0][0], "warp-proxy")
        self.assertEqual(page2_calls[0][2].get("Sec-Fetch-Mode"), "navigate")
        self.assertIn("wuzzuf.net", page2_calls[0][2].get("Referer", ""))

    def test_circuit_breaker_stops_early_and_triggers_sitemap_check(self):
        sample_sitemap = """<?xml version="1.0" encoding="UTF-8"?>
        <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
            <url>
                <loc>https://wuzzuf.net/jobs/p/abc123-senior-backend-developer-acme-cairo-egypt</loc>
                <lastmod>2026-12-16T02:00:00+02:00</lastmod>
            </url>
            <url>
                <loc>https://wuzzuf.net/jobs/p/def456-flutter-developer-beta-giza-egypt</loc>
                <lastmod>2026-12-17T02:00:24+02:00</lastmod>
            </url>
        </urlset>
        """
        count, latest = parse_wuzzuf_sitemap_stats(sample_sitemap)
        self.assertEqual(count, 2)
        self.assertEqual(latest, "2026-12-17T02:00:24+02:00")

        requested_urls = []

        def fake_transport_fetcher(label, url, headers):
            requested_urls.append((label, url))
            if "sitemap" in url:
                return HttpTextResult(text=sample_sitemap, status_code=200)
            return HttpTextResult(text=None, status_code=403)

        jobs = fetch_wuzzuf(
            search_urls=[
                "https://wuzzuf.net/a/url-1",
                "https://wuzzuf.net/a/url-2",
                "https://wuzzuf.net/a/url-3",
                "https://wuzzuf.net/a/url-4",
                "https://wuzzuf.net/a/url-5",
            ],
            max_consecutive_failures=2,
            check_sitemap_on_empty=True,
            transport_fetcher=fake_transport_fetcher,
            transport_labels=("direct",),
        )

        self.assertEqual(jobs, [])
        category_hits = [u for _, u in requested_urls if "/a/url-" in u]
        sitemap_hits = [u for _, u in requested_urls if "sitemap" in u]
        # Circuit breaker stops at 2 failed category URLs instead of trying all 5
        self.assertEqual(len(category_hits), 2)
        self.assertGreaterEqual(len(sitemap_hits), 1)

        sitemap_results = check_wuzzuf_sitemaps(
            sitemap_urls=("https://wuzzuf.net/sitemap-job-1.xml",),
            transport_fetcher=lambda lbl, u: HttpTextResult(text=sample_sitemap, status_code=200),
            transport_labels=("direct",),
        )
        self.assertEqual(len(sitemap_results), 1)
        self.assertTrue(sitemap_results[0].reachable)
        self.assertEqual(sitemap_results[0].job_urls_count, 2)


if __name__ == "__main__":
    unittest.main()
