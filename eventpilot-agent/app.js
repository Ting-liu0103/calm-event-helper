const formatMoney = value => `$${Number(value || 0).toLocaleString("en-US")}`;
const monthDay = value => {
  const date = new Date(`${value}T12:00:00`);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};
const parseMinutes = value => {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
};

function detectSamePlaceOverlaps(activities, date) {
  const active = activities.filter(item => item.startDate <= date && item.endDate >= date);
  const issues = [];
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (a.venue !== b.venue) continue;
      const overlap = Math.max(parseMinutes(a.start), parseMinutes(b.start)) < Math.min(parseMinutes(a.end), parseMinutes(b.end));
      if (overlap) issues.push(`${a.name}與${b.name}同時使用「${a.venue}」；請確認分區、動線、設備與人力是否可並行。`);
    }
  }
  return issues;
}

function renderSchedule(data, selectedDate) {
  const plan = data.event.dayPlans.find(day => day.date === selectedDate);
  const list = document.querySelector("#day-schedule");
  const note = document.querySelector("#overlap-note");
  if (!plan || !list || !note) return;
  list.innerHTML = plan.items.map(item => `<div class="schedule-item"><span class="time-chip">${item.time}</span><span class="schedule-title">${item.name}</span><span class="schedule-kind">${item.kind}</span></div>`).join("");
  const overlaps = detectSamePlaceOverlaps(data.event.activities, selectedDate);
  note.textContent = overlaps.length ? `同場地並行提醒：${overlaps.join(" ")}` : "今天目前沒有依已知時段計算出的同場地重疊。若有場佈、撤場或設備共用時段，請再補進細流。";
}

function renderTabs(data) {
  const tabs = document.querySelector("#day-tabs");
  if (!tabs) return;
  tabs.innerHTML = data.event.dayPlans.map((day, index) => `<button class="day-tab" type="button" role="tab" aria-selected="${index === 0}" aria-controls="day-schedule" data-date="${day.date}">${day.label}</button>`).join("");
  tabs.addEventListener("click", event => {
    const button = event.target.closest("button[data-date]");
    if (!button) return;
    tabs.querySelectorAll("button").forEach(tab => tab.setAttribute("aria-selected", String(tab === button)));
    renderSchedule(data, button.dataset.date);
  });
  renderSchedule(data, data.event.dayPlans[0].date);
}

function renderAlerts(data) {
  const alerts = document.querySelector("#alerts");
  const questions = data.openQuestions;
  document.querySelector("#pending-count").textContent = questions.length;
  const cards = [
    {icon:"🏟️", tone:"", title:"兩天影展與市集共用廣場", body:"3/30、3/31 的市集與影展在 18:00–20:30 重疊。需確認分區、設備、噪音/動線管理與值班組別。"},
    {icon:"⏱️", tone:"red", title:"4/1 的 20:30 收尾工作撞在一起", body:"市集和音樂會均列 20:30 結束，流程另列 20:30 起封箱與場復。建議確認觀眾散場、攤商撤場、捐贈物資封箱和場地復原的先後與負責組別。"},
    {icon:"🕰️", tone:"", title:"音樂會起始時間有兩種寫法", body:"活動總述列 18:00–20:30；節目流程列 18:30–20:30 演出。需確認 18:00 是活動開始、入場前置或舊版時間。"},
    {icon:"🧾", tone:"red", title:"企畫書與成果報告的預算基準不同", body:`企畫書總預算 ${formatMoney(data.budget.proposalBudgetTotal)}；成果報告表列預算 ${formatMoney(data.budget.outcomePlannedTotal)}，相差 ${formatMoney(data.budget.budgetVersionDifference)}。成果報告另列實支 ${formatMoney(data.budget.outcomeActualTotal)}，超出該表列預算 ${formatMoney(data.budget.outcomeVariance)}；請核對版本和決算範圍。`}
  ];
  alerts.innerHTML = cards.map(card => `<div class="alert-card ${card.tone}"><span class="alert-symbol">${card.icon}</span><div><strong>${card.title}</strong><p>${card.body}</p></div></div>`).join("");
}

function sum(list, key) { return list.reduce((total, row) => total + Number(row[key] || 0), 0); }

