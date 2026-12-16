/* ===================== [1] JS: busca-inteligente-js | Geral-busca | bloco: busca-inteligente-js ===================== */
/* Busca inteligente única do EstoQ: sem acento/maiúscula, traços opcionais (LC193 = LC-193),
   palavras em qualquer ordem (Plus 4 = 4 PLUS), palavra parcial (col = colchão) e
   ordenação do resultado do mais parecido com o digitado para o menos. */
(function(){
  function norm(s){ return String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(); }
  function alnum(s){ return s.replace(/[^a-z0-9]/g,''); }
  function preparar(termo){
    if(termo && typeof termo==='object' && termo.toks) return termo;
    var n=norm(termo).trim();
    var toks=n.split(/[^a-z0-9]+/).filter(Boolean);
    return {n:n,toks:toks,comp:toks.join(''),vazio:!toks.length};
  }
  function tokOk(tok,tn,tc){ return tn.indexOf(tok)>=0 || (tok.length>=3 && tc.indexOf(tok)>=0); }
  function casa(texto,p){
    var tn=norm(texto), tc=alnum(tn);
    for(var i=0;i<p.toks.length;i++){ if(!tokOk(p.toks[i],tn,tc)) return false; }
    return true;
  }
  function corresponde(texto,termo){ var p=preparar(termo); if(p.vazio) return true; return casa(texto,p); }
  /* -1 = não corresponde; quanto maior, mais parecido com o digitado */
  function pontuar(campos,termo){
    var p=preparar(termo); if(p.vazio) return 0;
    if(!Array.isArray(campos)) campos=[campos];
    var fs=[], junto='';
    for(var i=0;i<campos.length;i++){ var f=norm(campos[i]); fs.push(f); junto+=' '+f; }
    if(!casa(junto,p)) return -1;
    var melhor=300;
    for(var j=0;j<fs.length;j++){
      var fn=fs[j]; if(!fn) continue;
      var fc=alnum(fn), s=0, pos=fc.indexOf(p.comp);
      if(fc===p.comp) s=1000;
      else if(pos===0) s=900;
      else if(pos>0) s=800;
      else if(casa(fn,p)){
        var ws=fn.split(/[^a-z0-9]+/).filter(Boolean), ult=-1, ordem=true, ini=true;
        for(var k=0;k<p.toks.length;k++){
          var t=p.toks[k], at=-1;
          for(var w=0;w<ws.length;w++){ if(ws[w].indexOf(t)===0){ at=w; break; } }
          if(at<0){ ini=false; break; }
          if(at<=ult) ordem=false;
          ult=at;
        }
        s=ini?(ordem?730:700):500;
      }
      if(s){ s-=j*2; if(s>melhor) melhor=s; }
    }
    return melhor-Math.min(99,junto.length)/1000;
  }
  function filtrar(arr,termo,getCampos){
    var p=preparar(termo);
    if(p.vazio) return arr.slice();
    var out=[];
    for(var i=0;i<arr.length;i++){
      var sc=pontuar(getCampos(arr[i]),p);
      if(sc>=0) out.push({x:arr[i],s:sc,i:i});
    }
    out.sort(function(a,b){ return (b.s-a.s)||(a.i-b.i); });
    return out.map(function(o){ return o.x; });
  }
  window.EstoqBusca={norm:norm,preparar:preparar,corresponde:corresponde,pontuar:pontuar,filtrar:filtrar};
})();

;
/* ===================== [2] JS: sem-gestos-puxar | Geral-barra de navegacao e gestos | bloco: sem-gestos-puxar ===================== */
/* Interruptor dos gestos de puxar: para baixo (Estoque Geral) e para cima (Conferências). Os scripts originais continuam no arquivo, mas saem sem registrar nada. */window.__estoqPullV2=true /* true = gesto de puxar para BAIXO DESLIGADO (não abre mais o Estoque Geral) */;window.__estoqGestoSubirConferenciasV2=true /* true = gesto de subir DESLIGADO (não abre mais a escolha de conferência) */;window.__estoqSemGestos=false; /* false = gesto de puxar da esquerda para abrir o menu lateral da conferência LIGADO */window.__estoqSemGestosVoltar=true; /* true = gestos criados no app DESLIGADOS (voltar deslizando de lado, trocar de aba deslizando, gestos dentro do Estoque Geral); o voltar do Android continua normal */

