#!/usr/bin/env python3
"""Check generated routes, SEO directives and unchanged copy after an Astro build."""
import argparse
import json
import re
import unicodedata
from urllib.robotparser import RobotFileParser
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
import xml.etree.ElementTree as ET

ORIGIN = 'https://munusshih.com'
PERSON_ID = ORIGIN + '/about/#person'
CHINESE_NAME = '木那斯'
PROFILES = {
    'https://www.pratt.edu/people/munus-shih/',
    'https://platform.coop/people/munus-shih/',
    'https://github.com/munusshih',
    'https://orcid.org/0009-0002-7314-1587',
    'https://www.instagram.com/munusshih/',
    'https://linkedin.com/in/munusshih',
}
UTILITY = {'/404.html', '/calendar', '/sketches/pattern'}

class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.canonical = []
        self.lang = None
        self.bio_languages = []
        self.bio_switch = []
        self.bio_text = {}
        self.current_bio = None
        self.home_diagram = []
        self.meta = {}
        self.h1 = 0
        self.text = []
        self.skip = 0
        self.videos = []
        self.images = []
        self.projects = []
        self.links = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'html': self.lang = a.get('lang')
        if tag == 'article' and a.get('id', '').startswith('bio-'):
            self.bio_languages.append((a['id'], a.get('lang')))
            self.current_bio = self.bio_text.setdefault(a['id'], [])
        if tag == 'input' and a.get('name') == 'bio-language':
            self.bio_switch.append((a.get('value'), a.get('aria-controls'), 'checked' in a))
        if tag == 'a' and 'data-trinity-link' in a:
            self.home_diagram.append(a.get('href'))
        if tag in {'script', 'style', 'noscript'}:
            self.skip += 1
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical.append(a.get('href'))
        if tag == 'meta':
            self.meta[a.get('name', a.get('property'))] = a.get('content', '')
        if tag == 'a': self.links.append(a.get('href', ''))
        if tag == 'article' and 'research-project' in a.get('class', '').split():
            self.projects.append((a['id'], a['aria-label']))
        if tag == 'h1': self.h1 += 1
        if not self.skip:
            if tag == 'video': self.videos.append(a)
            if tag == 'img': self.images.append(a)
        if tag == 'video': self.skip += 1

    def handle_endtag(self, tag):
        if tag == 'article': self.current_bio = None
        if tag in {'script', 'style', 'noscript', 'video'}: self.skip = max(0, self.skip - 1)

    def handle_data(self, data):
        if not self.skip and self.current_bio is not None: self.current_bio.append(data)
        if not self.skip and data.strip(): self.text.append(' '.join(data.split()))

