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
    {icon:"🏟️", tone:"", title:"兩天影展與市集共用廣場", body:"3/30、3/31 的市集營運時間涵蓋影展時段。需確認分區、設備、噪音/動線管理與值班組別。"},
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
  } catch (error) {
    const main = document.querySelector("main");
    main.innerHTML = `<section class="error-box"><strong>靜靜暫時找不到資料檔。</strong><p>請從 GitHub Pages 網址開啟，或依 README 使用本機 HTTP 伺服器預覽。</p><small>${error.message}</small></section>`;
  }
}

init();
