# a whole game with N phones (no computer players): python3 test/t10.py N [vel]
import asyncio, sys, time, math, random, json
from playwright.async_api import async_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 2; VEL = int(sys.argv[2]) if len(sys.argv) > 2 else 8
WHO = ['ernest', 'paula', 'nico', 'violeta'][:N]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1243/chrome-linux64/chrome')
        ctx = await b.new_context(viewport={'width': 960, 'height': 540}); errs = []
        tv = await ctx.new_page(); tv.on('pageerror', lambda e: errs.append('TV ' + str(e) + ' ' + (e.stack or '')[:600]))
        await tv.goto(f'http://localhost:8765/index.html?vel={VEL}'); await tv.wait_for_timeout(900)
        sala = await tv.evaluate('__oca.sala()'); phones = {}; await tv.evaluate('audioOn()')
        for w in WHO:
            ph = await ctx.new_page(); await ph.set_viewport_size({'width': 390, 'height': 760}); ph.on('pageerror', lambda e: errs.append('PH ' + str(e)))
            await ph.goto(f'http://localhost:8765/mando.html?sala={sala}&local=1'); await ph.wait_for_timeout(400)
            await ph.evaluate(f"send({{t:'tria', who:'{w}'}})"); await ph.wait_for_timeout(200); phones[w] = ph
        await tv.bring_to_front(); await phones[WHO[0]].evaluate("send({t:'comenca'})"); t0 = time.time()
        seen = set(); shots = 0; prova = 0; pou = 0
        while time.time() - t0 < 560:
            st = await tv.evaluate("({sc:__oca.G.scene, ph:__oca.G.mj&&__oca.G.mj.phase, id:__oca.G.mj&&__oca.G.mj.id, prova:__oca.G.mj&&__oca.G.mj.prova, boom:__oca.G.boom, podi:__oca.G.finalPodi, log:__oca.G.log})")
            if st['log']: print('LOG', st['log'][-1][:400]); break
            key = (st['sc'], st['ph'], bool(st['prova']), st['boom'], st['podi'])
            if key not in seen and shots < 30:
                seen.add(key); shots += 1; await tv.screenshot(path=f"shots/n{N}_{shots:02d}_{st['sc']}_{st['ph']}_{st['id']}{'_prova' if st['prova'] else ''}.png")
            if st['prova']: prova += 1
            if st['sc'] == 'pou': pou += 1
            for w, ph in phones.items():
                m = await ph.evaluate('[mode, JSON.stringify(scr)]'); sc = json.loads(m[1]); tt = time.time() - t0
                if m[0] == 'dau': await ph.evaluate('tirarDau()')
                elif m[0] == 'pad':
                    if sc.get('tilt'): await ph.evaluate(f"send({{t:'m', x:{math.sin(tt*1.7+len(w)):.2f}, y:{math.sin(tt*1.1+len(w)):.2f}}})")
                    for bt in sc.get('botons', []):
                        if random.random() < 0.3: await ph.evaluate(f"send({{t:'b', id:'{bt['id']}'}})")
                elif m[0] == 'boto': await ph.evaluate('tap()')
                elif m[0] == 'lliscar': await ph.evaluate(f"send({{t:'x', x:{0.5+0.4*math.sin(tt):.2f}}})")
            if st['sc'] == 'final' and st['podi']:
                await tv.wait_for_timeout(400); await tv.screenshot(path=f'shots/n{N}_99_podi.png'); await phones[WHO[-1]].screenshot(path=f'shots/n{N}_99_phone.png'); break
            await asyncio.sleep(0.07)
        info = await tv.evaluate("[__oca.G.time/60, __oca.G.nMJ, __oca.G.nTorns, JSON.stringify(Object.fromEntries(Object.entries(__oca.P).map(([k,v])=>[k,[v.pos,v.punts]])))]")
        print(f'N={N} game-min {info[0]:.1f} minigames {info[1]} turns {info[2]} {info[3]} prova-frames {prova} pou-frames {pou} real {time.time()-t0:.0f}s')
        print('errors', errs[:6]); await b.close()
asyncio.run(main())
