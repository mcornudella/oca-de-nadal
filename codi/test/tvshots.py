# TV-size screenshots (1920x1080): title, board, and some minigames mid-play
import asyncio, sys
from playwright.async_api import async_playwright
IDS = sys.argv[1].split(',') if len(sys.argv) > 1 else ['tio', 'cav', 'canelons', 'caganer']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/opt/pw-browsers/chromium-1243/chrome-linux64/chrome')
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'peer' not in m.text.lower() and 'Failed to load' not in m.text else None)
        await pg.goto('http://localhost:8765/index.html?vel=2'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='shots/tv_titol.png')
        await pg.evaluate("__oca.G.scene='tauler'; __oca.P.ernest.pos=7; __oca.P.paula.pos=7; __oca.P.nico.pos=33; __oca.P.violeta.pos=48; __oca.G.actiu='paula'; __oca.P.paula.punts=7")
        await pg.wait_for_timeout(400); await pg.screenshot(path='shots/tv_board.png')
        await pg.evaluate("__oca.G.scene='titol'")
        for id in IDS:
            await pg.evaluate(f"void __oca.practicar('{id}')")
            for i in range(80):
                await pg.wait_for_timeout(200)
                st = await pg.evaluate("[__oca.G.mj && __oca.G.mj.phase, __oca.G.mj ? __oca.G.time - __oca.G.mj.t0 : 0]")
                if st[0] == 'joc' and st[1] > 4: break
            await pg.screenshot(path=f'shots/tv_{id}.png')
            for i in range(200):
                await pg.wait_for_timeout(200)
                if await pg.evaluate("__oca.G.scene") == 'titol': break
        print('errors', errs[:8]); await b.close()
asyncio.run(main())
