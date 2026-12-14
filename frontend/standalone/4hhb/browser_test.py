"""Optional deterministic browser acceptance. No real network/provider requests."""
import functools
import os
import threading
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

OUT = Path(__file__).resolve().parents[2] / 'dist-4hhb'

class PagesHeaders(SimpleHTTPRequestHandler):
    def end_headers(self):
        for line in (OUT / '_headers').read_text().splitlines():
            if line.startswith('  '):
                key, value = line.strip().split(': ', 1)
                self.send_header(key, value)
        super().end_headers()

    def log_message(self, *_args):
        pass

class StaticHemoglobinBrowser(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(PagesHeaders, directory=str(OUT)))
        cls.base = 'http://127.0.0.1:' + str(cls.server.server_port)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.runner = sync_playwright().start()
        cls.browser = cls.runner.chromium.launch(
            executable_path=os.environ.get('GENOPEDIA_TEST_BROWSER'),
            args=['--no-sandbox', '--disable-webgl'],
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.runner.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def render(self, *, fallback, width):
        with self.browser.new_context(viewport={'width': width, 'height': 900}) as ctx:
            page = ctx.new_page()
            offsite, requests, errors = [], [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            def route_handler(route):
                if not route.request.url.startswith(self.base + '/'):
                    offsite.append(route.request.url)
                    route.abort()
                    return
                route.continue_()
            page.route('**/*', route_handler)
            page.on('request', lambda request: requests.append(urlsplit(request.url).path))
            if fallback:
                page.route('**/hemoglobin-viewer.wasm', lambda route: route.abort())
            page.goto(self.base + '/', wait_until='domcontentloaded')
            expect(page.get_by_role('heading', name='Human hemoglobin 4HHB')).to_be_visible()
            expect(page.locator('[data-projection-backend]')).to_have_attribute(
                'data-projection-backend', 'js' if fallback else 'wasm')
            expect(page.get_by_role('link', name='RCSB PDB entry')).to_have_attribute(
                'href', 'https://www.rcsb.org/structure/4HHB')
            expect(page.get_by_text('Archived prediction', exact=False)).to_have_count(0)
            trace = page.get_by_role('img', name='Experimental 4HHB backbone')
            self.assertGreater(trace.locator('line').count(), 500)
            yaw = page.get_by_role('slider', name='Yaw')
            yaw.focus()
            page.keyboard.press('End')
            expect(yaw).to_have_value('180')
            def coordinates():
                return trace.locator('line').evaluate_all(
                    "(nodes) => nodes.map(n=>['x1','y1','x2','y2'].map(k=>Number(n.getAttribute(k))))")
            all_coords = coordinates()
            expect(page.get_by_role('slider', name='Yaw')).to_have_attribute('aria-valuetext', '180 degrees')
            expect(page.get_by_role('heading', name='Rotate the human hemoglobin backbone', level=2)).to_be_visible()
            selector = page.get_by_role('combobox', name='Chain view')
            expect(selector).to_have_value('all')
            expect(trace.locator('line')).to_have_count(570)
            selector.select_option('beta')
            expect(trace.locator('line')).to_have_count(290)
            expect(page.get_by_text('Chain B · beta')).to_be_visible()
            expect(page.get_by_text('Chain A · alpha')).to_have_count(0)
            beta_coords = coordinates()
            selector.select_option('alpha')
            expect(trace.locator('line')).to_have_count(280)
            expect(page.get_by_text('Chain B · beta')).to_have_count(0)
            alpha_coords = coordinates()
            selector.select_option('all')
            expect(trace.locator('line')).to_have_count(570)
            self.assertTrue(page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            self.assertEqual(offsite, [])
            self.assertEqual(errors, [])
            self.assertIn('/wasm/hemoglobin-viewer.wasm', requests)
            self.assertTrue(all(p == '/' or p.startswith('/assets/') or p == '/wasm/hemoglobin-viewer.wasm' for p in requests))
            return [all_coords, alpha_coords, beta_coords]

    def test_only_local_assets_with_csp_wasm_and_js_fallback(self):
        wasm = self.render(fallback=False, width=1440)
        fallback = self.render(fallback=True, width=390)
        for wasm_chain, fallback_chain in zip(wasm, fallback, strict=True):
            for actual, alternate in zip(wasm_chain, fallback_chain, strict=True):
                for a, b in zip(actual, alternate, strict=True):
                    self.assertAlmostEqual(a, b, places=10)

    def test_localized_viewer_controls_links_and_state(self):
        samples = {
            'en': ('Human hemoglobin 4HHB', 'Yaw', 'Reset rotation', 'RCSB PDB entry'),
            'ar': ('الهيموغلوبين البشري 4HHB', 'دوران أفقي', 'إعادة ضبط الدوران', 'سجل RCSB PDB'),
            'fr': ('Hémoglobine humaine 4HHB', 'Rotation horizontale', 'Réinitialiser la rotation', 'Fiche RCSB PDB'),
            'es': ('Hemoglobina humana 4HHB', 'Giro horizontal', 'Restablecer el giro', 'Ficha de RCSB PDB'),
            'de': ('Menschliches Hämoglobin 4HHB', 'Horizontale Drehung', 'Drehung zurücksetzen', 'Eintrag in der RCSB PDB'),
            'ru': ('Гемоглобин человека 4HHB', 'Горизонтальный поворот', 'Сбросить поворот', 'Запись RCSB PDB'),
            'hi': ('मानव हीमोग्लोबिन 4HHB', 'क्षैतिज घुमाव', 'घुमाव रीसेट करें', 'RCSB PDB प्रविष्टि'),
            'zh-hans': ('人血红蛋白 4HHB', '水平旋转', '重置旋转', 'RCSB PDB 条目'),
        }
        for width in [320, 390, 1440]:
            with self.subTest(width=width), self.browser.new_context(viewport={'width': width, 'height': 900}) as ctx:
                page = ctx.new_page()
                offsite, errors = [], []
                def enforce_local(route):
                    if not route.request.url.startswith(self.base + '/'):
                        offsite.append(route.request.url)
                        return route.abort()
                    return route.continue_()
                page.route('**/*', enforce_local)
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(self.base + '/?lang=de')
                expect(page.get_by_role('heading', name=samples['de'][0])).to_be_visible()
                expect(page.get_by_text('Röntgenbeugung, 1,74 Å', exact=False)).to_be_visible()
                expect(page.get_by_role('link', name='Installieren oder herunterladen')).to_have_attribute(
                    'href', 'https://atlasworkbench.pages.dev/install/genopedia/?lang=de')
                expect(page.locator('#subunit')).to_have_value('all')
                expect(page.get_by_role('slider', name=samples['de'][1])).to_have_attribute('aria-valuetext', '26 Grad')
                page.locator('#subunit').select_option('beta')
                expect(page.get_by_role('checkbox')).to_have_count(0)
                page.get_by_role('slider', name=samples['de'][1]).focus()
                page.keyboard.press('End')
                for key, (title, yaw, reset, source) in samples.items():
                    with self.subTest(locale=key):
                        page.locator('#locale').select_option(key)
                        expect(page.locator('html')).to_have_attribute('lang', key if key != 'zh-hans' else 'zh-Hans')
                        expect(page.locator('html')).to_have_attribute('dir', 'rtl' if key == 'ar' else 'ltr')
                        expect(page.get_by_role('heading', name=title)).to_be_visible()
                        expect(page.get_by_role('slider', name=yaw)).to_have_value('180')
                        expect(page.get_by_role('button', name=reset)).to_be_visible()
                        expect(page.locator('#subunit')).to_have_value('beta')
                        expect(page.get_by_role('img').locator('line')).to_have_count(290)
                        expect(page.get_by_role('heading', level=2)).to_be_visible()
                        expect(page.get_by_role('link', name=source)).to_have_attribute('href', 'https://www.rcsb.org/structure/4HHB')
                        expect(page.get_by_role('link', name='Fermi et al. (1984)')).to_have_attribute('href', 'https://doi.org/10.1016/0022-2836(84)90472-8')
                        expect(page.locator('a[href^="https://atlasworkbench.pages.dev/install/genopedia/"]')).to_have_attribute(
                            'href', 'https://atlasworkbench.pages.dev/install/genopedia/?lang=' + key)
                        self.assertTrue(page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
                expect(page.locator('[data-projection-backend]')).to_have_attribute('data-projection-backend', 'wasm')
                page.get_by_role('button', name=samples['zh-hans'][2]).click()
                expect(page.get_by_role('slider', name=samples['zh-hans'][1])).to_have_value('26')
                expect(page.get_by_role('slider', name=samples['zh-hans'][1])).to_have_attribute('aria-valuetext', '26度')
                self.assertEqual(urlsplit(page.url).query, 'lang=zh-hans')
                page.reload()
                expect(page.get_by_role('heading', name=samples['zh-hans'][0])).to_be_visible()
                page.goto(self.base + '/?lang=__proto__')
                expect(page.get_by_role('heading', name=samples['en'][0])).to_be_visible()
                self.assertEqual(offsite, [])
                self.assertEqual(errors, [])

if __name__ == '__main__':
    unittest.main()