;
/* ===================== [3] JS: estoq-config-trava | Tela de inicio-configuracoes | bloco: estoq-config-trava ===================== */
/* Enquanto as Configurações estiverem abertas: toques fora da janela e gestos (deslizar de lado, puxar, etc.)
   são bloqueados. Dentro da janela a rolagem e os botões funcionam normalmente. Fecha só pelo ✕. */
(function(){
  function aberto(){var o=document.getElementById('modalConfiguracoesApp');return !!o&&o.classList.contains('active');}
  function dentro(t){return !!(t&&t.closest&&t.closest('.settings-gear-window'));}
  function naCamadaConfig(t){return !!(t&&t.closest&&t.closest('#modalConfiguracoesApp'));}
  function bloquear(e){
    if(!aberto())return;
    var t=e.target;
    /* Popups que abrem POR CIMA das Configurações (ex.: Carregar dados, avisos) funcionam normalmente. */
    if(!naCamadaConfig(t))return;
    if(!dentro(t)&&e.cancelable)e.preventDefault();
    e.stopImmediatePropagation();
  }
  ['touchstart','touchmove','touchend','touchcancel','pointerdown','pointermove','pointerup','pointercancel','mousedown','mouseup'].forEach(function(n){
    window.addEventListener(n,bloquear,{capture:true,passive:false});
  });
})();

;
/* ===================== [4] JS: estoq-salvar-arquivo | Geral-utilitarios | bloco: estoq-salvar-arquivo ===================== */
/* Salvar/compartilhar arquivo gerado no app (PDF, JSON, TXT, imagem).
   Alguns empacotadores de APK (ex.: Zaap) tentam baixar blob:/data: pelo DownloadManager e dão
   "Can only download HTTP/HTTPS URIs". Aqui evitamos o <a download> quando estamos num WebView:
   1) Capacitor (Filesystem + Share), 2) Web Share com arquivo, 3) download comum (Chrome/WebIntoApp). */
(function(){
  function ehWebView(){ var u=navigator.userAgent||''; return /Android/i.test(u) && (/;\s*wv\)/i.test(u) || /Version\/\d+\.\d+.*Chrome/i.test(u)); }
  function aviso(msg,ic){ try{ if(typeof window.mostrarAlertaApp==='function'){ window.mostrarAlertaApp(msg,ic||'⚠️'); return; } }catch(_){} try{ alert(msg); }catch(_){} }
  function limpaNome(n){ n=String(n||'arquivo'); try{ n=n.normalize('NFD').replace(/[\u0300-\u036f]/g,''); }catch(_){} return n.replace(/[^A-Za-z0-9._-]+/g,'_').replace(/^_+/,'')||'arquivo'; }
  function ancora(href,nome,revogar){
    var a=document.createElement('a'); a.href=href; a.download=nome; a.rel='noopener';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ try{ if(revogar) URL.revokeObjectURL(href); a.remove(); }catch(_){} },4000);
  }
  function baixarComum(blob,nome){
    var tipo=String(blob.type||'');
    // WebView antigo corrompe imagem vinda de blob: usa data: só nesse caso (mantém o comportamento anterior)
    if(ehWebView() && /^image\//i.test(tipo)){
      var fr=new FileReader(); fr.onload=function(){ ancora(fr.result,nome,false); }; fr.onerror=function(){ ancora(URL.createObjectURL(blob),nome,true); }; fr.readAsDataURL(blob); return;
    }
    ancora(URL.createObjectURL(blob),nome,true);
  }
  function viaCapacitor(blob,nome){
    var P=window.Capacitor && window.Capacitor.Plugins;
    if(!P || !P.Filesystem) return false;
    var fr=new FileReader();
    fr.onload=function(){
      var b64=String(fr.result).split(',')[1]||'';
      // 1) salva direto na pasta Documentos/EstoQ
      P.Filesystem.writeFile({path:'EstoQ/'+nome,data:b64,directory:'DOCUMENTS',recursive:true})
        .then(function(){ aviso('Salvo em Documentos/EstoQ: '+nome,'✅'); })
        .catch(function(e1){
          // 2) se não puder, abre o compartilhar do Android
          if(!P.Share){ aviso('Não foi possível salvar: '+((e1&&e1.message)||e1)); return; }
          P.Filesystem.writeFile({path:nome,data:b64,directory:'CACHE',recursive:true})
            .then(function(r){ return P.Share.share({title:nome,url:r.uri,dialogTitle:'Salvar ou enviar '+nome}); })
            .catch(function(e2){ var m=String((e2&&e2.message)||e2); if(/cancel/i.test(m)) return; aviso('Não foi possível salvar: '+m); });
        });
    };
    fr.onerror=function(){ aviso('Não foi possível ler o arquivo.'); };
    fr.readAsDataURL(blob);
    return true;
  }
  // APK (WebView com ponte nativa): salva direto em Downloads, sem abrir o compartilhar
  function viaPonteAndroid(blob,nome){
    try{
      var A=window.Android;
      if(!A || typeof A.saveFile!=='function') return false;
      var fr=new FileReader();
      fr.onload=function(){
        try{ A.saveFile(String(fr.result).split(',')[1]||'',nome,blob.type||'application/octet-stream'); }
        catch(e){ baixarComum(blob,nome); }
      };
      fr.onerror=function(){ baixarComum(blob,nome); };
      fr.readAsDataURL(blob);
      return true;
    }catch(_){ return false; }
  }
  function viaShare(blob,nome){
    var f=null; try{ f=new File([blob],nome,{type:blob.type||'application/octet-stream'}); }catch(_){ return false; }
    if(!navigator.share || !navigator.canShare || !navigator.canShare({files:[f]})) return false;
    navigator.share({files:[f],title:nome}).catch(function(e){
      if(e && e.name==='AbortError') return; // fechou a janela de compartilhar
      baixarComum(blob,nome);
    });
    return true;
  }
  window.estoqSalvarBlob=function(blob,nome){
    try{
      nome=limpaNome(nome);
      if(viaPonteAndroid(blob,nome)) return;
      if(viaCapacitor(blob,nome)) return;
      if(ehWebView() && viaShare(blob,nome)) return;
      baixarComum(blob,nome);
    }catch(e){ console.error('estoqSalvarBlob',e); aviso('Não foi possível salvar o arquivo.'); }
  };
})();

