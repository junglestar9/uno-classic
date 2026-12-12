/* Local same-browser UNO demo. Not an online multiplayer backend. */
(() => {
  const KEY = "uno-classic-local-demo-v1";
  const $ = (id) => document.getElementById(id);
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) { return null; } };
  const save = (room) => { localStorage.setItem(KEY, JSON.stringify(room)); render(); };
  const code = () => String(Math.floor(100000 + Math.random() * 900000));
  const role = location.pathname.endsWith("host.html") ? "host" : location.pathname.endsWith("screen.html") ? "screen" : "player";
  const style = document.createElement("style");
  style.textContent = `
  .demo-wrap{max-width:1100px;margin:24px auto;padding:0 20px}.demo-panel{background:#fff;color:#202631;border:1px solid #e6e1d8;border-radius:18px;padding:20px;margin:14px 0}
  .demo-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.demo-btn{border:0;border-radius:10px;padding:11px 15px;background:#202631;color:white;font-weight:800;cursor:pointer;margin:4px}.demo-btn.red{background:#ed4545}.demo-btn:disabled{opacity:.4;cursor:not-allowed}
  .demo-input{padding:11px;border:1px solid #dce1e7;border-radius:10px;font:inherit;max-width:100%}.demo-muted{color:#718092;font-size:13px}.demo-hand{display:flex;gap:9px;flex-wrap:wrap;margin:14px 0}
  .demo-card{width:68px;height:100px;border:4px solid white;border-radius:13px;display:grid;place-items:center;color:white;font-weight:1000;font-size:25px;box-shadow:0 3px 10px #18233433;cursor:pointer}
  .demo-card.yellow{color:#332b1b}.demo-card.back{background:#252d3a;border-color:#ed4545}.demo-seat{display:inline-flex;flex-direction:column;gap:4px;background:#f2f4f7;padding:12px 15px;border-radius:12px;margin:5px;color:#202631}
  .demo-notice{background:#fff8e4;padding:12px;border-radius:10px;color:#765d1c;font-size:13px;line-height:1.6}.demo-screen{background:#1b2936;color:#fff;border-radius:20px;padding:22px}.demo-screen .demo-seat{background:#344454;color:#fff}
  `;
  document.head.appendChild(style);
  const colorName = c => ({red:"红色",yellow:"黄色",green:"绿色",blue:"蓝色"})[c] || "未定";
  const face = c => c.type === "number" ? c.value : ({skip:"禁",reverse:"反转",draw2:"+2",wild:"变色",wild4:"+4"})[c.type];
  const cardHtml = (c, click) => `<button class="demo-card ${c.color || "back"}" style="background:${({red:"#ed4545",yellow:"#f4c644",green:"#35a86a",blue:"#3479d8"})[c.color] || "linear-gradient(135deg,#202631,#ed4545)"}" data-card="${c.id}" ${click ? "" : "disabled"}>${face(c)}</button>`;
  function panel(html){ const main=document.querySelector("main"); if(main) main.innerHTML='<div class="demo-wrap">'+html+'</div>'; }
  function hostRender(){
    const r=read();
    panel(`<div class="demo-panel"><h1>主持端 · 本地试玩</h1><p class="demo-muted">先在同一浏览器的多个分页测试流程，暂不涉及线上联机。</p>
    <div class="demo-row"><label>玩家人数 <select class="demo-input" id="cap">${Array.from({length:19},(_,i)=>'<option value="'+(i+2)+'" '+(i===2?'selected':'')+'>'+(i+2)+' 人</option>').join("")}</select></label>
    <button class="demo-btn red" id="make">创建本地房间</button></div>
    ${r?`<hr><h2>房间号码：<strong>${r.code}</strong></h2><p>玩家：${r.players.length} / ${r.capacity}　状态：${r.game?"游戏进行中": "等待加入"}</p>
    <div>${r.players.map(p=>'<span class="demo-seat">'+p.name+(r.game?' · '+r.game.players.find(x=>x.id===p.id).hand.length+' 张':' · 已加入')+'</span>').join("")}</div>
    <div class="demo-row"><button class="demo-btn red" id="start" ${r.game||r.players.length<2?'disabled':''}>开始游戏</button><button class="demo-btn" id="reset">结束/清除本地房间</button><a class="demo-btn" href="player.html">打开玩家端</a><a class="demo-btn" href="screen.html">打开投屏端</a></div>${r.game?'<p>当前行动：'+r.game.players[r.game.currentPlayer].name+'；顶牌：'+face(r.game.discardPile.at(-1))+'；颜色：'+colorName(r.game.currentColor)+'</p>':''}`: '<p class="demo-muted">尚未创建本地房间。</p>'}
    <div class="demo-notice">本地试玩数据只在当前浏览器保存。不同设备或不同浏览器无法互通；真实跨境联机仍需后续接入 Supabase。</div></div>`);
    $("make").onclick=()=>{const capacity=+$("cap").value;save({code:code(),capacity,players:[],game:null,createdAt:Date.now()});};
    if(r){$("start").onclick=()=>{if(!window.UNOClassicEngine) return alert("游戏引擎尚未载入");const game=UNOClassicEngine.createGame(r.players.map(p=>p.name));game.players.forEach((p,i)=>p.id=r.players[i].id);r.game=game;save(r);};$("reset").onclick=()=>{if(confirm("确定结束并清除本地牌局？")){localStorage.removeItem(KEY);render();}};}
  }
  function playerRender(){
    const r=read();
    panel(`<div class="demo-panel"><h1>玩家端 · 本地试玩</h1>
    <div class="demo-row"><input class="demo-input" id="joinCode" placeholder="6 位房间号码" maxlength="6"><input class="demo-input" id="nick" placeholder="玩家昵称" maxlength="16"><button class="demo-btn red" id="join">加入房间</button></div>
    <div id="playerState"></div><div class="demo-notice">请在同一浏览器的另一个分页打开主持端创建房间。此试玩模式不是互联网联机。</div></div>`);
    $("join").onclick=()=>{const room=read(),c=$("joinCode").value.trim(),name=$("nick").value.trim();if(!room||room.code!==c)return alert("找不到这个本地房间");if(!name)return alert("请先输入昵称");if(room.game)return alert("牌局已经开始");if(room.players.length>=room.capacity)return alert("房间人数已满");if(room.players.some(p=>p.name===name))return alert("昵称已被使用");room.players.push({id:"p"+(room.players.length+1),name});save(room);sessionStorage.setItem("unoDemoPlayer",name);sessionStorage.setItem("unoDemoCode",c);};
    renderPlayer();
  }
  function renderPlayer(){
    const r=read(),name=sessionStorage.getItem("unoDemoPlayer"),c=sessionStorage.getItem("unoDemoCode");
    const root=$("playerState");if(!root)return;
    if(!r||!name||r.code!==c){root.innerHTML='<p class="demo-muted">加入房间后，你的手牌和操作会显示在这里。</p>';return;}
    const pi=r.players.findIndex(p=>p.name===name);if(pi<0){root.innerHTML='<p>你尚未加入当前房间。</p>';return;}
    if(!r.game){root.innerHTML='<h2>房间 '+r.code+'</h2><p>已加入，等待主持人开始。玩家：'+r.players.map(p=>p.name).join("、")+'</p>';return;}
    const g=r.game,p=g.players[pi],isTurn=g.currentPlayer===pi&&g.status==="playing";
    root.innerHTML=`<h2>房间 ${r.code} · ${g.status==="finished"?"游戏结束":isTurn?"轮到你了":"等待其他玩家"}</h2>
    <p>当前颜色：<strong>${colorName(g.currentColor)}</strong>　方向：${g.direction===1?"顺时针":"逆时针"}　顶牌：${face(g.discardPile.at(-1))}</p>
    <p>你的手牌：${p.hand.length} 张　${p.hand.length===1?"记得喊 UNO！":""}</p><div class="demo-hand">${p.hand.map(card=>cardHtml(card,isTurn)).join("")}</div>
    <div class="demo-row"><button class="demo-btn" id="draw" ${!isTurn||g.drawnCardId?"disabled":""}>抽一张</button><button class="demo-btn" id="pass" ${!isTurn||!g.drawnCardId?"disabled":""}>不出牌，结束回合</button><button class="demo-btn red" id="uno" ${p.hand.length!==1?"disabled":""}>喊 UNO</button></div>
    ${g.status==="finished"?"<h2>🏆 "+g.players.find(x=>x.id===g.winner).name+" 获胜！</h2>":""}`;
    root.querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>{const card=p.hand.find(x=>x.id===b.dataset.card);let chosen=null;if(card.type==="wild"||card.type==="wild4"){chosen=prompt("选择颜色：red / yellow / green / blue","red");if(!["red","yellow","green","blue"].includes(chosen))return;}try{UNOClassicEngine.playCard(g,pi,card.id,chosen);save(r);}catch(e){alert(e.message);}});
    const act=(fn)=>{try{fn();save(r);}catch(e){alert(e.message);}};
    $("draw").onclick=()=>act(()=>UNOClassicEngine.drawCard(g,pi));
    $("pass").onclick=()=>act(()=>UNOClassicEngine.passAfterDraw(g,pi));
    $("uno").onclick=()=>act(()=>UNOClassicEngine.callUno(g,pi));
  }
  function screenRender(){
    const r=read();panel(`<div class="demo-screen"><h1>UNO Classic · 投屏端</h1>${r?`<h2>房间 ${r.code}</h2>${r.game?`<div class="demo-row"><span>状态：${r.game.status==="playing"?"进行中":"已结束"}</span><span>当前颜色：${colorName(r.game.currentColor)}</span><span>方向：${r.game.direction===1?"顺时针":"逆时针"}</span><span>牌堆：${r.game.drawPile.length} 张</span></div><div class="demo-panel" style="text-align:center;margin:22px 0"><h2>中央弃牌</h2>${cardHtml(r.game.discardPile.at(-1),false)}<h2>${r.game.status==="finished"?"🏆 "+r.game.players.find(p=>p.id===r.game.winner).name+" 获胜": "当前玩家："+r.game.players[r.game.currentPlayer].name}</h2></div>`: "<h2>等待主持人开始</h2>"}<h2>玩家状态</h2><div>${r.players.map((p,i)=>'<span class="demo-seat">'+p.name+'<br>手牌：'+(r.game?r.game.players[i].hand.length:"等待发牌")+(r.game&&r.game.currentPlayer===i?' · 当前回合':'')+'</span>').join("")}</div>`:'<h2>等待本地房间</h2><p>请先由主持端创建房间。</p>'}<p class="demo-muted" style="color:#c4cfda">投屏仅显示公开信息，不显示任何玩家手牌。</p></div>`);
  }
  function render(){if(role==="host")hostRender();else if(role==="player"){renderPlayer();}else screenRender();}
  if(role==="player")playerRender();else render();
  window.addEventListener("storage",e=>{if(e.key===KEY)render();});
  window.addEventListener("focus",render);
  setInterval(render,1200);
})();