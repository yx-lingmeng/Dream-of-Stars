import { lib, game, ui, get, ai, _status } from "noname";

/* 星之梦 · 记牌器
 * 取代本体的 ui.deckMonitor：本体按钮只在扩展关闭时才露出来。
 * 四个页签：
 *   暗牌     —— 完整牌池里既不在公开区域、也不在我手上的牌（按位置算，不按身份算）
 *   弃牌堆   —— 弃牌堆
 *   牌堆顶底 —— 我认知的牌堆前 10 / 后 10 个槽位，不知道的位置显示「暗牌」
 *   手牌     —— 选一个其他角色，看他手牌里「我已经知道」的牌（明牌、暗牌分开数）
 * 数据全在本地算，主机没装扩展也能用：暗牌和弃牌堆只依赖公开信息，
 * 牌堆顶底只记「我自己的观察」，别人看到了什么本来就与我无关。
 * 手牌只记「屏幕上真的看见过」的东西：展示、观看、明置、公开拿牌。宁可少记，不记错。
 */

const CONFIG_KEY = "extension_星之梦_deckmonitor";
// 顶/底各显示多少个槽位；暗槽也占名额
const SLOT_LIMIT = 10;
// 弃牌堆页显示「最近进入弃牌堆」的几张
const RECENT_LIMIT = 5;
// 一行五张时单张最宽多少；超过就整行居中、两侧留白（牌的大小固定）
const SLOT_MAX = 150;
// 牌堆变动没有统一钩子，靠轮询 + 自校验兜底
const TICK = 300;
// 面板打开时的刷新间隔，别每帧重绘
const REFRESH = 500;
// 拿牌动画期间牌还没进手牌节点：gain2 是 300~500ms，所以 pending 要等得比一个轮询周期久
const PENDING_TTL = 3000;

// ---------- 牌堆认知 ----------
// view 与真实牌堆槽位一一对应：元素是「我确定在这个位置的牌」，null 表示不知道
const knowledge = {
	view: null,
	// 连续对不上的次数：结算途中牌堆会临时变动，连续两次才算真的乱序
	mismatch: 0,
	// 本人观星刚结束：顺序是我自己排的，可以直接采信真实位置
	reorder: false,
	// 已经看过、但还没回到牌堆的牌（观星时牌会先待在处理区），等它们回去再落位
	pending: new Set(),
};

let enabled = false;
let cssLoaded = false;
let button = null;
let popup = null;
let tab = "dark";
let tabNodes = [];
let tabHead = null;
// 回合切换时给弃牌堆拍一张快照：只有快照之后进堆的牌才算「本回合」的
let turnPhaseNumber = null;
let turnStartDiscards = null;
let lastRender = 0;
let lastSig = "";

// ---------- 其他角色的手牌认知 ----------
// known:   已经确认、且此刻仍在他手上的牌（只有这些会被画出来）
// pending: 事件里看到、还没确认进他手牌的牌（Map<card, 过期时间>，永远不显示）
// missing: 暂时定位不到的牌，给一次轮询宽限
const handRecords = {
	known: new Map(),
	pending: new Map(),
	missing: new Map(),
};
// 手牌页当前选中的角色
let handSelected = null;

// ---------- 工具 ----------
function pileCards() {
	return ui.cardPile ? Array.from(ui.cardPile.childNodes) : [];
}

// 处理区有牌说明正在观星/判定/展示：牌堆处于中间态，这时候比对会误伤
function isBusy() {
	return !!(ui.ordering && ui.ordering.childElementCount);
}

function resetKnowledge() {
	knowledge.view = null;
	knowledge.mismatch = 0;
	knowledge.reorder = false;
	knowledge.pending.clear();
}

// 待落位的牌回到牌堆后，按真实槽位补进认知
function applyPending(pos) {
	if (!knowledge.view || !knowledge.pending.size) {
		return;
	}
	for (const card of Array.from(knowledge.pending)) {
		const index = pos.get(card);
		if (typeof index !== "number" || index >= knowledge.view.length) {
			continue;
		}
		knowledge.view[index] = card;
		knowledge.pending.delete(card);
	}
}

