// Tarot engine: draw cards, elemental dignities, interpretation
const { buildDeck } = require('./cards');

const POSITIONS = ["过去", "现在", "未来"];

const POSITION_CONTEXT = {
  "过去": "在过去的阶段，",
  "现在": "在你当下的处境中，",
  "未来": "关于未来的走向，"
};

const CATEGORY_LENS = {
  love:    ["在感情层面，", "从情感的角度，", "关于这段关系，"],
  career:  ["在事业与成就方面，", "从工作与成长的角度，", "就职业发展而言，"],
  health:  ["在身心状态上，", "从健康的角度，", "关于你的身体与活力，"],
  finance: ["在财务与物质层面，", "从资源与财富的角度，", "就金钱与稳定而言，"],
  general: ["就整体情况而言，", "从人生方向的角度，", "在这个议题上，"]
};

const SUIT_ELEMENT = {
  "大阿尔卡纳": "灵",
  "权杖": "火",
  "圣杯": "水",
  "宝剑": "风",
  "星币": "土"
};

// (element_a, element_b) -> { label, modifier }
const ELEMENT_RELATIONS = {
  "火|风": { label: "激励", mod: 1 },
  "风|火": { label: "激励", mod: 1 },
  "水|土": { label: "滋养", mod: 1 },
  "土|水": { label: "滋养", mod: 1 },
  "火|水": { label: "对冲", mod: -1 },
  "水|火": { label: "对冲", mod: -1 },
  "风|土": { label: "制约", mod: -1 },
  "土|风": { label: "制约", mod: -1 },
  "火|土": { label: "中性", mod: 0 },
  "土|火": { label: "中性", mod: 0 },
  "风|水": { label: "中性", mod: 0 },
  "水|风": { label: "中性", mod: 0 }
};

const RELATION_NARRATIVE = {
  "激励": {
    pp: "过去积累的能量正以一种充满活力的方式延续到当下，二者相互激发，形成强大的推进力。",
    pf: "当下的努力将自然地催生出理想的结果，能量流向顺畅，行动的果实正在成形。"
  },
  "滋养": {
    pp: "过去的根基以一种滋养的方式支撑着当下，就像土壤孕育花朵，积累正在开花结果。",
    pf: "当下播下的种子将在稳定的节奏中成长为未来的果实，耐心是最好的桥梁。"
  },
  "共鸣": {
    pp: "过去与当下处于同频共振的状态，这股能量在持续深化与强化，清晰而有力。",
    pf: "当下的状态将在未来进一步放大，你正走在一条方向一致、持续深化的道路上。"
  },
  "超越": {
    pp: "大阿尔卡纳的出现将这段关系提升至命运层面，过去与当下的联系超越了日常的因果逻辑。",
    pf: "大阿尔卡纳介入，提示这条通往未来的路由更深层的力量在引导，顺应比抗争更有力量。"
  },
  "对冲": {
    pp: "过去的能量与当下形成了元素上的对冲，这种张力本身是成长的信号——旧有模式正在被挑战和更新。",
    pf: "通往这个未来需要一次实质性的内在转化，不是小调整，而是真正意义上的跨越。"
  },
  "制约": {
    pp: "过去的经历与当下处于一种制约关系，某些固有思维或习惯正在限制你充分发挥当下的可能性。",
    pf: "从现在到未来的路上存在一道关卡，突破它需要你放下某种执念或打破某种惯性。"
  },
  "中性": {
    pp: "过去与当下的能量相互独立，过去的章节已经翻篇，当下以自己的逻辑展开。",
    pf: "当下与未来之间的过渡较为平缓，变化将以循序渐进而非戏剧性的方式发生。"
  }
};

const NUM_MAP = {
  "A": 1, "2": 2, "3": 3, "4": 4, "5": 5,
  "6": 6, "7": 7, "8": 8, "9": 9, "10": 10,
  "侍": 11, "骑": 12, "后": 13, "王": 14,
  "0": 0, "I": 1, "II": 2, "III": 3, "IV": 4,
  "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9,
  "X": 10, "XI": 11, "XII": 12, "XIII": 13, "XIV": 14,
  "XV": 15, "XVI": 16, "XVII": 17, "XVIII": 18, "XIX": 19,
  "XX": 20, "XXI": 21
};

const COURT_NAMES = ["侍从", "骑士", "皇后", "国王"];

