import { lib, game, ui, get, ai, _status } from "noname";

// 星之梦 · 记牌器

const CONFIG_KEY = "extension_星之梦_deckmonitor";
const SLOT_LIMIT = 10;
const RECENT_LIMIT = 5;
const SLOT_MAX = 150;
const TICK = 300;
const FALLBACK_SYNC = 1000;
const PENDING_TTL = 3000;
const HAND_MISSING_TTL = 1500;
const FORCE_PROMOTE_TTL = 5000;
const PUBLIC_USE_FORCE_TTL = 60000;
const GUEST_REQUEST_TIMEOUT = 1500;
const GUEST_REFRESH_OPEN = 2000;
const PUBLIC_FORCE_REFRESH_MARGIN = 30000;
const PUBLIC_FORCE_REFRESH_RETRY = 5000;

const knowledge = {
	view: null,
	reorder: false,
	reorderTokens: [],
	known: new Set(),
	forcePromote: new Map(),
	forceWatchAt: 0,
	suppressed: new Set(),
	lastPileKeys: null,
	sides: new Map(),
	drawSignals: [],
	remoteWaiting: false,
	remoteAmbiguous: false,
	remoteAtRequest: 0,
	remoteRanges: [],
	pendingChoice: 0,
};

let enabled = false;
let cssLoaded = false;
let button = null;
let popup = null;
let tab = "dark";
let tabNodes = [];
let tabHead = null;
let turnPhaseNumber = null;
let turnStartDiscards = null;
let guestTurnSnapshotPending = false;
let guestTurnSnapshotRequestFrom = 0;
let lastSig = "";
let lastFullSync = 0;
let syncTimer = null;
let guestRefreshTimer = null;
let observers = [];
let observedElements = new WeakSet();

const handRecords = {
	known: new Map(),
	pending: new Map(),
	missing: new Map(),
};
let handSelected = null;

const guestPile = {
	draw: [],
	discard: [],
	ready: false,
	pending: false,
	requestToken: 0,
	listener: null,
	listenerWs: null,
	lastRequest: 0,
	dataRequestToken: 0,
	lastError: null,
	queued: false,
	queuedCritical: false,
	waitingForOpen: false,
	openRequestToken: 0,
	warnedDecode: false,
};

const fallbackCardKeys = new WeakMap();
let fallbackCardKeySeq = 0;

function cardKey(card) {
	if (!card) {
		return null;
	}
	if (typeof card === "string") {
		return card;
	}
	if (typeof card !== "object") {
		return null;
	}
	if (card.cardid !== undefined && card.cardid !== null && card.cardid !== "") {
		return String(card.cardid);
	}
	let key = fallbackCardKeys.get(card);
	if (!key) {
		key = "xzm:" + ++fallbackCardKeySeq;
		fallbackCardKeys.set(card, key);
	}
	return key;
}

function isCardLike(card) {
	if (!card || typeof card !== "object") {
		return false;
	}
	const type = get.itemtype(card);
	if (type === "card") {
		return true;
	}
	if (type && ["player", "players", "event", "dialog", "button", "cards", "select", "position"].includes(type)) {
		return false;
	}
	if (Array.isArray(card.cards) && card.cards.length) {
		return false;
	}
	return card.cardid !== undefined || (typeof card.name === "string" && (typeof card.suit === "string" || typeof card.number === "number"));
}

function uniqueCards(cards) {
	const map = new Map();
	for (const card of cards || []) {
		if (!isCardLike(card)) {
			continue;
		}
		const key = cardKey(card);
		if (key && !map.has(key)) {
			map.set(key, card);
		}
	}
	return Array.from(map.values());
}

function collectPhysicalCards(value, out, depth = 0) {
	if (!value || depth > 4) {
		return;
	}
	if (Array.isArray(value)) {
		const type = get.itemtype(value);
		if (type === "cards") {
			for (const card of value) {
				if (isCardLike(card)) {
					out.push(card);
				}
			}
			return;
		}
		for (const item of value) {
			collectPhysicalCards(item, out, depth + 1);
		}
		return;
	}
	if (typeof value !== "object") {
		return;
	}
	const type = get.itemtype(value);
	if (type === "card") {
		out.push(value);
		return;
	}
	if (type === "vcard" && Array.isArray(value.cards)) {
		collectPhysicalCards(value.cards, out, depth + 1);
		return;
	}
	if (Array.isArray(value.cards) && value.cards.length) {
		collectPhysicalCards(value.cards, out, depth + 1);
		return;
	}
	if (isCardLike(value)) {
		out.push(value);
	}
}

function extractCards(value) {
	const out = [];
	collectPhysicalCards(value, out);
	return uniqueCards(out);
}

function isInfoHiddenCard(card) {
	const classList = card && (card.classList || (card.node && card.node.classList));
	return !!(classList && typeof classList.contains === "function" && classList.contains("infohidden"));
}

function extractVisibleCards(value) {
	return extractCards(value).filter(card => !isInfoHiddenCard(card) && (card.name || (card.cardid !== undefined && card.cardid !== null && card.cardid !== "")));
}

function useGuestPile() {
	return !!(enabled && game.online && _status.connectMode);
}

function guestSocketReady() {
	return !!(game.ws && !game.ws.closed && typeof game.ws.send === "function");
}

function pileCards() {
	if (useGuestPile()) {
		return guestPile.draw;
	}
	return ui.cardPile ? Array.from(ui.cardPile.childNodes) : [];
}

function isBusy() {
	return !useGuestPile() && !!(ui.ordering && ui.ordering.childElementCount);
}

function rememberKnownKey(key, force) {
	if (!key) {
		return null;
	}
	knowledge.known.add(key);
	knowledge.suppressed.delete(key);
	if (force) {
		const now = Date.now();
		const ttl = typeof force === "number" ? force : FORCE_PROMOTE_TTL;
		const expire = now + ttl;
		const isPublic = force === PUBLIC_USE_FORCE_TTL;
		knowledge.forcePromote.set(key, { expire, atRequest: guestPile.requestToken, public: isPublic });
		if (isPublic && useGuestPile() && !popup) {
			const due = Math.max(now, expire - PUBLIC_FORCE_REFRESH_MARGIN);
			if (!knowledge.forceWatchAt || due < knowledge.forceWatchAt) {
				knowledge.forceWatchAt = due;
			}
		}
	}
	return key;
}

function rememberKnownCard(card, force) {
	if (!card) {
		return null;
	}
	return rememberKnownKey(cardKey(card), force);
}

function rememberKnownCards(cards, force) {
	for (const card of cards || []) {
		if (card) {
			rememberKnownCard(card, force);
		}
	}
}

function resetKnowledge() {
	knowledge.view = null;
	knowledge.reorder = false;
	knowledge.reorderTokens = [];
	knowledge.known.clear();
	knowledge.forcePromote.clear();
	knowledge.forceWatchAt = 0;
	knowledge.suppressed.clear();
	knowledge.lastPileKeys = null;
	knowledge.sides.clear();
	knowledge.drawSignals = [];
	knowledge.remoteWaiting = false;
	knowledge.remoteAmbiguous = false;
	knowledge.remoteAtRequest = 0;
	knowledge.remoteRanges = [];
	knowledge.pendingChoice = 0;
}

function expireForcePromote() {
	const now = Date.now();
	for (const [key, info] of Array.from(knowledge.forcePromote)) {
		if (!info || info.expire <= now) {
			knowledge.forcePromote.delete(key);
		}
	}
}

function forcePromoteReady(key) {
	const info = knowledge.forcePromote.get(key);
	if (!info) {
		return false;
	}
	if (useGuestPile() && guestPile.dataRequestToken <= info.atRequest) {
		return false;
	}
	return true;
}