;
/* ===================== [5] JS: estoq-modo | Tela de inicio-configuracoes | bloco: estoq-modo ===================== */
/* Modo automático: usa a menor dimensão física reportada pela tela. Abaixo de 600px = celular; 600px ou mais = tablet. */
(function(){
  var html=document.documentElement;
  function detectar(){
    var sw=window.screen&&Number(screen.width)||0, sh=window.screen&&Number(screen.height)||0;
    var menor=(sw>0&&sh>0)?Math.min(sw,sh):Math.min(window.innerWidth||0,window.innerHeight||0);
    /* Alguns celulares Android reportam largura CSS acima de 600px; o indicador mobile evita classificá-los como tablet. */
    var uaMobile=false;
    try{
      if(navigator.userAgentData&&typeof navigator.userAgentData.mobile==='boolean')uaMobile=navigator.userAgentData.mobile;
      else uaMobile=/Android.*Mobile|iPhone|iPod|Windows Phone|IEMobile|Opera Mini/i.test(navigator.userAgent||'');
    }catch(e){}
    var m=uaMobile?'celular':(menor>=600?'tablet':'celular');
    window.__ESTOQ_MODO=m;
    html.setAttribute('data-modo',m);
    try{localStorage.setItem('estoq_modo',m);}catch(e){}
    return m;
  }
  window.estoqDetectarModo=detectar;
  detectar();
  window.addEventListener('resize',detectar);
  window.addEventListener('orientationchange',function(){setTimeout(detectar,250);});
})();

;
/* ===================== [6] JS: estoq-viewport-celular | Geral-tablet e celular | bloco: estoq-viewport-celular ===================== */
/* Celular com densidade baixa (ex.: Poco) reporta ~800px de largura CSS: o app ficava pequeno, com margens.
   Em retrato, fixa o layout em 412px para ocupar a tela toda e usar os ajustes de celular. */
(function(){if(window.__ESTOQ_MODO!=='celular')return;var m=document.querySelector('meta[name=viewport]');if(!m)return;
function aj(){var s=Math.min(screen.width,screen.height);var port=(window.matchMedia?matchMedia('(orientation:portrait)').matches:innerHeight>=innerWidth);
m.setAttribute('content',(port&&s>440)?'width=412,viewport-fit=cover':'width=device-width,initial-scale=1,viewport-fit=cover');}
aj();addEventListener('orientationchange',function(){setTimeout(aj,250);});})();

;
/* ===================== [7] JS: sem id ===================== */
try{localStorage.setItem('estoque_idioma_pdf','es');localStorage.setItem('estoque_font_size','large');}catch(e){}
