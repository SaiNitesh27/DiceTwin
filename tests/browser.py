"""Exercise the packaged file with a locally generated WebM in Chromium or Edge."""
import json
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

app = Path(__file__).resolve().parents[1] / "DiceTwin.html"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.getenv("BROWSER_CHANNEL"))
    page = browser.new_page(viewport={"width": 1360, "height": 950})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(app.as_uri())
    def wait_until(expression, timeout=30):
        deadline = time.monotonic() + timeout
        while not page.evaluate("() => (" + expression + ")"):
            if time.monotonic() > deadline:
                raise AssertionError((expression, page.inner_text("#status"), errors))
            page.wait_for_timeout(60)

    page.evaluate("""async () => {
      const canvas=document.createElement('canvas');
      canvas.width=480;canvas.height=360;
      const ctx=canvas.getContext('2d'),stream=canvas.captureStream(30);
      const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'}), chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      const finished=new Promise(done=>rec.onstop=done);
      rec.start();
      for(let i=0;i<50;i++){
        ctx.fillStyle='#1e2b39';ctx.fillRect(0,0,480,360);
        ctx.fillStyle='#ffdf93';
        ctx.beginPath();ctx.arc(240+38*Math.sin(Math.max(0,i-5)*.35),180,85,0,2*Math.PI);ctx.fill();
        ctx.fillStyle='#202020';
        for(const x of [-25,25])for(const y of [-25,25]){
          ctx.beginPath();ctx.arc(240+38*Math.sin(Math.max(0,i-5)*.35)+x,180+y,10,0,2*Math.PI);ctx.fill();
        }
        await new Promise(r=>setTimeout(r,33));
      }
      rec.stop();await finished;stream.getTracks().forEach(t=>t.stop());
      const dt=new DataTransfer();dt.items.add(new File(chunks,'test.webm',{type:'video/webm'}));
      const input=document.querySelector('#file');input.files=dt.files;input.dispatchEvent(new Event('change'));
    }""")
    page.wait_for_selector("#mode")
    wait_until("ready && !v.seeking")
    rect = page.locator("#overlay").bounding_box()
    box = page.evaluate("bounds()")
    def mark(radius):
        x = rect["x"] + box["x"] + box["w"]/2
        y = rect["y"] + box["y"] + box["h"]/2
        r = radius * box["w"]/480
        page.mouse.move(x-r, y-r)
        page.mouse.down()
        page.mouse.move(x+r, y+r, steps=5)
        page.mouse.up()
    mark(87)
    assert page.evaluate("!!zone"), errors
    page.locator("#end").fill("1.2")
    page.locator("#trials").select_option("32")
    page.click("#run")
    wait_until("!busy && !!report", timeout=90)
    page.click("#replay")
    wait_until("loop && v.currentTime > .15")
    page.evaluate("seek(0)")
    wait_until("!v.seeking")
    page.click("#read")
    mark(46)
    assert page.input_value("#actual") == "4", page.inner_text("#suggest")
    page.click("#accept")
    for kind in ["json", "csv"]:
        page.click("#exportBtn")
        with page.expect_download() as event:
            page.click("#" + kind)
        contents = event.value.path().read_text()
        if kind == "json":
            report = json.loads(contents)
            assert sum(report["counts"]) == 32
            assert len(report["points"]) == 37
            assert len(set(p["x"] for p in report["points"])) > 2
        else:
            assert len(contents.splitlines()) > 120
    assert not errors, errors
    browser.close()
