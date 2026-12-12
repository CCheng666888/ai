'use strict';

const en = new URLSearchParams(location.search).get('lang') === 'en';
const words = en ? {
  newChat:'New chat', recent:'Recent chats', tester:'Beta account', web:'Web', help:'Help', greeting:'What’s on your mind?',
  shortcut:'Shift + Enter for a new line', privacy:'Chark processes your messages and saves chats to your account so you can review or delete them in the sidebar. They are hidden after sign-out.',
  empty:'Your chats will appear here.', prompt:'Message Chark…', send:'Send message', stop:'Stop reply',
  menu:'Open sidebar', close:'Close sidebar', logout:'Sign out', you:'You', thinking:'Thinking', reasoning:'Thought process',
  answering:'Writing a reply', retrying:'Retrying', seconds:'s',
  signin:'Sign in with email', gate:'Sign in with your invited email to use Chark Web.',
  wait:'Checking your session…', closed:'Email registration for invited testers opens December 12.',
  access:'This email does not currently have web beta access.', unavailable:'Chark could not reply. Try switching to 1.4 or 1.3 in the lower-left, then resend. Your message is kept.',
  busy:'Chark is busy. Try switching to 1.4 or 1.3 in the lower-left, then resend.', input:'This message is too long. Shorten it and try again.',
  modelVersion:'Chark model version',
  delete:'Delete chat', deleteConfirm:'Delete this conversation? This cannot be undone.', deleteFailed:'Could not delete. Please try again later.',
  checkingFailed:'Could not verify your session. Check your connection and try signing in again.',
  expired:'Your session ended. Sign in again to continue.', outFailed:'Could not sign out. Please try again.',
  stopped:'Reply stopped. You can edit and resend your message.', cut:'The reply reached its length limit. You can ask Chark to continue.',
  transcript:'Conversation', ready:'Reply received.', starters:[
    ['book','Read a passage','Find the main idea','Help me find the main idea and supporting details in this passage:\n'],
    ['pen','Write a draft','Shape a first version','Help me write a first draft. My subject and audience are:\n'],
    ['code','Explain code','Walk through a snippet','Explain what this code does and walk through an example:\n']
  ]
} : {
  newChat:'新对话', recent:'最近对话', tester:'内测账号', web:'网页端', help:'帮助', greeting:'今天想聊些什么？',
  shortcut:'Shift + Enter 换行', privacy:'消息由 Chark 服务处理，对话会按你的账号保存在云端，可在侧栏回看或删除；退出登录后本页不再显示。',
  empty:'你的对话会出现在这里。', prompt:'把你的问题交给 Chark…', send:'发送消息', stop:'停止回复',
  menu:'打开侧栏', close:'关闭侧栏', logout:'退出登录', you:'你', thinking:'正在思考', reasoning:'思考过程',
  answering:'正在回答', retrying:'正在重试', seconds:' 秒',
  signin:'邮箱登录', gate:'使用受邀邮箱登录，即可进入 Chark 网页端。',
  wait:'正在确认登录状态…', closed:'12 月 12 日开放受邀邮箱注册。',
  access:'此邮箱目前没有网页端内测资格。', unavailable:'Chark 暂时无法回复。可在左下角切换到 1.4 或 1.3 版本后重新发送，消息已保留。',
  busy:'Chark 正忙，可在左下角切换到 1.4 或 1.3 版本后再试。', input:'这条消息过长，请缩短后再试。',
  modelVersion:'Chark 模型版本',
  delete:'删除对话', deleteConfirm:'确定删除这段对话吗？删除后无法恢复。', deleteFailed:'删除失败，请稍后重试。',
  checkingFailed:'暂时无法确认登录状态，请检查网络后重新登录。',
  expired:'登录已过期，请重新登录后继续。', outFailed:'退出失败，请重试。',
  stopped:'已停止回复。你可以修改消息后重新发送。', cut:'这条回复已达长度上限，可以请 Chark 继续。',
  transcript:'对话内容', ready:'已收到回复。', starters:[
    ['book','读一段文字','梳理文章要点','请帮我梳理这段文字的核心观点和依据。原文如下：\n'],
    ['pen','写一份初稿','从提纲开始','请帮我写一份初稿。主题和读者是：\n'],
    ['code','看一段代码','理解运行过程','请解释这段代码的作用，并用一个例子说明运行过程：\n']
  ]
};

const $ = id => document.getElementById(id);
const auth = ['localhost','127.0.0.1'].includes(location.hostname) ? location.origin : 'https://auth.chenc.com.cn';
const api = auth + '/api/chark-web/';
const storageKey = 'chark.web.tab.v1';
let workspace = '', chats = [], current, pending = null, checking = 0;
const mobile = matchMedia('(max-width:700px)');
const sessionChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('chark-web-session') : null;

