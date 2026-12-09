'use strict';
const $ = id => document.getElementById(id);
function element(tag, text, style) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (style) node.className = style;
  return node;
}
function button(text, action, style) {
  const node = element('button', text, style);
  node.onclick = action;
  return node;
}
function field(parent, title, value, onEdit, rows = 2) {
  const label = element('label', title);
  const input = element('textarea');
  input.rows = rows;
  input.value = value || '';
  input.oninput = () => onEdit(input.value);
  label.append(input);
  parent.append(label);
  return input;
}

const cases = [
  {name:'远岚商贸 · 渠道询盘', subject:'B20 替代型号及首单账期', sender:'远岚商贸 / 林女士',
   mail:'你好，\n\n之前采购的 B20 已停产，A30 能直接替换吗？首批预计订 50 台，能否给 60 天账期？麻烦周五前回复。\n\n谢谢！\n林女士', deadline:'周五前',
   tasks:[
    {owner:'工程',topic:'确认 A30 与 B20 的兼容性',quote:'A30 能直接替换吗？',question:'请确认 A30 能否替代 B20，以及安装时是否需要更换配件。',pending:'我们会核实 A30 与 B20 的兼容性及安装要求。',sample:'A30 的接口与 B20 兼容，但旧支架需要换成 A30 配套支架。',answer:'A30 与 B20 的接口兼容，安装时需要更换为 A30 配套支架。'},
    {owner:'财务',topic:'核实首单 50 台的账期',quote:'首批预计订 50 台，能否给 60 天账期？',question:'请核实远岚商贸首批 50 台能否申请 60 天账期。',pending:'首批 50 台的 60 天账期申请仍待确认。',sample:'该客户首单可以给 30 天，复购时再评估 60 天。内部额度先不要对外披露。',answer:'首批订单可提供 30 天账期，复购时可重新申请 60 天账期。'}
   ]},
  {name:'沐川设备 · 交付咨询',subject:'分批交付安排',sender:'沐川设备 / 陈先生',
   mail:'您好，项目现场先需要 8 套，剩下 12 套能否下月再发？请告知可行安排。',deadline:'',
   tasks:[{owner:'销售运营',topic:'核实分批交付安排',quote:'项目现场先需要 8 套，剩下 12 套能否下月再发？',question:'请确认首批 8 套及余下 12 套的可行发运时间。',pending:'我们正在核实分两批发货的安排。',sample:'首批 8 套本周可发，余下 12 套可按客户要求下月发运。',answer:'首批 8 套本周可发运，余下 12 套可安排在下月发运。'}]},
  {name:'粘贴新来信',subject:'',sender:'',mail:'',deadline:'',tasks:[],live:true}
];
let active = cases[0], tab = 'reply', timer;
function notice(message) {
  $('status').textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => { $('status').textContent = ''; }, 6500);
}
async function api(path, data) {
  const response = await fetch('/api/' + path, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '请求失败，请重试。');
  return result;
}
async function run(btn, operation) {
  btn.disabled = true;
  btn.setAttribute('aria-busy','true');
  try { await operation(); }
  catch (error) { notice(error.message); }
  finally { btn.disabled = false; btn.removeAttribute('aria-busy'); }
}
function draft(c, kind) {
  if (!c.tasks.length) return '';
  if (kind === 'reply') return ['您好，','',...c.tasks.map(t=>t.confirmed ? t.confirmed.publicText : t.pending),'','谢谢！'].join('\n');
  const lines = [c.subject || '客户询盘', '联系人：' + (c.sender || '未填写')];
  if (c.deadline) lines.push('客户要求回复时间：' + c.deadline);
  for (const t of c.tasks) {
    lines.push('', t.owner + ' · ' + t.topic, '客户原文：' + t.quote);
    if (t.confirmed) lines.push('已核实：' + t.confirmed.note, '内部回复原文：' + t.confirmed.raw);
    else lines.push('待核实：' + t.question);
  }
  return lines.join('\n');
}
function outputs() {
  const c = active;
  $('output').value = c.edits?.[tab] ?? draft(c,tab);
  $('output').disabled = !c.tasks.length;
  $('copy').disabled = !$('output').value.trim();
  $('copy').textContent = tab === 'reply' ? '复制草稿' : '复制备注';
  $('reply-tab').setAttribute('aria-pressed',String(tab === 'reply'));
  $('note-tab').setAttribute('aria-pressed',String(tab === 'note'));
}
function invalidate(c) {
  c.edits = {};
  if (active === c) { showTasks(); outputs(); }
}
function showTasks() {
  const c = active, list = $('tasks');
  list.replaceChildren();
  $('progress').textContent = c.tasks.length ? c.tasks.filter(t=>t.confirmed).length + ' / ' + c.tasks.length + ' 项已核实' : '';
  if (!c.tasks.length) list.append(element('p','分析来信后，在这里核实每项需求。','tip'));
  for (const t of c.tasks) {
    const card = element('article',undefined,'task'), head = element('div',undefined,'task-head');
    head.append(element('span',t.confirmed ? '已核实' : '待确认', 'badge' + (t.confirmed ? ' done' : '')),element('h3',t.topic),element('span',t.owner,'meta'));
    card.append(head,element('p',t.quote,'evidence'),element('p',t.confirmed ? t.confirmed.note : t.question));
    const details = element('details'), box = element('div',undefined,'review');
    details.append(element('summary',t.confirmed ? '查看确认记录' : '处理内部回复'),box);
    if (t.confirmed) {
      box.append(element('p','内部原文：' + t.confirmed.raw),element('p','对客表述：' + t.confirmed.publicText));
      box.append(button('重新核实',()=>{ delete t.confirmed; invalidate(c); notice('已恢复待确认，两个输出已更新。'); }));
    } else {
      const raw = field(box,'同事的回复原文',t.raw,value=>{
        t.raw = value; t.note = ''; t.publicText = ''; note.value = ''; publicText.value = '';
      });
      const actions = element('div',undefined,'row');
      box.append(actions);
      const suggest = button(c.live ? 'AI 提取结论' : '载入模拟内部回信',()=>run(suggest, async ()=>{
        if (!c.live) {
          t.raw = raw.value = t.sample;
          t.note = note.value = t.answer;
          t.publicText = publicText.value = t.answer;
          return;
        }
        const source = raw.value.trim();
        if (!source) throw new Error('先粘贴同事的回复。');
        const res = await api('review',{topic:t.topic,question:t.question,raw:source});
        if (raw.value.trim() !== source) throw new Error('原文已变更，请重新提取。');
        if (!res.resolved) { notice('回复仍需澄清，请继续跟进。'); return; }
        t.note = note.value = res.note;
        t.publicText = publicText.value = res.publicText;
      }));
      actions.append(suggest);
      const note = field(box,'内部结论 · 写入跟进备注',t.note,v=>{ t.note=v; });
      const publicText = field(box,'对客表述 · 仅填可披露的结论',t.publicText,v=>{ t.publicText=v; });
      box.append(button('核对原文并确认',()=>{
        if (![raw,note,publicText].every(input=>input.value.trim())) {notice('请先填写内部原文、结论和对客表述。'); return;}
        t.confirmed = {raw:raw.value.trim(),note:note.value.trim(),publicText:publicText.value.trim()};
        invalidate(c); notice('已按最新确认状态重新生成备注和草稿。');
      },'primary'));
    }
    card.append(details); list.append(card);
  }
}
let liveReady = false;
function render() {
  const c = active, source = $('source');
  source.replaceChildren();
  $('mode').textContent = c.live ? '新来信 · 模型模式' : '模拟案例 · 免密钥';
  $('deadline').textContent = c.deadline ? '客户要求回复时间：' + c.deadline : '';
  if (!c.live || c.tasks.length) {
    source.append(element('h3',c.subject || '客户询盘'),element('p',c.sender || '未填写联系人','meta'),element('p',c.mail,'message'));
    if (c.live) source.append(button('处理另一封来信',()=>{
      if (!confirm('清空本封来信和跟进记录，开始下一封？')) return;
      Object.assign(c,{subject:'',mail:'',sender:'',tasks:[],deadline:'',edits:{}}); render();
    }));
  } else {
    field(source,'客户 / 渠道商',c.sender,v=>{ c.sender=v; },1);
    field(source,'主题',c.subject,v=>{ c.subject=v; },1);
    field(source,'邮件正文',c.mail,v=>{ c.mail=v; },6);
    const analyze = button('用 AI 分析来信',()=>run(analyze, async ()=>{
      const mail = c.mail, subject = c.subject;
      const res = await api('analyze',{mail,subject});
      if (mail !== c.mail || subject !== c.subject) throw new Error('邮件已修改，请重新分析。');
      if (!res.tasks.length) throw new Error('没有识别到需要销售跟进的事项。');
      Object.assign(c,res,{edits:{}});
      if (active === c) render();
    }),'primary');
    analyze.disabled = !liveReady;
    source.append(analyze,element('p',liveReady ? '分析时正文和主题将发送至 OpenAI。' : '启动本地服务并设置 OPENAI_API_KEY 可分析新邮件。','tip'));
  }
  showTasks(); outputs();
}
cases.forEach((c,i)=>$('case').add(new Option(c.name,String(i))));
$('case').onchange = e=>{ active=cases[Number(e.target.value)]; render(); };
$('output').oninput = ()=>{ (active.edits ??= {})[tab]=$('output').value; $('copy').disabled=!$('output').value.trim(); };
$('reply-tab').onclick = ()=>{ tab='reply'; outputs(); };
$('note-tab').onclick = ()=>{ tab='note'; outputs(); };
$('copy').onclick = async ()=>{
  try { await navigator.clipboard.writeText($('output').value); notice('已复制。'); }
  catch { $('output').select(); notice('已选中文字，请使用系统复制快捷键。'); }
};
render();
if (location.protocol !== 'file:') fetch('/api/status').then(r=>r.json()).then(r=>{
  liveReady = r.ready;
  if (active.live && !active.tasks.length) render();
}).catch(()=>{});
