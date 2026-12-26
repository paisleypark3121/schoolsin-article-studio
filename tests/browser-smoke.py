import re,pathlib,os
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text();css=(root/'css/style.css').read_text();html=html.replace('<link rel="stylesheet" href="css/style.css">','<style>'+css+'</style>')
html=re.sub(r'<script[^>]*></script>','',html)
manager=re.sub(r'\bexport\s+','',(root/'js/document-manager.js').read_text());app=re.sub(r'^import .*?;\n','',(root/'js/app.js').read_text(),count=1)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox']);page=browser.new_page(viewport={'width':1440,'height':1000});errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('console',lambda msg: print('console:',msg.type,msg.text[:180]) if msg.type=='error' and 'sandboxed' not in msg.text else None)
 page.set_content(html,wait_until='load')
 for src in ['vendor/prism/prism.js','js/math-config.js','vendor/mathjax/tex-svg.js','js/example.js']:
  page.add_script_tag(content=(root/src).read_text())
 page.add_script_tag(content=manager+'\n'+app)
 page.wait_for_timeout(500);frame=page.frame_locator('#visual-frame');frame.locator('h2[contenteditable=true]').wait_for(timeout=10000)
 page.wait_for_function("document.querySelector('#visual-frame').contentDocument.querySelectorAll('mjx-container').length===7",timeout=15000)
 original=page.locator('#source').input_value();print('initial',page.locator('#visual-count').inner_text())
 heading=frame.locator('h2[contenteditable=true]');heading.fill('Titolo modificato');assert page.locator('#source').input_value()==original.replace('Le funzioni sinusoidali','Titolo modificato')
 para=frame.locator('p.lead');para.click();para.press('Control+a');page.locator('[data-command=bold]').click();changed=page.locator('#source').input_value();print('format',re.search(r'<p class="lead">(.*?)</p>',changed).group(1)[:90]);assert '<b>' in changed or '<strong>' in changed
 inline=frame.locator('p').filter(has_text="L'ampiezza").first;inline.click();inline.press('End');inline.press('Space');inline.press('X');changed=page.locator('#source').input_value();assert r'\(A\)' in changed and r'\(\omega\)' in changed
 frame.locator('[data-sas-math]').first.dblclick();page.locator('#math-dialog').wait_for();page.locator('#math-input').fill(r'x(t)=2\cos(\omega t)');page.locator('#save-math').click();page.wait_for_function("document.querySelector('#source').value.includes('x(t)=2')")
 frame.locator('h2[contenteditable=true]').wait_for();changed=page.locator('#source').input_value()
 for tag in ['style','script']:assert re.search(fr'<{tag}>.*?</{tag}>',original,re.S).group()==re.search(fr'<{tag}>.*?</{tag}>',changed,re.S).group()
 assert 'data-sas-' not in changed and 'mjx-container' not in changed
 page.locator('#undo').click();assert 'x(t)=2' not in page.locator('#source').input_value();page.locator('#redo').click();assert 'x(t)=2' in page.locator('#source').input_value()
 # about:blank cannot resolve local asset URLs; disable preview MathJax for this in-memory test.
 page.locator('#settings').click();page.locator('#preview-math').uncheck();page.locator('#apply-settings').click()
 page.locator('[data-mode=preview]').click();pf=page.frame_locator('#preview-frame');pf.locator('#sas-wave-a').wait_for();pf.locator('#sas-wave-a').fill('1.7');assert pf.locator('#sas-wave-a-out').inner_text()=='1.7'
 page.locator('[data-mode=visual]').click();frame.locator('h2[contenteditable=true]').wait_for();frame.locator('h2').click();page.locator('#block-type').select_option('h3');frame.locator('h3').filter(has_text='Titolo modificato').wait_for();assert '<h3>Titolo modificato</h3>' in page.locator('#source').input_value()
 frame.locator('h3').filter(has_text='Titolo modificato').click();page.locator('#add-paragraph').click();frame.locator('p').filter(has_text='Nuovo paragrafo.').wait_for();assert '<p>Nuovo paragrafo.</p>' in page.locator('#source').input_value()
 page.locator('#import').click();page.locator('#import-text').fill('<!doctype html><html><head><title>Test</title></head><body><p>Testo</p><script>document.body.dataset.ran="yes";</script></body></html>');page.locator('#confirm-import').click();frame.locator('p[contenteditable=true]').wait_for();assert frame.locator('body').get_attribute('data-ran') is None
 page.locator('[data-mode=preview]').click();pf.locator('body[data-ran=yes]').wait_for()
 page.set_viewport_size({'width':390,'height':844});page.locator('[data-mode=split]').click();frame.locator('p[contenteditable=true]').wait_for();assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 print('PAGE ERRORS',errors);assert not errors;browser.close()
