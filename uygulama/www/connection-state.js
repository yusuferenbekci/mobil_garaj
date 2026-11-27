/* Internet uyarisi. Baglanti geri geldiginde kullanici verileri korunur. */
(function (window) {
    "use strict";
    const native = window.MobilGarajMobile?.isNativeApp;
    if (!native) return;
    let overlay=null, title=null, button=null, busy=false;
    function ensure(){
        if(overlay)return;
        overlay=document.createElement("div");
        overlay.id="mobilGarajConnectionWarning";
        overlay.setAttribute("role","alertdialog");
        overlay.setAttribute("aria-modal","true");
        overlay.style.cssText="position:fixed;inset:0;z-index:2147483645;background:#0c2553ee;color:#fff;display:none;align-items:center;justify-content:center;padding:25px;font:16px system-ui,sans-serif;text-align:center";
        const box=document.createElement("div");box.style.cssText="width:100%;max-width:380px;line-height:1.5";
        const heading=document.createElement("h2");heading.textContent="Mobil Garaj";
        title=document.createElement("p");title.id="mobilGarajConnectionText";
        button=document.createElement("button");button.type="button";button.textContent="Tekrar dene";
        button.style.cssText="background:white;color:#143e7b;padding:13px 22px;border:0;border-radius:12px;font:600 15px system-ui,sans-serif";
        button.addEventListener("click",recheck);
        box.append(heading,title,button);overlay.append(box);document.body.append(overlay);
    }
    function show(isOffline){
        ensure();title.textContent=isOffline ? "İnternet bağlantısı gerekli. Wi-Fi veya mobil veriyi açın." : "Sunucuya şu anda ulaşılamıyor. Tekrar deneyin.";
        overlay.style.display="flex";button.disabled=false;button.textContent="Tekrar dene";
    }
    function hide(){if(overlay)overlay.style.display="none";}
    async function recheck(){
        if(busy)return;
        if(navigator.onLine===false){show(true);return;}
        busy=true;button.disabled=true;button.textContent="Bağlanılıyor…";
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),13000);
        try{
            const res=await fetch(window.MobilGarajMobile.serverUrl+"/api/health",{cache:"no-store",signal:controller.signal});
            if(!res.ok)throw new Error("Sunucu yanıt vermedi");
            hide();
        }catch(_){show(navigator.onLine===false);}
        finally{clearTimeout(timer);busy=false;if(button){button.disabled=false;button.textContent="Tekrar dene";}}
    }
    window.MobilGarajConnection={show,hide,recheck};
    window.addEventListener("offline",()=>show(true));
    window.addEventListener("online",()=>recheck());
    if(document.readyState==="loading")window.addEventListener("DOMContentLoaded",()=>{if(navigator.onLine===false)show(true);});
    else if(navigator.onLine===false)show(true);
})(window);