// 把认知对齐到真实牌堆：只有「已知牌整体平移」这种能解释的变化才保留认知
function reconcile() {
	const real = pileCards();
	if (isBusy()) {
		return;
	}
	const pos = new Map();
	real.forEach((card, index) => pos.set(card, index));
	// 挂着的牌如果既不在牌堆也不在处理区，说明它已经被摸走/弃掉了，别一直留着重试
	for (const card of Array.from(knowledge.pending)) {
		if (!pos.has(card) && !(ui.ordering && ui.ordering.contains(card))) {
			knowledge.pending.delete(card);
		}
	}
	if (!knowledge.view) {
		knowledge.view = new Array(real.length).fill(null);
		applyPending(pos);
		return;
	}
	const survivors = [];
	const shifts = new Set();
	for (let index = 0; index < knowledge.view.length; index++) {
		const card = knowledge.view[index];
		if (!card) {
			continue;
		}
		const now = pos.get(card);
		// 已经离开牌堆的牌直接丢掉，不算乱序
		if (typeof now !== "number") {
			continue;
		}
		shifts.add(now - index);
		survivors.push([now, card]);
	}
	// 已知牌各自平移的距离不一样，说明牌堆被从中间动过（随机检索、打乱）。
	// 这时候只知道「这几张牌还在牌堆里」而不知道在哪，按约定全部降级成暗牌。
	if (shifts.size > 1 && !knowledge.reorder) {
		if (++knowledge.mismatch >= 2) {
			knowledge.view = new Array(real.length).fill(null);
			knowledge.mismatch = 0;
		}
		return;
	}
	knowledge.mismatch = 0;
	knowledge.reorder = false;
	knowledge.view = new Array(real.length).fill(null);
	for (const [index, card] of survivors) {
		knowledge.view[index] = card;
	}
	applyPending(pos);
}

// 记下「我刚看到的牌」：还在牌堆里的直接落位，还在处理区的先挂着
function markKnown(cards) {
	if (!ui.cardPile || !Array.isArray(cards) || !cards.length) {
		return;
	}
	const real = pileCards();
	const settled = knowledge.view && knowledge.view.length === real.length;
	for (const card of cards) {
		const index = real.indexOf(card);
		if (index >= 0 && settled) {
			knowledge.view[index] = card;
		} else if (index >= 0 || get.position(card, true) === "o") {
			// 还在牌堆里但认知长度没对齐，或者牌正待在处理区（观星中途），等下一轮落位
			knowledge.pending.add(card);
		}
	}
}

function isKnownToMe(players) {
	if (!game.me || !players) {
		return false;
	}
	if (players === "everyone") {
		return true;
	}
	const list = Array.isArray(players) ? players : [players];
	return list.some(player => player === game.me || (player && player.playerid && player.playerid === game.me.playerid));
}

function otherPlayers() {
	return livePlayers().filter(player => player && player !== game.me);
}

function handNodes(player) {
	const list = [];
	if (!player || !player.node) {
		return list;
	}
	for (const node of [player.node.handcards1, player.node.handcards2]) {
		if (!node) {
			continue;
		}
		for (const card of node.childNodes) {
			list.push(card);
		}
	}
	return list;
}

// 这张牌现在在哪：手牌（你的 / 他的）、弃牌堆、处理区、装备区、判定区、牌堆、武将牌上、特殊区
function whereIs(card) {
	if (!card) {
		return null;
	}
	const parent = card.parentNode;
	if (parent && parent.classList && parent.classList.contains("handcards")) {
		return get.owner(card) === game.me ? "mine" : "otherHand";
	}
	return get.position(card, true);
}

// 「他整只手牌我都看得见」：被你操控，或者带看手牌的技能标签
function seesWholeHand(player) {
	if (!game.me || !player || player === game.me) {
		return false;
	}
	try {
		if (player.isUnderControl(true, game.me)) {
			return true;
		}
		if (game.me.hasSkillTag("viewHandcard", null, player, true)) {
			return true;
		}
	} catch (e) {}
	return false;
}

// 事件里看到的牌先进 pending，等牌真的进他手牌才转正（拿牌动画要 300~500ms，最多等 PENDING_TTL）
function markHandPending(player, cards) {
	if (!enabled || !player || player === game.me || !player.playerid || !cards) {
		return;
	}
	let pending = handRecords.pending.get(player.playerid);
	if (!pending) {
		pending = new Map();
		handRecords.pending.set(player.playerid, pending);
	}
	const known = handRecords.known.get(player.playerid);
	const expire = Date.now() + PENDING_TTL;
	for (const card of cards) {
		if (!card || get.itemtype(card) !== "card" || (known && known.has(card))) {
			continue;
		}
		pending.set(card, expire);
	}
}

function resetHandKnowledge() {
	handRecords.known.clear();
	handRecords.pending.clear();
	handRecords.missing.clear();
	handSelected = null;
}

// 手牌页只显示「确认过 + 此刻确实在他手上 + 不在飞」的牌
function displayKnown(player) {
	const hand = handNodes(player);
	const known = handRecords.known.get(player.playerid);
	const list = [];
	if (known) {
		for (const card of known) {
			if (hand.includes(card) && !card.classList.contains("removing")) {
				list.push(card);
			}
		}
	}
	list.sort((a, b) => lib.sort.card(get.name(a), get.name(b)));
	return list;
}