function markSelfPileOp() {
	knowledge.reorder = true;
	const token = guestPile.requestToken;
	if (!knowledge.reorderTokens.includes(token)) {
		knowledge.reorderTokens.push(token);
	}
	if (knowledge.remoteWaiting) {
		knowledge.remoteAmbiguous = true;
		knowledge.remoteAtRequest = Math.max(knowledge.remoteAtRequest, token);
	}
}

function finishSelfPileOp() {
	scheduleSync();
	if (useGuestPile()) {
		requestGuestPile("pile", true);
	}
}

function noteDrawSignal(count) {
	if (!(count > 0)) {
		return;
	}
	const atRequest = guestPile.requestToken;
	knowledge.drawSignals.push({ count, atRequest });
	if (knowledge.remoteWaiting) {
		knowledge.remoteAmbiguous = true;
		knowledge.remoteAtRequest = Math.max(knowledge.remoteAtRequest, atRequest);
	}
}

function recordRemotePileOp(ranges) {
	if (!ranges || !ranges.length) {
		return;
	}
	const token = guestPile.requestToken;
	if (knowledge.remoteWaiting) {
		knowledge.remoteAmbiguous = true;
		knowledge.remoteAtRequest = Math.max(knowledge.remoteAtRequest, token);
		return;
	}
	knowledge.remoteWaiting = true;
	knowledge.remoteRanges = ranges;
	knowledge.remoteAtRequest = token;
	knowledge.remoteAmbiguous = knowledge.reorder || knowledge.drawSignals.length > 0;
	scheduleSync();
}

function maybeRefreshPublicForce() {
	if (!useGuestPile()) {
		return;
	}
	const now = Date.now();
	let earliest = 0;
	for (const info of knowledge.forcePromote.values()) {
		if (!info || !info.public || info.expire <= now) {
			continue;
		}
		if (!earliest || info.expire < earliest) {
			earliest = info.expire;
		}
	}
	if (!earliest || popup || guestPile.waitingForOpen) {
		knowledge.forceWatchAt = 0;
		return;
	}
	if (!knowledge.forceWatchAt) {
		knowledge.forceWatchAt = Math.max(now, earliest - PUBLIC_FORCE_REFRESH_MARGIN);
	}
	if (now < knowledge.forceWatchAt || knowledge.pendingChoice > 0 || guestPile.pending) {
		return;
	}
	requestGuestPile("force", true);
	knowledge.forceWatchAt = now + PUBLIC_FORCE_REFRESH_RETRY;
}

function collectPileSurvivors(view, pos, real) {
	const survivors = [];
	const shifts = new Set();
	if (view) {
		for (let index = 0; index < view.length; index++) {
			const key = cardKey(view[index]);
			if (!key) {
				continue;
			}
			const now = pos.get(key);
			if (typeof now !== "number") {
				continue;
			}
			shifts.add(now - index);
			survivors.push([now, real[now]]);
		}
	}
	return { survivors, shifts };
}

function findAffectedPileSide(view, pos, sides) {
	const groups = { top: new Set(), bottom: new Set(), "": new Set() };
	if (view) {
		for (let index = 0; index < view.length; index++) {
			const key = cardKey(view[index]);
			if (!key) {
				continue;
			}
			const now = pos.get(key);
			if (typeof now !== "number") {
				continue;
			}
			const side = sides.get(key) || "";
			if (groups[side]) {
				groups[side].add(now - index);
			}
		}
	}
	const bad = [];
	for (const side of ["top", "bottom", ""]) {
		if (groups[side].size > 1) {
			bad.push(side);
		}
	}
	if (bad.length === 1 && bad[0]) {
		return bad[0];
	}
	return null;
}

function clearPileSide(view, side) {
	if (!view) {
		return 0;
	}
	let count = 0;
	for (let index = 0; index < view.length; index++) {
		const key = cardKey(view[index]);
		if (!key || knowledge.sides.get(key) !== side) {
			continue;
		}
		view[index] = null;
		knowledge.sides.delete(key);
		knowledge.forcePromote.delete(key);
		if (knowledge.known.has(key)) {
			knowledge.suppressed.add(key);
		}
		count++;
	}
	return count;
}

function rebuildPileSides(view, readyForceKeys) {
	const previous = knowledge.sides;
	const next = new Map();
	for (let index = 0; index < view.length; index++) {
		const key = cardKey(view[index]);
		if (!key) {
			continue;
		}
		let side = previous.get(key) || "";
		if (readyForceKeys.has(key) || !side) {
			if (index < SLOT_LIMIT) {
				side = "top";
			} else if (index >= view.length - SLOT_LIMIT) {
				side = "bottom";
			}
		}
		if (side) {
			next.set(key, side);
		}
	}
	knowledge.sides = next;
}

