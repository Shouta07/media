// 希望登録のページ（journey.md の G4）、今の申し込みのページ（?view=status）、プロフィールのページ（?view=profile）。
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

  // 下書き。messages.md の4章と同じ。公開の前に確かめる（Notion「タスク」の T08）
  const CONSENT_TEXT = [
    "運営はバイタリティデザイン合同会社です。",
    "ご登録の内容（ゴルフ歴と平均スコアの目安を含みます）と、LINE のお名前と、LINE が割り振る番号を記録します。",
    "ゴルフの企画のご提案と、ご連絡と、サービスの改善のためだけに使います。",
    "記録を見られるのは、運営の2人だけです。",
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
  const PROFILE_LABELS = { experience: "コースに行く回数", golfYears: "ゴルフ歴", score: "平均スコアの目安", nickname: "呼び名", ageGroup: "年代" };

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

  // 足りないところを1つだけ返す。1度に1つだけ伝える（journey.md の画面づくりの原則）
  function validate(a) {
    if (consentNeeded() && !a.consent) return "個人情報の扱いへの同意にチェックを入れてください。";
    if (!a.experience) return "コースに行く回数を選んでください。";
    if (!a.golfYears) return "ゴルフ歴を選んでください。";
    if (!a.score) return "平均スコアの目安を選んでください。";
    if (view === "profile") return "";
    if (!a.style) return "参加の形を選んでください。";
    if (a.pains.length === 0 && !a.painsNote) return "困っていることを1つ以上選んでください。";
    if (!a.prefecture) return "行きたい都道府県を選んでください。";
    if (a.days.length === 0 && !a.period) return "行きたい時期を選ぶか、書いてください。";
    return "";
  }

  async function post(body) {
    const payload = Object.assign({ idToken, utm: readUtm(), consentVersion: config.CONSENT_VERSION }, body);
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
    if (message) el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function onSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const answers = collect(form);
    const message = validate(answers);
    showError(message);
    if (message) return;

    const button = document.getElementById("submit");
    const buttonText = button.textContent;
    button.disabled = true;
    button.textContent = "送っています…";
    try {
      if (view === "profile") {
        const result = await post({ type: "profile_save", answers });
        if (!result.ok) throw new Error(result.error || "送れませんでした");
        form.hidden = true;
        document.getElementById("done-title").textContent = "プロフィールを保存しました";
        document.getElementById("done-text").textContent = "次の希望登録から、この内容を使います。";
        document.getElementById("done").hidden = false;
        window.scrollTo(0, 0);
        return;
      }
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

  function hideAll(selector, hidden) {
    document.querySelectorAll(selector).forEach((el) => { el.hidden = hidden; });
  }

  function renderSummary() {
    const dl = document.getElementById("profile-summary-list");
    dl.replaceChildren();
    PROFILE_KEYS.forEach((key) => addRow(dl, PROFILE_LABELS[key], saved.profile[key]));
  }

  // 前回までの内容に合わせて、フォームの見せ方を決める
  function applySaved(form) {
    const consented = Boolean(saved.consentVersion) && saved.consentVersion === config.CONSENT_VERSION;
    document.getElementById("consent-card").hidden = consented;
    if (view === "profile") {
      hideAll(".request-part", true);
      if (saved.profile) fill(form, saved.profile);
      return;
    }
    if (!saved.profile) return;
    const complete = ["experience", "golfYears", "score"].every((key) => saved.profile[key]);
    if (!complete) {
      // 前のページで登録して、足りない項目がある人には、プロフィールの欄を埋めて出す
      fill(form, saved.profile);
      if (saved.last) fill(form, saved.last);
      return;
    }
    hideAll(".profile-part", true);
    renderSummary();
    document.getElementById("profile-summary").hidden = false;
    document.getElementById("consent-done").hidden = !consented;
    if (saved.last) fill(form, saved.last);
  }

  function setupProfileView() {
    view = "profile";
    document.title = "プロフィール | meeti";
    document.getElementById("title").textContent = "プロフィール";
    document.getElementById("lead").textContent = "ここで直した内容を、次の希望登録から使います。";
    document.getElementById("submit").textContent = "プロフィールを保存する";
    hideAll(".request-part", true);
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

  // 試しの形で見せる例
  const DEMO_STATUS = {
    ok: true,
    registered: true,
    pending: false,
    items: [{
      customerId: "G-000",
      receivedAt: "2026年12月14日",
      status: "企画をご提案しました。お返事をお待ちしています",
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

  function renderStatus(result) {
    document.getElementById("status-loading").hidden = true;
    const list = document.getElementById("status-list");
    result.items.forEach((item) => {
      const card = document.createElement("section");
      card.className = "card status-item";
      const h2 = document.createElement("h2");
      h2.textContent = `お申し込み ${item.customerId}`;
      const now = document.createElement("p");
      now.className = "status-now";
      now.textContent = item.status;
      const dl = document.createElement("dl");
      addRow(dl, "受け付けた日", item.receivedAt);
      addRow(dl, "行きたい地域", item.area);
      addRow(dl, "行きたい時期", item.period);
      if (item.plan) {
        addRow(dl, "企画の日時", item.plan.date);
        addRow(dl, "ゴルフ場", item.plan.course);
        addRow(dl, "集合", item.plan.meeting);
      }
      card.append(h2, now, dl);
      list.append(card);
    });
    if (result.items.length > 0) return;

    const text = document.getElementById("status-empty-text");
    if (result.pending) {
      text.textContent = "ご登録を受け付けました。担当が地域と日程を確かめています。確かめ終わると、ここに表示されます。";
    } else {
      text.textContent = "今、進んでいるお申し込みはありません。";
      document.getElementById("status-register").hidden = false;
    }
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
    if (viewOf("profile")) setupProfileView();
    if (demo) {
      document.getElementById("demo-note").hidden = false;
      if (isStatus) showStatus();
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
    await loadSaved(form);
    if (view === "register") post({ type: "event", name: "form_open" }).catch(() => {});
  }

  init().catch(() => showError("読み込みに失敗しました。LINE のトークから開き直してください。"));
})();