function syncHandCards() {
	if (!enabled || !game.me || !game.players) {
		return;
	}
	const others = otherPlayers();
	const alive = new Set(others.map(player => player.playerid));
	// 已经离场的角色，记录直接扔掉
	for (const pid of Array.from(handRecords.known.keys())) {
		if (!alive.has(pid)) {
			handRecords.known.delete(pid);
			handRecords.pending.delete(pid);
			handRecords.missing.delete(pid);
		}
	}
	for (const player of others) {
		const pid = player.playerid;
		if (!pid) {
			continue;
		}
		const hand = handNodes(player);
		const inHand = new Set(hand);
		let known = handRecords.known.get(pid);
		if (!known) {
			known = new Set();
			handRecords.known.set(pid, known);
		}
		let missing = handRecords.missing.get(pid);
		if (!missing) {
			missing = new Set();
			handRecords.missing.set(pid, missing);
		}
		// 1) 待确认的牌：进了他手牌才转正；一直不进（技能取消/被改目标）就等 TTL 过期后丢掉
		const pending = handRecords.pending.get(pid);
		if (pending && pending.size) {
			const now = Date.now();
			for (const [card, expire] of Array.from(pending)) {
				if (inHand.has(card)) {
					known.add(card);
					pending.delete(card);
				} else if (now > expire) {
					pending.delete(card);
				}
			}
		}
		// 2) 明置手牌 / 整只手牌都看得见
		const whole = seesWholeHand(player);
		for (const card of hand) {
			if (whole || get.is.shownCard(card)) {
				known.add(card);
			}
		}
		// 3) 已记的牌还在不在他手上；不在就看它去了哪
		let wipe = false;
		for (const card of Array.from(known)) {
			if (inHand.has(card)) {
				missing.delete(card);
				continue;
			}
			const where = whereIs(card);
			// 走到公开区（弃牌堆/处理区/装备区/判定区）或者被你拿走：属于「知道过程」，只删这一张
			if (where === "mine" || where === "d" || where === "o" || where === "e" || where === "j") {
				known.delete(card);
				missing.delete(card);
				continue;
			}
			if (where == null && !missing.has(card)) {
				// 正从 DOM 里摘下来的瞬间，给一次轮询宽限
				missing.add(card);
				continue;
			}
			// 去向不明：整条记录作废，绝不留一张可能错的
			wipe = true;
			break;
		}
		if (wipe) {
			known.clear();
			missing.clear();
			if (pending) {
				pending.clear();
			}
		}
	}
}

// ---------- 认知来源 ----------
// 观星类：顺序是我自己排的，允许直接采信真实位置
const originGuanxing = lib.element.content && lib.element.content.chooseToGuanxing;
if (typeof originGuanxing === "function") {
	lib.element.content.chooseToGuanxing = async function (event, trigger, player) {
		const result = await originGuanxing.call(this, event, trigger, player);
		try {
			if (player === game.me && event && event.result && Array.isArray(event.result.moved)) {
				const [top = [], bottom = []] = event.result.moved;
				knowledge.reorder = true;
				markKnown(top.concat(bottom));
			}
		} catch (e) {}
		return result;
	};
}

// 客机兜底：联机时观星的内容在主机跑，客机上真正执行的是选择界面，
// 所以再从 chooseToMove 里捞一次「牌堆顶/牌堆底」的排序结果（两边都记，内容相同的重复无害）
const originMove = lib.element.content && lib.element.content.chooseToMove;
if (typeof originMove === "function") {
	lib.element.content.chooseToMove = async function (event, trigger, player) {
		const result = await originMove.call(this, event, trigger, player);
		try {
			const list = event && event.list;
			if (player === game.me && Array.isArray(list) && list[0] && list[0][0] === "牌堆顶" && event.result && Array.isArray(event.result.moved)) {
				const [top = [], bottom = []] = event.result.moved;
				knowledge.reorder = true;
				markKnown(top.concat(bottom));
			}
		} catch (e) {}
		return result;
	};
}

// 知情者：核心的观星/七星/五谷等看牌都会走 game.addCardKnower，这里统一接住
const originKnower = game.addCardKnower;
if (typeof originKnower === "function") {
	game.addCardKnower = function (cards, players) {
		const result = originKnower.call(this, cards, players);
		try {
			if (isKnownToMe(players)) {
				const list = get.itemtype(cards) === "card" ? [cards] : cards;
				markKnown(list);
				// 观看手牌 / 知牌类技能：牌当时确实在他手里，才算我真的看到了
				const byOwner = new Map();
				for (const card of Array.isArray(list) ? list : []) {
					if (!card || get.itemtype(card) !== "card" || !card.parentNode || whereIs(card) !== "otherHand") {
						continue;
					}
					const owner = get.owner(card);
					if (!owner || owner === game.me) {
						continue;
					}
					if (!byOwner.has(owner)) {
						byOwner.set(owner, []);
					}
					byOwner.get(owner).push(card);
				}
				byOwner.forEach((group, owner) => markHandPending(owner, group));
			}
		} catch (e) {}
		return result;
	};
}

// 洗牌：牌堆顺序彻底未知，认知全部作废
const originWash = game.washCard;
if (typeof originWash === "function") {
	game.washCard = function () {
		resetKnowledge();
		return originWash.apply(this, arguments);
	};
}

