import os
import unittest
from unittest.mock import patch

from sources.http_utils import HttpTextResult, create_browser_session
from sources.wuzzuf import (
    _build_wuzzuf_transports,
    _with_start,
    check_wuzzuf_sitemaps,
    fetch_wuzzuf,
    fetch_wuzzuf_via_tavily,
    parse_wuzzuf_html,
    parse_wuzzuf_search_result,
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

    def test_parse_wuzzuf_search_result_handles_real_wuzzuf_titles_and_filters_non_jobs(self):
        standard = parse_wuzzuf_search_result({
            "url": "https://wuzzuf.net/jobs/p/oxiq6qk0egqn-erpnext-developer-our-education-cairo-egypt?utm_source=tavily",
            "title": "ERPNext Developer job at Our Education in Maadi, Cairo – Apply on Wuzzuf",
            "content": "Apply for a ERPNext Developer at Our Education in Maadi, Cairo today. Full Time. Explore job IT/Software Development job opportunities in leading companies & grow your career with Wuzzuf | Egypt",
        })
        self.assertIsNotNone(standard)
        self.assertEqual(standard.title, "ERPNext Developer")
        self.assertEqual(standard.company, "Our Education")
        self.assertEqual(standard.location, "Maadi, Cairo, Egypt")
        self.assertEqual(standard.url, "https://wuzzuf.net/jobs/p/oxiq6qk0egqn-erpnext-developer-our-education-cairo-egypt")
        self.assertIn("Full Time", standard.job_type)
        self.assertIn("IT/Software Development", standard.tags)
        self.assertEqual(getattr(standard, "source_job_id"), "oxiq6qk0egqn-erpnext-developer-our-education-cairo-egypt")

        internship = parse_wuzzuf_search_result({
            "url": "https://wuzzuf.net/internship/puxckmokc95s-it-dt-trainee-hayat-giza-egypt",
            "title": "IT / DT Trainee at Hayat| 6th of October, Giza on Wuzzuf | Egypt",
            "content": "Internship opportunity. Work From Home.",
        })
        self.assertIsNotNone(internship)
        self.assertEqual(internship.title, "IT / DT Trainee")
        self.assertEqual(internship.company, "Hayat")
        self.assertEqual(internship.location, "6th of October, Giza, Egypt")
        self.assertIn("Internship", internship.job_type)
        self.assertTrue(internship.is_remote)

        confidential_truncated = parse_wuzzuf_search_result({
            "url": "https://wuzzuf.net/jobs/p/vrn3xoqjkp3g-mid-level-backend-engineer-confidential-cairo-egypt",
            "title": "Mid-level Backend Engineer (Node.js & NestJS) job at ...",
            "content": "Apply for a Mid-level Backend Engineer (Node.js & NestJS) at confidential Company in Cairo, Egypt today.",
        })
        self.assertIsNotNone(confidential_truncated)
        self.assertEqual(confidential_truncated.title, "Mid-level Backend Engineer (Node.js & NestJS)")
        self.assertEqual(confidential_truncated.company, "Confidential")
        self.assertEqual(confidential_truncated.location, "Cairo, Egypt")

        # Category and career pages must be ignored
        self.assertIsNone(parse_wuzzuf_search_result({
            "url": "https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt",
            "title": "Software Development Jobs in Egypt | WUZZUF",
            "content": "Browse jobs",
        }))
        self.assertIsNone(parse_wuzzuf_search_result({
            "url": "https://wuzzuf.net/jobs/careers/Valeo-Egypt-123",
            "title": "Jobs and Careers at Valeo Egypt | WUZZUF",
            "content": "Company profile",
        }))

    def test_fetch_wuzzuf_via_tavily_uses_basic_1_credit_depth_and_deduplicates(self):
        captured_calls = []

        def fake_post(url, payload, headers):
            captured_calls.append((url, dict(payload), dict(headers)))
            return {
                "results": [
                    {
                        "url": "https://wuzzuf.net/jobs/p/xvwupwle1kqf-senior-backend-developer-lucentia-llc-alexandria-egypt",
                        "title": "Senior Backend Developer job at Lucentia LLC in Alexandria, Egypt – Apply on Wuzzuf",
                        "content": "Apply for a Senior Backend Developer at Lucentia LLC in Alexandria, Egypt today. Remote.",
                    },
                    {
                        "url": "https://wuzzuf.net/a/Software-Development-Jobs-in-Egypt",
                        "title": "Software Development Jobs in Egypt",
                        "content": "Category page",
                    },
                ]
            }

        jobs = fetch_wuzzuf_via_tavily(
            api_key="tvly-test-key",
            queries=("query one", "query two"),
            time_range="week",
            max_results_per_query=20,
            post_fn=fake_post,
        )

        self.assertEqual(len(captured_calls), 2)
        req_url, payload, headers = captured_calls[0]
        self.assertEqual(req_url, "https://api.tavily.com/search")
        self.assertEqual(headers.get("Authorization"), "Bearer tvly-test-key")
        self.assertEqual(payload.get("search_depth"), "basic")
        self.assertEqual(payload.get("include_domains"), ["wuzzuf.net"])
        self.assertEqual(payload.get("time_range"), "week")
        self.assertFalse(payload.get("include_answer"))

        # Deduplicated across both queries and passed downstream runtime filters
        self.assertEqual(len(jobs), 1)
        self.assertEqual(jobs[0].title, "Senior Backend Developer")
        self.assertEqual(jobs[0].company, "Lucentia LLC")
        self.assertTrue(jobs[0].is_remote)

    def test_saudi_sitemap_urls_are_counted(self):
        saudi_xml = """<urlset>
          <url><loc>https://wuzzuf.net/sa/jobs/p/123-software-engineer-riyadh-saudi-arabia</loc><lastmod>2026-12-17T02:00:00+02:00</lastmod></url>
        </urlset>"""
        count, latest = parse_wuzzuf_sitemap_stats(saudi_xml)
        self.assertEqual(count, 1)
        self.assertEqual(latest, "2026-12-17T02:00:00+02:00")


if __name__ == "__main__":
    unittest.main()
