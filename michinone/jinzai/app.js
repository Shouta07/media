// 人材の事前登録の画面の操作。中身（選択肢、順番、確かめ方、送る中身）は form.js にある。
(function () {
  "use strict";

  const F = window.JINZAI_FORM;
  const config = window.JINZAI_CONFIG || {};
  const demo = !config.LIFF_ID;
  const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
  let idToken = null;
  let stepIndex = 0;
  // 見直しの画面から「直す」で来たときは、次へで見直しの画面に戻る
  let backToConfirm = false;

  const form = () => document.getElementById("form");

  function readUtm() {
    const params = new URLSearchParams(window.location.search);
    const utm = {};
    UTM_KEYS.forEach((key) => { utm[key] = (params.get(key) || "").slice(0, 100); });
    return utm;
  }

  function renderChoices() {
    document.querySelectorAll(".choices[data-name]").forEach((box) => {
      const name = box.dataset.name;
      F.OPTIONS[name].forEach((value) => {
        const label = document.createElement("label");
        label.className = "choice";
        const input = document.createElement("input");
        input.type = box.dataset.type;
        input.name = name;
        input.value = value;
        if (name === "role") {
          // 登録の種類は、値（employer、seeker）と見せる言葉が違う。押しやすい大きなカードにする
          const title = document.createElement("span");
          title.className = "role-title";
          title.textContent = F.ROLES[value];
          const hint = document.createElement("span");
          hint.className = "role-hint";
          hint.textContent = F.ROLE_HINTS[value];
          const words = document.createElement("span");
          words.append(title, hint);
          label.append(input, words);
        } else {
          label.append(input, document.createTextNode(value));
        }
        box.append(label);
      });
    });
    document.querySelectorAll("select[name=prefecture]").forEach((select) => {
      ["", ...F.PREFECTURES].forEach((value) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value || "選んでください";
        select.append(option);
      });
    });
    // よく選ばれる都道府県は、1回押すだけで選べるようにする
    document.querySelectorAll(".quick[data-quick]").forEach((box) => {
      const select = document.querySelector(`select[name=prefecture][data-role=${box.dataset.quick}]`);
      const sync = () => box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === select.value)));
      F.QUICK_PREFECTURES.forEach((pref) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = pref;
        button.addEventListener("click", () => {
          select.value = pref;
          select.dispatchEvent(new Event("change", { bubbles: true }));
        });
        box.append(button);
      });
      select.addEventListener("change", sync);
      sync();
    });
    // 同意の説明は、大事な2行を見せ、残りは「くわしく見る」で開く（長い文で押す場所が遠くならないように）
    const consent = document.getElementById("consent-text");
    const more = document.createElement("details");
    const summaryLine = document.createElement("summary");
    summaryLine.textContent = "くわしく見る";
    more.append(summaryLine);
    F.CONSENT_TEXT.forEach((line, i) => {
      const p = document.createElement("p");
      p.textContent = line;
      (i < 2 ? consent : more).append(p);
    });
    consent.append(more);
  }

  function currentRole() {
    const checked = form().querySelector("input[name=role]:checked");
    return checked ? checked.value : "";
  }

  // 今の登録の種類で出す画面
  function activeSteps() {
    const names = F.steps(currentRole()).map((s) => s.step);
    return [...form().querySelectorAll(".step")].filter((section) => names.includes(section.dataset.step));
  }

  // 出している画面の欄だけを読む（都道府県と地域は、両方の側に同じ名前の欄がある）
  function collect() {
    const answers = { role: currentRole(), consent: false };
    activeSteps().forEach((section) => {
      section.querySelectorAll("input, select, textarea").forEach((field) => {
        if (!field.name) return;
        if (field.type === "checkbox" && field.name === "consent") answers.consent = field.checked;
        else if (field.type === "checkbox") {
          answers[field.name] = answers[field.name] || [];
          if (field.checked) answers[field.name].push(field.value);
        } else if (field.type === "radio") {
          if (field.checked) answers[field.name] = field.value;
        } else answers[field.name] = field.value;
      });
    });
    return answers;
  }

  // 足りないことは、その問いのすぐ近くに出す（画面の下の方に出すと、下のボタンに隠れて気づけない）。
  // 同意のときはチェックの上、ほかは問いの見出しの下
  function showError(message) {
    const el = document.getElementById("error");
    el.textContent = message;
    el.hidden = !message;
    if (!message) return;
    const section = activeSteps()[stepIndex];
    const anchor = section && section.dataset.step === "confirm" ? section.querySelector(".consent .check") : section && section.querySelector("h2");
    if (anchor) {
      if (anchor.matches("h2")) anchor.after(el);
      else anchor.before(el);
    }
    // 同意のときは、押すチェックが見えるところまで動かす
    (anchor && !anchor.matches("h2") ? anchor : el).scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function showStep(index, { push = true } = {}) {
    const steps = activeSteps();
    stepIndex = Math.max(0, Math.min(index, steps.length - 1));
    form().querySelectorAll(".step").forEach((section) => { section.hidden = section !== steps[stepIndex]; });
    const current = steps[stepIndex];
    const last = current.dataset.step === "confirm";
    // 説明は最初の画面にだけ出し、2問めからは問いが上の方に見えるようにする
    const first = current.dataset.step === "role";
    document.getElementById("lead").hidden = !first;
    document.getElementById("prereg-note").hidden = !first;
    document.body.classList.toggle("compact", !first);
    // 最初の画面では、まだ何問あるか決まらないので、進み具合を出さない
    document.getElementById("stepper").hidden = first;
    if (last) renderConfirm();
    if (current.dataset.step === "name") renderNameStep();
    if (current.dataset.step === "talk") syncTalkTime();
    // 種類を選ぶまでは、全部で何問かが決まらない
    const total = currentRole() ? steps.length - 1 : null;
    document.getElementById("step-count").textContent = last ? "最後に、見直して登録します"
      : total ? `${stepIndex + 1} / ${total} 問め` : "はじめに";
    document.getElementById("step-bar").style.width = total ? `${((stepIndex + 1) / steps.length) * 100}%` : "0%";
    document.getElementById("step-back").hidden = stepIndex === 0;
    // 種類はカードを押すと次へ進むので、選ぶまでは「次へ」を出さない（選んだあとに戻ってきたときは出す）
    document.getElementById("submit").hidden = first && !currentRole();
    document.getElementById("submit").textContent = last ? "この内容で登録する" : backToConfirm ? "見直しの画面に戻る" : "次へ";
    showError("");
    window.scrollTo(0, 0);
    current.querySelector("h2").focus({ preventScroll: true });
    // 端末の「戻る」でも、前の問いに戻れるようにする
    if (push) history.pushState({ step: stepIndex }, "");
    // 次の問いに進むたびに、途中までの答えを残す
    if (push) saveDraft();
  }

  function scrollToNextGroup(input) {
    const section = activeSteps()[stepIndex];
    const groups = [...section.querySelectorAll(".choices[data-type=radio]")].filter((g) => !g.closest("[hidden]"));
    const next = groups.slice(groups.indexOf(input.closest(".choices")) + 1).find((g) => !g.querySelector("input:checked"));
    if (!next) return;
    const label = next.previousElementSibling && next.previousElementSibling.matches(".sub-label") ? next.previousElementSibling : next;
    setTimeout(() => label.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }

  function goToStep(name) {
    const index = activeSteps().findIndex((section) => section.dataset.step === name);
    if (index >= 0) showStep(index);
  }

  // ひとことを受け取らない人には、時間帯を聞かない
  function syncTalkTime() {
    const checked = form().querySelector("input[name=talkFrequency]:checked");
    document.getElementById("talk-time-box").hidden = !checked || checked.value === "受け取らない";
  }

  // 会社の方には担当の方のお名前、個人の方には呼び名を聞く
  function renderNameStep() {
    const employer = currentRole() === "employer";
    document.getElementById("name-title").textContent = employer ? "ご担当の方のお名前" : "お名前";
    document.getElementById("name-label").textContent = employer ? "お名前（呼び名）" : "呼び名";
  }

  function renderConfirm() {
    const dl = document.getElementById("confirm-list");
    dl.replaceChildren();
    F.summary(collect()).forEach(([step, label, value]) => {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value || "—";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "edit";
      edit.textContent = "直す";
      edit.addEventListener("click", () => { backToConfirm = step !== "role"; goToStep(step); });
      dd.append(edit);
      dl.append(dt, dd);
    });
  }

  function onNext() {
    const name = activeSteps()[stepIndex].dataset.step;
    const message = F.checkStep(name, collect());
    if (message) {
      showError(message);
      return;
    }
    if (backToConfirm) {
      backToConfirm = false;
      showStep(activeSteps().length - 1);
      return;
    }
    showStep(stepIndex + 1);
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // 受け口に送る。試しの形では送らず、送る中身を画面に出す
  async function post(body) {
    const payload = Object.assign({ idToken, utm: readUtm(), consentVersion: config.CONSENT_VERSION }, body);
    if (demo || !config.ENDPOINT) {
      if (body.type !== "event") await sleep(800);
      return { ok: true, demo: true, payload };
    }
    // text/plain にして、Apps Script への送信で事前の確認（CORS のプリフライト）を起こさない
    const res = await fetch(config.ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
    return res.json();
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (activeSteps()[stepIndex].dataset.step !== "confirm") {
      onNext();
      return;
    }
    const answers = collect();
    const problem = F.validate(answers);
    if (problem) {
      if (problem.step !== "confirm") goToStep(problem.step);
      showError(problem.message);
      return;
    }
    const button = document.getElementById("submit");
    const buttonText = button.textContent;
    button.disabled = true;
    button.textContent = "送っています…";
    try {
      const result = await post({ type: "jinzai_register", answers: F.buildAnswers(answers) });
      if (!result.ok) throw new Error(result.error || "送れませんでした");
      if (!demo && window.liff.isInClient()) {
        // トークに本人の発言として残す。担当が管理画面のチャットで続きを話せるようにする
        await window.liff.sendMessages([{ type: "text", text: `事前登録をしました（${F.ROLES[answers.role]}）` }]).catch(() => {});
      }
      clearDraft();
      form().hidden = true;
      document.getElementById("lead").hidden = true;
      document.getElementById("draft-note").hidden = true;
      document.getElementById("done").hidden = false;
      document.body.classList.remove("compact");
      if (result.demo) {
        const pre = document.getElementById("demo-payload");
        pre.textContent = JSON.stringify(result.payload, null, 2);
        pre.hidden = false;
      }
      window.scrollTo(0, 0);
    } catch (err) {
      showError("うまく送れませんでした。少し待ってから、もう一度押してください。");
      button.disabled = false;
      button.textContent = buttonText;
    }
  }

  // ---- 途中までの答えを端末に残す ----
  // LINE の中のページは、トークに戻ると閉じてしまう。開き直したときに続きから答えられるようにする。
  // 端末の中（localStorage）にだけ置き、受け口には送らない。登録が終わったら消す
  const DRAFT_KEY = "jinzai-draft-v1";

  function saveDraft() {
    try {
      const answers = collectAll();
      if (!answers.role) return;
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ at: Date.now(), answers }));
    } catch (err) { /* 残せない端末では何もしない */ }
  }

  function loadDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
      // 7日より古いものは使わない
      if (!draft || Date.now() - draft.at > 7 * 24 * 60 * 60 * 1000) return null;
      return draft.answers;
    } catch (err) {
      return null;
    }
  }

  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (err) { /* 何もしない */ }
  }

  // 同意のほかの、全部の欄の答え（どちらの側の欄も）。都道府県と地域は、側ごとに分けて持つ
  function collectAll() {
    const answers = { role: currentRole() };
    form().querySelectorAll("input, select, textarea").forEach((field) => {
      if (!field.name || field.name === "consent" || field.name === "role") return;
      const key = field.dataset.role ? `${field.dataset.role}:${field.name}` : field.name;
      if (field.type === "checkbox") {
        answers[key] = answers[key] || [];
        if (field.checked) answers[key].push(field.value);
      } else if (field.type === "radio") {
        if (field.checked) answers[key] = field.value;
      } else answers[key] = field.value;
    });
    return answers;
  }

  function fillAll(answers) {
    Object.entries(answers).forEach(([key, value]) => {
      const [role, name] = key.includes(":") ? key.split(":") : [null, key];
      const selector = role ? `[name="${name}"][data-role="${role}"]` : `[name="${name}"]`;
      form().querySelectorAll(selector).forEach((field) => {
        if (field.type === "radio") field.checked = field.value === value;
        else if (field.type === "checkbox") field.checked = Array.isArray(value) && value.includes(field.value);
        else if (typeof value === "string") field.value = value;
        if (field.tagName === "SELECT") field.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  }

  // 続きからのときは、まだ答えていない最初の問いから。全部答えてあれば見直しの画面から
  function resumeIndex(fromDraft) {
    if (!currentRole()) return 0;
    if (!fromDraft) return 1;
    const answers = Object.assign(collect(), { consent: true });
    const problem = F.validate(answers);
    const names = activeSteps().map((section) => section.dataset.step);
    return problem ? Math.max(1, names.indexOf(problem.step)) : names.length - 1;
  }

  // ---- 毎日のひとこと（?view=today） ----

  function renderTodayDone(result) {
    const days = Array.isArray(result.monthDays) ? result.monthDays : [];
    // 続いた日数ではなく、今月お話しした日の合計を出す。途切れたことは見せない（conversation.md）
    document.getElementById("today-days").textContent = `今月お話しした日 ${days.length}日`;
    const stamps = document.getElementById("today-stamps");
    stamps.replaceChildren(...days.map((d) => {
      const span = document.createElement("span");
      span.textContent = String(Number(d.slice(8, 10)));
      return span;
    }));
    const social = document.getElementById("today-social");
    social.hidden = !(result.todayCount >= F.SOCIAL_MIN);
    if (!social.hidden) social.textContent = `今日は ${result.todayCount}人の方がお話ししてくれました。`;
    document.getElementById("today-card").hidden = true;
    document.getElementById("today-done").hidden = false;
  }

  function demoToday(answered) {
    const today = F.dayKey(new Date());
    const base = [today.slice(0, 8) + "03", today.slice(0, 8) + "05"].filter((d) => d < today);
    return { ok: true, demo: true, answeredToday: answered, monthDays: answered ? base.concat(today) : base, todayCount: 6 };
  }

  async function showToday() {
    form().hidden = true;
    document.getElementById("lead").hidden = true;
    document.getElementById("prereg-note").hidden = true;
    document.getElementById("draft-note").hidden = true;
    document.getElementById("title").textContent = "今日のひとこと";
    document.title = "今日のひとこと | micinone";
    document.getElementById("today").hidden = false;
    const question = F.questionOf(new Date());
    const now = new Date();
    document.getElementById("today-date").textContent = `${now.getMonth() + 1}月${now.getDate()}日（${"日月火水木金土"[now.getDay()]}）`;
    document.getElementById("today-question").textContent = question.text;
    const box = document.getElementById("today-choices");
    box.replaceChildren(...question.choices.map((value) => {
      const label = document.createElement("label");
      label.className = "choice";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = "todayChoice";
      input.value = value;
      label.append(input, document.createTextNode(value));
      return label;
    }));
    const send = document.getElementById("today-send");
    const error = document.getElementById("today-error");
    send.addEventListener("click", async () => {
      const checked = box.querySelector("input:checked");
      const note = document.getElementById("today-note").value.trim();
      if (!checked && !note) {
        error.textContent = "どれか1つを押すか、ひとこと書いてください。";
        error.hidden = false;
        return;
      }
      error.hidden = true;
      send.disabled = true;
      send.textContent = "送っています…";
      try {
        const body = { type: "daily_answer", day: F.dayKey(new Date()), questionId: question.id, choice: checked ? checked.value : "", note };
        const result = demo || !config.ENDPOINT ? (await sleep(600), demoToday(true)) : await post(body);
        if (!result.ok) throw new Error(result.error || "送れませんでした");
        if (!demo && window.liff.isInClient()) {
          // トークに本人の発言として残す。担当が管理画面のチャットでお返事する（チャットの返事は配信の通数に数えない）
          const words = [checked ? checked.value : "", note].filter(Boolean).join("\n");
          await window.liff.sendMessages([{ type: "text", text: `【今日のひとこと】${question.text}\n${words}` }]).catch(() => {});
        }
        renderTodayDone(result);
      } catch (err) {
        error.textContent = "うまく送れませんでした。少し待ってから、もう一度押してください。";
        error.hidden = false;
        send.disabled = false;
        send.textContent = "送る";
      }
    });
    const status = demo || !config.ENDPOINT ? demoToday(false) : await post({ type: "daily_get", day: F.dayKey(new Date()) });
    if (status.ok && status.answeredToday) renderTodayDone(status);
    if (!status.ok && status.error === "not registered") {
      // 事前登録で同意をいただいた人だけが答えられる
      document.getElementById("today-card").replaceChildren(Object.assign(document.createElement("p"), { textContent: "先に事前登録をお願いします。トークのメニューの「事前登録」から始められます。" }));
    }
    document.getElementById("today-question").focus({ preventScroll: true });
  }

  function viewFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const state = new URLSearchParams((params.get("liff.state") || "").replace(/^[^?]*\?/, ""));
    return params.get("view") || state.get("view") || "";
  }

  // 最初の問いの「どちらで登録しますか」を、URL の ?role= で決めて開けるようにする（リッチメニュー用）
  function roleFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const state = new URLSearchParams((params.get("liff.state") || "").replace(/^[^?]*\?/, ""));
    return F.parseRole(params.get("role") || state.get("role") || "");
  }

  async function init() {
    renderChoices();
    form().addEventListener("submit", onSubmit);
    document.getElementById("step-back").addEventListener("click", () => {
      backToConfirm = false;
      showStep(stepIndex - 1);
    });
    window.addEventListener("popstate", (event) => {
      if (form().hidden) return;
      backToConfirm = false;
      showStep(event.state && typeof event.state.step === "number" ? event.state.step : 0, { push: false });
    });
    // 種類を選び直したら、見直しの画面への戻りをやめ、次の問いから進める
    let draftTimer = null;
    const queueDraft = () => { clearTimeout(draftTimer); draftTimer = setTimeout(saveDraft, 400); };
    form().addEventListener("input", queueDraft);
    // LINE の画面を閉じたときや、ほかのアプリに移ったときにも残す
    window.addEventListener("pagehide", saveDraft);
    document.addEventListener("visibilitychange", () => { if (document.hidden) saveDraft(); });
    form().addEventListener("change", (event) => {
      saveDraft();
      if (event.target.name === "role") backToConfirm = false;
      if (event.target.name === "talkFrequency") syncTalkTime();
      // 1つ選べば答えが決まる画面は、選んだら次へ進む（押す回数を減らす）
      const step = activeSteps()[stepIndex].dataset.step;
      // 1画面に2つの問いがあるとき（人数と時期、回数と時間帯）は、まだ答えていない次の問いが見えるところまで動かす
      if (event.target.type === "radio" && !F.AUTO_NEXT.includes(step)) scrollToNextGroup(event.target);
      if (event.target.type === "radio" && F.AUTO_NEXT.includes(step)) setTimeout(() => {
        if (activeSteps()[stepIndex] && activeSteps()[stepIndex].dataset.step === step) onNext();
      }, 250);
    });
    document.getElementById("draft-clear").addEventListener("click", () => {
      clearDraft();
      form().reset();
      document.getElementById("draft-note").hidden = true;
      backToConfirm = false;
      showStep(0);
    });
    document.querySelectorAll(".close").forEach((button) => button.addEventListener("click", () => {
      if (!demo && window.liff.isInClient()) window.liff.closeWindow();
    }));
    const isToday = viewFromUrl() === "today";
    if (isToday && demo) {
      document.getElementById("demo-note").hidden = false;
      await showToday();
      return;
    }
    // 続きからか、リッチメニューの ?role= で、最初に出す画面を決める
    const draft = loadDraft();
    const urlRole = roleFromUrl();
    if (draft) {
      fillAll(draft);
      document.getElementById("draft-note").hidden = false;
    }
    if (urlRole && (!draft || draft.role !== urlRole)) {
      form().querySelector(`input[name=role][value=${urlRole}]`).checked = true;
    }
    showStep(resumeIndex(Boolean(draft)), { push: false });
    if (demo) {
      document.getElementById("demo-note").hidden = false;
      return;
    }
    await window.liff.init({ liffId: config.LIFF_ID });
    // liff.line.me の URL のクエリは、liff.init が付け直して開き直す。その前には何もしない
    if (new URLSearchParams(window.location.search).has("liff.state")) return;
    if (!window.liff.isLoggedIn()) {
      window.liff.login({ redirectUri: window.location.href });
      return;
    }
    idToken = window.liff.getIDToken();
    if (isToday) {
      await showToday();
      return;
    }
    post({ type: "event", name: "jinzai_form_open" }).catch(() => {});
  }

  init().catch(() => showError("読み込みに失敗しました。LINE のトークから開き直してください。"));
})();