// 展示 / 亮出：show_map 里 hs 就是「该角色手牌中被展示的牌」，
// triggeronly（只触发时机、没有真的展示）和隐藏牌都排除
const originShowCards = lib.element.content && lib.element.content.showCards;
if (typeof originShowCards === "function") {
	lib.element.content.showCards = async function (event, trigger, player) {
		const result = await originShowCards.call(this, event, trigger, player);
		try {
			if (enabled && event && event.show_map && !event.triggeronly) {
				const hidden = new Set([].concat(event.hiddencards || [], event.hiddenCards || []));
				event.show_map.forEach(function (value, owner) {
					if (!value || !value.hs || !value.hs.length || !owner || typeof owner === "string" || !owner.playerid || owner === game.me) {
						return;
					}
					markHandPending(
						owner,
						value.hs.filter(card => !hidden.has(card))
					);
				});
			}
		} catch (e) {}
		return result;
	};
}

// 他拿牌：只记「屏幕上看得见」的——公开动画（gain2 / draw2 / give），
// 或者牌本来就在处理区 / 装备区 / 判定区这种人人可见的区域。
// 奸雄拿处理区的伤害牌、流转拿弃牌堆的牌都是 gain2，所以都记得住；
// 从你手里出去的牌（别人顺走 / 你交给别人）单机下也会把牌名写进 log，同样记；
// 只有「别人↔别人」之间、或联机下只显示牌背的拿牌，看不见是哪张，不记。
const VISIBLE_GAIN = ["gain2", "draw2", "give"];
const originGain = lib.element.Player && lib.element.Player.prototype && lib.element.Player.prototype.gain;
if (typeof originGain === "function") {
	lib.element.Player.prototype.gain = function () {
		const event = originGain.apply(this, arguments);
		try {
			if (enabled && this !== game.me && event && Array.isArray(event.cards) && event.cards.length) {
				const visible = VISIBLE_GAIN.includes(event.animate) || event.visible === true;
				const list = [];
				for (const card of event.cards) {
					if (!card || get.itemtype(card) !== "card") {
						continue;
					}
					if (!card.parentNode) {
						// 刚从牌堆里拿出来（明牌摸牌）
						if (visible) {
							list.push(card);
						}
						continue;
					}
					const where = whereIs(card);
					// 从你手里出去的牌：联机以外，核心会保留牌对象并写 log（$giveAuto 只在联机下变成「张数」），
					// 所以「别人顺走你的手牌」「你交给别人的牌」都看得见
					const fromMine = where === "mine" && !_status.connectMode;
					if (visible || fromMine || where === "o" || where === "e" || where === "j") {
						list.push(card);
					}
				}
				if (list.length) {
					markHandPending(this, list);
				}
			}
		} catch (e) {}
		return event;
	};
}

// ---------- 取数 ----------
function livePlayers() {
	return (game.players || []).filter(player => player && !player.removed);
}

// 暗牌（口径 Y）：按位置算——弃牌堆、装备区、判定区、明置牌、我的手牌扣掉，
// 剩下的（牌堆 + 别人手牌）就是「我不知道具体在哪」的牌
function getDarkCards() {
	if (!ui.cardPile) {
		return [];
	}
	const pool = Array.from(ui.cardPile.childNodes);
	const known = new Set();
	if (ui.discardPile) {
		for (const card of ui.discardPile.childNodes) {
			known.add(card);
		}
	}
	for (const player of livePlayers()) {
		player.getCards("ej").forEach(card => known.add(card));
		const hands = player.getCards("h");
		if (player === game.me) {
			hands.forEach(card => known.add(card));
		} else {
			for (const card of hands) {
				pool.push(card);
				// 明置手牌是公开信息
				if (get.is.shownCard(card)) {
					known.add(card);
				}
			}
		}
	}
	return pool.filter(card => !known.has(card));
}

function getDiscardCards() {
	return ui.discardPile ? Array.from(ui.discardPile.childNodes) : [];
}

// ---------- 渲染 ----------
function paintColor(str) {
	const red = `[${get.translation("diamond")}${get.translation("heart")}]`;
	const black = `[${get.translation("club")}${get.translation("spade")}]`;
	return str.replace(new RegExp(red, "g"), '<span style="color:red">$&</span>').replace(new RegExp(black, "g"), '<span style="color:black">$&</span>');
}