document.documentElement.lang = en ? 'en' : 'zh-CN';
document.title = en ? 'Chark Web' : 'Chark 网页端';
document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = words[el.dataset.i18n]);
function label(id, value) { $(id).setAttribute('aria-label', value); $(id).title = value; }
label('prompt',words.prompt); label('menu',words.menu); label('close-rail',words.close); label('backdrop',words.close);
label('rail',words.recent); label('history',words.recent); label('logout',words.logout); label('transcript',words.transcript);
$('prompt').placeholder = words.prompt;
$('help').href = en ? '../en/help.html' : '../help.html';
$('brand').href = en ? '../en/' : '../';
$('language').href = en ? './' : '?lang=en';
$('language').textContent = en ? '中文' : 'EN';
$('language').lang = en ? 'zh-CN' : 'en';
$('signin').href = auth + '/chark/' + (en ? '?lang=en' : '');
$('signin').textContent = words.signin;
$('gate-message').textContent = words.wait;

// 版本切换器：1.5 / 1.4 / 1.3 是 Chark 自己的版本别名，底层供应商由服务端故障切换。
const modelSelect = $('model-version');
const MODEL_KEY = 'chark.web.modelVersion';
const MODEL_VERSIONS = ['1.5', '1.4', '1.3'];
let modelVersion = '1.5';
try { const savedVersion = localStorage.getItem(MODEL_KEY); if (MODEL_VERSIONS.includes(savedVersion)) modelVersion = savedVersion; } catch {}
modelSelect.value = modelVersion;
label('model-version', words.modelVersion);
modelSelect.addEventListener('change', () => {
  modelVersion = modelSelect.value;
  try { localStorage.setItem(MODEL_KEY, modelVersion); } catch {}
});

const icons = {
  book:'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1zm9 1v13',
  pen:'m4 16 11-11 4 4L8 20l-5 1zm9-9 4 4',
  code:'m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18'
};
function node(tag, value, className) {
  const el = document.createElement(tag);
  if (value !== undefined) el.textContent = value;
  if (className) el.className = className;
  return el;
}
for (const [icon, title, detail, text] of words.starters) {
  const btn = node('button',undefined,'starter');
  btn.type = 'button';
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
  const path = document.createElementNS(svg.namespaceURI,'path'); path.setAttribute('d',icons[icon]); svg.append(path);
  const caption = node('span'); caption.append(node('b',title),node('small',detail)); btn.append(svg,caption);
  btn.onclick = () => {
    const el = $('prompt');
    el.value = (text + el.value).slice(0,4000); el.dispatchEvent(new Event('input')); el.focus();
  };
  $('starters').append(btn);
}

