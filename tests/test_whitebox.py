"""WHITE-BOX tests: call internal functions and cover their code branches."""
import unittest

from base import BaseTest


class WhiteBoxTests(BaseTest):
    def setUp(self):
        super().setUp()
        self.signup()
        self.el("mainSearchInput")

    def js(self, code):
        return self.d.execute_script(code)

    def test_01_formatTime_branches(self):
        self.assertEqual(self.js("return [formatTime(NaN), formatTime(-1), formatTime(5), formatTime(75)]"),
                         ["00:00", "00:00", "00:05", "01:15"])

    def test_02_esc_special_and_null(self):
        self.assertEqual(self.js("""return [esc(null), esc('<a&"' + String.fromCharCode(39) + '>')]"""),
                         ["", "&lt;a&amp;&quot;&#39;&gt;"])

    def test_03_searchSongs_branches(self):
        self.assertEqual(self.js("return searchSongs('   ').length"), 0)
        self.assertEqual(self.js("return searchSongs(' INAAM ')[0].title"), "Inaam")
        self.assertTrue(self.js("return searchSongs('anuv').length > 0"))
        self.assertEqual(self.js("return searchSongs('zzzzqq').length"), 0)

    def test_04_storageGet_all_paths(self):
        result = self.js("""
            localStorage.removeItem('t');
            const missing = storageGet('t', 'F');
            localStorage.setItem('t', '{bad');
            const corrupt = storageGet('t', 'F');
            localStorage.setItem('t', '5');
            return [missing, corrupt, storageGet('t', 'F', v => v > 10), storageGet('t', 'F')];""")
        self.assertEqual(result, ["F", "F", "F", 5])

    def test_05_playQueue_rejects_bad_index(self):
        self.assertEqual(self.js(
            "playQueue([], 0); playQueue(songsDatabase, -1); playQueue(songsDatabase, 9999);"
            "return Player.queue.length"), 0)

    def test_06_volume_is_clamped(self):
        self.assertEqual(self.js(
            "applyVolume(5); const hi = Player.volume; applyVolume(-2); return [hi, Player.volume]"), [1, 0])


if __name__ == "__main__":
    unittest.main(verbosity=2)