// 空栏位也要画出来：弃牌堆里没有锦囊牌时，「锦囊(0)」这一栏照样占位，
// 免得每次开面板列的多少都在变
function createColumn(container, title, entries, showTip) {
	const column = ui.create.div(".columnContainer", container);
	const total = entries.reduce((sum, item) => sum + item[1].length, 0);
	ui.create.div(".subtitle", column).textContent = `${title}(${total})`;
	const items = ui.create.div(".itemContainer", column);
	for (const [name, cards] of entries) {
		const item = ui.create.div(".item", items);
		if (showTip) {
			const tip = ui.create.div(".tip", item);
			tip.innerHTML = paintColor(cards.map(card => `${get.translation(get.suit(card))}${get.number(card)}`).join(" "));
			item.addEventListener("mouseenter", function () {
				if (!tip.innerHTML) {
					return;
				}
				tip.style.display = "block";
				const rect = item.getBoundingClientRect();
				if (rect.top < window.innerHeight / 2) {
					tip.style.top = "110%";
					tip.style.bottom = "";
				} else {
					tip.style.top = "";
					tip.style.bottom = "110%";
				}
			});
			item.addEventListener("mouseleave", function () {
				tip.style.display = "none";
			});
		}
		ui.create.div(".itemName", item).innerHTML = get.translation(name);
		ui.create.div(".itemCount", item).textContent = `×${cards.length}`;
	}
}

function renderStats(container, cards, showTip) {
	const numberEntries = [];
	for (let number = 1; number <= 13; number++) {
		const list = cards.filter(card => get.number(card) === number);
		if (list.length) {
			numberEntries.push([String(number), list]);
		}
	}
	createColumn(container, "点数", numberEntries, showTip);
	const suitEntries = [];
	for (const suit of lib.suit) {
		const list = cards.filter(card => get.suit(card) === suit);
		if (list.length) {
			suitEntries.push([suit, list]);
		}
	}
	// ♠2-9 是判定、观星时最常单独数的档位
	const spade29 = cards.filter(card => get.suit(card) === "spade" && get.number(card) >= 2 && get.number(card) <= 9);
	if (spade29.length) {
		suitEntries.push(["♠2-9", spade29]);
	}
	createColumn(container, "花色", suitEntries, showTip);
	const order = ["basic", "trick", "equip", "delay", "jiqi", "spell", "zhenfa", "food", "jiguan", "land"];
	// 四种基本类型固定占位，扩展牌的类型有才加
	const types = [...new Set(["basic", "trick", "equip", "delay", ...cards.map(card => get.type(card))])];
	types.sort((a, b) => {
		const ai = order.indexOf(a), bi = order.indexOf(b);
		return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
	});
	for (const type of types) {
		const list = cards.filter(card => get.type(card) === type);
		const entries = [];
		const names = [...new Set(list.map(card => get.name(card)))];
		names.sort((a, b) => lib.sort.card(a, b));
		for (const name of names) {
			const group = list.filter(card => get.name(card) === name);
			entries.push([name, group]);
			// 杀再按颜色、属性细分，和本体记牌器的口径一致
			if (name === "sha") {
				for (const color of ["red", "black"]) {
					const subset = group.filter(card => get.color(card) === color);
					if (subset.length) {
						entries.push([get.translation(color) + "杀", subset]);
					}
				}
				const natures = [...new Set(group.map(card => get.nature(card) || "normal"))];
				for (const nature of natures) {
					const subset = group.filter(card => (get.nature(card) || "normal") === nature);
					if (!subset.length) {
						continue;
					}
					entries.push([nature === "normal" ? "普通杀" : get.translation(nature) + "杀", subset]);
				}
			}
		}
		createColumn(container, get.translation(type), entries, showTip);
	}
}

const NUM_CN = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];

// 一张牌画成一个三行的小牌：第几张 / 花色点数 / 牌名；没看到的位置只显示「暗牌」
// blank 为 true 时，空位只留框和标签、不写字（本回合弃牌堆用），
// 否则写「暗牌」（观星牌堆用）
function createSlot(parent, label, card, blank, hideHead) {
	const slot = ui.create.div(".xzm-slot", parent);
	slot.style.cssText = "display:flex;flex-direction:column;min-width:0;border:1px solid #b9a98f;border-radius:3px;background:#efe6d6;overflow:hidden;font-size:0.85em;color:#2b241f;text-shadow:none;";
	if (!hideHead) {
		const head = ui.create.div(".xzm-slot-head", slot);
		head.textContent = label;
		head.style.cssText = "display:block;text-align:center;padding:1px 2px;background:#d9cdb8;border-bottom:1px solid #b9a98f;white-space:nowrap;overflow:hidden;";
	}
	if (!card) {
		const unknown = ui.create.div(".xzm-slot-unknown", slot);
		unknown.textContent = blank ? "" : "暗牌";
		unknown.style.cssText = "display:flex;flex:1 1 auto;align-items:center;justify-content:center;height:46px;color:#8a7a63;";
		return;
	}
	const red = ["heart", "diamond"].includes(get.suit(card));
	const suit = ui.create.div(".xzm-slot-suit", slot);
	suit.innerHTML = `${get.translation(get.suit(card))} ${get.number(card)}`;
	suit.style.cssText = `display:block;text-align:center;padding:3px 0 1px;font-size:1.15em;font-weight:bold;color:${red ? "#c0392b" : "#2b241f"};`;
	const name = ui.create.div(".xzm-slot-name", slot);
	name.textContent = get.translation(get.name(card));
	name.style.cssText = "display:block;text-align:center;padding:1px 0 4px;border-top:1px dashed #c9bda8;";
}

