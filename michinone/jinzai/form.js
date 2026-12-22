// 人材の事前登録の中身（選択肢、問いの順番、確かめ方、送る中身）。画面の操作は app.js。
// ブラウザでは window.JINZAI_FORM、node のテストでは require で読む。
// 有料職業紹介の許可を取る前なので、関心の登録だけを受け付ける。運営が両者をつなぐことはしない（README.md）。
(function (root) {
  "use strict";

  // 登録する人の側。最初の問いで選ぶ
  const ROLES = {
    employer: "人を雇いたい（会社・お店の方）",
    seeker: "働きたい（個人の方）",
  };

  // 種類を選ぶカードに添える一言
  const ROLE_HINTS = {
    employer: "人手が足りない、経験のある方に来てほしい",
    seeker: "経験を生かしたい、週に何日か働きたい",
  };

  // リッチメニューなどから ?role= で開いたときに、最初の問いを飛ばせる値
  const parseRole = (value) => (Object.prototype.hasOwnProperty.call(ROLES, value) ? value : "");

  // 都道府県の選択の上に出す、よく選ばれそうなところ（拠点の近く）
  const QUICK_PREFECTURES = ["東京都", "神奈川県", "埼玉県", "千葉県"];

  const INDUSTRIES =["建設", "製造", "物流・運輸", "介護・福祉", "飲食・小売", "清掃・設備管理", "農業", "事務", "その他"];

  const OPTIONS = {
    role: Object.keys(ROLES),
    industry: INDUSTRIES,
    headcount: ["1人", "2〜4人", "5人以上", "まだ分からない"],
    timing: ["すぐに", "3か月以内", "半年以内", "まだ分からない"],
    ageGroup: ["40代以下", "50代", "60代", "70代", "80代以上"],
    wishJobs: INDUSTRIES,
    daysPerWeek: ["週1〜2日", "週3〜4日", "週5日", "まだ決めていない"],
    // 毎日のひとこと（conversation.md）。回数と時間帯は本人が決める
    talkFrequency: ["毎日", "週に2〜3回", "受け取らない"],
    talkTime: ["朝ごはんのあと", "お昼すぎ", "夕方"],
  };

  const PREFECTURES = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県",
    "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
    "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県", "鳥取県", "島根県",
    "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県",
    "大分県", "宮崎県", "鹿児島県", "沖縄県"];

  // 問いの順番。role が空の問いは、どちらの側にも出す。index.html の data-step と同じ名前にする
  const STEPS = [
    { step: "role", role: "", keys: ["role"] },
    { step: "company", role: "employer", keys: ["companyName", "industry"] },
    { step: "job", role: "employer", keys: ["jobTitle"] },
    { step: "employerArea", role: "employer", keys: ["prefecture", "area"] },
    { step: "headcount", role: "employer", keys: ["headcount", "timing"] },
    { step: "age", role: "seeker", keys: ["ageGroup"] },
    { step: "wish", role: "seeker", keys: ["wishJobs", "wishNote"] },
    { step: "seekerArea", role: "seeker", keys: ["prefecture", "area"] },
    { step: "days", role: "seeker", keys: ["daysPerWeek"] },
    { step: "career", role: "seeker", keys: ["career"] },
    { step: "talk", role: "seeker", keys: ["talkFrequency", "talkTime"] },
    { step: "name", role: "", keys: ["nickname"] },
    { step: "confirm", role: "", keys: ["consent"] },
  ];

  // 文字の欄の長さの上限。index.html の maxlength と同じ
  const MAX_LENGTH = { companyName: 60, jobTitle: 100, area: 100, wishNote: 100, career: 300, nickname: 30 };

  // 同意の説明の下書き。公開の前に、2人と弁護士の確認を受ける（README.md）
  const CONSENT_TEXT = [
    "これは事前の登録です。今は、お仕事の紹介や、会社と働きたい方をおつなぎすることはしていません。",
    "紹介を始めるのは、国の許可（有料職業紹介事業の許可）を受けてからです。始めるときは、改めてお知らせします。",
    "ご登録の内容と、LINE のお名前と、LINE が割り振る番号を記録します。",
    "毎日のひとことで答えてくださったことも記録します。",
    "サービスの準備と、ご連絡のためだけに使います。",
    "記録を見られるのは、運営の2人だけです。ご本人の了解なく、ほかの会社や人に渡しません。",
    "消してほしいときは、いつでもこのトークでお知らせください。",
  ];

  const steps = (role) => STEPS.filter((s) => s.role === "" || s.role === role);

  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const list = (value) => (Array.isArray(value) ? value.filter((v) => typeof v === "string") : []);

  // 画面ごとの確かめ。足りなければ、その画面で1つだけ伝える
  const CHECKS = {
    role: (a) => (OPTIONS.role.includes(a.role) ? "" : "どちらか1つを選んでください。"),
    company: (a) => (!text(a.companyName) ? "会社名・お店の名前を書いてください。" : !OPTIONS.industry.includes(a.industry) ? "業種を選んでください。" : ""),
    job: (a) => (text(a.jobTitle) ? "" : "募集したいお仕事を書いてください。"),
    employerArea: (a) => (PREFECTURES.includes(a.prefecture) ? "" : "働く場所の都道府県を選んでください。"),
    headcount: (a) => (!OPTIONS.headcount.includes(a.headcount) ? "人数を選んでください。" : !OPTIONS.timing.includes(a.timing) ? "時期を選んでください。" : ""),
    age: (a) => (OPTIONS.ageGroup.includes(a.ageGroup) ? "" : "年代を選んでください。"),
    wish: (a) => (list(a.wishJobs).length || text(a.wishNote) ? "" : "やってみたいお仕事を1つ以上選ぶか、書いてください。"),
    seekerArea: (a) => (PREFECTURES.includes(a.prefecture) ? "" : "働きたい都道府県を選んでください。"),
    days: (a) => (OPTIONS.daysPerWeek.includes(a.daysPerWeek) ? "" : "働きたい日数を選んでください。"),
    career: () => "",
    talk: (a) => (!OPTIONS.talkFrequency.includes(a.talkFrequency) ? "ひとことを受け取るかを選んでください。"
      : a.talkFrequency !== "受け取らない" && !OPTIONS.talkTime.includes(a.talkTime) ? "受け取る時間帯を選んでください。" : ""),
    name: (a) => (text(a.nickname) ? "" : a.role === "employer" ? "ご担当の方のお名前（呼び名）を書いてください。" : "呼び名を書いてください。"),
    confirm: (a) => (a.consent === true ? "" : "個人情報の扱いへの同意にチェックを入れてください。"),
  };

  function checkStep(step, answers) {
    const check = CHECKS[step];
    return check ? check(answers) : "";
  }

  // 送る前に全部を確かめる。足りない最初の画面と文を返す。足りていれば null
  function validate(answers) {
    for (const s of steps(answers.role)) {
      const message = checkStep(s.step, answers);
      if (message) return { step: s.step, message };
    }
    for (const s of steps(answers.role)) {
      for (const key of s.keys) {
        const max = MAX_LENGTH[key];
        if (max && text(answers[key]).length > max) return { step: s.step, message: `${max}文字までで書いてください。` };
      }
    }
    return null;
  }

  // 受け口に送る中身。選んだ側の問いの答えだけを入れ、もう一方の側の答えは捨てる
  function buildAnswers(answers) {
    const out = { role: answers.role };
    steps(answers.role).forEach((s) => s.keys.forEach((key) => {
      if (key === "consent") out.consent = answers.consent === true;
      else if (Array.isArray(answers[key])) out[key] = list(answers[key]);
      else out[key] = text(answers[key]);
    }));
    if (out.talkFrequency === "受け取らない") out.talkTime = "";
    return out;
  }

  // 見直しの画面に出す行。[画面の名前, 見出し, 中身]
  function summary(answers) {
    const a = buildAnswers(answers);
    const join = (...parts) => parts.flat().filter(Boolean).join("、");
    const rows = [["role", "登録の種類", ROLES[a.role] || ""]];
    if (a.role === "employer") {
      rows.push(
        ["company", "会社名・業種", join(a.companyName, a.industry)],
        ["job", "募集したいお仕事", a.jobTitle],
        ["employerArea", "働く場所", join(a.prefecture, a.area)],
        ["headcount", "人数と時期", join(a.headcount, a.timing)],
        ["name", "ご担当の方", a.nickname],
      );
    } else if (a.role === "seeker") {
      rows.push(
        ["age", "年代", a.ageGroup],
        ["wish", "やってみたいお仕事", join(a.wishJobs, a.wishNote)],
        ["seekerArea", "働きたい場所", join(a.prefecture, a.area)],
        ["days", "働きたい日数", a.daysPerWeek],
        ["career", "これまでのお仕事", a.career || "書いていない"],
        ["talk", "毎日のひとこと", a.talkFrequency === "受け取らない" ? a.talkFrequency : join(a.talkFrequency, a.talkTime)],
        ["name", "呼び名", a.nickname],
      );
    }
    return rows;
  }

  // ---- 毎日のひとこと（?view=today）。conversation.md の考え方 ----
  // 1日1問。押すだけで答えられる選択肢と、任意のひとこと。体や病気のことは聞かない。
  // 「これまでのお仕事」に近い問いを混ぜ、紹介のときに役立つ話を少しずつ聞く
  const DAILY_QUESTIONS = [
    { id: "plan", text: "今日は、どんな一日にしますか", choices: ["出かける", "家でゆっくり", "人と会う", "用事をすませる"] },
    { id: "good", text: "最近、ちょっとうれしかったことはありますか", choices: ["家族のこと", "食べたもの", "出かけた先で", "特にない"] },
    { id: "proud", text: "昔のお仕事で、人にほめられたことは何ですか", choices: ["手先の器用さ", "段取り・まとめ役", "人との話", "体力・根気"] },
    { id: "want", text: "もう一度やってみたいことはありますか", choices: ["人に教える", "体を動かす仕事", "ものづくり", "人の役に立つこと"] },
    { id: "town", text: "近所で、よく行く場所はどこですか", choices: ["商店街・お店", "公園", "図書館・公民館", "駅のまわり"] },
    { id: "week", text: "働くなら、何曜日がよさそうですか", choices: ["平日の午前", "平日の午後", "土日", "まだ分からない"] },
    { id: "teach", text: "若い人に伝えたいことはありますか", choices: ["仕事のコツ", "暮らしの知恵", "地域のこと", "特にない"] },
  ];

  // 日本の日付で、毎日ちがう問いにする（同じ日は誰にも同じ問い）
  function questionOf(date) {
    const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
    const day = Math.floor(jst.getTime() / (24 * 60 * 60 * 1000));
    return DAILY_QUESTIONS[day % DAILY_QUESTIONS.length];
  }

  function dayKey(date) {
    return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }

  // ほかの人の数は、少ないと誰か分かってしまうので、5人より少ないときは出さない
  const SOCIAL_MIN = 5;

  // 1つ選べば答えが決まる画面。選んだら自動で次へ進む
  const AUTO_NEXT = ["role", "age", "days"];

  const api = { ROLES, ROLE_HINTS, QUICK_PREFECTURES, AUTO_NEXT, parseRole, DAILY_QUESTIONS, questionOf, dayKey, SOCIAL_MIN, OPTIONS, PREFECTURES, STEPS, MAX_LENGTH, CONSENT_TEXT, steps, checkStep, validate, buildAnswers, summary };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.JINZAI_FORM = api;
})(typeof window !== "undefined" ? window : globalThis);