function blankChat() { return { id:crypto.randomUUID(), turns:[], draft:'' }; }
function save() {
  if (!workspace) return;
  try { sessionStorage.setItem(storageKey, JSON.stringify({ workspace, chats, current:current.id })); } catch {}
}
function restore(key) {
  workspace = key; chats = []; current = blankChat();
  try {
    const data = JSON.parse(sessionStorage.getItem(storageKey));
    if (data?.workspace === key && Array.isArray(data.chats)) {
      chats = data.chats.filter(c => typeof c.id === 'string' && typeof c.draft === 'string' && Array.isArray(c.turns)
        && c.turns.every((m,i) => m?.role === (i % 2 ? 'assistant' : 'user') && typeof m.content === 'string') && c.turns.length % 2 === 0);
      current = chats.find(c => c.id === data.current) || current;
    }
  } catch {}
  if (!chats.includes(current)) chats.unshift(current);
}
function drawer(open) {
  $('shell').classList.toggle('drawer',open);
  $('backdrop').hidden = !open;
  $('menu').setAttribute('aria-expanded',String(open));
  $('main').inert = open;
  if (open) $('close-rail').focus();
}
function cancel() {
  if (pending) {
    pending.controller.abort();
    pending.dispose();
    pending = null;
    $('reply-live').textContent = '';
  }
}
function gate(message, clear = true) {
  cancel(); drawer(false); workspace = ''; chats = []; current = null;
  if (clear) { try { sessionStorage.removeItem(storageKey); } catch {} }
  $('history').replaceChildren(); $('transcript').replaceChildren(); $('prompt').value = '';
  $('email').textContent = ''; $('avatar').textContent = ''; $('notice').textContent = '';
  $('shell').hidden = true; $('gate').hidden = false;
  $('gate-message').textContent = message; $('signin').hidden = false;
}
async function checkSession() {
  const version = ++checking;
  try {
    const res = await fetch(api + 'session', {credentials:'include', cache:'no-store'});
    const data = await res.json();
    if (checking !== version) return;
    if (!res.ok) return gate(words[data.error] && data.error !== 'signin' ? words[data.error] : words.gate);
    if (workspace !== data.workspace) { cancel(); restore(data.workspace); render(); syncHistory(); }
    $('email').textContent = data.email; $('avatar').textContent = data.email.charAt(0).toUpperCase();
    $('gate').hidden = true; $('shell').hidden = false;
  } catch { if (checking === version) gate(words.checkingFailed,false); }
}
function notice(text, state) {
  const el = $('notice');
  el.textContent = text;
  el.dataset.state = state || '';
}
function controls() {
  const running = Boolean(pending);
  $('prompt').readOnly = running;
  $('send').disabled = !running && !$('prompt').value.trim();
  label('send',running ? words.stop : words.send);
  $('send').querySelector('svg').style.display = running ? 'none' : '';
  $('send').querySelector('span').hidden = !running;
}
function grow() {
  const el = $('prompt'); el.style.height = 'auto'; el.style.height = Math.min(140,el.scrollHeight) + 'px';
}
function chatTitleOf(c) {
  return (c.title || c.turns?.[0]?.content || c.draft || '').trim();
}
function renderHistory() {
  const nav = $('history'); nav.replaceChildren();
  for (const c of chats.filter(c => (c.turns && c.turns.length) || c.draft.trim())) {
    const title = chatTitleOf(c);
    const row = node('div', undefined, 'chat-item');
    const b = node('button', title, 'chat-open');
    b.title = title; b.setAttribute('aria-current', String(c === current));
    b.onclick = () => selectChat(c);
    const del = node('button', '×', 'chat-del');
    del.type = 'button'; del.title = words.delete; del.setAttribute('aria-label', words.delete);
    del.onclick = e => { e.stopPropagation(); deleteChat(c); };
    row.append(b, del); nav.append(row);
  }
  if (!nav.childElementCount) nav.append(node('p',words.empty));
}
function reasoningPanel(value, open) {
  const details = node('details', undefined, 'reasoning');
  details.open = open;
  details.append(node('summary', words.reasoning), node('div', value, 'reasoning-body'));
  return details;
}
function message(role, content, reasoning, openReasoning) {
  const article = node('article',undefined,'message ' + role);
  const heading = node('h2');
  if (role === 'assistant') {
    const img = node('img'); img.alt = ''; img.src = '../assets/chark.png'; heading.append(img);
  }
  heading.append(role === 'user' ? words.you : 'Chark'); article.append(heading);
  // 模型思考过程：有内容才显示，可折叠；最新一条助手回复默认展开，历史默认折叠
  if (role === 'assistant' && typeof reasoning === 'string' && reasoning.trim()) {
    article.append(reasoningPanel(reasoning.trim(), openReasoning));
  }
  appendContent(article, role, content);
  return article;
}
function appendContent(article, role, content) {
  const parts = role === 'assistant' ? content.split('```') : [content];
  parts.forEach((part,i) => {
    if (i % 2) article.append(node('pre',part.replace(/^[\w+#.-]*\r?\n/,'')));
    else if (part) article.append(node('p',part));
  });
}
function nearBottom(el) {
  return el.scrollHeight - el.scrollTop - el.clientHeight < 36;
}
function liveReply() {
  const controller = new AbortController();
  const article = message('assistant', '');
  const progress = node('span', undefined, 'progress');
  const phase = node('span'), elapsed = node('span', undefined, 'elapsed');
  const dots = node('span', undefined, 'dots');
  dots.append(node('i'), node('i'), node('i'));
  progress.append(dots, phase, elapsed);
  article.querySelector('h2').append(progress);
  const details = reasoningPanel('', true), body = details.lastElementChild;
  const answer = node('div', undefined, 'live-answer');
  details.hidden = true;
  article.append(details, answer);
  const start = performance.now();
  function tick() {
    elapsed.textContent = Math.floor((performance.now() - start) / 1000) + words.seconds;
  }
  function setPhase(value) {
    if (phase.textContent === value) return;
    phase.textContent = value;
    $('reply-live').textContent = 'Chark ' + value;
  }
  tick();
  setPhase(words.thinking);
  const timer = setInterval(tick, 1000);
  let frame = 0, lastText = '';
  function paint({ text, reasoning }) {
    frame = 0;
    const transcript = $('transcript');
    const follow = nearBottom(transcript), followThought = nearBottom(body);
    const previous = body.textContent;
    if (previous !== reasoning) {
      details.hidden = !reasoning.trim();
      if (previous && reasoning.startsWith(previous)) body.firstChild.appendData(reasoning.slice(previous.length));
      else body.textContent = reasoning;
      if (details.open && followThought) body.scrollTop = body.scrollHeight;
    }
    if (lastText !== text) {
      // 普通正文追加到原来的文本节点，避免每个片段都打断选中和阅读。
      if (lastText && text.startsWith(lastText) && !text.includes('```')) {
        answer.firstChild.firstChild.appendData(text.slice(lastText.length));
      } else {
        answer.replaceChildren();
        appendContent(answer, 'assistant', text);
      }
      lastText = text;
    }
    if (follow) transcript.scrollTop = transcript.scrollHeight;
  }
  return {
    controller, article,
    update(data, retry) {
      setPhase(retry ? words.retrying : data.text.trim() ? words.answering : words.thinking);
      if (!frame) frame = requestAnimationFrame(() => paint(data));
    },
    dispose() {
      clearInterval(timer);
      cancelAnimationFrame(frame);
      answer.classList.remove('live-answer');
      progress.remove();
    },
    finish(data) {
      this.dispose();
      paint(data);
      if (details.hidden) details.remove();
    }
  };
}

// 旧版 Worker 和登录、输入等错误仍返回普通 JSON。流必须收到 done 才能写入历史。
async function readReply(response, live) {
  if (!response.headers.get('Content-Type')?.includes('application/x-ndjson')) return response.json();
  const reader = response.body.getReader(), decoder = new TextDecoder();
  const data = { text:'', reasoning:'' };
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done || pending !== live) throw new Error('incomplete reply');
      buffer += decoder.decode(value, {stream:true});
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === 'error') return { error:event.error };
        if (event.type === 'done') return { ...data, ...event };
        if (event.type === 'retry') {
          data.text = data.reasoning = '';
        } else if (event.type === 'reasoning') {
          data.reasoning = (data.reasoning + event.delta).slice(0,4000);
        } else if (event.type === 'text') {
          data.text += event.delta;
        } else continue;
        live.update(data, event.type === 'retry');
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
function render() {
  const active = current.turns.length > 0 || !!pending;
  $('conversation').classList.toggle('active',active);
  $('welcome').hidden = active; $('starters').hidden = active; $('transcript').hidden = !active;
  const transcript = $('transcript'); transcript.replaceChildren();
  for (let i = 0; i < current.turns.length; i++) {
    const turn = current.turns[i];
    const openReasoning = !pending && turn.role === 'assistant' && i === current.turns.length - 1;
    transcript.append(message(turn.role, turn.content, turn.reasoning, openReasoning));
  }
  if (pending) transcript.append(message('user',current.draft.trim()), pending.article);
  $('prompt').value = pending ? '' : current.draft; controls(); grow(); renderHistory();
  requestAnimationFrame(() => { transcript.scrollTop = transcript.scrollHeight; });
}
function selectChat(chat) {
  cancel(); current = chat; drawer(false); notice(''); render(); save();
  if (!mobile.matches) $('prompt').focus();
}
// ── 服务端聊天记录：登录后拉取，每轮成功后保存，可删除（按账号隔离）──
async function syncHistory() {
  const key = workspace;
  try {
    const res = await fetch(api + 'history', { credentials: 'include', cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (!workspace || workspace !== key) return;
    const server = Array.isArray(data.chats) ? data.chats : [];
    const byId = new Map(chats.map(c => [c.id, c]));
    const merged = [];
    for (const s of server) {
      if (!s || typeof s.id !== 'string' || !Array.isArray(s.turns)) continue;
      const local = byId.get(s.id);
      if (local) {
        local.turns = s.turns; local.title = s.title; local.updatedAt = s.updatedAt;
        merged.push(local); byId.delete(s.id);
      } else {
        merged.push({ id: s.id, title: s.title, turns: s.turns, draft: '', updatedAt: s.updatedAt });
      }
    }
    for (const c of byId.values()) merged.push(c); // 本地尚未同步的新对话/草稿保留在末尾
    chats = merged;
    if (!chats.includes(current)) current = chats[0] || blankChat();
    render(); save();
  } catch { /* 网络或服务不可用时继续使用本地缓存 */ }
}
function persistChat(chat) {
  if (!chat || !Array.isArray(chat.turns) || !chat.turns.length) return;
  fetch(api + 'history/' + encodeURIComponent(chat.id), {
    method: 'PUT', credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ turns: chat.turns })
  }).then(r => r.ok ? r.json() : Promise.reject(new Error('save failed')))
    .then(d => { if (d?.chat) { chat.title = d.chat.title; chat.updatedAt = d.chat.updatedAt; renderHistory(); } })
    .catch(() => {});
}
async function deleteChat(chat) {
  if (!chat) return;
  if (!window.confirm(words.deleteConfirm)) return;
  const id = chat.id;
  chats = chats.filter(c => c !== chat);
  if (current === chat) {
    cancel();
    if (!chats.length) chats.push(blankChat());
    current = chats[0];
  }
  render(); save();
  try {
    const res = await fetch(api + 'history/' + encodeURIComponent(id), { method: 'DELETE', credentials: 'include' });
    if (!res.ok && res.status !== 404) throw new Error('delete failed');
  } catch { notice(words.deleteFailed, 'error'); syncHistory(); }
}
function contextFor(chat, text) {
  const messages = [{role:'user',content:text}];
  let size = text.length;
  for (let n = chat.turns.length - 2; n >= 0 && messages.length < 21; n -= 2) {
    const pair = chat.turns.slice(n,n+2);
    size += pair[0].content.length + pair[1].content.length;
    if (size > 12000) break;
    // 只回传正文，思考过程不进上下文，避免额外 token 膨胀
    messages.unshift(...pair.map(m => ({ role: m.role, content: m.content })));
  }
  return messages;
}
async function send(event) {
  event.preventDefault();
  if (pending) { cancel(); notice(words.stopped); render(); return; }
  const text = $('prompt').value.trim();
  if (!text || !current) return;
  const chat = current, live = liveReply();
  pending = live; chat.draft = text; save(); notice(''); render();
  try {
    const res = await fetch(api + 'chat', {method:'POST',credentials:'include',signal:live.controller.signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:contextFor(chat,text),model:modelVersion,stream:true})});
    const data = await readReply(res, live);
    if (pending !== live) return;
    if (res.status === 401 || res.status === 403) { ++checking; gate(words[data.error] && data.error !== 'signin' ? words[data.error] : words.expired); return; }
    if (!res.ok || typeof data.text !== 'string' || !data.text.trim()) { notice(words[data.error] || words.unavailable, 'error'); return; }
    data.text = data.text.trim();
    data.reasoning = typeof data.reasoning === 'string' ? data.reasoning.trim().slice(0,4000) : '';
    live.finish(data);
    pending = null;
    chat.turns.push({role:'user',content:text},{role:'assistant',content:data.text,reasoning:data.reasoning}); chat.draft = '';
    chats = [chat,...chats.filter(c => c !== chat)];
    controls(); renderHistory();
    notice(data.truncated ? words.cut : '', data.truncated ? 'cut' : '');
    $('reply-live').textContent = words.ready; save(); persistChat(chat);
    if (!mobile.matches) $('prompt').focus({preventScroll:true});
  } catch { if (pending === live) notice(words.unavailable, 'error'); }
  finally {
    if (pending === live) { cancel(); render(); if (!mobile.matches) $('prompt').focus(); }
  }
}
$('new').onclick = () => {
  let chat = chats.find(c => !c.turns.length && !c.draft.trim());
  if (!chat) { chat = blankChat(); chats.unshift(chat); }
  selectChat(chat);
};
$('menu').onclick = () => drawer(true);
function closeRail() { drawer(false); $('menu').focus(); }
$('backdrop').onclick = closeRail; $('close-rail').onclick = closeRail;
mobile.addEventListener('change',() => drawer(false));
document.addEventListener('keydown',e => { if (e.key === 'Escape' && !$('backdrop').hidden) closeRail(); });
$('prompt').addEventListener('input',() => {
  if (!current) return;
  current.draft = $('prompt').value; controls(); grow(); save();
});
$('prompt').addEventListener('keydown',e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && !pending && !mobile.matches) {
    e.preventDefault(); $('composer').requestSubmit();
  }
});
$('composer').onsubmit = send;
$('logout').onclick = async () => {
  $('logout').disabled = true; cancel(); render();
  try {
    const res = await fetch(api + 'logout',{method:'POST',credentials:'include'});
    if (!res.ok && res.status !== 401) throw Error();
    ++checking; gate(words.gate); sessionChannel?.postMessage('signed-out');
  } catch { drawer(false); notice(words.outFailed, 'error'); }
  finally { $('logout').disabled = false; }
};
if (sessionChannel) sessionChannel.onmessage = () => { ++checking; gate(words.expired); };
window.addEventListener('pageshow',e => { if (e.persisted) checkSession(); });
document.addEventListener('visibilitychange',() => { if (!document.hidden && workspace) checkSession(); });
checkSession();
