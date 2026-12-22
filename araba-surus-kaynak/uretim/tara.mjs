// tarayıcı aç: chromium (npm paketi) + swiftshader
import chromium from '@sparticuz/chromium'; import puppeteer from 'puppeteer-core';
export async function ac(w=1280,h=720,extra={}){ const exe=await chromium.executablePath();
 const b=await puppeteer.launch({executablePath:exe,headless:'shell',protocolTimeout:600000,args:[...chromium.args.filter(a=>!/single-process|no-zygote|gl|angle|webgl/i.test(a)),'--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'],defaultViewport:{width:w,height:h,deviceScaleFactor:1,...extra}});
 const p=await b.newPage(); p.on('console',m=>{const t=m.text(); if(!/GPU stall|GL Driver Message/.test(t))console.log('[c]',t.slice(0,600))}); p.on('pageerror',e=>console.log('[hata]',String(e.stack||e).slice(0,900))); return {b,p}; }
