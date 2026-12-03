const byId = (id) => document.getElementById(id);
const steps = ["기획", "준비·제작", "실행", "정산·결과보고"];
const props = { apricot: "INVITATION", violet: "✦ · ✧", olive: "TICKET" };
const currency = new Intl.NumberFormat("ko-KR", {style:"currency", currency:"KRW"});
const dialog = byId("detail");
let fileUrls = [];

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function definition(label, value) {
  const row = element("div");
  row.append(element("dt", label), element("dd", value));
  return row;
}
function group(parent, title, children) {
  parent.append(element("h3", title), ...children);
}
function openProject(project) {
  if (dialog.open) dialog.close();
  byId("detail-name").textContent = project.name;
  const content = byId("detail-content");
  content.replaceChildren();
  const info = element("dl", undefined, "metadata");
  for (const [label, value] of [["예산",currency.format(project.budget)], ["담당자",project.lead], ["현재 단계",project.stage], ["다음 마감",project.next]]) info.append(definition(label,value));
  const phases = element("ol", undefined, "steps");
  phases.setAttribute("aria-label","진행 단계");
  for (const step of steps) {
    const item = element("li",step);
    if (step === project.stage) {item.classList.add("current"); item.setAttribute("aria-current","step");}
    phases.append(item);
  }
  content.append(info,phases);
  const schedule = element("ul");
  for (const entry of project.schedule) schedule.append(element("li",entry));
  group(content,"일정",[schedule]);
  const files = element("ul");
  for (const file of project.files) {
    const row = element("li");
    const link = element("a",file.name);
    const blob = new Blob([file.body],{type:"text/plain;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    fileUrls.push(url);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    row.append(link);
    files.append(row);
  }
  group(content,"첨부자료",[files]);
  group(content,"진행보고", project.reports.map(report => element("p",report,"report")));
  dialog.showModal();
}
function card(project) {
  const button = element("button",undefined,"folder " + project.art);
  button.setAttribute("aria-label", project.name + " 상세 열기");
  button.setAttribute("aria-haspopup","dialog");
  for (const cls of ["back","sheet","face","prop"]) {
    const part = element("span",cls === "prop" ? props[project.art] : "",cls);
    part.setAttribute("aria-hidden","true");
    button.append(part);
  }
  const details = element("dl");
  details.append(definition("예산",currency.format(project.budget)),definition("담당자",project.lead));
  button.append(element("h3",project.name),details);
  button.addEventListener("click",()=>openProject(project));
  return button;
}
async function json(file) {
  const response = await fetch(file,{cache:"no-store",credentials:"omit"});
  if (!response.ok) throw new Error("조회 실패");
  return response.json();
}
function bytes(value) {
  const raw = atob(value.replaceAll("-","+").replaceAll("_","/"));
  return Uint8Array.from(raw,ch=>ch.charCodeAt(0));
}
async function start() {
  let view;
  const params = new URLSearchParams(location.hash.slice(1));
  const mode = params.get("view");
  if (mode || params.has("pass")) {
    if (!["staff","director"].includes(mode)) throw new Error("초대 링크 확인 필요");
    const key = await crypto.subtle.importKey("raw",bytes(params.get("pass") || ""), "AES-GCM", false, ["decrypt"]);
    const envelope = await json("./" + mode + ".json");
    const plain = await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(envelope.iv),additionalData:new TextEncoder().encode(mode)},key,bytes(envelope.payload));
    view = JSON.parse(new TextDecoder().decode(plain));
    if (view.role !== mode) throw new Error("시험 역할 불일치");
  } else {
    view = await json("./example.json");
  }
  byId("desk-name").textContent = view.label;
  byId("count").textContent = "진행 " + view.projects.length + "건";
  byId("message").hidden = true;
  byId("cards").replaceChildren(...view.projects.map(card));
  if (view.work.length) {
    byId("work-list").hidden = false;
    byId("work-heading").textContent = mode === "director" ? "대표 확인 요청" : "오늘 내 업무";
    for (const work of view.work) {
      const row = element("div",undefined,"row");
      const button = element("button","원본 열기");
      button.addEventListener("click",()=>openProject(view.projects.find(p=>p.id===work.project)));
      row.append(element("strong",work.title),button);
      byId("work-items").append(row);
    }
  }
}
byId("close").addEventListener("click",()=>dialog.close());
dialog.addEventListener("close",()=>{for (const url of fileUrls) URL.revokeObjectURL(url); fileUrls=[];});
byId("home-link").addEventListener("click",event=>{event.preventDefault();if(dialog.open) dialog.close();window.scrollTo({top:0});});
start().catch(()=>{byId("message").textContent="화면을 열 수 없습니다. 받은 시험 링크 전체를 다시 열어 주세요.";});