function processPileState(observable) {
	if (isBusy()) {
		return;
	}
	if (useGuestPile() && (!guestPile.ready || guestPile.waitingForOpen)) {
		return;
	}
	if (knowledge.pendingChoice > 0) {
		return;
	}
	const guestToken = guestPile.dataRequestToken;
	if (useGuestPile() && knowledge.remoteWaiting && guestToken <= knowledge.remoteAtRequest) {
		return;
	}
	const real = pileCards();
	const keys = real.map(cardKey);
	const pos = new Map();
	const currentKeys = new Set();
	for (let index = 0; index < keys.length; index++) {
		const key = keys[index];
		if (!key) {
			continue;
		}
		if (!pos.has(key)) {
			pos.set(key, index);
		}
		currentKeys.add(key);
	}
	expireForcePromote();
	const readyForceKeys = new Set();
	for (const key of knowledge.forcePromote.keys()) {
		if (forcePromoteReady(key)) {
			readyForceKeys.add(key);
		}
	}
	const hadPile = knowledge.lastPileKeys !== null;
	const lastKeys = knowledge.lastPileKeys || new Set();
	let oldView = Array.isArray(knowledge.view) ? knowledge.view.slice() : null;
	const selfAllowed = knowledge.reorder && (!useGuestPile() || knowledge.reorderTokens.some(token => guestToken > token));
	let remoteApplied = false;
	let allDark = false;
	if (knowledge.remoteWaiting) {
		if (knowledge.remoteAmbiguous) {
			allDark = true;
		} else {
			if (oldView) {
				const invalid = new Set();
				for (const range of knowledge.remoteRanges) {
					if (!range || !range.count) {
						continue;
					}
					const start = range.side === "top" ? 0 : Math.max(0, oldView.length - range.count);
					const end = range.side === "top" ? Math.min(oldView.length, range.count) : oldView.length;
					for (let index = start; index < end; index++) {
						const key = cardKey(oldView[index]);
						if (key) {
							invalid.add(key);
							oldView[index] = null;
						}
					}
				}
				for (const key of invalid) {
					knowledge.forcePromote.delete(key);
					knowledge.sides.delete(key);
					if (knowledge.known.has(key)) {
						knowledge.suppressed.add(key);
					}
				}
			}
			remoteApplied = true;
		}
	}
	let { survivors, shifts } = collectPileSurvivors(oldView, pos, real);
	const removedKeys = new Set();
	const addedKeys = new Set();
	if (hadPile) {
		for (const key of lastKeys) {
			if (!currentKeys.has(key)) {
				removedKeys.add(key);
			}
		}
		for (const key of currentKeys) {
			if (!lastKeys.has(key)) {
				addedKeys.add(key);
			}
		}
	}
	const readyDraws = useGuestPile() ? knowledge.drawSignals.filter(signal => guestToken > signal.atRequest) : knowledge.drawSignals;
	let drawCount = 0;
	for (const signal of readyDraws) {
		drawCount += signal.count;
	}
	if (!allDark) {
		if (remoteApplied) {
			if (shifts.size > 1) {
				allDark = true;
			}
		} else if (!selfAllowed) {
			if (shifts.size > 1) {
				if (removedKeys.size === 0) {
					const side = findAffectedPileSide(oldView, pos, knowledge.sides);
					if (side && clearPileSide(oldView, side)) {
						({ survivors, shifts } = collectPileSurvivors(oldView, pos, real));
						if (shifts.size > 1) {
							allDark = true;
						}
					} else {
						allDark = true;
					}
				} else {
					allDark = true;
				}
			} else if (removedKeys.size > 0) {
				if (drawCount !== removedKeys.size) {
					allDark = true;
				}
			} else if (!addedKeys.size && shifts.size === 1 && !shifts.has(0)) {
				allDark = true;
			}
		}
	}
	const newView = new Array(real.length).fill(null);
	if (!allDark) {
		for (const [index, card] of survivors) {
			newView[index] = card;
		}
	}
	if (hadPile) {
		for (const key of lastKeys) {
			if (!currentKeys.has(key) && knowledge.known.has(key) && !(observable && observable.has(key))) {
				knowledge.suppressed.add(key);
			}
		}
	}
	if (allDark) {
		for (const key of currentKeys) {
			if (knowledge.known.has(key)) {
				knowledge.suppressed.add(key);
			}
		}
		if (oldView) {
			for (const card of oldView) {
				const key = cardKey(card);
				if (key && knowledge.known.has(key)) {
					knowledge.suppressed.add(key);
				}
			}
		}
		knowledge.forcePromote.clear();
		knowledge.sides.clear();
	} else {
		for (let index = 0; index < real.length; index++) {
			const key = keys[index];
			if (!key || newView[index]) {
				continue;
			}
			const forced = forcePromoteReady(key);
			const entered = hadPile && !lastKeys.has(key);
			if (forced || (entered && knowledge.known.has(key) && !knowledge.suppressed.has(key))) {
				newView[index] = real[index];
			}
		}
		for (const key of Array.from(knowledge.forcePromote.keys())) {
			if (!forcePromoteReady(key)) {
				continue;
			}
			const index = pos.get(key);
			if (typeof index !== "number") {
				continue;
			}
			if (!newView[index]) {
				newView[index] = real[index];
			}
			if (cardKey(newView[index]) === key) {
				knowledge.forcePromote.delete(key);
			}
		}
		rebuildPileSides(newView, readyForceKeys);
	}
	knowledge.view = newView;
	knowledge.lastPileKeys = currentKeys;
	if (useGuestPile()) {
		knowledge.drawSignals = knowledge.drawSignals.filter(signal => signal.atRequest >= guestToken);
		knowledge.reorderTokens = knowledge.reorderTokens.filter(token => token >= guestToken);
		if (!knowledge.reorderTokens.length) {
			knowledge.reorder = false;
		}
	} else {
		knowledge.drawSignals = [];
		knowledge.reorder = false;
		knowledge.reorderTokens = [];
	}
	if (knowledge.remoteWaiting) {
		knowledge.remoteWaiting = false;
		knowledge.remoteAmbiguous = false;
		knowledge.remoteRanges = [];
		knowledge.remoteAtRequest = 0;
	}
}

function reconcile() {
	processPileState(null);
}