// 换回合时重置「本回合弃牌」的基准：快照里已有的牌都算上一回合的
function syncTurn() {
	const number = game.phaseNumber;
	if (number === turnPhaseNumber) {
		return;
	}
	turnPhaseNumber = number;
	turnStartDiscards = new Set(getDiscardCards());
}

// 本回合进入弃牌堆的牌里，最近的几张。
// 直接比对弃牌堆内容：被技能拿走的牌自然消失，
// 回合开始时已经在堆里的牌被记进快照，不算本回合的。
function getRecentDiscards() {
	syncTurn();
	const pile = getDiscardCards();
	const current = new Set(pile);
	if (turnStartDiscards) {
		// 快照里的牌如果已经离开弃牌堆，就把它从快照里删掉，
		// 这样它之后被重新弃置时还能算作本回合的新牌
		for (const card of Array.from(turnStartDiscards)) {
			if (!current.has(card)) {
				turnStartDiscards.delete(card);
			}
		}
	}
	const fresh = turnStartDiscards ? pile.filter(card => !turnStartDiscards.has(card)) : pile;
	return fresh.slice(-RECENT_LIMIT).reverse();
}

function renderRecentDiscards(container) {
	const recent = getRecentDiscards();
	const block = ui.create.div(".xzm-recent", container);
	block.style.setProperty("display", "block", "important");
	block.style.setProperty("width", "100%", "important");
	block.style.setProperty("margin-bottom", "8px", "important");
	const title = ui.create.div(".xzm-recent-title", block);
	title.textContent = "本回合进入弃牌堆（新 → 旧）";
	title.style.cssText = "display:block;color:#fff5f5;font-size:1.05em;margin:2px 0 6px;border-bottom:1px solid #594d41;padding-bottom:3px;";
	const list = ui.create.div(".xzm-recent-list", block);
	// 一行五张、平分整行宽度
	list.style.setProperty("display", "grid", "important");
	list.style.setProperty("grid-template-columns", "repeat(5, 1fr)", "important");
	list.style.setProperty("gap", "6px", "important");
	list.style.setProperty("width", "100%", "important");
	// 一行最多五张、单张不超过 SLOT_MAX，超了整体居中
	list.style.setProperty("max-width", `${SLOT_MAX * 5 + 6 * 4}px`, "important");
	list.style.setProperty("margin", "0 auto", "important");
	// 固定五格：本回合没弃牌（或不足 5 张）时空位只留框和「第X张」，
	// 不画花色点数牌名，免得像"这五张还不知道是什么"
	for (let index = 0; index < RECENT_LIMIT; index++) {
		createSlot(list, `第${NUM_CN[index]}张`, recent[index] || null, true);
	}
}

function renderDeck(container) {
	reconcile();
	const real = pileCards();
	const total = real.length;
	const view = knowledge.view || [];
	// 认知长度和真实牌堆对不上说明牌堆还在动（观星的牌在 处理区、正在插入等），
	// 这时候一律显示暗牌，宁可少看见也不显示错的
	const settled = view.length === total;
	const at = index => (settled && index >= 0 && index < view.length ? view[index] : null);
	const makeBox = (name, slots) => {
		const box = ui.create.div(".xzm-deck-box", container);
		// 皮肤里常有 div { display:inline-block } 之类的通配规则，结构样式的关键几项一律 !important
		box.style.setProperty("display", "block", "important");
		box.style.setProperty("width", "100%", "important");
		box.style.setProperty("margin-bottom", "10px", "important");
		const title = ui.create.div(".xzm-deck-title", box);
		title.textContent = name;
		title.style.cssText = "display:block;color:#fff5f5;font-size:1.05em;margin:2px 0 6px;border-bottom:1px solid #594d41;padding-bottom:3px;";
		const list = ui.create.div(".xzm-deck-list", box);
		// 一行五张、平分整行宽度（10 张就是两行）
		list.style.setProperty("display", "grid", "important");
		list.style.setProperty("grid-template-columns", "repeat(5, 1fr)", "important");
		list.style.setProperty("gap", "6px", "important");
		list.style.setProperty("width", "100%", "important");
		list.style.setProperty("max-width", `${SLOT_MAX * 5 + 6 * 4}px`, "important");
		list.style.setProperty("margin", "0 auto", "important");
		for (const slot of slots) {
			createSlot(list, slot.label, slot.card);
		}
	};
	const top = [];
	for (let index = 0; index < Math.min(SLOT_LIMIT, total); index++) {
		top.push({ label: `第${NUM_CN[index]}张`, card: at(index) });
	}
	makeBox("牌堆顶", top);
	const bottom = [];
	for (let index = 0; index < Math.min(SLOT_LIMIT, total); index++) {
		bottom.push({ label: `倒数第${NUM_CN[index]}张`, card: at(total - 1 - index) });
	}
	makeBox("牌堆底", bottom);
}

