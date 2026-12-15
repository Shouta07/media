// 希望登録のページ（journey.md の G4）、今の申し込みのページ（?view=status）、プロフィールのページ（?view=profile、note.js）。
// プロフィール（経験、ゴルフ歴、平均スコア、呼び名、年代）と同意は、最初の1回だけ聞き、2回目からは引き継ぐ（Notion「決定事項」の案）。
// 選択肢を変えるときは、gas/Code.gs の OPTIONS と operations.md の台帳の列もそろえる。
(function () {
  "use strict";

  const OPTIONS = {
    experience: ["よく行く", "年に数回", "しばらく行っていない", "これから始めたい"],
    golfYears: ["1年より短い", "1〜4年", "5〜9年", "10〜19年", "20年以上"],
    score: ["まだコースを回っていない", "90より少ない", "90〜99", "100〜109", "110〜119", "120より多い", "分からない"],
    style: ["1人で参加したい", "仲間と行きたいので段取りを頼みたい", "幹事として人を集めたい"],
    pains: ["一緒に行く人がいない", "日程が合わない", "幹事が大変", "移動が大変", "どこが良いか分からない", "ほか"],
    days: ["平日", "土日祝"],
    budget: ["1万円まで", "1〜2万円", "2〜3万円", "3万円より上", "まだ分からない"],
    ageGroup: ["", "40代以下", "50代", "60代", "70代", "80代以上"],
  };

  const PREFECTURES = ["", "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県",
    "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
    "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県",
    "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県",
    "大分県", "宮崎県", "鹿児島県", "沖縄県"];

  // messages.md の4章と同じ。変えたら config.js の CONSENT_VERSION を上げる
  const CONSENT_TEXT = [
    "運営はバイタリティデザイン合同会社です。",
    "ご登録の内容（ゴルフ歴と平均スコアの目安を含みます）と、LINE のお名前と、LINE が割り振る番号を記録します。",
    "プロフィールに好きなことや、やりたいことと、その進み具合を書いてくださったときは、それも記録します。",
    "企画のご提案と、やりたいことの計画と実行のお手伝いと、ご連絡と、サービスの改善のためだけに使います。",
    "記録を見られるのは、運営の2人だけです。",
    "かなったやりたいことを「仲間にも見せる」と選んだときだけ、呼び名とその中身を、ほかの会員へのお便りに載せます。",
    "ご本人の了解なく、ほかの会社や人に渡しません。ゴルフ場などに予約で伝えるときは、先にお知らせします。",
    "消してほしいときは、いつでもこのトークでお知らせください。",
    "ご病気や体のことは、書かなくて大丈夫です。",
  ];

  const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];

  const config = window.MEETI_CONFIG || {};
  const demo = !config.LIFF_ID;
  let idToken = null;
  let started = false;
  // 受け口から読んだ、前回までの内容。profile が null なら初めての人
  let saved = { profile: null, consentVersion: "", last: null };
  let view = "register";

  const PROFILE_KEYS = ["experience", "golfYears", "score", "nickname", "ageGroup"];

  function readUtm() {
    const params = new URLSearchParams(window.location.search);
    const utm = {};
    UTM_KEYS.forEach((key) => { utm[key] = (params.get(key) || "").slice(0, 100); });
    return utm;
  }

  function renderChoices() {
    document.querySelectorAll(".choices").forEach((box) => {
      const name = box.dataset.name;
      const type = box.dataset.type;
      OPTIONS[name].forEach((value) => {
        const label = document.createElement("label");
        label.className = "choice";
        const input = document.createElement("input");
        input.type = type;
        input.name = name;
        input.value = value;
        label.append(input, document.createTextNode(value));
        box.append(label);
      });
    });
    fillSelect(document.querySelector("select[name=prefecture]"), PREFECTURES, "選んでください");
    fillSelect(document.querySelector("select[name=ageGroup]"), OPTIONS.ageGroup, "答えない");

    const consent = document.getElementById("consent-text");
    CONSENT_TEXT.forEach((line) => {
      const p = document.createElement("p");
      p.textContent = line;
      consent.append(p);
    });
  }

  function fillSelect(select, values, emptyLabel) {
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value || emptyLabel;
      select.append(option);
    });
  }

  function collect(form) {
    const data = new FormData(form);
    const answers = {
      experience: data.get("experience") || "",
      golfYears: data.get("golfYears") || "",
      score: data.get("score") || "",
      style: data.get("style") || "",
      pains: data.getAll("pains"),
      painsNote: (data.get("painsNote") || "").trim(),
      prefecture: data.get("prefecture") || "",
      area: (data.get("area") || "").trim(),
      days: data.getAll("days"),
      period: (data.get("period") || "").trim(),
      budget: data.get("budget") || "",
      nickname: (data.get("nickname") || "").trim(),
      ageGroup: data.get("ageGroup") || "",
      consent: data.get("consent") === "on",
    };
    // プロフィールの欄を出していないときは、前回のプロフィールを使う
    if (saved.profile && view === "register") PROFILE_KEYS.forEach((key) => { answers[key] = saved.profile[key] || ""; });
    return answers;
  }

  function consentNeeded() {
    return !document.getElementById("consent-card").hidden;
  }

  // 画面ごとの確かめ。足りなければ、その画面で1つだけ伝える（journey.md の画面づくりの原則）
  const STEP_CHECKS = {
    experience: (a) => (a.experience ? "" : "コースに行く回数を選んでください。"),
    golfYears: (a) => (a.golfYears ? "" : "ゴルフ歴を選んでください。"),
    score: (a) => (a.score ? "" : "平均スコアの目安を選んでください。"),
    style: (a) => (a.style ? "" : "参加の形を選んでください。"),
    pains: (a) => (a.pains.length || a.painsNote ? "" : "困っていることを1つ以上選んでください。"),
    prefecture: (a) => (a.prefecture ? "" : "行きたい都道府県を選んでください。"),
    days: (a) => (a.days.length || a.period ? "" : "行きたい時期を選ぶか、書いてください。"),
    confirm: (a) => (consentNeeded() && !a.consent ? "個人情報の扱いへの同意にチェックを入れてください。" : ""),
  };

  // 送る前に、全部を確かめる。足りない画面の名前と文を返す
  function validate(a) {
    for (const section of activeSteps()) {
      const check = STEP_CHECKS[section.dataset.step];
      const message = check ? check(a) : "";
      if (message) return { step: section.dataset.step, message };
    }
    return null;
  }

  // ---- 1画面に1つずつ ----

  let stepIndex = 0;
  // 見直しの画面から「直す」で来たときは、次へで見直しの画面に戻る
  let backToConfirm = false;

  function activeSteps() {
    // 2回目からの人は、プロフィールの画面（.profile-part）を出さない
    return [...document.querySelectorAll("#form .step")].filter((section) => !section.classList.contains("skip"));
  }

  function showStep(index, { push = true } = {}) {
    const steps = activeSteps();
    stepIndex = Math.max(0, Math.min(index, steps.length - 1));
    document.querySelectorAll("#form .step").forEach((section) => { section.hidden = section !== steps[stepIndex]; });
    const current = steps[stepIndex];
    const last = stepIndex === steps.length - 1;
    if (last) renderConfirm();
    document.getElementById("step-count").textContent = last ? "最後に、見直して登録します" : `${stepIndex + 1} / ${steps.length - 1} 問め`;
    document.getElementById("step-bar").style.width = `${((stepIndex + 1) / steps.length) * 100}%`;
    document.getElementById("step-back").hidden = stepIndex === 0;
    document.getElementById("submit").textContent = last ? "この内容で登録する" : backToConfirm ? "見直しの画面に戻る" : "次へ";
    showError("");
    window.scrollTo(0, 0);
    current.querySelector("h2").focus({ preventScroll: true });
    // 端末の「戻る」でも、前の問いに戻れるようにする
    if (push) history.pushState({ step: stepIndex }, "");
  }

  function goToStep(name) {
    const index = activeSteps().findIndex((section) => section.dataset.step === name);
    if (index >= 0) showStep(index);
  }

  function renderConfirm() {
    const a = collect(document.getElementById("form"));
    const dl = document.getElementById("confirm-list");
    dl.replaceChildren();
    const rows = [
      ["experience", "コースに行く回数", a.experience],
      ["golfYears", "ゴルフ歴", a.golfYears],
      ["score", "平均スコアの目安", a.score],
      ["style", "参加の形", a.style],
      ["pains", "困っていること", a.pains.concat(a.painsNote || []).join("、")],
      ["prefecture", "行きたい地域", [a.prefecture, a.area].filter(Boolean).join(" ")],
      ["days", "行きたい時期", a.days.concat(a.period || []).join("、")],
      ["budget", "1回の予算", a.budget || "答えない"],
      ["me", "呼び名と年代", [a.nickname, a.ageGroup].filter(Boolean).join("、") || "答えない"],
    ];
    const shown = new Set(activeSteps().map((section) => section.dataset.step));
    rows.forEach(([step, label, value]) => {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value || "—";
      // プロフィールの画面を出していない人は、プロフィールのページで直す
      if (shown.has(step)) {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "edit";
        edit.textContent = "直す";
        edit.addEventListener("click", () => { backToConfirm = true; goToStep(step); });
        dd.append(edit);
      }
      dl.append(dt, dd);
    });
  }

  function onNext() {
    const steps = activeSteps();
    const name = steps[stepIndex].dataset.step;
    const check = STEP_CHECKS[name];
    const message = check ? check(collect(document.getElementById("form"))) : "";
    if (message) {
      showError(message);
      return;
    }
    if (backToConfirm) {
      backToConfirm = false;
      showStep(steps.length - 1);
      return;
    }
    showStep(stepIndex + 1);
  }

  async function post(body) {
    const payload = Object.assign({ idToken, utm: readUtm(), consentVersion: config.CONSENT_VERSION, consentAskFrom: config.CONSENT_ASK_FROM }, body);
    if (demo || !config.ENDPOINT) return { ok: true, demo: true, payload };
    // text/plain にして、Apps Script への送信で事前の確認（CORS のプリフライト）を起こさない
    const res = await fetch(config.ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
    return res.json();
  }

  function showError(message) {
    const el = document.getElementById("error");
    el.textContent = message;
    el.hidden = !message;
    if (message) el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.target;
    // 最後の画面のほかでは、「次へ」として動く（文字の欄で改行キーを押したときも）
    if (stepIndex < activeSteps().length - 1) {
      onNext();
      return;
    }
    const answers = collect(form);
    const problem = validate(answers);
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
      const result = await post({ type: "register", answers });
      if (!result.ok) throw new Error(result.error || "送れませんでした");
      if (!demo && window.liff.isInClient()) {
        // トークに本人の発言として残す。担当が管理画面のチャットで続きを話せるようにする
        await window.liff.sendMessages([{
          type: "text",
          text: `希望を登録しました（${answers.prefecture}、${answers.days.concat(answers.period || []).join("・")}）`,
        }]).catch(() => {});
      }
      form.hidden = true;
      document.getElementById("lead").hidden = true;
      document.getElementById("done").hidden = false;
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

  function onFirstInput() {
    if (started) return;
    started = true;
    post({ type: "event", name: "form_start" }).catch(() => {});
  }

  // 前回の答えを、フォームに入れる
  function fill(form, values) {
    Object.keys(values || {}).forEach((name) => {
      const value = values[name];
      const fields = form.querySelectorAll(`[name="${name}"]`);
      fields.forEach((field) => {
        if (field.type === "radio") field.checked = field.value === value;
        else if (field.type === "checkbox") field.checked = Array.isArray(value) && value.includes(field.value);
        else if (typeof value === "string") field.value = value;
      });
    });
  }

  // 前に同意していれば、聞き直さない。CONSENT_ASK_FROM より前の版の同意だけを聞き直す
  // 版は「2026-12-14c-draft」の形なので、末尾の -draft を外して文字の順で比べる
  function consentStillValid(version) {
    const base = (v) => String(v || "").replace(/-draft$/, "");
    return Boolean(version) && base(version) >= base(config.CONSENT_ASK_FROM);
  }

  // 前回までの内容に合わせて、どの画面を出すかを決める
  function applySaved(form) {
    const consented = consentStillValid(saved.consentVersion);
    document.getElementById("consent-card").hidden = consented;
    document.getElementById("consent-done").hidden = !consented;
    if (saved.profile) {
      const complete = ["experience", "golfYears", "score"].every((key) => saved.profile[key]);
      // 前のページで登録して、足りない項目がある人には、プロフィールの画面を埋めて出す
      if (complete) {
        document.querySelectorAll(".profile-part").forEach((section) => section.classList.add("skip"));
        document.getElementById("profile-link").hidden = false;
      } else {
        fill(form, saved.profile);
      }
      if (saved.last) fill(form, saved.last);
    }
    showStep(0, { push: false });
    history.replaceState({ step: 0 }, "");
  }

  async function loadSaved(form) {
    const loading = document.getElementById("loading");
    form.hidden = true;
    loading.hidden = false;
    try {
      const result = demo ? demoSaved() : await post({ type: "profile_get" });
      if (result.ok) saved = { profile: result.profile || null, consentVersion: result.consentVersion || "", last: result.last || null };
    } catch (err) {
      // 読めないときは、初めての人と同じく全部の欄を出す
    }
    applySaved(form);
    loading.hidden = true;
    form.hidden = false;
  }

  // 試しの形で、2回目の人を見るときは ?demo=returning を付ける
  function demoSaved() {
    if (new URLSearchParams(window.location.search).get("demo") !== "returning") return { ok: true };
    return {
      ok: true,
      consentVersion: config.CONSENT_VERSION,
      profile: { experience: "年に数回", golfYears: "5〜9年", score: "100〜109", nickname: "たろう", ageGroup: "60代" },
      last: { style: "1人で参加したい", pains: ["一緒に行く人がいない"], prefecture: "埼玉県", area: "大宮駅から1時間", days: ["平日"], budget: "1〜2万円" },
    };
  }

  // 試しの形のプロフィール。?view=profile&demo=returning で、書きかけの人を見る
  function demoNote() {
    if (new URLSearchParams(window.location.search).get("demo") !== "returning") return { ok: true };
    return Object.assign(demoSaved(), {
      hobbies: ["golf", "travel", "music"],
      hobbyDetails: { travel: { travelStyle: "国内", travelWish: "北海道の富良野" }, music: { note: "昔弾いていたギターをもう一度" } },
      goals: [
        { id: "W-902", title: "孫と北海道を旅する", category: "travel", asIs: "孫とゆっくり話せていない。何年も旅行していない", toBe: "夏休みに3泊して、一緒にラベンダー畑を歩く", excitement: 5, when: "1年以内に", step: 1, consultedAt: "", triedAt: "", reflection: "" },
        { id: "W-901", title: "ゴルフで100を切る", category: "golf", asIs: "いつも105前後", toBe: "仲間の前で99を出す", excitement: 4, when: "今年のうちに", step: 3, consultedAt: "", triedAt: "12月1日", reflection: "" },
        { id: "W-900", title: "ふるさとを訪ねる", category: "other", asIs: "", toBe: "", excitement: 3, when: "いつか", step: 4, consultedAt: "", triedAt: "", reflection: "同級生にも会えた。来年もまた行く" },
      ],
    });
  }

  async function showNote() {
    let result = { ok: true };
    try {
      result = demo ? demoNote() : await post({ type: "profile_get" });
    } catch (err) {
      // 読めないときは、初めての人と同じ形で開く
    }
    window.MeetiNote.start({
      post,
      demo,
      config,
      options: OPTIONS,
      consentText: CONSENT_TEXT,
      consentStillValid,
      data: result.ok ? result : {},
      sendText: (text) => (!demo && window.liff.isInClient()
        ? window.liff.sendMessages([{ type: "text", text }]).catch(() => {})
        : Promise.resolve()),
    });
  }

  function setupNoteView() {
    view = "note";
    document.title = "プロフィール | meeti";
    document.getElementById("title").textContent = "プロフィール";
    document.getElementById("lead").textContent = "好きなことと、やりたいことを書いておくノートです。担当が、かなえるお手伝いをします。";
    document.getElementById("form").hidden = true;
    document.getElementById("note").hidden = false;
  }

  const DEMO_STATUS = {
    ok: true,
    registered: true,
    items: [{
      customerId: "G-001",
      receivedAt: "2026年12月14日",
      status: "受け付けました。担当が地域と日程を確かめています",
      step: 1,
      active: true,
      area: "埼玉県",
      period: "土日祝",
      style: "1人で参加したい",
      budget: "1〜2万円",
      plan: null,
    }, {
      customerId: "G-000",
      receivedAt: "2026年12月14日",
      status: "企画をご提案しました。お返事をお待ちしています",
      step: 3,
      active: true,
      area: "東京都",
      period: "平日",
      plan: { date: "2027年1月20日 8:30", course: "（例）〇〇カントリークラブ", meeting: "（例）大宮駅 西口" },
    }],
  };

  function addRow(dl, label, value) {
    if (!value) return;
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    dl.append(dt, dd);
  }

  const STATUS_STEPS = ["受付", "相談", "ご提案", "お申し込み"];

  function statusCard(item) {
    const card = document.createElement("section");
    card.className = item.active ? "card status-item" : "card status-item past";
    const h2 = document.createElement("h2");
    h2.textContent = `お申し込み ${item.customerId}`;
    const now = document.createElement("p");
    now.className = "status-now";
    now.textContent = item.status;
    card.append(h2, now);
    if (item.active) {
      // 今どこまで進んでいるかを、4つの段で見せる
      const steps = document.createElement("ol");
      steps.className = "status-steps";
      STATUS_STEPS.forEach((label, i) => {
        const li = document.createElement("li");
        li.textContent = label;
        if (i < item.step) li.className = "done";
        if (i === item.step - 1) li.setAttribute("aria-current", "step");
        steps.append(li);
      });
      card.append(steps);
    }
    const dl = document.createElement("dl");
    addRow(dl, "受け付けた日", item.receivedAt);
    addRow(dl, "行きたい地域", item.area);
    addRow(dl, "行きたい時期", item.period);
    addRow(dl, "参加の形", item.style);
    addRow(dl, "1回の予算", item.budget);
    if (item.plan) {
      addRow(dl, "企画の日時", item.plan.date);
      addRow(dl, "ゴルフ場", item.plan.course);
      addRow(dl, "集合", item.plan.meeting);
    }
    card.append(dl);
    return card;
  }

  function renderStatus(result) {
    document.getElementById("status-loading").hidden = true;
    const list = document.getElementById("status-list");
    const active = result.items.filter((item) => item.active);
    const past = result.items.filter((item) => !item.active);
    if (active.length) {
      const h = document.createElement("h2");
      h.className = "list-title";
      h.textContent = `進んでいるお申し込み（${active.length}件）`;
      list.append(h, ...active.map(statusCard));
    }
    if (past.length) {
      const h = document.createElement("h2");
      h.className = "list-title";
      h.textContent = "これまでのお申し込み";
      list.append(h, ...past.map(statusCard));
    }
    if (active.length > 0) return;
    document.getElementById("status-empty-text").textContent = "今、進んでいるお申し込みはありません。";
    document.getElementById("status-register").hidden = false;
    document.getElementById("status-empty").hidden = false;
  }

  async function showStatus() {
    try {
      const result = demo ? DEMO_STATUS : await post({ type: "status" });
      if (!result.ok) throw new Error(result.error || "読めませんでした");
      renderStatus(result);
    } catch (err) {
      document.getElementById("status-loading").textContent =
        "うまく読み込めませんでした。少し待ってから、トークのメニューからもう一度開いてください。";
    }
  }

  function setupStatusView() {
    document.title = "今の申し込み | meeti";
    document.getElementById("title").textContent = "今の申し込み";
    document.getElementById("lead").textContent = "担当と進めているお申し込みを表示します。";
    document.getElementById("form").hidden = true;
    document.getElementById("status").hidden = false;
  }

  async function init() {
    renderChoices();
    const form = document.getElementById("form");
    form.addEventListener("submit", onSubmit);
    // 戻るは、いつも1つ前の問いへ（「直す」から来たときも）
    document.getElementById("step-back").addEventListener("click", () => {
      backToConfirm = false;
      showStep(stepIndex - 1);
    });
    window.addEventListener("popstate", (event) => {
      if (view !== "register" || document.getElementById("form").hidden) return;
      backToConfirm = false;
      showStep(event.state && typeof event.state.step === "number" ? event.state.step : 0, { push: false });
    });
    form.addEventListener("change", onFirstInput, { once: true });
    document.querySelectorAll(".close").forEach((button) => button.addEventListener("click", () => {
      if (!demo && window.liff.isInClient()) window.liff.closeWindow();
    }));

    // liff.line.me から開くと、最初はクエリが liff.state に入っている。どちらでも見分ける
    const params = new URLSearchParams(window.location.search);
    const state = params.get("liff.state") || "";
    const viewOf = (name) => params.get("view") === name || state.includes(`view=${name}`);
    const isStatus = viewOf("status");
    if (isStatus) setupStatusView();
    const isNote = viewOf("profile");
    if (isNote) setupNoteView();
    if (demo) {
      document.getElementById("demo-note").hidden = false;
      if (isStatus) showStatus();
      else if (isNote) showNote();
      else loadSaved(form);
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
    if (isStatus) {
      showStatus();
      return;
    }
    if (isNote) {
      showNote();
      return;
    }
    await loadSaved(form);
    if (view === "register") post({ type: "event", name: "form_open" }).catch(() => {});
  }

  init().catch(() => showError("読み込みに失敗しました。LINE のトークから開き直してください。"));
})();