function markKnown(cards, force = true) {
	if (!enabled) {
		return;
	}
	if (!Array.isArray(cards)) {
		cards = cards ? [cards] : [];
	}
	for (const card of cards) {
		if (!card) {
			continue;
		}
		rememberKnownCards(extractCards(card), force);
	}
	scheduleSync();
	if (useGuestPile()) {
		scheduleGuestPileRefresh();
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
	let changed = false;
	for (const card of cards) {
		if (!isCardLike(card)) {
			continue;
		}
		const key = cardKey(card);
		if (!key) {
			continue;
		}
		rememberKnownKey(key);
		changed = true;
		if (known && known.has(key)) {
			continue;
		}
		pending.set(key, expire);
	}
	if (changed) {
		scheduleSync();
	}
}

function resetHandKnowledge() {
	handRecords.known.clear();
	handRecords.pending.clear();
	handRecords.missing.clear();
	handSelected = null;
}

function displayKnown(player) {
	const known = handRecords.known.get(player.playerid);
	if (!known) {
		return [];
	}
	const list = handNodes(player).filter(card => !card.classList.contains("removing") && known.has(cardKey(card)));
	list.sort((a, b) => lib.sort.card(get.name(a), get.name(b)));
	return list;
}

function syncHandCards(observable) {
	if (!enabled || !game.me || !game.players) {
		return;
	}
	const others = otherPlayers();
	const alive = new Set(others.map(player => player.playerid));
	for (const pid of Array.from(handRecords.known.keys())) {
		if (!alive.has(pid)) {
			handRecords.known.delete(pid);
			handRecords.pending.delete(pid);
			handRecords.missing.delete(pid);
		}
	}
	const now = Date.now();
	for (const player of others) {
		const pid = player.playerid;
		if (!pid) {
			continue;
		}
		const handByKey = new Map();
		for (const card of handNodes(player)) {
			const key = cardKey(card);
			if (key && !handByKey.has(key)) {
				handByKey.set(key, card);
			}
		}
		let known = handRecords.known.get(pid);
		if (!known) {
			known = new Set();
			handRecords.known.set(pid, known);
		}
		let missing = handRecords.missing.get(pid);
		if (!missing) {
			missing = new Map();
			handRecords.missing.set(pid, missing);
		}
		const pending = handRecords.pending.get(pid);
		if (pending && pending.size) {
			for (const [key, expire] of Array.from(pending)) {
				if (handByKey.has(key)) {
					known.add(key);
					rememberKnownKey(key);
					pending.delete(key);
					missing.delete(key);
					if (observable) {
						observable.add(key);
					}
				} else if (now > expire) {
					pending.delete(key);
				}
			}
		}
		const whole = seesWholeHand(player);
		for (const [key, card] of handByKey) {
			if (whole || get.is.shownCard(card)) {
				known.add(key);
				rememberKnownKey(key);
				missing.delete(key);
				if (observable) {
					observable.add(key);
				}
			}
		}
		for (const key of Array.from(known)) {
			if (handByKey.has(key)) {
				rememberKnownKey(key);
				missing.delete(key);
				if (observable) {
					observable.add(key);
				}
				continue;
			}
			const expire = missing.get(key);
			if (typeof expire !== "number") {
				missing.set(key, now + HAND_MISSING_TTL);
			} else if (now > expire) {
				known.delete(key);
				missing.delete(key);
			}
		}
	}
}

function refreshKnownFromZones(observable, publicKeys) {
	if (!game.me) {
		return;
	}
	const add = (card, isPublic) => {
		if (!card) {
			return;
		}
		const key = cardKey(card);
		if (!key) {
			return;
		}
		rememberKnownKey(key);
		if (observable) {
			observable.add(key);
		}
		if (isPublic && publicKeys) {
			publicKeys.add(key);
		}
	};
	if (typeof game.me.getCards === "function") {
		for (const card of game.me.getCards("h")) {
			add(card);
		}
	} else {
		for (const card of handNodes(game.me)) {
			add(card);
		}
	}
	for (const player of livePlayers()) {
		if (typeof player.getCards !== "function") {
			continue;
		}
		for (const card of player.getCards("ej")) {
			add(card, true);
		}
	}
	for (const card of getDiscardCards()) {
		add(card, true);
	}
}

function getMoveRows(list) {
	const rows = [];
	if (!Array.isArray(list)) {
		return rows;
	}
	for (const item of list) {
		if (!Array.isArray(item)) {
			continue;
		}
		if (Array.isArray(item[0])) {
			for (const sub of item) {
				if (Array.isArray(sub)) {
					rows.push(sub);
				}
			}
		} else {
			rows.push(item);
		}
	}
	return rows;
}

function getPileMoveRanges(list) {
	const ranges = [];
	for (const row of getMoveRows(list)) {
		if (!Array.isArray(row)) {
			continue;
		}
		const label = row[0];
		if (typeof label !== "string") {
			continue;
		}
		const side = label.includes("牌堆顶") ? "top" : label.includes("牌堆底") ? "bottom" : "";
		if (!side) {
			continue;
		}
		const count = Array.isArray(row[1]) ? row[1].length : 0;
		if (count > 0) {
			ranges.push({ side, count });
		}
	}
	return ranges;
}

function markActorPileMoves(cards) {
	const list = extractCards(cards);
	if (!list.length) {
		return false;
	}
	markSelfPileOp();
	markKnown(list, true);
	finishSelfPileOp();
	return true;
}

function markChooseToMovePileRows(event) {
	if (!event || !event.list || !event.result || !Array.isArray(event.result.moved)) {
		return false;
	}
	const rows = getMoveRows(event.list);
	if (!rows.length) {
		return false;
	}
	const list = [];
	for (let index = 0; index < rows.length; index++) {
		const label = rows[index] && rows[index][0];
		if (typeof label !== "string" || (!label.includes("牌堆顶") && !label.includes("牌堆底"))) {
			continue;
		}
		const moved = event.result.moved[index];
		if (Array.isArray(moved)) {
			list.push(...moved);
		}
	}
	if (list.length) {
		return markActorPileMoves(list);
	}
	return false;
}

async function handleMoveContent(origin, event, trigger, player) {
	const ranges = enabled ? getPileMoveRanges(event && event.list) : [];
	const active = ranges.length > 0;
	if (active) {
		knowledge.pendingChoice++;
	}
	let result;
	try {
		result = await origin.call(this, event, trigger, player);
	} finally {
		if (active) {
			knowledge.pendingChoice = Math.max(0, knowledge.pendingChoice - 1);
		}
	}
	try {
		if (enabled) {
			if (player === game.me) {
				const marked = markChooseToMovePileRows(event);
				if (active && event && event.result && event.result.bool && !marked) {
					markSelfPileOp();
					finishSelfPileOp();
				}
			} else if (active && event && event.result && event.result.bool) {
				recordRemotePileOp(ranges);
			}
		}
	} catch (e) {}
	if (active) {
		scheduleSync();
	}
	return result;
}

// 这些包装函数会被客机沙盒按源码重建：函数体里不能引用模块级变量。
// 原函数挂到对象上，真正的实现挂到 lib.xzmDeckMonitor.handlers 上，包装只做转发。
if (typeof lib.element.content.chooseToMove === "function") {
	Object.defineProperty(lib.element.content, "_xzmOriginChooseToMove", { configurable: true, writable: true, value: lib.element.content.chooseToMove });
	lib.element.content.chooseToMove = async function (event, trigger, player) {
		return lib.xzmDeckMonitor.handlers.moveContent.call(this, lib.element.content._xzmOriginChooseToMove, event, trigger, player);
	};
}
if (typeof lib.element.content.chooseToMove_new === "function") {
	Object.defineProperty(lib.element.content, "_xzmOriginChooseToMoveNew", { configurable: true, writable: true, value: lib.element.content.chooseToMove_new });
	lib.element.content.chooseToMove_new = async function (event, trigger, player) {
		return lib.xzmDeckMonitor.handlers.moveContent.call(this, lib.element.content._xzmOriginChooseToMoveNew, event, trigger, player);
	};
}

async function handleGuanxing(origin, event, trigger, player) {
	const active = enabled && event && event.num > 0;
	if (active) {
		knowledge.pendingChoice++;
	}
	let result;
	try {
		result = await origin.call(this, event, trigger, player);
	} finally {
		if (active) {
			knowledge.pendingChoice = Math.max(0, knowledge.pendingChoice - 1);
		}
	}
	try {
		if (enabled && player === game.me && event && event.result && Array.isArray(event.result.moved)) {
			const [top = [], bottom = []] = event.result.moved;
			markActorPileMoves(top.concat(bottom));
		}
	} catch (e) {}
	if (active) {
		scheduleSync();
	}
	return result;
}

if (typeof lib.element.content.chooseToGuanxing === "function") {
	Object.defineProperty(lib.element.content, "_xzmOriginChooseToGuanxing", { configurable: true, writable: true, value: lib.element.content.chooseToGuanxing });
	lib.element.content.chooseToGuanxing = async function (event, trigger, player) {
		return lib.xzmDeckMonitor.handlers.guanxing.call(this, lib.element.content._xzmOriginChooseToGuanxing, event, trigger, player);
	};
}

function handleAddCardKnower(origin, cards, players) {
	const result = origin.call(this, cards, players);
	try {
		if (enabled && isKnownToMe(players)) {
			let list = extractCards(cards);
			try {
				const evt = typeof get.event === "function" ? get.event() : null;
				if (evt) {
					const hidden = new Set([].concat(evt.hiddencards || [], evt.hiddenCards || []));
					if (hidden.size) {
						list = list.filter(card => !hidden.has(card));
					}
				}
			} catch (e) {}
			if (list.length) {
				markKnown(list, true);
				const byOwner = new Map();
				for (const card of list) {
					if (!card.parentNode || whereIs(card) !== "otherHand") {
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
		}
	} catch (e) {}
	return result;
}

if (typeof game.addCardKnower === "function") {
	Object.defineProperty(game, "_xzmOriginAddCardKnower", { configurable: true, writable: true, value: game.addCardKnower });
	game.addCardKnower = function (cards, players) {
		return lib.xzmDeckMonitor.handlers.addCardKnower.call(this, game._xzmOriginAddCardKnower, cards, players);
	};
}

function handleWashCard(origin, ...args) {
	resetKnowledge();
	if (useGuestPile()) {
		scheduleGuestPileRefresh();
	}
	return origin.apply(this, args);
}

if (typeof game.washCard === "function") {
	Object.defineProperty(game, "_xzmOriginWashCard", { configurable: true, writable: true, value: game.washCard });
	game.washCard = function () {
		return lib.xzmDeckMonitor.handlers.washCard.call(this, game._xzmOriginWashCard, ...arguments);
	};
}

async function handleShowCards(origin, event, trigger, player) {
	const result = await origin.call(this, event, trigger, player);
	try {
		if (enabled && event && event.show_map && !event.triggeronly) {
			const hidden = new Set([].concat(event.hiddencards || [], event.hiddenCards || []));
			const shown = [];
			const byOwner = new Map();
			event.show_map.forEach(function (value, owner) {
				if (!value) {
					return;
				}
				if (owner && typeof owner !== "string" && owner.playerid) {
					for (const field of ["hs", "es", "js", "xs", "ss"]) {
						const list = value[field];
						if (!Array.isArray(list)) {
							continue;
						}
						for (const card of list) {
							if (card && !hidden.has(card)) {
								shown.push(card);
							}
						}
					}
					if (owner !== game.me && Array.isArray(value.hs)) {
						const list = value.hs.filter(card => card && !hidden.has(card));
						if (list.length) {
							byOwner.set(owner, list);
						}
					}
				} else {
					for (const field of ["cardPile", "discardPile", "ordering", "special", "noPosition"]) {
						const list = value[field];
						if (!Array.isArray(list)) {
							continue;
						}
						for (const card of list) {
							if (card && !hidden.has(card)) {
								shown.push(card);
							}
						}
					}
				}
			});
			if (shown.length) {
				markKnown(shown, true);
			}
			byOwner.forEach((group, owner) => markHandPending(owner, group));
		}
	} catch (e) {}
	return result;
}

if (typeof lib.element.content.showCards === "function") {
	Object.defineProperty(lib.element.content, "_xzmOriginShowCards", { configurable: true, writable: true, value: lib.element.content.showCards });
	lib.element.content.showCards = async function (event, trigger, player) {
		return lib.xzmDeckMonitor.handlers.showCards.call(this, lib.element.content._xzmOriginShowCards, event, trigger, player);
	};
}

const VISIBLE_GAIN = ["gain2", "draw2", "give"];

function handleGain(origin, ...args) {
	const event = origin.apply(this, args);
	try {
		if (enabled && this !== game.me && event && Array.isArray(event.cards) && event.cards.length) {
			const visible = VISIBLE_GAIN.includes(event.animate) || event.visible === true;
			const list = [];
			for (const card of event.cards) {
				if (!card || get.itemtype(card) !== "card") {
					continue;
				}
				if (!card.parentNode) {
					if (visible) {
						list.push(card);
					}
					continue;
				}
				const where = whereIs(card);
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
}

if (typeof lib.element.Player.prototype.gain === "function") {
	Object.defineProperty(lib.element.Player.prototype, "_xzmOriginGain", { configurable: true, writable: true, value: lib.element.Player.prototype.gain });
	lib.element.Player.prototype.gain = function () {
		return lib.xzmDeckMonitor.handlers.gain.call(this, lib.element.Player.prototype._xzmOriginGain, ...arguments);
	};
}

// 普通摸牌的 $draw 广播；只记数量，用于区分摸牌与技能拿牌。
function handleDraw(origin, ...args) {
	const num = args[0];
	const result = origin.apply(this, args);
	try {
		if (enabled) {
			let count = 0;
			if (typeof num === "number") {
				count = num;
			} else if (Array.isArray(num)) {
				count = num.length;
			} else if (num && Array.isArray(num.cards)) {
				count = num.cards.length;
			} else if (num && get.itemtype(num) === "card") {
				count = 1;
			}
			if (count > 0) {
				noteDrawSignal(count);
				scheduleSync();
				if (useGuestPile()) {
					scheduleGuestPileRefresh();
				}
			}
		}
	} catch (e) {}
	return result;
}

if (typeof lib.element.Player.prototype.$draw === "function") {
	Object.defineProperty(lib.element.Player.prototype, "_xzmOriginDraw", { configurable: true, writable: true, value: lib.element.Player.prototype.$draw });
	lib.element.Player.prototype.$draw = function (num) {
		return lib.xzmDeckMonitor.handlers.draw.call(this, lib.element.Player.prototype._xzmOriginDraw, ...arguments);
	};
}

// 公开使用牌：核心 useCard 的动画广播会在本机调用 game.playCardAudio(card, player)。
function handlePlayCardAudio(origin, ...args) {
	const card = args[0];
	const result = origin.apply(this, args);
	try {
		if (enabled) {
			const list = extractCards(card);
			if (list.length) {
				rememberKnownCards(list, PUBLIC_USE_FORCE_TTL);
				scheduleSync();
			}
		}
	} catch (e) {}
	if (useGuestPile()) {
		scheduleGuestPileRefresh();
	}
	return result;
}

if (typeof game.playCardAudio === "function") {
	Object.defineProperty(game, "_xzmOriginPlayCardAudio", { configurable: true, writable: true, value: game.playCardAudio });
	game.playCardAudio = function (card) {
		return lib.xzmDeckMonitor.handlers.playCardAudio.call(this, game._xzmOriginPlayCardAudio, ...arguments);
	};
}

// 公开抛牌：$throw 的数组与单张都会在所有端展示（四论从手牌置堆也走单张），infohidden 占位牌不记。
function handleThrowCard(origin, ...args) {
	const card = args[0];
	const result = origin.apply(this, args);
	try {
		if (enabled) {
			const list = extractVisibleCards(card);
			if (list.length) {
				rememberKnownCards(list, PUBLIC_USE_FORCE_TTL);
				scheduleSync();
				if (useGuestPile()) {
					if (!Array.isArray(card) && this === game.me) {
						requestGuestPile("self-throw", true);
					} else {
						scheduleGuestPileRefresh();
					}
				}
			}
		}
	} catch (e) {}
	return result;
}

if (typeof lib.element.Player.prototype.$throw === "function") {
	Object.defineProperty(lib.element.Player.prototype, "_xzmOriginThrow", { configurable: true, writable: true, value: lib.element.Player.prototype.$throw });
	lib.element.Player.prototype.$throw = function (card) {
		return lib.xzmDeckMonitor.handlers.throwCard.call(this, lib.element.Player.prototype._xzmOriginThrow, ...arguments);
	};
}

// 亮出/判定/展示也会调用 $throwordered（内联广播调用，可安全包装）；同样过滤 infohidden。
function handleThrowordered(origin, ...args) {
	const card = args[0];
	const result = origin.apply(this, args);
	try {
		if (enabled) {
			const list = extractVisibleCards(card);
			if (list.length) {
				rememberKnownCards(list, PUBLIC_USE_FORCE_TTL);
				scheduleSync();
				if (useGuestPile()) {
					scheduleGuestPileRefresh();
				}
			}
		}
	} catch (e) {}
	return result;
}

if (typeof lib.element.Player.prototype.$throwordered === "function") {
	Object.defineProperty(lib.element.Player.prototype, "_xzmOriginThrowordered", { configurable: true, writable: true, value: lib.element.Player.prototype.$throwordered });
	lib.element.Player.prototype.$throwordered = function (card) {
		return lib.xzmDeckMonitor.handlers.throwordered.call(this, lib.element.Player.prototype._xzmOriginThrowordered, ...arguments);
	};
}

function handleShownCards(cards) {
	const list = uniqueCards(cards);
	if (!list.length) {
		return;
	}
	markKnown(list, true);
	const byOwner = new Map();
	for (const card of list) {
		if (!card.parentNode || whereIs(card) !== "otherHand") {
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
	scheduleSync();
}

function handleShownCardsFromDialog(dialog, cards) {
	const list = uniqueCards(cards);
	if (!list.length) {
		return;
	}
	const visible = [];
	if (dialog && Array.isArray(dialog.buttons)) {
		const buttonByKey = new Map();
		for (const button of dialog.buttons) {
			if (!button || !button.link) {
				continue;
			}
			const key = cardKey(button.link);
			if (key && !buttonByKey.has(key)) {
				buttonByKey.set(key, button);
			}
		}
		for (const card of list) {
			const button = buttonByKey.get(cardKey(card));
			if (button && button.innerHTML && button.innerHTML.trim()) {
				visible.push(card);
			}
		}
	}
	if (!visible.length) {
		return;
	}
	handleShownCards(visible);
}

function handleDialog(origin, ...args) {
	const dialog = origin.apply(this, args);
	try {
		if (enabled && useGuestPile()) {
			const cards = extractCards(args);
			if (cards.length) {
				setTimeout(function () {
					try {
						if (!dialog || dialog.videoId == null) {
							return;
						}
						handleShownCardsFromDialog(dialog, cards);
					} catch (e) {}
				}, 60);
			}
		}
	} catch (e) {}
	return dialog;
}

if (typeof ui.create.dialog === "function") {
	Object.defineProperty(ui.create, "_xzmOriginDialog", { configurable: true, writable: true, value: ui.create.dialog });
	ui.create.dialog = function () {
		return lib.xzmDeckMonitor.handlers.dialog.call(this, ui.create._xzmOriginDialog, ...arguments);
	};
}

function handleGain2(origin, ...args) {
	const cards = args[0];
	const result = origin.apply(this, args);
	try {
		if (enabled) {
			const list = extractCards(cards);
			if (list.length) {
				if (this !== game.me) {
					markHandPending(this, list);
				} else {
					rememberKnownCards(list);
					scheduleSync();
				}
				if (useGuestPile()) {
					scheduleGuestPileRefresh();
				}
			}
		}
	} catch (e) {}
	return result;
}

if (typeof lib.element.Player.prototype.$gain2 === "function") {
	Object.defineProperty(lib.element.Player.prototype, "_xzmOriginGain2", { configurable: true, writable: true, value: lib.element.Player.prototype.$gain2 });
	lib.element.Player.prototype.$gain2 = function (cards) {
		return lib.xzmDeckMonitor.handlers.gain2.call(this, lib.element.Player.prototype._xzmOriginGain2, ...arguments);
	};
}

function handleGive(origin, ...args) {
	const card = args[0];
	const target = args[1];
	const result = origin.apply(this, args);
	try {
		if (enabled) {
			const list = extractCards(card);
			if (list.length) {
				if (target && target.playerid && target !== game.me) {
					markHandPending(target, list);
				} else {
					rememberKnownCards(list);
					scheduleSync();
				}
				if (useGuestPile()) {
					scheduleGuestPileRefresh();
				}
			}
		}
	} catch (e) {}
	return result;
}

if (typeof lib.element.Player.prototype.$give === "function") {
	Object.defineProperty(lib.element.Player.prototype, "_xzmOriginGive", { configurable: true, writable: true, value: lib.element.Player.prototype.$give });
	lib.element.Player.prototype.$give = function (card, target) {
		return lib.xzmDeckMonitor.handlers.give.call(this, lib.element.Player.prototype._xzmOriginGive, ...arguments);
	};
}

if (typeof game.log === "function") {
	Object.defineProperty(game, "_xzmOriginLog", { configurable: true, writable: true, value: game.log });
	game.log = function () {
		// 云中守望会把主机的 game.log 按源码发到没装《星之梦》的客机：
		// 那边没有 _xzmOriginLog / lib.xzmDeckMonitor，退回核心的 Game.prototype.log。
		const origin = game._xzmOriginLog || Object.getPrototypeOf(game).log;
		const result = origin.apply(this, arguments);
		if (lib.xzmDeckMonitor && lib.xzmDeckMonitor.scheduleGuestPileRefresh) {
			lib.xzmDeckMonitor.scheduleGuestPileRefresh();
		}
		return result;
	};
}

function livePlayers() {
	return (game.players || []).filter(player => player && !player.removed);
}

function getDarkCards() {
	if (!useGuestPile() && !ui.cardPile) {
		return [];
	}
	const pool = [];
	const seen = new Set();
	const push = card => {
		if (!card) {
			return;
		}
		const key = cardKey(card);
		if (key) {
			if (seen.has(key)) {
				return;
			}
			seen.add(key);
		}
		pool.push(card);
	};
	for (const card of pileCards()) {
		push(card);
	}
	const known = new Set();
	const markKnownKey = card => {
		const key = cardKey(card);
		if (key) {
			known.add(key);
		}
	};
	for (const card of getDiscardCards()) {
		markKnownKey(card);
	}
	for (const player of livePlayers()) {
		if (typeof player.getCards !== "function") {
			continue;
		}
		player.getCards("ej").forEach(markKnownKey);
		const hands = player.getCards("h");
		if (player === game.me) {
			hands.forEach(markKnownKey);
		} else {
			for (const card of hands) {
				push(card);
				if (get.is.shownCard(card)) {
					markKnownKey(card);
				}
			}
		}
	}
	return pool.filter(card => !known.has(cardKey(card)));
}

function getDiscardCards() {
	if (useGuestPile()) {
		return guestPile.discard;
	}
	return ui.discardPile ? Array.from(ui.discardPile.childNodes) : [];
}

function paintColor(str) {
	const red = `[${get.translation("diamond")}${get.translation("heart")}]`;
	const black = `[${get.translation("club")}${get.translation("spade")}]`;
	return str.replace(new RegExp(red, "g"), '<span style="color:red">$&</span>').replace(new RegExp(black, "g"), '<span style="color:black">$&</span>');
}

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
	const spade29 = cards.filter(card => get.suit(card) === "spade" && get.number(card) >= 2 && get.number(card) <= 9);
	if (spade29.length) {
		suitEntries.push(["♠2-9", spade29]);
	}
	createColumn(container, "花色", suitEntries, showTip);
	const order = ["basic", "trick", "equip", "delay", "jiqi", "spell", "zhenfa", "food", "jiguan", "land"];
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

function syncTurn() {
	const number = game.phaseNumber;
	if (number === turnPhaseNumber) {
		return;
	}
	turnPhaseNumber = number;
	if (useGuestPile()) {
		guestTurnSnapshotPending = true;
		guestTurnSnapshotRequestFrom = guestPile.requestToken;
		requestGuestPile("turn", true);
	} else {
		turnStartDiscards = new Set(getDiscardCards().map(cardKey));
	}
}

function getRecentDiscards() {
	syncTurn();
	if (useGuestPile() && guestTurnSnapshotPending) {
		return [];
	}
	const pile = getDiscardCards();
	const current = new Set(pile.map(cardKey));
	if (turnStartDiscards) {
		for (const key of Array.from(turnStartDiscards)) {
			if (!current.has(key)) {
				turnStartDiscards.delete(key);
			}
		}
	}
	const fresh = turnStartDiscards ? pile.filter(card => !turnStartDiscards.has(cardKey(card))) : pile;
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
	if (useGuestPile() && guestTurnSnapshotPending) {
		const hint = ui.create.div(".xzm-hint", block);
		hint.textContent = "正在同步本回合弃牌…";
		hint.style.cssText = "display:block;color:#c9bda8;font-size:0.95em;padding:6px 2px;";
		return;
	}
	const list = ui.create.div(".xzm-recent-list", block);
	list.style.setProperty("display", "grid", "important");
	list.style.setProperty("grid-template-columns", "repeat(5, 1fr)", "important");
	list.style.setProperty("gap", "6px", "important");
	list.style.setProperty("width", "100%", "important");
	list.style.setProperty("max-width", SLOT_MAX * 5 + 6 * 4 + "px", "important");
	list.style.setProperty("margin", "0 auto", "important");
	for (let index = 0; index < RECENT_LIMIT; index++) {
		createSlot(list, "第" + NUM_CN[index] + "张", recent[index] || null, true);
	}
}

function renderDeck(container) {
	const real = pileCards();
	const total = real.length;
	const view = knowledge.view || [];
	const settled = view.length === total;
	const at = index => (settled && index >= 0 && index < view.length ? view[index] : null);
	const makeBox = (name, slots) => {
		const box = ui.create.div(".xzm-deck-box", container);
		box.style.setProperty("display", "block", "important");
		box.style.setProperty("width", "100%", "important");
		box.style.setProperty("margin-bottom", "10px", "important");
		const title = ui.create.div(".xzm-deck-title", box);
		title.textContent = name;
		title.style.cssText = "display:block;color:#fff5f5;font-size:1.05em;margin:2px 0 6px;border-bottom:1px solid #594d41;padding-bottom:3px;";
		const list = ui.create.div(".xzm-deck-list", box);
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
		parts.push([player.playerid, handNodes(player).length, displayKnown(player).map(card => cardKey(card)).join(".")].join(":"));
	}
	return parts.join(",");
}

function signature() {
	if (useGuestPile() && guestPile.waitingForOpen && tab !== "hand") {
		return "waiting|" + tab + "|" + (guestPile.lastError ? "err" : "");
	}
	if (tab === "pile") {
		const real = pileCards();
		const total = real.length;
		const view = knowledge.view || [];
		const settled = view.length === total;
		const parts = ["pile", total, settled ? "1" : "0"];
		const limit = Math.min(SLOT_LIMIT, total);
		for (let index = 0; index < limit; index++) {
			parts.push(settled ? cardKey(view[index]) || "" : "");
		}
		for (let index = 0; index < limit; index++) {
			parts.push(settled ? cardKey(view[total - 1 - index]) || "" : "");
		}
		return parts.join("|");
	}
	if (tab === "hand") {
		return ["hand", handSignature()].join("|");
	}
	const cards = tab === "dark" ? getDarkCards() : getDiscardCards();
	const keys = cards.map(card => cardKey(card) || "?").sort();
	const parts = [tab, keys.join(",")];
	if (tab === "discard") {
		parts.push(turnPhaseNumber);
		parts.push(useGuestPile() && guestTurnSnapshotPending ? "pending" : "ready");
		parts.push(getRecentDiscards().map(card => cardKey(card) || "?").join(","));
	}
	return parts.join("|");
}

function renderPanel(precomputedSig) {
	if (!popup) {
		return;
	}
	lastSig = typeof precomputedSig === "string" ? precomputedSig : signature();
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
	if (useGuestPile() && guestPile.waitingForOpen && tab !== "hand") {
		content.classList.remove("xzm-pile");
		content.style.setProperty("display", "block", "important");
		content.style.setProperty("overflow", "auto", "important");
		const tip = ui.create.div(".xzm-hint", content);
		tip.textContent = guestPile.lastError ? "牌堆数据同步失败，正在重试…" : "正在同步牌堆数据…";
		tip.style.cssText = "display:block;color:#c9bda8;font-size:0.95em;padding:12px 4px;";
		return;
	}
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
		if (useGuestPile() && !guestPile.waitingForOpen) {
			requestGuestPile("tab");
		}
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
	if (enabled) {
		if (useGuestPile()) {
			guestPile.waitingForOpen = true;
			guestPile.openRequestToken = guestPile.requestToken;
			guestPile.lastError = null;
			knowledge.forceWatchAt = 0;
		}
		try {
			syncNow();
		} catch (e) {}
	}
	game.pause2();
	popup = ui.create.div(".popupContainer.deckMonitor.xzm-dm", ui.window, function () {
		if (popup === this) {
			popup = null;
			tabNodes = [];
			if (useGuestPile()) {
				guestPile.waitingForOpen = false;
				knowledge.forceWatchAt = 0;
			}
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
	if (enabled && useGuestPile()) {
		requestGuestPile("open", true);
	}
}

function loadCss() {
	if (cssLoaded) {
		return;
	}
	cssLoaded = true;
	lib.init.css(lib.assetURL + "extension/星之梦/css", "deckmonitor");
}

function syncButton() {
	if (!enabled) {
		if (button && button.style.display !== "none") {
			button.style.display = "none";
		}
		return;
	}
	loadCss();
	if (!ui.system2) {
		return;
	}
	if (!button || !button.parentNode || button.parentNode !== ui.system2) {
		button = ui.create.system("记牌器", openPanel, true, true);
	}
	if (button.style.display !== "") {
		button.style.display = "";
	}
	if (ui.deckMonitor && ui.deckMonitor.style.display !== "none") {
		ui.deckMonitor.style.display = "none";
	}
}

function normalizeMirrorCard(raw) {
	if (!raw) {
		return null;
	}
	if (typeof raw === "string") {
		const local = lib.cardOL && lib.cardOL[raw];
		return local || null;
	}
	if (typeof raw !== "object") {
		return null;
	}
	if (typeof raw.name !== "string" && typeof raw.suit !== "string") {
		return null;
	}
	const card = {
		cardid: raw.cardid,
		suit: raw.suit,
		number: raw.number,
		name: raw.name,
		nature: raw.nature,
	};
	if (raw.viewAs !== undefined) {
		card.viewAs = raw.viewAs;
	}
	return card;
}

function normalizeMirrorList(list) {
	if (!Array.isArray(list)) {
		return [];
	}
	const out = [];
	for (const raw of list) {
		const card = normalizeMirrorCard(raw);
		if (card) {
			out.push(card);
		}
	}
	return out;
}

function decodeCardPileMessage(rawData) {
	let data = rawData;
	if (data && typeof data === "object" && typeof data.data === "string") {
		data = data.data;
	}
	if (typeof data !== "string") {
		return null;
	}
	let outer;
	try {
		outer = JSON.parse(data);
	} catch (e) {
		return null;
	}
	if (Array.isArray(outer) && outer.length) {
		let first = outer[0];
		if (typeof first === "string") {
			try {
				first = JSON.parse(first);
			} catch (e) {
				return null;
			}
		}
		if (first && first.type === "cardPile") {
			return first;
		}
	}
	if (outer && outer.type === "cardPile") {
		return outer;
	}
	return null;
}

function applyGuestPileData(data, requestToken) {
	if (!data || typeof data !== "object") {
		return;
	}
	const draw = normalizeMirrorList(data.drawPile);
	const discard = normalizeMirrorList(data.discardPile);
	if ((Array.isArray(data.drawPile) && data.drawPile.length && !draw.length) || (Array.isArray(data.discardPile) && data.discardPile.length && !discard.length)) {
		if (!guestPile.warnedDecode) {
			guestPile.warnedDecode = true;
			console.warn("星之梦记牌器：cardPile 返回的牌数据无法解析，客机牌堆镜像可能为空", data);
		}
	}
	guestPile.draw = draw;
	guestPile.discard = discard;
	guestPile.ready = true;
	guestPile.dataRequestToken = requestToken || guestPile.requestToken;
	guestPile.lastError = null;
	if (guestPile.waitingForOpen && guestPile.dataRequestToken > guestPile.openRequestToken) {
		guestPile.waitingForOpen = false;
	}
	if (guestTurnSnapshotPending && guestPile.dataRequestToken > guestTurnSnapshotRequestFrom) {
		turnStartDiscards = new Set(discard.map(cardKey));
		guestTurnSnapshotPending = false;
	}
	for (const card of discard) {
		rememberKnownCard(card);
	}
	scheduleSync(0);
}

function requestGuestPile(reason, critical = false) {
	if (!useGuestPile() || !guestSocketReady()) {
		return false;
	}
	if (guestPile.pending) {
		guestPile.queued = true;
		guestPile.queuedCritical = guestPile.queuedCritical || critical;
		return false;
	}
	const ws = game.ws;
	const token = ++guestPile.requestToken;
	guestPile.pending = true;
	guestPile.lastRequest = Date.now();
	let timeout = null;
	const listener = function (event) {
		try {
			const payload = decodeCardPileMessage(event && event.data);
			if (!payload || !payload.data) {
				return;
			}
			finish(true, payload.data, token);
		} catch (e) {}
	};
	const finish = function (ok, data, requestToken) {
		if (!guestPile.pending || guestPile.requestToken !== token) {
			return;
		}
		guestPile.pending = false;
		if (timeout) {
			clearTimeout(timeout);
			timeout = null;
		}
		if (guestPile.listener && guestPile.listenerWs) {
			try {
				guestPile.listenerWs.removeEventListener("message", guestPile.listener);
			} catch (e) {}
		}
		guestPile.listener = null;
		guestPile.listenerWs = null;
		if (ok) {
			applyGuestPileData(data, requestToken);
		} else {
			guestPile.lastError = reason || "request failed";
		}
		if (guestPile.queued) {
			const queuedCritical = guestPile.queuedCritical;
			guestPile.queued = false;
			guestPile.queuedCritical = false;
			if (queuedCritical) {
				requestGuestPile("queued", true);
			} else {
				scheduleGuestPileRefresh();
			}
		}
	};
	guestPile.listener = listener;
	guestPile.listenerWs = ws;
	try {
		ws.addEventListener("message", listener);
	} catch (e) {
		finish(false);
		return false;
	}
	timeout = setTimeout(function () {
		finish(false);
	}, GUEST_REQUEST_TIMEOUT);
	try {
		ws.send(JSON.stringify(["cardPile"]));
	} catch (e) {
		finish(false);
		return false;
	}
	return true;
}

function scheduleGuestPileRefresh() {
	if (!useGuestPile() || guestRefreshTimer) {
		return;
	}
	// 面板关闭时不在后台拉取全量镜像；打开时事件立即排队（同 tick 合并）
	if (!popup) {
		return;
	}
	guestRefreshTimer = setTimeout(function () {
		guestRefreshTimer = null;
		if (!enabled || !popup) {
			return;
		}
		requestGuestPile("scheduled");
	}, 0);
}

function resetGuestPile() {
	guestPile.requestToken++;
	guestPile.pending = false;
	guestPile.queued = false;
	guestPile.queuedCritical = false;
	guestPile.waitingForOpen = false;
	guestPile.openRequestToken = 0;
	guestTurnSnapshotPending = false;
	guestTurnSnapshotRequestFrom = 0;
	if (guestRefreshTimer) {
		clearTimeout(guestRefreshTimer);
		guestRefreshTimer = null;
	}
	if (guestPile.listener && guestPile.listenerWs) {
		try {
			guestPile.listenerWs.removeEventListener("message", guestPile.listener);
		} catch (e) {}
	}
	guestPile.listener = null;
	guestPile.listenerWs = null;
	guestPile.draw = [];
	guestPile.discard = [];
	guestPile.ready = false;
	guestPile.lastRequest = 0;
	guestPile.dataRequestToken = 0;
	guestPile.lastError = null;
}

function maybeRender() {
	if (!popup) {
		return;
	}
	try {
		const sig = signature();
		if (sig !== lastSig) {
			renderPanel(sig);
		}
	} catch (e) {}
}

function scheduleSync(delay = 40) {
	if (!enabled || !ui.arena || !_status.gameStarted || syncTimer) {
		return;
	}
	syncTimer = setTimeout(function () {
		syncTimer = null;
		try {
			syncNow();
		} catch (e) {}
	}, Math.max(0, typeof delay === "number" ? delay : 0));
}

function syncNow() {
	if (!ui.arena || !_status.gameStarted) {
		return;
	}
	lastFullSync = Date.now();
	if (!enabled) {
		return;
	}
	const observable = new Set();
	const publicKeys = new Set();
	syncTurn();
	refreshKnownFromZones(observable, publicKeys);
	syncHandCards(observable);
	if (knowledge.forcePromote.size) {
		for (const key of Array.from(knowledge.forcePromote.keys())) {
			if (publicKeys.has(key)) {
				knowledge.forcePromote.delete(key);
			}
		}
	}
	processPileState(observable);
	ensureObservers();
	if (popup) {
		maybeRender();
	}
}

function handleMutations(records) {
	if (!enabled) {
		return;
	}
	try {
		const me = game.me;
		for (const record of records) {
			const target = record.target;
			if (!target || !target.classList) {
				continue;
			}
			const isOwnHand = me && me.node && (target === me.node.handcards1 || target === me.node.handcards2);
			const isPublicZone = target.classList.contains("equips") || target.classList.contains("judges") || target.id === "discardPile";
			if (!isOwnHand && !isPublicZone) {
				continue;
			}
			const markNode = function (node) {
				if (node && node.nodeType === 1 && node.classList && node.classList.contains("card")) {
					rememberKnownCard(node);
				}
			};
			if (record.addedNodes) {
				for (const node of record.addedNodes) {
					markNode(node);
				}
			}
			if (record.removedNodes) {
				for (const node of record.removedNodes) {
					markNode(node);
				}
			}
		}
	} catch (e) {}
	scheduleSync();
	if (useGuestPile()) {
		scheduleGuestPileRefresh();
	}
}

function ensureObservers() {
	if (typeof MutationObserver !== "function" || !ui.arena) {
		return;
	}
	const targets = [];
	if (!useGuestPile()) {
		for (const node of [ui.cardPile, ui.discardPile, ui.ordering]) {
			if (node) {
				targets.push(node);
			}
		}
	}
	for (const player of game.players || []) {
		if (!player || !player.node) {
			continue;
		}
		for (const key of ["handcards1", "handcards2", "equips", "judges"]) {
			if (player.node[key]) {
				targets.push(player.node[key]);
			}
		}
	}
	for (const el of targets) {
		if (!el || observedElements.has(el)) {
			continue;
		}
		observedElements.add(el);
		const observer = new MutationObserver(handleMutations);
		observer.observe(el, { childList: true });
		observers.push(observer);
	}
}

function cleanupObservers() {
	for (const observer of observers) {
		try {
			observer.disconnect();
		} catch (e) {}
	}
	observers = [];
	observedElements = new WeakSet();
}

function tick() {
	if (!ui.arena) {
		button = null;
		if (popup) {
			popup.delete();
			popup = null;
			game.resume2();
		}
		resetKnowledge();
		resetHandKnowledge();
		resetGuestPile();
		if (syncTimer) {
			clearTimeout(syncTimer);
			syncTimer = null;
		}
		turnPhaseNumber = null;
		turnStartDiscards = null;
		lastSig = "";
		lastFullSync = 0;
		cleanupObservers();
		return;
	}
	const nextEnabled = !!(lib.config && lib.config[CONFIG_KEY]);
	const changed = nextEnabled !== enabled;
	enabled = nextEnabled;
	if (!_status.gameStarted) {
		return;
	}
	syncButton();
	if (!enabled) {
		return;
	}
	if (changed) {
		resetKnowledge();
		resetHandKnowledge();
		lastSig = "";
		lastFullSync = 0;
		scheduleSync(0);
	}
	syncTurn();
	if (popup && useGuestPile()) {
		if (!guestPile.pending && Date.now() - guestPile.lastRequest >= GUEST_REFRESH_OPEN) {
			requestGuestPile("timer");
		}
	}
	maybeRefreshPublicForce();
	if (Date.now() - lastFullSync >= FALLBACK_SYNC) {
		scheduleSync(0);
	}
}

lib.xzmDeckMonitor = {
	knowledge,
	guestPile,
	handRecords,
	reconcile,
	markKnown,
	getDarkCards,
	getDiscardCards,
	getRecentDiscards,
	syncTurn,
	syncNow,
	scheduleSync,
	scheduleGuestPileRefresh,
	requestGuestPile,
	maybeRefreshPublicForce,
	syncHandCards,
	displayKnown,
	signature,
	// 包装函数在客机被按源码重建后只能拿全局对象，实现通过这里转发。
	handlers: {
		moveContent: handleMoveContent,
		guanxing: handleGuanxing,
		addCardKnower: handleAddCardKnower,
		washCard: handleWashCard,
		showCards: handleShowCards,
		gain: handleGain,
		draw: handleDraw,
		playCardAudio: handlePlayCardAudio,
		throwCard: handleThrowCard,
		throwordered: handleThrowordered,
		dialog: handleDialog,
		gain2: handleGain2,
		give: handleGive,
	},
	setTab: function (key) {
		tab = key;
	},
};

enabled = !!(lib.config && lib.config[CONFIG_KEY]);
setInterval(tick, TICK);