function renderHandContent(container) {
	const players = otherPlayers();
	if (players.length && !players.some(player => player.playerid === handSelected)) {
		handSelected = players[0].playerid;
	}
	const row = ui.create.div(".xzm-hand-players", container);
	row.style.setProperty("display", "flex", "important");
	row.style.setProperty("flex-wrap", "wrap", "important");
	row.style.setProperty("gap", "6px", "important");
	row.style.setProperty("margin", "0 0 10px", "important");
	for (const player of players) {
		const active = player.playerid === handSelected;
		const chip = document.createElement("div");
		chip.className = "xzm-hand-player";
		chip.textContent = get.translation(player);
		chip.style.cssText = "padding:3px 12px;border-radius:4px;cursor:pointer;font-size:0.9em;user-select:none;white-space:nowrap;background:" + (active ? "#d5c2b3" : "#594d41") + ";color:" + (active ? "#2b241f" : "#d8cec4") + ";";
		chip.addEventListener("click", function () {
			if (handSelected === player.playerid) {
				return;
			}
			handSelected = player.playerid;
			renderPanel();
		});
		row.appendChild(chip);
	}
	const tip = function (text) {
		const node = ui.create.div(".xzm-hint", container);
		node.textContent = text;
		node.style.cssText = "display:block;color:#c9bda8;font-size:0.95em;padding:6px 2px;";
	};
	const target = players.find(player => player.playerid === handSelected);
	if (!target) {
		tip("暂无其他角色");
		return;
	}
	const hand = handNodes(target).filter(card => !card.classList.contains("removing"));
	const known = displayKnown(target);
	const line = ui.create.div(".xzm-hand-count", container);
	line.textContent = get.translation(target) + "：明牌 " + known.length + " 张 · 暗牌 " + Math.max(0, hand.length - known.length) + " 张";
	line.style.cssText = "display:block;color:#fff5f5;font-size:1.05em;margin:2px 0 8px;border-bottom:1px solid #594d41;padding-bottom:4px;";
	if (!known.length) {
		tip("暂无明牌（还没获得过他的手牌信息）");
		return;
	}
	const list = ui.create.div(".xzm-hand-list", container);
	list.style.setProperty("display", "grid", "important");
	list.style.setProperty("grid-template-columns", "repeat(5, 1fr)", "important");
	list.style.setProperty("gap", "6px", "important");
	list.style.setProperty("width", "100%", "important");
	list.style.setProperty("max-width", SLOT_MAX * 5 + 6 * 4 + "px", "important");
	list.style.setProperty("margin", "0 auto", "important");
	for (const card of known) {
		createSlot(list, "", card, false, true);
	}
}

function handSignature() {
	const parts = [handSelected == null ? "-" : handSelected];
	for (const player of otherPlayers()) {
		parts.push([player.playerid, handNodes(player).length, displayKnown(player).map(card => card.cardid).join(".")].join(":"));
	}
	return parts.join(",");
}

// 面板内容没变就不重绘，免得每半秒打断一次鼠标悬停
function signature() {
	const view = knowledge.view || [];
	let known = 0;
	for (const card of view) {
		if (card) {
			known++;
		}
	}
	const discard = getDiscardCards();
	const recent = getRecentDiscards()
		.map(card => `${get.suit(card)}${get.number(card)}${get.name(card)}`)
		.join(",");
	const parts = [tab, pileCards().length, known, discard.length, getDarkCards().length, turnPhaseNumber, recent];
	if (tab === "hand") {
		parts.push(handSignature());
	}
	return parts.join("|");
}

function renderPanel() {
	if (!popup) {
		return;
	}
	lastRender = Date.now();
	lastSig = signature();
	for (const node of tabNodes) {
		const active = node.dataset.tab === tab;
		node.style.background = active ? "#d5c2b3" : "#594d41";
		node.style.color = active ? "#2b241f" : "#d8cec4";
	}
	const box = popup.querySelector(".deckMonitor");
	const content = box && box.querySelector(".xzm-content");
	if (!content) {
		return;
	}
	content.innerHTML = "";
	// 牌堆页要纵向排，统计页要横向排。用 !important 压住本体的 .contentContainer，
	// 普通行内样式在某些皮肤下面会被抢掉
	const tall = tab === "pile" || tab === "hand";
	content.style.setProperty("display", tall ? "block" : "flex", "important");
	content.style.setProperty("overflow", tall ? "auto" : "visible", "important");
	content.classList.toggle("xzm-pile", tab === "pile");
	if (tab === "pile") {
		renderDeck(content);
		return;
	}
	if (tab === "hand") {
		renderHandContent(content);
		return;
	}
	const cards = tab === "dark" ? getDarkCards() : getDiscardCards();
	if (tab === "discard") {
		// 弃牌堆页上下两块：先「最近进入弃牌堆」，再是原来的统计列
		content.style.setProperty("display", "block", "important");
		content.style.setProperty("overflow", "auto", "important");
		renderRecentDiscards(content);
		const stats = ui.create.div(".xzm-stats", content);
		stats.style.setProperty("display", "flex", "important");
		stats.style.setProperty("justify-content", "space-between", "important");
		renderStats(stats, cards, true);
		return;
	}
	content.style.setProperty("display", "flex", "important");
	renderStats(content, cards, false);
}

