"""Run with: python3 -m unittest discover scripts"""

import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location(
    "fetch_bus_service_hours",
    Path(__file__).with_name("fetch-bus-service-hours.py"),
)
hours = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hours)


class Windows(unittest.TestCase):
    def test_merges_days_that_share_a_span(self):
        windows = hours.windows_for({1: (5 * 60 + 35, 24 * 60 + 45), 7: (5 * 60 + 35, 24 * 60 + 45)})
        self.assertEqual(windows, [{"days": [1, 7], "from": "05:35", "to": "00:45"}])

    def test_keeps_a_single_departure(self):
        windows = hours.windows_for({6: (7 * 60, 7 * 60)})
        self.assertEqual(windows, [{"days": [6], "from": "07:00", "to": "07:00"}])

    def test_drops_an_end_before_its_start(self):
        self.assertEqual(hours.windows_for({1: (10 * 60, 9 * 60)}), [])
