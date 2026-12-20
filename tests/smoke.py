from playwright.sync_api import sync_playwright
from pathlib import Path
import fitz
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 c=b.new_context(viewport={'width':1450,'height':900})
 page=c.new_page();errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 # Tailwind is external in existing project. Use a stub only if network is unavailable.
 page.route('https://cdn.tailwindcss.com/**',lambda route:route.fulfill(body='window.tailwind={config:{}}',content_type='application/javascript'))
 page.route('https://cdn.tailwindcss.com/',lambda route:route.fulfill(body='window.tailwind={config:{}}',content_type='application/javascript'))
 base='http://127.0.0.1:8765/'
 page.goto(base+'index.html',wait_until='domcontentloaded');page.wait_for_timeout(200)
 print('INDEX',page.title(),page.locator('body').inner_text()[:150],errors)
 page.goto(base+'matriz_resultados.html?fase=FINAL',wait_until='domcontentloaded')
 page.wait_for_timeout(100)
 print('MATRIX',page.locator('#body tr').count(),page.locator('#body').inner_text()[-220:],errors)
 assert page.locator('#body tr').count()==3
 page.locator('[data-action=aprovar]').nth(1).click()
 assert 'APROVADO(A)' in page.locator('#body tr').nth(1).locator('td').last.inner_text()
 page.reload(wait_until='domcontentloaded');assert 'APROVADO(A)' in page.locator('#body tr').nth(1).locator('td').last.inner_text()
 page.goto(base+'consolidado_final.html',wait_until='domcontentloaded')
 print('CONSOLIDADO SELECTS',page.locator('select').count(),page.locator('body').inner_text()[:150],errors)
 print('SELECT IDs',page.locator('select').evaluate_all('(els)=>els.map(e=>[e.id,e.value,[...e.options].map(o=>o.value)])'))
 page.locator('#term').select_option('2º Trimestre') if page.locator('#term').count() else None
 page.wait_for_timeout(100)
 print('REPORTS',page.locator('.report').count())
 if page.locator('.report').count():
  page.pdf(path='/tmp/eema_consolidado_test.pdf',prefer_css_page_size=True,print_background=True)
  doc=fitz.open('/tmp/eema_consolidado_test.pdf');print('PDF PAGES',len(doc),[(round(p.rect.width),round(p.rect.height),len(p.get_text())) for p in doc])
 for url,btn in [('bilhetes_recuperacao.html?fase=RESULTADO_FINAL','#btnGerar'),('ata_final.html',None),('bilhetes.html','#btnGerar'),('listas_recuperacao.html',None),('ata.html',None)]:
  page.goto(base+url,wait_until='domcontentloaded')
  if btn:
   if page.locator('#selTurma').count(): page.locator('#selTurma').select_option('7R1')
   page.locator(btn).click();page.wait_for_timeout(150)
  print(url, page.locator('body').inner_text()[:110],errors)
 print('ERRORS:',errors)
 b.close()
