import { lib, game, ui, get, _status } from "noname";
if ((lib.config.show_log != "off") & lib.config.extension_星之梦_shoushalog) {
	lib.init.css(lib.assetURL + "extension/星之梦/css", "shoushalog");
}
function xzmApplyAvatarSize() {
	if (!document.body) return;
	const mode = lib.config.extension_星之梦_avatarSize || "auto";
	let mobile;
	if (mode === "mobile") mobile = true;
	else if (mode === "pc") mobile = false;
	else mobile = !!lib.config.touchscreen && window.innerWidth <= 1200;
	document.body.classList.toggle("xzm-avatar-mobile", mobile);
	document.body.classList.toggle("xzm-avatar-pc", mode === "pc");
}
xzmApplyAvatarSize();
function xzmFitAvatarColumn(columnbox) {
	if (!columnbox) return;
	columnbox.style.removeProperty("--avatarFit");
	var items = columnbox.children;
	var count = items.length;
	if (count < 2) return;
	var itemH = parseFloat(window.getComputedStyle(items[0]).height) || items[0].offsetHeight;
	if (!itemH) return;
	var style = window.getComputedStyle(columnbox);
	var padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
	var padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
	var innerW = columnbox.clientWidth - padX;
	var innerH = columnbox.clientHeight - padY;
	if (innerW <= 0 || innerH <= 0) return;
	var margin = innerW * 0.01;
	var fit = (Math.max(0, innerH - 4) / count + 2 * margin) / itemH;
	if (fit < 0.999) columnbox.style.setProperty("--avatarFit", Math.max(0.5, fit).toFixed(4));
}
function xzmApplyRecordIdentity(identity, source) {
	if (!identity || !source) return;
	let image = "";
	try {
		image = window.getComputedStyle(source).backgroundImage || "";
	} catch (e) {}
	if (image.indexOf("url(") === 0) {
		let url = image;
		try {
			url = decodeURIComponent(image);
		} catch (e) {}
		url = url.replace(/url\(["']?(.*?)["']?\)/i, "$1");
		identity.setBackgroundImage(url.slice(lib.assetURL.length));
		identity.textContent = "";
		identity.style.backgroundColor = "";
		return;
	}
	const textNode = source.firstChild && source.firstChild.nodeType === 1 ? source.firstChild : source;
	identity.style.backgroundImage = "none";
	identity.textContent = (textNode.textContent || "").trim();
	const style = window.getComputedStyle(textNode);
	identity.style.color = style.color;
	identity.style.textShadow = style.textShadow;
	identity.style.backgroundColor = "rgba(0, 0, 0, 0.35)";
}
if (lib.config.extension_星之梦_pause) {
	if (lib.config.mark_identity_style !== "menu") {
		game.saveConfig("mark_identity_style", "menu");
	}
	lib.init.css(lib.assetURL + "extension/星之梦/css", "pause");
	function xzmShowPhaseLogs() {
		document.querySelectorAll(".pausedbg #sidebar > div.recg-hide").forEach(node => {
			node.classList.remove("recg-hide");
			node.style.removeProperty("display");
		});
	}
	if (window.MutationObserver && ui.window) {
		new MutationObserver(() => {
			if (document.querySelector(".pausedbg")) {
				setTimeout(xzmShowPhaseLogs, 0);
				setTimeout(xzmShowPhaseLogs, 200);
			}
		}).observe(ui.window, {
			childList: true,
		});
	}
	ui.click.pauseClick = function (e) {
		event.stopPropagation();

		if (_status.dragged || !game.getIdentityList || _status.video || this.parentNode.forceShown) return;
		_status.clicked = true;
		var identityList;
		try {
			identityList = game.getIdentityList(this.parentNode);
		} catch (error) {}
		if (!identityList) {
			if (get.mode() == "guozhan") {
				identityList = {
					wei: "魏",
					shu: "蜀",
					wu: "吴",
					qun: "群",
					jin: "晋",
					ye: "野",
				};
				if (_status.forceKey) identityList["key"] = "键";
			}
		}
		if (!identityList) return;
		if (!this.classList.contains("guessing")) return;

		if (!window.pauseContainer) {
			if (window.decadeUI && decadeUI.element) {
				window.pauseContainer = decadeUI.element.create("identity-mark-box");
			} else {
				window.pauseContainer = ui.create.div(".identity-mark-box");
			}
			window.pauseContainer.ondeactive = function () {
				window.pauseContainer.remove();
				_status.clicked = false;
				if (!ui.arena.classList.contains("menupaused")) game.resume2();
			};
		}

		var index = 0;
		var node;
		var nodes = window.pauseContainer.childNodes;
		for (const key in identityList) {
			node = nodes[index];
			if (!node) {
				if (window.decadeUI && decadeUI.element) {
					node = decadeUI.element.create("identity-mark-item", window.pauseContainer);
				} else {
					node = ui.create.div(".identity-mark-item", window.pauseContainer);
				}
				node.addEventListener(lib.config.touchscreen ? "touchend" : "click", function () {
					event.stopPropagation();

					var headbg = this.parentNode.parentNode;
					var identity = headbg.querySelector(".identity");
					var seat = Number(headbg.getAttribute("data-seat-num"));
					var targets = game.players.concat(game.dead).filter(function (current) {
						return current.getSeatNum() == seat;
					});
					if (targets.length) {
						var tar = targets[0];
						for (var element of tar.childNodes) {
							if (element.classList.contains("identity")) {
								if (element.classList.contains("guessing")) {
									if (get.mode() == "guozhan") {
										tar.setIdentity(this.link);
										var group_dict = {
											unknown: "unknown",
											wei: "cnty0",
											shu: "cnty1",
											wu: "cnty2",
											qun: "cnty3",
											jin: "cnty4",
											ye: "cnty5",
											key: "cnty6",
										};
										var group = tar.group;
										if (group in group_dict) identity.setBackgroundImage(`extension/星之梦/image/pause/game_hist_gz_${group_dict[group]}.png`);
										else identity.setBackgroundImage(`extension/星之梦/image/pause/game_hist_gz_${group_dict["unknown"]}.png`);
										var namebgs = headbg.querySelectorAll(".char>.namebg");
										if (namebgs.length) {
											for (var namebg of namebgs) {
												if (game.dead.includes(tar)) namebg.style.filter = "grayscale(0%)";
												if (tar.group == "wei") namebg.style.backgroundColor = "rgba(46, 88, 148, 0.5)";
												else if (tar.group == "shu") namebg.style.backgroundColor = "rgba(133, 1, 1, 0.5)";
												else if (tar.group == "wu") namebg.style.backgroundColor = "rgba(94, 140, 49, 0.5)";
												else if (tar.group == "shen") namebg.style.backgroundColor = "rgba(248, 213, 104, 0.5)";
												else if (tar.group == "jin" || tar.group == "ye" || tar.group == "western") namebg.style.backgroundColor = "rgba(147, 112, 219, 0.5)";
												else namebg.style.backgroundColor = "rgba(210, 206, 133, 0.5)";
											}
										}
									} else {
										tar.setIdentity(this.link);
										xzmApplyRecordIdentity(identity, element);
									}
								}
								break;
							}
						}
					}
					window.pauseContainer.remove();
					_status.clicked = false;
				});
			} else {
				node.style.display = "";
			}

			node.link = key;
			node.player = this.parentNode;
			node.innerText = identityList[key];
			index++;
		}

		while (index < nodes.length) {
			nodes[index].style.display = "none";
			index++;
		}

		game.pause2();
		setTimeout(
			function (player) {
				player.appendChild(window.pauseContainer);
			},
			0,
			this.parentNode
		);
	};
	ui.create.pause = function () {
		if (_status.pausing) return;
		ui.click.shortcut(false);
		var node = ui.create.div(".pausedbg", ui.window);
		node.style.backgroundColor = "rgba(0,0,0,0.5)";
		node.style.backgroundSize = "100% 100%";
		var node_resume = ui.create.div(".resumedbg", node);
		node_resume.style.backgroundSize = "100% 100%";
		_status.pausing = true;
		setTimeout(function () {
			_status.pausing = false;
		}, 500);
		if (lib.config.touchscreen) {
			setTimeout(function () {
				node_resume.addEventListener("touchend", function () {
					node.addEventListener("touchend", ui.click.resume);
				});
			}, 500);
		} else {
			node.addEventListener("click", ui.click.resume);
		}
		if (!lib.config.touchscreen) {
			node.oncontextmenu = ui.click.resume;
		}


		return node;
	};
	ui.click.pause = function () {
		if (_status.paused2 || _status.pausing || _status.nopause || !ui.pause) return;
		if (!_status.video) {
			if (ui.pause.classList.contains("hidden")) return;
			if (!_status.gameStarted) return;
		}
		ui.system.hide();
		game.pause2();
		xzmApplyAvatarSize();
		var applySidebarDisplay = function (filterNames) {
			var prevShownIsSep = false;
			var seenContent = false;
			for (var element of ui.sidebar.children) {
				if (element.classList.contains("recg-hide")) continue;
				var text = element.textContent || "";
				var isSep = text.trim().length == 0;
				var show;
				if (isSep) show = !prevShownIsSep && (!filterNames || seenContent);
				else
					show =
						!filterNames ||
						filterNames.some(function (name) {
							return text.indexOf(name) >= 0;
						});
				element.style.display = show ? "block" : "none";
				if (show) {
					prevShownIsSep = isSep;
					if (!isSep) seenContent = true;
				}
			}
		};
		applySidebarDisplay(null);
		var node = ui.create.pause();
		if (!node) return;
		node.addTempClass("start");
		var historybg = ui.create.div(".historybg", node);
		historybg.addEventListener(lib.config.touchscreen ? "touchend" : "click", function (e) {
			e.stopPropagation();
		});
		historybg.addEventListener("contextmenu", function (e) {
			e.stopPropagation();
		});
		var columnbox = ui.create.div(".content", node);
		if (get.mode() == "guozhan") columnbox.classList.add("guozhan");
		var player_list = [];
		var click = [];
		for (var player of game.players) {
			player_list.add(player);
			if (player.getElementsByClassName("yinni").length > 0) {
				player.name = "yinni";
				lib.translate.yinni = "主将";
			}
		}
		if (game.dead.length > 0) {
			for (var player of game.dead) {
				player_list.add(player);
			}
		}
		player_list.sort(function (a, b) {
			return a.getSeatNum() - b.getSeatNum();
		});
		for (var tar of player_list) {
			var headbg = ui.create.div(".headbg", columnbox);
			if (get.mode() == "guozhan") headbg.classList.add("guozhan");
			headbg.setAttribute("data-seat-num", tar.getSeatNum());
			var char = ui.create.div(".char", headbg);
			if (get.mode() == "guozhan") {
				if (tar == game.me) char.style.backgroundImage = tar.node.avatar.style.backgroundImage;
				else char.style.backgroundImage = tar.isUnseen(0) ? "linear-gradient(0deg, #000000, #000000)" : tar.node.avatar.style.backgroundImage;
				var char_biaoji = ui.create.div(".char_biaoji", char);
				char_biaoji.innerHTML = "主";
			} else char.style.backgroundImage = tar.isUnseen(0) ? (tar.isUnseen(1) ? "linear-gradient(0deg, #000000, #000000)" : tar.node.avatar2.style.backgroundImage) : tar.node.avatar.style.backgroundImage;
			var namebg = ui.create.div(".namebg", char);
			if (game.dead.includes(tar)) char.style.filter = "grayscale(100%)";
			if (game.dead.includes(tar)) namebg.style.filter = "grayscale(0%)";
			if (tar.group == "wei") namebg.style.backgroundColor = "rgba(46, 88, 148, 0.5)";
			else if (tar.group == "shu") namebg.style.backgroundColor = "rgba(133, 1, 1, 0.5)";
			else if (tar.group == "wu") namebg.style.backgroundColor = "rgba(94, 140, 49, 0.5)";
			else if (tar.group == "shen") namebg.style.backgroundColor = "rgba(248, 213, 104, 0.5)";
			else if (tar.group == "jin" || tar.group == "ye" || tar.group == "western") namebg.style.backgroundColor = "rgba(147, 112, 219, 0.5)";
			else namebg.style.backgroundColor = "rgba(210, 206, 133, 0.5)";
			var name = document.createElement("span");
			name.classList.add("name");
			if (get.mode() == "guozhan") name.innerHTML = tar != game.me && tar.isUnseen(0) ? "未知将" : get.translation(tar.name1);
			else name.innerHTML = get.translation(tar.name);
			namebg.appendChild(name);
			if (get.mode() == "guozhan") {
				var gzchar = ui.create.div(".char", headbg);
				gzchar.classList.add("guozhan");
				if (tar == game.me) gzchar.style.backgroundImage = tar.node.avatar2.style.backgroundImage;
				else gzchar.style.backgroundImage = tar.isUnseen(1) ? "linear-gradient(0deg, #000000, #000000)" : tar.node.avatar2.style.backgroundImage;
				var gzchar_biaoji = ui.create.div(".char_biaoji", gzchar);
				gzchar_biaoji.innerHTML = "副";
				var gznamebg = ui.create.div(".namebg", gzchar);
				if (game.dead.includes(tar)) gzchar.style.filter = "grayscale(100%)";
				if (game.dead.includes(tar)) gznamebg.style.filter = "grayscale(0%)";
				if (tar.group == "wei") gznamebg.style.backgroundColor = "rgba(46, 88, 148, 0.5)";
				else if (tar.group == "shu") gznamebg.style.backgroundColor = "rgba(133, 1, 1, 0.5)";
				else if (tar.group == "wu") gznamebg.style.backgroundColor = "rgba(94, 140, 49, 0.5)";
				else if (tar.group == "shen") gznamebg.style.backgroundColor = "rgba(248, 213, 104, 0.5)";
				else if (tar.group == "jin" || tar.group == "ye" || tar.group == "western") gznamebg.style.backgroundColor = "rgba(147, 112, 219, 0.5)";
				else gznamebg.style.backgroundColor = "rgba(210, 206, 133, 0.5)";
				var gzname = document.createElement("span");
				gzname.classList.add("name");
				gzname.innerHTML = tar != game.me && tar.isUnseen(1) ? "未知将" : get.translation(tar.name2);
				gznamebg.appendChild(gzname);
				var seatNum = ui.create.div(".seat_num", headbg);
			}
			var headbg_selected = ui.create.div(".headbg_selected", headbg);
			if (get.mode() == "guozhan") headbg_selected.classList.add("guozhan");
			headbg_selected.addEventListener("click", function () {
				event.stopPropagation();

				var selected = this.parentNode.querySelector(".light");
				if (selected) {
					selected.classList.remove("light");
					click.remove(selected);
					event.link = this;
				}
				if (selected == this) {
					applySidebarDisplay(null);
				} else {
					if (click[0]) {
						click[0].classList.remove("light");
						click.remove(click[0]);
						event.link = null;
					}
					click.add(this);
					this.classList.add("light");
					event.link = this;
					var seat = Number(this.parentNode.getAttribute("data-seat-num"));
					var targets = game.players.concat(game.dead).filter(function (current) {
						return current.getSeatNum() == seat;
					});
					if (targets.length) {
						var current = targets[0];
						var names = [current.name, current.name1, current.name2];
						names = [...new Set(names)];
						names = names.map(name => get.translation(name)).filter(name => name.length > 0);
						applySidebarDisplay(names);
					}
				}
			});
			var identity = ui.create.div(".identity", headbg);
			if (get.mode() == "guozhan") identity.classList.add("guozhan");
			for (var element of tar.childNodes) {
				if (element.classList.contains("identity")) {
					if (["identity", "guozhan"].includes(get.mode())) {
						if (element.classList.contains("guessing")) identity.classList.add("guessing");
					}
					if (get.mode() == "guozhan") {
						var group_dict = {
							unknown: "unknown",
							wei: "cnty0",
							shu: "cnty1",
							wu: "cnty2",
							qun: "cnty3",
							jin: "cnty4",
							ye: "cnty5",
							key: "cnty6",
						};
						var group = tar.group;
						if (tar == game.me) {
							group = tar.trueIdentity ? tar.trueIdentity : lib.character[tar.name1][1];
						}
						if (group in group_dict) identity.setBackgroundImage(`extension/星之梦/image/pause/game_hist_gz_${group_dict[group]}.png`);
						else identity.setBackgroundImage(`extension/星之梦/image/pause/game_hist_gz_${group_dict["unknown"]}.png`);
					} else {
						xzmApplyRecordIdentity(identity, element);
					}
					break;
				}
			}
			if (["identity", "guozhan"].includes(get.mode())) {
				identity.addEventListener(lib.config.touchscreen ? "touchend" : "click", ui.click.pauseClick);
			}
		}
		if (columnbox.childNodes.length) {
			var firstIdentity = columnbox.querySelector(".identity");
			var overX = 0;
			var overY = 0;
			if (firstIdentity) {
				var contentRect = columnbox.getBoundingClientRect();
				var identityRect = firstIdentity.getBoundingClientRect();
				overX = Math.max(0, Math.ceil(contentRect.left - identityRect.left) + 1);
				overY = Math.max(0, Math.ceil(contentRect.top - identityRect.top) + 1);
			}
			var isGuozhanList = columnbox.classList.contains("guozhan");
			var avatarTopOffset = parseFloat(window.getComputedStyle(node).getPropertyValue("--avatarTopOffset")) || 0;
			var topPercent = ((isGuozhanList ? 1.8 : 2.7) + avatarTopOffset).toFixed(1) + "%";
			var leftPercent = isGuozhanList ? "16.8%" : "29.2%";
			columnbox.style.overflowY = "auto";
			columnbox.style.overflowX = "hidden";
			if (overX > 0) {
				columnbox.style.paddingLeft = overX + "px";
				columnbox.style.setProperty("left", "calc(" + leftPercent + " - " + overX + "px)", "important");
			}
			if (overY > 0) {
				columnbox.style.paddingTop = overY + "px";
				columnbox.style.setProperty("top", "calc(" + topPercent + " - " + overY + "px)", "important");
			}
			columnbox.style.height = "calc(100% - " + topPercent + " - 1%)";
			xzmFitAvatarColumn(columnbox);
		}
		historybg.appendChild(ui.sidebar);
		if (ui.sidebar.children.length) {
			var logNodes = Array.prototype.slice.call(ui.sidebar.children);
			for (var m = 0; m < logNodes.length; m++) {
				var sepText = logNodes[m].textContent.trim();
				if (!sepText) logNodes[m].classList.add("recg-sep");
			}
			applySidebarDisplay(null);
		}
		ui.historybar.classList.add("paused");
		ui.arena.classList.add("paused");
		ui.window.classList.add("touchinfohidden");
		ui.time.hide();
		if (game.onpause) {
			game.onpause();
		}
		if (ui.sidebar.childNodes.length && ui.sidebar.scrollHeight > ui.sidebar.offsetHeight) {
			ui.sidebar.scrollTop = ui.sidebar.scrollHeight - ui.sidebar.clientHeight;
		}
		function getConfig(ext, id, def) {
			var str = ["extension", ext, id].join("_");
			var val = lib.config[str];
			return typeof val !== "undefined" || val ? val : def;
		}
		var scrollbar = ui.create.div(".scrollbar", node);
		var scrollbarOffset = (getConfig("星之梦", "pausescrollsize", 22) - 22).toFixed(1);
		scrollbar.style.left = `calc(34.7% + var(--pauseboxw, 42%) - 3% - ${scrollbarOffset}%)`;
		scrollbar.style.right = "auto";
		var scrollbutton = ui.create.div(".scrollbutton", scrollbar);
		scrollbutton.classList.add("bottom");
		ui.sidebar.scrollTop = ui.sidebar.scrollHeight - ui.sidebar.clientHeight;
		const scrollbarHeight = scrollbar.clientHeight;
		ui.sidebar.addEventListener("scroll", function () {
			const scrollHeight = ui.sidebar.scrollHeight;
			const clientHeight = ui.sidebar.clientHeight;
			const scrollTop = ui.sidebar.scrollTop;
			const buttonHeight = (scrollbarHeight * clientHeight) / scrollHeight;
			scrollbutton.style.height = `${Math.max(2, buttonHeight).toFixed(1)}px`;
			const buttonPos = (scrollbarHeight - scrollbutton.clientHeight) * (scrollTop / (scrollHeight - clientHeight));
			scrollbutton.style.top = `${buttonPos}px`;
		});
	};
}
// game.log 会被序列化后在别处（联机客机 / 重新编译）执行，函数体里不能引用模块作用域的变量，
// 所以配置项一律现读 lib.config，不要在外面提成 const
game.log = function () {
	let str = "",
		str2 = "",
		logvid = null;
	const color = /* @__PURE__ */ new Map([
		["r", "fire"],
		["y", "yellow"],
		["g", "green"],
		["b", "blue"],
	]);
	Array.from(arguments).forEach(value => {
		const itemtype = get.itemtype(value);
		if (itemtype == "player" || itemtype == "players") {
			str += `<span class="bluetext">${get.translation(value)}</span>`;
			str2 += get.translation(value);
		} else if (itemtype == "cards" || itemtype == "card" || (typeof value == "object" && value && value.name)) {
			str += `<span class="yellowtext">${get.translation(value)}</span>`;
			str2 += get.translation(value);
		} else if (typeof value == "object") {
			if (value) {
				if (value.parentNode == ui.historybar) {
					logvid = value.logvid;
				} else {
					str += get.translation(value);
					str2 += get.translation(value);
				}
			}
		} else if (typeof value == "string") {
			if (value[0] == "【" && value[value.length - 1] == "】") {
				str += `<span class="greentext">${get.translation(value)}</span>`;
				str2 += get.translation(value);
			} else if (value[0] == "#") {
				str += `<span class="${color.get(value[1]) || ""}text">${get.translation(value.slice(2))}</span>`;
				str2 += get.translation(value.slice(2));
			} else {
				str += get.translation(value);
				str2 += get.translation(value);
			}
		} else {
			str += value;
			str2 += value;
		}
	});
	const node = ui.create.div();
	node.innerHTML = lib.config.log_highlight ? str : str2;
	ui.sidebar.appendChild(node);
	game.addVideo("log", null, lib.config.log_highlight ? str : str2);
	game.broadcast((str, str2) => game.log(lib.config.log_highlight ? str : str2), str, str2);
	if (!_status.video && !game.online) {
		if (logvid) {
			game.logv(logvid, `<div class="text center">${lib.config.log_highlight ? str : str2}</div>`);
		} else {
			logvid = _status.event.getLogv();
		}
	}
	if (lib.config.extension_星之梦_conciselog) {
		const currentEvent = _status.event;
		if (!currentEvent?.skill && !/^(.+?)进行(.+?)判定，亮出的判定牌为(.+)$/.test(str)) return;
		if (currentEvent?.name === "useCard") return;
		if (currentEvent?.skill === "_recasting") return;
	}
	if (lib.config.show_log == "off" || game.chess) {
		return;
	}
	const nodeentry = node.cloneNode(true);
	ui.arenalog.insertBefore(nodeentry, ui.arenalog.firstChild);
	if (!lib.config.clear_log) {
		while (ui.arenalog.childNodes.length && ui.arenalog.scrollHeight > ui.arenalog.offsetHeight) {
			ui.arenalog.lastChild.remove();
		}
	}
	if (!lib.config.low_performance) {
		nodeentry.style.transition = "all 0s";
		nodeentry.style.marginBottom = `-${nodeentry.offsetHeight}px`;
		ui.refresh(nodeentry);
		nodeentry.style.transition = "";
		nodeentry.style.marginBottom = "";
	}
	if (!lib.config.clear_log) {
		return;
	}
	nodeentry.timeout = setTimeout(() => nodeentry.delete(), 1e3);
	Array.from(ui.arenalog.childNodes).forEach(value => {
		if (!value.timeout) {
			value.remove();
		}
	});
};