def check_schema(route, html, page, canonical, failures):
    blocks = re.findall(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', html, re.S)
    is_work = 'id="expand-article"' in html
    if route not in {'/', '/research', '/about'} and not is_work:
        return
    if len(blocks) != 1:
        failures.append(f'{route}: expected one JSON-LD block')
        return
    try:
        data = json.loads(blocks[0])
        if data.pop('@context') != 'https://schema.org':
            failures.append(f'{route}: invalid schema context')
        if route in {'/', '/about'}:
            if route == '/about':
                if data['@type'] != 'ProfilePage' or data['url'] != canonical or data['@id'] != canonical + '#profile':
                    failures.append(f'{route}: invalid profile entity linkage')
                if page.lang != 'en' or data.get('inLanguage') != ['en', 'zh-Hant']:
                    failures.append(f'{route}: inconsistent profile language')
                data = data['mainEntity']
                def normalize(value):
                    text = ''.join(c for c in value if unicodedata.category(c) != 'Cf')
                    return re.sub(r'\s+([,.;:!?])', r'\1', ' '.join(text.split()))
                if normalize(data['description']) not in normalize(''.join(page.bio_text.get('bio-en', []))):
                    failures.append(f'{route}: schema description is not visible in bio')
                if not set(data['sameAs']).issubset(page.links):
                    failures.append(f'{route}: profile missing from visible links')
            if data['@type'] != 'Person' or data['@id'] != PERSON_ID or data['url'] != ORIGIN + '/about/':
                failures.append(f'{route}: invalid person identity')
            if data['name'] != 'Munus Shih' or data['jobTitle'] != 'Assistant Professor' or data['affiliation']['name'] != 'Pratt Institute':
                failures.append(f'{route}: invalid name or affiliation')
            if not data['image'].startswith(ORIGIN + '/assets/') or set(data['sameAs']) != PROFILES:
                failures.append(f'{route}: check portrait and verified individual profiles')
            return data
        if route == '/research':
            items = data['itemListElement']
            if data['@type'] != 'ItemList' or len(items) != len(page.projects) or not items:
                failures.append('research: project list does not match articles')
            for pos, (entry, (slug, title)) in enumerate(zip(items, page.projects), 1):
                item = entry['item']
                if entry['position'] != pos or item['url'] != canonical + '#' + slug or item['name'] != title:
                    failures.append(f'research: invalid project link for {slug}')
                if item['contributor']['@id'] != PERSON_ID:
                    failures.append(f'research: invalid contributor for {slug}')
                if slug == 'p5-zine' and 'Iley Cao' not in item.get('creditText', ''):
                    failures.append('research: missing original p5.genzine credit')
                if slug in {'p5-book', 'p5-export', 'p5-zine'}:
                    if item['@type'] != 'SoftwareSourceCode' or item['codeRepository'] not in page.links:
                        failures.append(f'research: invalid source code for {slug}')
        elif data['@type'] != 'CreativeWork' or data['url'] != canonical or data['contributor']['@id'] != PERSON_ID:
            failures.append(f'{route}: invalid project linkage')
    except (AttributeError, KeyError, TypeError, ValueError) as error:
        failures.append(f'{route}: invalid JSON-LD ({error})')

def audit(directory, baseline=None, preview=False):
    pages, failures, warnings = [], [], []
    sitemap = set()
    people = {}
    titles, descriptions = {}, {}
    about_alias = None
    for file in directory.glob('sitemap-*.xml'):
        root = ET.parse(file).getroot()
        if root.tag.endswith('urlset'):
            sitemap.update(ORIGIN + '/' if e.text == ORIGIN else e.text for e in root.iter() if e.tag.endswith('loc'))
    for file in sorted(directory.rglob('*.html')):
        if 'assets' in file.relative_to(directory).parts: continue
        relative = file.relative_to(directory).as_posix()
        route = '/' if relative == 'index.html' else '/' + relative.removesuffix('/index.html')
        html = file.read_text()
        page = Page(html)
        canonical = None if route == '/404.html' else ORIGIN + route.rstrip('/') + '/'
        if page.canonical != ([canonical] if canonical else []):
            failures.append(f'{route}: canonical {page.canonical}')
        person = check_schema(route, html, page, canonical, failures)
        if person: people[route] = person
        if route == '/' and page.home_diagram != ['/work/', '/research/', '/teaching/', '/about/']:
            failures.append('home: missing practice diagram destinations')
        if route not in UTILITY:
            title = re.search(r'<title>(.*?)</title>', html, re.S)
            values = (('title', unescape(title[1]).strip() if title else '', titles),
                      ('description', page.meta.get('description', '').strip(), descriptions))
            for field, value, seen in values:
                if not value:
                    failures.append(f'{route}: empty {field}')
                elif value in seen:
                    failures.append(f'{route}: duplicate {field} with {seen[value]}')
                else:
                    seen[value] = route
                for tag in ('og:', 'twitter:'):
                    if page.meta.get(tag + field) != value:
                        failures.append(f'{route}: {tag}{field} does not match {field}')
        if route == '/':
            headings = re.findall(r'<h1\b[^>]*>(.*?)</h1>', html, re.S)
            if len(headings) != 1 or not all(t in headings[0] for t in ('Munus Shih', 'designer', 'educator', 'creative technologist')):
                failures.append('home: expected one identity heading in the introduction')
        if route == '/about/zh-hant' or '/about/zh-hant' in html:
            failures.append(f'{route}: unexpected standalone Chinese About route or link')
        if route == '/about':
            if '/resume/' not in page.links:
                failures.append('about: missing direct link to the CV at /resume/')
            if 'hreflang=' in html:
                failures.append('about: one canonical page should not advertise alternate language URLs')
            expected_bios = [('bio-en', 'en'), ('bio-zh-hant', 'zh-Hant')]
            if page.bio_switch != [('en', 'bio-en', True), ('zh-Hant', 'bio-zh-hant', False)]:
                failures.append('about: missing or incorrect biography language controls')
            names = (person or {}).get('alternateName')
            if (isinstance(names, list) and len(names) == 2 and names[0] == CHINESE_NAME
                    and isinstance(names[1], str) and names[1] and names[1] != CHINESE_NAME):
                about_alias = names[1]
            elif names != CHINESE_NAME:
                failures.append('about: check preferred name and optional profile alias')
            zh_bio = ''.join(page.bio_text.get('bio-zh-hant', [])).strip()
            if not zh_bio.startswith(f'{CHINESE_NAME}（Munus Shih）'):
                failures.append('about: incorrect Traditional Chinese signature')
            en_bio = ''.join(page.bio_text.get('bio-en', [])).strip()
            if not en_bio.startswith('Munus Shih (he/they)') or CHINESE_NAME in en_bio:
                failures.append('about: check English signature and pronouns')
            if re.search(r'<a[^>]*1883magazine[^>]*>[^<]*(?:<[^>]+>)*[^<]*(?:New York Review of Books|紐約書評)', html):
                failures.append('about: NYRB client name links to the wrong publication')
            if page.bio_languages != expected_bios:
                failures.append('about: unexpected biography articles or language tags')
        if route == '/research':
            if 'description-preview' in html or html.count('class="project-description ') != len(page.projects):
                failures.append('research: expected one description per project')
        if route in {'/', '/about', '/resume'}:
            if 'Solidarity AI (Upcoming)' in html or 'preparing to participate in Solidarity AI' in ' '.join(page.text):
                failures.append(f'{route}: expired Solidarity AI status')
        if route in {'/', '/work', '/research'}:
            labels = [i.get('alt') for i in page.images] + [v.get('aria-label') for v in page.videos]
            if any(not label or '](' in label or len(label) > 200 for label in labels):
                failures.append(f'{route}: missing media label, raw Markdown or project copy in alt text')
        if any(link and not link.endswith('/') and ORIGIN + link + '/' in sitemap for link in page.links):
            failures.append(f'{route}: internal link missing trailing slash')
        noindex = 'noindex' in page.meta.get('robots', '')
        if noindex != (preview or route in UTILITY): failures.append(f'{route}: incorrect noindex')
        if (canonical in sitemap) != (route not in UTILITY): failures.append(f'{route}: sitemap inclusion')
        for key in ['og:url', 'twitter:url']:
            if page.meta.get(key) != canonical: failures.append(f'{route}: incorrect {key}')
        if page.h1 != 1 and route not in UTILITY: warnings.append(f'{route}: {page.h1} H1 elements (copy/semantics deferred)')
        if baseline and (baseline / relative).exists():
            old = Page((baseline / relative).read_text())
            if old.text != page.text: failures.append(f'{route}: visible text changed')
            if old.meta.get('description') != page.meta.get('description'): failures.append(f'{route}: description changed')
        for video in page.videos:
            if 'autoplay' in video or video.get('preload') != 'none' or video.get('src') or not video.get('data-src'):
                failures.append(f'{route}: video downloads before visibility')
        pages.append({'route': route, 'canonical': canonical, 'noindex': noindex, 'h1': page.h1, 'textCharacters': sum(map(len, page.text)), 'videos': len(page.videos), 'images': len(page.images), 'imagesWithDimensions': sum(bool(i.get('width') and i.get('height')) for i in page.images)})
    home = people.get('/', {})
    about = dict(people.get('/about', {}))
    if about_alias:
        # About can have one additional alias. It must occur only in the profile data.
        about['alternateName'] = CHINESE_NAME
        for file in directory.rglob('*.html'):
            relative = file.relative_to(directory).as_posix()
            expected_count = 1 if relative == 'about/index.html' else 0
            if unescape(file.read_text()).count(about_alias) != expected_count:
                failures.append(f'{relative}: name outside About structured data')
    if home.get('alternateName') != CHINESE_NAME or home != about:
        failures.append('home and about must describe the same person')
    expected = {p['canonical'] for p in pages if p['route'] not in UTILITY}
    if sitemap != expected: failures.append(f'sitemap mismatch: {sitemap.symmetric_difference(expected)}')
    robots = RobotFileParser()
    robots.parse((directory / 'robots.txt').read_text().splitlines())
    if robots.site_maps() != [ORIGIN + '/sitemap-index.xml']: failures.append('robots sitemap host mismatch')
    for agent in ('Googlebot', 'Bingbot', 'OAI-SearchBot'):
        if any(not robots.can_fetch(agent, url) for url in expected):
            failures.append(f'robots.txt blocks {agent} from a canonical URL')
    return {'pages': pages, 'failures': failures, 'warnings': warnings, 'sitemapUrls': len(sitemap)}

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--dir', type=Path, default=Path('dist'))
    p.add_argument('--baseline', type=Path)
    p.add_argument('--preview', action='store_true')
    p.add_argument('--output', type=Path)
    args = p.parse_args()
    report = audit(args.dir, args.baseline, args.preview)
    if args.output: args.output.write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    raise SystemExit(bool(report['failures']))