function renderBudget(data) {
  const rows = document.querySelector("#budget-rows");
  rows.innerHTML = data.budget.groups.map(row => `<div class="budget-row"><span>${row.name}</span><strong>${formatMoney(row.amount)}</strong></div>`).join("");
  const total = sum(data.budget.groups, "amount");
  document.querySelector("#budget-total").textContent = formatMoney(data.budget.sourceTotal);
  document.querySelector("#budget-sum").textContent = formatMoney(total);
  document.querySelector("#budget-version-gap").textContent = formatMoney(data.budget.budgetVersionDifference);
  document.querySelector("#actual-overrun").textContent = formatMoney(data.budget.outcomeVariance);
}

function renderOutcome(data) {
  const result = data.actualResults;
  const cards = [
    {label:"參與人次", value:`${result.participantsActual.toLocaleString()} / ${result.participantsPlanned.toLocaleString()}`, note:"達成預定人次"},
    {label:"工作人員", value:`${result.staffActual} / ${result.staffPlanned} 人`, note:"報告列實際與預計相同"},
    {label:"音樂會再參加意願", value:`${result.concertWouldReturnPercent}%`, note:`手環機制有 ${result.concertWristbandDissatisfactionPercent}% 表示不滿`},
    {label:"較低分項目", value:`${result.ratings.filmSeating.toFixed(2)} / 5`, note:"影展觀影區位置滿意度"}
  ];
  document.querySelector("#actual-outcomes").innerHTML = cards.map(card => `<article class="outcome-card"><span>${card.label}</span><strong>${card.value}</strong><small>${card.note}</small></article>`).join("");
  document.querySelector("#lessons-list").innerHTML = result.reflectionLessons.map((lesson, index) => `<div class="lesson-row"><span>${String(index + 1).padStart(2, "0")}</span><p>${lesson}</p></div>`).join("");
}

function renderWorkflow(workflow) {
  const container = document.querySelector("#workflow-steps");
  container.innerHTML = workflow.phases.map((phase, index) => `<article class="workflow-step"><span class="step-time">${phase.time}</span><strong>${phase.group}</strong><p>${phase.tasks.join("、")}<br><br>設備：${phase.equipment.join("、")}</p></article>`).join("");
}

function renderNextActions(data) {
  const actions = [
    `確認音樂會正式時段，以及 20:30 後的撤場/場復順序。`,
    `補上各子活動工作組名單、工作站最低人數與值班區間，才能驗算人力覆蓋。`,
    `核對企畫書與成果報告的預算版本：總額相差 ${formatMoney(data.budget.budgetVersionDifference)}，並確認實際超支 ${formatMoney(data.budget.outcomeVariance)} 的完整決算說明。`
  ];
  document.querySelector("#next-actions").innerHTML = actions.map(item => `<li>${item}</li>`).join("");
}

function renderConsistencyCheck() {
  const get = id => document.getElementById(id)?.value ?? "";
  const marketEnd = parseMinutes(get("check-market-end"));
  const concertStart = parseMinutes(get("check-concert-start"));
  const concertEnd = parseMinutes(get("check-concert-end"));
  const teardownStart = parseMinutes(get("check-teardown-start"));
  const staffAvailable = Number(get("check-staff-available"));
  const staffRequiredRaw = get("check-staff-required");
  const proposalBudget = Number(get("check-proposal-budget"));
  const reportBudget = Number(get("check-outcome-budget"));
  const actualSpend = Number(get("check-actual-spend"));
  if ([...document.querySelectorAll('.validation-panel input')].some(x=>!x.validity.valid || (!x.value && x.id!=='check-staff-required') || (x.type==='number' && !Number.isSafeInteger(+x.value))) || marketEnd<=720 || concertStart>=concertEnd) {
    document.querySelector('#validation-results').textContent='請補齊有效時段與非負整數。市集須於中午後結束，音樂會結束須晚於開始。';
    return false;
  }
  const venueOverlap = Math.max(12 * 60, concertStart) < Math.min(marketEnd, concertEnd);
  const closingBuffer = teardownStart - Math.max(marketEnd, concertEnd);
  const staffResult = staffRequiredRaw === ""
    ? "待確認：尚未輸入同時段最低人力需求，無法判斷工作人員是否足夠。"
    : staffAvailable >= Number(staffRequiredRaw)
      ? `試算通過：可用 ${staffAvailable} 人，對照輸入需求 ${Number(staffRequiredRaw)} 人。仍需用實際班表確認工作站覆蓋。`
      : `人力不足：可用 ${staffAvailable} 人，低於輸入需求 ${Number(staffRequiredRaw)} 人，差 ${Number(staffRequiredRaw) - staffAvailable} 人。`;
  const entries = [
    {tone: venueOverlap ? "red" : "green", title: venueOverlap ? "同場地時段重疊" : "同場地時段未重疊", body: venueOverlap ? `市集 12:00–${get("check-market-end")} 與音樂會 ${get("check-concert-start")}–${get("check-concert-end")} 同時使用場地；需確認分區與人力。` : "依目前輸入的時段，市集與音樂會沒有時間重疊。"},
    {tone: closingBuffer <= 0 ? "red" : "green", title: closingBuffer <= 0 ? "場復沒有緩衝時間" : "場復緩衝時間", body: closingBuffer <= 0 ? `最晚活動結束與場復開始差 ${closingBuffer} 分鐘；請調整工作順序、分區或場復時間。` : `最晚活動結束後有 ${closingBuffer} 分鐘再開始場復。`},
    {tone: staffRequiredRaw === "" ? "" : (staffAvailable >= Number(staffRequiredRaw) ? "green" : "red"), title: "同時段人力總量", body: staffResult},
    {tone: proposalBudget === reportBudget ? "green" : "red", title: "預算版本差額", body: `企畫書與成果報告預算差 ${formatMoney(Math.abs(proposalBudget - reportBudget))}；差額需對照完整預算版本。`},
    {tone: actualSpend > reportBudget ? "red" : "green", title: "成果報告實支比較", body: actualSpend > reportBudget ? `實支高於成果報告表列預算 ${formatMoney(actualSpend - reportBudget)}。` : `實支未超出成果報告表列預算，餘額 ${formatMoney(reportBudget - actualSpend)}。`}
  ];
  document.querySelector("#validation-results").innerHTML = entries.map(item => `<article class="validation-result ${item.tone}"><strong>${item.title}</strong><p>${item.body}</p></article>`).join("");
}

