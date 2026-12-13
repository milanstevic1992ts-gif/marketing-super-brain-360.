import tempfile, unittest
from pathlib import Path
from probe import meminfo, pressure, gpu_rows, sample


class ProbeTests(unittest.TestCase):
    def test_meminfo(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'meminfo'
            p.write_text('MemTotal: 11264 kB\nMemAvailable: 8192 kB\nSwapTotal: 2048 kB\nSwapFree: 1024 kB\n')
            self.assertEqual(meminfo(p)['MemAvailable'],8)
    def test_missing_memory(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'meminfo'; p.write_text('MemTotal: 1024 kB\n')
            with self.assertRaises(ValueError): meminfo(p)
    def test_pressure(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'pressure'; p.write_text('some avg10=1.20 avg60=0.00 total=0\n')
            self.assertEqual(pressure(p),1.2)
    def test_missing_pressure(self):
        with tempfile.TemporaryDirectory() as d: self.assertIsNone(pressure(Path(d)/'missing'))
    def test_gpu(self): self.assertEqual(gpu_rows('0, 8192, 6000, 45, 10\n')[0]['freeMiB'],6000)
    def test_invalid_gpu(self):
        with self.assertRaises(ValueError): gpu_rows('0, 8192, 9000, 45, 10')
    def test_duplicate_gpu(self):
        with self.assertRaises(ValueError): gpu_rows('0,8192,6000,45,10\n0,8192,6000,45,10')
    def test_actual_linux_sample(self):
        s=sample('.')
        self.assertGreater(s['memTotalMiB'],0)
        self.assertGreater(s['cpuAffinityCount'],0)
        self.assertFalse(s['admissionAuthorized'])


if __name__=='__main__': unittest.main()
