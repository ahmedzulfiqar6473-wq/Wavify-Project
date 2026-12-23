"""BLACK-BOX tests: only what a user types, clicks and sees."""
import unittest

from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys

from base import BaseTest


class BlackBoxTests(BaseTest):
    def test_01_empty_login_shows_error(self):
        self.d.find_element(By.CSS_SELECTOR, "#loginForm .auth-btn").click()
        self.assertIn("enter your email", self.el("loginError").text)

    def test_02_signup_opens_dashboard(self):
        self.signup()
        self.assertTrue(self.el("mainSearchInput").is_displayed())

    def test_03_local_song_plays(self):
        self.signup()
        self.el("mainSearchInput").send_keys("Inaam")
        self.dropdown_item("Inaam").click()
        self.assert_playing()
        self.assertEqual(self.el("playerTitle").text, "Inaam")

    def test_04_online_song_plays_full_length(self):
        self.signup()
        self.el("mainSearchInput").send_keys("love")
        try:
            self.dropdown_item("Online").click()
        except TimeoutException:
            self.fail("No online songs: check AUDIUS_API_KEY, internet and browser console")
        self.assert_playing()
        src = self.d.execute_script("return document.getElementById('audioPlayer').src")
        self.assertIn("api.audius.co", src)
        duration = self.d.execute_script("return document.getElementById('audioPlayer').duration")
        self.assertGreater(duration, 31, "Track is only preview length")


    def test_05_invalid_email(self):
        self.el("loginEmail").send_keys("abc")
        self.el("loginPassword").send_keys("secret123", Keys.ENTER)
        self.assertIn("valid email", self.el("loginError").text)

    def test_06_short_password(self):
        self.el("showSignup").click()
        self.el("signupName").send_keys("Test")
        self.el("signupEmail").send_keys("a@b.com")
        self.el("signupPassword").send_keys("12345", Keys.ENTER)
        self.assertIn("at least 6", self.el("signupError").text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