function bindConsistencyCheck() {
  const button = document.querySelector("#run-consistency-check");
  if (!button) return;
  button.addEventListener("click", renderConsistencyCheck);
  renderConsistencyCheck();
}

const STAFFING_STORAGE_KEY = "eventpilotStaffingV1";
let staffingState = { availability: [], shifts: [] };
const safeText = value => String(value ?? "").replace(/[&<>"']/g, character => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[character]));
const splitTags = value => String(value || "").split(/[、,，;；]/).map(item => item.trim()).filter(Boolean);
const makeId = () => (globalThis.crypto?.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(16).slice(2)}`);

function saveStaffingState() {
  localStorage.setItem(STAFFING_STORAGE_KEY, JSON.stringify(staffingState));
}

function loadStaffingState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STAFFING_STORAGE_KEY) || "null");
    if (saved && Array.isArray(saved.availability) && Array.isArray(saved.shifts)) staffingState = normalize(saved);
  } catch (error) {
    staffingState = { availability: [], shifts: [] };
  }
}

let temporaryExample=false;
function renderStaffingInputs() {
  temporaryExample=false;
  document.querySelectorAll('.choices button').forEach(b=>b.classList.remove('picked'));
  el('story').textContent='選擇情境試排，或編輯班表後按「排班並驗算」。';
  document.querySelector('#staffing-results').replaceChildren();
  document.querySelector('#staffing-status').textContent='請重新排班';
  document.querySelector('#origin').textContent=staffingState.demo?'虛構模擬（含後續調整）':'自行輸入或匯入，來源待核對';
  clearReview();
  const availability = document.querySelector("#availability-list");
  const shifts = document.querySelector("#shift-list");
  availability.innerHTML = staffingState.availability.length ? staffingState.availability.map(row => `<div class="data-row"><span><strong>${safeText(row.name)}</strong><small>${safeText(row.skills.join("、") || "未填技能")} · ${safeText(row.date)} ${safeText(row.from)}–${safeText(row.to)}</small></span><button type="button" data-remove-availability="${safeText(row.id)}" aria-label="刪除 ${safeText(row.name)}">刪除</button></div>`).join("") : `<p class="empty-list">尚未新增可值班時段。</p>`;
  shifts.innerHTML = staffingState.shifts.length ? staffingState.shifts.map(row => `<div class="data-row"><span><strong>${safeText(row.station)} · ${row.needed} 人</strong><small>${safeText(row.skills.join("、") || "不限技能")} · ${safeText(row.date)} ${safeText(row.from)}–${safeText(row.to)}</small></span><button type="button" data-remove-shift="${safeText(row.id)}" aria-label="刪除 ${safeText(row.station)}需求">刪除</button></div>`).join("") : `<p class="empty-list">尚未新增工作站需求。</p>`;
  document.querySelector("#staffing-status").textContent = `已輸入 ${staffingState.availability.length} 筆可值班時段、${staffingState.shifts.length} 項工作站需求`;
}

function localDateTime(date, time) { return new Date(`${date}T${time}:00`); }
function overlaps(aStart, aEnd, bStart, bEnd) { return aStart < bEnd && bStart < aEnd; }

function validateStaffing() {
  const issues = [];
  if (!staffingState.availability.length) issues.push("請至少新增一筆人員可值班時段。");
  if (!staffingState.shifts.length) issues.push("請至少新增一項工作站最低需求。");
  const duplicateAvail = new Set();
  staffingState.availability.forEach(row => {
    if (!row.name.trim()) issues.push("有一筆可值班資料缺少姓名。");
    if (!row.date || !row.from || !row.to || row.to <= row.from) issues.push(`${row.name || "未命名人員"} 的可值班區間無效；結束時間需晚於開始時間。`);
    const key = `${row.name.toLocaleLowerCase()}|${row.date}|${row.from}|${row.to}`;
    if (duplicateAvail.has(key)) issues.push(`${row.name} 有重複輸入的可值班區間。`);
    duplicateAvail.add(key);
  });
  staffingState.shifts.forEach(row => {
    if (!row.station.trim()) issues.push("有一項工作站需求缺少名稱。");
    if (!row.date || !row.from || !row.to || row.to <= row.from || !Number.isInteger(Number(row.needed)) || Number(row.needed) < 1) issues.push(`${row.station || "未命名工作站"} 的日期、時間或最低人數無效。`);
  });
  return issues;
}

function runStaffingAllocator() {
  lastRun=null;
  const results = document.querySelector("#staffing-results");
  const errors = validateStaffing();
  if (errors.length) {
    document.querySelector("#staffing-status").textContent = "資料尚未完整，請修正後再驗算";
    results.innerHTML = `<div class="staffing-summary red"><strong>先補齊資料</strong><ul>${errors.map(issue => `<li>${safeText(issue)}</li>`).join("")}</ul></div>`;
    return;
  }

  const personMap = new Map();
  for (const block of staffingState.availability) {
    const key = block.name.trim().toLocaleLowerCase();
    if (!personMap.has(key)) personMap.set(key, { name: block.name.trim(), skills: new Set(), blocks: [], assignments: [], assignedMinutes: 0 });
    const person = personMap.get(key);
    block.skills.forEach(skill => person.skills.add(skill.toLocaleLowerCase()));
    person.blocks.push(block);
  }
  const demands = staffingState.shifts.map(row => ({...row, needed: Number(row.needed), start: localDateTime(row.date, row.from), end: localDateTime(row.date, row.to)}));
  const candidateCount = demand => [...personMap.values()].filter(person => {
    const skillOk = !demand.skills.length || demand.skills.some(skill => person.skills.has(skill.toLocaleLowerCase()));
    const available = person.blocks.some(block => block.date === demand.date && block.from <= demand.from && block.to >= demand.to);
    return skillOk && available;
  }).length;
  demands.sort((a, b) => candidateCount(a) - candidateCount(b) || a.start - b.start || a.station.localeCompare(b.station, "zh-Hant"));

  const assignments = [];
  const shortages = [];
  for (const demand of demands) {
    const eligible = [...personMap.values()].filter(person => {
      const skillOk = !demand.skills.length || demand.skills.some(skill => person.skills.has(skill.toLocaleLowerCase()));
      const available = person.blocks.some(block => block.date === demand.date && block.from <= demand.from && block.to >= demand.to);
      const noOverlap = person.assignments.every(current => !overlaps(demand.start, demand.end, current.start, current.end));
      return skillOk && available && noOverlap;
    }).sort((a, b) => a.assignedMinutes - b.assignedMinutes || a.assignments.length - b.assignments.length || a.name.localeCompare(b.name, "zh-Hant"));

    const chosen = eligible.slice(0, demand.needed);
    for (const person of chosen) {
      person.assignments.push({start:demand.start, end:demand.end});
      const minutes = (demand.end - demand.start) / 60000;
      person.assignedMinutes += minutes;
      assignments.push({person:person.name, demand, minutes});
    }
    if (chosen.length < demand.needed) {
      const skillEligible = [...personMap.values()].filter(person => !demand.skills.length || demand.skills.some(skill => person.skills.has(skill.toLocaleLowerCase()))).length;
      const timeEligible = [...personMap.values()].filter(person => person.blocks.some(block => block.date === demand.date && block.from <= demand.from && block.to >= demand.to) && (!demand.skills.length || demand.skills.some(skill => person.skills.has(skill.toLocaleLowerCase())))).length;
      const overlapBlocked = Math.max(0, timeEligible - eligible.length);
      shortages.push({demand, assigned:chosen.length, missing:demand.needed - chosen.length, skillEligible, timeEligible, overlapBlocked});
    }
  }

  lastRun={assignments,shortages};
  const success = shortages.length === 0;
  document.querySelector("#staffing-status").textContent = success ? "已完成驗算：目前需求均有符合條件的人員" : `驗算完成：${shortages.reduce((sum, row) => sum + row.missing, 0)} 個需求人數尚未指派`;
  const assignmentRows = assignments.map(row => `<div class="assignment-row"><span><strong>${safeText(row.demand.date)} ${safeText(row.demand.from)}–${safeText(row.demand.to)}</strong><small>${safeText(row.demand.station)} · ${safeText(row.demand.skills.join("、") || "不限技能")}</small></span><b>${safeText(row.person)}</b></div>`).join("");
  const shortageRows = shortages.map(row => `<article class="shortage-card"><strong>⚠ ${safeText(row.demand.station)}：${row.assigned}/${row.demand.needed} 人，缺 ${row.missing} 人</strong><p>${safeText(row.demand.date)} ${safeText(row.demand.from)}–${safeText(row.demand.to)}。技能符合 ${row.skillEligible} 人、時段可用 ${row.timeEligible} 人，其中 ${row.overlapBlocked} 人已被重疊班次占用。</p></article>`).join("");
  const summary = `<div class="staffing-summary ${success ? "green" : "red"}"><strong>${success ? "✅ 需求覆蓋完成" : "🟠 本輪排班有未指派班位"}</strong><span>${personMap.size} 位人員 · ${assignments.length} 個已指派班位 · ${shortages.reduce((sum, row) => sum + row.missing, 0)} 個空缺</span></div>`;
  results.innerHTML = `${summary}${shortageRows ? `<div class="shortage-list">${shortageRows}</div>` : ""}${assignmentRows ? `<h3 class="results-subhead">指派結果</h3><div class="assignment-list">${assignmentRows}</div>` : ""}`;
}

function loadStaffingDemo(scenario="load-staff-demo") {
  if (!temporaryExample && (staffingState.availability.length||staffingState.shifts.length)&&!confirm("將取代目前班表。若需保留，請先取消並匯出。確定載入？")) return;
  staffingState = {
    demo:true, availability: [
      {id:makeId(),name:"示範人員 A",skills:["入口"],date:"2026-04-01",from:"17:00",to:"21:00"},
      {id:makeId(),name:"示範人員 B",skills:["入口"],date:"2026-04-01",from:"17:00",to:"21:00"},
      {id:makeId(),name:"示範人員 C",skills:["舞台"],date:"2026-04-01",from:"17:00",to:"21:00"},
      {id:makeId(),name:"示範人員 D",skills:["服務台"],date:"2026-04-01",from:"17:00",to:"21:00"},
      {id:makeId(),name:"示範人員 E",skills:["入口","服務台"],date:"2026-04-01",from:"18:00",to:"20:30"}
    ],
    shifts: [
      {id:makeId(),station:"觀眾入口",skills:["入口"],date:"2026-04-01",from:"18:00",to:"20:00",needed:2},
      {id:makeId(),station:"舞台支援",skills:["舞台"],date:"2026-04-01",from:"18:00",to:"20:30",needed:1},
      {id:makeId(),station:"服務台",skills:["服務台"],date:"2026-04-01",from:"18:00",to:"20:30",needed:1}
    ]
  };
  temporaryExample=true;
  const list=staffingState.availability;
  if(scenario==="absence")list.splice(2,1);
  if(["clash","fix"].includes(scenario)){
    list[2].name="備援 F";
    list[2].from="18:00";
    staffingState.shifts.push({id:makeId(),station:"場復",skills:["舞台"],date:"2026-04-01",from:scenario==="fix"?"20:30":"20:15",to:"21:00",needed:1});
  }
  saveStaffingState();
  renderStaffingInputs();
  temporaryExample=true;
  el(scenario).classList.add('picked');
  el('story').textContent=({"load-staff-demo":"四個班位都排滿了。試試「舞台缺勤」，看看誰能接手。",absence:"C 臨時缺席，剩下四人都沒有舞台技能。試試「備援撞班」。",clash:"F 在舞台工作到 20:30，無法同時接下 20:15 的場復。試試「安排接班」。",fix:"F 在 20:30 接手場復。到交接單試算延後 15 分鐘，留出移動時間。"})[scenario];
  runStaffingAllocator();
}

function bindStaffingPlanner() {
  loadStaffingState();
  renderStaffingInputs();
  document.querySelector("#availability-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const row = {id:makeId(),name:String(form.get("name")).trim(),skills:splitTags(form.get("skills")),date:String(form.get("date")),from:String(form.get("from")),to:String(form.get("to"))};
    if (row.to <= row.from) { alert("可下班時間要晚於可上班時間；跨午夜班請拆成兩筆時段輸入。"); return; }
    staffingState.availability.push(row); saveStaffingState(); renderStaffingInputs(); event.currentTarget.reset();
  });
  document.querySelector("#shift-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const row = {id:makeId(),station:String(form.get("station")).trim(),skills:splitTags(form.get("skills")),date:String(form.get("date")),from:String(form.get("from")),to:String(form.get("to")),needed:Number(form.get("needed"))};
    if (row.to <= row.from) { alert("工作站結束時間要晚於開始時間；跨午夜班請拆開處理。"); return; }
    staffingState.shifts.push(row); saveStaffingState(); renderStaffingInputs(); event.currentTarget.reset();
  });
  document.querySelector("#availability-list").addEventListener("click", event => {
    const button = event.target.closest("[data-remove-availability]"); if (!button) return;
    staffingState.availability = staffingState.availability.filter(row => row.id !== button.dataset.removeAvailability); saveStaffingState(); renderStaffingInputs();
  });
  document.querySelector("#shift-list").addEventListener("click", event => {
    const button = event.target.closest("[data-remove-shift]"); if (!button) return;
    staffingState.shifts = staffingState.shifts.filter(row => row.id !== button.dataset.removeShift); saveStaffingState(); renderStaffingInputs();
  });
  document.querySelector("#run-staffing-check").addEventListener("click", runStaffingAllocator);
  document.querySelectorAll('.choices button').forEach(b=>b.onclick=()=>loadStaffingDemo(b.id));
  document.querySelector("#clear-staff-data").addEventListener("click", () => {
    if(!confirm("確定清空人員與需求？"))return;
    staffingState = {availability:[],shifts:[]}; saveStaffingState(); renderStaffingInputs(); document.querySelector("#staffing-results").innerHTML = "";
  });
  document.querySelector("#export-staff-json").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(staffingState,null,2)],{type:"application/json"});
    const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href=url; link.download="eventpilot-staffing.json"; link.click(); URL.revokeObjectURL(url);
  });
  document.querySelector("#import-staff-json").addEventListener("change", async event => {
    try {
      const imported = JSON.parse(await event.target.files[0].text());
      if (!Array.isArray(imported.availability) || !Array.isArray(imported.shifts)) throw new Error("JSON 需含 availability 與 shifts 陣列。");
      const next=normalize(imported);
      if(!confirm("將以匯入檔取代目前班表，確定繼續？"))return;
      staffingState = next; saveStaffingState(); renderStaffingInputs(); document.querySelector("#staffing-results").innerHTML = "";
    } catch (error) { alert(`匯入失敗：${error.message}`); }
    event.target.value = "";
  });
}

async function init() {
  try {
    const [eventResponse, workflowResponse] = await Promise.all([
      fetch("data/mouse-festival.json"),
      fetch("data/singing-contest-workflow.json")
    ]);
    if (!eventResponse.ok || !workflowResponse.ok) throw new Error("找不到活動資料");
    const [data, workflow] = await Promise.all([eventResponse.json(), workflowResponse.json()]);
    document.querySelector("#activity-count").textContent = 3;
    document.querySelector("#booth-count").textContent = 48;
    renderTabs(data);
    renderAlerts(data);
    renderBudget(data);
    renderOutcome(data);
    renderWorkflow(workflow);
    renderNextActions(data);
    bindConsistencyCheck();
    bindStaffingPlanner();
    bindReview();
  } catch (error) {
    const main = document.querySelector("main");
    main.innerHTML = `<section class="error-box"><strong>靜靜暫時找不到資料檔。</strong><p>請從 GitHub Pages 網址開啟，或依 README 使用本機 HTTP 伺服器預覽。</p><small>${error.message}</small></section>`;
  }
}

init();
