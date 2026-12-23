"""Shared Selenium setup for both test files."""
import functools, os, threading, time, unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

from selenium import webdriver
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class BaseTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        handler = functools.partial(Quiet, directory=ROOT)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = "http://127.0.0.1:%d/" % cls.server.server_port

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def setUp(self):
        opts = webdriver.ChromeOptions()
        opts.add_argument("--autoplay-policy=no-user-gesture-required")
        opts.add_argument("--window-size=1400,900")
        if os.environ.get("HEADLESS"):
            opts.add_argument("--headless=new")
            opts.add_argument("--no-sandbox")
        opts.page_load_strategy = "eager"
        service = None
        if os.environ.get("CHROMEDRIVER"):
            service = webdriver.ChromeService(os.environ["CHROMEDRIVER"])
        if os.environ.get("CHROME_BIN"):
            opts.binary_location = os.environ["CHROME_BIN"]
        self.d = webdriver.Chrome(options=opts, service=service)
        self.wait = WebDriverWait(self.d, 15)
        self.d.get(self.url + "index.html")

    def tearDown(self):
        self.d.quit()

    # ---------- helpers ----------
    def el(self, element_id):
        return self.wait.until(EC.visibility_of_element_located((By.ID, element_id)))

    def signup(self):
        self.el("showSignup").click()
        self.el("signupName").send_keys("Test User")
        self.el("signupEmail").send_keys("test%d@example.com" % int(time.time() * 1000))
        self.el("signupPassword").send_keys("secret123", Keys.ENTER)
        self.wait.until(EC.url_contains("dashboard.html"))

    def dropdown_item(self, text):
        xpath = "//div[@id='searchDropdown']//div[contains(@class,'dropdown-item')][contains(.,'%s')]" % text
        return self.wait.until(EC.element_to_be_clickable((By.XPATH, xpath)))

    def assert_playing(self):
        self.wait.until(lambda d: d.execute_script(
            "const a=document.getElementById('audioPlayer'); return !a.paused && a.currentTime > 0.5"))
