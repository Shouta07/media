// プロフィールのページ（?view=profile）。好きなことと、やりたいこと（すごろく）を書く。
// Notion「決定事項」の案（2026-12-14、趣味とやりたいことを聞き、すごろくで実行まで伴走する）。
// 趣味を足すときは、gas/Code.gs の HOBBIES と HOBBY_FIELDS もそろえる。
(function () {
  "use strict";

  const HOBBIES = [
    { id: "golf", label: "ゴルフ", icon: "⛳" },
    { id: "travel", label: "旅行", icon: "🧳" },
    { id: "gourmet", label: "食べ歩き", icon: "🍶" },
    { id: "learning", label: "学び直し", icon: "📚" },
    { id: "music", label: "音楽", icon: "🎵" },
    { id: "craft", label: "ものづくり", icon: "🪵" },
    { id: "health", label: "健康づくり", icon: "🚶" },
    { id: "family", label: "家族との時間", icon: "👪" },
  ];
  const OTHER = { id: "other", label: "その他", icon: "🌱" };

  // 趣味ごとの詳しいこと。選ぶ問いを2つと、書く欄を1つ。どれも任意。
  // ゴルフは希望登録と同じ3つで、別に持つ（OPTIONS は app.js から受け取る）。
  // 書く欄の key は、旅行のほかは note（前に「どんなふうに楽しみたいですか」で書いてもらったものを引き継ぐ）
  // gas/Code.gs の HOBBY_FIELDS と同じ。変えたら両方を直す（make test で食い違いを確かめる）
  const HOBBY_FIELDS = {
    travel: [
      { key: "travelStyle", label: "行きたいのは", type: "radio", options: ["国内", "海外", "どちらも"] },
      { key: "travelFrequency", label: "旅行に行く回数", type: "radio", options: ["年に1回より少ない", "年に1〜2回", "年に3回以上"] },
      { key: "travelWish", label: "行ってみたい場所", type: "text", placeholder: "例: 北海道の富良野、台湾" },
    ],
    gourmet: [
      { key: "gourmetGenre", label: "好きなのは", type: "radio", options: ["和食", "洋食", "中華・アジア", "お酒と肴", "甘いもの", "なんでも"] },
      { key: "gourmetStyle", label: "出かけ方", type: "radio", options: ["近くでふらっと", "遠くまで食べに行く", "どちらも"] },
      { key: "note", label: "行ってみたいお店や土地", type: "text", placeholder: "例: 金沢でお寿司、地元の老舗のそば屋" },
    ],
    learning: [
      { key: "learningTopic", label: "学びたいこと", type: "radio", options: ["語学", "歴史・文化", "スマホ・パソコン", "資格", "趣味の講座", "まだ決めていない"] },
      { key: "learningStyle", label: "学び方", type: "radio", options: ["教室に通う", "オンラインで", "本や動画で自分で", "仲間と一緒に"] },
      { key: "note", label: "学んで、やってみたいこと", type: "text", placeholder: "例: 英語で旅先の人と話したい" },
    ],
    music: [
      { key: "musicStyle", label: "楽しみ方", type: "radio", options: ["聴く", "演奏する", "歌う", "いくつも"] },
      { key: "musicGenre", label: "好きな音楽", type: "radio", options: ["歌謡曲・演歌", "ポップス・ロック", "ジャズ・クラシック", "民謡・和楽器", "いろいろ"] },
      { key: "note", label: "やってみたいこと", type: "text", placeholder: "例: 昔弾いていたギターをもう一度" },
    ],
    craft: [
      { key: "craftKind", label: "作りたいもの", type: "radio", options: ["木工・DIY", "陶芸", "手芸・編み物", "絵・書道", "料理・パン", "庭・野菜"] },
      { key: "craftLevel", label: "これまで", type: "radio", options: ["これから始めたい", "ときどきやる", "長く続けている"] },
      { key: "note", label: "作ってみたいもの", type: "text", placeholder: "例: 孫に木のおもちゃを作りたい" },
    ],
    health: [
      { key: "healthKind", label: "体の動かし方", type: "radio", options: ["歩く・山歩き", "体操・ヨガ", "泳ぐ", "ジム", "ダンス", "まだ決めていない"] },
      { key: "healthFrequency", label: "体を動かす回数", type: "radio", options: ["週に1回より少ない", "週に1〜2回", "週に3回以上"] },
      { key: "note", label: "目指したいこと", type: "text", placeholder: "例: 富士山に登れる体力をつけたい" },
    ],
    family: [
      { key: "familyWhat", label: "一緒にしたいこと", type: "radio", options: ["旅行", "食事", "一緒に趣味", "行事やお祝い", "家でゆっくり"] },
      { key: "familyWish", label: "今より", type: "radio", options: ["会う回数を増やしたい", "一緒に出かけたい", "思い出を形に残したい", "いまのままで十分"] },
      { key: "note", label: "思い描いていること", type: "text", placeholder: "例: 家族みんなで温泉に行きたい" },
    ],
  };

  // すごろくの4つのマス。ステップは、たまったスタンプの数
  const STEPS = [
    { label: "思い描く", done: "思い描いた", icon: "✨" },
    { label: "計画する", done: "計画した", icon: "🗺️" },
    { label: "やってみる", done: "やってみた", icon: "👟" },
    { label: "ふりかえる", done: "ふりかえった", icon: "📖" },
  ];
  const WHEN = ["今年のうちに", "1年以内に", "2〜3年のうちに", "いつか"];
  const IDEAS = ["孫と旅行に行く", "昔の仲間に会いに行く", "楽器をもう一度弾く", "夫婦で温泉に行く", "ふるさとを訪ねる", "ゴルフで100を切る"];
  // 希望登録で選んだ「ゴルフで、いつかかなえたいこと」を、やりたいことの例の先頭に出す
  const DREAM_IDEAS = {
    "家族（子ども・孫）と回る": "子どもや孫と一緒にゴルフを回る",
    "憧れのコースで回る": "憧れのコースで回る",
    "仲間とゴルフ旅行に行く": "仲間とゴルフ旅行に行く",
    "海外でプレーする": "海外のコースでプレーする",
    "エージシュートを出す": "エージシュートを出す",
    "スコアの目標を達成する": "ゴルフでスコアの目標を達成する",
  };

  let ctx = null;
  let data = null;
  let consented = false;
  let editing = null;

  // ---- 小さな道具 ----

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    });
    children.flat(Infinity).forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  const $ = (id) => document.getElementById(id);
  const hobbyOf = (id) => HOBBIES.concat(OTHER).find((h) => h.id === id);

  function toast(message) {
    const box = $("toast");
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { box.hidden = true; }, 3500);
  }

  function showNoteError(message) {
    const box = $("note-error");
    box.textContent = message;
    box.hidden = !message;
    if (message) box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function choiceGroup(name, values, type, selected) {
    return el("div", { class: "choices" }, values.map((value) => el("label", { class: "choice" },
      el("input", { type, name, value, checked: Array.isArray(selected) ? selected.includes(value) : selected === value }),
      value)));
  }

  // ---- スタンプ帳 ----

  function totalStamps() {
    return data.goals.reduce((sum, goal) => sum + goal.step, 0);
  }

  // すごろくの盤。スタートから、スタンプ1つで1マス進む。いまいるマスに「いまここ」のコマを置き、次のマスを光らせる。
  // 1枚の盤は、スタートと11マス（11マスめがゴール）。4マスずつの段を、行って戻る形（へび形）に並べる。
  // ゴールに着いたら、次の盤のスタートから始める。ゴールが先へ動かないようにする
  const TRACK = 11;

  function renderStamps() {
    const total = totalStamps();
    $("stamp-total").textContent = String(total);
    // マスごとに、どのやりたいことの、どのステップかを持つ（古いやりたいことから順に）
    const earned = [];
    data.goals.slice().reverse().forEach((goal) => {
      for (let i = 0; i < goal.step; i++) earned.push({ goal, index: i });
    });
    const sheet = Math.floor(total / TRACK);
    const pos = total % TRACK;
    const open = data.goals.find((goal) => goal.step < 4);
    const cells = [];
    for (let n = 0; n <= TRACK; n++) cells.push(trackCell(n, pos, earned[sheet * TRACK + n - 1], open));
    const track = $("track");
    track.replaceChildren();
    for (let row = 0; row * 4 < cells.length; row++) {
      track.append(el("div", { class: row % 2 ? "track-row rev" : "track-row" }, cells.slice(row * 4, row * 4 + 4)));
    }
    const board = sheet > 0 ? `${sheet + 1}枚めの盤の` : "";
    $("track-where").textContent = total === 0
      ? "いまはスタートにいます。やりたいことを書くと、1マス進みます。"
      : pos === 0
        ? `${sheet}枚めの盤のゴールに着きました。${sheet + 1}枚めのスタートから進みます。`
        : `いま ${board}${pos}マスめにいます。ゴールまで、あと ${TRACK - pos}マスです。`;
    $("stamp-next").textContent = open
      ? `次のマス: 「${open.title}」を${STEPS[open.step].label}`
      : data.goals.length ? "すべてのやりたいことが、かないました。次のやりたいことを書くと、また進めます。" : "次のマス: やりたいことを1つ書く";
    $("track-detail").hidden = true;
  }

  function trackCell(n, pos, mark, open) {
    const classes = ["cell"];
    let icon = "";
    let label = String(n);
    if (n === 0) {
      classes.push("start");
      icon = "🚩";
      label = "スタート";
    } else if (n <= pos) {
      classes.push("earned");
      icon = mark ? STEPS[mark.index].icon : "✨";
    } else if (n === TRACK) {
      classes.push("goal");
      icon = "🏁";
      label = "ゴール";
    }
    if (n === pos + 1) {
      classes.push("next");
      if (n !== TRACK) {
        icon = "👣";
        label = "つぎ";
      }
    }
    const here = n === pos;
    if (here) classes.push("here");
    const name = n === 0 ? "スタート" : n === TRACK ? "ゴール" : `${n}マスめ`;
    const button = el("button", { type: "button", class: classes.join(" "), "aria-label": `${name}。押すと、ここで何をしたかが出ます` },
      el("span", { class: "cell-icon", "aria-hidden": "true" }, icon),
      el("span", { class: "cell-label", "aria-hidden": "true" }, label),
      here ? el("span", { class: "piece", "aria-hidden": "true" }, "🧑 いまここ") : null);
    button.addEventListener("click", () => showCell(button, cellDetail(n, pos, mark, open)));
    return button;
  }

  // マスで何をしたか。やりたいことと、そのステップでしたことと、日付を出す
  function cellDetail(n, pos, mark, open) {
    const nextText = open ? `「${open.title}」を${STEPS[open.step].label}と、ここに進みます。` : "やりたいことを書くと、ここに進みます。";
    if (n === 0) return { title: "🚩 スタート", lines: ["ここから始まります。やりたいことを書くたび、計画するたび、やってみるたび、ふりかえるたびに1マス進みます。"] };
    if (n > pos) {
      if (n === pos + 1) return { title: "👣 つぎのマス", lines: [nextText] };
      if (n === TRACK) return { title: "🏁 ゴール", lines: [`あと ${TRACK - pos}マスで着きます。着いたら、次の盤のスタートから進みます。`] };
      return { title: `${n}マスめ`, lines: ["まだ進んでいないマスです。"] };
    }
    if (!mark) return { title: `${n}マスめ`, lines: ["前に進んだマスです。"] };
    const goal = mark.goal;
    const step = STEPS[mark.index];
    const lines = [`「${goal.title}」を${step.done}。`];
    const when = [goal.createdAt, goal.consultedAt, goal.triedAt, ""][mark.index];
    if (mark.index === 0 && goal.toBe) lines.push(`こうなりたい: ${goal.toBe}`);
    if (mark.index === 1 && goal.consultedAt) lines.push("担当と一緒に計画しました。");
    if (mark.index === 3 && goal.reflection) lines.push(`ふりかえり: ${goal.reflection}`);
    if (when) lines.push(`日付: ${when}`);
    return { title: `${step.icon} ${n}マスめ「${step.done}」`, lines };
  }

  function showCell(button, detail) {
    const box = $("track-detail");
    const same = !box.hidden && box.dataset.cell === button.getAttribute("aria-label");
    document.querySelectorAll("#track .cell.picked").forEach((cell) => cell.classList.remove("picked"));
    if (same) {
      box.hidden = true;
      return;
    }
    button.classList.add("picked");
    box.dataset.cell = button.getAttribute("aria-label");
    box.replaceChildren(el("p", { class: "track-detail-title" }, detail.title), ...detail.lines.map((line) => el("p", {}, line)));
    box.hidden = false;
  }

  function celebrate(goal) {
    const step = STEPS[goal.step - 1];
    $("celebrate-icon").textContent = goal.step === 4 ? "🎉" : step.icon;
    $("celebrate-title").textContent = goal.step === 4 ? "かないました！" : `「${step.done}」のスタンプ`;
    $("celebrate-text").textContent = goal.step === 4
      ? `「${goal.title}」のすごろくを、ゴールまで進めました。`
      : `「${goal.title}」が1マス進みました。次は「${STEPS[goal.step].label}」です。`;
    const box = $("celebrate");
    box.hidden = false;
    box.querySelector("button").focus();
  }

  // ---- やりたいこと ----

  function board(goal) {
    return el("ol", { class: "board", "aria-label": `すごろく。${goal.step}マス目まで進んでいます` },
      STEPS.map((step, i) => {
        const state = i < goal.step ? "done" : i === goal.step ? "current" : "todo";
        return el("li", { class: `square ${state}` },
          el("span", { class: "square-icon", "aria-hidden": "true" }, step.icon),
          el("span", { class: "square-label" }, step.label),
          state === "done" ? el("span", { class: "hanko", "aria-label": "スタンプ済み" }, "済") : null);
      }),
      el("li", { class: goal.step === 4 ? "square goal done" : "square goal todo" },
        el("span", { class: "square-icon", "aria-hidden": "true" }, "🏁"),
        el("span", { class: "square-label" }, "かなった")));
  }

  function nextAction(goal) {
    if (goal.step === 1) {
      return el("div", { class: "next" },
        el("p", { class: "next-title" }, "次のマス: 計画する"),
        el("p", { class: "note-plain" }, "いつ、だれと、どこで、いくらくらいでするかを決めます。担当と一緒に考えることもできます。"),
        goal.consultedAt ? el("p", { class: "consulted" }, `${goal.consultedAt}に担当へ相談しました。トークでご連絡します。`) : null,
        el("button", { type: "button", onclick: () => step(goal, "consult") }, "担当と一緒に計画する"),
        el("button", { type: "button", class: "secondary", onclick: () => step(goal, "planned") }, "自分で計画できた"));
    }
    if (goal.step === 2) {
      return el("div", { class: "next" },
        el("p", { class: "next-title" }, "次のマス: やってみる"),
        el("p", { class: "note-plain" }, "計画のとおりにやってみたら、押してください。"),
        el("button", { type: "button", onclick: () => step(goal, "tried") }, "やってみた！"));
    }
    if (goal.step === 3) {
      const area = el("textarea", { rows: "3", maxlength: "300", placeholder: "例: 孫が大きくなっていて驚いた。次は冬にも行きたい" });
      const share = el("input", { type: "checkbox" });
      return el("div", { class: "next" },
        el("p", { class: "next-title" }, "次のマス: ふりかえる"),
        el("label", { class: "text" }, "やってみて、どうでしたか", area),
        el("label", { class: "check share" }, share,
          el("span", {}, "仲間にも見せる（呼び名で、月に1回の「かなったこと便り」に載せます。選ばなければ、担当だけが読みます）")),
        el("button", { type: "button", onclick: () => step(goal, "reflect", area.value, share.checked) }, "ふりかえりを書く"));
    }
    return el("div", { class: "next achieved" },
      el("p", { class: "next-title" }, "🎉 かないました"),
      goal.reflection ? el("p", {}, goal.reflection) : null,
      goal.shared ? el("p", { class: "note-plain" }, "かなったこと便りで、仲間にもお知らせします") : null);
  }

  function goalCard(goal) {
    const hobby = hobbyOf(goal.category);
    return el("article", { class: goal.step === 4 ? "card goal-card achieved" : "card goal-card" },
      el("div", { class: "goal-head" },
        hobby ? el("span", { class: "tag" }, `${hobby.icon} ${hobby.label}`) : null,
        goal.when ? el("span", { class: "tag when" }, goal.when) : null,
        goal.excitement ? el("span", { class: "stars", "aria-label": `ワクワク度 ${goal.excitement}` }, "★".repeat(goal.excitement)) : null),
      el("h3", { class: "goal-title" }, goal.title),
      goal.asIs || goal.toBe ? el("div", { class: "asis-tobe" },
        el("div", { class: "asis" }, el("span", { class: "mini" }, "いま"), goal.asIs || "まだ書いていません"),
        el("span", { class: "arrow", "aria-hidden": "true" }, "→"),
        el("div", { class: "tobe" }, el("span", { class: "mini" }, "こうなりたい"), goal.toBe || "まだ書いていません")) : null,
      board(goal),
      nextAction(goal),
      el("button", { type: "button", class: "link", onclick: () => openGoalForm(goal) }, "書き直す"));
  }

  function renderGoals() {
    const list = $("goal-list");
    list.replaceChildren(...data.goals.map(goalCard));
    $("goal-empty").hidden = data.goals.length > 0;
    renderStamps();
  }

  function openGoalForm(goal) {
    editing = goal || null;
    const form = $("goal-form");
    form.reset();
    form.elements.title.value = goal ? goal.title : "";
    form.elements.asIs.value = goal ? goal.asIs : "";
    form.elements.toBe.value = goal ? goal.toBe : "";
    form.querySelectorAll("input[name=category]").forEach((i) => { i.checked = goal ? i.value === goal.category : false; });
    form.querySelectorAll("input[name=when]").forEach((i) => { i.checked = goal ? i.value === goal.when : false; });
    setStars(goal ? goal.excitement : 0);
    $("goal-form-title").textContent = goal ? "やりたいことを書き直す" : "やりたいことを書く";
    $("goal-new").hidden = true;
    form.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closeGoalForm() {
    $("goal-form").hidden = true;
    $("goal-new").hidden = false;
    editing = null;
  }

  function setStars(n) {
    $("goal-form").dataset.excitement = String(n);
    document.querySelectorAll("#star-row button").forEach((b, i) => {
      b.classList.toggle("on", i < n);
      b.setAttribute("aria-pressed", String(i < n));
    });
  }

  function buildGoalForm() {
    const form = $("goal-form");
    const fromDream = (data.future.golfDream || []).map((d) => DREAM_IDEAS[d]).filter(Boolean)
      .concat(data.future.golfDreamNote ? [data.future.golfDreamNote] : []);
    const list = fromDream.concat(IDEAS.filter((idea) => !fromDream.includes(idea)));
    const ideas = el("div", { class: "ideas" }, list.map((idea) => el("button", {
      type: "button", class: "idea", onclick: () => { form.elements.title.value = idea; },
    }, idea)));
    const categories = el("div", { class: "chips" }, HOBBIES.concat(OTHER).map((h) => el("label", { class: "chip" },
      el("input", { type: "radio", name: "category", value: h.id }), `${h.icon} ${h.label}`)));
    const stars = el("div", { id: "star-row", class: "star-row" }, [1, 2, 3, 4, 5].map((n) => el("button", {
      type: "button", "aria-label": `ワクワク度 ${n}`, onclick: () => setStars(n),
    }, "★")));
    const whens = el("div", { class: "chips" }, WHEN.map((w) => el("label", { class: "chip" },
      el("input", { type: "radio", name: "when", value: w }), w)));

    form.append(
      el("h2", { id: "goal-form-title" }, "やりたいことを書く"),
      el("label", { class: "text" }, "やりたいこと、やり残したこと",
        el("input", { type: "text", name: "title", maxlength: "60", placeholder: "例: 孫と北海道を旅する" })),
      el("p", { class: "sub-label" }, "思いつかないときは、例から選べます"), ideas,
      el("p", { class: "sub-label" }, "どんなこと"), categories,
      el("label", { class: "text" }, "いまの自分",
        el("small", {}, "できていないこと、気になっていること"),
        el("textarea", { name: "asIs", rows: "2", maxlength: "300", placeholder: "例: 孫とゆっくり話せていない。何年も旅行していない" })),
      el("label", { class: "text" }, "こうなりたい",
        el("small", {}, "かなったときの様子"),
        el("textarea", { name: "toBe", rows: "2", maxlength: "300", placeholder: "例: 夏休みに3泊して、一緒にラベンダー畑を歩く" })),
      el("p", { class: "sub-label" }, "ワクワク度"), stars,
      el("p", { class: "sub-label" }, "いつごろ"), whens,
      el("button", { type: "submit" }, "すごろくを始める"),
      el("button", { type: "button", class: "secondary", onclick: closeGoalForm }, "やめる"));
    form.addEventListener("submit", onGoalSubmit);
  }

  async function onGoalSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const title = form.elements.title.value.trim();
    if (!title) {
      showNoteError("やりたいことを書いてください。");
      return;
    }
    showNoteError("");
    if (!(await ensureConsent())) return;
    const goal = {
      id: editing ? editing.id : "",
      title,
      category: (form.querySelector("input[name=category]:checked") || {}).value || "",
      asIs: form.elements.asIs.value.trim(),
      toBe: form.elements.toBe.value.trim(),
      excitement: Number(form.dataset.excitement || 0),
      when: (form.querySelector("input[name=when]:checked") || {}).value || "",
    };
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const result = await ctx.post({ type: "goal_save", goal }, () => ({ ok: true, goal: demoSave(goal) }));
      if (!result.ok) throw new Error(result.error);
      const index = data.goals.findIndex((g) => g.id === result.goal.id);
      if (index >= 0) data.goals[index] = result.goal;
      else data.goals.unshift(result.goal);
      closeGoalForm();
      renderGoals();
      if (index < 0) celebrate(result.goal);
    } catch (err) {
      showNoteError("うまく保存できませんでした。少し待ってから、もう一度押してください。");
    } finally {
      button.disabled = false;
    }
  }

  async function step(goal, action, note, share) {
    if (action === "reflect" && !String(note || "").trim()) {
      showNoteError("ふりかえりを、ひとこと書いてください。");
      return;
    }
    showNoteError("");
    if (!(await ensureConsent())) return;
    try {
      const result = await ctx.post({ type: "goal_step", id: goal.id, action, note, share: share === true }, () => ({ ok: true, goal: demoStep(goal, action, note, share) }));
      if (!result.ok) throw new Error(result.error);
      if (action === "consult") {
        // トークに本人の発言として残し、担当がチャットで続きを話せるようにする
        await ctx.sendText(`やりたいこと「${goal.title}」の計画を、担当と一緒に考えたいです。`);
        toast("担当に伝えました。トークでご連絡します。");
      }
      const before = goal.step;
      Object.assign(goal, result.goal);
      renderGoals();
      if (goal.step > before) celebrate(goal);
    } catch (err) {
      showNoteError("うまく送れませんでした。少し待ってから、もう一度押してください。");
    }
  }

  // ---- 好きなこと、わたしのこと ----

  function buildLikes() {
    const form = $("profile-form");
    const grid = $("hobby-grid");
    HOBBIES.forEach((h) => {
      grid.append(el("label", { class: "tile" },
        el("input", { type: "checkbox", name: "hobbies", value: h.id, checked: data.hobbies.includes(h.id), onchange: renderDetails }),
        el("span", { class: "tile-icon", "aria-hidden": "true" }, h.icon),
        el("span", { class: "tile-label" }, h.label)));
    });
    const other = (data.hobbyDetails.other || {}).note || "";
    $("hobby-other").value = other;

    const opts = ctx.options;
    $("detail-golf").append(
      el("h3", {}, "⛳ ゴルフのこと"),
      el("p", { class: "sub-label" }, "コースに行く回数"), choiceGroup("experience", opts.experience, "radio", data.profile.experience),
      el("p", { class: "sub-label" }, "ゴルフ歴"), choiceGroup("golfYears", opts.golfYears, "radio", data.profile.golfYears),
      el("p", { class: "sub-label" }, "18ホールの平均スコアの目安"), choiceGroup("score", opts.score, "radio", data.profile.score),
      el("p", { class: "sub-label" }, "何歳までゴルフを続けたいですか"), choiceGroup("golfUntil", opts.golfUntil, "radio", data.future.golfUntil || ""),
      el("p", { class: "sub-label" }, "今のプレーに近いもの"), choiceGroup("playStyle", opts.playStyle, "radio", data.future.playStyle || ""),
      el("p", { class: "sub-label" }, "ゴルフで、いつかかなえたいこと（いくつでも）"), choiceGroup("golfDream", opts.golfDream, "checkbox", data.future.golfDream || []),
      el("label", { class: "text" }, "ほかにあれば", el("input", { type: "text", name: "golfDreamNote", maxlength: "100", value: data.future.golfDreamNote || "" })),
      el("p", { class: "sub-label" }, "一緒に回ってみたい人（いくつでも）"), choiceGroup("companions", opts.companions, "checkbox", data.future.companions || []));

    // わたしのこと: お金の目安と、この1年の変化。どちらも任意（Notion「決定事項」の案、山頂で効く問い）
    $("me-more").append(
      el("p", { class: "note-plain" }, "どちらも任意です。答えていただくと、無理のない企画や、お祝いの企画のご提案に使います。"),
      el("p", { class: "sub-label" }, "趣味やお出かけに使う、1年のお金の目安"), choiceGroup("yearlyBudget", opts.yearlyBudget, "radio", data.future.yearlyBudget || ""),
      el("p", { class: "sub-label" }, "この1年であったこと（いくつでも）"), choiceGroup("lifeEvents", opts.lifeEvents, "checkbox", data.future.lifeEvents || []));

    // ゴルフのほかの趣味は、HOBBY_FIELDS から1枚ずつカードを作る。名前は「趣味-項目」にして、趣味どうしで重ならないようにする
    const details = $("detail-hobbies");
    HOBBIES.filter((h) => HOBBY_FIELDS[h.id]).forEach((h) => {
      const saved = data.hobbyDetails[h.id] || {};
      details.append(el("section", { class: "card hobby-detail", "data-hobby": h.id, hidden: true },
        el("h3", {}, `${h.icon} ${h.label}のこと`),
        el("p", { class: "note-plain" }, "どれも任意です。答えたものだけ、企画や仲間選びに使います。"),
        HOBBY_FIELDS[h.id].map((f) => f.type === "radio"
          ? [el("p", { class: "sub-label" }, f.label), choiceGroup(`${h.id}-${f.key}`, f.options, "radio", saved[f.key] || "")]
          : el("label", { class: "text" }, f.label, el("input", { type: "text", name: `${h.id}-${f.key}`, maxlength: "100", placeholder: f.placeholder, value: saved[f.key] || "" })))));
    });

    form.elements.nickname.value = data.profile.nickname || "";
    const age = form.elements.ageGroup;
    opts.ageGroup.forEach((value) => age.append(el("option", { value }, value || "答えない")));
    age.value = data.profile.ageGroup || "";
    renderDetails();
    form.addEventListener("submit", onProfileSubmit);
    // 変えたのに保存していないことが分かるように、保存のボタンの文字を変える
    form.addEventListener("change", () => setDirty(true));
    form.addEventListener("input", () => setDirty(true));
    allowUnselect(form);
  }

  function chosenHobbies() {
    return [...document.querySelectorAll("#hobby-grid input:checked")].map((i) => i.value);
  }

  function renderDetails() {
    const chosen = chosenHobbies();
    $("detail-golf").hidden = !chosen.includes("golf");
    document.querySelectorAll(".hobby-detail").forEach((card) => { card.hidden = !chosen.includes(card.dataset.hobby); });
  }

  function collectProfile() {
    const form = $("profile-form");
    const value = (name) => { const f = form.querySelector(`[name="${name}"]:checked`) || form.querySelector(`input[type=text][name="${name}"], select[name="${name}"]`); return f ? f.value.trim() : ""; };
    const hobbies = chosenHobbies();
    const details = {};
    hobbies.filter((id) => HOBBY_FIELDS[id]).forEach((id) => {
      details[id] = Object.fromEntries(HOBBY_FIELDS[id].map((f) => [f.key, value(`${id}-${f.key}`)]));
    });
    const other = $("hobby-other").value.trim();
    if (other) details.other = { note: other };
    const many = (name) => [...form.querySelectorAll(`[name="${name}"]:checked`)].map((i) => i.value);
    return {
      golfUntil: value("golfUntil"),
      playStyle: value("playStyle"),
      golfDream: many("golfDream"),
      golfDreamNote: value("golfDreamNote"),
      companions: many("companions"),
      yearlyBudget: value("yearlyBudget"),
      lifeEvents: many("lifeEvents"),
      nickname: value("nickname"),
      ageGroup: value("ageGroup"),
      experience: value("experience"),
      golfYears: value("golfYears"),
      score: value("score"),
      hobbies,
      hobbyDetails: details,
    };
  }

  function validateProfile(p) {
    if (p.hobbies.includes("golf")) {
      if (!p.experience) return "ゴルフの、コースに行く回数を選んでください。";
      if (!p.golfYears) return "ゴルフ歴を選んでください。";
      if (!p.score) return "平均スコアの目安を選んでください。";
    }
    return "";
  }

  async function saveProfile(withConsent) {
    const answers = Object.assign(collectProfile(), { consent: withConsent });
    const message = validateProfile(answers);
    if (message) {
      showTab("likes");
      showNoteError(message);
      return false;
    }
    const result = await ctx.post({ type: "profile_save", answers }, { ok: true });
    if (!result.ok) throw new Error(result.error);
    data.profile = Object.assign(data.profile, answers);
    data.hobbies = answers.hobbies;
    data.hobbyDetails = answers.hobbyDetails;
    data.future = Object.assign({}, data.future, {
      golfUntil: answers.golfUntil, playStyle: answers.playStyle, golfDream: answers.golfDream, golfDreamNote: answers.golfDreamNote,
      companions: answers.companions, yearlyBudget: answers.yearlyBudget, lifeEvents: answers.lifeEvents,
    });
    return true;
  }

  // まだ同意していない人は、最初に保存するときに同意をもらう
  async function ensureConsent() {
    if (consented) return true;
    if (!$("note-consent").checked) {
      showNoteError("個人情報の扱いへの同意にチェックを入れてください。");
      $("note-consent-card").scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    }
    try {
      if (!(await saveProfile(true))) return false;
    } catch (err) {
      showNoteError("うまく保存できませんでした。少し待ってから、もう一度押してください。");
      return false;
    }
    consented = true;
    $("note-consent-card").hidden = true;
    return true;
  }

  async function onProfileSubmit(event) {
    event.preventDefault();
    showNoteError("");
    const buttons = event.target.querySelectorAll("button[type=submit]");
    buttons.forEach((b) => { b.disabled = true; });
    try {
      if (!consented) {
        if (await ensureConsent()) {
          setDirty(false);
          toast("保存しました。");
        }
      } else if (await saveProfile(false)) {
        setDirty(false);
        toast("保存しました。次の希望登録から、この内容を使います。");
      }
    } catch (err) {
      showNoteError("うまく保存できませんでした。少し待ってから、もう一度押してください。");
    } finally {
      buttons.forEach((b) => { b.disabled = false; });
    }
  }

  function setDirty(dirty) {
    document.querySelectorAll("#profile-form button[type=submit]").forEach((b) => {
      b.textContent = dirty ? "変えたところを保存する" : "保存する";
      b.classList.toggle("dirty", dirty);
    });
  }

  // 任意の問いは、選んだものをもう一度押すと外せるようにする（ラジオボタンは、ふつうは外せない）
  function allowUnselect(root) {
    let wasChecked = null;
    root.addEventListener("pointerdown", (event) => {
      const label = event.target.closest(".choice");
      const input = label && label.querySelector("input[type=radio]");
      wasChecked = input && input.checked ? input : null;
    });
    root.addEventListener("click", (event) => {
      const label = event.target.closest(".choice");
      const input = label && label.querySelector("input[type=radio]");
      // label を押すと、input の click がもう1回起きる。input の click のときだけ外す
      if (!input || input !== wasChecked || event.target !== input) return;
      wasChecked = null;
      input.checked = false;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  // ---- タブ ----

  function showTab(name) {
    document.querySelectorAll("#note-tabs [role=tab]").forEach((tab) => {
      tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
    });
    ["goals", "likes", "me"].forEach((id) => { $(`tab-${id}`).hidden = id !== name; });
  }

  // ---- 試しの形 ----

  function demoSave(goal) {
    const old = data.goals.find((g) => g.id === goal.id);
    return Object.assign({ step: 1, consultedAt: "", triedAt: "", reflection: "" }, old || {}, goal, { id: goal.id || `W-9${data.goals.length}` });
  }

  function demoStep(goal, action, note, share) {
    const g = Object.assign({}, goal);
    if (action === "consult") g.consultedAt = "今日";
    if (action === "planned") g.step = Math.max(g.step, 2);
    if (action === "tried") g.step = Math.max(g.step, 3);
    if (action === "reflect") { g.step = 4; g.reflection = note; g.shared = share === true; }
    return g;
  }

  // ---- 入口 ----

  function start(context) {
    ctx = context;
    const d = context.data || {};
    data = {
      profile: Object.assign({ nickname: "", ageGroup: "", experience: "", golfYears: "", score: "" }, d.profile || {}),
      hobbies: d.hobbies || [],
      hobbyDetails: d.hobbyDetails || {},
      future: d.future || {},
      goals: d.goals || [],
    };
    consented = ctx.consentStillValid(d.consentVersion);

    const consent = $("note-consent-text");
    ctx.consentText.forEach((line) => consent.append(el("p", {}, line)));
    $("note-consent-card").hidden = consented;

    $("note-hello").textContent = data.profile.nickname ? `${data.profile.nickname}さんのノート` : "わたしのノート";
    buildGoalForm();
    buildLikes();
    renderGoals();
    $("goal-new").addEventListener("click", () => openGoalForm(null));
    $("goal-empty-start").addEventListener("click", () => openGoalForm(null));
    document.querySelectorAll("#note-tabs [role=tab]").forEach((tab) => tab.addEventListener("click", () => showTab(tab.dataset.tab)));
    $("celebrate").querySelector("button").addEventListener("click", () => { $("celebrate").hidden = true; });
    showTab("goals");
    $("note-body").hidden = false;
  }

  window.MeetiNote = { start };
})();