// 页签用原生 DOM + 行内样式画，不吃本体/皮肤的 .title 样式，
// 免得哪天 .title 被改得认不出来，页签就跟着消失或者挤到一起
function createTab(head, key, name) {
	const node = document.createElement("div");
	node.className = "xzm-tab";
	node.textContent = name;
	node.dataset.tab = key;
	node.style.cssText = "position:absolute;top:50%;transform:translateY(-50%);padding:4px 16px;border-radius:4px;cursor:pointer;font-size:0.9em;user-select:none;white-space:nowrap;transition:background 0.15s;";
	node.addEventListener("click", function () {
		if (tab === key) {
			return;
		}
		tab = key;
		renderPanel();
	});
	node.addEventListener("mouseenter", function () {
		if (tab !== key) {
			node.style.background = "#6d5c4c";
		}
	});
	node.addEventListener("mouseleave", function () {
		if (tab !== key) {
			node.style.background = "#594d41";
		}
	});
	head.appendChild(node);
	return node;
}

// 页签不用 flex 排，量出宽度后按「以中线为基准」的点位摆绝对位置，
// 免得某个样式把 flex 吃掉之后三个页签叠在一起
function layoutTabs() {
	if (!tabHead || !tabNodes.length) {
		return;
	}
	const gap = 10;
	const widths = tabNodes.map(node => node.getBoundingClientRect().width);
	const total = widths.reduce((sum, width) => sum + width, 0) + gap * (tabNodes.length - 1);
	let offset = -total / 2;
	tabNodes.forEach((node, index) => {
		node.style.left = `calc(50% + ${offset}px)`;
		offset += widths[index] + gap;
	});
}

function openPanel() {
	if (!_status.gameStarted) {
		return;
	}
	game.pause2();
	popup = ui.create.div(".popupContainer.deckMonitor.xzm-dm", ui.window, function () {
		if (popup === this) {
			popup = null;
			tabNodes = [];
		}
		this.delete(400);
		game.resume2();
	});
	const box = ui.create.div(".deckMonitor", popup, function (event) {
		event.stopPropagation();
	});
	const head = document.createElement("div");
	head.style.cssText = "position:relative;width:100%;height:10%;background:#45362c;overflow:visible;";
	box.appendChild(head);
	tabHead = head;
	tabNodes = [
		createTab(head, "dark", "暗牌"),
		createTab(head, "discard", "弃牌堆"),
		createTab(head, "pile", "观星牌堆"),
		createTab(head, "hand", "手牌"),
	];
	layoutTabs();
	ui.create.div(".contentContainer.xzm-content", box);
	renderPanel();
}

// ---------- 入口 ----------
function loadCss() {
	if (cssLoaded) {
		return;
	}
	cssLoaded = true;
	lib.init.css(lib.assetURL + "extension/星之梦/css", "deckmonitor");
}

function syncButton() {
	if (!enabled) {
		if (button) {
			button.style.display = "none";
		}
		return;
	}
	// 配置默认关，CSS 等真正启用时再加载，避免每次启动都读一个用不到的文件
	loadCss();
	if (!ui.system2) {
		return;
	}
	if (!button || !button.parentNode || button.parentNode !== ui.system2) {
		button = ui.create.system("记牌器", openPanel, true, true);
	}
	button.style.display = "";
	// 扩展启用时顶掉本体记牌器（本体实现和配置项都不动，只是不显示）
	if (ui.deckMonitor) {
		ui.deckMonitor.style.display = "none";
	}
}

function tick() {
	enabled = !!lib.config[CONFIG_KEY];
	if (!ui.arena) {
		button = null;
		if (popup) {
			popup.delete();
			popup = null;
			game.resume2();
		}
		resetKnowledge();
		resetHandKnowledge();
		turnPhaseNumber = null;
		turnStartDiscards = null;
		return;
	}
	if (!_status.gameStarted) {
		return;
	}
	syncButton();
	if (!enabled) {
		return;
	}
	// 回合快照要在轮询里做：面板没开的时候跨回合，开面板那一刻再拍快照会把
	// 本回合早先弃掉的牌误算成「上一回合的」
	syncTurn();
	reconcile();
	syncHandCards();
	if (popup && Date.now() - lastRender > REFRESH && signature() !== lastSig) {
		renderPanel();
	}
}

// 调试/复用入口：排查问题时可以直接看记牌器的内部状态
lib.xzmDeckMonitor = { knowledge, reconcile, markKnown, getDarkCards, getDiscardCards, getRecentDiscards, syncTurn, handRecords, syncHandCards, displayKnown };

setInterval(tick, TICK);