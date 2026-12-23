import importlib.machinery
import importlib.util
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

loader = importlib.machinery.SourceFileLoader("cq", str(Path(__file__).resolve().parents[1] / "bin/cq"))
spec = importlib.util.spec_from_loader(loader.name, loader)
cq = importlib.util.module_from_spec(spec)
loader.exec_module(cq)


def window(used, reset=5000, duration=300):
    return {"windowDurationMins": duration, "usedPercent": used, "resetsAt": reset}


class QuotaTests(unittest.TestCase):
    def test_thresholds_and_window(self):
        self.assertEqual(cq.quota_alerts([window(89, 5000)], 1000), [])
        self.assertEqual([e[1] for e in cq.quota_alerts([window(90, 4600)], 1000)], ["low", "near-reset"])
        self.assertEqual([e[1] for e in cq.quota_alerts([window(100, 4600)], 1000)], ["exhausted"])
        self.assertEqual(cq.quota_alerts([window(99, 900), window(100, 2000, 10080)], 1000), [])
        self.assertEqual(cq.quota_alerts([window(None)], 1000), [])

    def test_once_per_window_and_retry(self):
        with tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {"XDG_STATE_HOME": temp}):
            results = [("codex1", [window(90, 4500)], None)]
            with patch.object(cq, "send_notification", return_value=False) as send:
                self.assertFalse(cq.notify_results(results, 1000))
                send.assert_called_once()
            with patch.object(cq, "send_notification", return_value=True) as send:
                self.assertTrue(cq.notify_results(results, 1000))
                self.assertTrue(cq.notify_results(results, 1000))
                send.assert_called_once()
                cq.notify_results([("codex1", [window(100, 4500)], None)], 1000)
                self.assertEqual(send.call_count, 2)
                cq.notify_results([("codex1", [window(90, 9000)], None)], 5500)
                self.assertEqual(send.call_count, 3)

    def test_dry_run_does_not_write_or_send(self):
        with tempfile.TemporaryDirectory() as temp, patch.dict(os.environ, {"XDG_STATE_HOME": temp}):
            with patch.object(cq, "send_notification") as send:
                cq.notify_results([("codex1", [window(99, 4500)], None)], 1000, dry_run=True)
                send.assert_not_called()
                self.assertEqual(list(Path(temp).iterdir()), [])


if __name__ == "__main__":
    unittest.main()
