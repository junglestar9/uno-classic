(() => {
  const cfg=window.UNO_SUPABASE_CONFIG;
  const client=window.supabase.createClient(cfg.url,cfg.publishableKey);
  const main=document.querySelector("main");
  const page=location.pathname.endsWith("host.html")?"host":location.pathname.endsWith("screen.html")?"screen":"player";
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const colors={red:"#ed4545",yellow:"#f4c644",green:"#35a86a",blue:"#3479d8"};
  const colorNames={red:"红色",yellow:"黄色",green:"绿色",blue:"蓝色"};
  const label=c=>c.type==="number"?c.value:({skip:"禁止",reverse:"反转",draw2:"+2",wild:"变色",wild4:"+4"}[c.type]||"?");
  const call=async body=>{const {data,error}=await client.functions.invoke("uno-game",{body});if(error)throw new Error(error.message||"连接服务器失败");if(data?.error)throw new Error(data.error);return data;};
  const say=(id,msg,bad=false)=>{const el=$(id);if(el){el.textContent=msg;el.style.color=bad?"#c0392b":"";}};
  const card=(c,disabled=false)=>'<button class="cardface" data-card="'+esc(c.id)+'" '+(disabled?"disabled":"")+' style="background:'+(c.color?colors[c.color]:"linear-gradient(135deg,#202631,#ed4545)")+';color:'+(c.color==="yellow"?"#342b17":"white")+'">'+esc(label(c))+'</button>';
  const style=`<style>
  *{box-sizing:border-box}body{margin:0;background:#f6f3ec;color:#202631;font-family:Inter,"Noto Sans SC",system-ui,sans-serif}
  header{padding:16px max(20px,calc((100vw - 1080px)/2));background:#fff;border-bottom:1px solid #e6e1d8;display:flex;justify-content:space-between;align-items:center}
  .brand{font-weight:1000;letter-spacing:.04em;text-decoration:none;color:#202631}.brand b{color:#ed4545}
  .tag{font-size:12px;background:#f1f2f4;border-radius:30px;padding:8px 12px;color:#667080;font-weight:800}
  main{max-width:1080px;margin:30px auto;padding:0 20px}.head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:20px}
  h1{font-size:clamp(27px,4vw,38px);margin:0 0 6px;letter-spacing:-.04em}h2{font-size:19px;margin:0 0 14px}.muted{color:#758192;font-size:13px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.panel{background:#fff;border:1px solid #e6e1d8;border-radius:18px;padding:21px;box-shadow:0 8px 25px #20263108;margin-bottom:16px}
  label{font-size:13px;font-weight:800;color:#657184;display:block;margin:12px 0 6px}
  input,select{width:100%;padding:12px;border:1px solid #d9dfe6;border-radius:10px;font:inherit;background:#fff}
  button,.btn{border:0;border-radius:10px;padding:12px 16px;background:#202631;color:white;font-weight:850;cursor:pointer;text-decoration:none;display:inline-block}
  button.red{background:#ed4545}button:disabled{opacity:.35;cursor:not-allowed}.row{display:flex;gap:9px;align-items:center;flex-wrap:wrap}
  .notice{padding:12px 14px;background:#fff7e2;border:1px solid #f0e2b7;border-radius:11px;color:#755c1e;font-size:13px;line-height:1.5;margin-top:14px}
  .code{font-size:30px;font-weight:1000;letter-spacing:.16em}.seat{display:flex;justify-content:space-between;gap:12px;padding:12px;background:#f5f6f8;border-radius:10px;margin:7px 0}
  .stat{padding:14px;background:#f5f6f8;border-radius:12px;min-width:110px;flex:1}.stat strong{display:block;font-size:22px}
  .cards{display:flex;gap:9px;flex-wrap:wrap;margin:16px 0}.cardface{width:70px;height:104px;border:4px solid #fff;border-radius:13px;font-size:24px;font-weight:1000;box-shadow:0 4px 12px #20263120}
  .screen{background:#1c2935;color:white;border-radius:22px;padding:24px}.screen .stat,.screen .seat{background:#344453;color:white}.screen .muted{color:#c5ced7}
  footer{text-align:center;color:#9aa2ac;font-size:12px;padding:30px}
  @media(max-width:720px){.grid{grid-template-columns:1fr}.head{align-items:flex-start;flex-direction:column}.cardface{width:58px;height:88px}}
  </style>`;
  document.head.insertAdjacentHTML("beforeend",style);
  const shell=(title,subtitle,body)=>{main.innerHTML='<div class="head"><div><h1>'+title+'</h1><p class="muted">'+subtitle+'</p></div><a class="btn" href="index.html">返回大厅</a></div>'+body;};
  let channel=null,refreshTimer=null;
  function watch(code,refresh){if(channel)client.removeChannel(channel);channel=client.channel("uno-room-"+code);channel.on("broadcast",{event:"state_changed"},()=>refresh());channel.subscribe();}
  async function ping(){if(channel)await channel.send({type:"broadcast",event:"state_changed",payload:{}});}
  function startPolling(fn){if(refreshTimer)clearInterval(refreshTimer);refreshTimer=setInterval(fn,3500);}
  if(page==="host") hostPage(); else if(page==="screen") screenPage(); else playerPage();

  async function hostPage(){
    const oldCode=sessionStorage.getItem("unoHostCode"),oldToken=sessionStorage.getItem("unoHostToken");
    shell("房间管理","创建牌局、管理玩家，并控制游戏开始。",`
    <div class="grid"><section class="panel"><h2>创建房间</h2><label>主持人昵称</label><input id="hostName" maxlength="16" placeholder="输入主持人昵称"><label>本局玩家人数（2～20人）</label><select id="capacity">${Array.from({length:19},(_,i)=>'<option value="'+(i+2)+'" '+(i===2?"selected":"")+'>'+(i+2)+' 人</option>').join("")}</select><button class="red" id="create">创建线上房间</button><p id="hostMsg" class="muted">使用 Supabase 创建真实线上房间。</p></section>
    <section class="panel"><h2>房间状态</h2><div id="hostRoom"><p class="muted">尚未创建房间。</p></div></section></div>`);
    $("create").onclick=async()=>{try{const n=$("hostName").value.trim();if(!n)throw Error("请先输入主持人昵称");$("create").disabled=true;const d=await call({action:"create",hostName:n,capacity:+$("capacity").value});sessionStorage.setItem("unoHostCode",d.roomCode);sessionStorage.setItem("unoHostToken",d.hostToken);say("hostMsg","房间创建成功！");watch(d.roomCode,refresh);await ping();await refresh();startPolling(refresh);}catch(e){say("hostMsg",e.message,true);}finally{$("create").disabled=false;}};
    if(oldCode&&oldToken){watch(oldCode,refresh);await refresh();startPolling(refresh);}
    async function refresh(){const code=sessionStorage.getItem("unoHostCode"),token=sessionStorage.getItem("unoHostToken");if(!code||!token)return;try{const d=await call({action:"host_state",roomCode:code,hostToken:token});const p=d.public;const players=p.players||[];$("hostRoom").innerHTML='<div class="code">'+esc(code)+'</div><button id="copy">复制房间号码</button><div class="row" style="margin:16px 0"><div class="stat"><strong>'+players.length+' / '+p.capacity+'</strong><span class="muted">已加入玩家</span></div><div class="stat"><strong>'+esc(p.status)+'</strong><span class="muted">房间状态</span></div></div><h2>玩家名单</h2>'+(players.length?players.map((x,i)=>'<div class="seat"><span>'+(i+1)+'. '+esc(x.name)+'</span><b>'+(p.status==="playing"?x.cardCount+" 张":"已加入")+'</b></div>').join(""):'<p class="muted">等待玩家加入……</p>')+'<div class="row" style="margin-top:16px"><button class="red" id="start" '+(p.status!=="waiting"||players.length<2?"disabled":"")+'>开始游戏</button><button id="close" '+(p.status==="closed"?"disabled":"")+'>结束房间</button><button id="openScreen">开启投屏</button></div><p class="muted">至少 2 人才能开始，最多 '+p.capacity+' 人。</p>';
      $("copy").onclick=()=>navigator.clipboard?.writeText(code);$("openScreen").onclick=()=>{const w=window.open("screen.html?room="+encodeURIComponent(code),"_blank");if(!w)alert("浏览器阻止了弹出窗口，请允许此网站开启新窗口后重试。");};$("start").onclick=async()=>{try{await call({action:"start",roomCode:code,hostToken:token});await ping();await refresh();}catch(e){alert(e.message);}};$("close").onclick=async()=>{if(!confirm("确定结束这个房间？"))return;try{await call({action:"close",roomCode:code,hostToken:token});await ping();await refresh();}catch(e){alert(e.message);}};
    }catch(e){say("hostMsg",e.message,true);}}
  }

  async function playerPage(){
    const savedCode=sessionStorage.getItem("unoPlayerCode"),savedToken=sessionStorage.getItem("unoPlayerToken");
    shell("加入牌局","输入房间号码，和朋友一起玩经典 UNO。",`
    <section class="panel"><h2>加入房间</h2><div class="grid"><div><label>6 位房间号码</label><input id="roomCode" maxlength="6" inputmode="numeric" placeholder="例如：123456"></div><div><label>玩家昵称</label><input id="playerName" maxlength="16" placeholder="输入昵称"></div></div><button class="red" id="join">加入房间</button><p id="playerMsg" class="muted">加入后会自动保存本分页的玩家凭证。</p></section><div id="gameArea"></div>`);
    if(savedCode&&savedToken){$("roomCode").value=savedCode;watch(savedCode,refresh);await refresh();startPolling(refresh);}
    $("join").onclick=async()=>{try{const c=$("roomCode").value.trim(),n=$("playerName").value.trim();if(!/^\d{6}$/.test(c))throw Error("请输入 6 位房间号码");if(!n)throw Error("请输入玩家昵称");$("join").disabled=true;const d=await call({action:"join",roomCode:c,playerName:n});sessionStorage.setItem("unoPlayerCode",c);sessionStorage.setItem("unoPlayerToken",d.playerToken);sessionStorage.removeItem("unoDrawnCardId");watch(c,refresh);await refresh();startPolling(refresh);say("playerMsg","已成功加入房间 "+c+"！");}catch(e){say("playerMsg",e.message,true);}finally{$("join").disabled=false;}};
    async function refresh(){const c=sessionStorage.getItem("unoPlayerCode"),t=sessionStorage.getItem("unoPlayerToken");if(!c||!t)return;try{const d=await call({action:"player_state",roomCode:c,playerToken:t});renderPlayer(d);}catch(e){say("playerMsg",e.message,true);}}
    function renderPlayer(d){const p=d.myPlayer,s=d.public,seat=s.players.findIndex(x=>x.id===p.id),turn=s.status==="playing"&&s.currentPlayerIndex===seat,drawn=sessionStorage.getItem("unoDrawnCardId");$("gameArea").innerHTML='<section class="panel"><div class="row"><div class="stat"><strong>'+esc(s.status==="waiting"?"等待开局":s.status==="finished"?"游戏结束":turn?"轮到你了":"等待其他玩家")+'</strong><span class="muted">房间 '+esc(s.roomCode)+'</span></div><div class="stat"><strong>'+esc(colorNames[s.currentColor]||"未确定")+'</strong><span class="muted">当前颜色</span></div><div class="stat"><strong>'+esc(s.direction===1?"顺时针":"逆时针")+'</strong><span class="muted">出牌方向</span></div></div><h2 style="margin-top:20px">玩家状态</h2>'+s.players.map((x,i)=>'<div class="seat"><span>'+esc(x.name)+(i===s.currentPlayerIndex&&s.status==="playing"?" · 当前回合":"")+'</span><b>'+x.cardCount+' 张</b></div>').join("")+(s.status==="playing"?'<h2 style="margin-top:22px">我的手牌（'+p.hand.length+' 张）</h2><div class="cards">'+p.hand.map(c=>card(c,!turn||(drawn&&drawn!==c.id))).join("")+'</div><div class="row"><button id="draw" '+(!turn||!!drawn?"disabled":"")+'>抽一张</button><button id="pass" '+(!turn||!drawn?"disabled":"")+'>不出牌，结束回合</button><button class="red" id="uno" '+(p.hand.length!==1?"disabled":"")+'>喊 UNO</button></div>':'')+(s.status==="finished"?'<h2>🏆 '+esc(s.players.find(x=>x.id===s.players.find(y=>y.id===s.winner)?.id)?.name||"赢家")+' 获胜！</h2>':'')+'</section>';
      $("gameArea").querySelectorAll("[data-card]").forEach(btn=>btn.onclick=async()=>{const c=p.hand.find(x=>x.id===btn.dataset.card);let chosenColor=null;if(c.type==="wild"||c.type==="wild4"){chosenColor=prompt("选择颜色：red / yellow / green / blue","red");if(!colors[chosenColor])return;}try{await call({action:"play",roomCode:s.roomCode,playerToken:sessionStorage.getItem("unoPlayerToken"),cardId:c.id,chosenColor});sessionStorage.removeItem("unoDrawnCardId");await ping();await refresh();}catch(e){alert(e.message);}});
      const act=async(action)=>{try{const r=await call({action,roomCode:s.roomCode,playerToken:sessionStorage.getItem("unoPlayerToken")});if(action==="draw"&&r.myPlayer?.hand?.length)sessionStorage.setItem("unoDrawnCardId",r.myPlayer.hand[r.myPlayer.hand.length-1].id);if(action==="pass")sessionStorage.removeItem("unoDrawnCardId");await ping();await refresh();}catch(e){alert(e.message);}};
      if($("draw"))$("draw").onclick=()=>act("draw");if($("pass"))$("pass").onclick=()=>act("pass");if($("uno"))$("uno").onclick=()=>act("uno");
    }
  }

  async function screenPage(){
    shell("牌局大屏","由主持端开启的专属投屏页面。",`
    <section class="screen"><div id="screenState" style="margin-top:22px"><h2>正在验证主持端授权……</h2></div></section>`);
    const code=new URLSearchParams(location.search).get("room")||sessionStorage.getItem("unoHostCode");
    const token=sessionStorage.getItem("unoHostToken");
    if(!code||!token){$("screenState").textContent="请由主持端点击「开启投屏」进入此页面。";return;}
    try{
      await call({action:"host_state",roomCode:code,hostToken:token});
      sessionStorage.setItem("unoScreenCode",code);
      watch(code,refresh);await refresh();startPolling(refresh);
    }catch(e){$("screenState").textContent="投屏授权失败，请回到主持端重新开启投屏。";}
    async function refresh(){
      const roomCode=sessionStorage.getItem("unoScreenCode");if(!roomCode)return;
      try{
        const d=await call({action:"screen_state",roomCode});const s=d.public;
        $("screenState").innerHTML='<div class="row" style="margin:18px 0"><div class="stat"><strong>'+esc(s.status)+'</strong><span class="muted">游戏状态</span></div><div class="stat"><strong>'+esc(s.direction===1?"顺时针":"逆时针")+'</strong><span class="muted">出牌方向</span></div><div class="stat"><strong>'+esc(colorNames[s.currentColor]||"未确定")+'</strong><span class="muted">当前颜色</span></div><div class="stat"><strong>'+((s.players[s.currentPlayerIndex]||{}).name?esc(s.players[s.currentPlayerIndex].name):"--")+'</strong><span class="muted">当前玩家</span></div></div><div class="panel" style="text-align:center;color:#202631;margin:20px 0"><h2>中央弃牌</h2>'+(s.topCard?card(s.topCard,true):'<p>等待开局</p>')+'<p class="muted">牌堆剩余：'+s.drawPileCount+' 张</p></div><h2>玩家状态</h2>'+s.players.map((p,i)=>'<div class="seat"><span>'+esc(p.name)+(i===s.currentPlayerIndex&&s.status==="playing"?" · 当前回合":"")+'</span><b>'+p.cardCount+' 张</b></div>').join("")+(s.status==="finished"?'<h2>🏆 游戏结束</h2>':'');
      }catch(e){$("screenState").textContent=e.message;}
    }
  }
})();