// ── Helpers ────────────────────────────────────────────────

function getElementRelation(suit1, suit2) {
  const e1 = SUIT_ELEMENT[suit1] || "灵";
  const e2 = SUIT_ELEMENT[suit2] || "灵";
  if (e1 === "灵" || e2 === "灵") return { label: "超越", mod: 2 };
  if (e1 === e2) return { label: "共鸣", mod: 2 };
  return ELEMENT_RELATIONS[`${e1}|${e2}`] || { label: "中性", mod: 0 };
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── Category detection ─────────────────────────────────────

function detectCategory(question) {
  const love   = ["爱情","感情","恋爱","婚姻","对象","男友","女友","喜欢","暗恋","分手","复合","恋人","伴侣"];
  const career = ["工作","事业","职场","升职","求职","面试","创业","项目","职业","学业","考试","学习","学校"];
  const health = ["健康","身体","疾病","生病","康复","治疗","状态"];
  const finance = ["钱","财务","财富","投资","收入","薪资","负债","贷款","理财"];
  for (const kw of love) if (question.includes(kw)) return "love";
  for (const kw of career) if (question.includes(kw)) return "career";
  for (const kw of health) if (question.includes(kw)) return "health";
  for (const kw of finance) if (question.includes(kw)) return "finance";
  return "general";
}

// ── Card helpers ───────────────────────────────────────────

function cardMeaning(card) {
  return card.reversed ? (card.rev_text || card.reversed) : card.upright;
}

function cardKeywords(card) {
  return card.reversed ? card.key_r : card.key_u;
}

function cardOrientation(card) {
  return card.reversed ? "逆位" : "正位";
}

// ── Spread analysis (Elemental Dignities) ──────────────────

function analyzeSpread(cards) {
  const suits = cards.map(c => c.suit);
  const nums = cards.map(c => NUM_MAP[c.num] || 0);
  const numSum = nums.reduce((a, b) => a + b, 0);

  const ppRel = getElementRelation(suits[0], suits[1]);
  const pfRel = getElementRelation(suits[1], suits[2]);
  const ofRel = getElementRelation(suits[0], suits[2]);

  const majorCount = cards.filter(c => c.suit === "大阿尔卡纳").length;
  const revCount = cards.filter(c => c.reversed).length;
  const courtCount = cards.filter(c => COURT_NAMES.some(n => c.name.includes(n))).length;

  const minorSuits = suits.filter(s => s !== "大阿尔卡纳");
  let dominant = null;
  if (minorSuits.length > 0) {
    const counts = {};
    minorSuits.forEach(s => { counts[s] = (counts[s] || 0) + 1; });
    dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  }

  return {
    ppRel: ppRel.label, ppMod: ppRel.mod,
    pfRel: pfRel.label, pfMod: pfRel.mod,
    ofRel: ofRel.label, ofMod: ofRel.mod,
    majorCount, revCount, courtCount,
    dominant, numSum, nums,
    energyScore: ppRel.mod + pfRel.mod + ofRel.mod - revCount
  };
}

// ── Narrative builders ────────────────────────────────────

function dignityNarrative(analysis, cards) {
  const ppRel = analysis.ppRel;
  const pfRel = analysis.pfRel;
  const ofRel = analysis.ofRel;
  const ppPhrase = RELATION_NARRATIVE[ppRel].pp;
  const pfPhrase = RELATION_NARRATIVE[pfRel].pf;

  let arc;
  if (analysis.ofMod >= 1) {
    arc = `从大局来看，「${cards[0].name}」与「${cards[2].name}」之间形成${ofRel}关系，这段旅程拥有内在的一致性与方向感。`;
  } else if (analysis.ofMod < 0) {
    arc = `从大局来看，「${cards[0].name}」与「${cards[2].name}」之间存在${ofRel}，起点与终点之间的距离意味着这是一次真正意义上的蜕变之旅。`;
  } else {
    arc = `「${cards[0].name}」与「${cards[2].name}」之间保持中性，过去是背景，未来是新的开始，当下的选择是关键。`;
  }

  return `【元素解析】\n过去(${cards[0].name}) → 现在(${cards[1].name})：${ppPhrase}\n现在(${cards[1].name}) → 未来(${cards[2].name})：${pfPhrase}\n${arc}`;
}

function patternNarrative(analysis) {
  const lines = [];
  const { majorCount, revCount, courtCount, dominant } = analysis;

  if (majorCount === 3) {
    lines.push("三张大阿尔卡纳——命运正亲自执笔，这不是日常事务，而是人生节点级别的议题，内在的成长比外部的结果更为重要。");
  } else if (majorCount === 2) {
    lines.push("两张大阿尔卡纳赋予此次阅读深刻的命运感，你正站在一个重要的十字路口，深层的业力与选择同时在场。");
  } else if (majorCount === 1) {
    lines.push("大阿尔卡纳的出现为日常处境注入了一股更深的力量，此事有其命运层面的意义。");
  }

  if (revCount === 0) {
    lines.push("三牌全部正位，能量流向顺畅，当前是行动与推进的好时机，外部条件较为有利。");
  } else if (revCount === 3) {
    lines.push("三牌全部逆位，这是一个向内收回的信号——现在最有力的工作在于内心的整合、疗愈与自我认知，而非向外扩张。");
  } else if (revCount >= 2) {
    lines.push("多张逆位提示内在有尚未化解的阻力，某些潜意识的模式正在影响外部的展开，向内诚实地审视是破局的钥匙。");
  }

  if (courtCount >= 2) {
    lines.push("多张宫廷牌意味着这件事涉及多个关键人物，他人的能量与行为对你的处境有重要影响。");
  } else if (courtCount === 1) {
    lines.push("宫廷牌的出现暗示有一个特定的人物在此事中扮演重要角色——可能是你自己需要展现的特质，也可能是生命中的某人。");
  }

  const suitThemes = {
    "权杖": "权杖主导，创造力、意志力与行动力是本次阅读的核心能量",
    "圣杯": "圣杯主导，情感深度、内心渴望与人际连接是这次指引的焦点",
    "宝剑": "宝剑主导，清晰的思辨、真相与沟通是此刻最需要面对的功课",
    "星币": "星币主导，现实基础、物质稳定与实际行动是当下最有力的着眼点"
  };
  if (dominant && suitThemes[dominant]) {
    lines.push(suitThemes[dominant] + "。");
  }

  lines.push("塔罗的本质是一面镜子——它映照的不是固定的命运，而是此刻你内心深处已经知道的答案。");
  return lines.join("\n");
}

// ── Public API ─────────────────────────────────────────────

class TarotEngine {
  constructor() {
    this._deck = buildDeck();
  }

  draw(n = 3) {
    const shuffled = shuffle(this._deck);
    const selected = shuffled.slice(0, n);
    return selected.map((card, i) => {
      const isRev = Math.random() < 0.5;
      return {
        ...card,
        rev_text: card.reversed,   // save original reversed interpretation text
        reversed: isRev,           // boolean: whether this draw is reversed
        position: POSITIONS[i]
      };
    });
  }
}

function generateSingleInterpretation(card, index, question) {
  const category = detectCategory(question);
  const lens = CATEGORY_LENS[category][index % 3];
  const posCtx = POSITION_CONTEXT[card.position];
  const meaning = cardMeaning(card);
  const element = SUIT_ELEMENT[card.suit] || "灵";

  const elementHints = {
    "火": "（火元素：意志与创造的力量）",
    "水": "（水元素：情感与直觉的流动）",
    "风": "（风元素：思维与真相的锋锐）",
    "土": "（土元素：现实与稳定的基础）",
    "灵": "（大阿尔卡纳：命运与灵魂的深层课题）"
  };

  return `${posCtx}${lens}${meaning} ${elementHints[element] || ""}`;
}

function generateOverall(question, cards) {
  const analysis = analyzeSpread(cards);

  function cardLine(c) {
    return `「${c.name}」(${cardOrientation(c)} · ${SUIT_ELEMENT[c.suit] || "灵"}元素)`;
  }

  const header = `${cardLine(cards[0])}  →  ${cardLine(cards[1])}  →  ${cardLine(cards[2])}`;
  const dignity = dignityNarrative(analysis, cards);
  const patterns = patternNarrative(analysis);

  return [header, "", dignity, "", patterns].join("\n");
}

module.exports = {
  TarotEngine,
  POSITIONS,
  POSITION_CONTEXT,
  CATEGORY_LENS,
  SUIT_ELEMENT,
  detectCategory,
  cardMeaning,
  cardKeywords,
  cardOrientation,
  analyzeSpread,
  generateSingleInterpretation,
  generateOverall
};
