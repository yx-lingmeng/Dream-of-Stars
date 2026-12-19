import { lib, game, ui, get, ai, _status } from "noname";
const lmCharacter = {
	//技能
	skill: {
		//OL专属
		//魔孙权
		old_oltianen: {
			audio: "oltianen",
			forced: true,
			trigger: {
				player: "useCardToPlayered",
			},
			filter(event, player) {
				return event.targets.length === 1;
			},
			logTarget: "target",
			async content(event, trigger, player) {
				const {
					targets: [target],
				} = event;
				const playerChoice = player.getStorage("olquanyu", new Map([])).get(player)?.[1];
				const targetChoice = player.getStorage("olquanyu", new Map([])).get(target)?.[1];

				if (playerChoice !== targetChoice) {
					await target.randomDiscard().set("discarder", player);
					const next = game.createEvent("olquanyu");
					next.player = player;
					next.targets = [target];
					next._trigger = trigger;
					next.setContent(lib.skill.olquanyu.content);
					await next;
				} else {
					if (target != player) {
						player.tempBanSkill(event.name);
					}
					const card = get.cardPile2("sha");
					if (card) {
						player.addSkill("old_oltianen_effect");
						const next = player.gain(card, "gain2");
						next.gaintag.add("old_oltianen");
						await next;
					} else {
						player.chat("我的王之力啊！");
					}
				}
			},
			subSkill: {
				effect: {
					charlotte: true,
					mod: {
						ignoredHandcard(card, player) {
							if (card.hasGaintag("old_oltianen")) {
								return true;
							}
						},
						cardDiscardable(card, player, name) {
							if (name == "phaseDiscard" && card.hasGaintag("old_oltianen")) {
								return false;
							}
						},
					},
				},
			},
			ai: {
				combo: "olquanyu",
			},
		},
		old_olqiangang: {
			audio: "olqiangang",
			enable: "phaseUse",
			filter(event, player) {
				return !player.hasSkill("olrumo", null, false, false) && player.hasSkill("old_oltianen", null, false, false);
			},
			skillAnimation: true,
			animationColor: "wood",
			manualConfirm: true,
			async content(event, trigger, player) {
				player.addSkill("olrumo");
				await player.removeSkills("old_oltianen");
				player.addSkill(`${event.name}_effect`);
			},
			ai: {
				combo: "olquanyu",
				order(item, player) {
					return get.order({ name: "sha" }, player) + 0.1;
				},
				result: {
					player(player) {
						const playerChoice = (player.getStorage("olquanyu", new Map([])).get(player) ?? [[], undefined])[1];
						return player.countCards("hs", card => {
							if (card.name !== "sha" || !player.hasUseTarget(card)) return false;
							return game.hasPlayer(target => {
								if (!player.canUse(card, target) || get.effect(target, card, player, player) < 0) return false;
								const targetChoices = (player.getStorage("olquanyu", new Map([])).get(target) ?? [[], undefined])[0];
								return [playerChoice, ...targetChoices].unique().length > 3;
							});
						});
					},
				},
			},
			derivation: "olrumo",
			subSkill: {
				effect: {
					charlotte: true,
					init(player) {
						for (const target of game.filterPlayer()) {
							if (target === player) continue;
							const choices = (player.getStorage("olquanyu", new Map([])).get(target) ?? [[], undefined])[0];
							if (!choices.length) continue;
							const func = (player, target, choices) => {
								for (const i of choices) target.addTip(i, lib.skill[i].description, false, { width: "fit-content" }, true);
							};
							if (player === game.me) func(player, target, choices);
							else if (player.isOnline2()) player.send(func, player, target, choices);
							if (target === game.me) func(player, target, choices);
							else if (target.isOnline2()) target.send(func, player, target, choices);
						}
					},
					onChooseToUse(event) {
						event.targetprompt2.add(target => {
							const player = get.player(),
								card = get.card();
							if (!card || card.name !== "sha" || !target.classList.contains("selectable")) return false;
							const choices = (player.getStorage("olquanyu", new Map([])).get(target) ?? [[], undefined])[0];
							if (choices.length) return `<span class='bluetext'>${choices.map(i => lib.skill[i].intro.name[0]).join("")}</span>`;
						});
					},
					audio: "olqiangang",
					trigger: { player: "useCardToPlayer" },
					filter(event, player) {
						if (event.card.name !== "sha" || !event.isFirstTarget || event.targets.length > 1) return false;
						const storage = player.getStorage("olquanyu", new Map([])).get(event.target);
						return storage?.[0]?.some(choice => {
							const filter = lib.skill[choice]?.filter;
							return filter ? filter(event, player) : true;
						});
					},
					forced: true,
					logTarget: "target",
					async content(event, trigger, player) {
						const storage = player.getStorage("olquanyu", new Map([])).get(trigger.target);
						for (const choice of storage?.[0] || []) {
							const filter = lib.skill[choice]?.filter;
							if (filter ? filter(trigger, player) : true) await lib.skill[choice].contentx(trigger, player);
						}
					},
					mod: {
						cardUsableTarget(card, player, target) {
							const storage = player.getStorage("olquanyu", new Map([])).get(target) ?? [[], undefined];
							if (storage[1] === "olquanyu_liuxing" && card.name === "sha" && ![...ui.selected.targets].remove(target).length) return true;
						},
					},
					ai: {
						unequip_ai: true,
						skillTagFilter(player, tag, arg) {
							if (!arg?.card || !arg.target || arg.card.name !== "sha" || !![...ui.selected.targets].remove(arg.target).length) return false;
							const storage = player.getStorage("olquanyu", new Map([])).get(arg.target) ?? [[], undefined];
							return storage[1] === "olquanyu_bixie";
						},
					},
				},
			},
		},

		//OL谋张让
		old_olsblucun: {
			audio: "olsblucun",
			enable: "chooseToUse",
			filter(event, player) {
				return get
					.inpileVCardList(info => {
						const name = info[2];
						if (!["basic", "trick"].includes(get.type(name))) {
							return false;
						}
						return !player.getStorage("old_olsblucun_used").includes(name);
					})
					.some(card =>
						event.filterCard(
							new lib.element.VCard({
								name: card[2],
								nature: card[3],
								isCard: true,
							}),
							player,
							event
						)
					);
			},
			usable: 1,
			chooseButton: {
				dialog(event, player) {
					return ui.create.dialog("赂存", [get.inpileVCardList(info => ["basic", "trick"].includes(get.type(info[2]))), "vcard"]);
				},
				filter(button, player) {
					const event = get.event().getParent();
					if (player.getStorage("old_olsblucun_used").includes(button.link[2])) {
						return false;
					}
					return event.filterCard(
						new lib.element.VCard({
							name: button.link[2],
							nature: button.link[3],
							isCard: true,
						}),
						player,
						event
					);
				},
				check(button) {
					const event = get.event().getParent();
					if (event.type !== "phase") {
						return 1;
					}
					return get.player().getUseValue(
						new lib.element.VCard({
							name: button.link[2],
							nature: button.link[3],
							isCard: true,
						})
					);
				},
				prompt(links) {
					return '###赂存###<div class="text center">视为使用' + (get.translation(links[0][3]) || "") + "【" + get.translation(links[0][2]) + "】</div>";
				},
				backup(links) {
					return {
						audio: "olsblucun",
						filterCard: () => false,
						selectCard: -1,
						popname: true,
						log: false,
						viewAs: { name: links[0][2], nature: links[0][3], isCard: true },
						async precontent(event, trigger, player) {
							player.logSkill("old_olsblucun");
							const skin = "ol_sb_zhangrang",
								name = "old_ol_sb_zhangrang";
							const key = ["name", "name2"].find(i => player[i] == name);
							if (key) {
								player.changeSkin({ characterName: name }, player.skin[key] == `${skin}_shadow` ? skin : `${skin}_shadow`);
							}
							player.addTempSkill("old_olsblucun_used", "roundStart");
							player.markAuto("old_olsblucun_used", [event.result.card.name]);
							player.addTempSkill("old_olsblucun_effect");
						},
					};
				},
			},
			hiddenCard(player, name) {
				if ((player.getStat("skill")?.old_olsblucun ?? 0) > 0) {
					return false;
				}
				return ["basic", "trick"].includes(get.type(name)) && !player.getStorage("old_olsblucun_used").includes(name);
			},
			marktext: "赂",
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				const cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile(cards);
				}
			},
			ai: {
				fireAttack: true,
				respondSha: true,
				respondShan: true,
				skillTagFilter(player, tag, arg) {
					if (arg === "respond") {
						return false;
					}
					return (() => {
						switch (tag) {
							case "fireAttack":
								return ["sha", "huogong"];
							default:
								return [tag.slice("respond".length).toLowerCase()];
						}
					})().some(name => get.info("old_olsblucun").hiddenCard(player, name));
				},
				order(item, player) {
					if (player && _status.event.type === "phase") {
						let max = 0,
							names = get.inpileVCardList(info => {
								const name = info[2];
								if (!["basic", "trick"].includes(get.type(name))) {
									return false;
								}
								return !player.getStorage("old_olsblucun_used").includes(name);
							});
						names = names.map(
							namex =>
								new lib.element.VCard({
									name: namex[2],
									nature: namex[3],
								})
						);
						names.forEach(card => {
							if (player.getUseValue(card) > 0) {
								let temp = get.order(card);
								if (temp > max) {
									max = temp;
								}
							}
						});
						return max + (max > 0 ? 0.2 : 0);
					}
					return 10;
				},
				result: {
					player(player) {
						if (_status.event.dying) {
							return get.attitude(player, _status.event.dying);
						}
						return 1;
					},
				},
			},
			subSkill: {
				backup: {},
				used: {
					charlotte: true,
					onremove: true,
					intro: { content: "本轮已使用牌名：$" },
				},
				effect: {
					audio: "olsblucun",
					charlotte: true,
					trigger: {
						player: "useCardAfter",
						global: "phaseEnd",
					},
					filter(event, player) {
						if (event.name === "useCard") {
							return event.skill === "old_olsblucun_backup" && _status.currentPhase?.countCards("h") > 0;
						}
						return true;
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						const skin = "ol_sb_zhangrang",
							name = "old_ol_sb_zhangrang";
						if (trigger.name === "useCard") {
							const target = _status.currentPhase;
							player.line(target);
							const { cards } = await target.chooseCard("赂存：将一张手牌置于" + get.translation(player) + "的武将牌", "h", true).forResult();
							if (cards?.length) {
								player.logSkill(event.name);
								player.changeSkin({ characterName: name }, `${skin}_shadow`);
								const next = player.addToExpansion(cards, target, "give");
								next.gaintag.add("old_olsblucun");
								await next;
							}
						} else {
							if (player.getExpansions("old_olsblucun").length) {
								player.logSkill(event.name);
								player.changeSkin({ characterName: name }, `${skin}_shadow`);
								const names = player
									.getHistory("useCard", evt => evt.skill === "old_olsblucun_backup")
									.map(evt => evt.card.name)
									.unique();
								let prompt = "赂存：将一张“赂”置入弃牌堆并摸一张牌";
								if (names.length) {
									prompt = "###" + prompt;
									prompt += '###<div class="text center">若你移去了' + get.translation(names) + "，则额外摸一张牌</div>";
								}
								const { links: cards } = await player
									.chooseButton([prompt, player.getExpansions("old_olsblucun")], true)
									.set("names", names)
									.set("ai", button => {
										return Math.random() + (get.event().names.includes(get.name(button.link, false)) ? 2 : 1);
									})
									.forResult();
								if (cards?.length) {
									await player.loseToDiscardpile(cards);
									await player.draw(1 + cards.some(card => names.includes(get.name(card, false))));
								}
							}
							player.changeSkin({ characterName: name }, skin);
						}
					},
				},
			},
		},
		old_olsbtuisheng: {
			limited: true,
			audio: "olsbtuisheng",
			trigger: { player: ["phaseZhunbeiBegin", "dying"] },
			filter(event, player) {
				return player.getStorage("old_olsblucun_used").length > 0;
			},
			check(event, player) {
				if (event.name === "dying") {
					return true;
				}
				return player.isDamaged() && player.getExpansions("old_olsblucun").length >= 5;
			},
			skillAnimation: true,
			animationColor: "water",
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				player.removeSkill("old_olsblucun_used");
				const goon1 = player.countCards("h") > 0;
				const goon2 = _status.currentPhase?.isIn() && player.getExpansions("old_olsblucun").length;
				if (goon1 || goon2) {
					let result;
					if (!goon1) {
						result = { index: 1 };
					} else if (!goon2) {
						result = { index: 0 };
					} else {
						const str = get.translation(_status.currentPhase);
						result = await player
							.chooseControl()
							.set("choiceList", ["将所有手牌置于武将牌上，称为“赂”", "令" + str + "获得你的所有“赂”，你回复1点体力"])
							.set("prompt", "蜕生：请选择一项执行并回复1点体力")
							.set("ai", () => {
								const player = get.player(),
									target = _status.currentPhase,
									cards = player.getExpansions("old_olsblucun");
								return cards.reduce((sum, card) => {
									return sum + get.value(card, target);
								}, 0) *
									Math.sign(get.attitude(player, target)) >
									0
									? 1
									: 0;
							})
							.forResult();
					}
					if (result.index === 0) {
						const next = player.addToExpansion(player.getCards("h"), player, "give");
						next.gaintag.add("old_olsblucun");
						await next;
					} else {
						await player.give(player.getExpansions("old_olsblucun"), _status.currentPhase);
						await player.recover();
					}
					await player.recover();
				}
			},
			ai: { combo: "old_olsblucun" },
		},

		//OL谋卢植
		old_olsibing: {
			audio: "olsibing",
			trigger: {
				player: "useCardToPlayer",
				global: "useCardAfter",
			},
			filter(event, player, name) {
				if (name == "useCardToPlayer") {
					return get.is.damageCard(event.card) && event.targets.length == 1 && player.countDiscardableCards(player, "he", card => get.color(card, player) == "red");
				}
				return get.is.damageCard(event.card) && event.targets?.includes(player) && !player.hasHistory("damage", evt => evt.getParent("useCard") == event) && player.countDiscardableCards(player, "he", card => get.color(card, player) == "black") && player.hasUseTarget({ name: "sha", isCard: true }, false, false);
			},
			async cost(event, trigger, player) {
				const name = event.triggername;
				if (name == "useCardToPlayer") {
					event.result = await player
						.chooseToDiscard(`###${get.prompt(event.skill, trigger.target)}###弃置任意张红色牌并令其弃置等量红色手牌，否则不能响应该牌`, [1, Infinity], "he", "chooseonly", (card, player) => get.color(card, player) == "red", "allowChooseAll")
						.set("ai", card => {
							const player = get.player(),
								target = get.event().getTrigger().target,
								cardx = get.event().getTrigger().card;
							if (get.effect(target, cardx, player, player) < 0 || cardx.name == "huogong") {
								return 0;
							}
							if (ui.selected.cards?.length == target.countCards("h", { color: "red" })) {
								return 0;
							}
							return 7 - get.value(card);
						})
						.forResult();
					if (event.result.bool) {
						event.result.targets = [trigger.target];
					}
				} else {
					event.result = await player
						.chooseToDiscard(`###${get.prompt(event.skill)}###弃置一张黑色牌并视为使用一张【杀】`, "he", "chooseonly", (card, player) => get.color(card, player) == "black")
						.set("ai", card => {
							if (!get.player().hasValueTarget({ name: "sha", isCard: true }, false, false)) {
								return 0;
							}
							return 6 - get.value(card);
						})
						.forResult();
				}
			},
			async content(event, trigger, player) {
				const cards = event.cards,
					name = event.triggername;
				await player.discard(cards);
				if (name == "useCardToPlayer") {
					const target = trigger.target;
					const result = await target
						.chooseToDiscard(`司兵：请弃置${cards.length}张红色手牌，或取消令你不可响应${get.translation(trigger.card)}`, cards.length, card => {
							return get.color(card, get.player()) == "red";
						})
						.set("ai", card => {
							const trigger = get.event().getTrigger(),
								player = get.player();
							if (get.event().num > 2 || !player.canRespond(trigger) || trigger.card.name == "huogong") {
								return 0;
							}
							if (player.canRespond(trigger, card)) {
								return 6 - get.value(card);
							}
							return 7 - get.value(card);
						})
						.set("num", cards.length)
						.forResult();
					if (result?.bool === false) {
						trigger.getParent().directHit.add(target);
						target.popup("不可响应");
						game.log(target, "不可响应", trigger.card);
					}
				} else {
					const card = get.autoViewAs({ name: "sha", isCard: true });
					await player.chooseUseTarget(card, true, false, "nodistance");
				}
			},
		},
		old_olliance: {
			audio: "olliance",
			trigger: {
				player: "loseAfter",
				global: ["loseAsyncAfter", "equipAfter", "addToExpansionAfter", "gainAfter", "addJudgeAfter"],
			},
			usable: 1,
			filter(event, player) {
				const bool1 = event.getg && event.getg(player)?.length,
					bool2 = event.getl && event.getl(player)?.hs?.length;
				return (bool1 || bool2) && player.isMinHandcard() && player.countCards("h") < player.maxHp;
			},
			check(event, player) {
				return player.countCards("h") < player.maxHp;
			},
			async content(event, trigger, player) {
				await player.drawTo(player.maxHp);
				player.addTempSkill(event.name + "_damage");
				player.addMark(event.name + "_damage", 1, false);
			},
			subSkill: {
				damage: {
					audio: "olliance",
					charlotte: true,
					forced: true,
					forceDie: true,
					onremove: true,
					trigger: { global: "damageBegin1" },
					content() {
						trigger.num += player.countMark(event.name);
						player.removeSkill(event.name);
					},
					mark: true,
					intro: {
						content: "本回合下一次有角色造成的伤害+#",
					},
				},
			},
		},

		//OL谋邓艾
		old_olsbjiewan: {
			audio: "olsbjiewan",
			trigger: { global: ["phaseZhunbeiBegin", "phaseJieshuBegin"] },
			filter(event, player) {
				const num1 = player.maxHp,
					num2 = player.countExpansions("olsbjigu");
				if (event.name == "phaseZhunbei") {
					if (!num1 && num2 < 1) {
						return false;
					}
					return player.countCards("hs", card => player.hasUseTarget(get.autoViewAs({ name: "shunshou", storage: { old_olsbjiewan: true } }, [card]), false, false));
				}
				return player.countCards("h") == num2 && !player.isMaxMaxHp(true);
			},
			async cost(event, trigger, player) {
				if (trigger.name == "phaseJieshu") {
					event.result = {
						bool: true,
					};
				} else {
					const next = player.chooseButton([
						"解腕：是否选择一项执行？",
						[
							[
								["lose", "减少1点体力上限"],
								["discard", "移去两张“谷”"],
							],
							"textbutton",
						],
					]);
					next.set("filterButton", button => {
						const { link } = button,
							player = get.player();
						return (link == "lose" && player.maxHp > 0) || (link == "discard" && player.countExpansions("olsbjigu") > 1);
					});
					next.set("ai", button => {
						const { link } = button,
							player = get.player();
						if (player.getUseValue({ name: "shunshou" } <= 0)) {
							return 0;
						}
						let num1 = player.maxHp,
							num2 = player.countExpansions("olsbjigu"),
							num3 = player.countCards("h");
						if (num3 == num2 - 1 && link == "discard") {
							return 3;
						}
						if (
							(num3 == num2 + 1 || player.maxHp > 3) &&
							(player.isDamaged() || event.getRand() < 0.5) &&
							!game.hasPlayer(current => {
								if (player == current) {
									return false;
								}
								return current.maxHp <= num1 - 1 && num1 - 1 < 3;
							}) &&
							link == "lose"
						) {
							return 2;
						}
						return 0;
					});
					const { bool, links } = await next.forResult();
					event.result = {
						bool: bool,
						cost_data: links,
					};
				}
			},
			async content(event, trigger, player) {
				if (trigger.name == "phaseJieshu") {
					await player.gainMaxHp();
				} else {
					const { cost_data: links } = event;
					if (links.includes("lose")) {
						await player.loseMaxHp();
					} else {
						const result = await player
							.chooseButton([`解腕：移去两张“谷”`, player.getExpansions("olsbjigu")], 2, true)
							.set("ai", button => 6 - get.value(button.link))
							.set("direct", true)
							.forResult();
						if (result?.links?.length) {
							await player.loseToDiscardpile(result.links);
						}
					}
					if (!player.countCards("hs", card => player.hasUseTarget(get.autoViewAs({ name: "shunshou", storage: { old_olsbjiewan: true } }, [card]), void 0, false))) {
						return;
					}
					const next = player.chooseToUse();
					next.set("openskilldialog", `###${get.prompt(event.name)}###将一张手牌当无距离限制的【顺手牵羊】使用`);
					next.set("norestore", true);
					next.set("_backupevent", `${event.name}_backup`);
					next.set("forced", true);
					next.set("custom", {
						add: {},
						replace: { window() {} },
					});
					next.set("targetRequired", true);
					next.set("complexSelect", true);
					next.backup(`${event.name}_backup`);
					await next;
				}
			},
			locked: false,
			mod: {
				targetInRange(card, player, target) {
					if (card?.storage?.old_olsbjiewan) {
						return true;
					}
				},
			},
			subSkill: {
				backup: {
					audio: "olsbjiewan",
					filterCard(card) {
						return get.itemtype(card) == "card";
					},
					viewAs: {
						name: "shunshou",
						storage: {
							old_olsbjiewan: true,
						},
					},
					position: "hs",
					ai1(card) {
						const player = get.player();
						if (player.hasSkill("olsbjigu") && get.suit(card) != "heart") {
							return 10;
						}
						return 6 - get.value(card);
					},
				},
			},
		},

		//OL谋邓艾废案
		oldx_olsbjiewan: {
			audio: "olsbjiewan",
			enable: "phaseUse",
			usable: 1,
			async content(event, trigger, player) {
				await player.loseMaxHp();
				var card = get.cardPile(function (card) {
					var type = get.type(card, false);
					if (type != "trick") return false;
					return get.tag(card, "damage") > 0;
				});
				if (card) await player.gain(card, "gain2");
				var result = await player
					.chooseCard("h", true, "解腕：请选择一张伤害类手牌，令此牌本回合造成伤害+1", function (card, player) {
						var type = get.type(card, false);
						if (type != "basic" && type != "trick") return false;
						return get.tag(card, "damage") > 0;
					})
					.set("ai", card => 6 - get.value(card))
					.forResult();

				if (result.bool) {
					player.addGaintag(result.cards, "oldx_olsbjiewan");
					player.addTempSkill("oldx_olsbjiewan_damage");
					player.addTempSkill("oldx_olsbjiewan_2");
				}
			},
			subSkill: {
				damage: {
					audio: "olsbjiewan",
					trigger: { player: "useCard" },
					forced: true,
					charlotte: true,
					filter(event, player) {
						return player.hasHistory("lose", evt => {
							if (evt.getParent() !== event) return false;
							return Object.values(evt.gaintag_map).some(tags => tags.includes("oldx_olsbjiewan"));
						});
					},
					content() {
						game.countPlayer(function (current) {
							current.addTempSkill("oldx_olsbjiewan_1");
						});
					},
				},
				1: {
					audio: "olsbjiewan",
					trigger: {
						player: "damageBegin4",
					},
					forced: true,
					charlotte: true,
					logTarget: "player",
					content() {
						trigger.num++;
						player.removeSkill("oldx_olsbjiewan_1");
					},
				},
				2: {
					trigger: {
						player: "useCardAfter",
					},
					forced: true,
					silent: true,
					popup: false,
					charlotte: true,
					filter(event, player) {
						return event.notLink();
					},
					content() {
						game.countPlayer(function (current) {
							current.removeSkill("oldx_olsbjiewan_1");
						});
					},
				},
			},
		},
		old_olsbpixian: {
			audio: "sbpixian",
			trigger: {
				player: "phaseUseEnd",
			},
			filter(event, player) {
				return !player.isMaxHp();
			},
			forced: true,
			async content(event, trigger, player) {
				var list = ["回复1点体力", "增加1点体力上限"];
				var result = await player
					.chooseControl(list, true)
					.set("ai", function () {
						if (player.hp < player.maxHp) return "回复1点体力";
						return "增加1点体力上限";
					})
					.forResult();

				if (result.control == "回复1点体力") {
					await player.recover();
				} else if (result.control == "增加1点体力上限") {
					await player.gainMaxHp();
				}
			},
		},

		// 谋董卓
		old_olguanbian: {
			audio: "olguanbian",
			trigger: {
				global: ["phaseBefore", "roundStart"],
				player: ["enterGame", "olxiongniAfter", "old_olfengshangAfter"],
			},
			filter(event, player, name) {
				if (name == "roundStart") return game.roundNumber == 2;
				return event.name != "phase" || game.phaseNumber == 0;
			},
			forced: true,
			async content(event, trigger, player) {
				if (event.triggername == "roundStart" || ["olxiongni", "old_olfengshang"].includes(trigger.name)) await player.removeSkills(event.name);
				else player.addMark(event.name, game.players.length + game.dead.length, false);
			},
			mod: {
				maxHandcard(player, num) {
					return num + player.countMark("old_olguanbian");
				},
				globalFrom(from, to, current) {
					return current + from.countMark("old_olguanbian");
				},
				globalTo(from, to, current) {
					return current + to.countMark("old_olguanbian");
				},
			},
			intro: {
				content: "<li>手牌上限+#<br><li>计算与其他角色的距离+#<br><li>其他角色计算与你的距离+#",
			},
		},
		old_olfengshang: {
			audio: "olfengshang",
			getCards() {
				const cards = [];
				game.checkGlobalHistory("cardMove", evt => {
					if (evt.name != "cardsDiscard" && (evt.name != "lose" || evt.position != ui.discardPile)) return;
					cards.addArray(evt.cards.filterInD("d"));
				});
				return cards;
			},
			enable: "phaseUse",
			trigger: {
				global: "dying",
			},
			filter(event, player) {
				const cards = event.name == "chooseToUse" ? event.old_olfengshang_cards || [] : get.info("old_olfengshang").getCards();
				if (!lib.suit.some(suit => cards.filter(card => get.suit(card) == suit).length > 1)) return false;
				return event.name != "chooseToUse" || !player.hasSkill("old_olfengshang_used", null, null, false);
			},
			onChooseToUse(event) {
				if (!game.online && !event.old_olfengshang_cards) {
					event.set("old_olfengshang_cards", get.info("old_olfengshang").getCards());
				}
			},
			async content(event, trigger, player) {
				if (!trigger) player.addTempSkill(event.name + "_used", "phaseUseAfter");
				if (_status.connectMode) game.broadcastAll(() => (_status.noclearcountdown = true));
				player.changeSkin({ characterName: "old_ol_sb_dongzhuo" }, "ol_sb_dongzhuo_shadow2");
				const given_map = {};
				event.given_map = given_map;
				const cards = !trigger ? event.getParent(2).old_olfengshang_cards : get.info(event.name).getCards();
				let result;
				while (Object.keys(given_map).length < 2 && cards.length) {
					if (cards.length > 1) {
						result = await player
							.chooseCardButton("封赏：请选择要分配的牌", cards, true)
							.set("filterButton", button => {
								const { link } = button,
									map = get.event().getParent().given_map;
								if (!Object.values(map).flat().length) return get.event().cards.filter(card => get.suit(card) == get.suit(link)).length > 1;
								return get.suit(link) == get.suit(Object.values(map).flat()[0]);
							})
							.set("ai", button => {
								return get.buttonValue(button);
							})
							.set("cards", cards)
							.forResult();
					} else if (cards.length === 1) result = { bool: true, links: cards.slice(0) };
					else return;
					if (!result.bool) return;
					const toGive = result.links;
					result = await player
						.chooseTarget("选择获得" + get.translation(toGive) + "的角色", true, (card, player, target) => {
							return !get.event().getParent().given_map[target.playerid];
						})
						.set("ai", target => {
							const att = get.attitude(get.player(), target);
							if (get.event().toEnemy) return Math.max(0.01, 100 - att);
							else if (att > 0) {
								if (player.getUseValue({ name: "jiu" }) && player != target) return 10;
								return Math.max(0.1, att / Math.sqrt(1 + target.countCards("h") + (get.event().getParent().given_map[target.playerid] || 0)));
							} else return Math.max(0.01, (100 + att) / 200);
						})
						.set("toEnemy", get.value(toGive[0], player, "raw") < 0)
						.forResult();
					if (result.bool) {
						cards.removeArray(toGive);
						const id = result.targets[0].playerid;
						if (!given_map[id]) given_map[id] = [];
						given_map[id].addArray(toGive);
					}
				}
				if (_status.connectMode) {
					game.broadcastAll(() => {
						delete _status.noclearcountdown;
						game.stopCountChoose();
					});
				}
				const gain_list = [];
				for (const i in given_map) {
					const source = (_status.connectMode ? lib.playerOL : game.playerMap)[i];
					player.line(source, "green");
					game.log(source, "获得了", given_map[i]);
					gain_list.push([source, given_map[i]]);
				}
				await game
					.loseAsync({
						gain_list,
						giver: player,
						animate: "gain2",
					})
					.setContent("gaincardMultiple");
				await game.delayx();
				if (!player.hasHistory("gain", evt => evt.getParent(2) == event) && player.hasUseTarget({ name: "jiu", isCard: true }, true, false)) {
					await player.chooseUseTarget({ name: "jiu", isCard: true }, true, false);
				}
			},
			ai: {
				order: 7,
				result: {
					player: 1,
				},
			},
			subSkill: {
				used: { charlotte: true },
			},
		},

		//OL界马岱
		old_olqianxi: {
			audio: "olqianxi",
			trigger: { player: "phaseZhunbeiBegin" },
			async content(event, trigger, player) {
				await player.draw();
				if (!player.countCards("he")) {
					return;
				}
				const result = await player
					.chooseCard(`潜袭：请展示一张牌`, "he", true)
					.set("ai", card => {
						const player = get.player();
						let value = 0;
						if (get.tag(card, "damage") > 0.5) {
							value += player.getUseValue(card);
						}
						value += get.color(card, player) == "red" ? 7 - get.value(card, player) : 6 - get.value(card, player);
						return value;
					})
					.forResult();
				if (result?.cards) {
					const card = result.cards[0],
						color = get.color(card, player);
					await player.showCards(card, `${get.translation(player)}发动了〖${get.translation(event.name)}〗`);
					player.addTempSkill(event.name + "_damage");
					player.addGaintag(card, event.name + "_damage");
					const targets = game
						.filterPlayer(target => {
							return player != target && get.distance(player, target) == 1;
						})
						.sortBySeat();
					if (!targets.length) {
						return;
					}
					player.line(targets, "green");
					targets.forEach(target => {
						target.addTempSkill(event.name + "_effect");
						target.markAuto(event.name + "_effect", [color]);
					});
				}
			},
			ai: {
				directHit_ai: true,
				skillTagFilter(player, tag, arg) {
					if (tag !== "directHit_ai" || !arg.target.hasSkill("old_olqianxi_effect")) {
						return false;
					}
					if (arg.card.name == "sha") {
						return (
							arg.target.getStorage("old_olqianxi_effect").includes("red") &&
							(!arg.target.hasSkillTag(
								"freeShan",
								false,
								{
									player: player,
									card: arg.card,
									type: "use",
								},
								true
							) ||
								player.hasSkillTag("unequip", false, {
									name: arg.card ? arg.card.name : null,
									target: arg.target,
									card: arg.card,
								}) ||
								player.hasSkillTag("unequip_ai", false, {
									name: arg.card ? arg.card.name : null,
									target: arg.target,
									card: arg.card,
								}))
						);
					}
					return arg.target.getStorage("old_olqianxi_effect").includes("black");
				},
			},
			subSkill: {
				damage: {
					audio: "olqianxi",
					charlotte: true,
					forced: true,
					onremove(player, skill) {
						player.removeGaintag(skill);
					},
					trigger: { source: "damageBegin1" },
					filter(event, player) {
						return (
							event.card &&
							player.hasHistory("lose", evt => {
								return evt.getParent() == event.getParent("useCard") && Object.values(evt.gaintag_map).flat().includes("old_olqianxi_damage");
							})
						);
					},
					content() {
						trigger.num++;
					},
					mod: {
						aiOrder(player, card, num) {
							if (get.itemtype(card) == "card" && card.hasGaintag("old_olqianxi_damage") && get.event().name == "chooseToUse") {
								return num + 0.5;
							}
						},
					},
				},
				effect: {
					charlotte: true,
					onremove: true,
					mod: {
						cardEnabled2(card, player) {
							if (player.getStorage("old_olqianxi_effect").includes(get.color(card, player)) && get.position(card) == "h") {
								return false;
							}
						},
					},
					intro: {
						markcount: () => 0,
						content(storage) {
							return "不能使用或打出" + get.translation(storage) + "的手牌";
						},
					},
				},
			},
		},

		//OL界刘表
		old_olzishou: {
			audio: "olzishou",
			trigger: {
				player: "phaseDrawBegin2",
			},
			filter(event, player) {
				return !event.numFixed;
			},
			check(event, player) {
				return (
					player.countCards("h") <= (player.hasSkill("old_olzongshi") ? player.maxHp : player.hp - 2) ||
					player.skipList.includes("phaseUse") ||
					!player.countCards("h", function (card) {
						return get.tag(card, "damage") && player.hasUseTarget(card);
					})
				);
			},
			async content(event, trigger, player) {
				trigger.num += game.countGroup();
				player
					.when("phaseJieshuBegin")
					.filter(evt => evt.getParent() == trigger.getParent() && player.hasHistory("sourceDamage", evtx => evtx.player != player) && player.countCards("he"))
					.step(async () => {
						player.chooseToDiscard("he", game.countGroup(), true);
					});
			},
			ai: {
				threaten: 1.5,
			},
		},
		old_olzongshi: {
			mod: {
				maxHandcard(player, num) {
					return num + game.countGroup();
				},
			},
			audio: "olzongshi",
			trigger: {
				player: "damageBegin4",
			},
			filter(event, player) {
				const source = event.source;
				if (!source || source == player || !source.isIn()) return false;
				return !player.getStorage("old_olzongshi_record").includes(source.group);
			},
			forced: true,
			logTarget: "source",
			async content(event, trigger, player) {
				const target = trigger.source;
				trigger.cancel();
				await target.draw();
				player.addSkill("old_olzongshi_record");
				player.markAuto("old_olzongshi_record", [target.group]);
			},
			ai: {
				filterDamage: true,
				skillTagFilter(player, tag, arg) {
					if (arg && arg.player && player.getStorage("old_olzongshi_record").includes(arg.player.group)) return true;
					return false;
				},
			},
			subSkill: {
				record: {
					charlotte: true,
					intro: {
						content: (storage, player) => `已记录势力：${get.translation(storage)}`,
					},
				},
			},
		},

		//OL界王异
		old_olzhenlie: {
			audio: "olzhenlie",
			inherit: "zhenlie",
			async content(event, trigger, player) {
				const target = trigger.player;
				if (get.attitude(player, target) < 0 && target.countDiscardableCards(player, "he")) player.addTempSkill("zhenlie_lose");
				await player.loseHp();
				player.removeSkill("zhenlie_lose");
				trigger.getParent().excluded.add(player);
				if (!player.isIn()) return;
				const goon = target.hasCard(card => {
					if (get.position(card) == "h") return true;
					return lib.filter.canBeGained(card, player, target);
				}, "he");
				if (goon || player.isDamaged()) {
					let result;
					if (goon && player.isDamaged())
						result = await player
							.chooseControl()
							.set("choiceList", ["获得" + get.translation(target) + "的一张牌", "发动一次【秘计】"])
							.set("ai", () => {
								const player = get.event().player,
									target = get.event().getTrigger().player;
								return get.effect(target, { name: "shunshou_copy2" }, player, player) > get.effect(player, { name: "draw" }, player, player) * player.getDamagedHp() ? 0 : 1;
							})
							.forResult();
					else result = { index: goon ? 0 : 1 };
					if (result.index == 0) {
						await player.gainPlayerCard(target, "he", true);
					} else {
						let next = game.createEvent("zhenlie_olmiji");
						next.player = player;
						next.setContent(lib.skill.olmiji.content);
						await next;
					}
				}
			},
			audioname: ["re_wangyi"],
			filter: function (event, player) {
				return event.player != player && event.card && (event.card.name == "sha" || get.type(event.card) == "trick");
			},
			logTarget: "player",
			check: function (event, player) {
				if (event.getParent().excluded.includes(player)) return false;
				if (get.attitude(player, event.player) > 0 || (player.hp < 2 && !get.is.damageCard(card))) return false;
				let evt = event.getParent(),
					directHit = (evt.nowuxie && get.type(event.card, "trick") === "trick") || (evt.directHit && evt.directHit.includes(player)) || (evt.customArgs && evt.customArgs.default && evt.customArgs.default.directHit2);
				if (get.tag(event.card, "respondSha")) {
					if (directHit || player.countCards("h", { name: "sha" }) === 0) return true;
				} else if (get.tag(event.card, "respondShan")) {
					if (directHit || player.countCards("h", { name: "shan" }) === 0) return true;
				} else if (get.is.damageCard(card)) {
					if (event.card.name === "huogong") return event.player.countCards("h") > 4 - player.hp - player.hujia;
					if (event.card.name === "shuiyanqijunx") return player.countCards("e") === 0;
					return true;
				} else if (player.hp > 2) {
					if (event.card.name === "shunshou" || (event.card.name === "zhujinqiyuan" && (event.card.yingbian || get.distance(event.player, player) < 0))) return true;
				}
				return false;
			},
			trigger: {
				target: "useCardToTargeted",
			},
			ai: {
				filterDamage: true,
				skillTagFilter: (player, tag, arg) => {
					return arg && arg.jiu == true;
				},
				effect: {
					target(card, player, target) {
						if (target.hp <= 0 && target.hasSkill("zhenlie_lose") && get.tag(card, "recover")) return [1, 1.2];
					},
				},
			},
		},

		//程普
		old_olchunlao: {
			audio: "chunlao",
			audioname: ["xin_chengpu"],
			trigger: { global: ["loseAfter", "loseAsyncAfter"] },
			filter(event, player) {
				if (event.type != "discard" || event.getlx === false) return false;
				return game.hasPlayer(target => {
					if (![player.getPrevious(), player, player.getNext()].includes(target)) return false;
					return event.getl(target)?.cards2?.some(i => i.name == "sha" && get.position(i) == "d");
				});
			},
			forced: true,
			locked: false,
			content() {
				player
					.addToExpansion(
						game
							.filterPlayer(target => {
								if (![player.getPrevious(), player, player.getNext()].includes(target)) return false;
								return trigger.getl(target)?.cards2?.some(i => i.name == "sha" && get.position(i) == "d");
							})
							.map(target => {
								return trigger.getl(target).cards2.filter(i => i.name == "sha" && get.position(i) == "d");
							})
							.flat()
							.unique(),
						"gain2"
					)
					.gaintag.add("old_olchunlao");
			},
			ai: {
				effect: {
					player_use(card, player, target) {
						if (_status.currentPhase != player) return;
						if (card.name == "sha" && !player.getExpansions("old_olchunlao").length && target.hp > 1) {
							return "zeroplayertarget";
						}
					},
				},
			},
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				var cards = player.getExpansions(skill);
				if (cards.length) player.loseToDiscardpile(cards);
			},
			group: ["old_olchunlao_save", "old_olchunlao_gain"],
			subSkill: {
				save: {
					inherit: "chunlao2",
					filter(event, player) {
						return event.type == "dying" && event.dying && event.dying.hp <= 0 && player.getExpansions("old_olchunlao").length;
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						const { bool, links } = await player.chooseCardButton(get.translation("old_olchunlao"), player.getExpansions("old_olchunlao"), true).forResult();
						if (bool) {
							player.logSkill("old_olchunlao", target);
							await player.loseToDiscardpile(links);
							event.type = "dying";
							await target.useCard({ name: "jiu", isCard: true }, target);
						}
					},
					ai: {
						save: true,
						skillTagFilter(player) {
							return player.getExpansions("old_olchunlao").length;
						},
						order: 6,
						result: { target: 1 },
					},
				},
				gain: {
					audio: "chunlao",
					audioname: ["xin_chengpu"],
					trigger: { global: "loseHpEnd" },
					filter(event, player) {
						return player.getExpansions("old_olchunlao").length;
					},
					async cost(event, trigger, player) {
						const cards = player.getExpansions("old_olchunlao");
						event.result = await player
							.chooseButton(["###" + get.prompt("old_olchunlao") + "###获得至多两张“醇”？", cards], [1, 2])
							.set("ai", button => {
								const player = get.event().player;
								return player.hasSha() ? 0 : get.value(button.link);
							})
							.forResult();
						if (event.result.bool) event.result.cards = event.result.links;
					},
					async content(event, trigger, player) {
						await player.gain(event.cards, player, "give");
					},
				},
			},
		},

		//ol界虞翻
		old_olzongxuan: {
			audio: "rezongxuan",
			trigger: { global: ["loseAfter", "loseAsyncAfter"] },
			filter(event, player) {
				if (event.type != "discard" || event.getlx === false) return false;
				return get.info("old_olzongxuan").getCards(event, player).length;
			},
			check(event, player) {
				if (event.getParent(3).name != "phaseDiscard") return false;
				const cards = get.info("old_olzongxuan").getCards(event, player);
				return game.hasPlayer(target => {
					if (cards.some(i => get.type(i, null, target) == "equip") && (get.attitude(player, target) > 0 || get.recoverEffect(target, player, player) > 0)) return true;
					if (cards.some(i => get.type(i, null, target) != "equip") && target.getHp() >= player.getHp() && get.effect(target, { name: "losehp" }, player, player) > 0) return true;
					return false;
				});
			},
			async content(event, trigger, player) {
				const { bool, moved } = await player
					.chooseToMove("纵玄：将任意张牌置于牌堆顶", true)
					.set("list", [["本次弃置的牌", get.info("old_olzongxuan").getCards(trigger, player)], ["牌堆顶"]])
					.set("filterOk", moved => moved[1].length)
					.set("processAI", list => {
						const player = get.event().player;
						const cards = list[0][1].slice(),
							cards2 = cards.filter(card => {
								return game.hasPlayer(target => {
									if (get.type(card, null, target) == "equip" && (get.attitude(player, target) > 0 || get.recoverEffect(target, player, player) > 0)) return true;
									if (get.type(card, null, target) != "equip" && target.getHp() >= player.getHp() && get.effect(target, { name: "losehp" }, player, player) > 0) return true;
									return false;
								});
							}),
							cards3 = cards2.length ? cards2.randomGet() : cards.randomGet();
						return [[], [cards3]];
					})
					.forResult();
				if (bool) {
					let cards = moved[1].slice();
					game.log(player, "将", cards, "置于了牌堆顶");
					await game.cardsGotoPile(cards.reverse(), "insert");
				}
			},
			getCards(event, player) {
				let cards = [];
				for (const target of [player, player.getPrevious()]) {
					const evt = event.getl(target);
					if (evt && evt.cards2 && evt.cards2.some(i => get.position(i) == "d")) cards.addArray(evt.cards2.filter(i => get.position(i) == "d"));
				}
				return cards;
			},
		},
		old_olzhiyan: {
			audio: "zhiyan",
			old_olzhiyan: ["re_yufan"],
			trigger: { global: "phaseJieshuBegin" },
			filter(event, player) {
				return event.player == player || event.player == player.getPrevious();
			},
			direct: true,
			async content(event, trigger, player) {
				const { bool, targets } = await player
					.chooseTarget(get.prompt2("old_olzhiyan"))
					.set("ai", target => {
						const player = get.event().player,
							cards = get.event().cards;
						if (!cards.length) return 0;
						const card = cards[0],
							att = get.attitude(player, target);
						if (get.type(card, null, target) == "equip" && (get.attitude(player, target) > 0 || get.recoverEffect(target, player, player) > 0)) return get.recoverEffect(target, player, player) * 20 + att / 114514;
						if (get.type(card, null, target) != "equip") {
							if (target.getHp() !== player.getHp()) return get.effect(target, { name: "losehp" }, player, player) * 20 - att / 114514;
							return get.effect(target, { name: "draw" }, player, player);
						}
						return 0;
					})
					.set("cards", Array.from(ui.cardPile.childNodes || []) || [])
					.forResult();
				if (bool) {
					const target = targets[0];
					player.logSkill("old_olzhiyan", target);
					const result = (await target.draw("visible").forResult()).cards;
					if (result) {
						const card = result[0];
						if (get.type(card, null, target) == "equip") {
							if (target.getCards("h").includes(card) && target.hasUseTarget(card)) {
								const { bool } = await target.chooseUseTarget(card, true, "nopopup").forResult();
								if (bool) await target.recover();
							}
						} else if (target.getHp() !== player.getHp()) await target.loseHp();
					}
				}
			},
			ai: { expose: 0.2 },
		},

		//神曹丕
		old_chuyuan: {
			audio: "chuyuan",
			trigger: { global: "damageEnd" },
			filter(event, player) {
				return event.player.isIn() && player.getExpansions("old_chuyuan").length < player.maxHp;
			},
			logTarget: "player",
			locked: false,
			async content(event, trigger, player) {
				await trigger.player.draw();
				if (!trigger.player.countCards("h")) {
					return;
				}

				const result = await trigger.player.chooseCard("h", true, "选择一张牌置于" + get.translation(player) + "的武将牌上作为「储」").forResult();
				player.addToExpansion(result.cards, trigger.player, "give").gaintag.add("old_chuyuan");
			},
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				var cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile(cards);
				}
			},
			ai: {
				notemp: true,
			},
		},
		old_dengji: {
			audio: "dengji",
			derivation: ["old_tianxing", "new_rejianxiong", "rerende", "rezhiheng", "olluanji", "olfangquan"],
			trigger: { player: "phaseZhunbeiBegin" },
			forced: true,
			juexingji: true,
			skillAnimation: true,
			animationColor: "water",
			filter(event, player) {
				return player.getExpansions("old_chuyuan").length >= 3;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.addSkills(["old_tianxing", "new_rejianxiong"]);
				await player.loseMaxHp();
				await player.gain(player.getExpansions("old_chuyuan"), "gain2", "fromStorage");
			},
			ai: {
				combo: "old_chuyuan",
			},
		},
		old_tianxing: {
			audio: "tianxing",
			trigger: { player: "phaseZhunbeiBegin" },
			forced: true,
			juexingji: true,
			skillAnimation: true,
			animationColor: "thunder",
			filter(event, player) {
				return player.getExpansions("old_chuyuan").length >= 3;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.loseMaxHp();
				await player.gain(player.getExpansions("old_chuyuan"), "gain2", "fromStorage");
				await player.removeSkills("old_chuyuan");
				const result = await player.chooseControl("rerende", "rezhiheng", "olluanji", "olfangquan").set("prompt", "选择获得一个技能").set("ai", processAI).forResult();
				await player.addSkills(result.control);
				return;
				function processAI() {
					const player = get.player();

					if (!player.hasSkill("luanji") && !player.hasSkill("olluanji") && player.getUseValue({ name: "wanjian" }) > 4) {
						return "olluanji";
					}
					if (!player.hasSkill("rezhiheng")) {
						return "rezhiheng";
					}
					if (!player.hasSkill("olfangquan")) {
						return "olfangquan";
					}
					return "rerende";
				}
			},
			ai: {
				combo: "old_chuyuan",
			},
		},

		//门阀士族
		//族荀采
		old_clanlieshi: {
			audio: "clanlieshi",
			enable: "phaseUse",
			filter(event, player) {
				return true;
			},
			chooseButton: {
				dialog(event, player) {
					var dialog = ui.create.dialog("烈誓：选择一项", "hidden");
					dialog.add([lib.skill.old_clanlieshi.choices.slice(), "textbutton"]);
					return dialog;
				},
				filter(button, player) {
					var link = button.link;
					if (link == "damage") {
						return true;
					}
					var num = player.countCards("h", link);
					return num > 0 && num == player.getDiscardableCards(player, "h").filter(i => get.name(i) == link).length;
				},
				check(button) {
					var player = _status.event.player;
					switch (button.link) {
						case "damage":
							if (get.damageEffect(player, player, player, "fire") >= 0) {
								return 10;
							}
							if (player.hp >= Math.max(2, 3 - player.getFriends().length) && game.countPlayer(current => get.attitude(player, current) < 0 && current.countCards("h", card => ["sha", "shan"].includes(get.name(card))))) {
								return 0.8 + Math.random();
							}
							return 0;
						case "shan":
							if (player.countCards("h", "shan") == 1) {
								return 8 + Math.random();
							}
							return 1 + Math.random();
						case "sha":
							if (player.countCards("h", "sha") == 1) {
								return 8 + Math.random();
							}
							return 0.9 + Math.random();
					}
				},
				backup(links) {
					var next = get.copy(lib.skill["old_clanlieshi_backupx"]);
					next.choice = links[0];
					return next;
				},
				prompt(links) {
					if (links[0] == "damage") {
						return "受到1点火焰伤害并废除判定区";
					}
					return "弃置所有【" + get.translation(links[0]) + "】";
				},
			},
			choices: [
				["damage", "受到1点火焰伤害并废除判定区"],
				["shan", "弃置所有【闪】"],
				["sha", "弃置所有【杀】"],
			],
			ai: {
				order(item, player) {
					if (!player) {
						return;
					}
					var eff = get.damageEffect(player, player, player, "fire"),
						disabled = !player.isDisabledJudge();
					if ((player.countCards("h", "sha") == 1 || player.countCards("h", "shan") == 1) && eff < 0 && !disabled) {
						return 8;
					} else if (eff >= 0 && !disabled) {
						return 5.8;
					}
					if (!disabled && !player.countCards("h", card => ["sha", "shan"].includes(get.name(card)))) {
						if ((!player.hasSkill("clanhuanyin") || !player.canSave(player)) && player.hp <= 1) {
							return 0;
						}
						if (player.canSave(player) && player.hp == 1 && player.countCards("h") <= 1) {
							return 2.6;
						}
						if (player.hp < Math.max(2, 3 - player.getFriends().length) || !game.countPlayer(current => get.attitude(player, current) < 0 && current.countCards("h", card => ["sha", "shan"].includes(get.name(card))))) {
							return 0;
						}
					}
					return 2.5;
				},
				expose: 0.2,
				result: { player: 1 },
			},
			subSkill: {
				backup: {},
				backupx: {
					audio: "clanlieshi",
					selectCard: -1,
					selectTarget: -1,
					filterCard: () => false,
					filterTarget: () => false,
					multitarget: true,
					async content(event, trigger, player) {
						const choice = lib.skill.old_clanlieshi_backup.choice;
						if (choice == "damage") {
							await player.damage("fire");
							if (!player.isDisabledJudge()) {
								player.disableJudge();
							}
						} else {
							const cards = player.getCards("h", choice);
							if (cards.length) {
								await player.discard(cards);
							}
						}

						if (!player.isIn() || !game.hasPlayer(current => current != player)) {
							return;
						}

						let result = await player
							.chooseTarget("烈誓：令一名其他角色选择另一项", lib.filter.notMe, true)
							.set("ai", target => {
								const player = _status.event.player;
								const chosen = _status.event.getParent().choice;
								const att = get.attitude(player, target);
								if (chosen == "damage") {
									if (att > 0) {
										return 0;
									}
									return -att / 2 + target.countCards("h", card => ["sha", "shan"].includes(get.name(card)));
								}
								return get.damageEffect(target, player, player, "fire");
							})
							.set("choice", choice)
							.forResult();

						if (!result.bool) {
							return;
						}

						const target = result.targets[0];
						player.line(target, "fire");

						const list = [];
						let choiceList = lib.skill.old_clanlieshi.choices.slice();
						choiceList = choiceList.map((link, ind, arr) => {
							let text = link[1];
							let ok = true;
							if (arr[ind][0] == choice) {
								text += "（" + get.translation(player) + "已选）";
								ok = false;
							} else if (ind > 0) {
								const name = ind == 1 ? "shan" : "sha";
								if (!target.countCards("h", name)) {
									ok = false;
								}
							}
							if (!ok) {
								text = '<span style="opacity:0.5">' + text + "</span>";
							} else {
								list.push("选项" + get.cnNumber(ind + 1, true));
							}
							return text;
						});

						if (!list.length) {
							game.log(target, "没有能执行的选项");
							return;
						}

						result = await target
							.chooseControl(list)
							.set("choiceList", choiceList)
							.set("ai", () => {
								const controls = _status.event.controls.slice();
								const player = _status.event.player;
								const user = _status.event.getParent().player;
								if (controls.length == 1) {
									return controls[0];
								}
								if (controls.includes("选项一") && get.damageEffect(player, user, player, "fire") >= 0) {
									return "选项一";
								}
								if (controls.includes("选项一") && player.hp <= 2 && player.countCards("h", card => ["sha", "shan"].includes(get.name(card))) <= 3) {
									controls.remove("选项一");
								}
								if (controls.length == 1) {
									return controls[0];
								}
								if (player.getCards("h", "sha").reduce((p, c) => p + get.value(c, player), 0) > player.getCards("h", "sha").reduce((p, c) => p + get.value(c, player), 0)) {
									if (controls.includes("选项三")) {
										return "选项三";
									}
								} else if (controls.includes("选项二")) {
									return "选项二";
								}
								return controls.randomGet();
							})
							.forResult();

						if (result.control == "选项一") {
							if (!target.isDisabledJudge()) {
								target.disableJudge();
							}
							await target.damage("fire");
						} else {
							const cards = target.getCards("h", result.control == "选项二" ? "shan" : "sha");
							if (cards.length) {
								await target.discard(cards);
							}
						}
					},
				},
			},
		},

		//族荀彧
		old_clandingan: {
			audio: "clandingan",
			trigger: {
				player: "useCardAfter",
			},
			locked: true,
			filter(event, player) {
				return game.getGlobalHistory("useCard", evt => evt.card.name == event.card.name).indexOf(event) > 0;
			},
			async cost(event, trigger, player) {
				const targets = game.filterPlayer(current => {
					if (trigger.targets?.includes(current)) {
						return false;
					}
					return current != player;
				});
				const result =
					targets.length > 1
						? await player
								.chooseTarget(
									`定安：与任意名不为此牌目标的其他角色各摸一张牌`,
									(card, player, target) => {
										return get.event().targetx.includes(target);
									},
									true,
									[1, targets.length]
								)
								.set("targetx", targets)
								.set("prompt2", "然后你令之中手牌最多的其他角色执行一项：1.受到你造成的1点伤害；2.弃置手牌中最多的同名牌。")
								.set("ai", target => {
									const { player, targetx } = get.event(),
										getD = current => get.effect(current, { name: "draw" }, player, player);
									const eff = getD(target);
									if (eff > 0) {
										return 2;
									}
									if (ui.selected.targets.every(current => getD(current) > 0 && current.countCards("h") < target.countCards("h"))) {
										return -eff;
									}
									return 0;
								})
								.forResult()
						: {
								bool: true,
								targets: targets,
							};
				if (!result?.bool) {
					return;
				}
				let targets2 = [player];
				if (result.targets?.length) {
					targets2.addArray(result.targets);
				}
				event.result = {
					bool: true,
					targets: targets2,
				};
			},
			async content(event, trigger, player) {
				const { targets } = event;
				targets.sortBySeat();
				await game.asyncDraw(targets);
				const currents = targets.filter(target => target != player && target.isMaxHandcard(false, current => current != player && targets.includes(current)));
				if (!currents?.length) {
					return;
				}
				const func = async target => {
					const result2 = await player
						.chooseButton(
							[
								`定安：选择一项令${get.translation(target)}执行`,
								[
									[
										["damage", "受到你造成的1点伤害"],
										["discard", "随机弃置手牌中最多的同名牌"],
									],
									"textbutton",
								],
							],
							true
						)
						.set("targetx", target)
						.set("ai", button => {
							const { player, targetx: target } = get.event();
							if (button.link == "damage") {
								return get.damageEffect(target, player, player);
							}
							return get.sgnAttitude(player, target) * Math.sqrt(target.countCards("h"));
						})
						.forResult();
					if (result2?.bool && result2.links?.length) {
						player.line(target);
						if (result2.links[0] == "damage") {
							await target.damage(player);
						} else {
							const cards = target.getCards("h"),
								names = cards.map(card => get.name(card)),
								maxName = names.toUniqued().maxBy(name => get.numOf(names, name));
							const num = get.numOf(names, maxName);
							if (num <= 1) {
								return;
							}
							const name = names
								.toUniqued()
								.filter(name => get.numOf(names, name) == num)
								.randomGet();
							if (name) {
								const discards = cards.filter(card => get.name(card) == name);
								if (discards?.length) {
									await target.modedDiscard(discards);
								}
							}
						}
					}
				};
				await game.doAsyncInOrder(currents, func);
			},
		},
		old_clanfuning: {
			audio: "clanfuning",
			trigger: {
				player: "changeHpAfter",
			},
			filter(event, player) {
				if (event.changedHp == 0) {
					return false;
				}
				const evts = game.getGlobalHistory("changeHp", evt => evt.player == player && evt.changedHp != 0);
				if (evts.indexOf(event) !== 0) {
					return false;
				}
				if (!game.hasPlayer(current => current != player)) {
					return false;
				}
				const num = Math.max(1, player.getDamagedHp());
				return player.countCards("he") >= num;
			},
			async cost(event, trigger, player) {
				const num = Math.max(1, player.getDamagedHp()),
					count = game.countPlayer2(current => current.hasHistory("damage"), true);
				event.result = await player
					.chooseCardTarget({
						prompt: get.prompt2(event.skill),
						filterCard: true,
						position: "he",
						selectCard: [num, Infinity],
						filterTarget: lib.filter.notMe,
						complexCard: true,
						count: count,
						ai1(card) {
							const color = get.color(card),
								{ player, count } = get.event();
							if (!player.isDamaged() || ui.selected.cards.every(cardx => get.color(cardx) == color)) {
								const num = ui.selected.cards.length,
									num2 = player.countCards("h", cardx => !ui.selected.cards.includes(cardx));
								if (count <= num && num2 > player.maxHp) {
									return 15 - get.value(card);
								}
								return 10 - get.value(card);
							}
							return 3 - get.value(card);
						},
						ai2(target) {
							const player = get.player();
							return get.attitude(player, target);
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const {
					cards,
					targets: [target],
				} = event;
				const bool1 = cards.map(card => get.color(card)).toUniqued().length == 1,
					bool2 = cards.length > game.countPlayer2(current => current.hasHistory("damage"), true);
				await player.give(cards, target);
				if (bool1) {
					await player.recover();
				}
				if (bool2) {
					const num = player.countCards("h") - player.maxHp;
					if (num > 0) {
						const count = Math.min(num, player.countDiscardableCards(player, "h"));
						if (count > 0) {
							await player.chooseToDiscard("h", count, true, "allowChooseAll");
						}
					} else if (num < 0) {
						await player.draw(-num);
					}
				}
			},
		},

		//族荀莳 by--星语
		old_clanxsyingxiang: {
			audio: "clanxsyingxiang",
			trigger: {
				global: ["useCardAfter", "loseAfter", "loseAsyncAfter", "gainAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
			},
			filter(event, player) {
				if (event.name === "useCard") {
					return event.player.hasHistory("lose", evt => {
						if ((evt.relatedEvent || evt.getParent()) != event) {
							return false;
						}
						return Object.values(evt.gaintag_map).flat().includes("old_clanxsyingxiang");
					});
				}
				if (event.name === "lose" && event.getParent().name === "useCard") {
					return false;
				}
				return game.hasPlayer(target => {
					const evt = event.getl?.(target);
					return evt?.hs?.some(card => evt.gaintag_map?.[card.cardid]?.includes("old_clanxsyingxiang"));
				});
			},
			logTarget(event, player) {
				return game
					.filterPlayer(i => {
						if (i === event.player) {
							return true;
						}
						return i.hasCard(card => card.hasGaintag("old_clanxsyingxiang"), "h");
					})
					.sortBySeat();
			},
			forced: true,
			async content(event, trigger, player) {
				const drawer = [player, ...game.filterPlayer(i => i.hasCard(card => card.hasGaintag(event.name), "h")).sortBySeat()];
				await game.asyncDraw(drawer);
				await game.delayx();
				if (trigger.name !== "useCard" && !player.hasSkill("old_clanxsyingxiang_used")) {
					const skill = "clanqingjue";
					player.logSkill(skill);
					player.addTempSkill(`${event.name}_used`, "roundStart");
					const next = game.createEvent(skill);
					next.player = player;
					next.setContent(get.info(skill).content);
					await next;
				}
			},
			group: "old_clanxsyingxiang_mark",
			subSkill: {
				used: {
					charlotte: true,
					init(player, skill) {
						player.addTip(skill, `${get.translation(skill)} 已${get.translation("clanqingjue")}`);
					},
					onremove(player, skill) {
						player.removeTip(skill);
					},
				},
				mark: {
					audio: "clanxsyingxiang",
					forced: true,
					trigger: {
						global: ["gainEnd", "loseAsyncEnd"],
					},
					getIndex(event, player) {
						return game
							.filterPlayer(target => {
								if (target == player) {
									return false;
								}
								const gain = event.getg?.(target) ?? [];
								const lose = event.getl?.(player)?.cards2 ?? [];
								return gain.length > 0 && (event.giver === player || lose.some(i => gain.includes(i)));
							})
							.sortBySeat();
					},
					filter(event, player, name, target) {
						return target?.isIn();
					},
					logTarget(event, player, name, target) {
						return target;
					},
					async content(event, trigger, player) {
						const target = event.indexedData;
						const gain = trigger.getg?.(target);
						const lose = trigger.getl?.(player)?.cards2;
						target.addGaintag(
							gain.filter(i => trigger.giver === player || lose.includes(i)),
							"old_clanxsyingxiang"
						);
					},
				},
			},
		},

		//族荀爽
		old_clanyangji: {
			audio: "clanyangji",
			trigger: {
				player: "phaseZhunbeiBegin",
				global: "phaseEnd",
			},
			filter(event, player) {
				if (event.name === "phase" && !game.hasGlobalHistory("changeHp", evt => evt.player === player && evt.num !== 0)) {
					return false;
				}
				return player.countCards("h");
			},
			async content(event, trigger, player) {
				let cards = player.getCards("h").filter(card => get.color(card, player) == "black" && player.hasUseTarget(card)),
					lastCard;
				await player.showHandcards(`${get.translation(player)}发动了〖佯疾〗`);
				while (!player.hasHistory("sourceDamage", evt => evt.getParent(4) === event) && player.getCards("h").some(card => cards.includes(card) && player.hasUseTarget(card))) {
					const result = await player
						.chooseToUse(function (card, player, event) {
							if (get.itemtype(card) != "card" || !get.event().cardsx.includes(card) || get.position(card) != "h") {
								return false;
							}
							return lib.filter.filterCard.apply(this, arguments);
						}, "佯疾：请使用一张黑色手牌")
						.set("targetRequired", true)
						.set("complexSelect", true)
						.set("filterTarget", function (card, player, target) {
							return lib.filter.filterTarget.apply(this, arguments);
						})
						.set("cardsx", cards)
						.set("forced", true)
						.set("addCount", false)
						.forResult();
					if (result?.cards?.length) {
						const card = result.cards[0];
						lastCard = card;
						cards.remove(card);
					} else {
						break;
					}
				}
				const target = _status.currentPhase;
				if (lastCard && get.suit(lastCard, player) == "spade" && (!get.owner(lastCard) || get.position(lastCard) !== "h") && target?.isIn() && target.canAddJudge(get.autoViewAs({ name: "lebu" }, lastCard))) {
					await target.addJudge({ name: "lebu" }, lastCard);
				}
			},
		},
		old_clandandao: {
			audio: "clandandao",
			trigger: { player: "judgeAfter" },
			forced: true,
			filter(event, player) {
				return _status.currentPhase?.isIn();
			},
			content() {
				const target = _status.currentPhase;
				if (!target?.isIn()) {
					return;
				}
				target.addTempSkill(event.name + "_add");
				target.addMark(event.name + "_add", 3, false);
			},
			subSkill: {
				add: {
					charlotte: true,
					onremove: true,
					mark: true,
					markimage: "image/card/handcard.png",
					intro: {
						content: "手牌上限+#",
					},
					mod: {
						maxHandcard: (player, num) => num + player.countMark("old_clandandao_add"),
					},
				},
			},
		},
		old_clanqingli: {
			audio: "clanqingli",
			trigger: { global: "phaseEnd" },
			forced: true,
			filter(event, player) {
				return player.countCards("h") < player.getHandcardLimit();
			},
			async content(event, trigger, player) {
				const num = Math.min(player.getHandcardLimit() - player.countCards("h"), 5);
				if (num > 0) {
					await player.draw(num);
				}
			},
		},

		//韩融 --by lonely patients
		old_lianhe: {
			audio: "clanlianhe",
			enable: "phaseUse",
			usable: 1,
			selectTarget: 2,
			multitarget: true,
			filterTarget(card, player, target) {
				return !target.isLinked();
			},
			async content(event, trigger, player) {
				let targetlist = event.targets.sortBySeat();
				player.line(event.targets);
				for (let i of targetlist) {
					i.link(true);
				}
				let list = [];
				for (let i of targetlist) {
					let result;
					if (!i.countGainableCards(player, "he")) {
						result = { index: 0 };
					} else {
						let translation = get.translation(player);
						result = await i
							.chooseControl()
							.set("prompt", "选择令" + translation + "执行一项：")
							.set("choiceList", ["令" + translation + "摸一张牌", "令" + translation + "获得你一张牌并翻面"])
							.set("ai", function () {
								if (get.attitude(i, player) > 0) return 0;
								else if (Math.random() > 0.5) return 0;
								else return 1;
							})
							.forResult();
					}
					list.push([result.index, i]);
				}
				game.delay();
				if (list.length) {
					for (let i = 0; i < list.length; i++) {
						player.line(list[i][1]);
						if (list[i][0] == 0) {
							player.draw();
						} else {
							if (list[i][1].countGainableCards(player, "he")) {
								await player.gainPlayerCard(list[i][1], "he", true);
							}
							player.turnOver();
						}
						list[i][1].addTempSkill("old_lianhe_eff", {
							player: "phaseUseAfter",
						});
						list[i][1].markAuto("old_lianhe_eff", [player]);
					}
				}
			},
			ai: {
				result: { player: 1 },
				order: 5,
			},
			isEmptyObjet(obj) {
				for (var key in obj) {
					return false;
				}
				return true;
			},
			subSkill: {
				eff: {
					charlotte: true,
					direct: true,
					trigger: { player: "phaseUseEnd" },
					filter(event, player) {
						for (var i of player.getStorage("old_lianhe_eff")) {
							if (i.isIn()) return true;
						}
						return false;
					},
					async content(event, trigger, player) {
						let targetlist = player
							.getStorage("old_lianhe_eff")
							.sortBySeat()
							.filter(i => i.isIn());
						for (let i of targetlist) {
							if (!i.isIn()) continue;
							player.line(i);
							let num1 = 0;
							let history = player.getHistory("gain", function (evt) {
								if (lib.skill.old_lianhe.isEmptyObjet(evt.getParent("phaseUse"))) return false;
								else {
									num1 += evt.cards.length;
									return true;
								}
							});
							let num = Math.min(5, num1);
							let totalIndex = 0;
							while (totalIndex <= num && i.isIn()) {
								let translation = get.translation(i);
								let result;
								if (!player.countGainableCards(i, "he")) {
									result = { index: 0 };
								} else {
									result = await player
										.chooseControl()
										.set("prompt", "选择令" + translation + "执行一项<br>当前序号和：" + totalIndex + "  本阶段获得牌数：" + num1)
										.set("choiceList", ["令" + translation + "摸一张牌", "令" + translation + "获得你一张牌并翻面"])
										.set("ai", function () {
											let rest = num - totalIndex;
											if (get.attitude(player, i) > 0) return 0;
											else if (rest >= 3) return 0;
											else return i.isTurnedOver() ? 0 : 1;
										})
										.forResult();
								}
								if (result.index == 1) {
									if (player.countGainableCards(i, "he")) {
										await i.gainPlayerCard(player, "he", true);
									}
									i.turnOver();
								} else i.draw();
								totalIndex += result.index + 1;
							}
						}
					},
				},
			},
		},
		old_huanjia: {
			audio: "clanhuanjia",
			usable: 1,
			enable: "phaseUse",
			filterTarget(card, player, target) {
				return player.canCompare(target);
			},
			async content(event, trigger, player) {
				const result = await player.chooseToCompare(event.target).forResult();
				if (!result.tie) {
					let winner = result.bool ? player : event.target;
					if (winner.sex == "male") {
						winner.addSkill("old_huanjia_eff");
					}
				}
			},
			ai: {
				result: { target: -1 },
				order: 6,
			},
			subSkill: {
				eff: {
					charlotte: true,
					onremove: true,
					mark: true,
					intro: {
						content: "下次发动“出牌阶段限一次”的技能后重置之",
					},
					direct: true,
					trigger: {
						player: ["useSkill", "logSkill"],
					},
					filter(event, player) {
						if (event.type != "player") return false;
						var skill = event.sourceSkill || event.skill;
						var info = get.info(skill);
						if (info.charlotte) return false;
						var translation = get.skillInfoTranslation(skill, event.player);
						if (!translation) return false;
						var match = get.plainText(translation).match(/“?出牌阶段限一次/g);
						if (!match || match.every(value => value != "出牌阶段限一次")) return false;
						return true;
					},
					async content(event, trigger, player) {
						player.removeSkill("old_huanjia_eff");
						let skill = trigger.sourceSkill || trigger.skill;
						let suffixs = ["used", "round", "block", "blocker"];
						let info = get.info(skill);
						if (typeof info.usable == "number") {
							if (player.hasSkill("counttrigger") && player.storage.counttrigger[skill] && player.storage.counttrigger[skill] >= 1) {
								delete player.storage.counttrigger[skill];
							}
							if (typeof get.skillCount(skill) == "number" && get.skillCount(skill) >= 1) {
								delete player.getStat("skill")[skill];
							}
						}
						if (info.round && player.storage[skill + "_roundcount"]) {
							delete player.storage[skill + "_roundcount"];
						}
						if (player.storage[`temp_ban_${skill}`]) {
							delete player.storage[`temp_ban_${skill}`];
						}
						if (player.awakenedSkills.includes(skill)) {
							player.restoreSkill(skill);
						}
						for (let suffix of suffixs) {
							if (player.hasSkill(skill + "_" + suffix)) {
								player.removeSkill(skill + "_" + suffix);
							}
						}
						let str = "【" + get.translation(skill) + "】";
						game.log(player, "重置了技能", "#g" + str.slice(0, -1));
					},
				},
			},
		},
		old_clanxumin: {
			audio: "clanxumin",
			audioname: ["clan_hanshao", "clan_hanrong", "clan_hanfu"],
			enable: "phaseUse",
			limited: true,
			clanSkill: true,
			skillAnimation: true,
			animationColor: "soil",
			log: false,
			filter(event, player) {
				return game.hasPlayer(target => target !== player);
			},
			async precontent(event, trigger, player) {
				player.logSkill("old_clanxumin");
				player.awakenSkill("old_clanxumin");
			},
			async content(event, trigger, player) {
				const result = await player
					.chooseTarget({
						prompt: "选择【五谷丰登】的目标（可多选）",
						filterTarget: (card, player, target) => target !== player,
						selectTarget: [1, Infinity],
						forced: true,
					})
					.forResult();
				if (!result.bool) return;
				const targets = result.targets;
				const card = { name: "wugu", isVirtual: true, suit: "", number: 0 };
				await player.useCard(card, targets, { skipTargetCheck: true });
			},
			ai: {
				order: 7,
				result: { target: 1 },
			},
		},

		//韩韶 --by lonely patients
		old_fangzhen: {
			audio: "clanfangzhen",
			enable: "phaseUse",
			usable: 1,
			filterTarget(card, player, target) {
				return !target.isLinked();
			},
			async content(event, trigger, player) {
				let target = event.targets[0];
				player.line(target);
				target.link(true);
				let seatnum = target.getSeatNum();
				await player.drawTo(seatnum);
				await player.addMark("old_fangzhen", 1, false);
				if (target != player) {
					let result = await player
						.chooseCard("he", [1, Infinity], "是否交给" + get.translation(target) + "任意张牌？")
						.set("ai", card => 0.1 - get.value(card))
						.forResult();
					if (result.bool) {
						player.give(result.cards, target, "give");
					}
				}
				if (player.countMark("old_fangzhen") == seatnum) {
					player.turnOver();
				}
			},
			ai: {
				order: 1,
				result: {
					player(player, target) {
						if (player.isTurnedOver() && target.getSeatNum() == player.countMark("old_fangzhen") + 1) {
							return 5;
						} else {
							return target.countCards("h") - player.countCards("h");
						}
					},
				},
			},
		},
		old_liuju: {
			audio: "clanliuju",
			enable: "phaseUse",
			usable: 1,
			filterTarget(card, player, target) {
				return player.canCompare(target);
			},
			async content(event, trigger, player) {
				let target = event.targets[0];
				let result = await player.chooseToCompare(target).set("small", true).forResult();
				let flag = false;
				if (result.tie || !result.bool) flag = true;
				let distance = [get.distance(player, target), get.distance(target, player)];
				let cards = [];
				game.getGlobalHistory("cardMove", evt => {
					if (evt.getParent(2).name === "chooseToCompare" && evt.getParent(3) === event)
						cards.addArray(
							evt.cards.filter(i => {
								return get.position(i, true) == "d" && get.type(i, null, false) != "basic";
							})
						);
				});
				while (cards.length) {
					let cardsx = cards.filter(i => get.position(i, true) == "d" && player.hasUseTarget(i));
					if (!cardsx.length) break;
					let result = await player
						.chooseButton(["留驹：是否使用其中的一张牌？", cardsx])
						.set("filterButton", button => {
							return _status.event.player.hasUseTarget(button.link);
						})
						.set("ai", button => {
							return _status.event.player.getUseValue(button.link) + 0.1;
						})
						.forResult();
					if (result.bool) {
						let card = result.links[0];
						cards.remove(card);
						player.$gain2(card, false);
						game.delayx();
						await player.chooseUseTarget(true, card, false);
					} else break;
				}
				if (get.distance(player, target) != distance[0] || get.distance(target, player) != distance[1]) flag = true;
				if (flag) {
					let result = await player
						.chooseControl(["复原武将牌", "复原武将牌上一个技能", "cancel2"])
						.set(ai, function () {
							let player = _status.event.player;
							if (player.isTurnedOver()) return 0;
							else return 1;
						})
						.forResult();
					if (result.index == 0) {
						if (player.isTurnedOver()) player.turnOver();
						player.link(false);
					} else if (result.index == 1) {
						let list = player.getStockSkills(true, true);
						if (!list.length) event.finish();
						let result2 = await player
							.chooseControl(list)
							.set("prompt", "请选择复原一个武将牌上的技能")
							.set("ai", function () {
								for (let i = 0; i < list.length; i++) {
									if (list[i] == "old_liuju") return i;
									let translation = get.skillInfoTranslation(list[i], player);
									if (get.plainText(translation).match(/“?出牌阶段限一次/g) || get.plainText(translation).match(/“?限定技/g)) return i;
								}
								return 0;
							})
							.forResult();
						let skill = list[result2.index];
						let suffixs = ["used", "round", "block", "blocker"];
						let info = get.info(skill);
						if (typeof info.usable == "number") {
							if (player.hasSkill("counttrigger") && player.storage.counttrigger[skill] && player.storage.counttrigger[skill] >= 1) {
								delete player.storage.counttrigger[skill];
							}
							if (typeof get.skillCount(skill) == "number" && get.skillCount(skill) >= 1) {
								delete player.getStat("skill")[skill];
							}
						}
						if (info.round && player.storage[skill + "_roundcount"]) {
							delete player.storage[skill + "_roundcount"];
						}
						if (player.storage[`temp_ban_${skill}`]) {
							delete player.storage[`temp_ban_${skill}`];
						}
						if (player.awakenedSkills.includes(skill)) {
							player.restoreSkill(skill);
						}
						for (let suffix of suffixs) {
							if (player.hasSkill(skill + "_" + suffix)) {
								player.removeSkill(skill + "_" + suffix);
							}
						}
						let str = "【" + get.translation(skill) + "】";
						game.log(player, "重置了技能", "#g" + str.slice(0, -1));
					}
				}
			},
			ai: {
				order: 6,
				result: {
					target: -1,
				},
			},
		},

		//族王明山
		old_clantanque: {
			audio: "clantanque",
			trigger: { player: "useCardAfter" },
			usable: 1,
			filter(event, player) {
				const evt = lib.skill.dcjianying.getLastUsed(player, event);
				if (!evt || !evt.card) {
					return false;
				}
				const curCard = event.card,
					prevCard = evt.card;
				const curNum = get.number(curCard),
					prevNum = get.number(prevCard);
				if (typeof curNum != "number" || typeof prevNum != "number") {
					return false;
				}
				const delNum = Math.abs(curNum - prevNum);
				if (delNum === 0) {
					return false;
				}
				return game.hasPlayer(current => {
					return current.getHp() === delNum;
				});
			},
			locked: false,
			async cost(event, trigger, player) {
				const evt = lib.skill.dcjianying.getLastUsed(player, trigger);
				const curCard = trigger.card,
					prevCard = evt.card;
				const curNum = get.number(curCard),
					prevNum = get.number(prevCard);
				const delNum = Math.abs(curNum - prevNum);
				event.result = await player
					.chooseTarget(get.prompt(event.skill), `对一名体力值为${delNum}的角色造成1点伤害`, (card, player, target) => {
						return target.getHp() === get.event().delNum;
					})
					.set("delNum", delNum)
					.set("ai", target => {
						return get.damageEffect(target, get.player(), get.player());
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				await target.damage();
				await game.delayx();
			},
			mod: {
				aiOrder(player, card, num) {
					if (typeof card != "object") {
						return;
					}
					const evt = lib.skill.dcjianying.getLastUsed(player);
					if (!evt || !evt.card) {
						return;
					}
					const curNum = get.number(card),
						prevNum = get.number(evt.card);
					if (typeof curNum != "number" || typeof prevNum != "number") {
						return;
					}
					const pairs = game
						.filterPlayer()
						.map(current => {
							return [current.getHp(), get.damageEffect(current, player, player)];
						})
						.filter(pair => pair[1] > 0);
					if (!pairs.length) {
						return;
					}
					const delNum = Math.abs(curNum - prevNum);
					for (const [hp, eff] of pairs) {
						if (hp != delNum) {
							continue;
						}
						return num + 10 + pairs.filter(pair => pair[0] === hp).sort((a, b) => b[1] - a[1])[0][1] / 20;
					}
				},
			},
			group: "old_clantanque_mark",
			init(player) {
				var history = player.getAllHistory("useCard");
				if (history.length) {
					var trigger = history[history.length - 1];
					if (typeof get.number(trigger.card, player) != "number") {
						return;
					}
					player.storage.old_clantanque_mark = trigger.card;
					player.markSkill("old_clantanque_mark");
				}
			},
			onremove(player) {
				player.unmarkSkill("old_clantanque_mark");
				delete player.storage.old_clantanque_mark;
			},
			subSkill: {
				mark: {
					charlotte: true,
					trigger: { player: "useCard1" },
					forced: true,
					popup: false,
					firstDo: true,
					content() {
						if (typeof get.number(trigger.card, player) != "number") {
							player.unmarkSkill("old_clantanque_mark");
						} else {
							player.storage.old_clantanque_mark = trigger.card;
							player.markSkill("old_clantanque_mark");
						}
					},
					intro: {
						markcount(card, player) {
							return get.strNumber(get.number(card, player));
						},
						content(card, player) {
							return "上一张牌的点数：" + get.strNumber(get.number(card, player));
						},
					},
				},
			},
		},
		old_clanshengmo: {
			audio: "clanshengmo",
			enable: "chooseToUse",
			hiddenCard(player, name) {
				if (get.type(name) != "basic") {
					return false;
				}
				if (!player.getStorage("old_clanshengmo").includes(name) && (get.event().old_clanshengmo_cards || []).length > 0) {
					return true;
				}
			},
			filter(event, player) {
				if (event.responded) {
					return false;
				}
				const names = lib.inpile.filter(name => get.type(name) == "basic" && !player.getStorage("old_clanshengmo").includes(name)),
					cards = get.event().old_clanshengmo_cards || [];
				return (
					cards.length > 0 &&
					names.some(name => {
						return event.filterCard({ name, isCard: true }, player, event);
					})
				);
			},
			onChooseToUse(event) {
				if (game.online) {
					return;
				}
				if (!event.old_clanshengmo_cards) {
					let cards = [];
					game.checkGlobalHistory("cardMove", evt => {
						if (evt.name != "cardsDiscard" && (evt.name != "lose" || evt.position != ui.discardPile)) {
							return;
						}
						cards.addArray(evt.cards.filter(card => get.position(card, true) == "d"));
					});
					const numbers = cards.map(card => get.number(card, false)).unique();
					const [min, max] = [Math.min(...numbers), Math.max(...numbers)];
					event.set(
						"old_clanshengmo_cards",
						cards.filter(card => {
							const num = get.number(card, false);
							return num > min && num < max;
						})
					);
				}
			},
			async content(event, trigger, player) {
				const evt = event.getParent(2);
				const names = lib.inpile.filter(name => get.type(name) == "basic" && !player.getStorage("old_clanshengmo").includes(name)),
					cards = evt.old_clanshengmo_cards;
				const { links } = await player
					.chooseButton(["剩墨：获得其中一张牌", cards], true)
					.set("ai", button => {
						return get.value(button.link);
					})
					.forResult();
				if (!links || !links.length) {
					return;
				}
				const list = [];
				for (const name of names) {
					const card = { name, isCard: true };
					if (evt.filterCard(card, player, evt)) {
						list.push(["基本", "", name]);
					}
					if (name == "sha") {
						for (const nature of lib.inpile_nature) {
							card.nature = nature;
							if (evt.filterCard(card, player, evt)) {
								list.push(["基本", "", name, nature]);
							}
						}
					}
				}
				if (!list.length) {
					return;
				}
				const { links: links2 } = await player
					.chooseButton(["视为使用一张未以此法使用过的基本牌", [list, "vcard"]], true)
					.set("ai", button => {
						return get.player().getUseValue(button.link) + 1;
					})
					.forResult();
				const name = links2[0][2],
					nature = links2[0][3];
				game.broadcastAll(
					(name, nature, toGain) => {
						lib.skill.old_clanshengmo_backup.viewAs = {
							name,
							nature,
							isCard: true,
						};
						lib.skill.old_clanshengmo_backup.prompt = `选择${get.translation(nature)}【${get.translation(name)}】的目标`;
						lib.skill.old_clanshengmo_backup.cardToGain = toGain;
					},
					name,
					nature,
					links[0]
				);
				evt.set("_backupevent", "old_clanshengmo_backup");
				evt.backup("old_clanshengmo_backup");
				evt.set("openskilldialog", `选择${get.translation(nature)}【${get.translation(name)}】的目标`);
				evt.set("norestore", true);
				evt.set("custom", {
					add: {},
					replace: { window() {} },
				});
				evt.goto(0);
			},
			marktext: "墨",
			intro: {
				content: "已以此法使用过$",
			},
			subSkill: {
				backup: {
					precontent() {
						event.result.card.storage.old_clanshengmo = true;
						player.markAuto("old_clanshengmo", event.result.card.name);
						player.gain(lib.skill.old_clanshengmo_backup.cardToGain, "gain2");
					},
					filterCard: () => false,
					selectCard: -1,
					log: false,
				},
			},
			ai: {
				order: 3,
				result: {
					player(player) {
						if (get.event().dying) {
							return get.attitude(player, get.event().dying);
						}
						if (get.event().type != "phase") {
							return 1;
						}
						const names = lib.inpile.filter(name => get.type(name) == "basic" && !player.getStorage("old_clanshengmo").includes(name));
						if (Array.isArray(names)) {
							return names.some(name => {
								return player.getUseValue({ name }) > 0;
							});
						}
						return 0;
					},
				},
			},
		},

		//族钟会
		old_clanyuzhi: {
			mod: {
				aiOrder(player, card, num) {
					if (card.name == "tao") return num / 114514;
				},
			},
			audio: "clanyuzhi",
			trigger: { global: ["roundStart", "roundEnd"] },
			filter(event, player, name) {
				if (name === "roundStart") return player.countCards("h");
				if (player.hasCard(card => card.hasGaintag("old_clanyuzhi") && lib.filter.cardDiscardable(card, player), "h")) return true;
				const num1 = player.getRoundHistory("gain", evt => evt.getParent().name == "draw" && evt.getParent(2).name == "old_clanyuzhi").reduce((sum, evt) => sum + evt.cards.length, 0);
				const num2 = player.getRoundHistory("gain", evt => evt.getParent().name == "draw" && evt.getParent(2).name == "old_clanyuzhi", 1).reduce((sum, evt) => sum + evt.cards.length, 0);
				const num3 = player.getRoundHistory("useCard").length;
				return (num1 > 0 && num2 > 0 && num1 > num2) || num1 > num3;
			},
			forced: true,
			async content(event, trigger, player) {
				const name = event.triggername;
				const num1 = player.getRoundHistory("gain", evt => evt.getParent().name == "draw" && evt.getParent(2).name == "old_clanyuzhi", name === "roundStart" ? 1 : 0).reduce((sum, evt) => sum + evt.cards.length, 0);
				switch (name) {
					case "roundStart":
						const result = await player
							.chooseCard(
								"迂志：请展示一张手牌",
								"摸此牌牌名字数的牌。本轮结束时弃置此牌，若本轮你使用的牌数或上一轮你以此法摸的牌数小于此牌牌名字数，则你失去1点体力或失去〖保族〗。",
								function (card, player) {
									var num = get.cardNameLength(card);
									return typeof num == "number" && num > 0;
								},
								true
							)
							.set("ai", function (card) {
								if (_status.event.dying && _status.event.num > 0 && get.cardNameLength(card) > _status.event.num) return 1 / get.cardNameLength(card);
								return get.cardNameLength(card);
							})
							.set(
								"dying",
								player.hp +
									player.countCards("hs", {
										name: ["tao", "jiu"],
									}) <
									1
							)
							.set("num", event.num1)
							.forResult();
						if (result?.bool && result.cards?.length) {
							await player.showCards(result.cards, get.translation(player) + "发动了【迂志】");
							player.addGaintag(result.cards, "old_clanyuzhi");
							await player.draw(get.cardNameLength(result.cards[0]));
							player.storage.old_clanyuzhi_mark = get.cardNameLength(result.cards[0]);
							player.addTempSkill("old_clanyuzhi_mark", "roundStart");
						}
						break;
					case "roundEnd":
						const cards = player.getCards("h", card => card.hasGaintag("old_clanyuzhi"));
						if (cards.length) player.removeGaintag("old_clanyuzhi");
						const num2 = player.getRoundHistory("gain", evt => evt.getParent().name == "draw" && evt.getParent(2).name == "old_clanyuzhi", 1).reduce((sum, evt) => sum + evt.cards.length, 0);
						const num3 = player.getRoundHistory("useCard").length;
						if ((num1 > 0 && num2 > 0 && num1 > num2) || num1 > num3) {
							let result2;
							if (num2 > 0 && num1 > num2) game.log(player, "的野心已开始膨胀", "#y(" + num1 + "张>" + num2 + "张)");
							if (num1 > num3) game.log(player, "的行动未达到野心", "#y(" + num3 + "张<" + num1 + "张)");
							if (player.hasSkill("clanbaozu", null, false, false)) result2 = await player.chooseBool("迂志：是否失去〖保族〗？", "若选择“否”，则你失去1点体力").set("choice", player.awakenedSkills.includes("clanbaozu")).forResult();
							else result2 = { bool: false };
							if (result2?.bool) await player.removeSkills("clanbaozu");
							else await player.loseHp();
						}
						break;
				}
			},
			ai: {
				threaten: 3,
				nokeep: true,
			},
			onremove(player, skill) {
				player.removeGaintag(skill);
				player.removeSkill(skill + "_mark");
			},
			subSkill: {
				mark: {
					charlotte: true,
					onremove: true,
					mark: true,
					intro: { content: "本轮野心：#张" },
				},
			},
		},
		old_clanxieshu: {
			audio: "clanxieshu",
			trigger: { player: "damageEnd", source: "damageSource" },
			filter(event, player) {
				if (!event.card) {
					return false;
				}
				var num = get.cardNameLength(event.card);
				return typeof num == "number" && num > 0 && player.countCards("he") > 0;
			},
			async cost(event, trigger, player) {
				var num = get.cardNameLength(trigger.card),
					str = "";
				if (player.getDamagedHp() > 0) {
					str += "，然后摸" + get.cnNumber(player.getDamagedHp()) + "张牌";
				}
				event.result = await player
					.chooseToDiscard(get.prompt(event.skill), "弃置" + get.cnNumber(num) + "张牌" + str, "he", num, "chooseonly")
					.set("ai", function (card) {
						var player = _status.event.player;
						var num = _status.event.num;
						var num2 = player.getDamagedHp();
						if (!num2) {
							return 0;
						}
						if (num < num2) {
							return 8 - get.value(card);
						}
						if (num == num2 || num2 >= 2 + num - num2) {
							return lib.skill.zhiheng.check(card);
						}
						return 0;
					})
					.set("num", num)
					.forResult();
			},
			async content(event, trigger, player) {
				await player.discard(event.cards);
				if (player.getDamagedHp() > 0) {
					await player.draw(player.getDamagedHp());
				}
			},
			ai: { threaten: 3 },
		},

		//族杨修
		old_clanjiewu: {
			audio: "clanjiewu",
			trigger: { player: "phaseUseBegin" },
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt(event.skill), "令一名角色的手牌在本阶段对你可见")
					.set("ai", target => {
						let items = target.getCards("h");
						let count = [...new Set(items.map(item => get.suit(item, target)))].length;
						const player = get.player();
						return (get.effect(target, { name: "draw" }, target, player) * items) / (count + 1);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				player.markAuto(event.name + "_effect", target);
				player.addSkill(event.name + "_effect");
				target.addSkill(event.name + "_view");
				const func = target => target.markSkill("old_clanjiewu_view", null, null, true);
				event.isMine() ? func(target) : player.isOnline2() && player.send(func, target);
				player
					.when({ global: "phaseUseAfter" })
					.filter(evt => evt === trigger)
					.step(async () => player.removeSkill("old_clanjiewu_effect"));
			},
			subSkill: {
				effect: {
					charlotte: true,
					onremove(player, skill) {
						if (player.storage[skill]) {
							Array.isArray(player.storage[skill]) && player.storage[skill].forEach(i => i.removeSkill("old_clanjiewu_view"));
							delete player.storage[skill];
						}
					},
					audio: "clanjiewu",
					trigger: { player: "useCardToPlayered" },
					filter: (event, player) => event.isFirstTarget,
					async cost(event, trigger, player) {
						event.result = await player
							.chooseTarget(get.prompt(event.skill), "选择一名「捷悟」角色展示其一张手牌")
							.set("filterTarget", (card, player, target) => target.hasCard(true, "h") && player.getStorage("old_clanjiewu_effect").includes(target))
							.set("ai", target => {
								let items = target.getCards("h");
								let count = [...new Set(items.map(item => get.suit(item, target)))].length;
								const player = get.player();
								return (4 - count) * get.effect(target, { name: "draw" }, target, player);
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						let cards;
						if (target === player) {
							cards = (await player.chooseCard("h", true, `捷悟：展示你的一张手牌`).forResult()).cards;
						} else {
							cards = (await player.choosePlayerCard(target, true, "h", `捷悟：展示${get.translation(target)}的一张手牌`).forResult()).cards;
						}
						if (!cards?.length) {
							return;
						}
						const card = cards[0];
						await player.showCards(card, `${get.translation(player)}对${get.translation(target)}发动了【捷悟】`).set("old_clanjiewu", true);
						if (get.suit(trigger.card, player) === get.suit(card, target)) {
							await player.draw();
						}
						if (
							game.getGlobalHistory("everything", evt => {
								return evt.name === "showCards" && evt.cards.length && evt.cards.some(c => c === card) && evt?.old_clanjiewu;
							}).length > 1
						) {
							let cardsx;
							if ((target.countCards("h") !== player.countCards("h") && target !== player) || target === player) {
								const putee = player.countCards("h") > target.countCards("h") || target === player ? player : target;
								if (!putee.countCards("he")) {
									return;
								}
								if (player !== putee) {
									cardsx = (await player.choosePlayerCard(putee, true, "he", "捷悟：将" + get.translation(putee) + "的一张牌置于牌堆顶").forResult()).cards;
								} else {
									cardsx = (await player.chooseCard("he", true, "捷悟：将你的一张牌置于牌堆顶").forResult()).cards;
								}
								const card = cardsx[0];
								putee.$throw(get.position(card) == "h" ? 1 : card, 1000);
								game.log(player, "将", putee === player ? "" : get.translation(putee) + "的", get.position(card) == "h" ? "一张牌" : card, "置于牌堆顶");
								await putee.lose(card, ui.cardPile, "insert");
							}
						}
					},
					ai: {
						viewHandcard: true,
						skillTagFilter(player, tag, arg) {
							if (!player.getStorage("old_clanjiewu_effect").includes(arg)) {
								return false;
							}
						},
					},
				},
				view: {
					charlotte: true,
					intro: {
						markcount: (content, player) => player.countCards("h").toString(),
						mark(dialog, content, player) {
							const hs = player.getCards("h");
							hs.length > 0 ? dialog.addSmall(hs) : dialog.addText("没有手牌");
						},
					},
				},
			},
		},
		old_clangaoshi: {
			audio: "clangaoshi",
			trigger: { player: "phaseJieshuBegin" },
			filter: (event, player) => player.hasHistory("useSkill", evt => ["tdojiewu", "tdojiewu_effect"].includes(evt.skill)),
			prompt(event, player) {
				return get.prompt("old_clangaoshi") + "（可亮出" + get.cnNumber(player.getHistory("useSkill", evt => ["tdojiewu", "tdojiewu_effect"].includes(evt.skill)).length) + "张牌）";
			},
			async content(event, trigger, player) {
				const num = player.getHistory("useSkill", evt => {
					return ["tdojiewu", "tdojiewu_effect"].includes(evt.skill);
				}).length;
				const names = player.getHistory("useCard", evt => evt.isPhaseUsing()).map(evt => evt.card.name);
				let cards = get.cards(num);
				await game.cardsGotoOrdering(cards);
				await player.showCards(cards, `${get.translation(player)}发动了【高视】`);
				while (cards.some(card => player.hasUseTarget(card))) {
					const { links } = await player
						.chooseButton([`高视：是否使用其中一张牌？`, cards])
						.set("filterButton", button => {
							const player = get.player(),
								card = button.link;
							return player.hasUseTarget(card) && !get.event().names.includes(card.name);
						})
						.set("names", names)
						.set("ai", button => {
							return get.player().getUseValue(button.link);
						})
						.forResult();
					if (!links?.length) break;
					cards.remove(links[0]);
					player.$gain2(links[0], false);
					await game.delayx();
					await player.chooseUseTarget(links[0], true, false);
				}
				if (!cards.length) await player.draw(2);
			},
			ai: {
				combo: "old_clanjiewu",
			},
		},

		//璀璨星河
		//张琪瑛
		old_falu: {
			audio: "xinfu_falu",
			trigger: {
				player: ["loseAfter", "enterGame"],
				target: "useCardToTargeted",
				global: ["loseAsyncAfter", "phaseBefore"],
			},
			forced: true,
			filter(event, player, name) {
				let suits = [];
				if (name === "useCardToTargeted") {
					suits.add(get.suit(event.card, event.player));
				} else if (event.name.indexOf("lose") !== 0) {
					if (event.name !== "phase" || game.phaseNumber === 0) {
						suits.addArray(lib.suit);
					}
				} else if (event.type === "discard" && event.getlx !== false) {
					suits.addArray((event.getl(player)?.cards2 || []).map(card => get.suit(card)));
				}
				suits = suits.filter(suit => lib.suit.includes(suit));
				return suits.some(suit => !player.hasMark(`old_falu_${suit}`));
			},
			async content(event, trigger, player) {
				let suits = [];
				if (event.triggername === "useCardToTargeted") {
					suits.add(get.suit(trigger.card, trigger.player));
				} else if (trigger.name.indexOf("lose") !== 0) {
					if (trigger.name !== "phase" || game.phaseNumber === 0) {
						suits.addArray(lib.suit);
					}
				} else if (trigger.type === "discard" && trigger.getlx !== false) {
					suits.addArray((trigger.getl(player)?.cards2 || []).map(card => get.suit(card)));
				}
				suits = suits.filter(suit => lib.suit.includes(suit) && !player.hasMark(`old_falu_${suit}`));
				for (const suit of suits) {
					player.addMark(`old_falu_${suit}`);
				}
			},
			ai: {
				combo: ["old_dianhua", "old_zhenyi"],
				threaten(player, target) {
					return 1 + ["old_dianhua", "old_zhenyi"].filter(skill => target.hasSkill(skill)).length;
				},
			},
			subSkill: {
				spade: {
					marktext: "♠︎️",
					intro: {
						name: "紫薇",
						content: "mark",
					},
				},
				heart: {
					marktext: "♥︎️",
					intro: {
						name: "玉清",
						content: "mark",
					},
				},
				club: {
					marktext: "♣︎️",
					intro: {
						name: "后土",
						content: "mark",
					},
				},
				diamond: {
					marktext: "♦︎",
					intro: {
						name: "勾陈",
						content: "mark",
					},
				},
			},
		},
		old_dianhua: {
			audio: "xinfu_dianhua",
			trigger: { player: ["phaseZhunbeiBegin", "phaseJieshuBegin"] },
			frequent: true,
			async content(event, trigger, player) {
				const cards = get.cards(4, true);
				await game.cardsGotoOrdering(cards);
				const result = await player
					.chooseToMove(true)
					.set("list", [["牌堆顶", cards], ["牌堆底"], ["获得"]])
					.set("prompt", "点化：获得一张已记录花色的牌，将其余牌以任意顺序放回牌堆顶或牌堆底")
					.set("filterx", (card, player) => lib.suit.some(suit => player.hasMark(`old_falu_${suit}`) && get.suit(card) === suit))
					.set("filterOk", moved => {
						const { filterx: filter, player } = get.event();
						if (moved[2].length > 1) {
							return false;
						}
						if (moved[2].length === 1) {
							return filter(moved[2][0], player);
						}
						return moved[0].concat(moved[1]).every(card => !filter(card, player));
					})
					.set("filterMove", (from, to, moved) => {
						const { filterx: filter, player } = get.event();
						const groupOf = card => moved.findIndex(cards => cards.includes(card));
						if (typeof to === "number") {
							if (to !== 2) {
								return true;
							}
							return !moved[2].length && filter(from.link, player);
						}
						if (groupOf(from.link) !== 2) {
							return true;
						}
						if (groupOf(to.link) === 2) {
							return filter(to.link, player);
						}
						return !moved[2].length && filter(to.link, player);
					})
					.set("processAI", list => {
						const { filterx: filter, player } = get.event();
						const cards = list[0][1].slice(0);
						const gains = cards.filter(card => filter(card, player));
						if (!gains.length) {
							return [[], cards, []];
						}
						const card = gains.maxBy(card => get.value(card, player));
						const rest = cards.remove(card);
						return [rest.filter(c => get.value(c, player) > 6), rest.filter(c => get.value(c, player) <= 6), [card]];
					})
					.forResult();
				if (result.bool && result.moved) {
					const top = result.moved[0].slice(0).reverse();
					const bottom = result.moved[1].slice(0);
					const gains = result.moved[2].slice(0);
					if (top.length || bottom.length) {
						await game.cardsGotoPile(top.concat(bottom), ["top_cards", top], (event, card) => {
							if (event.top_cards.includes(card)) {
								return ui.cardPile.firstChild;
							}
							return null;
						});
						game.addCardKnower(top, player);
						game.addCardKnower(bottom, player);
					}
					if (gains.length) {
						await player.gain(gains, "gain2");
					}
				}
			},
			ai: { combo: "old_falu" },
		},
		old_zhenyi: {
			audio: "xinfu_zhenyi",
			trigger: { player: "damageEnd" },
			filter(event, player) {
				return player.hasMark("old_falu_diamond");
			},
			prompt2: "弃置一枚「勾陈♦」标记，从牌堆中随机获得每种类型的牌各一张",
			async content(event, trigger, player) {
				player.removeMark("old_falu_diamond", 1);
				let [gains, types] = [[], []];
				while (types.length < 3) {
					let card = get.cardPile2(card => !types.includes(get.type2(card)));
					if (card) {
						gains.push(card);
						types.push(get.type2(card));
					} else {
						break;
					}
				}
				if (gains.length > 0) {
					await player.gain(gains, "gain2");
				}
			},
			ai: {
				combo: "old_falu",
				maixie: true,
				effect: {
					target(card, player, target) {
						if (get.tag(card, "damage")) {
							if (!target.hasMark("old_falu_diamond") || player.hasSkillTag("jueqing", false, target)) {
								return;
							}
							let num = 1;
							if (get.attitude(player, target) > 0) {
								if (player.needsToDiscard()) {
									num = 0.7;
								} else {
									num = 0.5;
								}
							}
							if (target.hp >= 4) {
								return [1, num * 2];
							}
							if (target.hp == 3) {
								return [1, num * 1.5];
							}
							if (target.hp == 2) {
								return [1, num * 0.5];
							}
						}
					},
				},
			},
			group: ["old_zhenyi_spade", "old_zhenyi_club", "old_zhenyi_heart"],
			subSkill: {
				spade: {
					audio: "xinfu_zhenyi",
					trigger: { global: "judge" },
					filter(event, player) {
						return player.hasMark("old_falu_spade");
					},
					async cost(event, trigger, player) {
						const str = `${get.translation(trigger.player)}的${trigger.judgestr || ""}判定为${get.translation(trigger.player.judging[0])}，是否发动【真仪】，弃置一枚「紫薇♠」标记并修改判定结果？`;
						const list = [
							["黑桃5", "spade"],
							["红桃5", "heart"],
							["梅花5", "club"],
							["方块5", "diamond"],
						];
						const { control } = await player
							.chooseControl(...list.map(item => item[0]), "cancel2")
							.set("prompt", get.prompt(event.skill))
							.set("prompt2", str)
							.set("judging", trigger.player.judging[0])
							.set("ai", () => {
								const { player, judging } = get.event();
								const trigger = get.event().getTrigger();
								const attitude = get.attitude(player, trigger.player);
								if (attitude === 0) {
									return "cancel2";
								}
								const list = [
									["黑桃5", "spade"],
									["红桃5", "heart"],
									["梅花5", "club"],
									["方块5", "diamond"],
								].map(([control, suit]) => {
									return {
										control,
										delta: trigger.judge({ name: judging.name, suit, number: 5 }) - trigger.judge(judging),
									};
								});
								list.sort((a, b) => (attitude > 0 ? b.delta - a.delta : a.delta - b.delta));
								const best = list[0];
								if (attitude > 0 ? best.delta > 0 : best.delta < 0) {
									return best.control;
								}
								return "cancel2";
							})
							.forResult();
						event.result = {
							bool: control && control !== "cancel2",
							cost_data: control,
						};
					},
					logTarget: "player",
					async content(event, trigger, player) {
						player.removeMark("old_falu_spade", 1);
						player.popup(event.cost_data);
						const map = {
							黑桃: "spade",
							红桃: "heart",
							梅花: "club",
							方块: "diamond",
						};
						const suit = map[event.cost_data.slice(0, 2)];
						game.log(player, "将判定结果改为了", `#y${event.cost_data}`);
						trigger.fixedResult = {
							suit,
							color: get.color({ suit }),
							number: 5,
						};
					},
					ai: {
						expose: 0.5,
						rejudge: true,
						tag: { rejudge: 1 },
					},
				},
				club: {
					audio: "xinfu_zhenyi",
					enable: "chooseToUse",
					viewAsFilter(player) {
						return player.hasMark("old_falu_club");
					},
					filterCard: () => false,
					selectCard: -1,
					viewAs: { name: "tao", isCard: true },
					prompt: "弃置一枚「后土♣」标记，视为使用一张【桃】",
					log: false,
					async precontent(event, trigger, player) {
						player.logSkill("old_zhenyi_club");
						player.removeMark("old_falu_club", 1);
					},
				},
				heart: {
					audio: "xinfu_zhenyi",
					trigger: { source: "damageBegin1" },
					filter(event, player) {
						return player.hasMark("old_falu_heart");
					},
					check(event, player) {
						if (get.attitude(player, event.player) >= 0) {
							return false;
						}
						return !event.player.hasSkillTag("filterDamage", null, {
							player: player,
							card: event.card,
						});
					},
					prompt2(event) {
						return "弃置一枚「玉清♥」标记，令即将对" + get.translation(event.player) + "造成的伤害+1";
					},
					logTarget: "player",
					async content(event, trigger, player) {
						player.removeMark("old_falu_heart", 1);
						trigger.num++;
					},
				},
			},
		},

		//OL杨奉
		old_olqujia: {
			audio: "olqujia",
			trigger: {
				player: "phaseAfter",
			},
			filter(event, player) {
				if (player.getStat("kill") > 0) {
					return false;
				}
				return true;
			},
			locked: true,
			async cost(event, trigger, player) {
				const result = await player
					.chooseControl("额外回合", "出杀次数")
					.set("prompt", "假威：请选择一项")
					.set("prompt2", get.skillInfoTranslation(event.skill, player, false))
					.set(
						"resultx",
						(() => {
							if (
								game.hasPlayer(current => {
									if (current.hp > 1 || get.attitude(player, current) >= 0) {
										return false;
									}
									return player.countCards("h", card => get.tag(card, "damage") && player.canUse(card, current));
								})
							) {
								return "额外回合";
							}
							return "出杀次数";
						})()
					)
					.set("ai", () => get.event().resultx)
					.forResult();
				event.result = {
					bool: true,
					cost_data: result.control,
				};
			},
			async content(event, trigger, player) {
				if (event.cost_data == "额外回合") {
					const next = player.insertPhase(event.name);
					player
						.when({
							player: "phaseEnd",
						})
						.filter(evt => evt == next)
						.step(async (event, trigger, player) => {
							if (player.getStat("kill") > 0) {
								return;
							}
							await player.removeSkills("old_olqujia");
							const num = Math.min(
								player.maxHp,
								player.actionHistory.filter(evt => {
									return evt.isMe && !evt.isSkipped;
								}).length
							);
							await player.draw(num);
						});
				} else {
					player.addMark(event.name, 1, false);
					const card = get.cardPile(card => card.name == "sha");
					if (card) {
						await player.gain(card, "gain2");
					}
				}
			},
			intro: {
				content: "出杀次数+#",
			},
			onremove: true,
			mod: {
				cardUsable(card, player, num) {
					if (card.name == "sha") {
						return num + player.countMark("old_olqujia");
					}
				},
			},
		},

		//OL薛灵芸
		old_olsiqi: {
			audio: "olsiqi",
			trigger: { player: "damageEnd" },
			filter(event, player) {
				const cardPile = Array.from(ui.cardPile.childNodes).reverse();
				return cardPile[0] && get.color(cardPile[0]) === "red";
			},
			frequent: true,
			async content(event, trigger, player) {
				let cards = [];
				const cardPile = Array.from(ui.cardPile.childNodes).reverse();
				for (const card of cardPile) {
					if (get.color(card) == "red") {
						cards.push(card);
						if (cards.length >= 5) {
							break;
						}
					} else {
						break;
					}
				}
				if (!cards.length) {
					return;
				}
				const next = game.cardsGotoOrdering(cards);
				await next;
				cards = next.cards.slice();
				if (!cards.length) {
					return;
				}
				await player.showCards(cards, get.translation(player) + "发动了【思泣】");
				while (cards.length) {
					if (
						cards.every(card => {
							if (!lib.filter.cardEnabled(card, player)) {
								return true;
							}
							const name = ["tao", "wuzhong"];
							if (name.includes(card.name) || get.type(card) == "equip") {
								return !game.hasPlayer(target => lib.filter.targetEnabled2(card, player, target));
							}
							return true;
						})
					) {
						break;
					}
					const result2 = await player
						.chooseCardButton({
							cards,
							prompt: "思泣：请选择要使用的牌",
							filter(button) {
								const card = button.link;
								if (!lib.filter.cardEnabled(card, get.player())) {
									return false;
								}
								if (["tao", "wuzhong"].includes(card.name) || get.type(card) == "equip") {
									return game.hasPlayer(target => lib.filter.targetEnabled2(card, get.player(), target));
								}
								return false;
							},
							ai(button) {
								return get.player().getUseValue(button.link);
							},
						})
						.forResult();
					if (result2.bool) {
						const card = result2.links[0];
						game.broadcastAll(card => {
							lib.skill.old_olsiqi_backup.viewAs = card;
							lib.skill.old_olsiqi_backup.card = card;
						}, card);
						player.addTempSkill("old_olsiqi_target");
						const next = player.chooseToUse();
						next.set("openskilldialog", `思泣：请选择${get.translation(card)}的目标`);
						next.set("forced", true);
						next.set("norestore", true);
						next.set("_backupevent", "old_olsiqi_backup");
						next.set("custom", {
							add: {},
							replace: { window() {} },
						});
						next.backup("old_olsiqi_backup");
						next.set("addCount", false);
						player
							.when("chooseToUseBegin")
							.filter(evt => evt === next)
							.step(async (event, trigger, player) => (trigger.filterCard = () => false));
						const result3 = await next.forResult();
						player.removeSkill("old_olsiqi_target");
						if (result3.bool) {
							cards.remove(card);
							continue;
						}
					}
					break;
				}
				if (cards.length) {
					await player.draw({
						num: cards.filter(card => {
							if (!lib.filter.cardEnabled(card, player)) {
								return true;
							}
							const name = ["tao", "wuzhong"];
							if (name.includes(card.name) || get.type(card) == "equip") {
								return !game.hasPlayer(target => lib.filter.targetEnabled2(card, player, target));
							}
							return true;
						}).length,
					});
				}
			},
			group: "old_olsiqi_lose",
			subSkill: {
				backup: {
					filterCard: () => false,
					selectCard: -1,
					filterTarget: lib.filter.targetEnabled2,
					log: false,
					async precontent(event, trigger, player) {
						const { card } = get.info("old_olsiqi_backup");
						event.result.cards = [card];
						event.result.card = get.autoViewAs(card, [card]);
					},
				},
				lose: {
					audio: "olsiqi",
					trigger: {
						player: "loseAfter",
						global: ["loseAsyncAfter", "cardsDiscardAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
					},
					filter(event, player) {
						return event.getd(player, "cards2").some(i => get.color(i, player) === "red");
					},
					forced: true,
					locked: true,
					async content(event, trigger, player) {
						const list = trigger.getd(player).filter(i => get.color(i, player) === "red");
						await game.cardsGotoPile(list);
						game.log(player, "将", list, "置入了牌堆底");
					},
				},
				target: {
					mod: {
						selectTarget(card, player, range) {
							if (_status._old_olsiqi_check) {
								return;
							}
							const event = get.event();
							if (!event || event.name !== "chooseToUse" || event.getParent().name !== "old_olsiqi") {
								return;
							}
							_status._old_olsiqi_check = true;
							const bool = game.countPlayer(target => lib.filter.targetEnabled2(card, player, target)) > 1;
							delete _status._old_olsiqi_check;
							if (bool) {
								if (range[0] !== 1) {
									range[0] = 1;
								}
								if (range[1] !== 1) {
									range[1] = 1;
								}
							}
						},
						cardEnabled2(card, player) {
							if (_status._old_olsiqi_check) {
								return;
							}
							const event = get.event();
							if (!event || event.name !== "chooseToUse" || event.getParent().name !== "old_olsiqi") {
								return;
							}
							_status._old_olsiqi_check = true;
							const bool = game.hasPlayer(target => lib.filter.targetEnabled2(card, player, target));
							delete _status._old_olsiqi_check;
							if (bool) {
								return true;
							}
						},
						cardEnabled(card, player) {
							if (_status._old_olsiqi_check) {
								return;
							}
							const event = get.event();
							if (!event || event.name !== "chooseToUse" || event.getParent().name !== "old_olsiqi") {
								return;
							}
							_status._old_olsiqi_check = true;
							const bool = game.hasPlayer(target => lib.filter.targetEnabled2(card, player, target));
							delete _status._old_olsiqi_check;
							if (bool) {
								return true;
							}
						},
						playerEnabled(card, player, target) {
							if (_status._old_olsiqi_check) {
								return;
							}
							const event = get.event();
							if (!event || event.name !== "chooseToUse" || event.getParent().name !== "old_olsiqi") {
								return;
							}
							_status._old_olsiqi_check = true;
							const bool = lib.filter.targetEnabled2(card, player, target);
							delete _status._old_olsiqi_check;
							if (bool) {
								return true;
							}
						},
					},
					charlotte: false,
				},
			},
		},

		//OL南华老仙
		old_olhedao: {
			audio: "olhedao",
			trigger: {
				global: "phaseBefore",
				player: ["enterGame", "dying"],
			},
			filter(event, player) {
				if (event.name === "dying") return game.getAllGlobalHistory("everything", evt => evt.name === "dying" && evt.player === player).indexOf(event) === 0;
				return event.name !== "phase" || game.phaseNumber === 0;
			},
			forced: true,
			content() {
				player.addMark(event.name, 1 + (trigger.name !== "dying"), false);
			},
			intro: { content: "至多拥有#册“天书”" },
			//时机
			tianshuTrigger: [
				//用牌相关
				{
					name: "当你使用牌后",
					effect: {
						trigger: { player: "useCardAfter" },
					},
				},
				{
					name: "当你使用或打出【闪】时",
					effect: {
						trigger: { player: ["useCard", "respond"] },
						filter(event, player) {
							return event.card.name === "shan";
						},
					},
				},
				{
					name: "当你成为【杀】的目标时",
					effect: {
						trigger: { target: "useCardToTarget" },
						filter(event, player) {
							return event.card.name === "sha";
						},
					},
				},
				{
					name: "当你成为普通锦囊牌的目标后",
					effect: {
						trigger: { target: "useCardToTargeted" },
						filter(event, player) {
							return get.type(event.card) === "trick";
						},
					},
				},
				{
					name: "其他角色对你使用牌后",
					effect: {
						trigger: { global: "useCardAfter" },
						filter(event, player) {
							return event.player !== player && event.targets?.includes(player);
						},
					},
				},
				{
					name: "一名角色使用【南蛮入侵】或【万箭齐发】后",
					effect: {
						trigger: { global: "useCardAfter" },
						filter(event, player) {
							return ["nanman", "wanjian"].includes(event.card?.name);
						},
					},
				},
				{
					name: "当你使用牌被抵消后",
					effect: {
						trigger: { player: ["eventNeutralized", "shaMiss"] },
						filter(event, player) {
							return event.type === "card";
						},
					},
				},
				//失去牌相关
				{
					name: "当你失去手牌后",
					effect: {
						trigger: {
							player: "loseAfter",
							global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
						},
						filter(event, player) {
							return event.getl?.(player)?.hs?.length;
						},
					},
				},
				{
					name: "当你失去装备牌后",
					effect: {
						trigger: {
							player: "loseAfter",
							global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
						},
						filter(event, player) {
							return event.getl?.(player)?.cards2?.some(i => get.type(i, null, player) === "equip");
						},
					},
				},
				{
					name: "当你于回合外失去红色牌后",
					effect: {
						trigger: {
							player: "loseAfter",
							global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
						},
						filter(event, player) {
							return _status.currentPhase !== player && event.getl?.(player)?.cards2?.some(i => get.color(i, player) === "red");
						},
					},
				},
				{
					name: "一名角色失去最后的手牌后",
					effect: {
						trigger: {
							global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
						},
						filter(event, player) {
							return game.hasPlayer(target => !target.countCards("h") && event.getl?.(target)?.hs?.length);
						},
					},
				},
				//判定相关
				{
					name: "当一张判定牌生效前",
					effect: {
						trigger: { global: "judge" },
					},
				},
				{
					name: "当一张判定牌生效后",
					effect: {
						trigger: { global: "judgeAfter" },
					},
				},
				//阶段相关
				{
					name: "每轮开始时",
					effect: {
						trigger: { global: "roundStart" },
					},
				},
				{
					name: "准备阶段",
					effect: {
						trigger: { player: "phaseZhunbeiBegin" },
					},
				},
				{
					name: "摸牌阶段开始时",
					effect: {
						trigger: { player: "phaseDrawBegin" },
					},
				},
				{
					name: "出牌阶段开始时",
					effect: {
						trigger: { player: "phaseUseBegin" },
					},
				},
				{
					name: "弃牌阶段开始时",
					effect: {
						trigger: { player: "phaseDiscardBegin" },
					},
				},
				{
					name: "结束阶段",
					effect: {
						trigger: { player: "phaseJieshuBegin" },
					},
				},
				//伤害相关
				{
					name: "当你造成伤害后",
					effect: {
						trigger: { source: "damageSource" },
					},
				},
				{
					name: "当你受到伤害后",
					effect: {
						trigger: { player: "damageEnd" },
					},
				},
				{
					name: "当你的体力值变化后",
					effect: {
						trigger: { player: "changeHpEnd" },
						filter(event, player) {
							return event.num !== 0;
						},
					},
				},
				{
					name: "当你使用【杀】造成伤害后",
					effect: {
						trigger: { source: "damageSource" },
						filter(event, player) {
							return event.card?.name === "sha";
						},
					},
				},
				{
					name: "一名角色受到【杀】造成的伤害后",
					effect: {
						trigger: { global: "damageEnd" },
						filter(event, player) {
							return event.card?.name === "sha";
						},
					},
				},
				{
					name: "一名角色造成伤害时",
					effect: {
						trigger: { global: "damageBegin3" },
						filter(event, player) {
							return event.source?.isIn();
						},
					},
				},
				{
					name: "一名角色受到伤害时",
					effect: {
						trigger: { global: "damageBegin4" },
					},
				},
				{
					name: "一名角色受到属性伤害后",
					effect: {
						trigger: { global: "damageEnd" },
						filter(event, player) {
							return event.hasNature();
						},
					},
				},
				//其他
				{
					name: "一名角色进入濒死状态时",
					effect: {
						trigger: { global: "dying" },
					},
				},
				{
					name: "其他角色死亡后",
					effect: {
						trigger: { global: "dieAfter" },
						filter(event, player) {
							return event.player !== player;
						},
					},
				},
				{
					name: "一名角色进入连环状态后",
					effect: {
						trigger: { global: "linkAfter" },
						filter(event, player) {
							return event.player.isLinked();
						},
					},
				},
			],
			//执行
			tianshuContent: [
				{
					name: "你可以摸一张牌",
					effect: {
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.draw();
						},
					},
				},
				{
					name: "你可以弃置一名角色区域内的一张牌",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => target.countCards("hej"));
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill), (card, player, target) => {
									return target.countCards("hej");
								})
								.set("ai", target => {
									const player = get.player();
									return get.effect(target, { name: "guohe" }, player, player);
								})
								.forResult();
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.discardPlayerCard(event.targets[0], "hej", true);
						},
					},
				},
				{
					name: "你可以观看牌堆顶三张牌，然后将这些牌以任意顺序置于牌堆顶或牌堆底",
					effect: {
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.chooseToGuanxing(3);
						},
					},
				},
				{
					name: "你可以弃置任意张牌并摸等量张牌",
					effect: {
						filter(event, player) {
							return player.hasCard(card => {
								if (get.position(card) === "h" && _status.connectMode) {
									return true;
								}
								return lib.filter.cardDiscardable(card, player);
							}, "he");
						},
						async cost(event, trigger, player) {
							const name = event.skill;
							event.result = await player.chooseToDiscard(get.prompt2(name), "he", [1, Infinity], "chooseonly").set("ai", lib.skill.zhiheng.check).set("logSkill", name).forResult();
						},
						popup: false,
						async content(event, trigger, player) {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							await player.discard(event.cards);
							await player.draw(event.cards.length);
						},
					},
				},
				{
					name: "你可以获得造成伤害的牌",
					filter: item => item.includes("伤害"),
					effect: {
						filter(event, player) {
							return get.itemtype(event.cards) === "cards" && event.cards.someInD();
						},
						prompt2(event, player) {
							return "获得" + get.translation(event.cards.filterInD());
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.gain(trigger.cards.filterInD(), "gain2");
						},
					},
				},
				{
					name: "你可以视为使用一张无距离和次数限制的【杀】",
					effect: {
						filter(event, player) {
							const card = new lib.element.VCard({ name: "sha" });
							return player.hasUseTarget(card, false);
						},
						direct: true,
						async content(event, trigger, player) {
							const card = new lib.element.VCard({ name: "sha" });
							event.result = await player
								.chooseUseTarget(get.prompt2(event.name), card, false, "nodistance")
								.set("oncard", () => {
									const event = _status.event.getParent(2);
									lib.skill.old_olhedao.tianshuClear(event.name, event.player);
								})
								.set("logSkill", event.name)
								.forResult();
						},
					},
				},
				{
					name: "你可以获得一名角色区域内的一张牌",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => target.countCards("hej"));
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill), (card, player, target) => {
									return target.countCards("hej");
								})
								.set("ai", target => {
									const player = get.player();
									return get.effect(target, { name: "shunshou" }, player, player);
								})
								.forResult();
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.gainPlayerCard(event.targets[0], "hej", true);
						},
					},
				},
				{
					name: "你可以回复1点体力",
					effect: {
						filter(event, player) {
							return player.isDamaged();
						},
						check(event, player) {
							return get.recoverEffect(player, player, player) > 0;
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.recover();
						},
					},
				},
				{
					name: "你可以摸四张牌，然后弃置一张牌",
					effect: {
						async content(event, trigger, player) {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							await player.draw(4);
							await player.chooseToDiscard("he", true);
						},
					},
				},
				{
					name: "你可以将手牌摸至体力上限（至多摸五张）",
					effect: {
						filter(event, player) {
							return player.countCards("h") < player.maxHp;
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.drawTo(Math.min(player.maxHp, player.countCards("h") + 5));
						},
					},
				},
				{
					name: "你可以令一名角色的非锁定技失效直到其下个回合开始",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => !target.hasSkill("fengyin"));
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill), (card, player, target) => {
									return !target.hasSkill("fengyin");
								})
								.set("ai", target => {
									const player = get.player();
									return (
										-get.sgn(get.attitude(player, target)) *
										(target.getSkills(null, false, false).filter(skill => {
											return !get.is.locked(skill);
										}).length +
											1) *
										(target === _status.currentPhase ? 10 : 1)
									);
								})
								.forResult();
						},
						content() {
							const target = event.targets[0];
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							target.addTempSkill("fengyin", { player: "phaseBegin" });
						},
					},
				},
				{
					name: "你可以令一名角色摸两张牌并将武将牌翻面",
					effect: {
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill))
								.set("ai", target => {
									const player = get.player(),
										draw = 2;
									if (target.hasSkillTag("noturn")) return 0;
									const att = get.attitude(player, target),
										current = _status.currentPhase;
									const dis = current ? get.distance(current, target, "absolute") : 1;
									if (att == 0) return target.hasJudge("lebu") ? Math.random() / 3 : Math.sqrt(get.threaten(target)) / 5 + Math.random() / 2;
									if (att > 0) {
										if (target.isTurnedOver()) return att + draw;
										if (current && target.getSeatNum() > current.getSeatNum()) return att + draw / 3;
										return (10 * Math.sqrt(Math.max(0.01, get.threaten(target)))) / (3.5 - draw) + dis / (2 * game.countPlayer());
									} else {
										if (target.isTurnedOver()) return att - draw;
										if (current && target.getSeatNum() <= current.getSeatNum()) return -att + draw / 3;
										return (4.25 - draw) * 10 * Math.sqrt(Math.max(0.01, get.threaten(target))) + (2 * game.countPlayer()) / dis;
									}
								})
								.forResult();
						},
						content() {
							const target = event.targets[0];
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							target.draw(2);
							target.turnOver();
						},
					},
				},
				{
					name: "你可以令此牌对你无效",
					filter: item => item.includes("你成为") && (item.includes("的目标时") || item.includes("的目标后")),
					effect: {
						prompt2(event, player) {
							return "令" + get.translation(event.card) + "对你无效";
						},
						check(event, player) {
							return get.effect(player, event.card, event.player, player) < 0;
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							trigger.getParent().excluded.add(player);
							game.log(trigger.card, "对", player, "无效");
						},
					},
				},
				{
					name: "你可以令一名其他角色判定，若判定结果为黑桃，则其受到2点雷属性伤害",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => target !== player);
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill), lib.filter.notMe)
								.set("ai", target => {
									const player = get.player();
									if (target.hasSkill("hongyan")) return 0;
									return get.damageEffect(target, player, player, "thunder");
								})
								.forResult();
						},
						async content(event, trigger, player) {
							const target = event.targets[0];
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							const result = await target
								.judge(card => {
									return get.suit(card) === "spade" ? -4 : 0;
								})
								.set("judge2", result => (result.bool === false ? true : false))
								.forResult();
							if (result.bool === false) await target.damage(2, "thunder");
						},
					},
				},
				{
					toIndex: 2,
					name: "你可以打出一张手牌替换此判定牌",
					filter: item => item.includes("判定牌生效前"),
					effect: {
						filter(event, player) {
							return player.countCards("hs");
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseCard(`${get.translation(trigger.player)}的${trigger.judgestr || ""}判定为${get.translation(trigger.player.judging[0])}，${get.prompt(event.skill)}`, "hs", card => {
									const player = get.player();
									const mod2 = game.checkMod(card, player, "unchanged", "cardEnabled2", player);
									if (mod2 != "unchanged") {
										return mod2;
									}
									const mod = game.checkMod(card, player, "unchanged", "cardRespondable", player);
									if (mod != "unchanged") {
										return mod;
									}
									return true;
								})
								.set("ai", card => {
									const trigger = get.event().getTrigger();
									const { player, judging } = get.event();
									const result = trigger.judge(card) - trigger.judge(judging);
									const attitude = get.attitude(player, trigger.player);
									if (attitude == 0 || result == 0) {
										return 0;
									}
									if (attitude > 0) {
										return result - get.value(card) / 2;
									} else {
										return -result - get.value(card) / 2;
									}
								})
								.set("judging", trigger.player.judging[0])
								.forResult();
						},
						popup: false,
						async content(event, trigger, player) {
							lib.skill.olhedao.tianshuClear(event.name, player);
							const { cards } = await player.respond(event.cards, event.name, "highlight", "noOrdering");
							if (cards?.length) {
								if (trigger.player.judging[0].clone) {
									trigger.player.judging[0].clone.classList.remove("thrownhighlight");
									game.broadcast(card => {
										if (card.clone) {
											card.clone.classList.remove("thrownhighlight");
										}
									}, trigger.player.judging[0]);
									game.addVideo("deletenode", player, get.cardsInfo([trigger.player.judging[0].clone]));
								}
								player.$gain2(trigger.player.judging);
								await player.gain(trigger.player.judging);
								trigger.player.judging[0] = cards[0];
								trigger.orderingCards.addArray(cards);
								game.log(trigger.player, "的判定牌改为", cards);
								await game.delay(2);
							}
						},
						ai: {
							rejudge: true,
							tag: { rejudge: 1 },
						},
					},
				},
				{
					name: "你可以获得此判定牌",
					filter: item => item.includes("判定牌生效后"),
					effect: {
						filter(event, player) {
							return get.position(event.result.card, true) === "o";
						},
						check(event, player) {
							return get.value(event.result.card) > 0;
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.gain(trigger.result.card, "gain2");
						},
					},
				},
				{
					name: "若你不是体力上限最高的角色，则你可以增加1点体力上限",
					filter: item => item.includes("判定牌生效后"),
					effect: {
						filter(event, player) {
							return game.hasPlayer(t => t.maxHp > player.maxHp);
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.gainMaxHp();
						},
					},
				},
				{
					name: "你可以与一名已受伤角色拼点，若你赢，你获得其两张牌",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => target.isDamaged() && player.canCompare(target));
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill), (card, player, target) => {
									return target.isDamaged() && player.canCompare(target);
								})
								.set("ai", target => {
									if (!get.event().goon) return 0;
									const player = get.player();
									return -get.attitude(player, target) * (1 + target.countCards("he"));
								})
								.set(
									"goon",
									player.hasCard(card => {
										const val = get.value(card);
										if (val < 0) return true;
										if (val <= 5) return card.number >= 12;
										if (val <= 6) return card.number >= 13;
										return false;
									}, "h")
								)
								.forResult();
						},
						async content(event, trigger, player) {
							const target = event.targets[0];
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							const result = await player.chooseToCompare(target).forResult();
							if (result.bool) await player.gainPlayerCard(target, 2, "he", true);
						},
					},
				},
				{
					name: "你可以令至多两名角色各摸一张牌",
					effect: {
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill), [1, 2])
								.set("ai", target => {
									const player = get.player();
									return get.effect(target, { name: "draw" }, player, player);
								})
								.forResult();
						},
						async content(event, trigger, player) {
							const { targets } = event;
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							if (targets.length === 1) await targets[0].draw();
							else {
								await game.asyncDraw(targets);
								await game.delayx();
							}
						},
					},
				},
				{
					name: "你可以令一名角色的手牌上限+2直到其回合结束",
					effect: {
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill))
								.set("ai", target => {
									const player = get.player();
									return get.effect(target, { name: "draw" }, player, player) * (1 + target.countCards("h"));
								})
								.forResult();
						},
						async content(event, trigger, player) {
							const target = event.targets[0];
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							target.addTempSkill("old_olhedao_hand", { player: "phaseEnd" });
							target.addMark("old_olhedao_hand", 2, false);
						},
					},
				},
				{
					name: "你可以获得两张非基本牌",
					effect: {
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							let list = [];
							while (list.length < 2) {
								const card = get.cardPile(card => get.type(card) !== "basic" && !list.includes(card));
								if (card) list.push(card);
								else break;
							}
							if (list.length) player.gain(list, "gain2");
						},
					},
				},
				{
					name: "你可以获得两张锦囊牌",
					effect: {
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							let list = [];
							while (list.length < 2) {
								const card = get.cardPile(card => get.type2(card) === "trick" && !list.includes(card));
								if (card) list.push(card);
								else break;
							}
							if (list.length) player.gain(list, "gain2");
						},
					},
				},
				{
					name: "你可以摸三张牌并将武将牌翻面",
					effect: {
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.draw(3);
							player.turnOver();
						},
					},
				},
				{
					name: "你可令你对一名角色使用牌无距离和任何次数限制直到回合结束",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => !player.getStorage("old_olhedao_effect").includes(target));
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(get.prompt2(event.skill), (card, player, target) => {
									return !player.getStorage("old_olhedao_effect").includes(target);
								})
								.set("ai", target => {
									const player = get.player();
									return 1145141919810 - get.attitude(player, target);
								})
								.forResult();
						},
						async content(event, trigger, player) {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.addTempSkill("old_olhedao_effect", { player: "phaseEnd" });
							player.markAuto("old_olhedao_effect", event.targets);
						},
					},
				},
				{
					name: "你可以弃置两张牌，令你与一名其他角色各回复1点体力",
					effect: {
						filter(event, player) {
							return (
								player.countCards("he", card => {
									if (get.position(card) === "h" && _status.connectMode) {
										return true;
									}
									return lib.filter.cardDiscardable(card, player);
								}) >= 2 && game.hasPlayer(target => target != player)
							);
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseCardTarget({
									prompt: get.prompt2(event.skill),
									filterTarget: lib.filter.notMe,
									filterCard: lib.filter.cardDiscardable,
									selectCard: 2,
									position: "he",
									ai1(card) {
										return 7 - get.value(card);
									},
									ai2(target) {
										const player = get.player();
										return get.recoverEffect(target, player, player) + get.recoverEffect(player, player, player);
									},
								})
								.forResult();
						},
						async content(event, trigger, player) {
							const { targets, cards } = event,
								[target] = targets;
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							await player.discard(cards);
							await player.recover();
							await target.recover();
						},
					},
				},
				{
					name: "你可令此伤害+1",
					filter: item => item.includes("伤害时"),
					effect: {
						logTarget: "player",
						check(event, player) {
							const target = event.player;
							return (
								get.damageEffect(target, event.source, player) > 0 &&
								!target.hasSkillTag("filterDamage", null, {
									player: event.source,
									card: event.card,
								})
							);
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							trigger.num++;
							game.log(trigger.player, "受到的伤害", "#y+1");
						},
					},
				},
				{
					name: "你可以失去1点体力并摸三张牌",
					effect: {
						check(event, player) {
							return player.countCards("hs", card => player.canSaveCard(card, player)) + player.getHp() - 1 > 0;
						},
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							player.loseHp();
							player.draw(3);
						},
					},
				},
				{
					name: "你可以交换两名角色的手牌",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => target.countCards("h"));
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(
									get.prompt2(event.skill),
									(card, player, target) => {
										if (!ui.selected.targets.length) return true;
										return target.countCards("h") + ui.selected.targets[0].countCards("h") > 0;
									},
									2
								)
								.set("complexTarget", true)
								.set("ai", target => {
									const player = get.player();
									return get.effect(target, "dimeng", player, player);
								})
								.forResult();
						},
						content() {
							const { targets } = event;
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							targets[0].swapHandcards(targets[1]);
						},
					},
				},
				{
					name: "你可以交换两名角色装备区的牌",
					effect: {
						filter(event, player) {
							return game.hasPlayer(target => target.countVCards("e"));
						},
						async cost(event, trigger, player) {
							event.result = await player
								.chooseTarget(
									get.prompt2(event.skill),
									(card, player, target) => {
										if (!ui.selected.targets.length) return true;
										return target.countVCards("e") + ui.selected.targets[0].countVCards("e") > 0;
									},
									2
								)
								.set("complexTarget", true)
								.set("ai", target => {
									const player = get.player();
									return get.effect(target, "ganlu", player, player);
								})
								.forResult();
						},
						content() {
							const { targets } = event;
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							targets[0].swapEquip(targets[1]);
						},
					},
				},
				{
					name: "你可以防止此伤害，令伤害来源摸三张牌",
					filter: item => item.includes("伤害时"),
					effect: {
						filter(event, player) {
							return event.source?.isIn();
						},
						check(event, player) {
							if (get.attitude(player, event.player) > 0) return true;
							if (get.effect(event.source, { name: "draw" }, player, player) * 3 + event.num * get.damageEffect(player, event.source, player, event.nature) > 0) return true;
							return event.source.hasSkillTag("nogain");
						},
						logTarget: "source",
						content() {
							lib.skill.old_olhedao.tianshuClear(event.name, player);
							trigger.cancel();
							trigger.source.draw(3);
						},
					},
				},
			],
			//清理
			tianshuClear(skill, player, num = 1) {
				if (num > 0 && get.info(skill)?.nopop) {
					game.broadcastAll(
						(player, skill) => {
							delete lib.skill[skill].nopop;
							lib.skill[skill].markimage = "image/card/tianshu1.png";
							if (player.marks[skill]) player.marks[skill].setBackgroundImage(lib.skill[skill].markimage);
						},
						player,
						skill
					);
					player.update();
				}
				player.storage[skill][0] -= num;
				player[player.storage[skill][0] <= 0 ? "removeSkill" : "markSkill"](skill);
			},
			subSkill: {
				hand: {
					charlotte: true,
					onremove: true,
					markimage: "image/card/handcard.png",
					mod: {
						maxHandcard: (player, num) => num + player.countMark("old_olhedao_hand"),
					},
					intro: { content: "手牌上限+#" },
				},
				effect: {
					charlotte: true,
					onremove: true,
					mod: {
						targetInRange(card, player, target) {
							if (player.getStorage("old_olhedao_effect").includes(target)) return true;
						},
						cardUsableTarget(card, player, target) {
							if (player.getStorage("old_olhedao_effect").includes(target)) return Infinity;
						},
					},
					intro: {
						name: "天书",
						content: "对$使用牌无距离和任何次数限制",
					},
					trigger: { player: "useCard1" },
					filter(event, player) {
						return event.addCount !== false && Array.isArray(event.targets) && event.targets.some(target => player.getStorage("olhedao_effect").includes(target));
					},
					forced: true,
					popup: false,
					silent: true,
					firstDo: true,
					async content(event, trigger, player) {
						trigger.addCount = false;
						player.getStat("card")[trigger.card.name]--;
					},
				},
			},
			ai: {
				threaten: 4,
				combo: "old_olqingshu",
			},
		},
		old_olqingshu: {
			audio: "olqingshu",
			trigger: {
				global: "phaseBefore",
				player: ["enterGame", "phaseZhunbeiBegin", "phaseJieshuBegin"],
			},
			filter(event, player) {
				return event.name !== "phase" || game.phaseNumber === 0;
			},
			forced: true,
			async content(event, trigger, player) {
				const FromItems = lib.skill.old_olhedao.tianshuTrigger.slice();
				const froms = (
					await player
						.chooseButton(["青书：请选择“天书”时机", [FromItems.randomGets(3).map(item => [item, item.name]), "textbutton"]], true)
						.set("ai", () => 1 + Math.random())
						.forResult()
				).links;
				if (!froms?.length) return;
				const [from] = froms;
				const ToItems = lib.skill.old_olhedao.tianshuContent.filter(item => {
					return !item.filter || item.filter(from.name);
				});
				const tos = (
					await player
						.chooseButton(['###青书：请选择“天书”效果###<div class="text center">' + from.name + "</div>", [ToItems.randomGets(3).map(item => [item, item.name]), "textbutton"]], true)
						.set("ai", () => 1 + Math.random())
						.forResult()
				).links;
				if (!tos?.length) return;
				const [to] = tos;
				let skill;
				while (true) {
					skill = "old_olhedao_tianshu_" + Math.random().toString(36).slice(-8);
					if (!lib.skill[skill]) break;
				}
				game.broadcastAll(
					(skill, from, to) => {
						const { filter: filterFrom, ...otherFrom } = from.effect;
						const { filter: filterTo, ...otherTo } = to.effect;
						lib.skill[skill] = {
							nopop: true,
							old_olhedao: true,
							charlotte: true,
							init(player, skill) {
								player.storage[skill] ??= [0, []];
							},
							onremove: true,
							filter(...args) {
								return (filterFrom ? filterFrom(...args) : true) && (filterTo ? filterTo(...args) : true);
							},
							markimage: "image/card/tianshu2.png",
							intro: {
								markcount: (storage = [0]) => storage[0],
								content(storage = [0, []], player, book) {
									const [count, targets] = storage;
									if (!book) {
										return "查无此书";
									}
									return [
										`此书还可使用${count}次`,
										(() => {
											if (!get.info(book)?.nopop || [player, ...targets].some(i => i.isUnderControl(true))) {
												return lib.translate[`${book}_info`];
											}
											return "此书仍是个秘密";
										})(),
									]
										.map(str => `<li>${str}`)
										.join("<br>");
								},
							},
							...otherFrom,
							...otherTo,
						};
						lib.translate[skill] = "天书";
						lib.translate[`${skill}_info`] = `${from.name}，${to.name}。`;
						game.finishSkill(skill);
					},
					skill,
					from,
					to
				);
				player.addSkill(skill);
				lib.skill.old_olhedao.tianshuClear(skill, player, -3);
				const skills = player.getSkills(null, false, false).filter(skill => get.info(skill)?.old_olhedao);
				const num = skills.length - Math.max(1, player.countMark("old_olhedao"));
				if (num > 0) {
					const result = await player
						.chooseButton(["青书：选择失去" + get.cnNumber(num) + "册多余的“天书”", [skills.map(item => [item, "（剩余" + player.storage[item][0] + "次）" + lib.translate[item + "_info"]]), "textbutton"]], true, num)
						.set("ai", () => 1 + Math.random())
						.forResult();
					if (result?.bool && result.links?.length) player.removeSkill(result.links);
				}
			},
			ai: {
				threaten: 4,
				combo: "old_olhedao",
			},
		},
		old_olshoushu: {
			audio: "olshoushu",
			enable: "phaseUse",
			filter(event, player) {
				return (
					player.getSkills(null, false, false).some(skill => {
						return get.info(skill)?.old_olhedao && get.info(skill).nopop;
					}) && game.hasPlayer(target => target !== player)
				);
			},
			usable: 1,
			filterTarget: lib.filter.notMe,
			async content(event, trigger, player) {
				const { target } = event;
				const skills = player.getSkills(null, false, false).filter(skill => {
					return get.info(skill)?.old_olhedao && get.info(skill).nopop;
				});
				if (!skills.length) return;
				const result =
					skills.length > 1
						? await player
								.chooseButton(["授术：请选择你要授予" + get.translation(target) + "的天书", [skills.map(item => [item, get.translation(item + "_info")]), "textbutton"]], true)
								.set("ai", () => 1 + Math.random())
								.forResult()
						: { bool: true, links: skills };
				if (result?.bool && result.links?.length) {
					const [skill] = result.links;
					player.removeSkill(skill);
					target.addSkill(skill);
					target.storage[skill][1].add(player);
					lib.skill.old_olhedao.tianshuClear(skill, target, -1);
				}
			},
			ai: {
				order: 1,
				result: { target: 1 },
				combo: "old_olhedao",
			},
		},

		//牵招
		old_olkuansai: {
			audio: "olkuansai",
			trigger: {
				global: "useCardToPlayered",
			},
			filter(event, player) {
				return event.isFirstTarget && event.targets.length >= player.getHp();
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt(event.name.slice(0, -5)), "令其中一个目标选择一项：1.交给你一张牌；2.令你回复1点体力。", (card, player, target) => {
						if (!_status.event.targets.includes(target)) {
							return false;
						}
						//自己满血时第二项无从生效：自己不能把牌交给自己，其他人也只有交牌一条路
						if (player.isHealthy()) {
							return target != player && target.countCards("eh") > 0;
						}
						return true;
					})
					.set("targets", trigger.targets)
					.set("ai", target => {
						const player = get.player();
						const att = get.attitude(player, target);
						if (att > 0) {
							return 1;
						}
						return (1 - att) / Math.sqrt(1 + target.countCards("he"));
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
				} = event;
				//自己不能把牌交给自己，目标是自己时只会走回复分支
				const position = "eh";
				const forced = player.isHealthy();
				const canGive = player != target && target.countCards(position) > 0;
				const str = `请交给其一张牌${forced ? "" : "或点击“取消”令其回复1点体力"}。`;
				const bool = !canGive
					? false
					: (
							await target
								.chooseToGive(player, `${get.translation(player)}对你发动了【款塞】`, str, position, forced)
								.set("ai", card => {
									const { player, target, recover } = get.event();
									if (recover) {
										return 0;
									}
									if (get.attitude(player, target) > 0) {
										return get.value(card, player) - get.value(card, target);
									}
									if (get.tag(card, "recover")) {
										return -1;
									}
									return 6.5 - get.value(card);
								})
								.set(
									"recover",
									(() => {
										if (forced) {
											return false;
										}
										var recoverEff = get.recoverEffect(player, target, target);
										var att = get.attitude(target, player);
										if (att < 0) {
											if (recoverEff >= 0) {
												return true;
											}
											if (
												target.hasCard(card => {
													return (get.value(card) < 6.5 && !get.tag(card, "recover")) || get.value(card) <= 0.05;
												}, position)
											) {
												return false;
											}
										} else {
											if (recoverEff > 0) {
												return true;
											}
											if (
												target.hasCard(card => {
													return get.value(card, target) < get.value(card, player);
												}, position)
											) {
												return false;
											}
										}
										return true;
									})()
								)
								.forResult()
						).bool;
				if (!bool) {
					await player.recover(target);
				}
			},
		},

		//芮姬
		old_qiaoli: {
			audio: "qiaoli",
			enable: "phaseUse",
			viewAs: {
				name: "juedou",
				old_qiaoli: true,
			},
			filterCard(card, player) {
				if (get.type(card) != "equip") {
					return false;
				}
				const event = _status.event;
				return true;
			},
			viewAsFilter(player) {
				return (
					player.isPhaseUsing() &&
					player.hasCard(function (card) {
						return lib.skill.old_qiaoli.filterCard(card, player);
					}, "hes")
				);
			},
			check(card) {
				if (get.position(card) == "e") {
					return 7.5 - get.value(card);
				}
				return 12 - _status.event.player.getUseValue(card);
			},
			position: "hes",
			async precontent(event, trigger, player) {
				const subtype = get.subtype(event.result.cards[0]) || "equip";
				player.addTempSkill("old_qiaoli_norespond");
				player.addTempSkill("old_qiaoli_effect");
			},
			ai: {
				directHit_ai: true,
				skillTagFilter(player, tag, arg) {
					return arg && arg.card && arg.card.name == "juedou" && _status.event.skill == "old_qiaoli";
				},
			},
			subSkill: {
				norespond: {
					charlotte: true,
					trigger: { player: "useCard1" },
					filter(event, player) {
						return event.card.old_qiaoli && get.subtype(event.cards[0]) != "equip1";
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						trigger.directHit.addArray(game.players);
						game.log(trigger.card, "不可被响应");
					},
				},
				effect: {
					charlotte: true,
					trigger: {
						player: "useCardAfter",
					},
					filter(event, player) {
						return event.card && event.cards && event.card.old_qiaoli && get.subtype(event.cards[0]) == "equip1";
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						const card = trigger.cards[0];
						let num = 1;
						const info = get.info(card, false);
						if (info && info.distance && typeof info.distance.attackFrom == "number") {
							num -= info.distance.attackFrom;
						}
						const result = await player.draw({ num }).forResult();
						let { cards } = result;
						if (get.itemtype(cards) != "cards") {
							return;
						}
						const hs = player.getCards("h");
						cards = cards.filter(function (card) {
							return hs.includes(card);
						});
						if (!cards.length) {
							return;
						}
						if (_status.connectMode) {
							game.broadcastAll(function () {
								_status.noclearcountdown = true;
							});
						}
						const given_map = {};
						while (cards.some(card => !card.hasGaintag("old_qiaoli_given"))) {
							const result = await player
								.chooseCardTarget({
									filterCard(card) {
										return get.event().cards.includes(card) && !card.hasGaintag("old_qiaoli_given");
									},
									cards,
									filterTarget: lib.filter.notMe,
									selectCard: [1, cards.length],
									prompt: "巧力：是否将获得的牌分配给其他角色？",
									ai1(card) {
										return -1;
									},
									ai2(target) {
										return -1;
									},
									allowChooseAll: true,
								})
								.forResult();
							if (result.bool && result.cards?.length && result.targets?.length) {
								const {
									cards,
									targets: [target],
								} = result;
								player.addGaintag(cards, "old_qiaoli_given");
								const id = target.playerid;
								given_map[id] ??= [];
								given_map[id].addArray(cards);
							} else {
								break;
							}
						}
						if (_status.connectMode) {
							game.broadcastAll(function () {
								delete _status.noclearcountdown;
							});
							game.stopCountChoose();
						}
						const list = [];
						const loseCards = [];
						for (const i in given_map) {
							const source = (_status.connectMode ? lib.playerOL : game.playerMap)[i];
							const gain = given_map[source.playerid];
							player.line(source, "green");
							list.push([source, gain]);
							loseCards.push(...gain);
						}
						await game
							.loseAsync({
								gain_list: list,
								player,
								cards: loseCards,
								giver: player,
								animate: "giveAuto",
							})
							.setContent("gaincardMultiple");
					},
				},
			},
		},
		old_qingliang: {
			audio: "qingliang",
			trigger: {
				target: "useCardToTarget",
			},
			filter(event, player) {
				var bool1 = get.type2(event.card) == "basic";
				var bool2 = get.type2(event.card) == "trick";
				if (!bool1 && !bool2) {
					return false;
				}
				return player != event.player && player.countCards("h") > 0;
			},
			usable: 1,
			logTarget: "player",
			check(event, player) {
				if (get.attitude(player, event.player) > 0 || event.player.hasSkillTag("nogain")) {
					return true;
				}
				const eff = get.effect(player, event.card, event.player, player);
				if (eff >= 0) {
					return false;
				}
				const suits = [],
					banned = [],
					hs = player.getCards("h");
				for (const i of hs) {
					const suit = get.suit(i, player);
					suits.add(suit);
					if (!lib.filter.cardDiscardable(i, player, "old_qingliang")) {
						banned.add(suit);
					}
				}
				suits.removeArray(banned);
				for (const i of suits) {
					const cards = player.getCards("h", function (card) {
						return get.suit(card, player) == i;
					});
					if (-eff / 2 - get.value(cards, player) > 0) {
						return true;
					}
				}
				return false;
			},
			async content(event, trigger, player) {
				await player.showHandcards(get.translation(player) + "发动了【清靓】");
				const suits = [],
					banned = [],
					hs = player.getCards("h");
				for (const i of hs) {
					const suit = get.suit(i, player);
					suits.add(suit);
					if (!lib.filter.cardDiscardable(i, player, "old_qingliang")) {
						banned.add(suit);
					}
				}
				let result;
				if (suits.length > banned.length) {
					result = await player
						.chooseControl({
							choiceList: ["和" + get.translation(trigger.player) + "各摸一张牌", "弃置一种花色的所有手牌，令" + get.translation(trigger.card) + "对自己无效"],
							ai() {
								const player = _status.event.player,
									event = _status.event.getTrigger();
								if (get.attitude(player, event.player) > 0 || event.player.hasSkillTag("nogain")) {
									return 0;
								}
								return 1;
							},
						})
						.forResult();
					suits.removeArray(banned);
					suits.sort();
				} else {
					result = { index: 0 };
				}
				if (result.index == 0) {
					await game.asyncDraw([player, trigger.player]);
				} else {
					if (suits.length == 1) {
						result = { control: suits[0] };
					} else {
						result = await player
							.chooseControl({
								controls: suits,
								prompt: "清靓：选择弃置一种花色的所有牌",
								ai() {
									const player = _status.event.player,
										list = _status.event.controls.slice(0);
									const gett = function (suit) {
										const cards = player.getCards("h", function (card) {
											return get.suit(card, player) == suit;
										});
										return get.value(cards);
									};
									return list.sort(function (b, a) {
										return gett(b) - gett(a);
									})[0];
								},
							})
							.forResult();
					}
					const cards = player.getCards("h", function (card) {
						return get.suit(card) == result.control;
					});
					if (cards.length) {
						await player.modedDiscard(cards);
					}
					trigger.targets.remove(player);
					trigger.getParent().triggeredTargets2.remove(player);
					trigger.untrigger();
				}
			},
		},

		//OL彭羕
		old_oltuishi: {
			audio: "oltuishi",
			mod: {
				wuxieJudgeEnabled: () => false,
				wuxieEnabled: () => false,
				cardEnabled: card => {
					if (card.name == "wuxie") return false;
				},
				targetInRange: card => {
					if (card.storage && card.storage.old_oltuishi) return true;
				},
				aiValue: (player, card, val) => {
					if (card.name == "wuxie") return 0;
					var num = get.number(card);
					if ([1, 11, 12, 13].includes(num)) return val * 1.1;
				},
				aiUseful: (player, card, val) => {
					if (card.name == "wuxie") return 0;
					var num = get.number(card);
					if ([1, 11, 12, 13].includes(num)) return val * 1.1;
				},
				aiOrder: (player, card, order) => {
					if (get.name(card) == "sha" && player.hasSkill("old_oltuishi_unlimit")) order += 9;
					var num = get.number(card);
					if ([1, 11, 12, 13].includes(num)) order += 3;
					return order;
				},
			},
			trigger: { player: "useCardAfter" },
			forced: true,
			filter(event) {
				const num = get.number(event.card);
				return [1, 11, 12, 13].includes(num);
			},
			content() {
				player.draw(2);
				player.addSkill("old_oltuishi_unlimit");
			},
			subSkill: {
				unlimit: {
					charlotte: true,
					mod: {
						cardUsable: () => Infinity,
						targetInRange: () => true,
					},
					trigger: { player: "useCard1" },
					forced: true,
					popup: false,
					silent: true,
					firstDo: true,
					content() {
						player.removeSkill("old_oltuishi_unlimit");
						var card = trigger.card;
						if (!card.storage) card.storage = {};
						card.storage.old_oltuishi = true;
						if (trigger.addCount !== false) {
							trigger.addCount = false;
							player.getStat("card")[card.name]--;
						}
					},
					mark: true,
					intro: { content: "使用的下一张牌无距离次数限制" },
				},
			},
		},

		//ol费祎
		old_hezhong: {
			audio: "hezhong",
			trigger: {
				player: "loseAfter",
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			filter(event, player) {
				if (player.countCards("h") != 1 || typeof get.number(player.getCards("h")[0], player) != "number") {
					return false;
				}
				if (player.getStorage("old_hezhong_used").length > 1) {
					return false;
				}
				let gain = 0,
					lose = 0;
				if (event.getg) {
					gain = event.getg(player).length;
				}
				if (event.getl) {
					lose = event.getl(player).hs.length;
				}
				return gain != lose;
			},
			prompt2(event, player) {
				let str = "展示最后一张手牌并摸一张牌";
				let list = player.getStorage("old_hezhong_used");
				if (list.length < 2) {
					str += "，然后令本回合使用点数";
					if (!list.includes("max")) {
						str += "大于";
					}
					if (!list.length) {
						str += "或";
					}
					if (!list.includes("min")) {
						str += "小于";
					}
					str += get.number(player.getCards("h")[0], player);
					str += "的普通锦囊牌额外结算一次";
				}
				return str;
			},
			frequent: true,
			async content(event, trigger, player) {
				await player.showHandcards(get.translation(player) + "发动了【和衷】");
				event.num = get.number(player.getCards("h")[0], player);
				await player.draw();
				let result;
				if (player.getStorage("old_hezhong_used").includes("max")) {
					event._result = { index: 1 };
					result = event._result;
				} else if (player.getStorage("old_hezhong_used").includes("min")) {
					event._result = { index: 0 };
					result = event._result;
				} else {
					result = await player
						.chooseControl()
						.set("choiceList", ["本回合使用点数大于" + event.num + "的普通锦囊牌额外结算一次", "本回合使用点数小于" + event.num + "的普通锦囊牌额外结算一次"])
						.set("ai", () => {
							var player = _status.event.player;
							var num = _status.event.num;
							if (
								player.getCards("h").reduce(function (num, card) {
									return num + (get.number(card, player) || 0);
								}, 0) >
								num * 2
							) {
								return 0;
							}
							return 1;
						})
						.set("num", event.num)
						.forResult();
				}
				const skill = "old_hezhong_" + result.index;
				player.addTempSkill(skill);
				player.addTempSkill("old_hezhong_used");
				player.markAuto("old_hezhong_used", ["max", "min"][result.index]);
				player.markAuto(skill, [event.num]);
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
				0: {
					charlotte: true,
					onremove: true,
					marktext: "＞",
					intro: {
						markcount: list => {
							return list.reduce((str, num) => {
								return str + get.strNumber(num);
							}, "");
						},
						content: "本回合使用点数大于$的普通锦囊牌额外结算一次",
					},
					audio: "hezhong",
					trigger: { player: "useCard" },
					filter(event, player) {
						if (get.type(event.card) != "trick") {
							return false;
						}
						if (!event.targets.length) {
							return false;
						}
						var num = get.number(event.card, player);
						return typeof num == "number" && player.getStorage("old_hezhong_0").some(numx => num > numx);
					},
					forced: true,
					content() {
						trigger.effectCount++;
						game.log(trigger.card, "额外结算一次");
					},
					ai: {
						effect: {
							player_use(card, player, target) {
								if (card.name == "tiesuo" && (!player.storage.counttrigger || !player.storage.counttrigger.old_hezhong_0)) {
									return "zerotarget";
								}
							},
						},
					},
				},
				1: {
					charlotte: true,
					onremove: true,
					marktext: "<",
					intro: {
						markcount: list => {
							return list.reduce((str, num) => {
								return str + get.strNumber(num);
							}, "");
						},
						content: "本回合使用点数小于$的普通锦囊牌额外结算一次",
					},
					audio: "hezhong",
					trigger: { player: "useCard" },
					filter(event, player) {
						if (get.type(event.card) != "trick") {
							return false;
						}
						if (!event.targets.length) {
							return false;
						}
						var num = get.number(event.card, player);
						return typeof num == "number" && player.getStorage("old_hezhong_1").some(numx => num < numx);
					},
					forced: true,
					content() {
						trigger.effectCount++;
						game.log(trigger.card, "额外结算一次");
					},
					ai: {
						effect: {
							player_use(card, player, target) {
								if (card.name == "tiesuo" && (!player.storage.counttrigger || !player.storage.counttrigger.old_hezhong_1)) {
									return "zerotarget";
								}
							},
						},
					},
				},
			},
		},

		//ol胡金定
		old_olchongshen: {
			audio: "olchongshen",
			locked: false,
			enable: "chooseToUse",
			filterCard(card) {
				return get.itemtype(card) == "card" && card.hasGaintag("old_olchongshen");
			},
			position: "h",
			viewAs: {
				name: "shan",
			},
			viewAsFilter(player) {
				if (!player.countCards("h", card => card.hasGaintag("old_olchongshen") && get.color(card) == "red")) return false;
			},
			prompt: "将本轮得到的牌当作【闪】使用",
			check(card) {
				return 7 - get.value(card);
			},
			ai: {
				order: 2,
				respondShan: true,
				skillTagFilter(player, tag, arg) {
					if (arg == "respond" || !player.countCards("h", card => _status.connectMode || (card.hasGaintag("old_olchongshen") && get.color(card) == "red"))) return false;
				},
				effect: {
					target(card, player, target, current) {
						if (get.tag(card, "respondShan") && current < 0) return 0.6;
					},
				},
				basic: {
					useful: (card, i) => {
						let player = _status.event.player,
							basic = [7, 5.1, 2],
							num = basic[Math.min(2, i)];
						if (player.hp > 2 && player.hasSkillTag("maixie")) num *= 0.57;
						if (player.hasSkillTag("freeShan", false, null, true) || player.getEquip("rewrite_renwang")) num *= 0.8;
						return num;
					},
					value: [7, 5.1, 2],
				},
				result: {
					player: 1,
				},
			},
			group: "old_olchongshen_mark",
			mod: {
				aiValue(player, card, num) {
					if (get.name(card) != "shan" && get.itemtype(card) == "card" && (!card.hasGaintag("old_olchongshen") || get.color(card) != "red")) return;
					let cards = player.getCards("hs", card => get.name(card) == "shan" || card.hasGaintag("old_olchongshen"));
					cards.sort((a, b) => (get.name(b) == "shan" ? 1 : 2) - (get.name(a) == "shan" ? 1 : 2));
					const geti = () => {
						if (cards.includes(card)) return cards.indexOf(card);
						return cards.length;
					};
					if (get.name(card) == "shan") return Math.min(num, [6, 4, 3][Math.min(geti(), 2)]) * 0.6;
					return Math.max(num, [6.5, 4, 3][Math.min(geti(), 2)]);
				},
				aiUseful() {
					return lib.skill.old_olchongshen.mod.aiValue.apply(this, arguments);
				},
				ignoredHandcard(card, player) {
					if (card.hasGaintag("old_olchongshen")) return true;
				},
				cardDiscardable(card, player, name) {
					if (name == "phaseDiscard" && card.hasGaintag("old_olchongshen")) return false;
				},
			},
			init(player) {
				if (game.phaseNumber > 0) {
					const hs = player.getCards("h"),
						history = player.getAllHistory();
					let cards = [];
					for (let i = history.length - 1; i >= 0; i--) {
						for (const evt of history[i].gain) {
							cards.addArray(evt.cards);
						}
						if (history[i].isRound) break;
					}
					cards = cards.filter(i => hs.includes(i));
					if (cards.length) player.addGaintag(cards, "old_olchongshen");
				}
			},
			onremove(player) {
				player.removeGaintag("old_olchongshen");
			},
			subSkill: {
				mark: {
					charlotte: true,
					trigger: {
						player: "gainBegin",
						global: "roundStart",
					},
					filter(event, player) {
						return event.name == "gain" || game.roundNumber > 1;
					},
					forced: true,
					popup: false,
					content() {
						if (trigger.name == "gain") trigger.gaintag.add("old_olchongshen");
						else player.removeGaintag("old_olchongshen");
					},
				},
			},
		},

		//陆郁生
		old_olcangxin: {
			audio: "olcangxin",
			trigger: {
				player: "damageBegin4",
			},
			checkx(event, player) {
				var target = event.source;
				return get.damageEffect(player, target, player) <= 0;
			},
			forced: true,
			async content(event, trigger, player) {
				const cards = get.bottomCards(3, true);
				const result = await player
					.chooseButton(["###藏心：请选择要弃置的牌###若以此法弃置了红桃牌，则减少弃置红桃牌数的伤害", cards], [0, cards.length], true, "allowChooseAll")
					.set("ai", function (button) {
						if (!_status.event.bool && get.suit(button.link, false) == "heart") {
							return 0;
						}
						if (get.suit(button.link, false) != "heart") {
							return 1;
						}
						const num = get.event().getTrigger().num;
						if (num > ui.selected.buttons.filter(but => get.suit(but.link, false) == "heart").length) {
							return 1;
						}
						return 0;
					})
					.set("bool", lib.skill.old_olcangxin.checkx(trigger, player))
					.forResult();
				if (!result.bool) {
					return;
				}
				player.$throw(result.links, 1000);
				await game.cardsDiscard(result.links);
				const num = result.links.filter(card => get.suit(card, false) == "heart").length;
				if (num) {
					trigger.num -= Math.min(trigger.num, num);
				}
				await game.delayx();
			},
			group: "old_olcangxin_yingzi",
			subSkill: {
				yingzi: {
					audio: "olcangxin",
					trigger: {
						player: "phaseDrawBegin",
					},
					forced: true,
					async content(event, trigger, player) {
						const cards = get.bottomCards(3, true);
						await player.showCards(cards, get.translation(player) + "发动了【藏心】");
						const num = cards.filter(card => get.suit(card, false) == "heart").length;
						if (num) {
							await player.draw(num);
						}
					},
				},
			},
		},

		//王衍
		old_cihuang: {
			audio: "cihuang",
			trigger: { global: ["eventNeutralized", "shaMiss"] },
			direct: true,
			filter(event, player) {
				if (event.player != _status.currentPhase || !event.targets || event.targets.length != 1 || event.type != "card") {
					return false;
				}
				return lib.skill.old_cihuang.getList(player, event.player, true);
			},
			getList(player, target, bool) {
				const natures = lib.inpile_nature.slice(0);
				const tricks = [];
				for (const name of lib.inpile) {
					const info = lib.card[name];
					if (!info || info.type != "trick" || info.notarget || (info.selectTarget && info.selectTarget != 1 && (info.selectTarget != -1 || !info.toself))) {
						continue;
					}
					tricks.push(name);
				}
				for (const evt of player.getRoundHistory("useCard")) {
					if (evt.skill != "old_cihuang") {
						continue;
					}
					const name = evt.card?.name;
					if (name == "sha") {
						if (evt.card.nature) {
							natures.remove(evt.card.nature);
						}
					} else if (name) {
						tricks.remove(name);
					}
				}
				const vcards = [];
				for (const nature of natures) {
					const card = { name: "sha", nature, isCard: true };
					if (player.canUse(card, target, false)) {
						if (bool) {
							return true;
						}
						vcards.push(["基本", "", "sha", nature]);
					}
				}
				for (const name of tricks) {
					const card = { name, isCard: true };
					if (player.canUse(card, target, false)) {
						if (bool) {
							return true;
						}
						vcards.push(["锦囊", "", name]);
					}
				}
				return bool ? false : vcards;
			},
			async content(event, trigger, player) {
				const target = trigger.player;
				const list = lib.skill.old_cihuang.getList(player, target);
				if (!list.length) {
					return;
				}
				const result = await player
					.chooseButton([get.prompt("old_cihuang", target), '<div class="text center">视为对' + get.translation(target) + "使用以下的一张牌</div>", [list, "vcard"]])
					.set("ai", button => {
						const player = _status.event.player;
						const target = _status.event.getTrigger().player;
						const card = {
							name: button.link[2],
							nature: button.link[3],
							storage: { old_cihuang: true },
						};
						let eff = get.effect(target, card, player, player);
						if (card.name == "jiedao" && get.attitude(player, target) > 0) {
							eff -= 10;
						}
						return eff;
					})
					.forResult();
				if (!result?.bool || !result.links?.length) {
					return;
				}
				const link = result.links[0];
				const card = {
					name: link[2],
					nature: link[3],
					isCard: true,
					storage: { old_cihuang: true },
				};
				const next = player.useCard(card, target, "nowuxie", "old_cihuang");
				next.directHit = [target];
				await next;
			},
			ai: {
				directHit_ai: true,
				skillTagFilter(player, tag, arg) {
					return !!arg?.card?.storage?.old_cihuang;
				},
			},
		},
		old_sanku: {
			audio: "sanku",
			trigger: { player: "dying" },
			forced: true,
			async content(event, trigger, player) {
				await player.loseMaxHp();
				const num = player.maxHp - player.hp;
				if (num > 0) {
					await player.recover(num);
				}
			},
			ai: { halfneg: true },
		},

		//滕芳兰
		old_luochong: {
			audio: "luochong",
			trigger: { player: ["phaseZhunbeiBegin", "damageEnd"] },
			filter(event, player) {
				var storage1 = player.storage.old_luochong_round,
					storage2 = player.getStorage("old_luochong");
				if (!storage1) {
					storage1 = [[]];
				}
				for (var i = 0; i < 4; i++) {
					if (
						!storage1[0].includes(i) &&
						!storage2.includes(i) &&
						game.hasPlayer(function (current) {
							return lib.skill.old_luochong.filterx[i](current);
						})
					) {
						return true;
					}
				}
				return false;
			},
			filterx: [target => target.isDamaged(), () => true, target => target.countCards("he") > 0, () => true],
			onremove: true,
			async cost(event, trigger, player) {
				let choiceList = ["令一名角色回复1点体力。", "令一名角色失去1点体力。", "令一名角色弃置两张牌。", "令一名角色摸两张牌并可以将这些牌分配任意名角色。"],
					list = [];
				let storage1 = player.getStorage("old_luochong_round", null),
					storage2 = player.getStorage("old_luochong");
				if (!storage1) {
					storage1 = [[]];
				}
				for (let i = 0; i < 4; i++) {
					if (storage2.includes(i)) {
						choiceList[i] = ["deleted", `<span style="text-decoration: line-through; opacity:0.5; ">${choiceList[i]}</span>`];
					} else if (
						storage1[0].includes(i) ||
						!game.hasPlayer(function (current) {
							return lib.skill.old_luochong.filterx[i](current);
						})
					) {
						choiceList[i] = ["used", `<span style="opacity:0.5;">${choiceList[i]}</span>`];
					} else {
						choiceList[i] = [i, choiceList[i]];
						list.push(i);
					}
				}
				if (!list.length) {
					return;
				}
				list.push("cancel2");
				let gett = choice => {
					if (choice == "cancel2") {
						return 0.1;
					}
					let max = 0,
						func = [
							target => {
								if (target.isDamaged()) {
									max = Math.max(max, get.recoverEffect(target, player, player));
								}
							},
							target => {
								max = Math.max(max, get.effect(target, { name: "losehp" }, player, player));
							},
							target => {
								let num = target.countDiscardableCards(player, "he");
								if (num > 0) {
									max = Math.max(max, Math.sqrt(Math.min(2, num)) * get.effect(target, { name: "guohe_copy2" }, player, player));
								}
							},
							target => {
								max = Math.max(max, 2 * get.effect(target, { name: "draw" }, player, player));
							},
						][choice];
					game.countPlayer(current => {
						func(current);
					});
					return max;
				};
				const choice = list.sort((a, b) => {
					return gett(b) - gett(a);
				})[0];
				const { bool, targets, links } = await player
					.chooseButtonTarget({
						createDialog: [get.prompt(event.skill), [choiceList, "textbutton"]],
						filterButton(button) {
							return typeof button.link == "number";
						},
						choice: choice,
						complexTarget: true,
						filterTarget(card, player, target) {
							const buttons = ui.selected.buttons;
							if (!buttons?.length || typeof buttons[0].link != "number") {
								return false;
							}
							const filter = lib.skill.old_luochong.filterx[buttons[0].link];
							return filter(target);
						},
						ai1(button) {
							if (button.link == get.event().choice) {
								return 1;
							}
							return 0;
						},
						ai2(target) {
							const buttons = ui.selected.buttons;
							if (!buttons?.length || typeof buttons[0].link != "number") {
								return 0;
							}
							let filter = [
								(player, target) => {
									return get.recoverEffect(target, player, player);
								},
								(player, target) => {
									return get.effect(target, { name: "losehp" }, player, player);
								},
								(player, target) => {
									return get.effect(target, { name: "guohe_copy2" }, player, player) * Math.sqrt(Math.min(2, target.countCards("he")));
								},
								(player, target) => {
									return 2 * get.effect(target, { name: "draw" }, player, player);
								},
							][buttons[0].link];
							return filter(get.player(), target);
						},
					})
					.forResult();
				event.result = {
					bool: bool,
					targets: targets,
					cost_data: links,
				};
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
					cost_data: [index],
				} = event;
				if (player != target) {
					player.addExpose(0.2);
				}
				player.addTempSkill("old_luochong_round", "roundStart");
				if (!player.getStorage("old_luochong_round", null)) {
					player.setStorage("old_luochong_round", [[]]);
				}
				player.storage.old_luochong_round[0].push(index);
				switch (index) {
					case 0:
						await target.recover();
						break;
					case 1:
						await target.loseHp();
						break;
					case 2:
						await target.chooseToDiscard(true, "he", 2);
						break;
					case 3:
						await target.draw(2);
						let evt = target.getHistory("gain", evt => evt.getParent(2) == event)[0];
						if (!evt || !evt.cards || evt.cards.length === 0) break;
						let cardsToGive = evt.cards.slice();
						if (!game.hasPlayer(p => p != target)) break;
						let given_map = [];
						let remaining = cardsToGive.length;
						target.addGaintag(cardsToGive, "old_luochong_given");
						while (remaining > 0 && target.hasCard(card => card.hasGaintag && card.hasGaintag("old_luochong_given"), "h")) {
							const result = await target
								.chooseCardTarget({
									filterCard(card) {
										return card.hasGaintag && card.hasGaintag("old_luochong_given");
									},
									selectCard: [1, remaining],
									filterTarget: lib.filter.notMe,
									prompt: "落宠：请选择要分配的卡牌和目标",
									prompt2: `（还可分配 ${remaining} 张）`,
									ai1(card) {
										return card.name == "du" ? 1 : 0;
									},
									ai2(target) {
										const player = get.event().player;
										const card = ui.selected.cards[0];
										if (card) return get.value(card, target) * get.attitude(player, target);
										return 0;
									},
								})
								.forResult();
							if (result?.bool && result?.cards?.length && result?.targets?.length) {
								const { cards } = result;
								remaining -= cards.length;
								const targetPlayer = result.targets[0];
								if (given_map.some(i => i[0] == targetPlayer)) {
									given_map[given_map.indexOf(given_map.find(i => i[0] == targetPlayer))][1].addArray(cards);
								} else {
									given_map.push([targetPlayer, cards]);
								}
								cards.forEach(c => {
									if (c && c.removeGaintag) c.removeGaintag("old_luochong_given");
								});
							} else {
								break;
							}
						}
						cardsToGive.forEach(c => {
							if (c && c.removeGaintag) c.removeGaintag("old_luochong_given");
						});
						if (given_map.length) {
							await game
								.loseAsync({
									gain_list: given_map,
									player: target,
									cards: given_map.slice().flatMap(list => list[1]),
									giver: target,
									animate: "giveAuto",
								})
								.setContent("gaincardMultiple");
						}
						break;
				}
			},
			subSkill: {
				round: {
					charlotte: true,
					onremove: true,
				},
			},
		},
		old_aichen: {
			audio: "aichen",
			trigger: { player: "dying" },
			forced: true,
			filter(event, player) {
				return player.hasSkill("old_luochong", null, null, false) && player.getStorage("old_luochong").length < 3;
			},
			async content(event, trigger, player) {
				await player.recoverTo(1);
				let list = [];
				let choiceList = ["令一名角色回复1点体力。", "令一名角色失去1点体力。", "令一名角色弃置两张牌。", "令一名角色摸两张牌并可以将这些牌分配任意名角色。"];
				let storage2 = player.getStorage("old_luochong");
				for (let i = 0; i < 4; i++) {
					if (storage2.includes(i)) {
						choiceList[i] = `<span style="text-decoration: line-through; opacity:0.5;">${choiceList[i]}</span>`;
					} else {
						list.push("选项" + get.cnNumber(i + 1, true));
					}
				}
				if (list.length === 0) return;
				const result = await player
					.chooseControl(list)
					.set("prompt", "哀尘：选择一个〖落宠〗的选项并执行")
					.set("choiceList", choiceList)
					.set("ai", function () {
						let controls = _status.event.controls.slice(0);
						let priority = ["选项三", "选项四", "选项二", "选项一"];
						for (let opt of priority) {
							if (controls.includes(opt)) return opt;
						}
						return 0;
					})
					.forResult();

				let index = ["选项一", "选项二", "选项三", "选项四"].indexOf(result.control);
				if (index === -1) return;
				let target = null;
				switch (index) {
					case 0: // 回复
						const targets0 = await player
							.chooseTarget("选择一名受伤的角色", (card, player, target) => target.isDamaged())
							.set("ai", target => get.recoverEffect(target, player, player))
							.forResult();
						target = targets0.targets[0];
						break;
					case 1: // 失去体力
						const targets1 = await player
							.chooseTarget("选择一名角色", () => true)
							.set("ai", target => get.effect(target, { name: "losehp" }, player, player))
							.forResult();
						target = targets1.targets[0];
						break;
					case 2: // 弃牌
						const targets2 = await player
							.chooseTarget("选择一名有手牌或装备的角色", (card, player, target) => target.countCards("he") > 0)
							.set("ai", target => get.effect(target, { name: "guohe_copy2" }, player, player) * Math.sqrt(Math.min(2, target.countCards("he"))))
							.forResult();
						target = targets2.targets[0];
						break;
					case 3: // 摸牌分配（目标可以是任意角色）
						const targets3 = await player
							.chooseTarget("选择一名角色", () => true)
							.set("ai", target => 2 * get.effect(target, { name: "draw" }, player, player))
							.forResult();
						target = targets3.targets[0];
						break;
				}
				if (!target) return;

				// 5. 执行选中的选项（完全复制落宠 content 中的逻辑）
				if (index === 0) {
					await target.recover();
				} else if (index === 1) {
					await target.loseHp();
				} else if (index === 2) {
					await target.chooseToDiscard(true, "he", 2);
				} else if (index === 3) {
					await target.draw(2);
					let evt = target.getHistory("gain", evt => evt.getParent(2) == event)[0];
					if (evt && evt.cards && evt.cards.length) {
						let cardsToGive = evt.cards.slice();
						if (game.hasPlayer(p => p != target)) {
							let given_map = [];
							let remaining = cardsToGive.length;
							target.addGaintag(cardsToGive, "old_luochong_given");
							while (remaining > 0 && target.hasCard(card => card.hasGaintag && card.hasGaintag("old_luochong_given"), "h")) {
								const giveResult = await target
									.chooseCardTarget({
										filterCard(card) {
											return card.hasGaintag && card.hasGaintag("old_luochong_given");
										},
										selectCard: [1, remaining],
										filterTarget: lib.filter.notMe,
										prompt: "哀尘：请选择要分配的卡牌和目标",
										prompt2: `（还可分配 ${remaining} 张）`,
										ai1(card) {
											return card.name == "du" ? 1 : 0;
										},
										ai2(target) {
											const player = get.event().player;
											const card = ui.selected.cards[0];
											if (card) return get.value(card, target) * get.attitude(player, target);
											return 0;
										},
									})
									.forResult();
								if (giveResult?.bool && giveResult?.cards?.length && giveResult?.targets?.length) {
									const { cards } = giveResult;
									remaining -= cards.length;
									const targetPlayer = giveResult.targets[0];
									if (given_map.some(i => i[0] == targetPlayer)) {
										given_map[given_map.indexOf(given_map.find(i => i[0] == targetPlayer))][1].addArray(cards);
									} else {
										given_map.push([targetPlayer, cards]);
									}
									cards.forEach(c => {
										if (c && c.removeGaintag) c.removeGaintag("old_luochong_given");
									});
								} else {
									break;
								}
							}
							cardsToGive.forEach(c => {
								if (c && c.removeGaintag) c.removeGaintag("old_luochong_given");
							});
							if (given_map.length) {
								await game
									.loseAsync({
										gain_list: given_map,
										player: target,
										cards: given_map.slice().flatMap(list => list[1]),
										giver: target,
										animate: "giveAuto",
									})
									.setContent("gaincardMultiple");
							}
						}
					}
				}

				// 6. 移去该选项
				player.markAuto("old_luochong", [index]);
				game.log(player, "移去了", "#g【落宠】", "的", "#y" + ["令一名角色回复1点体力", "令一名角色失去1点体力", "令一名角色弃置两张牌", "令一名角色摸两张牌并可以将这些牌分配任意名角色"][index], "的选项");
			},
			ai: {
				combo: "old_luochong",
				neg: true,
			},
		},

		//新杀武将
		//界限突破
		//钟会
		old_xinquanji: {
			audio: "xinquanji",
			trigger: {
				player: ["damageEnd"],
				global: ["gainAfter", "loseAsyncAfter"],
			},
			getIndex(event, player, triggername) {
				return event.name == "damage" ? event.num : 1;
			},
			filter(event, player) {
				if (event.name == "damage") {
					return event.num > 0;
				}
				if (event.name == "loseAsync") {
					if (event.type != "gain") {
						return false;
					}
					return game.hasPlayer(current => {
						if (current == player) {
							return false;
						}
						return event.getg?.(current).some(card => event.getl?.(player)?.cards2?.includes(card));
					});
				}
				if (player == event.player) {
					return false;
				}
				if (event.getParent().name == "gift") {
					return false;
				}
				return event.getl?.(player)?.cards2?.length;
			},
			frequent: true,
			async content(event, trigger, player) {
				await player.draw();
				const hs = player.getCards("h");
				if (!hs.length) {
					return;
				}
				const result = hs.length == 1 ? { bool: true, cards: hs } : await player.chooseCard("h", true, "选择一张手牌作为“权”").forResult();
				if (result?.bool && result?.cards?.length) {
					const next = player.addToExpansion(result.cards, player, "give");
					next.gaintag.add(event.name);
					await next;
				}
			},
			locked: false,
			onremove(player, skill) {
				const cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile(cards);
				}
			},
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			mod: {
				maxHandcard(player, num) {
					return num + player.getExpansions("old_xinquanji").length;
				},
			},
			ai: {
				maixie: true,
				maixie_hp: true,
				notemp: true,
				threaten: 0.8,
				effect: {
					target(card, player, target) {
						if (get.tag(card, "damage") && !target.storage.old_xinzili) {
							if (player.hasSkillTag("jueqing", false, target)) {
								return [1, -2];
							}
							if (!target.hasFriend()) {
								return;
							}
							if (target.hp >= 4) {
								return [0.5, get.tag(card, "damage") * 2];
							}
							if (!target.hasSkill("old_xinpaiyi") && target.hp > 1) {
								return [0.5, get.tag(card, "damage") * 1.5];
							}
							if (target.hp == 3) {
								return [0.5, get.tag(card, "damage") * 1.5];
							}
							if (target.hp == 2) {
								return [1, get.tag(card, "damage") * 0.5];
							}
						}
					},
				},
			},
		},
		old_xinzili: {
			derivation: "old_xinpaiyi",
			audio: "xinzili",
			trigger: { player: "phaseZhunbeiBegin" },
			forced: true,
			juexingji: true,
			skillAnimation: true,
			animationColor: "thunder",
			filter(event, player) {
				return player.getExpansions("old_xinquanji").length > 2;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.recover();
				await player.draw(2);
				await player.loseMaxHp();
				await player.addSkills("old_xinpaiyi");
			},
			ai: {
				combo: "old_xinquanji",
			},
		},
		old_xinpaiyi: {
			audio: "xinpaiyi",
			enable: "phaseUse",
			filter(event, player) {
				if (player.getStorage("old_xinpaiyi_used").length > 1) {
					return false;
				}
				return player.getExpansions("old_xinquanji").length > 0;
			},
			chooseButton: {
				check(button) {
					if (typeof button.link == "object") {
						return 1;
					}
					var player = _status.event.player,
						num = player.getExpansions("old_xinquanji").length - 1;
					if (button.link == 1) {
						if (
							game.countPlayer(function (current) {
								return get.damageEffect(current, player, player) > 0;
							}) < num
						) {
							return 0.5;
						}
						return 2;
					}
					if (num < 2) {
						return 0;
					}
					return 1;
				},
				dialog(event, player) {
					var dialog = ui.create.dialog("权计", "hidden");
					var table = document.createElement("div");
					table.classList.add("add-setting");
					table.style.margin = "0";
					table.style.width = "100%";
					table.style.position = "relative";
					var list = ["摸牌", "造成伤害"];
					dialog.add([
						list.map((item, i) => {
							return [i, item];
						}),
						"tdnodes",
					]);
					dialog.add(player.getExpansions("old_xinquanji"));
					return dialog;
				},
				select: 2,
				filter(button, player) {
					if (typeof button.link == "number" && player.getStorage("old_xinpaiyi_used").includes(button.link)) {
						return false;
					}
					if (ui.selected.buttons.length) {
						return typeof ui.selected.buttons[0].link != typeof button.link;
					}
					return true;
				},
				backup(links) {
					if (typeof links[0] == "object") {
						links.reverse();
					}
					var next = get.copy(lib.skill["old_xinpaiyi_backup" + links[0]]);
					next.card = links[1];
					return next;
				},
				prompt(links, player) {
					if (typeof links[0] == "object") {
						links.reverse();
					}
					var num = get.cnNumber(Math.max(1, player.getExpansions("old_xinquanji").length - 1)),
						card = get.translation(links[1]);
					if (links[0] == 0) {
						return "移去" + card + "并令一名角色摸" + num + "张牌";
					}
					return "移去" + card + "并对至多" + num + "名角色造成1点伤害";
				},
			},
			ai: {
				order: 1,
				result: { player: 1 },
				combo: "old_xinquanji",
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
				backup0: {
					audio: "xinpaiyi",
					filterCard: () => false,
					selectCard: -1,
					filterTarget: true,
					delay: false,
					async content(event, trigger, player) {
						const target = event.target;

						player.addTempSkill("old_xinpaiyi_used", "phaseUseEnd");
						player.markAuto("old_xinpaiyi_used", [0]);
						var card = lib.skill.old_xinpaiyi_backup.card;
						await player.loseToDiscardpile(card);
						await target.draw(Math.max(1, player.getExpansions("old_xinquanji").length)).forResult();
					},
					ai: {
						result: {
							target(player, target) {
								if (target.hasSkill("nogain")) {
									return 0;
								}
								if (player == target && !player.needsToDiscard()) {
									return 3;
								}
								return 1;
							},
						},
					},
				},
				backup1: {
					audio: "xinpaiyi",
					filterCard: () => false,
					selectCard: -1,
					filterTarget: true,
					delay: false,
					multitarget: true,
					multiline: true,
					selectTarget() {
						return [1, Math.max(1, _status.event.player.getExpansions("old_xinquanji").length - 1)];
					},
					async content(event, trigger, player) {
						const targets = event.targets;

						targets.sortBySeat();
						player.addTempSkill("old_xinpaiyi_used", "phaseUseEnd");
						player.markAuto("old_xinpaiyi_used", [1]);
						var card = lib.skill.old_xinpaiyi_backup.card;
						player.loseToDiscardpile(card);

						for (var i of targets) {
							await i.damage().forResult();
						}
					},
					ai: {
						tag: {
							damage: 1,
						},
						result: {
							target: -1.5,
						},
					},
				},
			},
		},

		//界徐庶
		old_rezhuhai: {
			audio: "rezhuhai",
			trigger: {
				global: "phaseJieshuBegin",
			},
			direct: true,
			filter(event, player) {
				return player != event.player && event.player.getHistory("sourceDamage").length > 0 && event.player.isIn() && (player.canUse("sha", event.player, false) || player.canUse("guohe", event.player));
			},
			async content(event, trigger, player) {
				const target = trigger.player;
				let result;

				let choiceList = ["视为对其使用一张【杀】", "视为对其使用一张【过河拆桥】"];
				let choices = [];
				if (player.canUse({ name: "sha" }, target, false)) {
					choices.push("选项一");
				} else {
					choiceList[0] = '<span style="opacity:0.5">' + choiceList[0] + "</span>";
				}
				if (player.canUse("guohe", target)) {
					choices.push("选项二");
				} else {
					choiceList[1] = '<span style="opacity:0.5">' + choiceList[1] + "</span>";
				}
				choices.push("cancel2");
				result = await player
					.chooseControl(choices)
					.set("choiceList", choiceList)
					.set("prompt", get.prompt("old_rezhuhai", target))
					.set("ai", function () {
						let controls = _status.event.controls;
						let eff1 = 0,
							eff2 = 0;
						let player = _status.event.player,
							target = _status.event.getTrigger().player;
						if (controls.includes("选项一")) {
							eff1 = get.effect(target, { name: "sha" }, player, player);
						}
						if (controls.includes("选项二")) {
							eff2 = get.effect(target, { name: "guohe" }, player, player);
						}
						if (eff1 > 0 && eff1 >= eff2) {
							return "选项一";
						}
						if (eff2 > 0) {
							return "选项二";
						}
						return "cancel2";
					})
					.forResult();

				if (result.control != "cancel2") {
					if (result.control == "选项一") {
						await player.useCard({ name: "sha", isCard: true }, target, "old_rezhuhai").forResult();
					} else {
						await player.useCard({ name: "guohe", isCard: true }, target, "old_rezhuhai").forResult();
					}
				}
			},
		},

		//群英荟萃
		//新杀尹夫人
		old_dcyongbi: {
			audio: "dcyongbi",
			enable: "phaseUse",
			filter(event, player) {
				return player.countCards("h") > 0 && game.hasPlayer(current => lib.skill.old_dcyongbi.filterTarget(null, player, current));
			},
			filterTarget(card, player, target) {
				return target != player && target.hasSex("male");
			},
			selectCard: -1,
			filterCard: true,
			position: "h",
			limited: true,
			skillAnimation: true,
			animationColor: "fire",
			discard: false,
			lose: false,
			async content(event, trigger, player) {
				const cards = event.cards;
				const target = event.target;
				player.awakenSkill(event.name);
				if (player.hasSkill("dcyingyu", null, null, false)) {
					player.storage.dcyingyu = true;
				}
				await player.give(cards, target);
				const list = [];
				for (const card of cards) {
					list.add(get.suit(card, player));
					if (list.length >= 3) {
						break;
					}
				}
				if (list.length >= 2) {
					player.addMark("old_dcyongbi_eff1", 2, false);
					player.addSkill("old_dcyongbi_eff1");
					target.addMark("old_dcyongbi_eff1", 2, false);
					target.addSkill("old_dcyongbi_eff1");
				}
				if (list.length >= 3) {
					player.addMark("old_dcyongbi_eff2", 2, false);
					player.addSkill("old_dcyongbi_eff2");
					target.addMark("old_dcyongbi_eff2", 2, false);
					target.addSkill("old_dcyongbi_eff2");
				}
			},
			ai: {
				order(item, player) {
					if (player.hasUnknown()) {
						return 0;
					}
					let list = [];
					for (let i of player.getCards("h")) {
						list.add(get.suit(i, player));
						if (list.length >= 3) {
							return 10;
						}
					}
					return 0;
				},
				result: {
					player: 1.8,
					target(player, target) {
						let zhu = get.zhu(player);
						if (zhu && get.attitude(player, zhu) > 0) {
							if (target == zhu) {
								return 4;
							}
						}
						return 1.8;
					},
				},
			},
			subSkill: {
				eff1: {
					mod: {
						maxHandcard: (player, num) => num + player.countMark("old_dcyongbi_eff1"),
					},
					charlotte: true,
					onremove: true,
					marktext: "拥",
					intro: { content: "手牌上限+#" },
				},
				eff2: {
					audio: "dcyongbi",
					trigger: { player: "damageBegin4" },
					forced: true,
					filter(event, player) {
						return event.num > 1;
					},
					async content(event, trigger, player) {
						trigger.num -= player.countMark("old_dcyongbi_eff2");
					},
					charlotte: true,
					onremove: true,
					marktext: "嬖",
					intro: { content: "受到大于1的伤害时，此伤害-#" },
				},
			},
		},

		//新杀张曼成
		old_dclvecheng: {
			audio: "dclvecheng",
			enable: "phaseUse",
			usable: 1,
			filterTarget: lib.filter.notMe,
			async content(event, trigger, player) {
				const { target } = event;
				player.addTempSkill("old_dclvecheng_xiongluan");
				player.markAuto("old_dclvecheng_xiongluan", [target]);
			},
			ai: {
				threaten: 3.1,
				order: 3.5,
				expose: 0.2,
				result: {
					target(player, target) {
						if (player.getStorage("old_dclvecheng_xiongluan").includes(target)) {
							return 0;
						}
						if (
							target.hasSkillTag(
								"freeShan",
								false,
								{
									player: player,
									type: "use",
								},
								true
							)
						) {
							return -0.6;
						}
						var hs = player.countCards("h", card => {
							if (!player.canUse(card, target)) {
								return false;
							}
							return get.name(card) == "sha" && get.effect(target, card, player, player) > 0;
						});
						var ts = target.hp;
						if (hs >= ts && ts > 1) {
							return -2;
						}
						return -1;
					},
				},
			},
			subSkill: {
				xiongluan: {
					trigger: { player: ["phaseEnd", "useCard1"] },
					charlotte: true,
					forced: true,
					popup: false,
					onremove(player, skill) {
						delete player.storage[skill];
					},
					filter(event, player) {
						if (event.name == "useCard") {
							return event.card.name == "sha" && event.addCount !== false && event.targets?.some(target => player.getStorage("old_dclvecheng_xiongluan").includes(target));
						}
						return player.getStorage("old_dclvecheng_xiongluan").some(i => i.isIn());
					},
					async content(event, trigger, player) {
						if (trigger.name == "useCard") {
							trigger.addCount = false;
							const stat = player.getStat().card,
								name = trigger.card.name;
							if (typeof stat[name] == "number") {
								stat[name]--;
							}
							return;
						}
						const targets = player.getStorage(event.name).slice().sortBySeat();
						if (!targets.length) {
							return;
						}
						while (targets.length && player.isIn()) {
							const target = targets.shift();
							await target.showHandcards();
							let cards = target.getCards("h", card => {
								return get.name(card) === "sha" && target.canUse(card, player, false);
							});
							if (!cards.length) {
								continue;
							}
							let forced = false;
							while (cards.length && player.isIn()) {
								const prompt2 = forced ? `掠城：选择对${get.translation(player)}使用的【杀】` : `掠城：是否依次对${get.translation(player)}使用所有的【杀】？`;
								const result = await target
									.chooseToUse(
										forced,
										function (card, player, event) {
											if (get.itemtype(card) != "card" || get.name(card) != "sha") {
												return false;
											}
											return lib.filter.filterCard.apply(this, arguments);
										},
										prompt2
									)
									.set("targetRequired", true)
									.set("complexTarget", true)
									.set("complexSelect", true)
									.set("filterTarget", function (card, player, target) {
										if (target != _status.event.sourcex && !ui.selected.targets.includes(_status.event.sourcex)) {
											return false;
										}
										return lib.filter.targetEnabled.apply(this, arguments);
									})
									.set("sourcex", player)
									.forResult();
								if (result.bool) {
									cards = target.getCards("h", card => {
										return get.name(card) === "sha" && target.canUse(card, player, false);
									});
									forced = true;
								} else {
									break;
								}
							}
						}
					},
					intro: { content: "对$使用【杀】无任何次数限制" },
					mod: {
						cardUsableTarget(card, player, target) {
							if (card.name == "sha" && player.getStorage("old_dclvecheng_xiongluan").includes(target)) {
								return true;
							}
						},
					},
				},
			},
		},

		//新杀木鹿大王
		old_dczhoufa: {
			audio: "dczhoufa",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				if (!player.hasCards("hes", card => get.type(card) != "basic")) {
					return false;
				}
				const list = get.inpileVCardList(([type, _, name, nature]) => get.is.damageCard(get.autoViewAs({ name, nature }, "unsure")));
				return list.some(([type, _, name, nature]) => {
					const vcard = get.autoViewAs({ name, nature }, "unsure");
					return event.filterCard(vcard, player, event);
				});
			},
			chooseButton: {
				dialog(event, player) {
					const list = get.inpileVCardList(([type, _, name, nature]) => {
						let vcard = get.autoViewAs({ name, nature }, "unsure");
						if (!get.is.damageCard(vcard)) {
							return false;
						}
						return event.filterCard(vcard, player, event);
					});
					return ui.create.dialog("咒法", [list, "vcard"]);
				},
				check({ link: [type, _, name, nature] }) {
					return get.player().getUseValue(get.autoViewAs({ name, nature }, "unsure"));
				},
				backup(links, player) {
					return {
						audio: "dczhoufa",
						position: "hse",
						filterCard: card => get.type(card) != "basic",
						check(card) {
							return 8 - get.value(card);
						},
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
							storage: { old_dczhoufa: true },
						},
						popname: true,
						async precontent(event, trigger, player) {
							event.getParent().addCount = false;
						},
					};
				},
				prompt(links, player) {
					return "将一张非基本牌当做" + (get.translation(links[0][3]) || "") + get.translation(links[0][2]) + "使用";
				},
			},
			mod: {
				cardUsable(card, player, num) {
					if (card?.storage?.old_dczhoufa) {
						return Infinity;
					}
				},
			},
			group: "old_dczhoufa_thunder",
			subSkill: {
				thunder: {
					charlotte: true,
					trigger: {
						source: "damageBegin1",
					},
					filter(event, player) {
						return event.card?.storage?.old_dczhoufa && !event.hasNature("thunder");
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						game.setNature(trigger, "thunder");
					},
				},
				backup: {},
			},
			ai: {
				order: 1,
				result: {
					player: 1,
				},
			},
		},

		//新杀魏讽
		old_dczhuguo: {
			audio: "dczhuguo",
			forced: true,
			trigger: {
				global: ["loseAfter", "loseAsyncAfter", "cardsGotoPileAfter"],
			},
			filter(event, player, name, target) {
				if (event.name === "cardsGotoPile") {
					return true;
				}
				if (event.name === "lose") {
					if (event.position === ui.cardPile && event.getlx !== false && event.cards2.length) {
						return true;
					}
				}
				return game.hasPlayer(target2 => {
					return target2.hasHistory("lose", evt => evt.getParent() === event && evt.position === ui.cardPile && evt.cards2?.length);
				});
			},
			async content(event, trigger, player) {
				await player.draw(2, "bottom");
			},
		},

		//贱·陈珪 搬自活动武将
		old_yingtu: {
			audio: "dcyingtu",
			trigger: {
				global: ["gainAfter", "loseAsyncAfter", "useCardToTarget"],
			},
			getIndex(event, player, name) {
				const list = [];
				const next = player.getNext(),
					previous = player.getPrevious();
				if (!next || !previous) {
					return list;
				}
				for (const neighbor of [next, previous].unique()) {
					const opposite = neighbor == previous ? next : previous;
					if (name == "useCardToTarget") {
						//②：只剩两人时上家就是下家，没有"另一个邻居"可改
						if (neighbor == opposite) {
							continue;
						}
						if (event.player != neighbor || !event.isFirstTarget || !["sha", "juedou"].includes(event.card.name)) {
							continue;
						}
						if (event.targets.includes(player) || event.targets.includes(opposite)) {
							continue;
						}
					} else if (!lib.skill.old_yingtu.filterx(event, player, neighbor)) {
						//①
						continue;
					}
					list.add([neighbor, opposite]);
				}
				return list;
			},
			//①：于摸牌阶段外得到牌
			filterx(event, player, target) {
				var evt = event.getParent("phaseDraw");
				if (evt && target == evt.player) {
					return false;
				}
				return (
					event.getg(target).length > 0 &&
					target.hasCard(function (card) {
						return lib.filter.canBeGained(card, target, player);
					}, "he")
				);
			},
			logTarget(event, player, name, indexedData) {
				return indexedData[0];
			},
			prompt2(event, player, name, indexedData) {
				const [neighbor, opposite] = indexedData;
				if (name == "useCardToTarget") {
					return `取消${get.translation(neighbor)}使用的${get.translation(event.card)}的所有目标，改为${get.translation(opposite)}`;
				}
				return `获得${get.translation(neighbor)}的一张牌，然后将一张牌交给${get.translation(opposite)}`;
			},
			check(event, player, name, indexedData) {
				const [neighbor, opposite] = indexedData;
				if (name == "useCardToTarget") {
					return event.targets.every(target => get.attitude(player, target) > get.attitude(player, opposite));
				}
				return Math.min(0, get.attitude(player, opposite)) >= get.attitude(player, neighbor);
			},
			async content(event, trigger, player) {
				const [neighbor, opposite] = event.indexedData;
				//①：获得其一张牌，然后将一张牌交给对位邻居
				if (trigger.name != "useCardToTarget") {
					await player.gainPlayerCard(neighbor, true, "he");
					if (!player.countCards("he")) {
						return;
					}
					player.line(opposite);
					await player.chooseToGive(opposite, `交给${get.translation(opposite)}一张牌`, "he", true);
					return;
				}
				//②：取消此牌的所有目标，改为对位邻居
				const evt = trigger.getParent("useCard");
				if (!evt || trigger.targets.includes(player) || trigger.targets.includes(opposite)) {
					return;
				}
				evt.targets.length = 0;
				evt.targets.add(opposite);
				player.line(opposite);
				game.log(trigger.card, "的目标改为", opposite);
			},
		},
		old_congshi: {
			global: "old_congshi_use",
			audio: "dccongshi",
			forced: true,
			trigger: { global: "damageSource" },
			//target 是不是某个从势拥有者的上家或下家
			isNeighborOfOwner(target) {
				return Boolean(target.getPrevious()?.hasSkill("old_congshi") || target.getNext()?.hasSkill("old_congshi"));
			},
			//本次出牌里"没有①就够不着"的目标：记账与②判定共用这一份
			getAffectedTargets(event, player) {
				if (!player.isMaxHp() || !event.targets?.length) {
					return [];
				}
				return event.targets.filter(target => {
					if (!lib.skill.old_congshi.isNeighborOfOwner(target)) {
						return false;
					}
					if (!player.canUse(event.card, target)) {
						return false;
					}
					//把①关掉再算一次：够不着，才说明这张牌是①放开的
					try {
						_status.CongShiCheck = true;
						return !player.canUse(event.card, target);
					} finally {
						delete _status.CongShiCheck;
					}
				});
			},
			filter(event, player) {
				//只认①记过账的牌，且受害的必须是自己的上家/下家；满血时不发动
				const map = event.card?.storage?.old_congshi;
				if (!map || player.isHealthy()) {
					return false;
				}
				return (map[player.playerid] || []).includes(event.player);
			},
			async content(event, trigger, player) {
				await player.recover();
			},
			subSkill: {
				use: {
					mod: {
						targetInRange(card, player, target) {
							//记账复算时忽略①，否则算不出"没有①够不够得着"
							if (_status.CongShiCheck || !player.isMaxHp()) {
								return;
							}
							if (!lib.skill.old_congshi.isNeighborOfOwner(target)) {
								return;
							}
							return true;
						},
					},
					trigger: { player: "useCard1" },
					forced: true,
					popup: false,
					filter(event, player) {
						//有旧账也要进来一趟，好在下面把它清掉
						return Boolean(event.card?.storage?.old_congshi) || lib.skill.old_congshi.getAffectedTargets(event, player).length > 0;
					},
					async content(event, trigger, player) {
						const list = lib.skill.old_congshi.getAffectedTargets(trigger, player);
						if (!list.length) {
							delete trigger.card.storage.old_congshi;
							return;
						}
						//账＝{从势拥有者的playerid: [靠①才够得着的目标…]}
						const map = (trigger.card.storage.old_congshi = {});
						game.filterPlayer(current => current.hasSkill("old_congshi") && list.some(target => target == current.getNext() || target == current.getPrevious())).forEach(owner => {
							map[owner.playerid] = list.filter(target => target == owner.getNext() || target == owner.getPrevious());
						});
					},
				},
			},
		},

		//新杀诸葛均
		old_dcgumai: {
			audio: "dcgumai",
			trigger: {
				player: "damageBegin3",
				source: "damageBegin1",
			},
			usable: 1,
			filter(event, player) {
				return player.countCards("h");
			},
			check(event, player, name) {
				const { card } = event;
				if (name == "damageBegin3") {
					const effect = get.damageEffect(player, event.source, player, event.nature);
					const canFilterDamage = player.hasSkillTag("filterDamage", null, {
						player: event.source,
						card: event.card,
					});
					if (canFilterDamage) return false;
					return effect < 0;
				}
				const effect = get.damageEffect(event.player, player, player, event.nature);
				const canFilterDamage = event.player.hasSkillTag("filterDamage", null, {
					player,
					card,
				});
				if (canFilterDamage) return false;
				return effect > 0;
			},
			prompt2(event, player, name) {
				const target = event.player;
				const { source } = event;
				return `${player == target ? "你" : get.translation(target)}即将受到${source ? `来自${player == source ? "你" : get.translation(source)}` : "无来源"}的${event.num}点伤害，你可以展示所有手牌，令此伤害${name == "damageBegin1" ? "+" : "-"}1`;
			},
			async content(event, trigger, player) {
				const suit = get.suit(player.getCards("h")[0], player),
					bool = player.getCards("h").every(card => get.suit(card, player) == suit);
				await player.showHandcards(`${get.translation(player)}发动了【孤脉】`);
				if (event.triggername == "damageBegin1") {
					trigger.num++;
					player.popup(" +1 ", "fire");
					game.log(player, "令此伤害+1");
				} else {
					trigger.num--;
					player.popup(" -1 ", "water");
					game.log(player, "令此伤害-1");
				}
				if (bool) {
					const result = await player
						.chooseToDiscard("h", "孤脉：你可以弃置一张手牌并重置【孤脉】")
						.set("ai", card => {
							const { goon } = get.event();
							if (!goon) {
								return 0;
							}
							return 7 - get.value(card);
						})
						.set("goon", player.storage[`${event.name}_roundcount`])
						.forResult();
					if (result?.bool) {
						player.refreshSkill(event.name);
					}
				}
			},
		},

		//新杀夏侯玄
		old_dcyizheng: {
			audio: "dcyizheng",
			trigger: { player: ["phaseBegin", "phaseEnd"] },
			filter(event, player) {
				return (
					player.countCards("h") &&
					game.hasPlayer(target => {
						return target != player && target.countCards("h");
					})
				);
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.skill), [1, Infinity], (card, player, target) => {
						return target != player && target.countCards("h");
					})
					.set("ai", target => {
						if (player.hp == 1) {
							return 0;
						}
						return -get.attitude(get.player(), target);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const targets = [player].concat(event.targets).sortBySeat();
				let showEvent = player
					.chooseCardOL(targets, "议政：请选择要展示的牌", true)
					.set("ai", function (card) {
						return -get.value(card);
					})
					.set("source", player);
				showEvent.aiCard = function (target) {
					const hs = target.getCards("h");
					return { bool: true, cards: [hs.randomGet()] };
				};
				showEvent._args.remove("glow_result");
				const result = await showEvent.forResult();
				const cards = [];
				for (var i = 0; i < targets.length; i++) {
					cards.push(result[i].cards[0]);
				}
				await player
					.showCards(cards, `${get.translation(player)} 发动了【${get.translation(event.name)}】`, false)
					.set("multipleShow", true)
					.set("customButton", button => {
						const target = get.owner(button.link);
						if (target) {
							button.node.gaintag.innerHTML = target.getName();
						}
					})
					.set("delay_time", targets.length * 1.5);
				if (cards.map(card => get.type2(card)).unique().length == 1) {
					player.popup("洗具");
					const result = await player
						.chooseTarget(true)
						.set("createDialog", [`议政：令一名角色获得这些牌`, cards])
						.set("ai", target => get.attitude(get.player(), target))
						.forResult();
					if (result?.targets) {
						const target = result.targets[0];
						player.line(target);
						let gainEvent = target.gain(cards);
						gainEvent.set(
							"givers",
							targets.filter(i => i != target)
						);
						gainEvent.set("animate", function (event) {
							const player = event.player,
								cards = event.cards,
								givers = event.givers;
							for (let i = 0; i < givers.length; i++) {
								givers[i].$give(cards[i], player);
							}
							return 500;
						});
						await gainEvent;
					}
				} else {
					player.popup("杯具");
					await game
						.loseAsync({
							lose_list: targets.map((target, index) => {
								return [target, [cards[index]]];
							}),
							discarder: player,
						})
						.setContent("discardMultiple");
				}
			},
		},
		old_dcguilin: {
			audio: "dcguilin",
			derivation: ["dcboxuan_rewrite"],
			limited: true,
			unique: true,
			skillAnimation: true,
			animationColor: "thunder",
			enable: "phaseUse",
			trigger: { player: "dying" },
			filter(event, player) {
				if (event.name == "dying") {
					return player.isDying();
				}
				return true;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				const num = player.maxHp - player.hp;
				await player.recover(num);
				await player.draw(num);
				await player.removeSkills("old_dcyizheng");
				if (player.hasSkill("dcboxuan")) {
					player.storage.dcboxuan = true;
				}
				game.log(player, "修改了", "#g【博玄】");
			},
			ai: {
				order: 10,
				result: {
					player: player => get.recoverEffect(player, player, player),
				},
			},
		},

		//群祝融
		old_dcremanhou: {
			audio: "dcmanhou",
			enable: "phaseUse",
			usable: 1,
			chooseButton: {
				dialog(event, player) {
					return ui.create.dialog("###蛮后###摸至多四张牌并执行等量项");
				},
				chooseControl(event, player) {
					var list = Array.from({
						length: 4,
					}).map((_, i) => get.cnNumber(i + 1) + "张");
					list.push("cancel2");
					return list;
				},
				check(event, player) {
					if (get.effect(player, { name: "losehp" }, player, player) > 4 || player.countCards("hs", card => player.canSaveCard(card, player)) > 0 || player.hp > 2) return "四张";
					return "两张";
				},
				backup(result, player) {
					return {
						num: result.control,
						audio: "dcmanhou",
						filterCard: () => false,
						selectCard: -1,
						async content(event, trigger, player) {
							var num =
								Array.from({
									length: 4,
								})
									.map((_, i) => get.cnNumber(i + 1) + "张")
									.indexOf(lib.skill.old_dcremanhou_backup.num) + 1;
							await player.draw(num);
							if (num >= 1) await player.removeSkills("old_dcretanluan");
							if (num >= 2 && player.countCards("h")) await player.chooseToDiscard("h", true);
							if (num >= 3) {
								await player.loseHp();
								if (game.hasPlayer(target => target !== player && target.countCards("h"))) {
									const [target] =
										(
											await player
												.chooseTarget("是否获得一名其他角色的一张手牌？", (card, player, target) => {
													return target !== player && target.countCards("h");
												})
												.set("ai", target => {
													const player = get.player();
													return get.effect(target, { name: "shunshou_copy", position: "h" }, player, player);
												})
												.forResult()
										).targets ?? [];
									if (target) {
										player.line(target);
										await player.gainPlayerCard(target, "h", true);
									}
								}
							}
							if (num >= 4) {
								if (game.hasPlayer(target => target.countDiscardableCards(player, "ej"))) {
									const [target] =
										(
											await player
												.chooseTarget(
													"弃置场上的一张牌",
													(card, player, target) => {
														return target.countDiscardableCards(player, "ej");
													},
													true
												)
												.set("ai", target => {
													const player = get.player();
													return get.effect(target, { name: "guohe_copy", position: "ej" }, player, player);
												})
												.forResult()
										).targets ?? [];
									if (target) {
										player.line(target);
										await player.discardPlayerCard(target, "ej", true);
									}
								}
								await player.addSkills("old_dcretanluan");
							}
						},
					};
				},
			},
			ai: {
				order: 8,
				result: { player: 1 },
			},
			subSkill: { backup: {} },
			derivation: "old_dcretanluan",
		},
		old_dcretanluan: {
			init(player, skill) {
				if (typeof player.getStat("skill")?.[skill] === "number") {
					delete player.getStat("skill")[skill];
				}
			},
			onChooseToUse(event) {
				if (!game.online && !event.old_dcretanluan) {
					event.set(
						"old_dcretanluan",
						game.filterPlayer2().reduce((list, target) => {
							return list.addArray(
								target
									.getHistory("lose", evt => {
										return evt.type === "discard";
									})
									.map(evt => evt.cards.filterInD("d"))
									.flat()
									.unique()
							);
						}, [])
					);
				}
			},
			audio: "dctanluan",
			enable: "phaseUse",
			filter(event, player) {
				return event.old_dcretanluan?.some(card => player.hasUseTarget(card));
			},
			usable: 1,
			chooseButton: {
				dialog(event, player) {
					const dialog = ui.create.dialog('###探乱###<div class="text center">' + lib.translate.old_dcretanluan_info + "</div>");
					dialog.add(event.old_dcretanluan);
					return dialog;
				},
				filter(button, player) {
					return player.hasUseTarget(button.link);
				},
				check(button) {
					const card = button.link;
					return get.player().getUseValue(card) * (get.tag(card, "damage") >= 1 ? 3 : 1);
				},
				prompt(links) {
					return '###探乱###<div class="text center">使用' + get.translation(links) + "，若你因此造成伤害，则重置〖蛮后〗</div>";
				},
				backup(links, player) {
					return {
						audio: "dctanluan",
						filterCard: () => false,
						selectCard: -1,
						popname: true,
						viewAs: links[0],
						card: links[0],
						precontent() {
							player.addTempSkill("old_dcretanluan_effect");
							const card = get.info("old_dcretanluan_backup").card;
							event.result.cards = [card];
							event.result.card = get.autoViewAs(card, [card]);
							event.result.card.old_dcretanluan = true;
						},
					};
				},
			},
			subSkill: {
				backup: {},
				effect: {
					charlotte: true,
					audio: "dctanluan",
					trigger: { source: "damageSource" },
					filter(event, player) {
						if (typeof player.getStat("skill")["old_dcremanhou"] !== "number") return false;
						return event.card?.old_dcretanluan === true;
					},
					forced: true,
					content() {
						delete player.getStat("skill")["old_dcremanhou"];
						player.popup("old_dcremanhou");
						game.log(player, "重置了技能", "【" + get.translation("old_dcremanhou") + "】");
					},
				},
			},
		},

		//乐祢衡
		old_dcjigu: {
			audio: "dcjigu",
			trigger: {
				global: "phaseBefore",
				player: "enterGame",
			},
			filter(event, player) {
				return event.name != "phase" || game.phaseNumber == 0;
			},
			forced: true,
			content() {
				const cards = player.getCards("h");
				player.addGaintag(cards, "old_dcjigu");
			},
			mod: {
				ignoredHandcard(card) {
					if (card.hasGaintag("old_dcjigu")) return true;
				},
				cardDiscardable(card, _, name) {
					if (name == "phaseDiscard" && card.hasGaintag("old_dcjigu")) return false;
				},
			},
			group: "old_dcjigu_temp",
			subSkill: {
				temp: {
					audio: "dcjigu",
					trigger: {
						player: "damageEnd",
						source: "damageSource",
					},
					filter(event, player) {
						return player.countCards("e") == player.countCards("h", card => card.hasGaintag("old_dcjigu"));
					},
					prompt2(event, player) {
						return (
							"摸" +
							get.cnNumber(
								Array.from({ length: 5 })
									.map((_, i) => i + 1)
									.reduce((sum, i) => sum + player.countEmptySlot(i), 0)
							) +
							"张牌"
						);
					},
					content() {
						player.draw(
							Array.from({ length: 5 })
								.map((_, i) => i + 1)
								.reduce((sum, i) => sum + player.countEmptySlot(i), 0)
						);
					},
				},
			},
		},

		//刘理
		old_dcfuli: {
			audio: "dcfuli",
			enable: "phaseUse",
			filter(event, player) {
				return (
					player.countDiscardableCards(player, "h") &&
					player.countCards("h", function (card) {
						return !player.storage.old_dcfuli.contains(get.type2(card));
					}) > 0
				);
			},
			init(player) {
				player.storage.old_dcfuli = [];
			},
			async content(event, trigger, player) {
				await player.showHandcards(get.translation(player) + "发动了【抚黎】");
				const getNum = type => {
					let num = ["basic", "trick", "equip"].indexOf(type);
					if (num === -1) num = 3;
					return num;
				};
				const types = player
					.getDiscardableCards(player, "h")
					.reduce((list, card) => {
						if (player.storage.old_dcfuli.contains(get.type2(card))) return list;
						else return list.add(get.type2(card));
					}, [])
					.sort((a, b) => getNum(a) - getNum(b));
				if (types.length) {
					const { control } = await player
						.chooseControl(types)
						.set("ai", () => {
							const player = get.event().player,
								types = get.event().controls.slice();
							const getNum = type => {
								const cards = player.getDiscardableCards(player, "h").filter(card => get.type2(card) == type);
								const countCards = (target, player, cards) => {
									return target.countCards("h") - (target == player ? cards.length : 0);
								};
								const max = game
									.findPlayer(target => {
										return !game.hasPlayer(target2 => {
											return countCards(target2, player, cards) > countCards(target, player, cards);
										});
									})
									.countCards("h");
								return (
									Math.min(
										max,
										cards.reduce((sum, card) => sum + get.cardNameLength(card), 0)
									) / cards.length
								);
							};
							return types.sort((a, b) => {
								return getNum(b) - getNum(a);
							})[0];
						})
						.set("prompt", "弃置一种类别的所有手牌，然后摸这些牌的名字字数之和的牌")
						.forResult();
					if (control) {
						player.storage.old_dcfuli.push(control);
						player.addTempSkill("old_dcfuli_mark");
						const cards = player.getDiscardableCards(player, "h").filter(card => get.type2(card) == control);
						await player.discard(cards);
						const max = game.findPlayer(target => target.isMaxHandcard()).countCards("h");
						const num = Math.min(
							max,
							cards.reduce((sum, card) => sum + get.cardNameLength(card), 0)
						);
						if (num) await player.draw(num);
						if (cards.some(card => card.name != "shandian" && get.tag(card, "damage"))) {
							const { bool, targets } = await player
								.chooseTarget("抚黎：是否令一名角色的攻击范围-1直到你的下个回合开始？")
								.set("ai", target => {
									const player = get.event().player,
										num = target.getAttackRange();
									return -get.sgn(get.attitude(player, target)) * (target.getAttackRange() + (num <= 0 ? -num + 0.5 : num));
								})
								.forResult();
							if (bool) {
								const target = targets[0];
								player.line(target);
								target.addSkill("old_dcfuli_range");
								target.addMark("old_dcfuli_range", 1, false);
								player
									.when(["phaseBegin", "dieBegin"])
									.step(async () => {
										target.removeMark("old_dcfuli_range", 1, false);
										if (!target.hasMark("old_dcfuli_range")) target.removeSkill("old_dcfuli_range");
									})
									.vars({ target: target });
							}
						}
					}
				}
			},
			ai: {
				order: 1,
				result: {
					player(player) {
						const types = player.getDiscardableCards(player, "h").reduce((list, card) => {
							return list.add(get.type2(card));
						}, []);
						if (
							!types.some(type => {
								const cards = player.getDiscardableCards(player, "h").filter(card => get.type2(card) == type);
								const countCards = (target, player, cards) => {
									return target.countCards("h") - (target == player ? cards.length : 0);
								};
								return !game
									.filterPlayer(target => {
										return !game.hasPlayer(target2 => {
											return countCards(target2, player, cards) > countCards(target, player, cards);
										});
									})
									.includes(player);
							})
						)
							return 0;
						return 1;
					},
				},
			},
			group: "old_dcfuli_clear",
			subSkill: {
				clear: {
					charlotte: true,
					direct: true,
					trigger: { player: "phaseEnd" },
					content() {
						player.storage.old_dcfuli = [];
					},
				},
				range: {
					charlotte: true,
					onremove: true,
					mod: {
						attackRange(player, num) {
							return num - player.countMark("old_dcfuli_range");
						},
					},
					marktext: " - ",
					intro: {
						content: "攻击范围-#",
					},
				},
				mark: {
					mark: true,
					intro: {
						onunmark: true,
						content(storage, player) {
							var str = "本回合已弃置过的类型：";
							for (var i of player.storage.old_dcfuli) str += get.translation(i) + " ";
							return str;
						},
					},
				},
			},
		},

		//乐綝
		old_dcporui: {
			audio: "dcporui",
			trigger: { global: "phaseJieshuBegin" },
			filter(event, player) {
				if (player == event.player) {
					return false;
				}
				if (player.countMark("old_dcporui_round") >= (player.hasMark("old_dcgonghu_basic") ? 2 : 1) || player.countCards("h") == 0) {
					return false;
				}
				return (
					game.hasPlayer(current => {
						if (current == player) {
							return false;
						}
						return current.hasHistory("lose", evt => evt.cards2.length);
					}) && player.countCards("he") > 0
				);
			},
			async cost(event, trigger, player) {
				const map = new Map();
				game.countPlayer(current => {
					if (current == player) {
						return false;
					}
					if (current.hasHistory("lose", evt => evt.cards2.length)) {
						map.set(current, player.hp + 1);
					}
				});
				const next = player
					.chooseCardTarget({
						prompt: get.prompt(event.skill),
						prompt2: get.skillInfoTranslation(event.skill, player, false),
						filterCard: lib.filter.cardDiscardable,
						position: "he",
						filterTarget(card, player, target) {
							return get.event().map.has(target);
						},
						ai1(card) {
							return 7 - get.value(card);
						},
						ai2(target) {
							let player = get.event().player,
								num = player.hp,
								eff = get.effect(target, { name: "sha" }, player, player);
							if (eff !== 0) {
								eff -= (10 / target.getHp()) * Math.pow(2, num);
							}
							return eff * num;
						},
					})
					.set("map", map);
				next.set(
					"targetprompt2",
					next.targetprompt2.concat([
						target => {
							if (!target.isIn() || !get.event().filterTarget(null, get.player(), target)) {
								return false;
							}
							return `破锐${get.event().map.get(target)}`;
						},
					])
				);
				event.result = await next.forResult();
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
					cards,
				} = event;
				player.addTempSkill(event.name + "_round", "roundStart");
				player.addMark(event.name + "_round", 1, false);
				await player.discard(cards);
				const num = player.hp;
				let count = num + 1;
				const card = get.autoViewAs({
					name: "sha",
					isCard: true,
					storage: { [event.name]: true },
				});
				while (count-- && player.canUse(card, target, false) && target.isIn()) {
					await player.useCard(card, target);
				}
				if (!player.hasMark("old_dcgonghu_damage") && target.isIn() && player.countCards("h") && num) {
					const numx = Math.min(num, player.countCards("h"));
					await player.chooseToGive(target, "h", numx, true, `破锐：交给${get.translation(target)}${get.cnNumber(numx)}张手牌`);
				}
			},
			subSkill: { round: { charlotte: true, onremove: true } },
			ai: {
				expose: 0.4,
				threaten: 3.8,
			},
		},
		old_dcgonghu: {
			audio: "dcgonghu",
			trigger: {
				player: ["loseAfter", "damageEnd"],
				source: "damageSource",
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			forced: true,
			filter(event, player) {
				if (event.name == "damage") {
					if (player.hasMark("old_dcgonghu_damage")) {
						return false;
					}
					var num = 0;
					player.getHistory("damage", evt => (num += evt.num));
					player.getHistory("sourceDamage", evt => (num += evt.num));
					return num > 1;
				}
				if (!_status.currentPhase || _status.currentPhase == player) {
					return false;
				}
				if (player.hasMark("old_dcgonghu_basic")) {
					return false;
				}
				if (_status.currentPhase && _status.currentPhase == player) {
					return false;
				}
				var evt = event.getl(player);
				if (!evt || !evt.cards2 || !evt.cards2.some(i => get.type2(i, player) == "basic")) {
					return false;
				}
				var num = 0;
				player.getHistory("lose", function (evtx) {
					if (num < 2) {
						if (evtx && evtx.cards2) {
							num += evtx.cards2.filter(i => get.type2(i, player) == "basic").length;
						}
					}
				});
				return num >= 2;
			},
			group: ["old_dcgonghu_basic", "old_dcgonghu_trick"],
			async content(event, trigger, player) {
				player.addMark("old_dcgonghu_" + (trigger.name == "damage" ? "damage" : "basic"), 1, false);
				game.log(player, "修改了技能", "#g【破锐】");
			},
			ai: {
				combo: "old_dcporui",
			},
			subSkill: {
				trick: {
					audio: "dcgonghu",
					trigger: { player: "useCard2" },
					direct: true,
					locked: true,
					filter(event, player) {
						if (!player.hasMark("old_dcgonghu_basic") || !player.hasMark("old_dcgonghu_damage")) {
							return false;
						}
						var card = event.card;
						if (get.color(card, false) != "red" || get.type(card, null, false) != "trick") {
							return false;
						}
						var info = get.info(card);
						if (info.allowMultiple == false) {
							return false;
						}
						if (event.targets && !info.multitarget) {
							if (
								game.hasPlayer(function (current) {
									return !event.targets.includes(current) && lib.filter.targetEnabled2(card, player, current);
								})
							) {
								return true;
							}
						}
						return false;
					},
					async content(event, trigger, player) {
						let result;
						const prompt2 = "为" + get.translation(trigger.card) + "增加一个目标";
						result = await player
							.chooseTarget(get.prompt("old_dcgonghu_trick"), function (card, player, target) {
								player = _status.event.player;
								return !_status.event.targets.includes(target) && lib.filter.targetEnabled2(_status.event.card, player, target);
							})
							.set("prompt2", prompt2)
							.set("ai", function (target) {
								const trigger = _status.event.getTrigger();
								const player = _status.event.player;
								return get.effect(target, trigger.card, player, player);
							})
							.set("card", trigger.card)
							.set("targets", trigger.targets)
							.forResult();
						if (result.bool) {
							if (!event.isMine() && !event.isOnline()) {
								game.delayx();
							}
							event.targets = result.targets;
						} else {
							return;
						}
						if (event.targets) {
							player.logSkill("old_dcgonghu_trick", event.targets);
							trigger.targets.addArray(event.targets);
						}
					},
				},
				basic: {
					audio: "dcgonghu",
					trigger: { player: "useCard" },
					forced: true,
					filter(event, player) {
						if (!player.hasMark("old_dcgonghu_basic") || !player.hasMark("old_dcgonghu_damage")) {
							return false;
						}
						var card = event.card;
						return get.color(card, false) == "red" && get.type(card, null, false) == "basic";
					},
					async content(event, trigger, player) {
						trigger.directHit.addArray(game.filterPlayer());
						game.log(trigger.card, "不可被响应");
					},
				},
			},
		},

		//系列专属
		//韩嵩
		old_dcshuaiyan: {
			audio: "dcshuaiyan",
			trigger: {
				global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			filter(event, player, name, target) {
				return target && target.countCards("h") == player.countCards("h");
			},
			getIndex(event, player) {
				return game
					.filterPlayer(target => {
						if (target == player) {
							return false;
						}
						if (event.getg && event.getg(target) && event.getg(target).length && target.countCards("h") == player.countCards("h")) {
							return true;
						}
						const evt = event.getl(target);
						if (evt && evt.hs && evt.hs.length && target.countCards("h") == player.countCards("h")) {
							return true;
						}
						return false;
					})
					.sortBySeat();
			},
			logTarget(event, player, triggername, target) {
				return target;
			},
			forced: true,
			async content(event, trigger, player) {
				const target = event.targets[0],
					goon = target.countDiscardableCards(player, "he");
				let result;
				if (goon) {
					result = await player
						.chooseControl()
						.set("choiceList", ["弃置" + get.translation(target) + "的一张牌", "摸一张牌"])
						.set("ai", () => {
							const player = get.player();
							const eff1 = get.effect(get.event().target, { name: "guohe_copy2" }, player, player);
							const eff2 = get.effect(player, { name: "draw" }, player, player);
							return eff1 > eff2 ? 0 : 1;
						})
						.set("target", target)
						.forResult();
				} else {
					result = { index: 1 };
				}
				if (result.index == 0) {
					player.discardPlayerCard(target, "he", true);
				} else {
					player.draw();
				}
			},
		},

		//星丁奉
		old_stardangchen: {
			audio: "stardangchen",
			trigger: { player: "phaseUseBegin" },
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.skill), (card, player, target) => {
						return player != target && target.countCards("he");
					})
					.set("ai", target => {
						const player = get.player();
						return -get.attitude(player, target);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				let result = await target
					.chooseToGive(player, "he", true, [1, Infinity], "allowChooseAll")
					.set("ai", card => {
						const { player, target } = get.event();
						const att = get.attitude(player, target);
						if (att <= 0) {
							if (ui.selected.cards.length > 1) {
								return 0;
							}
							return 6 - get.value(card);
						}
						if (ui.selected.cards.length) {
							return 0;
						}
						return 7 - get.value(card);
					})
					.forResult();
				if (result?.bool && result.cards?.length) {
					const num = result.cards.length;
					player.addTempSkill("old_stardangchen_buff");
					player.addMark("old_stardangchen_buff", num, false);
				}
			},
			subSkill: {
				buff: {
					charlotte: true,
					onremove: true,
					audio: "stardangchen",
					trigger: { player: "useCard" },
					filter(event, player) {
						if (!lib.skill.dcshixian.filterx(event) || !player.hasMark("old_stardangchen_buff")) {
							return false;
						}
						return true;
					},
					check(event, player) {
						return !get.tag(event.card, "norepeat") ^ (event.targets?.reduce((sum, i) => sum + get.effect(i, event.card, player, player), 0) < 0);
					},
					prompt2(event, player) {
						return "进行一次判定，若判定结果为" + player.countMark("old_stardangchen_buff") + "的倍数，则" + get.translation(event.card) + "额外结算一次";
					},
					async content(event, trigger, player) {
						const result = await player
							.judge(card => {
								const number = get.number(card);
								return 10 * (0.5 - (number % get.player().countMark("old_stardangchen_buff") !== 0));
							})
							.set("judge2", result => Boolean(result.bool))
							.forResult();
						const { number } = result;
						if (number % player.countMark("old_stardangchen_buff") === 0) {
							trigger.effectCount++;
							game.log(trigger.card, "额外结算一次");
						}
					},
					intro: {
						content: "使用基本牌或普通锦囊牌时可以进行一次判定，若判定的点数为#的倍数，则此牌额外结算一次",
					},
				},
			},
		},

		//星法正
		old_staranji: {
			getUsed(player) {
				let history = [],
					suits = [];
				for (let i = player.actionHistory.length - 1; i >= 0; i--) {
					history.addArray(_status.globalHistory[i].everything.filter(evt => evt.name === "useCard"));
					if (_status.globalHistory[i].isRound) break;
				}
				const map = history.reduce((map, evt) => {
					const suit = get.suit(evt.card);
					if (!map[suit]) {
						map[suit] = 1;
						suits.add(suit);
					} else map[suit]++;
					return map;
				}, {});
				return [map, suits];
			},
			audio: "staranji",
			trigger: { global: "useCard" },
			filter(event, player) {
				const [map, suits] = get.info("old_staranji").getUsed(player),
					min = Math.min(...suits.slice().map(suit => map[suit]));
				return map[get.suit(event.card)] === min;
			},
			forced: true,
			logTarget: "player",
			content() {
				player.draw();
			},
			init(player, skill) {
				const [map] = get.info(skill).getUsed(player);
				if (Object.keys(map).length) {
					player.storage[skill] = map;
					player.markSkill(skill);
				}
			},
			onremove: true,
			intro: {
				content(storage = {}, player) {
					if (!storage) return "当前暂无记录";
					let str = "本轮游戏所有角色使用牌的花色情况：<br>";
					const list = lib.suit.slice();
					const entries = Object.entries(storage).sort((a, b) => list.indexOf(a[0]) - list.indexOf(b[0]));
					for (const entry of entries) {
						str += "<li>" + get.translation(entry[0]) + "：" + entry[1];
					}
					return str;
				},
			},
			ai: { threaten: 2 },
			group: "old_staranji_count",
			subSkill: {
				count: {
					charlotte: true,
					trigger: { global: ["useCard1", "roundStart"] },
					filter(event, player, name) {
						return name == "useCard1" || Object.keys(player.storage.old_staranji || {}).length;
					},
					firstDo: true,
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						if (event.triggername == "roundStart") {
							delete player.storage.old_staranji;
							player.unmarkSkill("old_staranji");
						} else {
							const key = get.suit(trigger.card);
							player.storage.old_staranji ??= {};
							player.storage.old_staranji[key] ??= 0;
							player.storage.old_staranji[key]++;
							player.markSkill("old_staranji");
						}
					},
				},
			},
		},

		//星诸葛瑾
		old_starzunjian: {
			audio: "starzunjian",
			enable: "phaseUse",
			filter(event, player) {
				return player.hasDiscardableCards(player, "h", card => !player.getStorage("old_starzunjian_used").includes(get.suit(card)));
			},
			filterCard(card, player) {
				if (player.getStorage("old_starzunjian_used").includes(get.suit(card))) {
					return false;
				}
				if (!lib.filter.cardDiscardable(card, player, "old_starzunjian")) {
					return false;
				}
				if (ui.selected.cards.length) {
					return get.suit(card) === get.suit(ui.selected.cards[0]);
				}
				return true;
			},
			selectCard() {
				if (ui.selected.cards?.length) {
					return -1;
				}
				return 1;
			},
			position: "h",
			filterTarget: true,
			check(card) {
				return 8 - get.value(card);
			},
			async content(event, trigger, player) {
				const cards = event.cards;
				const target = event.target;
				player.addTempSkill(event.name + "_used");
				player.markAuto(event.name + "_used", [get.suit(cards[0])]);
				const num = lib.suit.slice().removeArray(player.getCards("h").map(card => get.suit(card))).length;
				if (num > 0) {
					await target.draw({ num });
				}
				if (target.isMaxHandcard(true) && target != player) {
					await target.chooseToGive({ target: player, selectCard: [1, 2], position: "h", prompt: `尊谏：你可以交给${get.translation(player)}至多两张手牌` });
				}
				if (target.isMinHp(true) && target.isDamaged()) {
					const result = await player
						.chooseBool({
							prompt: `尊谏：是否令${get.translation(target)}回复一点体力`,
							ai() {
								const { player, target } = get.event();
								if (get.attitude(player, target) > 0) {
									return 1;
								}
								return 0;
							},
						})
						.set("target", target)
						.forResult();
					if (result?.bool) {
						await target.recover();
					}
				}
			},
			ai: {
				order: 0.01,
				result: {
					player: 1,
					target(player, target) {
						if (target.hasSkillTag("nogain")) {
							return 0;
						}
						if (get.attitude(player, target) < 0) {
							return 0;
						}
						return target.countCards("h") * Math.max(1, target.getDamagedHp());
					},
				},
			},
			subSkill: { used: { charlotte: true, onremove: true, intro: { content: "本回合已弃置花色：$" } } },
		},
		old_starhongya: {
			audio: "starhongya",
			trigger: { target: "useCardToTarget" },
			filter(event, player) {
				return player.hasCards("h") && player != event.player && typeof get.number(event.card) == "number";
			},
			usable: 2,
			async cost(event, trigger, player) {
				const num = get.number(trigger.card);
				event.result = await player
					.chooseCard({
						prompt: get.prompt(event.skill),
						prompt2: `重铸一张点数比${num}更大的手牌令${get.translation(trigger.card)}对你无效`,
						filterCard(card, player) {
							if (!lib.filter.cardRecastable(card, player)) {
								return false;
							}
							return get.number(card) > get.event().num;
						},
						ai(card) {
							const { player, target, cardx } = get.event();
							if (get.effect(player, cardx, target, player) <= 0) {
								return 114514 - get.value(card);
							}
							return 0;
						},
					})
					.set("num", num)
					.set("target", trigger.player)
					.set("cardx", trigger.card)
					.forResult();
			},
			async content(event, trigger, player) {
				const { cards } = event;
				trigger.getParent().excluded.add(player);
				const num = lib.suit.slice().removeArray(player.getCards("h").map(card => get.suit(card))).length;
				const num1 = get.number(cards[0]),
					num2 = Math.max(0, ...player.getCards("h").map(card => get.number(card)));
				await player.recast(cards);
				if (num1 >= num2 && num > 0) {
					await player.draw({ num });
				}
			},
		},

		//限定专属
		//李昭仪
		old_dcxianfu: {
			audio: "dcxianfu",
			trigger: { target: "useCardToTarget" },
			filter(event, player) {
				return (lib.phaseName || []).some(phase => !player.skipList.includes(phase));
			},
			async cost(event, trigger, player) {
				const targets = player.getStorage("dcmingjie_effect");
				const phases = lib.phaseName.filter(phase => !player.skipList.includes(phase));
				const result = await player
					.chooseControl(phases, "cancel2")
					.set("prompt", get.prompt(event.skill))
					.set("prompt2", `你可以跳过一个阶段，令${get.translation(trigger.card)}对你无效${targets.length ? `，然后你与${get.translation(targets)}互相交换手牌` : ""}`)
					.set("ai", () => {
						const { player, controls } = get.event();
						const trigger = get.event().getTrigger();
						if (get.effect(player, trigger.card, trigger.player, player) >= 0) {
							return "cancel2";
						}
						return ["phaseDiscard", "phaseJudge", "phaseUse", "phaseDraw"].find(phase => controls.includes(phase)) || controls.randomGet();
					})
					.forResult();
				event.result = {
					bool: result.control !== "cancel2",
					cost_data: result.control,
				};
			},
			usable: 1,
			async content(event, trigger, player) {
				const phase = event.cost_data;
				player.skip(phase);
				game.log(player, "跳过了", `#y${get.translation(phase)}`);
				trigger.getParent().excluded.add(player);
				game.log(trigger.card, "对", player, "无效");
				const targets = player.getStorage("dcmingjie_effect");
				for (const target of targets.sortBySeat()) {
					if (!target.isIn()) {
						continue;
					}
					await player.swapHandcards(target);
				}
			},
			ai: {
				threaten: 0.8,
				expose: 0.2,
				effect: {
					target(card, player, target) {
						if (_status._old_dcxianfu_check || target.getStat().triggerSkill?.old_dcxianfu) {
							return;
						}
						const targets = target.getStorage("dcmingjie_effect");
						if (!targets.some(current => current.isIn()) || !Array.isArray(lib.phaseName)) {
							return;
						}
						if (!lib.phaseName.some(phase => !target.skipList.includes(phase))) {
							return;
						}
						_status._old_dcxianfu_check = true;
						const eff = get.effect(target, card, player, target);
						delete _status._old_dcxianfu_check;
						if (eff < 0) {
							return 0.5;
						}
					},
				},
			},
		},

		//曹芳
		old_dczhimin: {
			audio: "dczhimin",
			trigger: { global: "roundStart" },
			filter(event, player) {
				return game.hasPlayer(current => current !== player && current.countCards("h")) && player.getHp() > 0;
			},
			forced: true,
			group: ["old_dczhimin_mark", "old_dczhimin_draw"],
			async content(event, trigger, player) {
				const result = await player
					.chooseTarget(
						`置民：请选择至多${get.cnNumber(player.maxHp)}名其他角色`,
						"你获得这些角色各自手牌中的随机一张牌",
						(card, player, target) => {
							return target !== player && target.countCards("h");
						},
						[1, player.maxHp],
						true
					)
					.set("ai", target => {
						const player = get.player();
						return get.effect(target, { name: "shunshou_copy", position: "h" }, player, player) + 0.1;
					})
					.forResult();
				if (!result?.targets?.length) {
					return;
				}
				const targets = result.targets.sortBySeat();
				player.line(targets, "thunder");
				const toGain = [];
				for (const target of targets) {
					const cards = target.getGainableCards(player, "h");
					if (cards?.length) {
						toGain.push(...cards.randomGets(1));
					}
				}
				if (toGain.length) {
					await player.gain(toGain, "giveAuto");
				}
				await game.delayx();
			},
			ai: { threaten: 5.8 },
			mod: {
				aiOrder(player, card, num) {
					if (
						num > 0 &&
						get.itemtype(card) === "card" &&
						card.hasGaintag("old_dczhimin_tag") &&
						player.countCards("h", cardx => {
							return cardx.hasGaintag("old_dczhimin_tag") && cardx !== card;
						}) < player.maxHp
					) {
						return num / 10;
					}
				},
			},
			subSkill: {
				mark: {
					audio: "dczhimin",
					trigger: {
						player: "gainAfter",
						global: "loseAsyncAfter",
					},
					forced: true,
					filter(event, player) {
						if (_status.currentPhase === player || !event.getg(player).some(card => get.position(card) === "h" && get.owner(card) === player)) {
							return false;
						}
						return true;
					},
					async content(event, trigger, player) {
						player.addGaintag(
							trigger.getg(player).filter(card => get.position(card) === "h" && get.owner(card) === player),
							"old_dczhimin_tag"
						);
					},
				},
				draw: {
					audio: "dczhimin",
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					forced: true,
					filter(event, player) {
						const evt = event.getl(player);
						if (!evt.hs.length || player.maxHp <= player.countCards("h")) {
							return false;
						}
						return Object.values(evt.gaintag_map).flat().includes("old_dczhimin_tag");
					},
					async content(event, trigger, player) {
						await player.drawTo(player.maxHp);
					},
				},
			},
		},

		//刘懿君
		old_dcfuji: {
			audio: "dcfuji",
			trigger: {
				player: "phaseEnd",
			},
			filter(event, player) {
				return player.countCards("h") && game.hasPlayer(current => current != player);
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.skill), lib.filter.notMe)
					.set("ai", target => {
						return get.attitude(get.player(), target);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				await target.viewHandcards(player);
				const skill = `${event.name}_${target.playerid}`;
				game.addTempTag(skill, `缚·${get.translation(target.name)}`);
				player.addGaintag(player.getCards("h"), skill);
			},
			group: "old_dcfuji_effect",
			subSkill: {
				effect: {
					trigger: {
						global: "useCardToPlayer",
						player: "phaseBegin",
					},
					getIndex(event, player) {
						if (event.name == "phase") {
							return game.filterPlayer(current => {
								return player.countCards("h", card => card.hasGaintag(`old_dcfuji_${current.playerid}`));
							});
						}
						return [event.player];
					},
					filter(event, player, name, target) {
						if (!player.countCards("h", card => card.hasGaintag(`old_dcfuji_${target.playerid}`))) {
							return false;
						}
						return event.name == "phase" || event.target == player;
					},
					logTarget: (_1, _2, _3, target) => target,
					async cost(event, trigger, player) {
						const target = event.indexedData;
						if (trigger.name == "phase") {
							event.result = {
								bool: true,
								cards: player.getCards("h", card => card.hasGaintag(`old_dcfuji_${target.playerid}`)),
							};
						} else {
							event.result = await player
								.chooseCard(`###${get.prompt(event.skill, target)}###交给其任意张令其观看的牌，然后令${get.translation(trigger.card)}无效`, [1, Infinity])
								.set("filterCard", card => {
									return get.event().chooseCards.includes(card);
								})
								.set(
									"chooseCards",
									player.getCards("h", card => card.hasGaintag(`old_dcfuji_${target.playerid}`))
								)
								.set("eff", get.effect(player, trigger.card, trigger.player, player))
								.set("ai", card => {
									if (get.event().eff >= 0) {
										return 0;
									}
									return 4 - get.value(card);
								})
								.forResult();
						}
					},
					async content(event, trigger, player) {
						const {
							targets: [target],
							cards,
						} = event;
						if (trigger.name == "phase") {
							await player.give(cards, target);
							await target.recover();
						} else {
							await player.give(cards, target);
							const evt = trigger.getParent();
							evt.targets.length = 0;
							evt.all_excluded = true;
							trigger.untrigger();
						}
					},
				},
			},
		},

		//任婉
		old_dcjuanji: {
			trigger: {
				player: ["phaseUseBegin", "phaseDrawBegin", "phaseDiscardBegin"],
			},
			filter(event, player) {
				if (event.name == "phaseUse") {
					const card = new lib.element.VCard({ name: "sha" });
					return player.hasUseTarget(card, false);
				}
				if (event.name == "phaseDiscard") {
					return player.countCards("h") != player.getHandcardLimit();
				}
				return true;
			},
			audio: "dcjuanji",
			async cost(event, trigger, player) {
				const name = trigger.name.slice(5);
				event.result =
					name == "Draw"
						? await player.chooseBool(get.prompt(event.skill)).set("prompt2", "摸体力上限张牌").forResult()
						: name == "Use"
							? await player
									.chooseTarget(get.prompt(event.skill))
									.set("prompt2", "失去1点体力并视为对一名角色使用一张【杀】")
									.set("filterTarget", (event, player, target) => {
										const card = new lib.element.VCard({ name: "sha" });
										return player.canUse(card, target, false);
									})
									.set("ai", target => {
										const card = new lib.element.VCard({ name: "sha" }),
											player = get.player(),
											eff1 = get.effect(target, card, player, player),
											eff2 = get.effect(player, { name: "losehp" }, player, player);
										return Math.max(0, eff1 - eff2);
									})
									.forResult()
							: await player
									.chooseCardTarget({
										filterCard(card, player) {
											const num = get.event().numx;
											return num > 0 && lib.filter.cardDiscardable(card, player, "old_dcjuanji");
										},
										prompt: get.prompt(event.skill),
										prompt2: "将手牌调整至手牌上限，然后弃置一名角色区域里至多两张牌",
										numx: player.countCards("h") - player.getHandcardLimit(),
										selectCard() {
											const num = get.event().numx;
											if (num > 0) {
												return num;
											}
											return -1;
										},
										filterTarget(card, player, target) {
											return player == target || target.countCards("hej");
										},
										ai1(card) {
											return 10 - get.value(card);
										},
										ai2(target) {
											const player = get.player();
											return get.effect(target, { name: "guohe" }, player, player);
										},
									})
									.forResult();
			},
			async content(event, trigger, player) {
				const name = trigger.name.slice(5);
				if (name == "Draw") {
					await player.draw(player.maxHp);
				} else if (name == "Use") {
					const {
						targets: [target],
					} = event;
					const card = new lib.element.VCard({ name: "sha" });
					await player.loseHp();
					await player.useCard(card, target, false);
				} else {
					const {
						cards,
						targets: [target],
					} = event;
					if (cards?.length) {
						await player.discard(cards);
					} else {
						await player.drawTo(player.getHandcardLimit());
					}
					if (target.countCards("hej")) {
						await player.discardPlayerCard(target, "hej", [1, 2], true);
					}
				}
			},
		},
		old_dcrenshuang: {
			trigger: {
				player: ["dying", "dyingAfter"],
			},
			audio: "dcrenshuang",
			filter(event, player, name) {
				if (name == "dyingAfter") {
					return player.isIn();
				}
				return game.getRoundHistory("everything", evt => evt.name == "dying" && evt.player == player).indexOf(event) == 0;
			},
			forced: true,
			async content(event, trigger, player) {
				if (event.triggername == "dying") {
					await player.recoverTo(1);
					if (player.getAllHistory("custom", evt => evt.old_dcrenshuang).length < 3) {
						player.getHistory("custom").push({
							old_dcrenshuang: true,
						});
						await player.gainMaxHp();
					}
				} else {
					await player.link(false);
					await player.turnOver(false);
					const cards = get.inpileVCardList(info => {
						return info[0] == "trick" && player.hasUseTarget(info[2]) && !player.getStorage("old_dcrenshuang_used").includes(info[2]);
					});
					if (!cards?.length) {
						return;
					}
					const result = await player
						.chooseButton(["纫霜：选择要视为使用的牌", [cards, "vcard"]], true)
						.set("ai", button => {
							return get.player().getUseValue(button.link[2]);
						})
						.forResult();
					if (result?.bool) {
						player.addTempSkill("old_dcrenshuang_used", "roundStart");
						player.markAuto("old_dcrenshuang_used", result.links[0][2]);
						const card = new lib.element.VCard({ name: result.links[0][2] });
						if (player.hasUseTarget(card)) {
							await player.chooseUseTarget(card, true);
						}
					}
				}
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
			},
		},

		//任婉-二版
		oldx_dcjuanji: {
			audio: "dcjuanji",
			enable: "phaseUse",
			filter(event, player) {
				return player.getStorage("oldx_dcjuanji_used").length < 3 && event.juanji_record > 0;
			},
			onChooseToUse(event) {
				if (!game.online && !event.juanji_record) {
					const num = event.player.getStat("skill")["oldx_dcjuanji_backup"] ?? 0;
					event.set("juanji_record", num + 1);
				}
			},
			chooseButton: {
				dialog(event, player) {
					const dialog = ui.create.dialog("狷急"),
						num = event.juanji_record;
					const list = [
						["damage", `令你与一名其他角色各回复${num}点体力，然后对你与其各造成${num}点伤害`],
						["discard", `获得至多${num}名其他角色各一张牌，然后你翻面`],
						["draw", `摸${num}张牌，然后你弃置一张牌`],
					];
					dialog.add([list, "textbutton"]);
					dialog.direct = true;
					return dialog;
				},
				filter(button, player) {
					if (player.getStorage("oldx_dcjuanji_used").includes(button.link)) {
						return false;
					}
					return (
						button.link == "draw" ||
						game.hasPlayer(current => {
							if (current == player) {
								return false;
							}
							return button.link == "damage" || current.countCards("he");
						})
					);
				},
				check(button) {
					const player = get.player(),
						num = get.event().getParent().juanji_record;
					switch (button.link) {
						case "damage": {
							let eff = current => {
								const recover = Math.min(current.getDamagedHp(), num);
								return recover * get.recoverEffect(current, player, player) + num * get.damageEffect(current, player, player);
							};
							const target = game.filterPlayer().maxBy(
								current => eff(current),
								current => current != player
							);
							if (player.hasSkill("oldx_dcrenshuang")) {
								let num2 = player.getHp(true) + Math.min(player.getDamagedHp(), num) - num;
								if (num2 == 1) {
									return 114514;
								} else if (num2 < 1 && player.countCards("hs", card => get.tag(card, "save")) > -num2) {
									return 0.3;
								}
							}
							if (!target) {
								return 0;
							}
							return eff(player) + eff(target);
						}
						case "discard": {
							let eff = current => get.effect(current, { name: "guohe_copy2" }, player, player);
							let discard = game.filterPlayer(current => current != player && eff(current) > 0).sort((a, b) => eff(a) - eff(b));
							let discard2 = discard.slice(0, Math.min(game.countPlayer(), num, discard.length)).reduce((sum, current) => sum + eff(current), 0);
							return discard2;
						}
						default: {
							return num * 0.4;
						}
					}
				},
				backup(links, player) {
					return {
						audio: "dcjuanji",
						numx: get.event().juanji_record,
						choice: links[0],
						damageCheck: (function () {
							if (player.hasSkill("oldx_dcrenshuang")) {
								const num = get.event().juanji_record;
								let num2 = player.getHp(true) + Math.min(player.getDamagedHp(), num) - num;
								if (num2 == 1 || (num2 < 1 && player.countCards("hs", card => get.tag(card, "save")) > -num2)) {
									return true;
								}
							}
							return false;
						})(),
						filterTarget(card, player, target) {
							if (target == player) {
								return false;
							}
							const { choice } = get.info("oldx_dcjuanji_backup");
							switch (choice) {
								case "damage": {
									return true;
								}
								case "discard": {
									return target.countCards("he");
								}
								default: {
									return false;
								}
							}
						},
						selectTarget() {
							const { choice, numx } = get.info("oldx_dcjuanji_backup");
							switch (choice) {
								case "damage": {
									return 1;
								}
								case "discard": {
									return [1, numx];
								}
								default: {
									return -1;
								}
							}
						},
						multiline: true,
						multitarget: true,
						async content(event, trigger, player) {
							const { choice, numx } = get.info(event.name);
							player.addTempSkill("oldx_dcjuanji_used", "phaseChange");
							player.markAuto("oldx_dcjuanji_used", choice);
							switch (choice) {
								case "damage": {
									for (const method of ["recover", "damage"]) {
										for (const current of [player, ...event.targets]) {
											if (current.isIn()) {
												await current[method](numx);
											}
										}
									}
									break;
								}
								case "discard": {
									await player.gainMultiple(event.targets, "he");
									await player.turnOver();
									break;
								}
								default: {
									await player.draw(numx);
									await player.chooseToDiscard("he", 1, true);
									break;
								}
							}
						},
						ai1() {
							return 1;
						},
						ai2(target) {
							const { choice, numx, damageCheck } = get.info("oldx_dcjuanji_backup"),
								player = get.player();
							switch (choice) {
								case "damage": {
									let eff = current => {
										const recover = Math.min(current.getDamagedHp(), numx);
										return recover * get.recoverEffect(current, player, player) + numx * get.damageEffect(current, player, player);
									};
									if (damageCheck) {
										return eff(target);
									}
									return eff(player) + eff(target);
								}
								case "discard": {
									return get.effect(target, { name: "guohe_copy2" }, player, player);
								}
								default: {
									return 1;
								}
							}
						},
					};
				},
				prompt(links, player) {
					const { choice, numx: num } = get.info("oldx_dcjuanji_backup");
					switch (choice) {
						case "damage": {
							return `令你与一名其他角色各回复${num}点体力，然后对你与其各造成${num}点伤害`;
						}
						case "discard": {
							return `获得至多${num}名其他角色各一张牌，然后你翻面`;
						}
						default: {
							return `摸${num}张牌，然后你弃置一张牌`;
						}
					}
				},
			},
			ai: {
				order: 7,
				result: {
					player: 1,
				},
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
				backup: {},
			},
		},
		oldx_dcrenshuang: {
			trigger: {
				player: ["changeHpAfter"],
			},
			audio: "dcrenshuang",
			forced: true,
			filter(event, player) {
				return player.hp === 1 && event.changedHp !== 0;
			},
			async content(event, trigger, player) {
				await player.link(false);
				await player.turnOver(false);
				player.addTempSkill("oldx_dcrenshuang_effect", "roundStart");
				const cards = get.inpileVCardList(info => {
					return info[0] === "trick" && player.hasUseTarget(info[2]) && !player.getStorage("oldx_dcrenshuang_used").includes(info[2]);
				});
				if (!cards?.length) {
					return;
				}
				const result = await player
					.chooseButton(["纫霜：选择要视为使用的牌", [cards, "vcard"]], true)
					.set("ai", button => {
						return get.player().getUseValue(button.link[2]);
					})
					.forResult();
				if (result?.bool) {
					player.addTempSkill("oldx_dcrenshuang_used", "roundStart");
					player.markAuto("oldx_dcrenshuang_used", result.links[0][2]);
					const card = new lib.element.VCard({
						name: result.links[0][2],
						isCard: true,
					});
					if (player.hasUseTarget(card)) {
						await player.chooseUseTarget(card, true);
					}
				}
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
				effect: {
					charlotte: true,
					trigger: { target: "useCardToTarget" },
					forced: true,
					filter(event, player) {
						return event.player !== player;
					},
					async content(event, trigger, player) {
						trigger.getParent().excluded.add(player);
						game.log(trigger.card, "对", player, "无效");
						await player.removeSkill("oldx_dcrenshuang_effect");
					},
					intro: { content: "其他角色本轮对你使用的下一张牌无效" },
				},
			},
		},

		//新杀滕芳兰
		old_dcaichen: {
			audio: "dcaichen",
			init(player) {
				game.addGlobalSkill("old_dcaichen_hit");
			},
			onremove(player) {
				if (!game.hasPlayer(current => current.hasSkill("old_dcaichen", null, null, false), true)) {
					game.removeGlobalSkill("old_dcaichen_hit");
				}
			},
			trigger: {
				player: ["loseAfter", "phaseDiscardBefore"],
				target: "useCardToTargeted",
			},
			filter(event, player, name) {
				if (event.name == "phaseDiscard") {
					return ui.cardPile.childNodes.length > 40;
				}
				if (name == "useCardToTargeted") {
					return ui.cardPile.childNodes.length < 40 && get.suit(event.card) == "spade";
				}
				const evt = event.getParent(2);
				if (evt.name != "dcluochong" || evt.player != player) {
					return false;
				}
				if (!event.getl(player).cards.length) {
					return false;
				}
				return ui.cardPile.childNodes.length > 80;
			},
			forced: true,
			content() {
				if (trigger.name.indexOf("lose") == 0) {
					player.draw(2);
				} else if (trigger.name == "phaseDiscard") {
					trigger.cancel();
					game.log(player, "跳过了弃牌阶段");
				} else {
					trigger.directHit.add(player);
					game.log(player, "不可响应", trigger.card);
				}
			},
			subSkill: {
				hit: {
					trigger: { player: "dieAfter" },
					filter(event, player) {
						return !game.hasPlayer(current => current.hasSkill("old_dcaichen", null, null, false), true);
					},
					silent: true,
					forceDie: true,
					content() {
						game.removeGlobalSkill("old_dcaichen_hit");
					},
					ai: {
						directHit_ai: true,
						skillTagFilter(player, tag, arg) {
							return arg && arg.card && arg.target && arg.target.hasSkill("old_dcaichen") && ui.cardPile.childNodes.length < 40 && get.suit(arg.card) === "spade";
						},
					},
				},
			},
		},

		//二刘
		old_dcllqixin: {
			audio: "dcllqixin",
			trigger: {
				player: ["gainAfter", "useCard"],
				global: "loseAsyncAfter",
			},
			filter(event, player) {
				if (event.name === "useCard") {
					return event.getParent().name !== "old_dcllqixin" && get.type(event.card) === "basic";
				}
				if (event.name === "gain" && (event.getParent().name !== "draw" || event.getParent(2).name === "old_dcllqixin")) {
					return false;
				}
				if (event.name !== "gain" && event.type !== "draw") {
					return false;
				}
				return event.getg(player).length === 2;
			},
			frequent: true,
			async cost(event, trigger, player) {
				if (trigger.name == "useCard") {
					event.result = await player.chooseBool(get.prompt(event.skill), "摸两张牌").set("frequentSkill", event.skill).forResult();
				} else {
					event.result = await player
						.chooseToUse(
							function (card, player, event) {
								if (get.type(card) !== "basic") {
									return false;
								}
								return lib.filter.cardEnabled.apply(this, arguments);
							},
							`###${get.prompt(event.skill)}###使用一张基本牌`
						)
						.set("chooseonly", true)
						.set("addCount", false)
						.forResult();
				}
			},
			async content(event, trigger, player) {
				if (trigger.name === "useCard") {
					await player.draw(2);
				} else {
					const { result } = event.cost_data;
					await player.useResult(result, event);
				}
			},
		},

		//庞凤衣
		old_dcyitong: {
			audio: "dcyitong",
			trigger: {
				global: ["phaseBefore", "loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
				player: "enterGame",
			},
			filter(event, player, name) {
				const suits = player.getStorage("old_dcyitong");
				if (name === "phaseBefore" || name === "enterGame") {
					return suits.length < 4 && (event.name !== "phase" || game.phaseNumber === 0);
				}
				return suits.some(suit => {
					if (!event.getd?.().some(card => get.suit(card, false) === suit)) return false;
					return (
						game
							.getGlobalHistory("everything", evt => {
								return evt.getd?.()?.some(card => get.suit(card, false) === suit);
							})
							.indexOf(event) === 0
					);
				});
			},
			forced: true,
			async content(event, trigger, player) {
				const name = event.triggername,
					storage = player.getStorage("old_dcyitong"),
					suits = lib.suit
						.filter(suit => {
							if (name === "phaseBefore" || name === "enterGame") return !storage.includes(suit);
							if (!storage.includes(suit) || !trigger.getd?.().some(card => get.suit(card, false) === suit)) return false;
							return (
								game
									.getGlobalHistory("everything", evt => {
										return evt.getd?.()?.some(card => get.suit(card, false) === suit);
									})
									.indexOf(trigger) === 0
							);
						})
						.reverse();
				if (name === "phaseBefore" || name === "enterGame") {
					const result =
						suits.length > 1
							? await player
									.chooseControl(suits)
									.set("ai", () => {
										return get.event().controls.randomGet();
									})
									.set("prompt", "异瞳：请记录一个花色")
									.forResult()
							: { control: suits[0] };
					const suit = result.control;
					if (suit) {
						player.markAuto("old_dcyitong", [suit]);
						player.addTip("old_dcyitong", get.translation("old_dcyitong") + player.getStorage("old_dcyitong").reduce((str, suit) => str + get.translation(suit), ""));
					}
				} else {
					let gains = [];
					for (const suitx of suits) {
						for (const suit of lib.suit.slice().reverse()) {
							if (suitx === suit) continue;
							const card = get.cardPile(card => get.suit(card) === suit && !gains.includes(card));
							if (card) gains.push(card);
						}
					}
					if (gains.length) await player.gain(gains, "gain2");
				}
			},
			onremove(player, skill) {
				delete player.storage[skill];
				player.removeTip(skill);
			},
			intro: { content: "已记录$花色" },
		},
		old_dcpeiniang: {
			audio: "dcpeiniang",
			mod: {
				cardUsable(card) {
					if (card?.storage?.old_dcpeiniang) return Infinity;
				},
			},
			enable: "chooseToUse",
			filterCard(card, player) {
				return player.getStorage("old_dcyitong").includes(get.suit(card));
			},
			viewAs: {
				name: "jiu",
				storage: { old_dcpeiniang: true },
			},
			prompt() {
				const player = get.player();
				return "将" + player.getStorage("old_dcyitong").reduce((str, suit) => str + get.translation(suit), "") + "牌当作【酒】使用";
			},
			check(card, player) {
				return 0 + lib.skill.oljiuchi?.check?.(card, player);
			},
			precontent() {
				event.getParent().addCount = false;
			},
			position: "hes",
			ai: {
				jiuOther: true,
				combo: "old_dcyitong",
			},
			trigger: { source: "recoverBegin" },
			filter(event, player) {
				if (event.name === "chooseToUse") return player.hasCard(card => lib.skill.old_dcpeiniang.filterCard(card, player), "hes");
				return event.getParent()?.name === "jiu" && event.num + event.player.hp < 1;
			},
			forced: true,
			locked: false,
			logTarget: "player",
			content() {
				trigger.num = 1 - trigger.player.hp;
			},
		},

		//诸葛京
		old_dcpijian: {
			audio: "dcpijian",
			trigger: {
				player: "phaseEnd",
			},
			filter(event, player) {
				return player.getExpansions("dcyanzuo").length >= game.countPlayer();
			},
			locked: true,
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2("old_dcpijian"))
					.set("ai", target => {
						const player = _status.event.player;
						return get.damageEffect(target, player, player);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				await player.loseToDiscardpile(player.getExpansions("dcyanzuo"));
				const target = event.targets[0];
				await target.damage(2);
			},
			ai: {
				combo: "dcyanzuo",
			},
		},

		//柏灵筠
		old_dclinghui: {
			audio: "dclinghui",
			trigger: {
				global: "phaseJieshuBegin",
			},
			filter(event, player) {
				if (_status.currentPhase === player) {
					return true;
				}
				return game.getGlobalHistory("everything", evt => evt.name == "dying").length;
			},
			frequent: true,
			async content(event, trigger, player) {
				let cards = get.cards(3);
				await game.cardsGotoOrdering(cards);
				const { bool, links } = await player
					.chooseButton(["灵慧：是否使用其中的一张牌并获得剩余牌？", cards])
					.set("filterButton", button => {
						return get.player().hasUseTarget(button.link);
					})
					.set("ai", button => {
						return get.event().player.getUseValue(button.link);
					})
					.forResult();
				if (bool) {
					const card = links[0];
					cards.remove(card);
					player.$gain2(card, false);
					await game.delayx();
					await player.chooseUseTarget(true, card, false);
					cards = cards.filterInD();
					if (cards.length) {
						await player.gain(cards, "gain2");
					}
				}
				if (cards.length) {
					cards.reverse();
					game.cardsGotoPile(cards.filterInD(), "insert");
					game.log(player, "将", get.cnNumber(cards.length), "张牌置于了牌堆顶");
				}
			},
		},

		//阮瑀
		old_miaoxian: {
			hiddenCard(player, name) {
				return get.type(name) == "trick" && !player.getStorage("old_miaoxian_used").contains(name) && player.countCards("h", { color: "black" }) == 1;
			},
			enable: "chooseToUse",
			filter(event, player) {
				var cards = player.getCards("h", { color: "black" });
				if (cards.length != 1) return false;
				var mod2 = game.checkMod(cards[0], player, "unchanged", "cardEnabled2", player);
				if (mod2 === false) return false;
				var storage = player.getStorage("old_miaoxian_used");
				for (var i of lib.inpile) {
					if (
						!storage.contains(i) &&
						get.type(i) == "trick" &&
						event.filterCard(
							{
								name: i,
								cards: cards,
							},
							player,
							event
						)
					)
						return true;
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					var cards = player.getCards("h", { color: "black" });
					var storage = player.getStorage("old_miaoxian_used");
					var list = [];
					for (var i of lib.inpile) {
						if (
							!storage.contains(i) &&
							get.type(i) == "trick" &&
							event.filterCard(
								{
									name: i,
									cards: cards,
								},
								player,
								event
							)
						) {
							list.push(["锦囊", "", i]);
						}
					}
					return ui.create.dialog("妙弦", [list, "vcard"], "hidden");
				},
				check(button) {
					var player = _status.event.player;
					return player.getUseValue({ name: button.link[2] }) + 1;
				},
				backup(links, player) {
					return {
						audio: "miaoxian",
						popname: true,
						filterCard: { color: "black" },
						selectCard: -1,
						position: "h",
						viewAs: {
							name: links[0][2],
						},
						onuse(links, player) {
							if (!player.storage.old_miaoxian_used) player.storage.old_miaoxian_used = [];
							player.storage.old_miaoxian_used.add(links.card.name);
							player.addTempSkill("old_miaoxian_used");
						},
					};
				},
				prompt(links, player) {
					return "将" + get.translation(player.getCards("h", { color: "black" })[0]) + "当做" + get.translation(links[0][2]) + "使用";
				},
			},
			group: "old_miaoxian_use",
			subfrequent: ["use"],
			subSkill: {
				use: {
					audio: "miaoxian",
					trigger: { player: "loseAfter" },
					frequent: true,
					prompt: "是否发动【妙弦】摸一张牌？",
					filter(event, player) {
						var evt = event.getParent();
						if (evt.name != "useCard") return false;
						return event.hs && event.hs.length == 1 && event.cards && event.cards.length == 1 && get.color(event.hs[0], player) == "red" && !player.countCards("h", { color: "red" });
					},
					content() {
						player.draw();
					},
				},
				backup: {
					audio: "miaoxian",
				},
			},
			ai: {
				order: 12,
				result: {
					player: 1,
				},
			},
		},

		//徐荣
		old_xionghuo: {
			audio: "xinfu_xionghuo",
			enable: "phaseUse",
			filter(event, player) {
				return player.countMark("old_xionghuo") > 0;
			},
			filterTarget(card, player, target) {
				return player != target && !target.hasMark("old_xionghuo");
			},
			content() {
				player.removeMark("old_xionghuo", 1);
				target.addMark("old_xionghuo", 1);
			},
			ai: {
				order: 11,
				result: {
					target(player, target) {
						if (
							(player.countMark("old_xionghuo") >= 2 ||
								!game.hasPlayer(function (current) {
									return current != player && get.attitude(player, current) < 0 && current.hasMark("old_xionghuo");
								})) &&
							player.countCards("h", function (card) {
								return (
									get.tag(card, "damage") &&
									player.canUse(card, target, null, true) &&
									player.getUseValue(card) > 0 &&
									get.effect_use(target, card, player) > 0 &&
									target.hasSkillTag("filterDamage", null, {
										player: player,
										card: card,
									})
								);
							})
						) {
							return 3 / Math.max(1, target.hp);
						}
						if (
							(!player.hasUnknown() &&
								game.countPlayer(function (current) {
									return get.attitude(player, current) < 0;
								}) <= 1) ||
							player.countMark("old_xionghuo") >= 2
						) {
							return -1;
						}
						return 0;
					},
				},
				effect: {
					player(card, player, target) {
						if (
							player != target &&
							get.tag(card, "damage") &&
							target &&
							target.hasMark("old_xionghuo") &&
							!target.hasSkillTag("filterDamage", null, {
								player: player,
								card: card,
							})
						) {
							return [1, 0, 1, -2];
						}
					},
				},
				threaten: 1.6,
			},
			marktext: "戾",
			intro: {
				name: "暴戾",
				content: "mark",
			},
			group: ["old_xionghuo_init", "old_xionghuo_damage", "old_xionghuo_effect"],
			subSkill: {
				init: {
					audio: "xinfu_xionghuo",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					filter(event, player) {
						// 标记本身无上限，这里只防止 enterGame 与开局那次 phaseBefore 重复发放
						if (player.countMark("old_xionghuo")) {
							return false;
						}
						return event.name != "phase" || game.phaseNumber == 0;
					},
					forced: true,
					locked: false,
					content() {
						player.addMark("old_xionghuo", 3);
					},
				},
				damage: {
					audio: "xinfu_xionghuo",
					trigger: { source: "damageBegin1" },
					filter(event, player) {
						return event.player.countMark("old_xionghuo") > 0 && event.player != player;
					},
					forced: true,
					locked: false,
					logTarget: "player",
					content() {
						trigger.num++;
					},
				},
				effect: {
					audio: "xinfu_xionghuo",
					trigger: { global: "phaseUseBegin" },
					filter(event, player) {
						return event.player.countMark("old_xionghuo") > 0 && event.player != player;
					},
					line: false,
					forced: true,
					locked: false,
					logTarget: "player",
					async content(event, trigger, player) {
						trigger.player.removeMark("old_xionghuo", trigger.player.countMark("old_xionghuo"));
						const num = get.rand(0, 2);
						switch (num) {
							case 0: {
								player.line(trigger.player, "fire");
								await trigger.player.damage("fire");
								trigger.player.addTempSkill("old_xionghuo_disable");
								trigger.player.markAuto("old_xionghuo_disable", [player]);
								break;
							}
							case 1: {
								player.line(trigger.player, "water");
								await trigger.player.loseHp();
								trigger.player.addMark("old_xionghuo_low", 1, false);
								trigger.player.addTempSkill("old_xionghuo_low");
								break;
							}
							case 2: {
								player.line(trigger.player, "green");
								const cards = trigger.player.getGainableCards(player, "he");
								if (cards.length) {
									await player.gain(cards.randomGets(2), trigger.player, "giveAuto", "bySelf");
								}
								break;
							}
						}
						await game.delay();
					},
				},
				disable: {
					mod: {
						playerEnabled(card, player, target) {
							if (card.name == "sha" && player.getStorage("old_xionghuo_disable").includes(target)) {
								return false;
							}
						},
					},
					charlotte: true,
					onremove: true,
					mark: true,
					marktext: "禁",
					intro: { content: "不能对$使用【杀】" },
				},
				low: {
					mod: {
						maxHandcard(player, num) {
							return num - player.countMark("old_xionghuo_low");
						},
					},
					charlotte: true,
					onremove: true,
					mark: true,
					marktext: "减",
					intro: { content: "手牌上限-#" },
				},
			},
		},
		old_shajue: {
			audio: "xinfu_shajue",
			trigger: { global: "dying" },
			filter(event, player) {
				return event.player != player;
			},
			forced: true,
			content() {
				player.addMark("old_xionghuo", 1);
				if (trigger.player.hp < 0 && get.itemtype(trigger.parent.cards) == "cards" && trigger.parent.cards.some(card => get.position(card, true) == "o")) {
					player.gain(
						trigger.parent.cards.filter(card => get.position(card, true) == "o"),
						"gain2"
					);
				}
			},
			ai: {
				combo: "old_xionghuo",
			},
		},

		//新杀陈祗
		old_dcczchouxi: {
			getList(player, event) {
				const num = player.countRoundHistory("useSkill", evt => get.sourceSkillFor(evt.skill) === "old_dcczchouxi") + 1;
				const vcards = get.inpileVCardList(info => {
					if (!get.is.damageCard({ name: info[2], nature: info[3] })) {
						return false;
					}
					if (typeof get.cardNameLength({ name: info[2] }) !== "number" || get.cardNameLength({ name: info[2] }) > num) {
						return false;
					}
					if (!event) {
						return player.hasUseTarget({
							name: info[2],
							nature: info[3],
							storage: { old_dcczchouxi: true },
						});
					}
					return event.filterCard(
						get.autoViewAs(
							{
								name: info[2],
								nature: info[3],
								storage: { old_dcczchouxi: true },
							},
							"unsure"
						),
						player,
						event
					);
				});
				return vcards;
			},
			audio: "dcczchouxi",
			limited: true,
			skillAnimation: true,
			animationColor: "orange",
			enable: "phaseUse",
			onChooseToUse(event) {
				if (game.online || event.old_dcczchouxi) {
					return;
				}
				const player = event.player;
				const list = get.info("old_dcczchouxi").getList(player, event);
				event.set("old_dcczchouxi", list);
			},
			filter(event, player) {
				return event.old_dcczchouxi?.length > 0;
			},
			chooseButton: {
				dialog(event, player) {
					const list = event.old_dcczchouxi;
					const dialog = ui.create.dialog("仇隙", [list, "vcard"], "hidden");
					dialog.direct = true;
					return dialog;
				},
				check(button) {
					const player = get.player();
					const card = get.autoViewAs({
						name: button.link[2],
						nature: button.link[3],
						storage: { dcchouxi: true },
					});
					return player.getUseValue(card);
				},
				backup(links, player) {
					return {
						audio: "dcczchouxi",
						popname: true,
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
							isCard: true,
							storage: { old_dcczchouxi: true },
						},
						filterCard: () => false,
						selectCard: -1,
						async precontent(event, trigger, player) {
							player.awakenSkill("old_dcczchouxi");
							player.addSkill("old_dcczchouxi_refresh");
							player.addTempSkill("old_dcczchouxi_effect");
							event.getParent().addCount = false;
						},
					};
				},
				prompt(links, player) {
					return `视为使用${get.translation(links[0][3] || "")}【${get.translation(links[0][2])}】`;
				},
			},
			locked: false,
			mod: {
				cardUsable(card, player) {
					if (card?.storage?.old_dcczchouxi) {
						return Infinity;
					}
				},
			},
			ai: {
				order: 7,
				result: { player: 1 },
			},
			group: "old_dcczchouxi_damage",
			subSkill: {
				backup: {},
				damage: {
					audio: "dcczchouxi",
					trigger: { player: "damageEnd" },
					filter(event, player) {
						const list = get.info("old_dcczchouxi").getList(player);
						return list.length > 0;
					},
					async cost(event, trigger, player) {
						const list = get.info("old_dcczchouxi").getList(player);
						const result = await player
							.chooseButton([`###${get.prompt(event.skill)}###你可以视为使用其中一张牌`, [list, "vcard"]])
							.set("ai", button => {
								const player = get.player();
								return player.getUseValue({
									name: button.link[2],
									nature: button.link[3],
								});
							})
							.forResult();
						event.result = {
							bool: result?.bool,
							cost_data: result?.links,
						};
					},
					async content(event, trigger, player) {
						player.awakenSkill("old_dcczchouxi");
						player.addSkill("old_dcczchouxi_refresh");
						player.addTempSkill("old_dcczchouxi_effect");
						const card = get.autoViewAs({
							name: event.cost_data[0][2],
							nature: event.cost_data[0][3],
							isCard: true,
							storage: { old_dcczchouxi: true },
						});
						await player.chooseUseTarget(card, true, false).set("prompt", `选择${get.translation(card)}的目标`);
					},
				},
				refresh: {
					charlotte: true,
					audio: "dcczchouxi",
					trigger: {
						player: "loseAfter",
						global: "loseAsyncAfter",
					},
					filter(event, player) {
						const cards = event.getl?.(player)?.hs;
						return event.type === "discard" && event.getlx !== false && cards?.length >= player.countCards("h");
					},
					forced: true,
					async content(event, trigger, player) {
						player.removeSkill(event.name);
						player.refreshSkill("old_dcczchouxi");
					},
				},
				effect: {
					charlotte: true,
					audio: "dcczchouxi",
					trigger: { player: "useCard2" },
					filter(event, player) {
						if (!event.card?.storage?.old_dcczchouxi) {
							return false;
						}
						return game.hasPlayer(current => {
							if (!current.hasRoundHistory("sourceDamage", evt => evt.player === player, 0)) {
								return false;
							}
							return !event.targets.includes(current) && lib.filter.targetEnabled2(event.card, player, current);
						});
					},
					async cost(event, trigger, player) {
						const targets = game.filterPlayer(current => {
							if (!current.hasRoundHistory("sourceDamage", evt => evt.player === player, 0)) {
								return false;
							}
							return !trigger.targets.includes(current) && lib.filter.targetEnabled2(trigger.card, player, current);
						});
						event.result = await player
							.chooseTarget(get.prompt(event.skill), `额外指定任意个本轮对你造成过伤害的角色为${get.translation(trigger.card)}的目标`, (card, player, target) => {
								return get.event().targets.includes(target);
							})
							.set("ai", target => {
								const player = get.player();
								const trigger = get.event().getTrigger();
								return get.effect(target, trigger.card, player, player);
							})
							.set("targets", targets)
							.forResult();
					},
					async content(event, trigger, player) {
						if (!event.isMine() && !event.isOnline()) {
							await game.delayx();
						}
						trigger.targets.addArray(event.targets);
						game.log(event.targets, "成为了", trigger.card, "的目标");
					},
				},
			},
		},

		//威关银屏
		old_dcshaowei: {
			audio: "dcshaowei",
			audioname: ["v_guanyinping_shadow"],
			trigger: {
				player: "loseAfter",
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			filter(event, player, name, index) {
				if (index && player.getStorage("old_dcshaowei_used").includes(index)) {
					return false;
				}
				if (event.name === "gain" && event.player === player) {
					return false;
				}
				const evt = event.getl?.(player);
				if (!evt?.cards2?.length) {
					return false;
				}
				const suits = evt.cards2
					.map(card => get.suit(card, player))
					.filter(suit => ["diamond", "heart"].includes(suit))
					.unique();
				if (!player.isDamaged() && !player.hasDisabledSlot()) {
					suits.remove("heart");
				}
				return index ? suits.includes(index) : suits.length > 0;
			},
			getIndex(event, player) {
				const evt = event.getl?.(player);
				return evt.cards2
					.map(card => get.suit(card, player))
					.filter(suit => ["diamond", "heart"].includes(suit))
					.unique();
			},
			prompt2(event, player, name, suit) {
				if (suit == "diamond") return "你失去♦️牌后，你可以摸三张红色牌";
				return "你失去♥️牌后，你可以回复1点体力并恢复一个装备栏";
			},
			async content(event, trigger, player) {
				const suit = event.indexedData;
				player.addTempSkill("old_dcshaowei_used");
				player.markAuto("old_dcshaowei_used", [suit]);
				if (suit == "diamond") {
					const cards = [];
					while (cards.length < 3) {
						const card = get.cardPile2(card => get.color(card, false) == "red" && !cards.includes(card), "random");
						if (!card) {
							break;
						}
						cards.push(card);
					}
					if (cards.length) {
						await player.gain(cards, "draw");
					}
				} else {
					await player.recover();
					if (player.hasDisabledSlot()) {
						await player.chooseToEnable();
						player.changeSkin({ skill: "old_dcshaowei" }, "v_guanyinping_shadow");
					}
				}
			},
			subSkill: {
				used: { charlotte: true, onremove: true },
			},
		},

		//威马超
		old_dczhongtao: {
			audio: "dczhongtao",
			enable: "phaseUse",
			usable: 1,
			chooseButton: {
				dialog(event, player) {
					return ui.create.dialog(`###众讨###出牌阶段限一次，你可以选择至多${Math.min(4, player.getDamagedHp() + 2)}种花色，然后随机获得弃牌堆中你选择花色的各一张牌。`, [lib.suit.map(suit => "lukai_" + suit), "vcard"]);
				},
				check(button) {
					return Math.random();
				},
				select() {
					const player = get.player();
					return [2, 2 + player.getDamagedHp()];
				},
				backup(links) {
					return {
						audio: "dczhongtao",
						suits: links.map(list => list[2].slice(6)),
						async content(event, trigger, player) {
							const suits = get.info(event.name).suits;
							const cards = [];
							for (const suit of suits) {
								const card = lib.skill.old_dczhongtao.getCard(
									card => get.suit(card) == suit,
									cards.some(j => get.position(j) == "j"),
									cards.some(e => get.position(e) == "e"),
									player
								);
								if (card) {
									cards.push(card);
								}
							}
							if (cards.length) {
								await player.gain(cards, "gain2");
							} else {
								player.chat("牌堆我对你的爱像叮咚鸡");
							}
						},
					};
				},
			},
			/*珪珪：拿牌优先级应该是
							优先拿判定区 然后装备区 弃牌堆 最后是牌堆
							然后判定区和装备区最多各拿一张
							装备区副类别可能细分还有优先级 就不重要了
							然后弃牌堆优先
							最后才是牌堆*/
			getCard(filter, noj, noe, player) {
				let curs = game.filterPlayer(() => true).sortBySeat();
				//优先拿自己的
				curs.sortBySeat(player);
				//判定区
				if (noj != true) {
					for (let i = 0; i < curs.length; i++) {
						const jx = curs[i].getCards("j");
						for (let j = 0; j < jx.length; j++) {
							if (filter(jx[j])) {
								return jx[j];
							}
						}
					}
				}
				//装备区
				if (noe != true) {
					for (let i = 0; i < curs.length; i++) {
						const ex = curs[i].getCards("e");
						for (let j = 0; j < ex.length; j++) {
							if (filter(ex[j])) {
								return ex[j];
							}
						}
					}
				}
				//弃牌堆
				const card1 = get.discardPile(filter, "random");
				if (card1) {
					return card1;
				}
				//牌堆
				const card2 = get.cardPile2(filter, "random");
				if (card2) {
					return card2;
				}
				return null;
			},
			//珪珪：刷新的部分是众讨本身的效果而不是拿牌后的buff
			group: "old_dczhongtao_reset",
			subSkill: {
				backup: {},
				reset: {
					audio: "dczhongtao",
					forced: true,
					locked: false,
					popup: false,
					onremove: true,
					intro: {
						content: "已使用了 $",
					},
					trigger: { player: ["useCardAfter", "phaseAfter"] },
					filter(event, player) {
						if (event.name == "useCard") {
							return _status.currentPhase == player;
						}
						return true;
					},
					async content(event, trigger, player) {
						if (event.triggername == "phaseAfter") {
							player.setStorage(event.name, [], true);
							return;
						}
						player.markAuto(event.name, get.type2(trigger.card));
						if (player.getStorage(event.name).length >= 3) {
							player.setStorage(event.name, [], true);
							if (player.getStat().skill.old_dczhongtao > 0) {
								player.getStat().skill.old_dczhongtao--;
								player.popup("众讨");
								game.log(player, "重置了", "#g【众讨】");
							}
						}
					},
				},
			},
			ai: {
				order: 7,
				result: {
					player: 1,
				},
			},
		},

		//新杀威张星彩
		old_dchuangnu: {
			audio: "dchuangnu",
			audioname: ["v_zhangxingcai_shadow"],
			enable: "phaseUse",
			group: ["old_dchuangnu_damage"],
			choiceMap: {
				async discard(player, num) {
					const result = await player
						.chooseTarget({
							prompt: `煌怒：弃置一名角色${num}张手牌`,
							filterTarget(card, player, target) {
								return target.countDiscardableCards(player, "h") > 0;
							},
							ai(target) {
								return get.effect(target, { name: "guohe_copy2", position: "h" }, get.player(), get.player());
							},
							forced: true,
						})
						.forResult();
					const { targets } = result;
					if (targets?.length) {
						const [target] = targets;
						player.line(target, "yellow");
						await player.discardPlayerCard({
							target,
							position: "h",
							forced: true,
							selectButton: num,
						});
					}
				},
				async sha(player, num) {
					await player.chooseUseTarget({
						card: get.autoViewAs({ name: "sha", isCard: true }),
						nodistance: true,
						addCount: false,
						forced: true,
					});
				},
				async exclude(player, num) {
					const result = await player
						.chooseTarget({
							prompt: `煌怒：令一名角色本回合下次使用牌无效`,
							ai(target) {
								return -get.attitude(get.player(), target) * target.countCards("h");
							},
							forced: true,
						})
						.forResult();
					const { targets } = result;
					if (targets?.length) {
						const [target] = targets;
						player.line(target, "yellow");
						target.addTempSkill("old_dchuangnu_exclude");
					}
				},
			},
			chooseButton: {
				dialog(event, player) {
					const num = player.getHistory("useSkill", evt => get.sourceSkillFor(evt.skill) == "old_dchuangnu").length + 1;
					const dialog = ui.create.dialog(`###煌怒###请选择一项`, [
						[
							["discard", `弃置一名角色${num}张手牌`],
							["sha", "视为使用一张无距离限制的【杀】"],
							["exclude", "令一名角色本回合下次使用牌无效"],
						],
						"textbutton",
					]);
					return dialog;
				},
				filter(button) {
					const player = get.player();
					if (button.link == "discard") {
						return game.hasPlayer(target => target.countDiscardableCards(player, "h") > 0);
					}
					if (button.link == "sha") {
						return player.hasUseTarget(get.autoViewAs({ name: "sha", isCard: true }), false, false);
					}
					return true;
				},
				check(button) {
					const player = get.player();
					if (button.link == "discard") {
						return Math.max(...game.filterPlayer(target => target.countDiscardableCards(player, "h") > 0).map(target => get.effect(target, { name: "guohe_copy2", position: "h" }, player, player)));
					}
					if (button.link == "sha") {
						return player.getUseValue(get.autoViewAs({ name: "sha", isCard: true }), false, false);
					}
					return 3;
				},
				backup(links, player) {
					return {
						audio: "dchuangnu",
						choice: links[0],
						async content(event, trigger, player) {
							const storage = player.getStorage("v_zhangxingcai_changeSkin", false);
							if (storage) {
								player.changeSkin("old_dchuangnu", "v_zhangxingcai");
								player.setStorage("v_zhangxingcai_changeSkin", !storage);
							}
							const num = player.getHistory("useSkill", evt => get.sourceSkillFor(evt.skill) == "old_dchuangnu").length;
							const { choice } = get.info(event.name);
							const map = get.info("old_dchuangnu").choiceMap;
							await map[choice](player, num);
							const list = [];
							for (let i = 1; i < 6; i++) {
								list.push(...Array.from({ length: player.countDisabledSlot(i) }).fill("equip" + i));
							}
							const slots = list.randomGets(num);
							await player.enableEquip({ slots });
							if (slots.length < num) {
								player.tempBanSkill("old_dchuangnu");
							}
						},
					};
				},
			},
			ai: {
				order: 8,
				result: {
					player: 1,
				},
			},
			subSkill: {
				backup: {},
				damage: {
					audio: "dchuangnu",
					trigger: {
						player: "damageEnd",
					},
					async cost(event, trigger, player) {
						const num = player.getHistory("useSkill", evt => get.sourceSkillFor(evt.skill) == "old_dchuangnu").length + 1;
						const result = await player
							.chooseButton({
								createDialog: [
									`###${get.prompt(event.skill)}###${get.skillInfoTranslation("old_dchuangnu", player, false)}`,
									[
										[
											["discard", `弃置一名角色${num}张手牌`],
											["sha", "视为使用一张无距离限制的【杀】"],
											["exclude", "令一名角色本回合下次使用牌无效"],
										],
										"textbutton",
									],
								],
								filterButton(button) {
									const player = get.player();
									if (button.link == "discard") {
										return game.hasPlayer(target => target.countDiscardableCards(player, "h") > 0);
									}
									if (button.link == "sha") {
										return player.hasUseTarget(get.autoViewAs({ name: "sha", isCard: true }), false, false);
									}
									return true;
								},
								ai(button) {
									const player = get.player();
									if (button.link == "discard") {
										return Math.max(...game.filterPlayer(target => target.countDiscardableCards(player, "h") > 0).map(target => get.effect(target, { name: "guohe_copy2", position: "h" }, player, player)));
									}
									if (button.link == "sha") {
										return player.getUseValue(get.autoViewAs({ name: "sha", isCard: true }), false, false);
									}
									return 3;
								},
							})
							.forResult();
						if (result.bool && result.links?.length) {
							event.result = {
								bool: true,
								cost_data: result.links[0],
							};
						}
					},
					async content(event, trigger, player) {
						const storage = player.getStorage("v_zhangxingcai_changeSkin", false);
						if (storage) {
							player.changeSkin("old_dchuangnu", "v_zhangxingcai");
							player.setStorage("v_zhangxingcai_changeSkin", !storage);
						}
						const num = player.getHistory("useSkill", evt => get.sourceSkillFor(evt.skill) == "old_dchuangnu").length;
						const { cost_data: choice } = event;
						const map = get.info("old_dchuangnu").choiceMap;
						await map[choice](player, num);
						const list = [];
						for (let i = 1; i < 6; i++) {
							list.push(...Array.from({ length: player.countDisabledSlot(i) }).fill("equip" + i));
						}
						const slots = list.randomGets(num);
						await player.enableEquip({ slots });
						if (slots.length < num) {
							player.tempBanSkill("old_dchuangnu");
						}
					},
				},
				exclude: {
					charlotte: true,
					silent: true,
					mark: true,
					intro: {
						content: "本回合下次使用的牌无效",
					},
					trigger: {
						player: "useCard",
					},
					async content(event, trigger, player) {
						player.removeSkill(event.name);
						trigger.all_excluded = true;
						game.log(trigger.card, "被无效");
					},
				},
			},
		},
		old_dcxiankuang: {
			audio: "dcxiankuang",
			audioname: ["v_zhangxingcai_shadow"],
			trigger: {
				global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
			},
			getIndex(event, player) {
				if (event.name == "cardsDiscard" && event.getParent()?.relatedEvent?.name == "useCard") {
					return [];
				}
				return game
					.filterPlayer(target => {
						return event.getd(target, "cards2")?.some(card => get.type(card) == "basic");
					})
					.sortBySeat();
			},
			filter(event, player, name, target) {
				return target?.isIn() && player.countEnabledSlot() > 0;
			},
			logTarget(event, player, name, target) {
				return target;
			},
			check(event, player, name, target) {
				if (!player.hasSkill("old_dchuangnu")) {
					return false;
				}
				return true;
			},
			async content(event, trigger, player) {
				const storage = player.getStorage("v_zhangxingcai_changeSkin", false);
				if (!storage) {
					player.changeSkin(event.name, "v_zhangxingcai_shadow");
					player.setStorage("v_zhangxingcai_changeSkin", !storage);
				}
				const {
					targets: [target],
				} = event;
				await player.chooseToDisable();
				const card = trigger.getd(target, "cards2").filter(card => get.type(card) == "basic")[0];
				const num = player.countDisabledSlot();
				const result = await player
					.chooseControl({
						choiceList: [`获得${get.translation(card)}`, `令${get.translation(target)}摸${num}张牌`],
						choice: (() => {
							const att = get.attitude(player, target);
							if (att <= 0) {
								return 0;
							}
							return 1;
						})(),
					})
					.forResult();
				const { index } = result;
				if (index == 0) {
					await player.gain({ cards: [card], animate: "gain2" });
				} else {
					await target.draw({ num });
				}
			},
		},

		//新杀谋诸葛亮
		old_dcsbguyi: {
			audio: "dcsbguyi",
			audioname: ["dc_sb_zhugeliang_shadow"],
			forced: true,
			trigger: {
				player: "loseAfter",
				global: ["phaseBefore", "roundEnd", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			onremove(player, skill) {
				player.removeGaintag(`${skill}_tag`);
			},
			filter(event, player, name) {
				if (name === "phaseBefore") {
					return game.phaseNumber === 0;
				}
				if (name === "roundEnd") {
					const damage = current => current.getRoundHistory("sourceDamage").reduce((sum, evt) => sum + evt.num, 0);
					const num = damage(player);
					return game.players.concat(game.dead).every(current => current === player || damage(current) <= num);
				}
				return !!event.getl?.(player)?.cards2?.length;
			},
			getIndex(event, player, name) {
				if (name === "phaseBefore" || name === "roundEnd") {
					return 1;
				}
				const evt = event.getl?.(player);
				if (!evt?.gaintag_map) {
					return 0;
				}
				let num = 0;
				for (const i in evt.gaintag_map) {
					if (evt.gaintag_map[i].includes("old_dcsbguyi_tag")) {
						num++;
					}
				}
				return num;
			},
			async content(event, trigger, player) {
				if (event.triggername === "phaseBefore" || event.triggername === "roundEnd") {
					await player.draw({ num: 1, gaintag: ["old_dcsbguyi_tag"] });
				} else {
					const num = Math.min(7, player.countMark("old_dcsbguyi_round") + 1);
					const cards = get.cards(num, true);
					await game.cardsGotoOrdering(cards);
					const result = await player
						.chooseToMove_new({
							prompt: "孤熠：获得一张牌标记为“熠”并将其余牌以任意顺序放回牌堆顶（靠左的在上）",
							forced: true,
							list: [["牌堆顶", cards], ["获得"]],
							filterMove(from, to, moved) {
								if (to === 1 && moved[1].length >= 1) {
									return false;
								}
								return true;
							},
							filterOk(moved) {
								return moved[1].length === 1;
							},
							processAI(list) {
								const cards = list[0][1].slice(0).sort((a, b) => {
									return get.value(b) - get.value(a);
								});
								return [cards.splice(1), cards];
							},
						})
						.forResult();
					if (result?.bool && result.moved?.length) {
						player.addTempSkill(`${event.name}_round`, "roundStart");
						player.addMark(`${event.name}_round`, 1, false);
						const { moved } = result;
						const top = moved[0];
						const gains = moved[1];
						if (gains.length) {
							await player.gain({
								cards: gains,
								animate: "gain2",
								gaintag: ["old_dcsbguyi_tag"],
							});
						}
						await game.cardsGotoPile(top.reverse(), "insert");
					}
				}
			},
			mod: {
				aiOrder(player, card, num) {
					if (get.itemtype(card) === "card" && card.hasGaintag("old_dcsbguyi_tag")) {
						return num + 0.1;
					}
				},
				aiValue(player, card, num) {
					if (get.itemtype(card) === "card" && card.hasGaintag("old_dcsbguyi_tag")) {
						return num / 10;
					}
				},
				aiUseful() {
					return lib.skill.old_dcsbguyi.mod.aiValue.apply(this, arguments);
				},
			},
			subSkill: {
				tag: {},
				round: { charlotte: true, onremove: true },
			},
		},

		//谋陆逊
		old_dcsbjunmou: {
			audio: "dcsbjunmou",
			group: "old_dcsbjunmou_change",
			audioname: ["dc_sb_luxun_shadow"],
			zhuanhuanji(player, skill) {
				player.storage[skill] = !player.storage[skill];
				player.changeSkin({ characterName: "old_dc_sb_luxun" }, "dc_sb_luxun" + (player.storage[skill] ? "_shadow" : ""));
			},
			marktext: "☯",
			mark: true,
			intro: {
				content(storage, player) {
					if (!storage) {
						return `一张牌结算结束后，若此牌的目标包括你，你可以摸一张牌并选择一张手牌，此牌视为无次数限制的火【杀】。`;
					}
					return `一张牌结算结束后，若此牌的目标包括你，你可以摸一张牌并选择一张手牌，重铸此牌并横置一名角色。`;
				},
			},
			trigger: {
				global: ["useCardAfter"],
			},
			filter(event, player) {
				return event.targets?.includes(player);
			},
			check: () => true,
			frequent: true,
			async content(event, trigger, player) {
				const bool = player.storage[event.name];
				player.changeZhuanhuanji(event.name);
				await player.draw();
				if (!player.countCards("h")) {
					return;
				}
				const result = await player.chooseCard(`隽谋：选择一张手牌，${bool ? "重铸此牌并横置一名角色" : "此牌视为无次数限制的火【杀】"}`, "h", true).forResult();
				if (result?.cards?.length) {
					const card = result.cards[0];
					if (!bool) {
						player.addSkill(event.name + "_sha");
						player.addGaintag(card, event.name + "_sha");
					} else {
						await player.recast(card);
						if (game.hasPlayer(target => !target.isLinked())) {
							const resultx = await player
								.chooseTarget("隽谋：横置一名角色", true, (card, player, target) => {
									return !target.isLinked();
								})
								.set("ai", target => -get.attitude(get.player(), target))
								.forResult();
							if (resultx?.targets?.length) {
								const target = resultx.targets[0];
								player.line(target, "yellow");
								await target.link(true);
							}
						}
					}
				}
			},
			subSkill: {
				sha: {
					mod: {
						cardname(card, player, name) {
							if (card.hasGaintag("old_dcsbjunmou_sha")) {
								return "sha";
							}
						},
						cardnature(card, player, nature) {
							if (card.hasGaintag("old_dcsbjunmou_sha")) {
								return "fire";
							}
						},
						cardUsable(card, player, num) {
							if (card.cards?.length !== 1 || !card.isCard) {
								return;
							}
							if (card.cards[0].hasGaintag("old_dcsbjunmou_sha")) {
								return Infinity;
							}
						},
					},
					forced: true,
					popup: false,
					charlotte: true,
					firstDo: true,
					trigger: {
						player: "useCard1",
					},
					filter(event, player) {
						return (
							event.addCount !== false &&
							event.card.isCard &&
							event.cards?.length == 1 &&
							player.hasHistory("lose", evt => {
								if ((evt.relatedEvent || evt.getParent()) !== event) {
									return false;
								}
								return evt.hs.length == 1 && Object.values(evt.gaintag_map).flat().includes("old_dcsbjunmou_sha");
							})
						);
					},
					async content(event, trigger, player) {
						trigger.addCount = false;
						const stat = player.getStat().card,
							name = trigger.card.name;
						if (typeof stat[name] == "number") {
							stat[name]--;
						}
						game.log(trigger.card, "不计入次数");
					},
				},
				change: {
					audio: "dcsbjunmou",
					audioname: ["dc_sb_luxun_shadow"],
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					filter(event, player) {
						return event.name != "phase" || game.phaseNumber == 0;
					},
					prompt2(event, player) {
						return "切换【隽谋】为状态" + (player.storage.old_dcsbjunmou ? "阳" : "阴");
					},
					check: () => Math.random() > 0.5,
					content() {
						player.changeZhuanhuanji("old_dcsbjunmou");
					},
				},
			},
		},
		old_dcsbzhanyan: {
			audio: "dcsbzhanyan",
			audioname: ["dc_sb_luxun_shadow"],
			limited: true,
			enable: "phaseUse",
			skillAnimation: true,
			animationColor: "wood",
			filter(event, player) {
				return game.hasPlayer(target => target.isLinked() && target != player);
			},
			filterTarget(card, player, target) {
				return target.isLinked() && target != player;
			},
			selectTarget: [1, Infinity],
			multitarget: true,
			multiline: true,
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				player.addTempSkill(event.name + "_draw");
				let { targets } = event;
				await player.draw(targets.length);
				while (true) {
					targets = event.targets.filter(target => target.isIn() && target.countCards("h"));
					if (!targets.length) {
						break;
					}
					const showEvent = player
						.chooseCardOL(targets, "绽炎：请选择要展示的牌", true)
						.set("ai", function (card) {
							return Math.random();
						})
						.set("source", player);
					showEvent.aiCard = function (target) {
						const hs = target.getCards("h");
						return { bool: true, cards: [hs.randomGet()] };
					};
					showEvent._args.remove("glow_result");
					const result = await showEvent.forResult();
					const cards = [];
					for (var i = 0; i < targets.length; i++) {
						cards.push(result[i].cards[0]);
					}
					const suits = cards.map(card => get.suit(card)).unique();
					const next = player
						.showCards(cards, `${get.translation(player)} 发动了【${get.translation(event.name)}】`, false)
						.set("showers", targets)
						.set("customButton", button => {
							const target = get.owner(button.link);
							if (target) {
								const div = button.querySelector(".info");
								div.innerHTML = "<span style = 'font-weight:bold'>" + get.translation(get.suit(button.link, target)) + target.getName() + "</span>";
							}
						})
						.set("delay_time", targets.length * 2)
						.set("closeDialog", false);
					await next;
					const id = next.videoId;

					const update = function (id, suits) {
						const dialog = get.idDialog(id);
						if (dialog) {
							const div = dialog.querySelector(".caption");
							div.innerHTML = `绽炎：你可以弃置任意张花色为<span style = "font-weight:bold;font-size: 150%">${get.translation(suits)}</span>的牌对所选角色造成1点火焰伤害`;
							ui.update();
						}
					};
					if (player == game.me) {
						update(id, suits);
					} else if (player.isOnline()) {
						player.send(update, id, suits);
					}
					const nextx = player.chooseCardTarget({
						prompt: false,
						dialog: get.idDialog(id),
						filterCard(card) {
							if (!get.event().suits.includes(get.suit(card, get.player()))) {
								return false;
							}
							return lib.filter.cardDiscardable.apply(this, arguments);
						},
						selectCard: [1, Infinity],
						filterTarget(card, player, target) {
							const selected = ui.selected.cards;
							if (!selected.length) {
								return false;
							}
							const suits = selected.map(card => get.suit(card, player)).unique();
							return suits.includes(get.suit(get.event().cards[get.event().targets.indexOf(target)], target));
						},
						selectTarget: -1,
						suits: suits,
						cards: cards,
						targets: targets,
						position: "he",
						ai1(card) {
							return 10 - get.value(card);
						},
					});
					nextx.set(
						"targetprompt2",
						nextx.targetprompt2.concat([
							target => {
								const evt = get.event();
								if (!target.isIn() || !evt.filterTarget(null, get.player(), target)) {
									return;
								}
								const card = evt.cards[evt.targets.indexOf(target)];
								if (!card) {
									return;
								}
								const suit = get.suit(card, target);
								const color = get.color(card, target);
								const str = get.translation(suit);
								return `<span style = "color:${color};font-weight:bold;font-size: 200%">${str}</span>`;
							},
						])
					);
					const resultx = await nextx.forResult();
					game.broadcastAll("closeDialog", id);
					if (resultx?.cards?.length && resultx.targets?.length) {
						const damage = resultx.targets;
						await player.discard(resultx.cards);
						player.line(damage, "fire");
						const damaged = [];
						await game.doAsyncInOrder(damage, async target => {
							const next = target.damage("fire");
							await next;
							damaged.addArray(targets.filter(i => i.hasHistory("damage", evt => (evt.getParent()?.getTrigger() || evt) == next)));
						});
						if (damaged.length != event.targets.length) {
							targets.forEach(target => {
								if (!damaged.includes(target)) {
									target.chat("☝🤓唉，没打着");
									target.throwEmotion(player, ["egg", "shoe"].randomGet());
								}
							});
							break;
						}
					} else {
						targets.forEach(target => {
							target.chat("☝🤓唉，没打着");
							target.throwEmotion(player, ["egg", "shoe"].randomGet());
						});
						break;
					}
				}
				player.removeSkill(event.name + "_draw");
			},
			subSkill: {
				draw: {
					audio: "dcsbzhanyan",
					audioname: ["dc_sb_luxun_shadow"],
					charlotte: true,
					forced: true,
					trigger: {
						player: "loseAfter",
						global: ["gainAfter", "loseAsyncAfter", "addJudgeAfter", "addToExpansionAfter", "equipAfter"],
					},
					filter(event, player) {
						return event.getl?.(player)?.cards2?.length;
					},
					async content(event, trigger, player) {
						await player.draw(trigger.getl?.(player)?.cards2?.length);
					},
				},
			},
			ai: {
				order: 1,
				result: {
					target: -1,
				},
			},
		},

		//谋胡烈
		old_dcsbchuanyu: {
			audio: "dcsbchuanyu",
			trigger: { global: ["roundStart", "roundEnd"] },
			filter(event, player, name) {
				if (name == "roundStart") {
					return true;
				}
				return player.getStorage("old_dcsbchuanyu").some(target => target.isIn());
			},
			async cost(event, trigger, player) {
				if (event.triggername == "roundStart") {
					event.result = await player
						.chooseBool(`###${get.prompt(event.skill)}###摸一张牌然后交给一名角色一张牌，称为「舆」`)
						.set("ai", () => true)
						.forResult();
				} else {
					event.result = await player
						.chooseTarget(`###${get.prompt(event.skill)}###本轮所有获得过「舆」的角色依次视为对你指定的一名角色使用【杀】(不限距离），然后弃置所有「舆」`)
						.set("ai", target => {
							return get.effect(target, { name: "sha" }, get.player(), get.player());
						})
						.forResult();
				}
			},
			async content(event, trigger, player) {
				if (event.triggername == "roundStart") {
					await player.draw();
					if (!player.storage[event.name]) {
						player
							.when({ global: "roundStart" })
							.filter(evt => evt != trigger)
							.step(async () => {
								player.unmarkSkill("old_dcsbchuanyu");
								delete player.storage.old_dcsbchuanyu;
							});
					}
					const result = await player
						.chooseCardTarget({
							prompt: "传舆：将一张牌交给一名角色",
							filterCard: true,
							forced: true,
							filterTarget: true,
							ai1(card) {
								return 1 / Math.max(0.1, get.value(card));
							},
							ai2(target) {
								var player = _status.event.player,
									att = get.attitude(player, target);
								if (target.hasSkillTag("nogain")) {
									att /= 9;
								}
								return 4 + att;
							},
						})
						.forResult();
					if (result?.bool) {
						const cards = result.cards,
							target = result.targets[0];
						player.line(target);
						player.markAuto(event.name, target);
						if (target == player) {
							player.addGaintag(cards, event.name + "_tag");
						} else {
							await player.give(cards, target).set("gaintag", [event.name + "_tag"]);
						}
					}
				} else {
					const use = player
							.getStorage("old_dcsbchuanyu")
							.filter(target => target.isIn())
							.sortBySeat(),
						card = get.autoViewAs({ name: "sha", isCard: true }),
						target = event.targets[0];
					while (use.length) {
						const source = use.shift();
						if (source.canUse(card, target, false, false)) {
							await source.useCard(card, target, false);
						}
					}
					const lose_list = [];
					game.players.forEach(target => {
						const cards = target.getCards("h", card => card.hasGaintag(event.name + "_tag"));
						if (cards.length) {
							lose_list.push([target, cards]);
						}
					});
					await game
						.loseAsync({
							lose_list: lose_list,
							discarder: player,
						})
						.setContent("discardMultiple");
				}
			},
			intro: {
				content: "本轮获得过「舆」的角色：$",
			},
			group: ["old_dcsbchuanyu_give"],
			subSkill: {
				give: {
					audio: "dcsbchuanyu",
					trigger: { global: ["cardsDiscardAfter"] },
					filter(event, player) {
						return lib.skill.old_dcsbchuanyu_give.getCards(event, player).length > 0 && game.hasPlayer(target => !player.getStorage("old_dcsbchuanyu").includes(target));
					},
					getCards(event, player) {
						const evt = event.getParent();
						if (evt.name !== "orderingDiscard") {
							return [];
						}
						const evt2 = evt.relatedEvent || evt.getParent();
						if (evt2.name != "useCard") {
							return [];
						}
						const lose = evt2.childEvents.find(evtx => evtx.type == "use"),
							cards = event.getd?.()?.filter(card => lose?.gaintag_map?.[card.cardid]?.includes("old_dcsbchuanyu_tag"));
						return cards;
					},
					async cost(event, trigger, player) {
						const cards = lib.skill.old_dcsbchuanyu_give.getCards(trigger, player);
						event.result = await player
							.chooseTarget(`###${get.prompt(event.skill)}###将${get.translation(cards)}交给本轮未获得过「舆」的一名角色`, (card, player, target) => {
								return !player.getStorage("old_dcsbchuanyu").includes(target);
							})
							.set("ai", target => {
								const player = get.player(),
									val = get.event().val;
								if (val > 5) {
									return get.attitude(player, target);
								}
								return -get.attitude(player, target);
							})
							.set("val", Math.max(...cards.map(card => get.value(card))))
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0],
							cards = lib.skill.old_dcsbchuanyu_give.getCards(trigger, player);
						player.markAuto("old_dcsbchuanyu", target);
						await target.gain(cards, "gain2").set("gaintag", ["old_dcsbchuanyu_tag"]);
					},
				},
			},
		},
		old_dcsbyitou: {
			audio: "dcsbyitou",
			trigger: { global: "phaseUseBegin" },
			filter(event, player) {
				return event.player != player && event.player.isMaxHandcard() && player.countCards("h");
			},
			check(event, player) {
				if (player.countCards("h", card => get.value(card) - 5) < 1) {
					return true;
				}
				return get.attitude(player, event.player) > 0;
			},
			logTarget: "player",
			async content(event, trigger, player) {
				const target = trigger.player;
				player.addTempSkill(event.name + "_effect", { player: "phaseBegin" });
				player.markAuto(event.name + "_effect", target);
				await player.give(player.getCards("h"), target);
			},
			subSkill: {
				effect: {
					audio: "dcsbyitou",
					onremove: true,
					charlotte: true,
					forced: true,
					trigger: { global: "damageSource" },
					filter(event, player) {
						return player.getStorage("old_dcsbyitou_effect").includes(event.source);
					},
					async content(event, trigger, player) {
						await player.draw();
					},
					intro: {
						content: "players",
					},
				},
			},
		},

		//新杀谋许攸
		old_dcsbmoyou: {
			audio: "dcsbmoyou",
			trigger: {
				player: "useCardAfter",
			},
			filter(event, player) {
				const lose = player.getAllHistory("lose", evt => (evt.relatedEvent || evt.getParent()).name == "useCard");
				const index = player
					.getAllHistory("useCard", evt => {
						return lose.some(evtx => (evtx.relatedEvent || evtx.getParent()) == evt && evtx.hs?.length);
					})
					.indexOf(event);
				return index >= 0 && (index + 1) % 2 == 0;
			},
			check: () => true,
			async content(event, trigger, player) {
				await player.draw({ num: 4 });
				const getCards = suit => player.getDiscardableCards(player, "h", { suit: suit });
				const suits = lib.suit.filter(suit => getCards(suit).length > 0);
				if (suits.length) {
					const hs = player.getCards("h");
					const types = hs.map(card => get.type2(card)).unique();
					const choice = suits.slice().sort((a, b) => get.value(getCards(a)) - get.value(getCards(b)))[0];
					const result = await player
						.chooseControl({
							controls: suits,
							prompt: "谟猷：请弃置一种花色的所有手牌",
							ai() {
								return get.event().suit;
							},
						})
						.set("suit", choice)
						.forResult();
					if (result?.control) {
						const suit = result.control;
						const cards = getCards(suit);
						await player.discard({ cards });
						if (
							!player
								.getCards("h")
								.map(card => get.type2(card))
								.containsAll("basic", "trick", "equip")
						) {
							player.addTempSkill(`${event.name}_basic`);
							player.addTempSkill(`${event.name}_trick`);
						}
					}
				}
			},
			subSkill: {
				basic: {
					mod: {
						cardUsable(card, player) {
							if (get.type(card) == "basic") {
								return Infinity;
							}
						},
						targetInRange(card, player) {
							if (get.type(card) == "basic") {
								return true;
							}
						},
					},
					trigger: {
						player: "useCard1",
					},
					forced: true,
					charlotte: true,
					popup: false,
					firstDo: true,
					filter(event, player) {
						return get.type2(event.card) == "basic";
					},
					async content(event, trigger, player) {
						player.removeSkill(event.name);
						if (trigger.addCount !== false) {
							trigger.addCount = false;
							const stat = player.getStat().card,
								name = trigger.card.name;
							if (typeof stat[name] == "number") {
								stat[name]--;
							}
						}
					},
					mark: true,
					marktext: "基",
					intro: {
						content: "使用下一张基本牌无距离和次数限制",
					},
				},
				trick: {
					charlotte: true,
					forced: true,
					trigger: { player: "useCard" },
					filter(event, player) {
						return get.type2(event.card) == "trick";
					},
					async content(event, trigger, player) {
						player.removeSkill(event.name);
						game.log(trigger.card, "不可被响应");
						trigger.directHit.addArray(game.players);
					},
					mark: true,
					marktext: "锦",
					intro: {
						content: "使用下一张锦囊牌不可响应",
					},
				},
			},
		},

		//新杀谋朱然
		old_dcsbzhenyu: {
			audio: "dcsbzhenyu",
			enable: "chooseToUse",
			filter(event, player) {
				if (!game.hasPlayer(current => !current.isLinked())) {
					return false;
				}
				return (
					get.inpileVCardList(info => {
						if (info[0] != "basic") {
							return false;
						}
						const card = get.autoViewAs({
							name: info[2],
							nature: info[3],
							isCard: true,
						});
						return event.filterCard(card, player, event);
					}).length > 0
				);
			},
			chooseButton: {
				dialog(event, player) {
					const list = get.inpileVCardList(info => {
						if (info[0] != "basic") {
							return false;
						}
						const card = get.autoViewAs({
							name: info[2],
							nature: info[3],
							isCard: true,
						});
						return event.filterCard(card, player, event);
					});
					return ui.create.dialog("镇御", [list, "vcard"]);
				},
				check(button) {
					if (get.event().getParent().type != "phase") {
						return 1;
					}
					return get.player().getUseValue(
						get.autoViewAs({
							name: button.link[2],
							nature: button.link[3],
							isCard: true,
						})
					);
				},
				backup(links, player) {
					return {
						audio: "dcsbzhenyu",
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
							isCard: true,
						},
						selectCard: -1,
						filterCard: () => false,
						log: false,
						async precontent(event, trigger, player) {
							if (!game.hasPlayer(current => !current.isLinked())) {
								event.getParent().goto(0);
								return;
							}
							const { targets } = await player
								.chooseTarget("镇御：请横置一名角色", true, (_, player, target) => !target.isLinked())
								.set("ai", target => {
									return get.effect(target, { name: "tiesuo" }, get.player(), get.player());
								})
								.forResult();
							if (targets?.length) {
								await player.logSkill("old_dcsbzhenyu");
								player.line(targets[0]);
								await targets[0].link(true);
								player.addSkill("old_dcsbzhenyu_disable");
							}
						},
					};
				},
			},
			subSkill: {
				backup: {},
				disable: {
					audio: "dcsbzhenyu",
					charlotte: true,
					init(player, skill) {
						game.broadcastAll(
							(player, skill) => {
								player.disableSkill(skill, "old_dcsbzhenyu");
							},
							player,
							skill
						);
					},
					onremove(player, skill) {
						game.broadcastAll(
							(player, skill) => {
								player.enableSkill(skill);
							},
							player,
							skill
						);
					},
					trigger: {
						player: "useCard",
						global: "roundEnd",
					},
					filter(event, player) {
						if (event.name != "useCard") {
							return true;
						}
						if (get.type(event.card) != "basic") {
							return false;
						}
						return player.hasHistory("lose", evt => {
							const evtx = evt.relatedEvent || evt.getParent();
							if (evtx != event) {
								return false;
							}
							return evt.getl(player)?.hs?.length;
						});
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						player.removeSkill(event.name);
					},
				},
			},
			hiddenCard(player, name) {
				return get.type(name) == "basic" && lib.inpile.includes(name) && game.hasPlayer(current => !current.isLinked());
			},
			ai: {
				respondSha: true,
				respondShan: true,
				order: 15,
				skillTagFilter(player, tag, arg) {
					if (arg == "respond") {
						return false;
					}
					if (!game.hasPlayer(current => !current.isLinked())) {
						return false;
					}
				},
				result: {
					player(player) {
						if (_status.event.dying) {
							return get.attitude(player, _status.event.dying);
						}
						return 1;
					},
				},
			},
		},

		//新杀谋邓艾
		old_dcsbshijin: {
			audio: "dcsbshijin",
			enable: "phaseUse",
			manualConfirm: true,
			limited: true,
			skillAnimation: true,
			animationColor: "thunder",
			onChooseToUse(event) {
				if (!game.online && !event.shijin_record) {
					event.set("shijin_record", event.player.getHistory("sourceDamage"));
				}
			},
			filter(event, player) {
				return event.shijin_record?.length;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				let cards = [];
				while (true) {
					const card = get.cardPile(card => cards.every(cardx => get.type2(cardx) != get.type2(card)));
					if (card) {
						cards.push(card);
					} else {
						break;
					}
				}
				if (cards.length) {
					await player.gain(cards, "gain2");
				}
				player.addTempSkill("old_dcsbshijin_defend", {
					player: "phaseBeginStart",
				});
				player
					.when({
						player: "phaseBegin",
					})
					.step(async (event, trigger, player) => {
						const cards = player.getDiscardableCards(player, "h").filter(card => {
							return get.name(card) == "sha" || get.type2(card) == "trick";
						});
						if (cards.length) {
							await player.discard(cards);
							await player.loseHp(cards.length);
						} else {
							player.restoreSkill("old_dcsbshijin");
							game.log(player, "重置了", "#g【恃矜】");
						}
					});
			},
			ai: {
				order: 5,
				result: {
					player: 1,
				},
			},
			subSkill: {
				defend: {
					charlotte: true,
					mark: true,
					intro: {
						content: "受到伤害时，防止之并摸一张牌",
					},
					trigger: {
						player: "damageBegin3",
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						trigger.cancel();
						await player.draw();
					},
					ai: {
						filterDamage: true,
						skillTagFilter(player, tag, arg) {
							if (arg.player.hasSkillTag("jueqing", false, player)) {
								return false;
							}
						},
					},
				},
			},
		},

		//新杀谋关羽
		old_dcsbguanwu: {
			audio: "dcsbguanwu",
			forced: true,
			init(player, skill) {
				player.addSkill(skill + "_mark");
			},
			trigger: {
				player: "phaseBegin",
				source: "damageBegin1",
			},
			filter(event, player) {
				if (event.name === "phase") {
					return get.cardPile("qinglong", "field");
				}
				return player.hasMark("old_dcsbguanwu_effect") && event.card?.name === "sha";
			},
			async content(event, trigger, player) {
				if (trigger.name === "phase") {
					const card = get.cardPile("qinglong", "field");
					if (card) {
						await player.gain({ cards: [card], animate: "gain2" });
					}
				} else {
					trigger.num += player.countMark("old_dcsbguanwu_effect");
				}
			},
			subSkill: {
				mark: {
					charlotte: true,
					silent: true,

					trigger: { player: "useCard1" },
					filter(event, player) {
						// 改动：计数条件由“【杀】”改为“伤害牌”
						return get.is.damageCard(event.card) && player.getRoundHistory("useCard", evt => get.is.damageCard(evt.card)).indexOf(event) % 2 == 1;
					},
					async content(event, trigger, player) {
						player.addTempSkill("old_dcsbguanwu_effect", "roundStart");
						player.addMark("old_dcsbguanwu_effect", 1, false);
					},
				},
				effect: {
					charlotte: true,
					onremove: true,
					intro: { content: "本轮使用【杀】造成伤害+#" },
				},
			},
		},
		old_dcsbweishi: {
			audio: "dcsbweishi",
			trigger: {
				target: "useCardToTargeted",
				global: "useCardAfter",
			},
			filter(event, player) {
				if (player === event.player || player.getStorage("old_dcsbweishi_used").includes(event.name)) {
					return false;
				}
				if (event.name == "useCard") {
					return get.is.damageCard(event.card) && event.targets?.includes(player);
				} else {
					return !get.is.damageCard(event.card) && player.hasDiscardableCards(player, "h");
				}
			},
			async cost(event, trigger, player) {
				const target = trigger.player;
				if (trigger.name === "useCard") {
					event.result = await player
						.chooseBool({
							prompt: get.prompt(event.skill),
							prompt2: `你可以摸两张伤害牌，然后你可以对${get.translation(target)}使用一张【杀】`,
						})
						.forResult();
				} else {
					const num = Math.ceil(player.countCards("h") / 2);
					event.result = await player
						.chooseToDiscard({
							prompt: get.prompt(event.skill),
							prompt2: `你可以弃置${get.cnNumber(num)}张手牌令${get.translation(trigger.card)}对你无效`,
							filterCard: lib.filter.cardDiscardable,
							selectCard: num,
							position: "h",
							chooseonly: true,
							allowChooseAll: true,
							ai(card) {
								const { player, target, cardx } = get.event();
								if (get.effect(player, cardx, target, player) < 0) {
									return 8 - get.value(card);
								}
								return 0;
							},
						})
						.set("target", target)
						.set("cardx", trigger.card)
						.forResult();
				}
			},
			async content(event, trigger, player) {
				player.addTempSkill(event.name + "_used");
				player.markAuto(event.name + "_used", [trigger.name]);
				if (trigger.name == "useCard") {
					// 摸两张伤害牌（剑道同款写法：牌堆优先，弃牌堆兜底，摸牌动画）
					const cards = [];
					while (cards.length < 2) {
						const card = get.cardPile(card => get.is.damageCard(card) && !cards.includes(card));
						if (!card) {
							break;
						}
						cards.push(card);
					}
					if (cards.length) {
						await player.gain({ cards, animate: "draw" });
					}
					await player
						.chooseToUse({
							prompt: `威势：是否对${get.translation(trigger.player)}使用一张杀？`,
							filterCard(card, player, event) {
								if (get.name(card) != "sha") {
									return false;
								}
								return lib.filter.filterCard(card, player);
							},
							filterTarget(card, player, target) {
								const source = get.event().sourcex;
								if (target != source && !ui.selected.targets.includes(source)) {
									return false;
								}
								return lib.filter.targetEnabled(card, player, target);
							},
							ai1(card) {
								return get.value(card);
							},
							ai2(target) {
								const player = get.player();
								return get.effect(target, { name: "sha" }, player, player);
							},
						})
						.set("sourcex", trigger.player)
						.set("targetRequired", true)
						.set("complexTarget", true)
						.set("complexSelect", true)
						.set("addCount", false);
				} else {
					const { cards } = event;
					await player.modedDiscard({ cards });
					trigger.getParent().excluded.add(player);
					game.log(trigger.card, "对", player, "无效");
				}
			},
			subSkill: {
				used: { charlotte: true, onremove: true },
			},
		},
		old_dcsbjuao: {
			audio: "dcsbjuao",
			enable: "phaseUse",
			usable: 1,
			mod: {
				cardUsable(card, player) {
					if (card?.storage?.old_dcsbjuao) {
						return Infinity;
					}
				},
			},
			locked: false,
			filter(event, player) {
				const targets = game.filterPlayer(current => player.inRange(current) && player !== current);
				return (
					get.inpileVCardList(info => {
						if (info[2] != "sha" && info[0] != "trick") {
							return false;
						}
						const card = get.autoViewAs(
							{
								name: info[2],
								nature: info[3],
								isCard: true,
								storage: { old_dcsbjuao: true },
							},
							"unsure"
						);
						return targets.some(target => player.canUse(card, target, false, false));
					}).length > 0
				);
			},
			chooseButton: {
				dialog(event, player) {
					const targets = game.filterPlayer(current => player.inRange(current) && player !== current);
					const list = get.inpileVCardList(info => {
						if (info[2] != "sha" && info[0] != "trick") {
							return false;
						}
						const card = get.autoViewAs(
							{
								name: info[2],
								nature: info[3],
								isCard: true,
								storage: { old_dcsbjuao: true },
							},
							"unsure"
						);
						return targets.some(target => player.canUse(card, target, false, false));
					});
					return ui.create.dialog("倨傲", [list, "vcard"]);
				},
				check(button) {
					const player = get.player();
					return player.getUseValue({
						name: button.link[2],
						nature: button.link[3],
						storage: { old_dcsbjuao: true },
					});
				},
				backup(links, player) {
					return {
						audio: "dcsbjuao",
						link: links[0],
						filterCard: () => false,
						selectCard: -1,
						ignoreMod: true,
						filterTarget(card, player, target) {
							const link = get.info("old_dcsbjuao_backup").link,
								cardx = get.autoViewAs(
									{
										name: link[2],
										nature: link[3],
										isCard: true,
										storage: { old_dcsbjuao: true },
									},
									"unsure"
								);
							return player.inRange(target) && player.canUse(cardx, target, false, false);
						},
						selectTarget: [1, Infinity],
						ai2(target) {
							const player = get.player();
							const link = get.info("old_dcsbjuao_backup").link,
								card = get.autoViewAs({
									name: link[2],
									nature: link[3],
								});
							return get.effect(target, card, player, player);
						},
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
							suit: "none",
							number: null,
							isCard: true,
							storage: { old_dcsbjuao: true },
						},
						multitarget: true,
						multiline: true,
						log: false,
						async precontent(event, trigger, player) {
							event.getParent().addCount = false;
							const { targets } = event.result;
							player.logSkill("old_dcsbjuao", targets);
							player
								.when({ player: "useCardAfter" })
								.filter(evt => evt.getParent() === event.getParent() && evt.targets?.length > 0)
								.step(async (event, trigger, player) => {
									const targets = trigger.targets.sortBySeat();
									player.line(targets);
									for (const target of targets) {
										target.addSkill("old_dcsbjuao_effect");
										target.markAuto("old_dcsbjuao_effect", [player]);
									}
								});
						},
					};
				},
				prompt(links, player) {
					return "###倨傲###你可以视为对攻击范围内任意名其他角色使用" + (get.translation(links[0][3]) || "") + "【" + get.translation(links[0][2]) + "】";
				},
			},
			group: "old_dcsbjuao_clear",
			subSkill: {
				backup: {},
				clear: {
					silent: true,
					trigger: { player: "dieEnd" },
					forceDie: true,
					async content(event, trigger, player) {
						game.countPlayer(current => {
							current.unmarkAuto("old_dcsbjuao_effect", [player]);
							if (!current.getStorage("old_dcsbjuao_effect").length) {
								current.removeSkill("old_dcsbjuao_effect");
							}
						});
					},
				},
				effect: {
					charlotte: true,
					onremove: true,
					forced: true,
					intro: {
						content: "下次使用【杀】或普通锦囊牌必须指定$为目标（无次数与距离限制）",
					},
					mod: {
						cardUsable(card) {
							if (card.name === "sha" || get.type(card) === "trick") {
								return Infinity;
							}
						},
						targetInRange(card) {
							if (card.name === "sha" || get.type(card) === "trick") {
								return true;
							}
						},
						playerEnabled(card, player, target) {
							if ((card.name === "sha" || get.type(card) === "trick") && !player.getStorage("old_dcsbjuao_effect").includes(target)) {
								return false;
							}
						},
					},
					trigger: { player: "useCard" },
					filter(event, player) {
						return event.card.name === "sha" || get.type(event.card) === "trick";
					},
					async content(event, trigger, player) {
						if (trigger.addCount !== false) {
							trigger.addCount = false;
							const stat = player.getStat("card"),
								name = trigger.card.name;
							if (typeof stat[name] === "number" && stat[name] > 0) {
								stat[name]--;
							}
						}
						player.removeSkill(event.name);
					},
				},
			},
			ai: {
				order: 13,
				result: {
					player: 1,
				},
			},
		},

		//新杀谋徐盛
		old_dcsbqinqiang: {
			locked: false,
			aiOrder(player, card, num) {
				if (typeof card !== "object" || player.getStorage("old_dcsbqinqiang_used").length > 1) {
					return;
				}
				const evt = player.getLastUsed();
				if (evt?.card && get.color(card) === get.color(evt.card)) {
					return num + 10;
				}
			},
			getNum(event, player) {
				const color = get.color(event.card);
				let num = 0;
				const history = player.getHistory("useCard", () => true, event);
				for (let i = history.length - 1; i >= 0; i--) {
					const evt = history[i];
					const colorx = get.color(evt.card);
					if (colorx === color) {
						num++;
					} else {
						break;
					}
				}
				return num;
			},
			audio: "dcsbqinqiang",
			trigger: { player: "useCard" },
			filter(event, player) {
				if (
					!event.cards ||
					!player.hasHistory("lose", evt => {
						const evtx = evt.relatedEvent || evt.getParent();
						return evtx === event && evt.hs.length > 0;
					})
				) {
					return false;
				}
				const num = get.info("old_dcsbqinqiang").getNum(event, player);
				if (!num) {
					return false;
				}
				return player.getStorage("old_dcsbqinqiang_used").length < 2;
			},
			async cost(event, trigger, player) {
				const num = get.info(event.skill).getNum(trigger, player);
				const choices = [];
				const choiceList = [`令${get.translation(trigger.card)}伤害+${num}`, `摸${get.cnNumber(num)}张牌`];
				if (get.is.damageCard(trigger.card) && !player.getStorage("old_dcsbqinqiang_used").includes("选项一")) {
					choices.push("选项一");
				} else {
					choiceList[0] = `<span style="opacity:0.5">${choiceList[0]}</span>`;
				}
				if (!player.getStorage("old_dcsbqinqiang_used").includes("选项二")) {
					choices.push("选项二");
				} else {
					choiceList[1] = `<span style="opacity:0.5">${choiceList[1]}</span>`;
				}
				if (!choices.length) {
					return;
				}
				choices.push("cancel2");
				const result = await player
					.chooseControl({
						prompt: "勤强：你可以选择一项",
						controls: choices,
						choiceList,
						ai() {
							const { controls, numx, player } = get.event();
							const evt = get.event().getTrigger();
							if (!controls.includes("选项二")) {
								if (controls.includes("选项一") && evt.targets?.some(target => get.effect(target, evt.card, player, player) > 0)) {
									return "选项一";
								}
								return "cancel2";
							} else {
								if (!player.hasCards("h", card => get.color(card) === get.color(evt.card) && player.hasValueTarget(card, null, true))) {
									return "选项二";
								}
								return "cancel2";
							}
						},
					})
					.set("numx", num)
					.forResult();
				if (typeof result?.control === "string") {
					event.result = {
						bool: result.control !== "cancel2",
						cost_data: result.control,
					};
				}
			},
			popup: false,
			async content(event, trigger, player) {
				const control = event.cost_data;
				player.addTempSkill(`${event.name}_used`);
				player.markAuto(`${event.name}_used`, [control]);
				const num = get.info(event.name).getNum(trigger, player);
				if (control === "选项一") {
					if (typeof trigger.baseDamage !== "number") {
						trigger.baseDamage = 1;
					}
					trigger.baseDamage += num;
				} else if (control === "选项二") {
					player.logSkill(event.name);
					await player.draw({ num });
				}
			},
			subSkill: { used: { charlotte: true, onremove: true } },
		},

		//武皇甫嵩
		old_dclianjie: {
			audio: "dclianjie",
			trigger: {
				player: "useCardToPlayered",
			},
			locked: false,
			filter(event, player) {
				if (
					!game.hasPlayer(current => {
						return current.countCards("h");
					}) ||
					!player.hasHistory("lose", evt => {
						if ((evt.relatedEvent || evt.getParent()) != event.getParent()) {
							return false;
						}
						return event.cards.some(card => (evt.hs || []).includes(card));
					})
				)
					return false;
				const num = get.number(event.card, player) || 0;
				if (
					player.countCards("h", card => {
						return get.number(card, player) < num;
					})
				)
					return false;
				return true;
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.name.slice(0, -5)), (card, player, target) => {
						return target.countCards("h");
					})
					.set("drawed", player.getStorage("old_dclianjie_used").includes(get.number(trigger.card, player) || 0))
					.set("ai", target => {
						const player = get.player();
						const eff1 = get.effect(target, { name: "guohe_copy2" }, player, player);
						const eff2 = get.effect(target, { name: "draw" }, player, player);
						if (player == target && !get.event().drawed) return eff2 * (1 + player.maxHp - player.countCards("h"));
						return eff1;
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				const cards = target.getCards("h"),
					minNumber = cards.map(card => get.number(card)).sort((a, b) => a - b)[0];
				const toLose = cards.filter(card => get.number(card) === minNumber);
				if (target != player || toLose.length <= 1) {
					await target.lose(toLose.randomGet(), ui.cardPile);
				} else {
					const result = await player
						.chooseCard("h", card => get.event().toLose?.includes(card), true)
						.set("toLose", toLose)
						.set("ai", card => 10 - get.value(card))
						.forResult();
					if (result.bool) await player.lose(result.cards[0], ui.cardPile);
				}
				game.broadcastAll(function (player) {
					var cardx = ui.create.card();
					cardx.classList.add("infohidden");
					cardx.classList.add("infoflip");
					player.$throw(cardx, 1000, "nobroadcast");
				}, target);
				await game.delayx();
				const num = get.number(trigger.card, player) || 0;
				if (player.countCards("h") >= player.maxHp || player.getStorage("old_dclianjie_used").includes(num)) return;
				player.addTempSkill("old_dclianjie_used");
				player.markAuto("old_dclianjie_used", num);
				const result = (await player.drawTo(player.maxHp).forResult()).cards;
				if (result) player.addGaintag(result, "old_dclianjie");
			},
			mod: {
				aiOrder(player, card, num) {
					var number = get.number(card, player);
					if (player.countCards("h") < player.maxHp) {
						return num + number / 10;
					} else if (!player.getStorage("old_dclianjie_used").includes(number)) {
						return num - 0.5;
					}
				},
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove(player, skill) {
						delete player.storage[skill];
						player.removeGaintag("old_dclianjie");
					},
					mod: {
						targetInRange(card, player, target) {
							if (get.suit(card) == "unsure") return true;
							if (!card.cards) return;
							for (var i of card.cards) {
								if (i.hasGaintag("old_dclianjie")) return true;
							}
						},
						cardUsable(card, player, num) {
							if (get.suit(card) == "unsure") return Infinity;
							if (!card.cards) return;
							for (var i of card.cards) {
								if (i.hasGaintag("old_dclianjie")) return Infinity;
							}
						},
					},
					intro: {
						content: (storage, player) => `已摸点数：${get.translation(storage).replace("13", "K").replace("12", "Q").replace("11", "J").replace("1", "A")}`,
					},
				},
			},
		},
		old_dcjiangxian: {
			audio: "dcjiangxian",
			enable: "phaseUse",
			limited: true,
			skillAnimation: true,
			animationColor: "metal",
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				player.addTempSkill(event.name + "_effect");
				const evtx = event.getParent("phase", true, true);
				player
					.when({ global: "phaseAfter" })
					.filter((evt, player) => {
						return evt == evtx && ["dcchaozhen", "old_dclianjie"].some(skill => player.hasSkill(skill, null, null, false));
					})
					.step(async () => {
						const { bool, links } = await player
							.chooseButton(
								[
									"将贤：请选择一项",
									[
										[
											["dcchaozhen", "失去〖朝镇〗"],
											["old_dclianjie", "失去〖连捷〗"],
										],
										"textbutton",
									],
								],
								true
							)
							.set("filterButton", button => {
								const player = get.player();
								return player.hasSkill(button.link, null, null, false);
							})
							.set("ai", button => {
								if (button.link == "dcchaozhen" && player.getHp() > 2) return 1.1;
								return 1;
							})
							.forResult();
						if (bool) await player.removeSkills(links);
					});
			},
			subSkill: {
				effect: {
					charlotte: true,
					mark: true,
					intro: {
						content: "本回合因使用〖连捷〗摸的牌造成的伤害+X（X为你本回合造成伤害的次数且至多为5），回合结束后失去〖连捷〗或〖朝镇〗",
					},
					trigger: {
						source: "damageBegin1",
					},
					filter(event, player) {
						if (
							!player.hasHistory("lose", evt => {
								let gaintag = false;
								if ((evt.relatedEvent || evt.getParent()) != event.getParent("useCard")) {
									return false;
								}
								for (var i in evt.gaintag_map) {
									if (evt.gaintag_map[i].includes("old_dclianjie")) gaintag = true;
								}
								return gaintag && event.cards.some(card => (evt.hs || []).includes(card));
							})
						)
							return false;
						return player.getHistory("sourceDamage").length > 0;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						trigger.num += Math.min(5, player.getHistory("sourceDamage").length);
					},
				},
			},
			ai: {
				order: 9,
				threaten: 2.9,
				result: {
					player(player) {
						if (!game.hasPlayer(current => get.attitude(player, current) < 0)) return 0;
						return player.countCards("h", card => card.hasGaintag("old_dclianjie") && player.hasUseTarget(card)) > 2 ? 4 : 0;
					},
				},
				combo: "old_dclianjie",
			},
		},

		//武关羽
		old_dcjuewu: {
			audio: "dcjuewu",
			enable: "chooseToUse",
			filter(event, player) {
				if (
					!player.hasCard(card => {
						return _status.connectMode || get.number(card) === 2;
					}, "hes")
				) {
					return false;
				}
				let list = get.inpileVCardList(info => {
					return get.is.damageCard({ name: info[2], nature: info[3] });
				});
				if (!list.some(info => info[2] === "shuiyanqijuny")) {
					list.add(["锦囊", "", "shuiyanqijuny"]);
				}
				list = list.filter(info => {
					const name = info[2];
					const nature = info[3];
					return event.filterCard(get.autoViewAs({ name, nature }, "unsure"), player, event);
				});
				return list.length > 0;
			},
			hiddenCard(player, name) {
				if (!lib.inpile.includes(name)) {
					return false;
				}
				if (
					!player.hasCard(card => {
						return _status.connectMode || get.number(card) === 2;
					}, "hes")
				) {
					return false;
				}
				return get.is.damageCard({ name });
			},
			group: "old_dcjuewu_inTwo",
			chooseButton: {
				dialog(event, player) {
					let list = get.inpileVCardList(info => {
						return get.is.damageCard({ name: info[2], nature: info[3] });
					});
					if (!list.some(info => info[2] === "shuiyanqijuny")) {
						list.add(["锦囊", "", "shuiyanqijuny"]);
					}
					list = list.filter(info => {
						const name = info[2];
						const nature = info[3];
						return event.filterCard(get.autoViewAs({ name, nature }, "unsure"), player, event);
					});
					return ui.create.dialog("绝武", [list, "vcard"]);
				},
				check(button) {
					if (get.event().getParent().type !== "phase") {
						return 1;
					}
					const player = get.player();
					return player.getUseValue({
						name: button.link[2],
						nature: button.link[3],
					});
				},
				backup(links, player) {
					return {
						audio: "dcjuewu",
						filterCard(card, player) {
							return get.number(card) === 2;
						},
						position: "hes",
						check(card) {
							return 8 - get.value(card);
						},
						popname: true,
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
						},
					};
				},
				prompt(links, player) {
					return `将一张点数为2的牌当${get.translation(links[0][3]) || ""}${get.translation(links[0][2])}使用`;
				},
			},
			subSkill: {
				backup: {},
				inTwo: {
					audio: "dcjuewu",
					trigger: {
						player: "gainAfter",
						global: "loseAsyncAfter",
					},
					filter(event, player) {
						const cards = event.getg(player);
						if (!cards.length) {
							return false;
						}
						return game.hasPlayer(current => {
							if (current === player) {
								return false;
							}
							const evt = event.getl(current);
							if (!evt) {
								return false;
							}
							return evt.hs.some(card => cards.includes(card)) || evt.es.some(card => cards.includes(card)) || evt.js.some(card => cards.includes(card));
						});
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						const gcards = trigger.getg(player);
						const cards = [];
						game.countPlayer(current => {
							if (current === player) {
								return false;
							}
							const evt = trigger.getl(current);
							if (!evt) {
								return false;
							}
							cards.addArray(evt.hs.filter(card => gcards.includes(card)));
							cards.addArray(evt.es.filter(card => gcards.includes(card)));
							cards.addArray(evt.js.filter(card => gcards.includes(card)));
						});
						player.addGaintag(cards, "old_dcjuewu_two");
						player.addSkill("old_dcjuewu_two");
					},
				},
				two: {
					charlotte: true,
					mod: {
						cardnumber(card) {
							if (card.hasGaintag("old_dcjuewu_two")) {
								return 2;
							}
						},
					},
				},
			},
			ai: {
				fireAttack: true,
				respondSha: true,
				skillTagFilter(player) {
					if (
						!player.hasCard(card => {
							return _status.connectMode || get.number(card) === 2;
						}, "hes")
					) {
						return false;
					}
				},
				order: 7,
				result: {
					player(player) {
						if (get.event().dying) {
							return get.attitude(player, get.event().dying);
						}
						return 1;
					},
				},
			},
		},
		old_dcwuyou: {
			audio: "dcwuyou",
			global: "old_dcwuyou_g",
			subSkill: {
				g: {
					audio: "dcwuyou",
					forceaudio: true,
					enable: "phaseUse",
					filter(event, player) {
						if (!player.hasCards("h")) {
							return false;
						}
						return game.hasPlayer(current => {
							return current !== player && current.hasSkill("old_dcwuyou") && !current.hasSkill("old_dcwuyou_targeted");
						});
					},
					filterCard: true,
					chessForceAll: true,
					filterTarget(card, player, target) {
						return target !== player && target.hasSkill("old_dcwuyou") && !target.hasSkill("old_dcwuyou_targeted");
					},
					selectTarget() {
						const count = game.countPlayer(current => {
							return current.hasSkill("old_dcwuyou") && !current.hasSkill("old_dcwuyou_targeted");
						});
						return count > 1 ? 1 : -1;
					},
					check(card) {
						const player = get.player();
						const hasFriend = game.hasPlayer(current => {
							return current !== player && current.hasSkill("old_dcwuyou") && !current.hasSkill("old_dcwuyou_targeted") && get.attitude(player, current) > 0;
						});
						return (hasFriend ? 7 : 1) - get.value(card);
					},
					prompt() {
						const player = get.player();
						const list = game.filterPlayer(current => {
							return current !== player && current.hasSkill("old_dcwuyou") && !current.hasSkill("old_dcwuyou_targeted");
						});
						return `选择一张手牌，将其交给${get.translation(list)}${list.length > 1 ? "中的一人" : ""}，然后其声明一个非装备牌的牌名并交给你一张手牌，令此牌的牌名与属性视为与其声明的相同。`;
					},
					discard: false,
					lose: false,
					delay: false,
					async content(event, trigger, player) {
						const { target } = event;
						target.addTempSkill("old_dcwuyou_targeted", "phaseUseAfter");
						await player.give(event.cards, target);
						let list = get.inpileVCardList(info => {
							return get.type2(info[2]) !== "equip";
						});
						if (!list.some(info => info[2] === "shuiyanqijuny")) {
							list.add(["锦囊", "", "shuiyanqijuny"]);
						}
						const str = `###灵显：你可以声明一个牌名###<div class='text center'>选择一张手牌交给${get.translation(player)}，令此牌的牌名与属性视为你声明的牌名</div>`;
						const next = target
							.chooseButton([str, [list, "vcard"]])
							.set("user", player)
							.set("ai", button => {
								const player = get.player();
								const user = get.event().user;
								return (
									user.getUseValue({
										name: button.link[2],
										nature: button.link[3],
									}) * get.attitude(player, user)
								);
							});
						const result = await next.forResult();
						if (!result?.links?.length) {
							return;
						}
						const { links } = result;
						const viewAs = { name: links[0][2], nature: links[0][3] };
						const cards = (
							await target
								.chooseToGive(player)
								.set("ai", card => {
									const player = get.event().player;
									const target = get.event().getParent().player;
									if (get.attitude(player, target) <= 0) {
										return 0;
									}
									return 6 - get.value(card);
								})
								.forResult()
						)?.cards;
						if (!cards?.length) {
							return;
						}
						const card = cards[0];
						if (player.getCards("h").includes(card)) {
							game.broadcastAll(
								(player, cardid, viewAs) => {
									if (!player.storage.old_dcwuyou_transfer) {
										player.storage.old_dcwuyou_transfer = {};
									}
									player.storage.old_dcwuyou_transfer[cardid] = viewAs;
								},
								player,
								card.cardid,
								viewAs
							);
							player.addGaintag(cards, "old_dcwuyou_transfer");
							player.addSkill("old_dcwuyou_transfer");
						}
					},
					ai: {
						order: 10,
						result: {
							player(player, target) {
								if (get.attitude(player, target) > 0) {
									return 1;
								}
								return 0;
							},
							target: 0.5,
						},
					},
				},
				transfer: {
					charlotte: true,
					mod: {
						cardname(card, player) {
							const map = player.storage.old_dcwuyou_transfer;
							if (map && map[card.cardid] && get.itemtype(card) === "card" && card.hasGaintag("old_dcwuyou_transfer")) {
								return map[card.cardid].name;
							}
						},
						cardnature(card, player) {
							const map = player.storage.old_dcwuyou_transfer;
							if (map && map[card.cardid] && get.itemtype(card) === "card" && card.hasGaintag("old_dcwuyou_transfer")) {
								return map[card.cardid].nature || false;
							}
						},
					},
				},
				targeted: { charlotte: true },
			},
		},
		old_dcyixian: {
			audio: "dcyixian",
			enable: "phaseUse",
			limited: true,
			skillAnimation: true,
			animationColor: "metal",
			filter(event, player) {
				return game.hasPlayer(current => {
					if (current.countCards("e")) {
						return true;
					}
					return current !== player && current.countCards("h", card => get.type(card) === "equip") > 0;
				});
			},
			async content(event, trigger, player) {
				player.awakenSkill("old_dcyixian");
				const cards = [];
				game.filterPlayer().forEach(current => {
					cards.addArray(current.getCards("e"));
					if (current !== player) {
						cards.addArray(current.getCards("h", card => get.type(card) === "equip"));
					}
				});
				if (!cards.length) {
					return;
				}
				await player.gain(cards, "give");
				const pairs = game.filterPlayer().map(current => {
					let lostNum = 0;
					current.checkHistory("lose", evt => {
						if (evt.getParent(2) === event) {
							lostNum += evt.cards2.length;
						}
					});
					return [current, lostNum];
				});
				for (const pair of pairs) {
					const [target, num] = pair;
					if (!num) {
						continue;
					}
					const { bool } = await player
						.chooseBool(`是否令${get.translation(target)}摸${get.cnNumber(num)}张牌并回复1点体力？`)
						.set("choice", get.effect(target, { name: "draw" }, player, player) + get.recoverEffect(target, player, player) / 5 > 0)
						.forResult();
					if (bool) {
						player.line(target, "green");
						await target.draw(num);
						await target.recover();
					}
					if (!event.isMine() && !event.isOnline()) {
						await game.delayx();
					}
				}
			},
			ai: {
				order: 10,
				threaten: 2.9,
				result: {
					player(player) {
						const enemies = game.filterPlayer(current => {
							return (!get.rawAttitude || get.rawAttitude(player, current) < 0) && get.attitude(player, current) >= 0;
						});
						const knownEnemies = game.filterPlayer(current => {
							return get.attitude(player, current) < 0;
						});
						if ((!knownEnemies.length && player.countCards("e") > 1) || (player.getHp() > 3 && enemies.length > 0 && knownEnemies.length < 2 && knownEnemies.length < enemies.length && !knownEnemies.some(enemy => get.attitude(player, enemy) <= -9))) {
							return 0;
						}
						const val = game
							.filterPlayer()
							.map(current => {
								const cards = current.getCards("e").concat(current === player ? [] : current.getCards("h", card => get.type(card) === "equip"));
								const att = get.sgnAttitude(player, current);
								return cards
									.map(card => {
										return Math.max(player.hasSkill("old_dcjuewu") ? 5 : 0, get.value(card, player)) - get.value(card, current) * att;
									})
									.reduce((p, c) => p + c, 0);
							})
							.reduce((p, c) => p + c, 0);
						return val > 20 ? 4 : 0;
					},
				},
			},
		},

		//武诸葛
		old_dcqingshi: {
			audio: "dcqingshi",
			trigger: { player: "useCard" },
			filter(event, player) {
				if (!player.isPhaseUsing()) {
					return false;
				}
				return player.hasCard(card => get.name(card) === event.card.name);
			},
			async cost(event, trigger, player) {
				const choices = [];
				const choiceList = [`令${get.translation(trigger.card)}对其中一个目标角色造成的伤害+1`, "令任意名其他角色各摸一张牌", `摸${get.cnNumber(player.getHp())}张牌，然后〖情势〗于本回合失效`];
				if (trigger.targets && trigger.targets.length) {
					choices.push("选项一");
				} else {
					choiceList[0] = `<span style="opacity:0.5">${choiceList[0]}(无目标角色)</span>`;
				}
				if (game.hasPlayer(current => current !== player)) {
					choices.push("选项二");
				} else {
					choiceList[1] = `<span style="opacity:0.5">${choiceList[1]}</span>`;
				}
				choices.push("选项三");
				const choicesx = choices.slice();
				const cards = player.getCards("hs");
				const bool1 = get.tag(trigger.card, "damage") && choicesx.includes("选项一") && trigger.targets.some(current => get.attitude(player, current) < 0);
				let bool2 = choicesx.includes("选项二");
				if (bool2) {
					bool2 = game.countPlayer(current => player !== current && get.attitude(player, current) > 0);
				} else {
					bool2 = 0;
				}
				if (bool1 || bool2) {
					for (const [index, firstCard] of cards.entries()) {
						const name = get.name(firstCard);
						for (const secondCard of cards.slice(index + 1)) {
							if (name === get.name(secondCard) && get.position(firstCard) + get.position(secondCard) !== "ss" && player.hasValueTarget(firstCard)) {
								choicesx.remove("选项三");
								break;
							}
						}
					}
				}
				let choice = "cancel2";
				if (bool2 > 2) {
					choice = "选项二";
				} else if (choicesx.includes("选项三")) {
					choice = "选项三";
				} else if (bool2 === 2) {
					choice = "选项二";
				} else if (bool1) {
					choice = "选项一";
				} else if (bool2) {
					choice = "选项二";
				}
				const result = await player
					.chooseControl({
						controls: [...choices, "cancel2"],
						choiceList,
						prompt: get.prompt(event.skill),
						ai: () => choice,
					})
					.forResult();
				event.result = {
					bool: result.control !== "cancel2",
					cost_data: result.control,
				};
			},
			async content(event, trigger, player) {
				const choice = event.cost_data;
				game.log(player, "选择了", `#y${choice}`);
				const index = ["选项一", "选项二", "选项三"].indexOf(choice) + 1;
				await lib.skill.old_dcqingshi[`content${index}`](event, trigger, player);
			},
			async content1(event, trigger, player) {
				const { card } = trigger;
				const next = player.chooseTarget({
					prompt: `令${get.translation(card)}对其中一个目标造成的伤害+1`,
					forced: true,
					filterTarget: (card, player, target) => _status.event.targets.includes(target),
					ai: target => 2 - get.attitude(_status.event.player, target),
				});
				next.set("targets", trigger.targets);
				const result = await next.forResult();
				if (!result.bool) {
					return;
				}
				const target = result.targets[0];
				player.line(target);
				player.addTempSkill("old_dcqingshi_ex");
				if (!player.storage.old_dcqingshi_ex) {
					player.storage.old_dcqingshi_ex = [];
				}
				player.storage.old_dcqingshi_ex.push([target, card]);
			},
			async content2(event, trigger, player) {
				const result = await player
					.chooseTarget({
						prompt: "令任意名其他角色各摸一张牌",
						selectTarget: [1, Infinity],
						forced: true,
						filterTarget: lib.filter.notMe,
						ai: target => get.attitude(_status.event.player, target),
					})
					.forResult();
				if (!result.bool) {
					return;
				}
				const targets = result.targets;
				targets.sortBySeat();
				player.line(targets);
				await game.asyncDraw(targets);
				await game.delayex();
			},
			async content3(event, trigger, player) {
				await player.draw(player.getHp());
				player.tempBanSkill("old_dcqingshi");
			},
			subSkill: {
				ex: {
					trigger: { source: "damageBegin1" },
					filter(event, player) {
						return player.storage.old_dcqingshi_ex && player.storage.old_dcqingshi_ex.some(info => info[0] === event.player && info[1] === event.card);
					},
					forced: true,
					charlotte: true,
					popup: false,
					onremove: true,
					async content(event, trigger, player) {
						trigger.num++;
						for (const info of [...player.storage.old_dcqingshi_ex]) {
							if (info[1] === trigger.card) {
								player.storage.old_dcqingshi_ex.remove(info);
							}
						}
					},
				},
			},
			ai: {
				threaten: 6,
			},
		},
		old_dczhizhe: {
			audio: "dczhizhe",
			enable: "phaseUse",
			limited: true,
			filterCard: card => get.type(card) !== "equip",
			position: "h",
			discard: false,
			lose: false,
			delay: false,
			skillAnimation: true,
			animationColor: "metal",
			check(card) {
				if (get.type(card) === "equip") {
					return 0;
				}
				return get.value(card) - 7.5;
			},
			async content(event, trigger, player) {
				const card = event.cards[0];
				player.awakenSkill(event.name);
				const cardx = game.createCard2(card.name, card.suit, card.number, card.nature);
				await player.gain({
					cards: [cardx],
					gaintag: ["old_dczhizhe"],
				});
				player.addSkill("old_dczhizhe_effect");
			},
			ai: {
				order: 15,
				result: {
					player: 1,
				},
			},
			subSkill: {
				effect: {
					mod: {
						ignoredHandcard(card) {
							if (get.itemtype(card) === "card" && card.hasGaintag("old_dczhizhe")) {
								return true;
							}
						},
						aiOrder(player, card, num) {
							if (num > 0 && get.itemtype(card) === "card" && card.hasGaintag("old_dczhizhe")) {
								return num + 0.16;
							}
						},
						aiValue(player, card, num) {
							if (num > 0 && get.itemtype(card) === "card" && card.hasGaintag("old_dczhizhe")) {
								return 2 * num;
							}
						},
						aiUseful(player, card, num) {
							if (num > 0 && !player._old_dczhizhe_mod && get.itemtype(card) === "card" && card.hasGaintag("old_dczhizhe")) {
								if (player.canIgnoreHandcard(card)) {
									return Infinity;
								}
								player._old_dczhizhe_mod = true;
								if (player.hp < 3 && player.needsToDiscard(0, (i, player) => !player.canIgnoreHandcard(i) && get.useful(i) > 6)) {
									return num * 1.5;
								}
								return num * 10;
							}
						},
					},
					audio: "dczhizhe",
					trigger: { player: ["useCardAfter", "respondAfter"] },
					charlotte: true,
					forced: true,
					filter(event, player) {
						return player.hasHistory("lose", evt => {
							if ((evt.relatedEvent || evt.getParent()) !== event) {
								return false;
							}
							for (const i in evt.gaintag_map) {
								if (!evt.gaintag_map[i].includes("old_dczhizhe")) {
									continue;
								}
								if (event.cards.some(card => get.position(card, true) === "o" && card.cardid === i)) {
									return true;
								}
							}
							return false;
						});
					},
					async content(event, trigger, player) {
						const cards = [];
						player.getHistory("lose", evt => {
							if ((evt.relatedEvent || evt.getParent()) !== trigger) {
								return false;
							}
							for (const i in evt.gaintag_map) {
								if (!evt.gaintag_map[i].includes("old_dczhizhe")) {
									continue;
								}
								const cardsx = trigger.cards.filter(card => get.position(card, true) === "o" && card.cardid === i);
								if (cardsx.length) {
									cards.addArray(cardsx);
								}
							}
						});
						if (cards.length) {
							await player.gain({
								cards,
								animate: "gain2",
								gaintag: ["old_dczhizhe", "old_dczhizhe_clear"],
							});
							player.addTempSkill("old_dczhizhe_clear");
						}
					},
				},
				clear: {
					charlotte: true,
					onremove(player) {
						player.removeGaintag("old_dczhizhe_clear");
					},
					mod: {
						cardEnabled2(card, player) {
							const cards = [];
							if (card.cards) {
								cards.addArray(card.cards);
							}
							if (get.itemtype(card) === "card") {
								cards.push(card);
							}
							for (const cardx of cards) {
								if (cardx.hasGaintag("old_dczhizhe_clear")) {
									return false;
								}
							}
						},
						cardRespondable(card, player) {
							const cards = [];
							if (card.cards) {
								cards.addArray(card.cards);
							}
							if (get.itemtype(card) === "card") {
								cards.push(card);
							}
							for (const cardx of cards) {
								if (cardx.hasGaintag("old_dczhizhe_clear")) {
									return false;
								}
							}
						},
						cardSavable(card, player) {
							const cards = [];
							if (card.cards) {
								cards.addArray(card.cards);
							}
							if (get.itemtype(card) === "card") {
								cards.push(card);
							}
							for (const cardx of cards) {
								if (cardx.hasGaintag("old_dczhizhe_clear")) {
									return false;
								}
							}
						},
					},
				},
			},
		},

		//武陆抗
		oldx_dcshenduan: {
			audio: "dcshenduan",
			trigger: { global: "chooseToCompareBegin" },
			filter(event, player) {
				if (player === event.player) {
					return true;
				}
				return (event?.targets?.includes(player) || player == event.target) && player.countDiscardableCards(player, "he") > 0;
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseToDiscard(`###${get.prompt(event.skill)}###弃置一张牌，然后用牌堆中点数最大的牌拼点`, "he")
					.set("ai", card => {
						const player = get.player();
						const number = get.number(card);
						if (number >= 11 || player.hasCard(card => get.number(card) >= 12, "h")) {
							return 0;
						}
						return 7 - get.value(card);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const cards = lib.skill.oldx_dcshenduan.getExtreCard("max");
				await game.cardsGotoOrdering(cards);
				if (!trigger.fixedResult) {
					trigger.fixedResult = {};
				}
				trigger.fixedResult[player.playerid] = cards[0];
			},
			//获得牌堆X个点数不同且为极大或极小的牌各一张
			getExtreCard(str, count = 1) {
				let cards = [];
				if (!["max", "min"].includes(str) || count < 1) {
					return cards;
				}
				let num = str == "max" ? 13 : 1;
				while (num > 0 && num < 14) {
					const card = get.cardPile2(card => {
						return get.number(card, false) == num;
					});
					if (card) {
						cards.add(card);
						if (cards.length == count) {
							break;
						}
					}
					str == "max" ? num-- : num++;
				}
				return cards;
			},
			group: ["oldx_dcshenduan_effect"],
			subSkill: {
				effect: {
					audio: "dcshenduan",
					trigger: { global: ["chooseToCompareAfter", "compareMultipleAfter"] },
					filter(event, player, name) {
						if (event.preserve || event.result?.cancelled) {
							return false;
						}
						if (!lib.skill.oldx_dcshenduan_effect.logTarget(event, player).length) {
							return false;
						}
						if (event.name == "compareMultiple") {
							return true;
						}
						return !event.compareMultiple;
					},
					logTarget(event, player) {
						let list = [];
						if (event.targets?.length) {
							list.push([event.player, event.result.num1[0], event.result.player]);
							for (const i in event.targets) {
								list.push([event.targets[i], event.result.num2[i], event.result.targets[i]]);
							}
						} else {
							list = [
								[event.player, event.num1, event.card1],
								[event.target, event.num2, event.card2],
							];
						}
						event.set("oldx_dcshenduan_list", list);
						return list
							.filter(arr => arr[1] == 13)
							.map(arr => arr[0])
							.filter(target => target.isIn());
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						const targets = [player].concat(event.targets.sortBySeat());
						for (const target of targets) {
							const card = lib.skill.oldx_dcshenduan.getExtreCard("min");
							if (card) {
								game.log(target, "从牌堆获得一张牌");
								await target.gain(card, "draw");
							} else {
								break;
							}
						}
						const putter = trigger.name == "compareMultiple" ? trigger.winner : trigger.result.winner;
						if (putter?.isIn()) {
							const card = trigger.oldx_dcshenduan_list?.filter(arr => arr[0] === putter)[0][2];
							if (get.owner(card)) {
								return;
							}
							game.log(putter, "将", card, "置于牌堆底");
							await game.cardsGotoPile(card);
						}
					},
				},
			},
		},
		oldx_dckegou: {
			audio: "dckegou",
			enable: "phaseUse",
			trigger: { global: "phaseEnd" },
			filter(event, player) {
				if (!game.hasPlayer(target => player.canCompare(target))) {
					return false;
				}
				if (event.name == "chooseToUse") {
					return !player.hasSkill("oldx_dcshenduan_used");
				}
				return _status.currentPhase != player && (player.hasHistory("useCard") || player.hasHistory("respond"));
			},
			precontent() {
				player.addTempSkill("oldx_dcshenduan_used", "phaseUseAfter");
			},
			filterTarget(card, player, target) {
				return player.canCompare(target);
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.skill), (card, player, target) => player.canCompare(target))
					.set("ai", target => -get.attitude(get.player(), target) / target.countCards("h"))
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				while (player.canCompare(target)) {
					const result = await player.chooseToCompare(target).forResult();
					if (result.bool) {
						const cards = lib.skill.oldx_dcshenduan.getExtreCard("min", Math.min(3, Math.abs(result.num1 - result.num2)));
						if (cards.length) {
							await player.gain(cards, "gain2");
						}
						break;
					} else {
						if (target.canUse({ name: "sha", isCard: true }, player, false, false)) {
							await target.useCard(get.autoViewAs({ name: "sha", isCard: true }), player, false);
						}
						if (!player.canCompare(target)) {
							break;
						}
						const result2 = await player
							.chooseBool(`克构：是否继续与${get.translation(target)}拼点`)
							.set("ai", () => get.attitude(get.player(), get.event().target) < 0)
							.set("target", target)
							.forResult();
						if (!result2.bool) {
							break;
						}
					}
				}
			},
			ai: {
				order: 5,
				result: {
					target: -1,
				},
			},
			subSkill: {
				used: {
					charlotte: true,
				},
			},
		},

		//新杀神张辽
		old_dccuxi: {
			audio: "dccuxi",
			trigger: {
				global: "phaseBegin",
			},
			filter(event, player) {
				return event.player !== player && event.player.isIn() && player.countDiscardableCards(player, "he") >= 2;
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseToDiscard({
						prompt: `是否弃置两张牌对${get.translation(trigger.player)}发动“${get.translation(event.skill)}”？`,
						prompt2: "令其选择让你执行该摸牌阶段，或受到你造成的一点伤害",
						position: "he",
						selectCard: [2, 2],
						ai(card) {
							const { player, target } = get.event();
							if (get.attitude(player, target) > 0) {
								return 0;
							}
							return 6 - get.value(card);
						},
						chooseonly: true,
					})
					.set("target", trigger.player)
					.forResult();
			},
			logTarget: "player",
			async content(event, trigger, player) {
				await player.discard({ cards: event.cards, discarder: player });
				const result = await trigger.player
					.chooseControl({
						choiceList: [`让${get.translation(player)}执行你本回合摸牌阶段`, `受到${get.translation(player)}造成的一点伤害`],
						ai(event, player) {
							if (get.damageEffect(player, event.player, player) >= 0 || player.getHp() > 3) {
								return 1;
							}
							return 0;
						},
					})
					.forResult();
				if (result?.control && result.control != "cancel2") {
					if (result.index === 0) {
						trigger.player.addTempSkill(`${event.name}_draw`);
						trigger.player.storage[`${event.name}_draw`] = player;
						trigger.player.markSkillCharacter(`${event.name}_draw`, player, "猝袭", `本回合的摸牌阶段被${get.translation(player)}夺取`);
					} else {
						await trigger.player.damage({ num: 1, source: player });
					}
				}
			},
			subSkill: {
				draw: {
					audio: "dccuxi",
					charlotte: true,
					onremove: true,
					trigger: {
						player: "phaseDrawBefore",
					},
					filter(event, player) {
						return player.getStorage("old_dccuxi_draw")?.isIn();
					},
					silent: true,
					async content(event, trigger, player) {
						const source = player.getStorage("old_dccuxi_draw");
						source.logSkill(event.name, player);
						trigger.player = source;
					},
				},
			},
		},
		old_dcduorui: {
			audio: "drlt_duorui",
			trigger: { source: "damageBegin3" },
			filter(event, player) {
				return player !== event.player && (event.player.hasEnabledSlot() || lib.skill.old_dcduorui.getSkills(event.player).length > 0);
			},
			check(event, player) {
				return get.attitude(player, event.player) < 0;
			},
			logTarget: "player",
			bannedList: ["bifa", "buqu", "gzbuqu", "songci", "funan", "xinfu_guhuo", "reguhuo", "huashen", "rehuashen", "old_guhuo", "shouxi", "xinpojun", "taoluan", "xintaoluan", "xinfu_yingshi", "zhenwei", "zhengnan", "xinzhengnan"],
			//「锁定技，觉醒技，主公技，隐匿技等特殊技能除外」只在这里判：按钮列表、下发前复核、effect 的 init 三处共用
			canBeDisabled(skill, target) {
				const info = get.info(skill);
				if (!info || info.sub || info.charlotte || info.zhuSkill || info.juexingji || info.hiddenSkill) {
					return false;
				}
				if ((info.unique && !info.gainable) || lib.skill.old_dcduorui.bannedList.includes(skill)) {
					return false;
				}
				return !get.is.locked(skill, target) && !get.skillCategoriesOf(skill, target).includes("持恒技");
			},
			getSkills(target) {
				return target.getSkills(null, false, false).filter(skill => lib.skill.old_dcduorui.canBeDisabled(skill, target) && !(target.disabledSkills[skill] || []).includes("old_dcduorui_effect"));
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				const storage = player.getStorage(event.name, []);
				//记录按「目标 + 所在出牌阶段」登记，同一窗口内对同一目标只留一条；不在出牌阶段内则记 "next"
				let phseUse = trigger.getParent(evt => evt.name === "phaseUse" && evt.player === player, true);
				let info = storage.find(info => info.player === target && info.phaseUse === phseUse);
				let infoIndex = storage.findIndex(info => info.player === target && info.phaseUse === phseUse);
				if (phseUse === undefined) {
					phseUse = "next";
				}
				if (!info) {
					infoIndex = "add";
					info = { player: target, phaseUse: phseUse };
				}

				const skills = lib.skill.old_dcduorui.getSkills(target);
				const controls = [];
				if (target.hasEnabledSlot()) {
					controls.push("废除其一个装备栏");
				}
				if (skills.length) {
					controls.push("令其一个技能失效");
				}
				let control = controls[0];
				if (controls.length > 1) {
					const result = await player
						.chooseControl(controls)
						.set("prompt", `夺锐：选择一项`)
						.set("prompt2", `1.废除${get.translation(target)}的一个装备栏直到你的下个出牌阶段开始或你死亡；2.令其一个技能失效直到你的下个出牌阶段开始或你死亡`)
						.set("target", target)
						.set("ai", () => {
							const evt = get.event();
							const target = evt.target;
							const skills = lib.skill.old_dcduorui.getSkills(target);
							if (skills.some(skill => get.skillRank(skill, "inout") > 1.5)) {
								return "令其一个技能失效";
							}
							if (target.countEnabledSlot() > 0) {
								return "废除其一个装备栏";
							}
							return "令其一个技能失效";
						})
						.forResult();
					control = result.control;
				}

				if (control === "废除其一个装备栏") {
					const result = await target.chooseToDisable({ source: player }).forResult();
					if (result?.control && result.control !== "cancel2") {
						info.equip ??= [];
						info.equip.push(result.control);
					}
				} else if (control === "令其一个技能失效") {
					const result = await player
						.chooseButton(["请选择要令其失效的技能", [skills, "skill"]], true)
						.set("ai", button => get.skillRank(button.link, "inout"))
						.forResult();
					if (!result?.bool) {
						return;
					}
					//下发前按同一口径再滤一次，列表来源以后变了也不会绕过这条规则
					const list = result.links.slice().filter(skill => lib.skill.old_dcduorui.canBeDisabled(skill, target));
					if (!list.length) {
						return;
					}
					info.skill ??= [];
					info.skill.addArray(list);
					//客机不跑 init：storage 与 disabledSkills 只能靠广播同步
					game.broadcastAll(
						(target, key, list) => {
							target.storage[key] = list;
							target.disableSkill(key, list);
						},
						target,
						"old_dcduorui_effect",
						(target.getStorage("old_dcduorui_effect", []) || []).concat(list)
					);
					target.addSkill("old_dcduorui_effect");
				} else {
					return;
				}

				if (info.equip?.length || info.skill?.length) {
					if (infoIndex === "add") {
						storage.add(info);
					} else {
						storage[infoIndex] = info;
					}
					player.setStorage(event.name, storage, true);
				}
			},
			onremove(player, skill) {
				const storage = player.getStorage(skill, []);
				for (const info of storage) {
					if (!info?.player) {
						continue;
					}
					if (info.equip?.length) {
						info.player.enableEquip(info.equip);
					}
					if (info.skill?.length) {
						info.player.removeSkill("old_dcduorui_effect");
					}
				}
				player.storage[skill] = [];
			},
			group: ["old_dcduorui_restore", "old_dcduorui_restore_die"],
			subSkill: {
				effect: {
					init(player, skill) {
						const list = (player.storage[skill] || []).filter(key => lib.skill.old_dcduorui.canBeDisabled(key, player));
						if (list.length) {
							player.disableSkill(skill, list);
						}
					},
					onremove(player, skill) {
						game.broadcastAll(
							(player, skill) => {
								delete player.storage[skill];
								player.enableSkill(skill);
							},
							player,
							skill
						);
					},
					locked: true,
					mark: true,
					charlotte: true,
					intro: {
						content(storage, player, skill) {
							const list = Object.keys(player.disabledSkills).filter(key => player.disabledSkills[key].includes(skill) && lib.translate[key + "_info"]);
							if (list.length) {
								return `失效技能：${list.map(key => get.translation(key)).join("、")}`;
							}
						},
					},
				},
				restore: {
					charlotte: true,
					trigger: { player: "phaseUseBegin" },
					filter(event, player) {
						const storage = player.getStorage("old_dcduorui", []);
						return storage.some(info => {
							if (!info.player?.isIn() || info.phaseUse === event) {
								return false;
							}
							return info.equip?.length || info.skill?.length;
						});
					},
					forced: true,
					silent: true,
					//你的下个出牌阶段开始：按座位顺序依次恢复废除的装备栏、解除失效技能
					async content(event, trigger, player) {
						lib.tempSortSeat = player;
						const storage = player.getStorage("old_dcduorui", []).sort(({ player: a }, { player: b }) => lib.sort.seat(a, b));
						delete lib.tempSortSeat;
						const newStorage = [];
						while (storage.length) {
							const info = storage.shift();
							//目标已离场，或记录就产生于本次出牌阶段开始，先留着
							if (!info.player?.isIn() || info.phaseUse === trigger) {
								newStorage.push(info);
							}
							if (!info.equip?.length && !info.skill?.length) {
								continue;
							}
							if (info.equip?.length) {
								await info.player.enableEquip(info.equip);
							}
							if (info.skill?.length) {
								info.player.removeSkill("old_dcduorui_effect");
							}
						}
						player.setStorage("old_dcduorui", newStorage, true);
					},
				},
				restore_die: {
					charlotte: true,
					trigger: { player: "die" },
					//阵亡时 dead 标记先加、触发技默认不发动，只能靠 forceDie 把自己记下的效果收掉
					forceDie: true,
					filter(event, player) {
						return player.getStorage("old_dcduorui", []).some(info => info?.player && (info.equip?.length || info.skill?.length));
					},
					forced: true,
					silent: true,
					//你死亡：出牌阶段开始与死亡谁先到按谁收；这里不判目标是否在场，阵亡/离场的目标复活后也要能拿回技能
					async content(event, trigger, player) {
						const storage = player.getStorage("old_dcduorui", []);
						for (const info of storage) {
							if (!info?.player) {
								continue;
							}
							if (info.equip?.length) {
								await info.player.enableEquip(info.equip);
							}
							if (info.skill?.length) {
								info.player.removeSkill("old_dcduorui_effect");
							}
						}
						player.setStorage("old_dcduorui", [], true);
					},
				},
			},
		},
		old_dczhiti: {
			audio: "drlt_zhiti",
			trigger: { player: "phaseDrawBegin2" },
			filter(event, player) {
				if (event.numFixed) {
					return false;
				}
				return game.hasPlayer(current => current.hasDisabledSlot());
			},
			forced: true,
			async content(event, trigger, player) {
				trigger.num += game.filterPlayer().reduce((sum, current) => sum + current.countDisabledSlot(), 0);
			},
			group: "old_dczhiti_drawEnd",
			subSkill: {
				drawEnd: {
					audio: "dczhiti",
					trigger: { global: "phaseDiscardEnd" },
					filter(event, player) {
						return event.player !== player && event.player.hasDisabledSlot() && event.player.hasDiscardableCards(player, "hej");
					},
					forced: true,
					logTarget: "player",
					async content(event, trigger, player) {
						const num = Math.min(trigger.player.countDisabledSlot(), trigger.player.countCards("hej"));
						await player.discardPlayerCard({
							target: trigger.player,
							position: "hej",
							selectButton: num,
							allowChooseAll: true,
							forced: true,
						});
					},
				},
			},
		},

		//新杀神孙权
		old_dccangming: {
			audio: "dccangming",
			trigger: {
				global: "gameDrawAfter",
			},
			forced: true,
			filter(event, player) {
				return !!game.countPlayer(target => target.countCards("h") > 0);
			},
			logTarget() {
				return game.filterPlayer(target => target.countCards("h") > 0);
			},
			async content(event, trigger, player) {
				const { name, targets } = event;
				const lose_list = targets.sortBySeat().map(target => [target, target.getCards("h")]);
				await game
					.loseAsync({
						lose_list: lose_list,
						player: player,
						log: true,
						animate: "giveAuto",
						gaintag: [name],
					})
					.setContent("addToExpansionMultiple");
			},
			marktext: "溟",
			intro: {
				markcount: "expansion",
				mark(dialog, storage, player) {
					const cards = player.getExpansions("old_dccangming");
					if (player.isUnderControl(true)) {
						dialog.addAuto(cards);
					} else {
						return "共有" + get.cnNumber(cards.length) + "张牌";
					}
				},
			},
			global: "old_dccangming_gain",
			group: "old_dccangming_draw",
			subSkill: {
				draw: {
					trigger: {
						global: ["addToExpansionAfter", "loseAsyncAfter"],
					},
					filter(event, player) {
						if (event.getlx == false) {
							return false;
						}
						if (event.name == "loseAsync" && event.type != "addToExpansion") {
							return false;
						}
						return event.gaintag?.includes("old_dccangming");
					},
					forced: true,
					async content(event, trigger, player) {
						const { cards } = trigger;
						const types = cards.map(card => get.type2(card)).unique();
						await player.draw(types.length);
					},
				},
				gain: {
					trigger: {
						player: ["phaseBegin", "damageEnd"],
					},
					filter(event, player) {
						return player.countExpansions("old_dccangming") > 0;
					},
					forced: true,
					async content(event, trigger, player) {
						game.log(player, "获得了", get.cnNumber(player.countExpansions("old_dccangming")), "张牌");
						await player.gain(player.getExpansions("old_dccangming"), "draw");
					},
				},
			},
		},
		old_dcchouxi: {
			audio: "dcchouxi",
			enable: "phaseUse",
			onChooseToUse(event) {
				if (game.online) {
					return;
				}
				const list = [];
				game.countPlayer(current => {
					if (!current.countExpansions("old_dccangming")) {
						return false;
					}
					for (const card of current.getExpansions("old_dccangming")) {
						if (["basic", "trick"].includes(get.type(card, false))) {
							list.add(get.name(card, false));
						}
					}
					return true;
				});
				list.removeArray(event.player.getStorage("old_dcchouxi_used"));
				event.set("old_dcchouxiList", list);
			},
			filter(event, player) {
				if (!event.old_dcchouxiList?.length || !player.countCards("hs")) {
					return false;
				}
				return event.old_dcchouxiList.some(name => {
					const card = get.autoViewAs({ name: name, storage: { old_dcchouxi: true } }, "unsure");
					return player.hasUseTarget(card);
				});
			},
			chooseButton: {
				dialog(event, player) {
					const list = event.old_dcchouxiList.filter(name => {
						const card = get.autoViewAs({ name: name, storage: { old_dcchouxi: true } }, "unsure");
						return player.hasUseTarget(card);
					});
					const dialog = ui.create.dialog("筹汐", [list, "vcard"], "hidden");
					dialog.direct = true;
					return dialog;
				},
				check(button) {
					const player = get.player(),
						card = get.autoViewAs({ name: button.link[2], storage: { old_dcchouxi: true } }, "unsure");
					return player.getUseValue(card);
				},
				backup(links, player) {
					return {
						audio: "dcchouxi",
						popname: true,
						viewAs: {
							name: links[0][2],
							storage: {
								old_dcchouxi: true,
							},
						},
						filterCard: true,
						position: "hes",
						check(card) {
							return 5 - get.value(card);
						},
						async precontent(event, trigger, player) {
							player.addTempSkill("old_dcchouxi_used");
							player.markAuto("old_dcchouxi_used", event.result.card.name);
							event.getParent().addCount = false;
						},
					};
				},
				prompt(links, player) {
					return `将一张牌当作${get.translation(links[0][2])}使用`;
				},
			},
			locked: false,
			mod: {
				cardUsable(card, player) {
					if (card?.storage?.old_dcchouxi) {
						return Infinity;
					}
				},
				targetInRange(card, player) {
					if (card?.storage?.old_dcchouxi) {
						return true;
					}
				},
			},
			ai: {
				combo: ["old_dccangming", "old_dcjichao"],
				order: 8,
				result: {
					player: 1,
				},
			},
			subSkill: {
				backup: {},
				used: {
					charlotte: true,
					onremove: true,
				},
			},
		},
		old_dcjichao: {
			audio: "dcjichao",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				return game.hasPlayer(current => current != player && current.countCards("he") > 0);
			},
			chooseButton: {
				dialog(event, player) {
					const choiceList = [
						["one", "令一名其他角色将随机一半手牌（向上取整）和装备区的牌置于武将牌上"],
						["all", "令所有其他角色将所有牌置于武将牌上"],
					];
					const dialog = ui.create.dialog("激潮", [choiceList, "textbutton"], "hidden");
					dialog.direct = true;
					return dialog;
				},
				filter(button, player) {
					return button.link == "one" || !player.hasSkill("old_dcjichao_blocker");
				},
				check(button) {
					const player = get.player();
					if (button.link == "all") {
						return 2;
					}
					return 1;
				},
				backup(links, player) {
					return {
						audio: "dcjichao",
						choice: links[0],
						manualConfirm: true,
						filterTarget(card, player, target) {
							return target != player && target.countCards("h") > 0;
						},
						selectTarget() {
							const { choice } = get.info("old_dcjichao_backup");
							if (choice == "all") {
								return -1;
							}
							return 1;
						},
						multitarget: true,
						multiline: true,
						async content(event, trigger, player) {
							const { targets, name } = event;
							const { choice } = get.info(name);
							if (choice == "all") {
								player.addTempSkill("old_dcjichao_blocker", {
									player: "dieAfter",
								});
							}
							const getCards = function (target) {
								let cards = target.getCards("h");
								if (choice !== "all") {
									let num = Math.ceil(cards.length / 2);
									if (num > 0) {
										cards = cards.randomGets(num);
									}
								}
								cards = [...cards, ...target.getCards("e")];
								return cards;
							};
							if (choice == "all") {
								await game
									.loseAsync({
										lose_list: targets.sortBySeat().map(target => [target, getCards(target)]),
										player: player,
										log: true,
										animate: "giveAuto",
										gaintag: ["old_dccangming"],
									})
									.setContent("addToExpansionMultiple");
							} else {
								const [target] = targets;
								const next = target.addToExpansion(getCards(target), target, "giveAuto");
								next.gaintag.add("old_dccangming");
								await next;
							}
						},
						ai1: () => 1,
						ai2(target) {
							const player = get.player();
							return -get.attitude(player, target);
						},
					};
				},
				prompt(links, player) {
					if (links[0] == "all") {
						return "令所有其他角色将所有牌置于武将牌上，称为“溟”";
					}
					return "令一名其他角色将随机一半手牌（向上取整）和装备区的牌置于武将牌上，称为“溟”";
				},
			},
			ai: {
				order(item, player) {
					player ??= get.player();
					if (
						game.hasPlayer(current => {
							if (current == player || !current.countCards("h")) {
								return false;
							}
							if (get.attitude(player, current) > 0) {
								return false;
							}
							return player.countCards("hs", card => player.canUse(card, current) && get.effect(current, card, player, player) > 0) > 0;
						})
					) {
						return 9;
					}
					return 1;
				},
				result: {
					player(player, target) {
						if (
							game.hasPlayer(current => {
								if (current == player || !current.countCards("h")) {
									return false;
								}
								return get.attitude(player, current) < 0;
							})
						) {
							return 1;
						}
						return 0;
					},
				},
			},
			subSkill: {
				blocker: {
					charlotte: true,
					silent: true,
					init(player, skill) {
						player.addMark(skill, 3, false);
					},
					onremove: true,
					intro: {
						content: "还需造成#点伤害",
					},
					trigger: {
						source: "damage",
					},
					filter(event, player) {
						return event.num > 0;
					},
					async content(event, trigger, player) {
						const { num } = trigger;
						player.removeMark(event.name, num, false);
						if (!player.hasMark(event.name)) {
							player.removeSkill(event.name);
						}
					},
				},
				backup: {},
			},
		},

		//神华佗
		old_jingyu: {
			audio: "jingyu",
			trigger: {
				global: ["useSkill", "logSkillBegin", "useCard", "respond"],
			},
			filter(event, player) {
				if (["global", "equip"].includes(event.type)) return false;
				let skill = event.sourceSkill || event.skill;
				if (!skill || skill === "old_jingyu") return false;
				let info = get.info(skill);
				while (true) {
					if (!info || info.charlotte || info.equipSkill) return false;
					if (info && !info.sourceSkill) break;
					skill = info.sourceSkill;
					info = get.info(skill);
				}
				return !player.getStorage("old_jingyu_used").includes(skill);
			},
			forced: true,
			async content(event, trigger, player) {
				if (!player.storage.old_jingyu_used) {
					player
						.when({ global: "phaseEnd" })
						.assign({
							firstDo: true,
						})
						.step(async () => delete player.storage.old_jingyu_used);
				}
				let skill = trigger.sourceSkill || trigger.skill,
					info = get.info(skill);
				while (true) {
					if (info && !info.sourceSkill) break;
					skill = info.sourceSkill;
					info = get.info(skill);
				}
				player.markAuto("old_jingyu_used", skill);
				await player.draw();
			},
			ai: {
				threaten: 6,
			},
		},

		//手杀武将
		//始计篇
		//手杀桥公
		old_yizhu: {
			audio: "yizhu",
			group: ["old_yizhu_use", "old_yizhu_discard"],
			trigger: {
				player: ["phaseJieshuBegin", "enterGame"],
				global: "phaseBefore",
			},
			filter(event, player) {
				return event.name !== "phase" || game.phaseNumber === 0;
			},
			forced: true,
			locked: false,
			async content(event, trigger, player) {
				const num = Math.min(4, game.countPlayer());
				await player.draw(num);
				const hs = player.getCards("he");
				if (!hs.length) {
					return;
				}
				const result =
					hs.length > 2
						? await player
								.chooseCard({
									position: "he",
									forced: true,
									selectCard: 2,
									prompt: "选择两张牌洗入牌堆",
								})
								.forResult()
						: {
								bool: true,
								cards: hs,
							};
				if (!result?.bool) {
					return;
				}

				player.$throw(result.cards.length, 1000);
				const next = player.lose({
					cards: result.cards,
					position: ui.cardPile,
				});
				next.insert_index = () => ui.cardPile.childNodes[get.rand(0, Math.min(4, game.countPlayer()) * 2 - 2)];
				player.markAuto("old_yizhu", result.cards);
				await next;
				game.updateRoundNumber();
				await game.delayx();
			},
			intro: {
				mark(dialog, content, player) {
					if (player === game.me || player.isUnderControl()) {
						dialog.addAuto(content);
					} else {
						const names = [];
						for (const card of content) {
							names.add(card.name);
						}
						return get.translation(names);
					}
				},
			},
			subSkill: {
				use: {
					audio: "yizhu",
					trigger: { global: "useCardToPlayer" },
					filter(event, player) {
						return player.getStorage("old_yizhu").length && event.player !== player && event.targets.length === 1 && event.cards.some(card => player.getStorage("old_yizhu").includes(card));
					},
					logTarget: "player",
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						if (
							!game.hasPlayer(current => {
								return current !== trigger.target && lib.filter.targetEnabled2(trigger.card, trigger.player, current);
							})
						) {
							return;
						}
						const filter = (event, player) => {
							const card = event.card;
							const info = get.info(card);
							if (info.allowMultiple === false) {
								return false;
							}
							if (!info.multitarget) {
								return game.hasPlayer(current => lib.filter.targetEnabled2(card, player, current));
							}
							return false;
						};
						const enable = filter(trigger.getParent(), trigger.player);
						let prompt2 = "操作提示：";
						if (enable) {
							prompt2 += "选择一名合法的其他角色，以增加其为目标；或";
						}
						prompt2 += `选择目标角色（${get.translation(trigger.target)}）和另一名合法的角色，以取消前者为目标并增加后者为目标`;
						const result = await player
							.chooseTarget({
								prompt: `遗珠：是否${enable ? "增加或" : ""}修改目标？`,
								prompt2,
								selectTarget: [enable ? 1 : 2, 2],
								filterTarget: (_card, player, target) => {
									const evt = get.event().getTrigger();
									const card = evt.card;
									if (target === evt.target) {
										return true;
									}
									if (ui.selected.targets.length && ui.selected.targets[0] !== evt.target) {
										return false;
									}
									return lib.filter.targetEnabled2(card, evt.player, target);
								},
								ai(target) {
									const evt = get.event().getTrigger();
									const card = evt.card;
									const player = get.event().player;
									if (target === evt.target && get.effect(evt.target, card, evt.player, player) < 0) {
										return 100;
									}
									if (target === evt.target) {
										return -100;
									}
									return get.effect(target, card, evt.player, player);
								},
							})
							.set("targetprompt", target => (target === get.event().targetx ? "取消目标" : "增加目标"))
							.set("filterOk", () => {
								if (ui.selected.targets.length === 1 && ui.selected.targets[0] === get.event().targetx) {
									return false;
								}
								return true;
							})
							.set("targetx", trigger.target)
							.set("card", trigger.card)
							.forResult();
						if (result.bool) {
							const target = result.targets[result.targets[0] === trigger.target ? 1 : 0];
							if (result.targets.length > 1) {
								player.line2([trigger.target, target]);
								trigger.targets.remove(trigger.target);
								trigger.getParent().triggeredTargets1.remove(trigger.target);
								trigger.untrigger();
							} else {
								player.line(target);
							}
							trigger.targets.push(target);
						}

						const cards = trigger.cards.filter(card => player.getStorage("old_yizhu").includes(card));
						player.unmarkAuto("old_yizhu", cards);
						await player.draw();
						await game.delayx();
					},
				},
				discard: {
					trigger: {
						global: ["loseAfter", "cardsDiscardAfter", "loseAsyncAfter", "equipAfter"],
					},
					forced: true,
					locked: false,
					filter(event, player) {
						return player.getStorage("old_yizhu").length && event.getd().some(card => player.getStorage("old_yizhu").includes(card));
					},
					async content(event, trigger, player) {
						const cards = trigger.getd().filter(card => player.getStorage("old_yizhu").includes(card));
						player.unmarkAuto("old_yizhu", cards);
						await player.draw();
					},
				},
			},
		},
		old_gonghuan: {
			audio: "gonghuan",
			forceaudio: true,
			trigger: { global: "damageBegin4" },
			usable: 1,
			forced: true,
			logTarget: "player",
			filter(event, player) {
				return (
					event.player.hp < player.hp &&
					player.hasMark("luanchou") &&
					event.player.hasMark("luanchou") &&
					game.hasPlayer(function (current) {
						return current.hasSkill("luanchou");
					})
				);
			},
			content() {
				trigger._old_gonghuan_player = trigger.player;
				trigger.player = player;
			},
			ai: {
				effect: {
					target(card, player, target) {
						if (_status.luanchou_judging) return;
						_status.luanchou_judging = true;
						if (get.tag(card, "damage") && target.hasMark("luanchou")) {
							var other = game.findPlayer(function (current) {
								return current != target && current.hasMark("luanchou") && current.hp > target.hp && (!current.storage.counttrigger || !current.storage.counttrigger.old_gonghuan);
							});
							if (!other) {
								delete _status.luanchou_judging;
								return;
							}
							var eff = [0, 0, 0, get.damageEffect(other, player, target, get.nature(card))];
							delete _status.luanchou_judging;
							return eff;
						}
					},
				},
			},
			subSkill: {
				clear: {
					trigger: { player: "damageEnd" },
					forced: true,
					popup: false,
					filter(event, player) {
						return event._old_gonghuan_player && player.hp == event._old_gonghuan_player.hp;
					},
					content() {
						player.removeMark("luanchou", player.countMark("luanchou"));
						trigger._old_gonghuan_player.removeMark("luanchou", trigger._old_gonghuan_player.countMark("luanchou"));
					},
				},
			},
		},

		//SP辛毗
		old_spyinju: {
			audio: "spyinju",
			enable: "phaseUse",
			usable: 1,
			filterTarget: lib.filter.notMe,
			async content(event, trigger, player) {
				const target = event.target;
				const result = await target
					.chooseToUse({
						prompt: `引裾：对${get.translation(player)}使用一张【杀】，或跳过你下个回合的出牌阶段和弃牌阶段`,
						filterCard(card, player, event) {
							if (get.name(card) !== "sha") {
								return false;
							}
							if (!lib.filter.filterCard(card, player, event)) {
								return false;
							}
							return lib.filter.filterTarget(card, player, _status.event.sourcex);
						},
						filterTarget(card, player, target) {
							if (target !== _status.event.sourcex && !ui.selected.targets.includes(_status.event.sourcex)) {
								return false;
							}
							return lib.filter.filterTarget(card, player, target);
						},
					})
					.set("targetRequired", true)
					.set("complexSelect", true)
					.set("complexTarget", true)
					.set("sourcex", player)
					.forResult();
				if (result.bool) {
					return;
				}
				target.addSkill("old_spyinju2");
			},
			ai: {
				order: 1,
				expose: 0.2,
				result: {
					target: -1.5,
					player(player, target) {
						if (!target.canUse("sha", player)) {
							return 0;
						}
						if (target.countCards("h") === 0) {
							return 0;
						}
						if (target.countCards("h") === 1) {
							return -0.1;
						}
						if (player.countCards("h", "shan") === 0) {
							return -1;
						}
						if (player.hp < 2) {
							return -2;
						}
						return -0.5;
					},
				},
				threaten: 1.1,
			},
		},
		old_spyinju2: {
			trigger: { player: ["phaseUseBefore", "phaseDiscardBefore", "phaseAfter"] },
			forced: true,
			charlotte: true,
			sourceSkill: "old_spyinju",
			async content(event, trigger, player) {
				const name = event.triggername;
				if (name === "phaseAfter") {
					player.removeSkill("old_spyinju2");
					return;
				}
				trigger.cancel();
				game.log(player, "跳过了", name === "phaseUseBefore" ? "出牌阶段" : "弃牌阶段");
			},
			mark: true,
			intro: { content: "衣襟被拽住了，下个回合跳过出牌阶段和弃牌阶段" },
		},

		//手杀吴景
		old_liubing: {
			trigger: { player: "useCard1" },
			forced: true,
			filter(event, player) {
				return (
					event.card.name == "sha" &&
					event.cards.length == 1 &&
					player
						.getHistory("useCard", function (evt) {
							return evt.card.name == "sha" && evt.cards.length == 1;
						})
						.indexOf(event) == 0
				);
			},
			content() {
				game.log(player, "将", trigger.card, "的花色改为", "#y♦");
				trigger.card.suit = "diamond";
				trigger.card.color = "red";
			},
			group: "old_liubing_gain",
			subSkill: {
				gain: {
					trigger: { global: "useCardAfter" },
					forced: true,
					audio: "liubing",
					filter(event, player) {
						return (
							event.player != player &&
							event.card.isCard &&
							event.card.name == "sha" &&
							get.color(event.card) == "black" &&
							event.cards.filterInD().length > 0 &&
							event.player.isPhaseUsing() &&
							!event.player.hasHistory("sourceDamage", function (evt) {
								return evt.card == event.card;
							})
						);
					},
					logTarget: "player",
					content() {
						player.gain(trigger.cards.filterInD(), "gain2");
					},
				},
			},
		},

		//手杀王双
		old_shanxie: {
			audio: "shanxie",
			enable: "phaseUse",
			usable: 1,
			filterTarget(card, player, target) {
				return target !== player && Boolean(target.getEquip(1));
			},
			selectTarget: [0, 1],
			async content(event, trigger, player) {
				const target = event.target;
				if (!target) {
					const card = get.cardPile2(card => get.subtype(card) === "equip1");
					if (card) {
						await player.gain({ cards: [card], animate: "gain2" });
					}
					return;
				}
				const card = target.getEquip(1);
				if (!card) {
					return;
				}
				await player.gain({ cards: [card], source: target, animate: "give" });
				if (player.getCards("h").includes(card) && get.type(card, null, player) === "equip" && player.hasUseTarget(card)) {
					await player.chooseUseTarget(card, true, "nopopup");
				}
				const hs = target.getCards("h", cardx => target.canUse(get.autoViewAs({ name: "sha" }, [cardx]), player, false));
				if (!hs.length) {
					return;
				}
				if (hs.length === 1) {
					await target.useCard({ name: "sha" }, hs, player, false);
					return;
				}
				const result = await target
					.chooseCard("h", true, `将一张牌当做【杀】对${get.translation(player)}使用`, cardx => _status.event.cards.includes(cardx))
					.set("cards", hs)
					.set("ai", cardx => get.effect(_status.event.getParent().player, get.autoViewAs({ name: "sha" }, [cardx]), _status.event.player))
					.forResult();
				if (!result.bool) {
					return;
				}
				await target.useCard({ name: "sha" }, result.cards, player, false);
			},
			ai: {
				order: 9,
				result: { player: 1 },
			},
			group: ["old_shanxie_exclude", "old_shanxie_shan"],
			subSkill: {
				exclude: {
					trigger: { global: "useCard" },
					forced: true,
					locked: false,
					filter(event, player) {
						if (event.card.name !== "shan" || event.getParent(2)?.player !== player) {
							return false;
						}
						const num = get.number(event.card);
						return typeof num !== "number" || num <= player.getAttackRange() * 2;
					},
					logTarget: "player",
					async content(event, trigger, player) {
						trigger.all_excluded = true;
					},
					sub: true,
				},
				shan: {
					trigger: { player: "useCardToPlayered" },
					filter(event, player) {
						return event.target.isAlive() && event.card.name === "sha";
					},
					silent: true,
					async content(event, trigger, player) {
						trigger.target.addTempSkill("old_shanxie_banned");
						trigger.target.storage.old_shanxie_banned = {
							card: trigger.card,
							num: player.getAttackRange() * 2,
						};
					},
					sub: true,
				},
				banned: {
					init(player) {
						player.storage.old_shanxie_banned = {};
					},
					onremove(player) {
						delete player.storage.old_shanxie_banned;
					},
					trigger: { global: "useCardEnd" },
					filter(event, player) {
						return event.card === player.storage.old_shanxie_banned.card;
					},
					silent: true,
					async content(event, trigger, player) {
						player.removeSkill("old_shanxie_banned");
					},
					ai: {
						effect: {
							player(card, player, target) {
								if (get.name(card) === "shan") {
									const num = get.number(card);
									if (!num || num <= player.storage.old_shanxie_banned.num) {
										return "zeroplayertarget";
									}
								}
							},
						},
					},
				},
			},
		},

		//神姜维初版 --by XiaZhiliao
		//光速去世
		old_guxuan: {
			audio: "mbtiantao",
			trigger: {
				target: "useCardToTargeted",
			},
			filter(event, player) {
				if (get.type2(event.card) != "trick" || event.player == player) {
					return false;
				}
				return ["h", "e", "j"].some(pos => player.countDiscardableCards(player, pos));
			},
			async cost(event, trigger, player) {
				const position = ["h", "e", "j"].filter(pos => player.countDiscardableCards(player, pos)),
					map = { h: "手牌区", e: "装备区", j: "判定区" };
				let list = position.map(i => map[i]);
				const result = await player
					.chooseControl(list, "cancel2")
					.set("prompt", `###${get.prompt(event.skill)}###你可以弃置自己一个区域内的所有牌，然后选择弃置至多等量名其他角色对应区域内的各一张牌。`)
					.set("ai", (event, player) => {
						const targets = game.filterPlayer(current => current != player),
							position = get.event().position,
							list = {};
						for (const pos of position) {
							let info = targets
									.filter(target => target.countDiscardableCards(player, pos))
									.map(target => get.effect(target, { name: "guohe_copy", position: pos }, player, player))
									.filter(num => num >= 0)
									.sort((a, b) => b - a)
									.slice(0, player.countDiscardableCards(player, pos))
									.reduce((sum, num) => sum + num, 0),
								cards = player.getDiscardableCards(player, pos);
							list[pos] = info - (pos == "j" ? -1 : 1) * get.value(cards) * (cards.length ^ 1.5);
						}
						let choice = Object.entries(list).sort((a, b) => b[1] - a[1])[0];
						if (choice[1] > 0) {
							return { h: "手牌区", e: "装备区", j: "判定区" }[choice[0]];
						}
						return "cancel2";
					})
					.set("position", position)
					.forResult();
				event.result = {
					bool: result?.control && result.control != "cancel2",
					cost_data: { 手牌区: "h", 装备区: "e", 判定区: "j" }[result.control],
				};
			},
			async content(event, trigger, player) {
				const pos = event.cost_data;
				const { cards } = await player.chooseToDiscard(player.countCards(pos), pos, true).forResult();
				let num = cards.length,
					doneList = [];
				while (num-- > 0) {
					if (!game.hasPlayer(current => current != player && !doneList.includes(current) && current.countDiscardableCards(player, pos))) {
						break;
					}
					let result = await player
						.chooseTarget(`孤悬：选择一名其他角色，弃置其${{ h: "手牌区", e: "装备区", j: "判定区" }[pos]}内的一张牌`)
						.set("filterTarget", (_, player, target) => target != player && !get.event().doneList.includes(target) && target.countDiscardableCards(player, get.event().pos))
						.set("ai", target => {
							const { pos, player } = get.event();
							return get.effect(target, { name: "guohe_copy", position: pos }, player, player);
						})
						.set("doneList", doneList)
						.set("pos", pos)
						.forResult();
					if (!result?.bool || !result.targets?.length) {
						break;
					}
					const target = result.targets[0];
					player.line(target);
					result = await player.discardPlayerCard(target, pos).forResult();
					if (result?.bool) {
						doneList.add(target);
					}
				}
			},
		},
		//+手牌上限|火伤
		old_juejin: {
			audio: "mbshenpei",
			persevereSkill: true,
			xiandingji: true,
			limited: true,
			mark: true,
			intro: {
				content: "limited",
			},
			enable: "phaseUse",
			trigger: { player: "dying" },
			check(event, player) {
				if (player.canSave(player) && player.countCards("hs", card => get.tag(card, "save")) > -player.hp) {
					return false;
				}
				return true;
			},
			getNum(event, player) {
				let dying = game.getAllGlobalHistory("everything", evt => {
						if (evt.name != "dying" || evt.player != player) {
							return false;
						}
						return evt != event;
					}).length,
					dead = game.getAllGlobalHistory("everything", evt => {
						if (evt.name != "die" || evt.player != player) {
							return false;
						}
						return evt.getParent().name == "dying" && evt.getParent().player == player;
					}).length;
				return dying - dead;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				const num = Math.min(Math.max(get.info(event.name).getNum(trigger, player), 1), 4);
				const list = ["回复X点体力", "摸X张牌", "手牌上限+X", "对一名其他角色造成X点火焰伤害"].map((str, i) => {
					str = str.replaceAll("X", String(num));
					return [i, str];
				});
				let result = await player
					.chooseButton([1, num], true, [`绝烬：请选择${num == 1 ? "一" : `一至${get.cnNumber(num)}`}项`, [list, "textbutton"]])
					.set("ai", ({ link }) => {
						const { player, num } = get.event();
						if (link == 0) {
							if (get.recoverEffect(player, player, player) > 0) {
								if (player.canSave(player) && player.countCards("hs", card => get.tag(card, "save")) > -player.hp) {
									return get.recoverEffect(player, player, player) * num;
								}
								return 114514;
							}
							return 0;
						} else if (link == 1) {
							return get.effect(player, { name: "draw" }, player, player) * num;
						} else if (link == 2) {
							return num;
						}
						let currents = game
							.filterPlayer(current => current != player)
							.map(current => get.damageEffect(current, player, player, "fire"))
							.sort((a, b) => b - a);
						return currents[0];
					})
					.set("num", num)
					.forResult();
				if (result?.bool && result.links?.length) {
					if (result.links.includes(0)) {
						await player.recover(num);
					}
					if (result.links.includes(1)) {
						await player.draw(num);
					}
					if (result.links.includes(2)) {
						player.addSkill(`${event.name}_buff`);
						let storage = player.getStorage(`${event.name}_buff`, 0);
						storage += num;
						player.setStorage(`${event.name}_buff`, storage, true);
					}
					if (result.links.includes(3) && game.hasPlayer(current => current != player)) {
						result = await player
							.chooseTarget(`绝烬：选择一名其他角色对其造成${num}点火焰伤害`, true)
							.set("ai", target => {
								const { player } = get.event();
								return get.damageEffect(target, player, player, "fire");
							})
							.forResult();
						if (result?.bool && result.targets?.length) {
							await result.targets[0].damage(num, "fire");
						}
					}
					if (player.isIn()) {
						const next = game.createEvent("old_huitian_check", null, event);
						event.next.remove(next);
						next.player = player;
						next._trigger = trigger;
						next.setContent(get.info(event.name).contentx);
						if (player.isDying()) {
							const dyingEvent = event.getParent(evt => evt.name == "dying" && evt.player == player, true);
							if (dyingEvent?.after) {
								dyingEvent.after.push(next);
								return;
							}
						}
						event.next.push(next);
						await next;
					}
				}
			},
			async contentx(event, trigger, player) {
				const result = await player
					.chooseBool(get.prompt("old_huitian"))
					.set("ai", (event, player) => {
						if (!player.hasSkill("old_huitian", null, false, false)) {
							return true;
						} else if (_status.currentPhase && get.attitude(player, _status.currentPhase) < 0) {
							return true;
						}
						return get.info("old_huitian_die").filter({}, player);
					})
					.forResult();
				if (result?.bool) {
					await player.useSkill("old_huitian");
					let evt = _status.event.getParent("phaseUse");
					if (evt && evt.name == "phaseUse") {
						evt.skipped = true;
					}
					evt = event.getParent("phase", true);
					if (evt) {
						if (_status.currentPhase) {
							game.log(_status.currentPhase, "结束了回合");
						}
						evt.num = evt.phaseList.length;
						evt.goto(11);
					}
				}
			},
			subSkill: {
				buff: {
					charlotte: true,
					onremove: true,
					mark: true,
					intro: {
						content: "手牌上限+$",
					},
					mod: {
						maxHandcard(player, num) {
							return num + player.getStorage("old_juejin_buff", 0);
						},
					},
				},
			},
			ai: {
				order(item, player) {
					const event = get.event();
					player = player || event.player;
					let num = get.info("old_juejin").getNum(event, player);
					if (num > 2) {
						return 114514;
					}
					return 0;
				},
				result: {
					player: 1,
				},
			},
		},
		old_huitian: {
			audio: "mbhuitian",
			round: 1,
			trigger: { player: "phaseJieshuBegin" },
			filter(event, player) {
				return player.getHp() <= 2 && player.hasHistory("sourceDamage", evt => evt.card?.name == "sha");
			},
			check(event, player) {
				return player.countCards("sha") >= 1 && player.getUseValue("sha") > 0;
			},
			async content(event, tigger, player) {
				const next = player.insertPhase(event.name);
				player
					.when({ player: "phaseBegin" })
					.filter(evt => evt == next && evt.skill == event.name)
					.step(async function (event, tigger, player) {
						player.addTempSkill("old_huitian_buff");
					});
			},
			group: ["old_huitian_die"],
			subSkill: {
				buff: {
					charlotte: true,
					mark: true,
					intro: {
						content: "<li>摸牌阶段摸牌数+2<br><li>使用【杀】无次数限制且造成的伤害+1",
					},
					mod: {
						cardUsable(card) {
							if (card.name == "sha") {
								return Infinity;
							}
						},
					},
					trigger: {
						player: "phaseDrawBegin2",
						source: "damageBegin1",
					},
					filter(event) {
						if (event.name == "phaseDraw") {
							return !event.numFixed;
						}
						return event.card?.name == "sha";
					},
					forced: true,
					async content(event, trigger, player) {
						if (trigger.name == "phaseDraw") {
							trigger.num += 2;
						} else {
							trigger.num++;
						}
					},
				},
				die: {
					trigger: { global: "roundStart" },
					filter(event, player) {
						return player.getAllHistory("useSkill", evt => evt.skill == "old_huitian").length > 2;
					},
					forced: true,
					async content(event, tigger, player) {
						await player.die();
					},
				},
			},
		},
		//交换任意牌
		old_xingzhen: {
			audio: "mbxinghun",
			usable: 1,
			enable: "phaseUse",
			async content(event, trigger, player) {
				const num = Math.min(player.maxHp, 7);
				const cards = get.cards(num, true);
				let result;
				if (!player.countCards("h")) {
					await player.viewCards(`牌堆顶的${get.cnNumber(num)}张牌`, cards);
				} else {
					result = await player
						.chooseToMove_new("星阵：选择任意张手牌牌进行交换")
						.set("list", [
							["牌堆顶的牌", cards],
							["你的手牌", player.getCards("h")],
						])
						.set("filterMove", (from, to, moved) => typeof to != "number")
						.set("processAI", list => {
							const player = get.player();
							let cards = list
								.map(i => i[1])
								.flat()
								.sort((a, b) => get.value(b, player) - get.value(a, player));
							let sha = cards.filter(card => get.name(card, player) == "sha");
							cards.removeArray(sha);
							const hs = [];
							let num = Math.ceil(sha.length / 2);
							const dead = get.info("old_huitian_die").filter({}, player);
							if (dead) {
								num = list[1][1].length;
							}
							hs.addArray(sha.slice(0, num));
							sha.removeArray(hs);
							if (hs.length < player.countCards("h")) {
								hs.addArray(cards.slice(0, player.countCards("h") - hs.length));
								cards.removeArray(hs);
							}
							const top = sha.concat(cards);
							return [top, hs];
						})
						.forResult();
					if (result?.bool) {
						await game
							.loseAsync({
								player,
								cards: result.moved.flat(),
								moved: result.moved,
							})
							.setContent(async function (event, trigger, player) {
								const { cards, moved } = event,
									hs = player.getCards("h");
								const gain = moved[1].filter(card => !hs.includes(card)),
									puts = moved[0].filter(card => hs.includes(card)),
									originPile = cards.slice().removeArray(hs);
								//将手牌中有变动的和牌堆顶的牌送入处理区
								if (puts.length) {
									await player.lose(puts, ui.ordering).set("getlx", false);
								}
								await game.cardsGotoOrdering(originPile);
								//手牌部分
								if (gain.length) {
									await player.gain(gain, "draw");
									//调整手牌顺序
									player.getCards("h").forEach(i => i.goto(ui.special));
									player.directgain(moved[1].slice().reverse(), false);
								}
								//牌堆部分
								await game.cardsGotoPile(moved[0].slice().reverse(), ["insert_card", true]);
								//知情牌
								game.addCardKnower(moved[0], player);
							});
					}
				}
				if (!game.hasPlayer(current => current != player)) {
					return;
				}
				result = await player
					.chooseTarget(`星阵：选择一名其他角色，令其观看牌堆顶${get.cnNumber(num)}张牌或你的手牌`, true)
					.set("filterTarget", (_, player, target) => target != player)
					.set("ai", target => {
						const { player } = get.event();
						return get.effect(target, { name: "sha" }, player, player);
					})
					.forResult();
				if (result?.bool && result.targets?.length) {
					const [target] = result.targets;
					if (!player.countCards("h")) {
						result = { control: "牌堆顶" };
					} else {
						result = await target
							.chooseControl(["牌堆顶", "手牌区"])
							.set("prompt", `选择展示牌堆顶${get.cnNumber(num)}张牌或${get.translation(player)}的手牌`)
							.set("prompt2", `${get.translation(player)}可对你使用展示牌中的【杀】`)
							.set("ai", (event, player) => {
								const { source, num } = get.event();
								const hs = source.countCards("h");
								if (source.mayHaveSha(player, "use", null, "count") > num) {
									return "牌堆顶";
								} else if (hs > num) {
									return "牌堆顶";
								}
								return "手牌区";
							})
							.set("source", player)
							.set("num", num)
							.forResult();
					}
					if (result?.control && result.control != "cancel2") {
						let showCards,
							str = `${get.translation(target)}因【星阵】展示`;
						if (result.control == "牌堆顶") {
							game.log(target, `选择展示牌堆顶的${get.cnNumber(num)}张牌`);
							showCards = get.cards(num, true);
							str += `牌堆顶的${get.cnNumber(num)}牌`;
						} else {
							game.log(target, "选择展示牌", player, "的手牌");
							showCards = player.getCards("h");
							str += `${get.translation(player)}的手牌`;
						}
						await target.showCards(showCards, str);
						if (showCards.some(card => get.name(card) == "sha")) {
							let sha = showCards.filter(card => get.name(card) == "sha");
							while (sha.length) {
								let card = sha.shift();
								if (player.canUse(card, target, false, false)) {
									await player.useCard(card, target, false);
								}
							}
						}
					}
				}
			},
			ai: {
				order(item, player) {
					if (player.countCards("hs", card => get.tag(card, "draw"))) {
						return 1;
					}
					return 20;
				},
				result: {
					player(player) {
						if (!game.hasPlayer(current => current != player && get.effect(current, { name: "sha" }, player, player) > 0)) {
							return 0;
						}
						return 1;
					},
				},
			},
		},

		//神姜维二版 --by XiaZhiliao
		//+体力上限|雷伤|三窟
		oldx_juejin: {
			audio: "mbshenpei",
			persevereSkill: true,
			xiandingji: true,
			onremove: true,
			enable: "phaseUse",
			trigger: { player: "dying" },
			getNum(event, player) {
				let dying = game.getAllGlobalHistory("everything", evt => {
						if (evt.name != "dying" || evt.player != player) {
							return false;
						}
						return evt != event;
					}).length,
					dead = game.getAllGlobalHistory("everything", evt => {
						if (evt.name != "die" || evt.player != player) {
							return false;
						}
						return evt.getParent().name == "dying" && evt.getParent().player == player;
					}).length;
				return dying - dead;
			},
			direct: true,
			async content(event, trigger, player) {
				const num = Math.min(Math.max(get.info(event.name).getNum(trigger, player), 1), 4),
					check = !player.hasStorage(event.name, true);
				const list = ["回复X点体力", "摸X张牌", "体力上限+X", "对一名其他角色造成X点雷电伤害"].map((str, i) => {
					str = str.replaceAll("X", String(num));
					return [i, str];
				});
				let result = await player
					.chooseButton([1, num], [`###${get.prompt(event.name)}###执行${num == 1 ? "一" : `一至${get.cnNumber(num)}`}项`, [list, "textbutton"]])
					.set("ai", ({ link }) => {
						const { player, num, check } = get.event();
						if (check && player.maxHp > 1) {
							return 0;
						}
						if (link == 0) {
							if (get.recoverEffect(player, player, player) > 0) {
								if (player.canSave(player) && player.countCards("hs", card => get.tag(card, "save")) > -player.hp) {
									return get.recoverEffect(player, player, player) * num;
								}
								return 114514;
							}
							return 0;
						} else if (link == 1) {
							return get.effect(player, { name: "draw" }, player, player) * num;
						} else if (link == 2) {
							if (!check) {
								return 1919810;
							}
							return num;
						}
						let currents = game
							.filterPlayer(current => current != player)
							.map(current => get.damageEffect(current, player, player, "thunder"))
							.filter(i => i >= 0)
							.slice(0, num)
							.reduce((sum, num) => sum + num, 0);
						return currents;
					})
					.set("num", num)
					.set("check", check)
					.forResult();
				if (result?.bool && result.links?.length) {
					player.awakenSkill(event.name);
					await player.logSkill(`${event.name}_animate`);
					player.setStorage(event.name, true, true);
					if (result.links.includes(2)) {
						await player.gainMaxHp(num);
					}
					if (result.links.includes(0)) {
						await player.recover(num);
					}
					if (result.links.includes(1)) {
						await player.draw(num);
					}
					if (result.links.includes(3) && game.hasPlayer(current => current != player)) {
						result = await player
							.chooseTarget(`绝烬：选择一名其他角色对其造成${num}点雷电伤害`, true)
							.set("ai", target => {
								const { player } = get.event();
								return get.damageEffect(target, player, player, "thunder");
							})
							.forResult();
						if (result?.bool && result.targets?.length) {
							await result.targets[0].damage(num, "thunder");
						}
					}
					if (player.isIn()) {
						const next = game.createEvent("old_huitian_check", null, event);
						event.next.remove(next);
						next.player = player;
						next._trigger = trigger;
						next.setContent(get.info(event.name).contentx);
						if (player.isDying()) {
							const dyingEvent = event.getParent(evt => evt.name == "dying" && evt.player == player, true);
							if (dyingEvent?.after) {
								dyingEvent.after.push(next);
								return;
							}
						}
						event.next.push(next);
						await next;
					}
				} else if (trigger?.name == "dying" && check) {
					await player.logSkill(event.name);
					await player.loseMaxHp();
					await player.recoverTo(1);
				}
			},
			async contentx(event, trigger, player) {
				const result = await player
					.chooseBool(get.prompt("old_huitian"))
					.set("ai", (event, player) => {
						if (!player.hasSkill("old_huitian", null, false, false)) {
							return true;
						} else if (_status.currentPhase && get.attitude(player, _status.currentPhase) < 0) {
							return true;
						}
						return get.info("old_huitian_die").filter({}, player);
					})
					.forResult();
				if (result?.bool) {
					await player.useSkill("old_huitian");
					let evt = _status.event.getParent("phaseUse");
					if (evt && evt.name == "phaseUse") {
						evt.skipped = true;
					}
					evt = event.getParent("phase", true);
					if (evt) {
						if (_status.currentPhase) {
							game.log(_status.currentPhase, "结束了回合");
						}
						evt.num = evt.phaseList.length;
						evt.goto(11);
					}
				}
			},
			subSkill: {
				animate: {
					charlotte: true,
					skillAnimation: true,
					animationColor: "orange",
				},
			},
			ai: {
				order(item, player) {
					const event = get.event();
					player = player || event.player;
					if (!player.hasStorage("oldx_juejin", true)) {
						return 0;
					}
					let num = get.info("oldx_juejin").getNum(event, player);
					if (num > 3) {
						return 114514;
					}
					return 0;
				},
				result: {
					player(player) {
						if (!player.hasStorage("oldx_juejin", true)) {
							return 0;
						}
						return 1;
					},
				},
			},
		},
		//无限傲才
		oldx_xingzhen: {
			audio: "mbxingzhen",
			hiddenCard(player, name) {
				const type = get.type2(name);
				if (!["basic", "trick"].includes(type)) {
					return false;
				}
				if (type == "basic" && _status.currentPhase != player) {
					return true;
				} else if (type == "trick" && _status.currentPhase == player) {
					return true;
				}
			},
			clickable(player) {
				if (player.isUnderControl(true)) {
					const cards = lib.skill.oldx_xingzhen.getCards(player);
					function createDialogWithControl(result) {
						const dialog = ui.create.dialog("星阵", "peaceDialog");
						result.length > 0 ? dialog.add(result, true) : dialog.addText("牌堆顶无牌");
						const control = ui.create.control("确定", () => dialog.close());
						dialog._close = dialog.close;
						dialog.hide = dialog.close = function (...args) {
							control.close();
							return dialog._close(...args);
						};
						if (_status.oldx_xingzhen_clickable) {
							_status.oldx_xingzhen_clickable.close();
						}
						_status.oldx_xingzhen_clickable = dialog;
						dialog.open();
					}
					if (cards instanceof Promise) {
						cards.then(([ok, result]) => createDialogWithControl(result));
					} else {
						createDialogWithControl(cards);
					}
				}
			},
			getCards(player) {
				let cards = [];
				if (game.online) {
					return game.requestSkillData("oldx_xingzhen", "getTopCards", 10000);
				} else {
					if (ui.cardPile.hasChildNodes !== false) {
						cards = Array.from(ui.cardPile.childNodes).slice(0, 7);
					}
				}
				game.addCardKnower(cards, player);
				return cards;
			},
			sync: {
				getTopCards(client) {
					if (ui.cardPile.hasChildNodes !== false) {
						let cards = Array.from(ui.cardPile.childNodes).slice(0, 7);
						game.addCardKnower(cards, player);
						return cards;
					}
					return [];
				},
			},
			mark: true,
			marktext: "阵",
			intro: {
				markcount(storage, player) {
					return 7;
				},
				mark(dialog, storage, player, event, skill) {
					const intronode = ui.create.div(".menubutton.pointerdiv", "点击发动", function () {
						if (!this.classList.contains("disabled")) {
							this.classList.add("disabled");
							this.style.opacity = 0.5;
							lib.skill[skill].clickable(player);
						}
					});
					if (!_status.gameStarted || !player.isUnderControl(true)) {
						intronode.classList.add("disabled");
						intronode.style.opacity = 0.5;
					}
					dialog.add(intronode);
				},
			},
			group: "oldx_xingzhen_aocai",
			subSkill: {
				aocai: {
					audio: "mbxingzhen",
					mod: {
						cardEnabled2(card, player) {
							if (card?.hasGaintag?.("oldx_xingzhen")) {
								let type = get.type2(card);
								if (type == "basic" && _status.currentPhase == player) {
									return false;
								} else if (type == "trick" && _status.currentPhase != player) {
									return false;
								} else if (type == "equip") {
									return false;
								}
							}
						},
						aiOrder(player, card, num) {
							if (card?.hasGaintag?.("oldx_xingzhen")) {
								return num + 0.1;
							}
						},
					},
					onChooseToUse(event) {
						if (game.online) {
							return;
						}
						const player = event.player;
						let cards = player.getCards("s", card => card.hasGaintag("oldx_xingzhen"));
						if (cards.length) {
							game.deleteFakeCards(cards);
						}
						if (ui.cardPile.hasChildNodes !== false) {
							cards = Array.from(ui.cardPile.childNodes).slice(0, 7);
							player.directgains(game.createFakeCards(cards), null, "oldx_xingzhen");
						}
					},
					onChooseToRespond(event) {
						if (game.online) {
							return;
						}
						const player = event.player;
						let cards = player.getCards("s", card => card.hasGaintag("oldx_xingzhen"));
						if (cards.length) {
							game.deleteFakeCards(cards);
						}
						if (ui.cardPile.hasChildNodes !== false) {
							cards = Array.from(ui.cardPile.childNodes).slice(0, 7);
							player.directgains(game.createFakeCards(cards), null, "oldx_xingzhen");
						}
					},
					trigger: {
						player: ["useCardBefore", "respondBefore", "chooseToUseAfter", "chooseToRespondAfter"],
					},
					filter(event, player) {
						if (["useCard", "respond"].includes(event.name)) {
							const pile = Array.from(ui.cardPile.childNodes).slice(0, 7);
							return event.cards?.some(card => pile.some(cardx => cardx.cardid == card._cardid));
						}
						return true;
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						if (["useCard", "respond"].includes(trigger.name)) {
							if (!trigger.skill) {
								trigger.skill = "oldx_xingzhen";
							} else {
								await player.logSkill("oldx_xingzhen");
							}
							const cards = await get.info("oldx_xingzhen").getCards(player);
							for (let i = 0; i < trigger.cards.length; i++) {
								const card = trigger.cards[i];
								const cardx = cards.find(cardx => cardx.cardid == card._cardid);
								if (cardx) {
									trigger.cards[i] = cardx;
									trigger.card.cards[i] = cardx;
								}
							}
						}
						let cards = player.getCards("s", card => card.hasGaintag("oldx_xingzhen"));
						if (cards.length) {
							game.deleteFakeCards(cards);
						}
					},
				},
			},
		},

		//移动版
		//十常侍
		old_mbdanggu: {
			trigger: {
				player: "enterGame",
				global: "phaseBefore",
			},
			filter(event, player) {
				return event.name != "phase" || game.phaseNumber == 0;
			},
			derivation: ["old_mbdanggu_faq", "old_mbdanggu_faq2", "scstaoluan", "old_scschiyan", "scszimou", "scspicai", "old_scsyaozhuo", "old_scsxiaolu", "scskuiji", "scschihe", "scsniqu", "scsanruo"],
			forced: true,
			unique: true,
			onremove(player) {
				delete player.storage.old_mbdanggu;
				delete player.storage.old_mbdanggu_current;
				if (lib.skill.old_mbdanggu.isSingleShichangshi(player)) {
					game.broadcastAll(function (player) {
						player.name1 = player.name;
						player.skin.name = player.name;
						player.smoothAvatar(false);
						player.node.avatar.setBackground(player.name, "character");
						player.node.name.innerHTML = get.slimName(player.name);
						delete player.name2;
						delete player.skin.name2;
						player.classList.remove("fullskin2");
						player.node.avatar2.classList.add("hidden");
						player.node.name2.innerHTML = "";
						if (player == game.me && ui.fakeme) {
							ui.fakeme.style.backgroundImage = player.node.avatar.style.backgroundImage;
						}
					}, player);
				}
			},
			changshi: [
				["scs_zhangrang", "scstaoluan"],
				["old_scs_zhaozhong", "old_scschiyan"],
				["scs_sunzhang", "scszimou"],
				["scs_bilan", "scspicai"],
				["old_scs_xiayun", "old_scsyaozhuo"],
				["old_scs_hankui", "old_scsxiaolu"],
				["scs_lisong", "scskuiji"],
				["scs_duangui", "scschihe"],
				["scs_guosheng", "scsniqu"],
				["old_scs_gaowang", "scsanruo"],
			],
			conflictMap(player) {
				if (!_status.oldChangshiMap) {
					_status.oldChangshiMap = {
						scs_zhangrang: [],
						old_scs_zhaozhong: [],
						scs_sunzhang: [],
						scs_bilan: ["old_scs_hankui"],
						old_scs_xiayun: [],
						old_scs_hankui: ["scs_bilan"],
						scs_lisong: [],
						scs_duangui: ["scs_guosheng"],
						scs_guosheng: ["scs_duangui"],
						old_scs_gaowang: [],
					};
					if (!get.isLuckyStar(player)) {
						var list = lib.skill.old_mbdanggu.changshi.map(i => i[0]);
						for (var i of list) {
							var select = list.filter(scs => scs != i && !_status.oldChangshiMap[i].includes(i));
							_status.oldChangshiMap[i].addArray(select.randomGets(get.rand(0, select.length)));
						}
					}
				}
				return _status.oldChangshiMap;
			},
			async content(event, trigger, player) {
				const list = lib.skill.old_mbdanggu.changshi.map(i => i[0]);
				player.markAuto("old_mbdanggu", list);
				game.broadcastAll(
					function (player, list) {
						const cards = [];
						for (let i = 0; i < list.length; i++) {
							const cardname = "huashen_card_" + list[i];
							lib.card[cardname] = {
								fullimage: true,
								image: "character:" + list[i],
							};
							lib.translate[cardname] = get.rawName2(list[i]);
							cards.push(game.createCard(cardname, "", ""));
						}
						player.$draw(cards, "nobroadcast");
					},
					player,
					list
				);
				const next = game.createEvent("mbdanggu_clique");
				next.player = player;
				next.setContent(lib.skill.old_mbdanggu.contentx);
				await next;
			},
			async contentx(event, trigger, player) {
				let list = player.getStorage("old_mbdanggu").slice();
				const first = list.randomRemove();
				const others = list.randomGets(4);
				let result;
				if (others.length == 1) {
					result = { bool: true, links: others };
				} else {
					const map = {
							scs_bilan: "old_scs_hankui",
							old_scs_hankui: "scs_bilan",
							scs_duangui: "scs_guosheng",
							scs_guosheng: "scs_duangui",
						},
						map2 = lib.skill.old_mbdanggu.conflictMap(player);
					const conflictList = others.filter(changshi => {
						if (map[first] && others.some(changshi2 => map[first] == changshi2)) {
							return map[first] == changshi;
						} else {
							return map2[first].includes(changshi);
						}
					});
					list = others.slice();
					if (conflictList.length) {
						const conflict = conflictList.randomGet();
						list.remove(conflict);
						game.broadcastAll(
							function (changshi, player) {
								if (lib.config.background_speak) {
									if (player.isUnderControl(true)) {
										game.playAudio("skill", changshi.replace(/^old_/, "") + "_enter");
									}
								}
							},
							conflict,
							player
						);
					}
					result = await player
						.chooseButton(["党锢：请选择结党对象", [[first], "character"], '<div class="text center">可选常侍</div>', [others, "character"]], true)
						.set("filterButton", button => {
							return _status.event.canChoose.includes(button.link);
						})
						.set("canChoose", list)
						.set("ai", button => Math.random() * 10)
						.forResult();
				}
				if (result?.bool) {
					const chosen = result.links[0];
					const skills = [];
					list = lib.skill.old_mbdanggu.changshi;
					const changshis = [first, chosen];
					player.unmarkAuto("old_mbdanggu", changshis);
					player.storage.old_mbdanggu_current = changshis;
					player.markSkill("old_mbdanggu_current");
					for (const changshi of changshis) {
						for (const cs of list) {
							if (changshi == cs[0]) {
								skills.push(cs[1]);
							}
						}
					}
					if (lib.skill.old_mbdanggu.isSingleShichangshi(player)) {
						game.broadcastAll(
							function (player, first, chosen) {
								player.name1 = first;
								player.node.avatar.setBackground(first, "character");
								player.node.name.innerHTML = get.slimName(first);
								player.name2 = chosen;
								player.skin.name = first;
								player.skin.name2 = chosen;
								player.classList.add("fullskin2");
								player.node.avatar2.classList.remove("hidden");
								player.node.avatar2.setBackground(chosen, "character");
								player.node.name2.innerHTML = get.slimName(chosen);
								if (player == game.me && ui.fakeme) {
									ui.fakeme.style.backgroundImage = player.node.avatar.style.backgroundImage;
								}
							},
							player,
							first,
							chosen
						);
					}
					game.log(player, "选择了常侍", "#y" + get.translation(changshis));
					if (skills.length) {
						player.addAdditionalSkill("old_mbdanggu", skills);
						let str = "";
						for (const i of skills) {
							str += "【" + get.translation(i) + "】、";
							player.popup(i);
						}
						str = str.slice(0, -1);
						game.log(player, "获得了技能", "#g" + str);
					}
				}
			},
			isSingleShichangshi(player) {
				var map = lib.skill.old_mbdanggu.conflictMap(player);
				return ["shichangshi", "old_shichangshi"].includes(player.name) && ((map[player.name1] && map[player.name2]) || (map[player.name1] && !player.name2) || (!player.name1 && !player.name2) || (player.name == player.name1 && !player.name2));
			},
			mod: {
				aiValue(player, card, num) {
					if (["shan", "tao", "wuxie", "caochuan"].includes(card.name)) {
						return num / 10;
					}
				},
				aiUseful() {
					return lib.skill.old_mbdanggu.mod.aiValue.apply(this, arguments);
				},
			},
			ai: {
				combo: "old_mbmowang",
				nokeep: true,
			},
			intro: {
				mark(dialog, storage, player) {
					dialog.addText("剩余常侍");
					dialog.addSmall([storage, "character"]);
					if (player.storage.old_mbdanggu_current && player.isIn()) {
						dialog.addText("当前常侍");
						dialog.addSmall([player.storage.old_mbdanggu_current, "character"]);
					}
				},
			},
		},
		old_mbmowang: {
			audio: "mbmowang",
			trigger: {
				player: ["dieBefore", "rest", "dieAfter"],
			},
			filter(event, player, name) {
				if (name == "rest") {
					return true;
				}
				if (name == "dieAfter") {
					return event.reserveOut;
				}
				return event.getParent().name != "giveup" && player.maxHp > 0;
			},
			derivation: "old_mbmowang_faq",
			forced: true,
			forceDie: true,
			forceOut: true,
			direct: true,
			priority: 15,
			group: ["old_mbmowang_die", "old_mbmowang_return"],
			async content(event, trigger, player) {
				if (event.triggername == "rest") {
					game.broadcastAll(
						function (player, list) {
							if (list.includes(player.name1) || ["shichangshi", "old_shichangshi"].includes(player.name1)) {
								const name = player.name1.replace(/^old_/, "");
								player.smoothAvatar(false);
								player.skin.name = name + "_dead";
								player.node.avatar.setBackground(name + "_dead", "character");
							}
							if (list.includes(player.name2) || ["shichangshi", "old_shichangshi"].includes(player.name2)) {
								const name = player.name2.replace(/^old_/, "");
								player.smoothAvatar(true);
								player.skin.name2 = name + "_dead";
								player.node.avatar2.setBackground(name + "_dead", "character");
							}
						},
						player,
						lib.skill.old_mbdanggu.changshi.map(i => i[0])
					);
				} else if (event.triggername == "dieAfter") {
					if (player.getStorage("old_mbdanggu").length) {
						game.broadcastAll(function () {
							if (lib.config.background_speak) {
								game.playAudio("die", "shichangshiRest");
							}
						});
						await player.rest({ type: "round", count: 1 });
					}
				} else {
					if (player.isRest()) {
						trigger.cancel();
					} else {
						if (player.getStorage("old_mbdanggu").length) {
							player.logSkill("old_mbmowang");
							trigger.excludeMark.add("old_mbdanggu");
							trigger.noDieAudio = true;
							trigger.reserveOut = true;
						} else {
							game.broadcastAll(function (player) {
								const name = player.name.replace(/^old_/, "");
								player.name1 = player.name;
								player.skin.name = name + "_dead";
								player.smoothAvatar(false);
								player.node.avatar.setBackground(name + "_dead", "character");
								player.node.name.innerHTML = get.slimName(player.name);
								delete player.name2;
								delete player.skin.name2;
								player.classList.remove("fullskin2");
								player.node.avatar2.classList.add("hidden");
								player.node.name2.innerHTML = "";
								if (player == game.me && ui.fakeme) {
									ui.fakeme.style.backgroundImage = player.node.avatar.style.backgroundImage;
								}
							}, player);
						}
					}
				}
			},
			ai: {
				combo: "old_mbdanggu",
				neg: true,
			},
			subSkill: {
				die: {
					audio: "mbmowang",
					trigger: { player: "phaseAfter" },
					forced: true,
					async content(event, trigger, player) {
						if (lib.skill.old_mbdanggu.isSingleShichangshi(player)) {
							if (!player.getStorage("old_mbdanggu").length) {
								game.broadcastAll(function (player) {
									const name = player.name.replace(/^old_/, "");
									player.name1 = player.name;
									player.skin.name = name + "_dead";
									player.smoothAvatar(false);
									player.node.avatar.setBackground(name + "_dead", "character");
									player.node.name.innerHTML = get.slimName(player.name);
									delete player.name2;
									delete player.skin.name2;
									player.classList.remove("fullskin2");
									player.node.avatar2.classList.add("hidden");
									player.node.name2.innerHTML = "";
									if (player == game.me && ui.fakeme) {
										ui.fakeme.style.backgroundImage = player.node.avatar.style.backgroundImage;
									}
								}, player);
							}
						}
						if (!player.getStorage("old_mbdanggu").length) {
							await game.delay();
						}
						await player.die();
					},
				},
				return: {
					trigger: { player: "restEnd" },
					forced: true,
					charlotte: true,
					silent: true,
					forceDie: true,
					forceOut: true,
					filter(event, player) {
						return event.player == player && player.hasSkill("old_mbdanggu", null, null, false);
					},
					async content(event, trigger, player) {
						game.broadcastAll(function (player) {
							if (["shichangshi", "old_shichangshi"].includes(player.name1)) {
								player.smoothAvatar(false);
								player.node.avatar.setBackground(player.name1, "character");
								if (!lib.skill.old_mbdanggu.isSingleShichangshi(player)) {
									player.skin.name = player.name1;
								}
							}
							if (["shichangshi", "old_shichangshi"].includes(player.name2)) {
								player.smoothAvatar(true);
								player.node.avatar2.setBackground(player.name2, "character");
								if (!lib.skill.old_mbdanggu.isSingleShichangshi(player)) {
									player.skin.name2 = player.name2;
								}
							}
						}, player);
						delete player.storage.old_mbdanggu_current;
						player.markSkill("old_mbdanggu_current");
						if (lib.skill.old_mbdanggu.isSingleShichangshi(player)) {
							game.broadcastAll(function (player) {
								player.name1 = player.name;
								player.skin.name = player.name;
								player.smoothAvatar(false);
								player.node.avatar.setBackground(player.name, "character");
								player.node.name.innerHTML = get.slimName(player.name);
								delete player.name2;
								delete player.skin.name2;
								player.classList.remove("fullskin2");
								player.node.avatar2.classList.add("hidden");
								player.node.name2.innerHTML = "";
								if (player == game.me && ui.fakeme) {
									ui.fakeme.style.backgroundImage = player.node.avatar.style.backgroundImage;
								}
							}, player);
						}
						const next = game.createEvent("mbdanggu_clique");
						next.player = player;
						next.setContent(lib.skill.old_mbdanggu.contentx);
						await next;
						await player.draw(2);
					},
				},
			},
		},
		//赵忠
		old_scschiyan: {
			audio: "scschiyan",
			trigger: { player: "useCardToPlayered" },
			direct: true,
			filter(event, player) {
				return event.card.name == "sha" && event.target.hp > 0 && event.target.countCards("he") > 0;
			},
			async content(event, trigger, player) {
				var next = player.choosePlayerCard(trigger.target, "he", [1, 2], get.prompt("old_scschiyan", trigger.target));
				next.set("ai", function (button) {
					if (!_status.event.goon) {
						return 0;
					}
					var val = get.value(button.link);
					if (button.link == _status.event.target.getEquip(2)) {
						return 2 * (val + 3);
					}
					return val;
				});
				next.set("goon", get.attitude(player, trigger.target) <= 0);
				next.set("forceAuto", true);
				const result = await next.forResult();
				if (result.bool) {
					var target = trigger.target;
					player.logSkill("old_scschiyan", target);
					target.addSkill("old_scschiyan_get");
					const nextx = target.addToExpansion("giveAuto", result.cards, target);
					nextx.gaintag.add("old_scschiyan_get");
					await nextx;
				}
			},
			ai: {
				unequip_ai: true,
				directHit_ai: true,
				skillTagFilter(player, tag, arg) {
					if (get.attitude(player, arg.target) > 0) {
						return false;
					}
					if (tag == "directHit_ai") {
						return arg.target.hp >= Math.max(1, arg.target.countCards("h") - 1);
					}
					if (arg && arg.name == "sha" && arg.target.getEquip(2)) {
						return true;
					}
					return false;
				},
			},
			group: "old_scschiyan_damage",
			subSkill: {
				get: {
					trigger: { global: "phaseEnd" },
					forced: true,
					popup: false,
					charlotte: true,
					filter(event, player) {
						return player.getExpansions("old_scschiyan_get").length > 0;
					},
					async content(event, trigger, player) {
						var cards = player.getExpansions("old_scschiyan_get");
						await player.gain(cards, "draw");
						game.log(player, "收回了" + get.cnNumber(cards.length) + "张“鸱咽”牌");
						player.removeSkill("old_scschiyan_get");
					},
					intro: {
						markcount: "expansion",
						mark(dialog, storage, player) {
							var cards = player.getExpansions("old_scschiyan_get");
							if (player.isUnderControl(true)) {
								dialog.addAuto(cards);
							} else {
								return "共有" + get.cnNumber(cards.length) + "张牌";
							}
						},
					},
				},
				damage: {
					audio: "scschiyan",
					trigger: { source: "damageBegin1" },
					forced: true,
					locked: false,
					logTarget: "player",
					filter(event, player) {
						var target = event.player;
						return event.getParent().name == "sha" && player.countCards("h") >= target.countCards("h") && player.countCards("e") >= target.countCards("e");
					},
					async content(event, trigger, player) {
						trigger.num++;
					},
				},
			},
		},
		//夏恽
		old_scsyaozhuo: {
			audio: "scsyaozhuo",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				return game.hasPlayer(function (current) {
					return player.canCompare(current);
				});
			},
			filterTarget(card, player, current) {
				return player.canCompare(current);
			},
			async content(event, trigger, player) {
				const target = event.target;
				const result = await player.chooseToCompare(target).forResult();
				if (result.bool) {
					target.skip("phaseDraw");
					target.addTempSkill("old_scsyaozhuo_skip", { player: "phaseDrawSkipped" });
				} else {
					await player.chooseToDiscard(1, true, "he");
				}
			},
			subSkill: {
				skip: {
					mark: true,
					intro: { content: "跳过下一个摸牌阶段" },
				},
			},
			ai: {
				order: 1,
				result: {
					target(player, target) {
						if (target.skipList.includes("phaseDraw") || target.hasSkill("pingkou")) {
							return 0;
						}
						var hs = player.getCards("h").sort(function (a, b) {
							return b.number - a.number;
						});
						var ts = target.getCards("h").sort(function (a, b) {
							return b.number - a.number;
						});
						if (!hs.length || !ts.length) {
							return 0;
						}
						if (hs[0].number > ts[0].number - 2 && hs[0].number > 5) {
							return -1;
						}
						return 0;
					},
				},
			},
		},
		//韩悝
		old_scsxiaolu: {
			audio: "scsxiaolu",
			enable: "phaseUse",
			usable: 1,
			async content(event, trigger, player) {
				await player.draw(2);
				var num = player.countCards("h");
				if (!num) {
					return;
				}
				if (num < 2) {
					await player.chooseToDiscard(2, true, "h");
					return;
				}
				const result = await player
					.chooseControl()
					.set("choiceList", ["将两张手牌交给一名其他角色", "弃置两张手牌"])
					.set("ai", function () {
						if (
							game.hasPlayer(function (current) {
								return current != player && get.attitude(player, current) > 0;
							})
						) {
							return 0;
						}
						return 1;
					})
					.forResult();
				if (result.index == 0) {
					const result2 = await player
						.chooseCardTarget({
							position: "h",
							filterCard: true,
							selectCard: 2,
							filterTarget(card, player, target) {
								return player != target;
							},
							ai1(card) {
								return get.unuseful(card);
							},
							ai2(target) {
								var att = get.attitude(_status.event.player, target);
								if (target.hasSkillTag("nogain")) {
									att /= 10;
								}
								if (target.hasJudge("lebu")) {
									att /= 5;
								}
								return att;
							},
							prompt: "选择两张手牌，交给一名其他角色",
							forced: true,
						})
						.forResult();
					if (result2.bool) {
						var target = result2.targets[0];
						await player.give(result2.cards, target);
					}
				} else {
					await player.chooseToDiscard(2, true, "h");
				}
			},
			ai: {
				order: 9,
				result: { player: 2 },
			},
		},

		//手杀笮融
		old_mbfutu: {
			audio: "mbfutu",
			logAudio: (event, player, name, target, costResult) => {
				if (costResult.cost_data.length > 1) {
					return ["mbfutu5.mp3", "mbfutu6.mp3"];
				}
				return (costResult.cost_data.includes("black") ? [1, 2] : [3, 4]).map(i => `mbfutu${i}.mp3`);
			},
			trigger: {
				global: "phaseEnd",
			},
			filter(event, player) {
				return ["damage", "recover"].some(name => get.info("old_mbfutu")?.isMax(player, name));
			},
			isMax(player, name) {
				let count = current => {
					let history = _status.globalHistory?.[_status.globalHistory.length - 1]?.everything,
						count = 0;
					if (!history?.length) {
						return count;
					}
					for (let evt of history) {
						if (evt._cancelled || evt.name != name) {
							continue;
						}
						if (evt?.source != current || typeof evt.num != "number") {
							continue;
						}
						count += evt.num;
					}
					return count;
				};
				return !game.hasPlayer(current => count(current) > count(player));
			},
			marktext: "业",
			intro: {
				name: "业",
				name2: "业",
				content: "expansion",
				markcount: "expansion",
			},
			async cost(event, trigger, player) {
				let list = ["damage", "recover"].filter(name => get.info(event.skill)?.isMax(player, name)),
					map = {
						damage: "black",
						recover: "red",
					};
				list = list.map(i => map[i]);
				event.result = {
					bool: true,
					cost_data: list,
				};
			},
			async content(event, trigger, player) {
				const colors = event.cost_data,
					cards = [];
				for (let color of colors) {
					const card = get.cardPile2(card => get.color(card) == color);
					if (card) {
						cards.push(card);
					}
				}
				if (cards?.length) {
					const next = player.addToExpansion(cards, "gain2");
					next.gaintag.add(event.name);
					await next;
				}
			},
			group: "old_mbfutu_defend",
			subSkill: {
				defend: {
					trigger: {
						player: "damageBegin3",
					},
					audio: "mbfutu",
					logAudio: () => [7, 8].map(i => `mbfutu${i}.mp3`),
					filter(event, player) {
						return player.hasExpansions("old_mbfutu");
					},
					async cost(event, trigger, player) {
						const { bool, links } = await player
							.chooseButton([`###${get.prompt("old_mbfutu")}###弃置一张业并防止此伤害`, player.getExpansions("old_mbfutu")])
							.set("eff", get.damageEffect(player, trigger.source, player))
							.set("ai", button => {
								const { player, eff } = get.event();
								if (eff >= 0) {
									return 0;
								}
								return player.getExpansions("old_mbfutu")?.filter(card => {
									return get.color(card) == get.color(button.link);
								})?.length;
							})
							.forResult();
						event.result = {
							bool: bool,
							cards: links,
						};
					},
					async content(event, trigger, player) {
						await player.loseToDiscardpile(event.cards);
						trigger.cancel();
					},
				},
			},
		},
		old_mbjingtu: {
			audio: "mbjingtu",
			enable: "phaseUse",
			limited: true,
			skillAnimation: true,
			animationColor: "gray",
			filter(event, player) {
				return player.countExpansions("old_mbfutu") > 0;
			},
			chooseButton: {
				dialog(event, player) {
					const list = [
						["red", "获得所有黑色“业”，然后对一名角色造成等量伤害"],
						["black", "获得所有红色“业”，然后令一名角色增加等量点体力上限并回复等量体力"],
						["all", "背水！同时执行两项"],
					];
					return ui.create.dialog("净土：选择一项", [list, "textbutton"], "hidden");
				},
				filter(button) {
					const player = get.player(),
						{ link } = button,
						count = color => player.countCards("x", card => card.hasGaintag("old_mbfutu") && get.color(card) != color);
					if (link != "all") {
						return count(link) > 0;
					}
					return count("red") > 0 && count("red") == count("black");
				},
				check(button) {
					switch (button.link) {
						case "black":
							return 5;
						case "red":
							return 10;
						case "all":
							return 15;
					}
				},
				backup(links, player) {
					return {
						audio: "mbjingtu",
						logAudio: (event, player) => {
							const choice = get.info("old_mbjingtu_backup")?.choice;
							switch (choice) {
								case "red":
									return ["mbjingtu1.mp3", "mbjingtu2.mp3"];
								case "black":
									return ["mbjingtu3.mp3", "mbjingtu4.mp3"];
								default:
									return ["mbjingtu5.mp3", "mbjingtu6.mp3"];
							}
						},
						choice: links[0],
						skillAnimation: true,
						animationColor: "gray",
						async content(event, trigger, player) {
							player.awakenSkill("old_mbjingtu");
							const choice = get.info(event.name)?.choice;
							const cards = player.getCards("x", card => card.hasGaintag("old_mbfutu") && get.color(card) != choice);
							if (!cards?.length) {
								return;
							}
							await player.gain(cards, "gain2");
							player.changeSkin({ characterName: "old_mb_zerong" }, `mb_zerong_${choice == "all" ? choice : choice == "red" ? "black" : "red"}`);
							const count = color => cards?.filter(card => get.color(card) == color)?.length,
								black = count("black"),
								red = count("red");
							if (choice != "black" && black > 0) {
								const result = await player
									.chooseTarget(`净土：对一名角色造成${black}点伤害`, true)
									.set("ai", target => {
										const player = get.player();
										return get.damageEffect(target, player, player);
									})
									.forResult();
								if (result.bool) {
									const target = result.targets[0];
									player.line(target, "green");
									await target.damage(player, black);
								}
							}
							if (choice != "red" && red > 0) {
								const result = await player
									.chooseTarget(`净土：令一名角色增加${red}点体力上限并恢复${red}点体力`, true)
									.set("ai", target => {
										const player = get.player();
										return get.recoverEffect(target, player, player);
									})
									.forResult();
								if (result.bool) {
									const target = result.targets[0];
									player.line(target, "green");
									await target.gainMaxHp(red);
									await target.recover(player, red);
								}
							}
							await player.changeSkills(["old_mbfozong"], ["old_mbfutu"]);
							const colors = cards
								.slice(0)
								.map(i => get.color(i))
								.toUniqued();
							player.markAuto("old_mbfozong", colors);
						},
					};
				},
				prompt(links, player) {
					const map = {
						red: "获得所有黑色“业”，然后对一名角色造成等量伤害",
						black: "获得所有红色“业”，然后令一名角色增加等量点体力上限并回复等量体力",
						all: "获得所有“业”，然后依次执行：1.对一名角色造成黑色“业”数点伤害；2.令一名角色增加红色“业”数点体力上限并回复等量体力",
					};
					return map[links[0]];
				},
			},
			derivation: "old_mbfozong",
			ai: {
				combo: "old_mbfutu",
				order: 3,
				result: {
					player(player) {
						const count = color => player.countCards("x", card => card.hasGaintag("old_mbfutu") && get.color(card) == color);
						if (count("red") > 1 && count("red") == count("black")) {
							return 1;
						}
						if (player.hp < 2 && count("red") > 1) {
							return 1;
						}
						return 0;
					},
				},
			},
			subSkill: {
				backup: {},
			},
		},
		old_mbjiebian: {
			audio: "mbjiebian",
			trigger: {
				global: "phaseUseEnd",
			},
			filter(event, player) {
				if (
					game.hasPlayer2(
						current =>
							current.getHistory("damage", evt => {
								return evt.getParent(event.name) == event;
							}).length > 0,
						true
					)
				) {
					return false;
				}
				return game.hasPlayer(current => {
					if (current != _status.currentPhase && !current.isMinHp()) {
						return false;
					}
					return player.canCompare(current, player.hasExpansions("old_mbfutu"));
				});
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.skill))
					.set("filterTarget", (card, player, target) => {
						if (target != _status.currentPhase && !target.isMinHp()) {
							return false;
						}
						return player.canCompare(target, player.hasExpansions("old_mbfutu"));
					})
					.set("ai", target => {
						const player = get.player(),
							eff1 = get.damageEffect(target, player, player),
							eff2 = get.recoverEffect(target, player, player);
						if (target.countCards("h") > 2) {
							return Math.max(eff1, eff2);
						}
						return eff1;
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
				} = event;
				player.addTempSkill("old_mbjiebian_fake");
				const cards = game.createFakeCards(player.getExpansions("old_mbfutu"));
				player.directgains(cards, null, "old_mbjiebian");
				const result = await player.chooseToCompare(target).set("old_mbjiebian", true).set("position", "hs").forResult();
				if (result.tie || result.winner != player) {
					return;
				}
				const winner = result.winner,
					loser = winner == player ? target : player;
				const result2 = await winner
					.chooseButton(
						[
							"劫辩：选择一项",
							[
								[
									["damage", `对${get.translation(loser)}造成1点伤害`],
									["recover", `令${get.translation(loser)}恢复1点体力并摸一张牌，然后获得其至多两张牌`],
								],
								"textbutton",
							],
						],
						true
					)
					.set("ai", button => {
						const { player, loser } = get.event(),
							{ link } = button;
						return get[`${link}Effect`](loser, player, player);
					})
					.set("loser", loser)
					.forResult();
				if (result2?.bool) {
					if (result2?.links[0] == "damage") {
						await loser.damage(winner);
					} else {
						if (loser.isDamaged()) {
							await loser.recover(winner);
						}
						await loser.draw();
						await winner.gainPlayerCard(loser, "he", [1, 2], true);
					}
				}
			},
			subSkill: {
				fake: {
					charlotte: true,
					trigger: {
						global: ["chooseCardOLBegin", "chooseCardOLEnd"],
					},
					filter(event, player) {
						return event.type == "compare" && !event.directresult && event.getParent().old_mbjiebian;
					},
					forced: true,
					popup: false,
					firstDo: true,
					async content(event, trigger, player) {
						if (event.triggername == "chooseCardOLBegin") {
							//牌的检测也得重写，毕竟都选到s区域去了
							trigger._set.push(["position", "hs"]);
							const originalFilter = trigger.filterCard;
							trigger._set.push([
								"filterCard",
								function (card) {
									if (typeof originalFilter === "function" && !originalFilter(card)) {
										return false;
									}
									if (get.position(card) == "s") {
										return card.hasGaintag("old_mbjiebian");
									}
									return true;
								},
							]);
						} else {
							const cards = player.getCards("s", card => card.hasGaintag("old_mbjiebian"));
							if (cards?.length) {
								game.deleteFakeCards(cards);
							}
							if (!trigger.result[trigger.targets.indexOf(player)].skill) {
								const card = trigger.result[trigger.targets.indexOf(player)].cards[0],
									precard = player.getExpansions("old_mbfutu").find(cardx => cardx.cardid == card._cardid);
								if (precard) {
									trigger.result[trigger.targets.indexOf(player)].cards = [precard];
								}
							}
						}
					},
				},
			},
		},
		old_mbfozong: {
			audio: "mbfozong",
			logAudio: (event, player) => {
				const list = player.getStorage("old_mbfozong");
				let audios = list.length > 1 ? [5, 6] : list.includes("red") ? [3, 4] : [1, 2];
				return `mbfozong${audios[["recover", "damage"].indexOf(event.name)]}.mp3`;
			},
			forced: true,
			onremove: true,
			trigger: {
				global: ["damageBegin1", "recoverBegin"],
			},
			filter(event, player) {
				const list = player.getStorage("old_mbfozong");
				let evt = event.getParent("useCard", true),
					card = event.card;
				if (evt?.player != player || !card || evt.card != card) {
					return false;
				}
				return (
					list?.includes(get.color(card, player)) &&
					player.hasHistory("lose", evtx => {
						const evt2 = evtx.relatedEvent || evtx.getParent();
						return evtx.hs?.length && evt2 == evt;
					})
				);
			},
			async content(event, trigger, player) {
				trigger.num++;
			},
			mod: {
				ignoredHandcard(card, player) {
					const list = player.getStorage("old_mbfozong");
					if (list?.includes(get.color(card, player))) {
						return true;
					}
				},
				cardDiscardable(card, player, name) {
					const list = player.getStorage("old_mbfozong");
					if (name == "phaseDiscard" && list?.includes(get.color(card, player))) {
						return false;
					}
				},
			},
			ai: {
				combo: "old_mbjingtu",
			},
		},

		//数刘徽 by流年
		old_mbgeyuan: {
			audio: "mbgeyuan",
			init(player, skill) {
				let index = 0;
				player.setStorage(skill, index, true);
				player.addTip(skill, `${get.translation(skill)} ${get.info(skill).getNumList(index, true)}`);
			},
			onremove(player, skill) {
				player.setStorage(skill, undefined, true);
				player.removeTip(skill);
			},
			mark: true,
			marktext: "◯",
			intro: {
				markcount(storage) {
					storage = storage || 0;
					return Number(get.info("old_mbgeyuan").PI[storage]);
				},
				mark(dialog, storage, player, evt, skill) {
					let str = get.info(skill).getNumList(storage);
					dialog.addText(str);
				},
			},
			mod: {
				aiOrder(player, card, order) {
					let number = get.number(card, player),
						index = player.getStorage("old_mbgeyuan", 0);
					let num = Number(get.info("old_mbgeyuan").PI[index]);
					if (typeof number !== "number") {
						return;
					}
					if (num == number || (player.hasSkill("old_mbchongcha") && num == 0 && number > 9)) {
						return order + 10;
					}
				},
				aiUseful(player, card, useful) {
					let number = get.number(card, player),
						index = player.getStorage("old_mbgeyuan", 0);
					let num = Number(get.info("old_mbgeyuan").PI[index]);
					if (typeof number !== "number") {
						return;
					}
					if (num == number || (player.hasSkill("old_mbchongcha") && num == 0 && number > 9)) {
						return useful + 10;
					}
				},
			},
			trigger: { player: "useCard" },
			filter(event, player) {
				let index = player.getStorage("old_mbgeyuan", 0);
				let num = Number(get.info("old_mbgeyuan").PI[index]),
					number = get.number(event.card);
				if (num == number) {
					return true;
				}
				if (typeof number == "number" && number > 9) {
					return player.hasSkill("old_mbchongcha") && num == 0;
				}
				return false;
			},
			prompt2(event, player) {
				let draw = player.getAllHistory("useSkill", evt => evt.skill === "old_mbgeyuan").length + 1;
				return `摸${get.cnNumber(draw)}张牌并调整“割圆”中X的值`;
			},
			frequent: "check",
			check(event, player) {
				return get.effect(player, { name: "draw" }, player, player) > 0;
			},
			async content(event, trigger, player) {
				await player.draw(player.getAllHistory("useSkill", evt => evt.skill === event.name).length);
				let index = player.getStorage(event.name, 0);
				index++;
				const { PI, getNumList } = get.info(event.name);
				if (index >= PI.length) {
					index -= PI.length;
				}
				player.setStorage(event.name, index, true);
				player.addTip(event.name, `${get.translation(event.name)} ${getNumList(index, true)}`);
			},
			getNumList(index, isTip) {
				const { PI } = get.info("old_mbgeyuan");
				index = index || 0;
				function getNexts(index) {
					let result = "",
						cnt = 0;
					while (cnt++ < 3) {
						let index2 = index + cnt - 1;
						if (index2 >= PI.length) {
							index2 - PI.length;
						}
						result += PI[index2];
					}
					return result;
				}
				let first = isTip ? PI[index] : `<span data-nature="fire">${PI[index]}</span>`,
					nextNums = getNexts(index + 1);
				return first + nextNums;
			},
			PI: "1415926535897932384626433832795028841971693993751058209749445923078164062862089986280348253421170679",
		},
		old_mbchongcha: {
			audio: "mbchongcha",
			mod: {
				ignoredHandcard(card, player) {
					let number = get.number(card, player);
					if (typeof number == "number" && number > 9) {
						return true;
					}
				},
				cardDiscardable(card, player, name) {
					if (name == "phaseDiscard") {
						let number = get.number(card, player);
						if (typeof number == "number" && number > 9) {
							return true;
						}
					}
				},
			},
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				if (!player.hasSkill("old_mbgeyuan", null, false, false)) {
					return false;
				}
				return player.countDiscardableCards(player, "he") > 0;
			},
			position: "he",
			filterCard: lib.filter.cardDiscardable,
			check(card) {
				const player = get.player();
				let index = player.getStorage("old_mbgeyuan", 0);
				const { getNumList } = get.info("old_mbgeyuan");
				let next = Number(getNumList(index, true).slice(1, 2));
				if (get.number(card, player) == next) {
					return 0;
				}
				return 10 - get.value(card);
			},
			selectTarget: 0,
			prompt(event) {
				const player = get.player();
				let index = player.getStorage("old_mbgeyuan", 0);
				const { PI, getNumList } = get.info("old_mbgeyuan");
				let num = PI[index],
					next = getNumList(index, true).slice(1, 2);
				return `弃一张牌并调整“割圆”中X的值（当前为${num}，调整后为${next}）`;
			},
			async content(event, trigger, player) {
				let index = player.getStorage("old_mbgeyuan", 0);
				index++;
				const { PI, getNumList } = get.info("old_mbgeyuan");
				if (index >= PI.length) {
					index -= PI.length;
				}
				player.setStorage("old_mbgeyuan", index, true);
				player.addTip("old_mbgeyuan", `${get.translation("old_mbgeyuan")} ${getNumList(index, true)}`);
			},
			ai: {
				order(item, player) {
					player = player || get.player();
					let index = player.getStorage("old_mbgeyuan", 0),
						hs = player.getCards("hs", card => player.getUseValue(card));
					if (!hs.length) {
						return 0;
					}
					const { getNumList } = get.info("old_mbgeyuan");
					const numList = getNumList(index, true);
					let first = Number(numList.slice(0, 1)),
						next = Number(numList.slice(1, 2));
					if (hs.some(card => get.number(card, player) == first)) {
						return 0;
					} else if (!hs.some(card => get.number(card, player) == next)) {
						return 0;
					}
					return 10;
				},
				result: {
					player: 1,
				},
			},
		},

		//手杀SP孙权 --by XiaZhiliao
		old_mb_chulie: {
			trigger: {
				player: "enterGame",
				global: "phaseBefore",
			},
			filter(event, player) {
				const list = _status.DB_diaogong_improve || new Map();
				if (
					lib.suit
						.slice()
						.reverse()
						.every((_, i) => list.get(i + 11))
				) {
					return false;
				}
				return event.name != "phase" || game.phaseNumber == 0;
			},
			forced: true,
			locked: false,
			async content(event, trigger, player) {
				const list = _status.DB_diaogong_improve || new Map();
				let controls = lib.suit
					.slice()
					.reverse()
					.filter((suit, i) => !list.get(i + 11));
				const result = await player
					.chooseControl(controls)
					.set("prompt", `${get.translation(event.name)}：请为${get.poptip("DB_diaogong")}选择一个花色`)
					.set("ai", (event, player) => get.event().controls[0])
					.forResult();
				if (result?.control && lib.suit.includes(result.control)) {
					game.log(player, "选择了", get.translation(result.control + "2"));
					player.popup(result.control);
					let num = lib.suit.slice().reverse().indexOf(result.control) + 11;
					game.broadcastAll(function (num) {
						const list = _status.DB_diaogong_improve || new Map();
						let numx = (list.get(num) || 0) + 1;
						list.set(num, numx);
						_status.DB_diaogong_improve = list;
					}, num);
				}
			},
		},
		old_mb_shehu: {
			trigger: { player: "phaseZhunbeiBegin" },
			filter(event, player) {
				return "DB_diaogong" in lib.card;
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(`${get.translation(event.skill)}：是否选择一名角色令其装备或升级${get.poptip("DB_diaogong")}？`)
					.set("ai", target => {
						const { player } = get.event();
						const att = get.attitude(player, target);
						if (att < 0) {
							return 0;
						}
						let check = target.hasCard("DB_diaogong", "e");
						if (!check) {
							if (!target.canEquip("DB_diaogong", true)) {
								return 0;
							}
						}
						return target.hp * target.countCards("h") * Math.min(2, att) + check ? 2 : 0;
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const [target] = event.targets;
				if (!target.hasCard("DB_diaogong", "e")) {
					if (target.canEquip("DB_diaogong", true)) {
						await target.equip(game.createCard("DB_diaogong", "heart", 5));
					}
				} else {
					const next = get.info({ name: "DB_diaogong" }).improveContent(player);
					await next;
				}
			},
			group: "old_mb_shehu_sha",
			subSkill: {
				sha: {
					enable: "phaseUse",
					usable: 1,
					filter(event, player) {
						const list = _status.DB_diaogong_improve || new Map();
						return Array.from(list.keys()).length && game.hasPlayer(current => player.canUse("sha", current, false, false));
					},
					prompt() {
						const list = _status.DB_diaogong_improve || new Map();
						let num = Array.from(list.values()).reduce((sum, i) => sum + i, 0);
						return `出牌阶段限一次，你可以对一名其他角色使用${get.cnNumber(num)}张【杀】`;
					},
					filterTarget(card, player, target) {
						return target != player;
					},
					async content(event, trigger, player) {
						const list = _status.DB_diaogong_improve || new Map(),
							{ target } = event;
						let num = Array.from(list.values()).reduce((sum, i) => sum + i, 0);
						while (num-- && target.isIn()) {
							if (player.canUse("sha", target, false, false)) {
								await player.useCard({ name: "sha", isCard: true }, target, false);
							}
						}
					},
					ai: {
						order(item, player) {
							return get.order({ name: "sha" }, player) + 0.1;
						},
						result: {
							target(player, target, card, isLink) {
								let eff = -1.5,
									odds = 1.35,
									num = 1;
								if (isLink) {
									eff = isLink.eff || -2;
									odds = isLink.odds || 0.65;
									num = isLink.num || 1;
									if (
										num > 1 &&
										target.hasSkillTag("filterDamage", null, {
											player: player,
											card: card,
											jiu: player.hasSkill("jiu"),
										})
									) {
										num = 1;
									}
									return odds * eff * num;
								}
								if (
									player.hasSkill("jiu") ||
									player.hasSkillTag("damageBonus", true, {
										target: target,
										card: card,
									})
								) {
									if (
										target.hasSkillTag("filterDamage", null, {
											player: player,
											card: card,
											jiu: player.hasSkill("jiu"),
										})
									) {
										eff = -0.5;
									} else {
										num = 2;
										if (get.attitude(player, target) > 0) {
											eff = -7;
										} else {
											eff = -4;
										}
									}
								}
								if (
									!player.hasSkillTag(
										"directHit_ai",
										true,
										{
											target: target,
											card: card,
										},
										true
									)
								) {
									odds -= 0.7 * target.mayHaveShan(player, "use", true, "odds");
								}
								_status.event.putTempCache("sha_result", "eff", {
									bool: target.hp > num && get.attitude(player, target) > 0,
									card: ai.getCacheKey(card, true),
									eff: eff,
									odds: odds,
								});
								return odds * eff;
							},
						},
					},
				},
			},
		},

		//曹髦
		old_mbqianlong: {
			audio: "mbqianlong",
			persevereSkill: true,
			trigger: {
				player: ["old_mbqianlong_beginAfter", "old_mbqianlong_addAfter", "old_mbweitongAfter"],
			},
			filter(event, player) {
				let skills = [];
				let current = player.additionalSkills?.old_mbqianlong?.length ?? 0;
				let target = player.countMark("old_mbqianlong") == lib.skill.old_mbqianlong.maxMarkCount ? lib.skill.old_mbqianlong.derivation.length : Math.floor(player.countMark("old_mbqianlong") / 25);
				return target > current;
			},
			forced: true,
			popup: false,
			locked: false,
			beginMarkCount: 20,
			maxMarkCount: 99,
			derivation: ["mbcmqingzheng", "mbcmjiushi", "old_mbcmfangzhu", "old_mbjuejin"],
			addMark(player, num) {
				num = Math.min(num, lib.skill.old_mbqianlong.maxMarkCount - player.countMark("old_mbqianlong"));
				player.addMark("old_mbqianlong", num);
			},
			group: ["old_mbqianlong_begin", "old_mbqianlong_add", "old_mbqianlong_die"],
			async content(event, trigger, player) {
				const derivation = lib.skill.old_mbqianlong.derivation,
					skills = player.countMark("old_mbqianlong") == lib.skill.old_mbqianlong.maxMarkCount ? derivation : derivation.slice(0, Math.floor(player.countMark("old_mbqianlong") / 25));
				player.addAdditionalSkill("old_mbqianlong", skills);
			},
			marktext: "道",
			intro: {
				name: "道心(潜龙)",
				name2: "道心",
				content: "当前道心数为#",
			},
			subSkill: {
				begin: {
					audio: "mbqianlong",
					persevereSkill: true,
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					filter(event, player) {
						return event.name != "phase" || game.phaseNumber == 0;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						const num = game.countPlayer(current => {
							return current !== player && current.group === "wei" && player.hasZhuSkill("old_mbweitong", current);
						});
						const daoxin = lib.skill.old_mbqianlong.beginMarkCount + num * 20;
						lib.skill.old_mbqianlong.addMark(player, daoxin);
					},
				},
				add: {
					audio: "mbqianlong",
					persevereSkill: true,
					trigger: {
						player: ["gainAfter", "damageEnd"],
						source: "damageSource",
						global: "loseAsyncAfter",
					},
					filter(event, player) {
						if (player.countMark("old_mbqianlong") >= lib.skill.old_mbqianlong.maxMarkCount) {
							return false;
						}
						if (event.name === "damage") {
							return event.num > 0;
						}
						return event.getg(player).length > 0;
					},
					getIndex(event, player, triggername) {
						if (event.name === "damage") {
							return event.num;
						}
						return 1;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						let toAdd = 5 * (1 + (trigger.name === "damage") + (event.triggername === "damageSource"));
						lib.skill.old_mbqianlong.addMark(player, toAdd);
					},
				},
				die: {
					trigger: {
						player: "dieBefore",
					},
					charlotte: true,
					firstDo: true,
					forced: true,
					popup: false,
					forceDie: true,
					async content(event, trigger, player) {
						player.changeSkin({ characterName: "old_mb_caomao" }, "mb_caomao_dead");
					},
				},
			},
		},
		old_mbweitong: {
			audio: "mbweitong",
			persevereSkill: true,
			zhuSkill: true,
			trigger: {
				player: "old_mbqianlong_beginBegin",
			},
			forced: true,
			locked: false,
			content() {},
			ai: {
				combo: "old_mbqianlong",
			},
		},
		old_mbcmfangzhu: {
			audio: "mbcmfangzhu",
			persevereSkill: true,
			inherit: "sbfangzhu",
			filter(event, player) {
				return game.hasPlayer(current => current !== player);
			},
			usable: 1,
			chooseButton: {
				dialog() {
					const dialog = ui.create.dialog("放逐：令一名其他角色...", "hidden");
					dialog.add([
						[
							[1, "不能使用手牌中的非锦囊牌直到其回合结束"],
							[2, "非Charlotte技能失效直到其回合结束"],
						],
						"textbutton",
					]);
					return dialog;
				},
				check(button) {
					const player = get.player();
					if (button.link === 2) {
						if (
							game.hasPlayer(target => {
								if (target.hasSkill("old_mbcmfangzhu_ban") || target.hasSkill("fengyin") || target.hasSkill("baiban")) {
									return false;
								}
								return (
									get.attitude(player, target) < 0 &&
									["name", "name1", "name2"]
										.map((sum, name) => {
											if (target[name] && (name != "name1" || target.name != target.name1)) {
												if (get.character(target[name])) {
													return get.rank(target[name], true);
												}
											}
											return 0;
										})
										.reduce((p, c) => {
											return p + c;
										}, 0) > 5
								);
							})
						) {
							return 6;
						}
					}
					return button.link === 1 ? 1 : 0;
				},
				backup(links, player) {
					return {
						num: links[0],
						audio: "mbcmfangzhu",
						filterCard: () => false,
						selectCard: -1,
						filterTarget(card, player, target) {
							if (target == player) {
								return false;
							}
							const num = lib.skill.old_mbcmfangzhu_backup.num,
								storage = target.getStorage("old_mbcmfangzhu_ban");
							return num != 1 || !storage.length;
						},
						async content(event, trigger, player) {
							const target = event.target;
							const num = lib.skill.old_mbcmfangzhu_backup.num;
							let evt = event.getParent("phaseUse", true);
							switch (num) {
								case 1:
									target.addTempSkill("old_mbcmfangzhu_ban", {
										player: "phaseEnd",
									});
									target.markAuto("old_mbcmfangzhu_ban", ["trick"]);
									lib.skill.old_mbcmfangzhu_ban.init(target, "old_mbcmfangzhu_ban");
									break;
								case 2:
									target.addTempSkill("old_mbcmfangzhu_baiban", {
										player: "phaseEnd",
									});
									break;
							}
						},
						ai: {
							result: {
								target(player, target) {
									switch (lib.skill.old_mbcmfangzhu_backup.num) {
										case 1:
											return -target.countCards("h", card => get.type(card) != "trick") - 1;
										case 2:
											return -target.getSkills(null, null, false).reduce((sum, skill) => {
												return sum + Math.max(get.skillRank(skill, "out"), get.skillRank(skill, "in"));
											}, 0);
									}
								},
							},
						},
					};
				},
				prompt(links, player) {
					const str = "###放逐###";
					switch (links[0]) {
						case 1:
							return str + "令一名其他角色不能使用手牌中的非锦囊牌直到其回合结束";
						case 2:
							return str + "令一名其他角色的非Charlotte技能失效直到其回合结束";
					}
				},
			},
			ai: {
				order: 10,
				result: {
					player(player) {
						return game.hasPlayer(current => get.attitude(player, current) < 0) ? 1 : 0;
					},
				},
			},
			subSkill: {
				backup: {},
				baiban: {
					init(player, skill) {
						player.addSkillBlocker(skill);
						player.addTip(skill, "放逐 技能失效");
					},
					onremove(player, skill) {
						player.removeSkillBlocker(skill);
						player.removeTip(skill);
					},
					inherit: "baiban",
					marktext: "逐",
				},
				ban: {
					init(player, skill) {
						let storage = player.getStorage(skill);
						if (storage.length) {
							player.addTip(skill, "放逐 限" + (storage.length === 1 ? get.translation(storage[0])[0] : "手牌"));
						}
					},
					onremove(player, skill) {
						player.removeTip(skill);
						delete player.storage[skill];
					},
					charlotte: true,
					mark: true,
					marktext: "禁",
					intro: {
						markcount: () => 0,
						content(storage) {
							if (storage.length > 1) {
								return "不能使用手牌";
							}
							return "不能使用手牌中的非" + get.translation(storage[0]) + "牌";
						},
					},
					mod: {
						cardEnabled(card, player) {
							const storage = player.getStorage("old_mbcmfangzhu_ban");
							const hs = player.getCards("h"),
								cards = [card];
							if (Array.isArray(card.cards)) {
								cards.addArray(card.cards);
							}
							if (cards.containsSome(...hs) && !storage.includes(get.type2(card))) {
								return false;
							}
						},
						cardSavable(card, player) {
							const storage = player.getStorage("old_mbcmfangzhu_ban");
							const hs = player.getCards("h"),
								cards = [card];
							if (Array.isArray(card.cards)) {
								cards.addArray(card.cards);
							}
							if (cards.containsSome(...hs) && !storage.includes(get.type2(card))) {
								return false;
							}
						},
					},
				},
			},
		},
		old_mbjuejin: {
			audio: "mbjuejin",
			persevereSkill: true,
			enable: "phaseUse",
			limited: true,
			skillAnimation: true,
			animationColor: "thunder",
			filterCard: () => false,
			selectCard: [-1, -2],
			filterTarget: true,
			selectTarget: -1,
			multiline: true,
			async contentBefore(event, trigger, player) {
				game.broadcastAll(() => {
					_status.tempMusic = "effect_caomaoBJM";
					game.playBackgroundMusic();
				});
				player.changeSkin({ characterName: "old_mb_caomao" }, "old_mb_caomao_shadow");
				player.awakenSkill(event.skill);
			},
			async content(event, trigger, player) {
				const target = event.target;
				const delt = target.getHp(true) - 1,
					num = Math.abs(delt);
				if (delt != 0) {
					if (delt > 0) {
						const next = target.changeHp(-delt);
						next._triggered = null;
						await next;
					} else {
						await target.recover(num);
					}
				}
				if (delt > 0) {
					await target.changeHujia(num + (player == target ? 2 : 0), null, true);
				} else if (player == target) {
					await target.changeHujia(2, null, true);
				}
			},
			async contentAfter(event, trigger, player) {
				game.addGlobalSkill("old_mbjuejin_xiangsicunwei");
				player.$fullscreenpop("向死存魏！", "thunder");
				const cards = ["cardPile", "discardPile"].map(pos => Array.from(ui[pos].childNodes)).flat();
				const filter = card => ["shan", "tao", "jiu"].includes(card.name);
				const cardx = cards.filter(filter);
				if (cardx.length) {
					await game.cardsGotoSpecial(cardx);
					game.log(cardx, "被移出了游戏");
				}
				for (const target of game.filterPlayer()) {
					const sishis = target.getCards("hej", filter);
					if (sishis.length) {
						target.$throw(sishis);
						game.log(sishis, "被移出了游戏");
						await target.lose(sishis, ui.special);
					}
				}
			},
			ai: {
				order: 0.1,
				result: {
					player(player) {
						let eff = 1;
						game.countPlayer(current => {
							const att = get.attitude(player, current),
								num = Math.abs(current.getHp(true) - 1);
							const delt = Math.max(0, num + current.hujia - 5);
							eff -= att * delt;
						});
						return eff > 0 ? 1 : 0;
					},
				},
			},
			subSkill: {
				xiangsicunwei: {
					trigger: {
						global: ["loseAfter", "equipAfter", "loseAsyncAfter", "cardsDiscardAfter"],
					},
					forced: true,
					silent: true,
					firstDo: true,
					filter(event, player) {
						const nameList = ["shan", "tao", "jiu"];
						return event.getd().some(card => {
							return nameList.includes(get.name(card, false)) && get.position(card, true) === "d";
						});
					},
					async content(event, trigger, player) {
						const nameList = ["shan", "tao", "jiu"];
						const cards = trigger.getd().filter(card => {
							return nameList.includes(get.name(card, false)) && get.position(card, true) === "d";
						});
						await game.cardsGotoSpecial(cards);
						game.log(cards, "被移出了游戏");
					},
				},
			},
		},

		//手杀崔令仪
		old_mbxishang: {
			audio: "mbxishang",
			logAudio(event, player) {
				if (!get.nameList(player).includes("old_mb_cuilingyi")) {
					return 6;
				}
				const skin = player.skin[player.name2 === "old_mb_cuilingyi" ? "name2" : "name"];
				if (skin?.indexOf("guidian") !== -1) {
					return 2;
				}
				if (skin?.indexOf("dongjiao") !== -1) {
					return ["mbxishang3.mp3", "mbxishang4.mp3"];
				}
				if (skin?.indexOf("xiuge") !== -1) {
					return ["mbxishang5.mp3", "mbxishang6.mp3"];
				}
				return 6;
			},
			derivation: ["old_mbweizhuang", "old_mbweizhuang_guidianx", "old_mbweizhuang_dongjiaox", "old_mbweizhuang_xiugex"],
			trigger: {
				player: "enterGame",
				global: "phaseBefore",
			},
			filter(event, player) {
				if (!get.nameList(player).includes("old_mb_cuilingyi")) {
					return false;
				}
				return event.name != "phase" || game.phaseNumber == 0;
			},
			locked: true,
			async cost(event, trigger, player) {
				const list = lib.characterSubstitute["old_mb_cuilingyi"];
				if (!list?.length) {
					return;
				}
				const createButton = (item, type, position, noclick, node) => {
					const [name, info] = item,
						skill = `old_mbweizhuang_${name.slice(13, -1)}x`;
					let isTemp = false;
					if (!lib.character[name]) {
						isTemp = true;
						lib.character[name] = get.convertedCharacter(["female", "", 0, [], info || []]);
					}
					lib.translate[name] ??= lib.translate[skill];
					node = ui.create.buttonPresets.character(name, type, position, noclick);
					if (isTemp) {
						delete lib.character[name];
					}
					node._link = node.link = [null, null, name];
					node.skinSkill = skill;
					node._customintro = [node => `形象：${lib.translate[node.skinSkill]}`, node => get.skillInfoTranslation(node.skinSkill, null, false)];
					return node;
				};
				const result = await player.chooseButton(["袭裳：选择你本局的形象", [list.slice(0, 3), createButton], [list.slice(3, 6), createButton], [list.slice(6), createButton]], true).forResult();
				if (result?.bool && result.links?.length) {
					player.changeSkin(event.skill, result.links[0][2]);
					event.result = {
						bool: true,
					};
				}
			},
			async content(event, trigger, player) {
				await player.addSkills("old_mbweizhuang");
			},
			mark: true,
			marktext: "裳",
			intro: {
				markcount(storage, player) {
					return player.countCards("h", card => card.hasGaintag("faceup_tag"));
				},
				mark(dialog, content, player) {
					const cards = player.getCards("h", card => card.hasGaintag("faceup_tag"));
					if (cards.length) {
						dialog.addAuto(cards);
					} else {
						return "无明置牌";
					}
				},
			},
			group: "old_mbxishang_show",
			subSkill: {
				show: {
					audio: "mbxishang",
					logAudio() {
						return ["mbxishang7.mp3", "mbxishang8.mp3"];
					},
					trigger: {
						player: "gainAfter",
						global: "loseAsyncAfter",
					},
					filter(event, player) {
						if (event.getParent().name == "draw") {
							return false;
						}
						const cards = event.getg(player);
						return cards?.length && player.getCards("h").containsSome(...cards);
					},
					forced: true,
					async content(event, trigger, player) {
						const gains = trigger.getg(player);
						const cards = player.getCards("h", card => gains.includes(card));
						if (!cards.length) {
							return;
						}
						const next = game.createEvent("faceUpCard");
						next.player = player;
						next.cards = cards;
						next.skill = "old_mbxishang";
						next.setContent(async (event, trigger, player) => {
							const { cards } = event;
							game.log(player, "明置了", cards);
							game.addCardKnower(
								cards,
								game.filterPlayer(() => true)
							);
							game.broadcastAll(cards => {
								cards.forEach(card => card.addGaintag("faceup_tag"));
							}, cards);
						});
						player.markSkill("old_mbxishang");
					},
				},
			},
		},
		old_mbweizhuang: {
			// @ts-ignore audio的类型注释不够全
			audio: ["guidian", "dongjiao", "xiuge"].map(key => `mbweizhuang_${key}`),
			// 手杀：一名角色装备区和判定区的牌都是明置牌，但是一名角色的明置牌不包括其判定区的牌
			getFaceupCards(player, judge = false) {
				const cards = player.getCards("h", card => card.hasGaintag("faceup_tag"));
				if (player.countCards("e")) {
					cards.addArray(player.getCards("e"));
				}
				if (judge && player.countCards("j")) {
					cards.addArray(player.getCards("j"));
				}
				return cards;
			},
			getDongjiaoUsed(player) {
				return player
					.getHistory("custom")
					.filter(evt => evt.old_mbweizhuang_dongjiao)
					.map(evt => evt.old_mbweizhuang_dongjiao);
			},
			getDongjiaoTargets(player) {
				const used = get.info("old_mbweizhuang").getDongjiaoUsed(player);
				return game.filterPlayer(current => {
					return get.info("old_mbweizhuang").getFaceupCards(current).length && !used.includes(current);
				});
			},
			derivation: ["old_mbweizhuang_guidianx", "old_mbweizhuang_dongjiaox", "old_mbweizhuang_xiugex"],
			group: ["old_mbweizhuang_guidian", "old_mbweizhuang_dongjiao", "old_mbweizhuang_xiuge"],
			subSkill: {
				guidianx: {
					audio: "mbweizhuang_guidian",
				},
				dongjiaox: {
					audio: "mbweizhuang_dongjiao",
				},
				xiugex: {
					audio: "mbweizhuang_xiuge",
				},
				guidian: {
					audio: "mbweizhuang_guidian",
					logAudio(event, player) {
						if (event.name == "faceUpCard") {
							return ["mbweizhuang_guidian1.mp3", "mbweizhuang_guidian4.mp3"];
						}
						return ["mbweizhuang_guidian2.mp3", "mbweizhuang_guidian3.mp3"];
					},
					trigger: {
						global: ["faceUpCardAfter", "phaseJieshuBegin", "equipAfter", "addJudgeAfter"],
						player: "phaseDrawBegin2",
					},
					filter(event, player) {
						if (!get.nameList(player).includes("old_mb_cuilingyi")) {
							return false;
						}
						const skin = player.skin[player.name2 === "old_mb_cuilingyi" ? "name2" : "name"];
						if (!skin || skin.indexOf("guidian") === -1) {
							return false;
						}
						if (event.name == "phaseDraw") {
							return !event.numFixed && player.getStorage("old_mbweizhuang_guidian", [0, 0, 0])[0] !== 0;
						}
						if (event.name == "phaseJieshu") {
							if (!get.info("old_mbweizhuang").getFaceupCards(event.player, true).length) {
								return false;
							}
							return true;
						}
						if (player.countMark("old_mbweizhuang_used") > game.countPlayer2(() => true, true)) {
							return false;
						}
						let num = 0,
							evts = game.getAllGlobalHistory("everything", evt => ["faceUpCard", "equip", "addJudge"].includes(evt.name));
						for (let i = evts.indexOf(event); i >= 0; i--) {
							const evt = evts[i];
							if (evt?.old_mbweizhuang_count) {
								break;
							}
							if (evt.name == "faceUpCard" && evt.cards?.length) {
								num += evt.cards.length;
							} else if (["equip", "addJudge"].includes(evt.name)) {
								num++;
							}
						}
						return num > game.countPlayer2(() => true, true);
					},
					intro: {
						nocount: true,
						content(storage, player, skill) {
							const list = player.getStorage("old_mbweizhuang_guidian", [0, 0, 0]);
							const getStr = num => {
								if (num >= 0) {
									return `+${num}`;
								}
								return num;
							};
							return `摸牌阶段摸牌数${getStr(list[0])}<br>出杀次数${getStr(list[1])}<br>手牌上限${getStr(list[2])}`;
						},
					},
					onremove: true,
					locked: false,
					mod: {
						cardUsable(card, player, num) {
							if (card.name == "sha") {
								const list = player.getStorage("old_mbweizhuang_guidian", [0, 0, 0]);
								return num + list[1];
							}
						},
						maxHandcard(player, num) {
							const list = player.getStorage("old_mbweizhuang_guidian", [0, 0, 0]);
							return num + list[2];
						},
					},
					async cost(event, trigger, player) {
						let record = player.getStorage(event.skill, [0, 0, 0]);
						if (trigger.name == "phaseDraw") {
							trigger.num = Math.max(0, trigger.num + record[0]);
							return;
						}
						// 无次数限制效果（诸葛连弩、咆哮等）不参与出杀次数的增减：改按基础次数与本技能累计修正计算
						const usableSha = player.getCardUsable("sha", true);
						const shaNum = usableSha === Infinity ? 1 + record[1] : usableSha;
						const list = [2 + record[0], shaNum, player.getHandcardLimit(), player.getHp()];
						const prompt = trigger.name == "phaseJieshu" ? `是否令一项数值-1并发动一次${get.poptip("mbcaiqiu")}？` : `令一项数值+1`;
						const choiceList = [
							["draw", `摸牌阶段摸牌数(${list[0]})`],
							["sha", `出杀次数(${list[1]})`],
							["limit", `手牌上限(${list[2]})`],
							["hp", `体力值(${list[3]})`],
						];
						const next = player
							.chooseButton([
								`褽装：${prompt}`,
								[choiceList.slice(0, 2), "tdnodes"],
								[choiceList.slice(2), "tdnodes"],
								[
									dialog => {
										dialog.buttons.forEach(i => {
											i.style.setProperty("width", "200px", "important");
											i.style.setProperty("text-align", "left", "important");
										});
									},
									"handle",
								],
							])
							.set("numList", list);
						if (trigger.name == "phaseJieshu") {
							next.set("filterButton", button => {
								const { player, numList } = get.event(),
									index = ["draw", "sha", "limit", "hp"].indexOf(button.link);
								return numList[index] > 0;
							});
							next.set("ai", button => {
								const { player, numList } = get.event();
								if (numList[1] > 1 && button.link == "sha") {
									return 3;
								}
								if (numList[2] > 2 && button.link == "limit") {
									return 2;
								}
								if (button.link == "draw") {
									return 1;
								}
								return 0;
							});
						} else {
							next.set("filterButton", button => {
								const { player, numList } = get.event();
								return button.link != "hp" || player.isDamaged();
							});
							next.set("ai", button => {
								const { player, numList } = get.event();
								if (button.link == "hp") {
									return 3;
								}
								if (numList[1] < 3 && button.link == "sha") {
									return 2;
								}
								return Math.random();
							});
							next.set("forced", true);
						}
						const result = await next.forResult();
						if (result?.bool && result.links?.length) {
							event.result = {
								bool: true,
								cost_data: result.links[0],
							};
						}
					},
					async content(event, trigger, player) {
						const choice = event.cost_data,
							index = ["draw", "sha", "limit", "hp"].indexOf(choice),
							list = player.getStorage(event.name, [0, 0, 0]);
						if (trigger.name != "phaseJieshu") {
							trigger.set("old_mbweizhuang_count", true);
							player.addSkill("old_mbweizhuang_used");
							player.addMark("old_mbweizhuang_used", 1, false);
						}
						if (index > 2) {
							if (trigger.name == "phaseJieshu") {
								await player.loseHp();
							} else {
								await player.recover();
							}
						} else {
							if (trigger.name == "phaseJieshu") {
								list[index]--;
							} else {
								list[index]++;
							}
							player.setStorage(event.name, list, true);
						}
						if (trigger.name == "phaseJieshu") {
							await player.useResult({ skill: "mbcaiqiu" }, event);
						}
					},
				},
				used: {
					charlotte: true,
					onremove: true,
				},
				dongjiao: {
					audio: "mbweizhuang_dongjiao",
					trigger: {
						player: ["useCard", "useCardToPlayered", "useCardAfter"],
						source: "damageBegin2",
					},
					logAudio(event, player, name) {
						if (name == "useCardAfter") {
							return ["mbweizhuang_dongjiao3.mp3", "mbweizhuang_dongjiao6.mp3"];
						}
						if (name == "useCardToPlayered") {
							return ["mbweizhuang_dongjiao4.mp3", "mbweizhuang_dongjiao5.mp3"];
						}
						return 2;
					},
					filter(event, player, name) {
						if (!get.nameList(player).includes("old_mb_cuilingyi")) {
							return false;
						}
						const skin = player.skin[player.name2 === "old_mb_cuilingyi" ? "name2" : "name"];
						if (!skin || skin.indexOf("dongjiao") === -1) {
							return false;
						}
						const num = get
							.info("old_mbweizhuang")
							.getFaceupCards(player)
							.map(card => get.type2(card))
							.toUniqued().length;
						const type = get.type2(event.card);
						// ①使用基本牌数值+1：不限次数（【杀】走 damageBegin2，其它基本牌走 useCard）
						if (name == "useCard" || event.name == "damage") {
							if (num < 1 || type !== "basic") {
								return false;
							}
							return event.card?.name != "sha" || event.name == "damage";
						}
						// ③使用装备牌结算结束后：每回合每名角色限一次
						if (name == "useCardAfter") {
							return num >= 3 && type == "equip" && get.info("old_mbweizhuang").getDongjiaoTargets(player).length > 0;
						}
						return (
							event.isFirstTarget &&
							num >= 2 &&
							type == "trick" &&
							event.targets?.length &&
							event.targets.some(target => {
								const pos = target == player ? "e" : "he";
								return target.countGainableCards(player, pos);
							})
						);
					},
					async cost(event, trigger, player) {
						switch (event.triggername) {
							case "damageBegin2":
							case "useCard": {
								event.result = {
									bool: true,
								};
								return;
							}
							case "useCardAfter": {
								const targets = get.info("old_mbweizhuang").getDongjiaoTargets(player);
								if (!targets.length) {
									return;
								}
								event.result = await player
									.chooseTarget(`###是否发动【褽装】？###令一名有明置牌的角色摸两张牌`, (card, player, target) => {
										return get.event().targetx.includes(target);
									})
									.set("targetx", targets)
									.set("ai", target => {
										const player = get.player();
										return get.effect(target, { name: "draw" }, player, player);
									})
									.forResult();
								return;
							}
							default: {
								const targets = trigger.targets.filter(target => {
									const pos = target == player ? "e" : "he";
									return target.countGainableCards(player, pos);
								});
								if (!targets.length) {
									return;
								}
								event.result = await player
									.chooseTarget(`###是否发动【褽装】？###获得一名目标角色一张牌`, (card, player, target) => {
										return get.event().targetx.includes(target);
									})
									.set("targetx", targets)
									.set("ai", target => {
										const player = get.player();
										return get.effect(target, { name: "shunshou_copy2" }, player, player);
									})
									.forResult();
								return;
							}
						}
					},
					async content(event, trigger, player) {
						const { targets, triggername: name } = event;
						switch (name) {
							case "damageBegin2": {
								trigger.num++;
								break;
							}
							case "useCard": {
								trigger.baseDamage ??= 1;
								trigger.baseDamage++;
								break;
							}
							case "useCardAfter": {
								// 记在「本回合」的自定义历史里，回合结束自动失效
								const history = player.getHistory("custom");
								for (const target of targets) {
									history.push({ old_mbweizhuang_dongjiao: target });
								}
								await game.doAsyncInOrder(targets, async target => await target.draw(2));
								break;
							}
							default: {
								await game.doAsyncInOrder(targets, async target => {
									const pos = target == player ? "e" : "he";
									if (target.countGainableCards(player, pos)) {
										await player.gainPlayerCard(target, pos, true);
									}
								});
							}
						}
					},
				},
				xiuge: {
					audio: "mbweizhuang_xiuge",
					logAudio(event) {
						if (typeof event == "number") {
							return `mbweizhuang_xiuge${event}.mp3`;
						}
						return 6;
					},
					enable: "chooseToUse",
					hiddenCard(player, name) {
						if (!get.nameList(player).includes("old_mb_cuilingyi")) {
							return false;
						}
						const skin = player.skin[player.name2 === "old_mb_cuilingyi" ? "name2" : "name"];
						if (!skin || skin.indexOf("xiuge") === -1) {
							return false;
						}
						const list = ["sha", "shan", "tao", "jiu"];
						if (!list.includes(name) || player.getStorage("old_mbweizhuang_blocker").includes(name)) {
							return false;
						}
						const subtype = `equip${list.indexOf(name) + 1}`,
							count = get
								.info("old_mbweizhuang")
								.getFaceupCards(player)
								.map(card => get.suit(card))
								.toUniqued().length;
						return (
							player.countCards("he", card => {
								if (get.subtype(card) != subtype) {
									return false;
								}
								return count >= 4 || lib.filter.cardDiscardable(card, player, "old_mbweizhuang");
							}) > 0
						);
					},
					filter(event, player) {
						if (!get.nameList(player).includes("old_mb_cuilingyi")) {
							return false;
						}
						const skin = player.skin[player.name2 === "old_mb_cuilingyi" ? "name2" : "name"];
						if (!skin || skin.indexOf("xiuge") === -1) {
							return false;
						}
						const list = ["sha", "shan", "tao", "jiu"],
							count = get
								.info("old_mbweizhuang")
								.getFaceupCards(player)
								.map(card => get.suit(card))
								.toUniqued().length;
						return list.some(name => {
							if (player.getStorage("old_mbweizhuang_blocker").includes(name)) {
								return false;
							}
							const vcard = new lib.element.VCard({
								name: name,
								isCard: true,
								storage: { wzxiuge: true },
							});
							if (!event.filterCard(vcard, player, event)) {
								return false;
							}
							const subtype = `equip${list.indexOf(name) + 1}`;
							return (
								player.countCards("he", card => {
									if (get.subtype(card) != subtype) {
										return false;
									}
									return count >= 4 || lib.filter.cardDiscardable(card, player, "old_mbweizhuang");
								}) > 0
							);
						});
					},
					viewAs(cards, player) {
						if (cards.length) {
							let name;
							const subtype = get.subtype(cards[0], player);
							if (typeof subtype == "string") {
								name = ["sha", "shan", "tao", "jiu"][subtype.slice(5) - 1];
							}
							if (name) {
								return {
									name: name,
									isCard: true,
									suit: "none",
									number: null,
									storage: {
										wzxiuge: true,
									},
								};
							}
						}
						return null;
					},
					filterCard(card, player, event) {
						event ??= _status.event;
						const filter = event._backup.filterCard;
						const list = ["sha", "shan", "tao", "jiu"],
							count = get
								.info("old_mbweizhuang")
								.getFaceupCards(player)
								.map(card => get.suit(card))
								.toUniqued().length;
						if (count < 4 && !lib.filter.cardDiscardable(card, player, "old_mbweizhuang")) {
							return false;
						}
						for (const name of list) {
							if (player.getStorage("old_mbweizhuang_blocker").includes(name)) {
								continue;
							}
							const vcard = new lib.element.VCard({
								name: name,
								isCard: true,
								storage: { wzxiuge: true },
							});
							if (!filter(vcard, player, event)) {
								continue;
							}
							const subtype = `equip${list.indexOf(name) + 1}`;
							if (subtype == get.subtype(card, player)) {
								return true;
							}
						}
						return false;
					},
					popname: true,
					ignoreMod: true,
					position: "he",
					log: false,
					check(card) {
						const player = get.player();
						if (_status.event.type === "phase") {
							const name = ["sha", "shan", "tao", "jiu"][get.subtype(card, player)?.slice(5) - 1];
							if (name) {
								const vcard = get.autoViewAs({ name: name, isCard: true, storage: { wzxiuge: true } });
								if (player.getUseValue(vcard) > 0) {
									return 14 - get.value(card);
								}
							}
							return 0;
						}
						return 1;
					},
					prompt(event, player) {
						return get.skillInfoTranslation("old_mbweizhuang_xiugex", player);
					},
					async precontent(event, trigger, player) {
						const name = event.result.card?.name;
						let nature = event.result.card?.nature;
						const cards = event.result.cards;
						const parent = event.getParent();
						if (parent == null) {
							return;
						}
						if (name === "sha" && get.subtype(cards[0], player) === "equip1") {
							const list = [null].concat(lib.inpile_nature).filter(nature => {
								const vcard = { name: "sha", isCard: true, storage: { wzxiuge: true } };
								if (nature) {
									vcard.nature = nature;
								}
								return parent.filterCard(get.autoViewAs(vcard), player, parent);
							});
							if (list.length > 1) {
								const result = await player
									.chooseControl({
										prompt: "绣阁：请选择视为使用的【杀】",
										controls: list.map(nature => nature || "普通杀"),
									})
									.forResult();
								nature = result.control === "普通杀" ? null : result.control;
							} else {
								nature = list[0];
							}
						}
						player.addTempSkill("old_mbweizhuang_blocker");
						player.markAuto("old_mbweizhuang_blocker", name);
						parent.addCount = false;
						const count = get
							.info("old_mbweizhuang")
							.getFaceupCards(player)
							.map(card => get.suit(card))
							.toUniqued().length;
						if (count >= 4) {
							player.logSkill("old_mbweizhuang_xiuge", null, null, null, [get.rand(1, 2)]);
							await player.showCards(cards, `${get.translation(player)}发动了【褽装】`);
						} else {
							const index = ["sha", "jiu", "tao", "shan"].indexOf(name) + 3;
							player.logSkill("old_mbweizhuang_xiuge", null, null, null, [index]);
							await player.modedDiscard({ cards });
						}
						const vcard = { name: name, isCard: true, storage: { wzxiuge: true } };
						if (nature) {
							vcard.nature = nature;
						}
						event.result.card = get.autoViewAs(vcard);
						event.result.cards = [];
						player
							.when("useCardAfter")
							.filter(evt => evt.getParent() === event.getParent())
							.step(async (event, trigger, player) => {
								const card = get.cardPile(card => get.suit(card) == get.suit(cards[0]));
								if (card) {
									await player.gain({
										cards: [card],
										animate: "gain2",
									});
								}
							});
					},
					locked: false,
					mod: {
						cardUsable(card, player) {
							if (card?.storage?.wzxiuge) {
								return Infinity;
							}
						},
					},
					ai: {
						order: 3,
						result: {
							player(player) {
								if (_status.event.dying) {
									return get.attitude(player, _status.event.dying);
								}
								return 1;
							},
						},
					},
				},
				blocker: {
					charlotte: true,
					onremove: true,
				},
			},
		},

		//手杀孟达
		old_mbjili: {
			audio: "mbjili",
			logAudio: () => ["mbjili1.mp3", "mbjili2.mp3"],
			trigger: {
				global: "phaseBegin",
			},
			filter(event, player) {
				return player.inRange(event.player) && player.getStorage("old_mbjili").length < 4;
			},
			async cost(event, trigger, player) {
				const list = [0, 1, 2, 3].filter(num => !player.getStorage("old_mbjili").includes(num));
				list.add("cancel2");
				const result = await player
					.chooseControl(list)
					.set("prompt", get.prompt2(event.skill, trigger.player))
					.set("ai", () => {
						const player = get.player(),
							target = get.event().getTrigger().player;
						if (get.attitude(player, target) > 0) {
							return "cancel2";
						}
						return [0, 1, 2, 3].filter(num => !player.getStorage("old_mbjili").includes(num)).randomGet();
					})
					.forResult();
				event.result = {
					bool: result.control != "cancel2",
					cost_data: result.control,
					targets: [trigger.player],
				};
			},
			async content(event, trigger, player) {
				const num = event.cost_data;
				player.markAuto(event.name, num);
				player.addTempSkill("old_mbjili_used", "roundStart");
				if (!trigger.old_mbjili) {
					trigger.old_mbjili = {};
				}
				trigger.old_mbjili[player.playerid] = num;
				player.addTempSkill("old_mbjili_effect");
			},
			subSkill: {
				effect: {
					audio: "mbjili",
					trigger: {
						global: "phaseJieshuBegin",
					},
					charlotte: true,
					forced: true,
					locked: false,
					filter(event, player) {
						const evt = event.getParent("phase", true);
						return typeof evt?.old_mbjili?.[player.playerid] == "number";
					},
					logAudio(event, player) {
						const evt = event.getParent("phase", true),
							num = evt.old_mbjili[player.playerid],
							count = evt.player.getHistory("useCard", evt => evt?.targets?.includes(player)).length;
						if (count < num) {
							return ["mbjili7.mp3", "mbjili8.mp3", "mbjili9.mp3"];
						}
						if (count > num) {
							return ["mbjili5.mp3", "mbjili6.mp3"];
						}
						return ["mbjili3.mp3", "mbjili4.mp3"];
					},
					logTarget: "player",
					async content(event, trigger, player) {
						const evt = trigger.getParent("phase", true),
							num = evt.old_mbjili[player.playerid],
							count = evt.player.getHistory("useCard", evt => evt?.targets?.includes(player)).length;
						if (count < num) {
							if (num < 4) {
								await player.draw(4 - num);
							}
						} else if (count == num) {
							if (num > 0 && player.countCards("he")) {
								await player.chooseToGive(evt.player, num, true, "he");
							}
						} else {
							const card = { name: "sha", isCard: true };
							if (player.canUse(card, evt.player, false)) {
								const { bool } = await player
									.chooseBool("积戾", `是否对${get.translation(evt.player)}视为使用一张杀？`)
									.set("choice", get.effect(evt.player, card, player, player) > 0)
									.forResult();
								if (bool) {
									await player.useCard(card, evt.player, false);
								}
							}
						}
					},
				},
				used: {
					charlotte: true,
					onremove(player) {
						player.setStorage("old_mbjili", []);
					},
				},
			},
		},

		//手杀SP曹操
		old_mblingfa: {
			audio: "mblingfa",
			trigger: { global: "roundStart" },
			filter(event, player) {
				return game.roundNumber < 3 || player.hasSkill("old_mblingfa", null, false, false);
			},
			async cost(event, trigger, player) {
				switch (game.roundNumber) {
					case 1: {
						event.result = await player.chooseBool(get.prompt(event.skill), "本轮其他角色使用【杀】时，其需弃置一张牌，否则你对其造成1点伤害").forResult();
						break;
					}
					case 2: {
						event.result = await player.chooseBool(get.prompt(event.skill), "本轮其他角色使用【桃】结算结束后，其需交给你一张牌，否则你对其造成1点伤害").forResult();
						break;
					}
					default: {
						event.result = { bool: true };
					}
				}
			},
			async content(event, trigger, player) {
				switch (game.roundNumber) {
					case 1:
						player.line(game.filterPlayer(current => current !== player).sortBySeat());
						player.addTempSkill(`${event.name}_sha`, "roundStart");
						break;
					case 2:
						player.line(game.filterPlayer(current => current !== player).sortBySeat());
						player.addTempSkill(`${event.name}_tao`, "roundStart");
						break;
					default:
						await player.changeSkills(lib.skill[event.name].derivation, [event.name]);
						break;
				}
			},
			derivation: ["sbjianxiong"],
			subSkill: {
				sha: {
					charlotte: true,
					audio: "mblingfa",
					trigger: { global: "useCard" },
					filter(event, player) {
						return player !== event.player && event.card.name === "sha";
					},
					forced: true,
					logTarget: "player",
					async content(event, trigger, player) {
						await game.delayx();
						const target = event.targets[0];
						const result = await target
							.chooseToDiscard("he", "令法：弃置一张牌，或受到来自" + get.translation(player) + "的1点伤害")
							.set("goon", get.damageEffect(target, player, target) < 0)
							.set("ai", function (card) {
								if (!_status.event.goon) {
									return 0;
								}
								return 8 - get.value(card);
							})
							.forResult();
						if (!result?.bool) {
							await target.damage();
						}
					},
					mark: true,
					marktext: '<span style="text-decoration: line-through;">杀</span>',
					intro: { content: "其他角色使用【杀】时，其需弃置一张牌，否则你对其造成1点伤害。" },
				},
				tao: {
					charlotte: true,
					audio: "mblingfa",
					trigger: { global: "useCardAfter" },
					filter(event, player) {
						return player !== event.player && event.card.name === "tao";
					},
					forced: true,
					logTarget: "player",
					async content(event, trigger, player) {
						await game.delayx();
						const target = event.targets[0];
						const result = await target
							.chooseToGive("he", player, "令法：交给" + get.translation(player) + "一张牌，否则受到来自其的1点伤害")
							.set("goon", get.damageEffect(target, player, target) < 0)
							.set("ai", function (card) {
								if (!_status.event.goon) {
									return 0;
								}
								return 8 - get.value(card);
							})
							.forResult();
						if (!result?.bool) {
							await target.damage();
						}
					},
					mark: true,
					marktext: '<span style="text-decoration: line-through;">桃</span>',
					intro: { content: "其他角色使用【桃】结算结束后，其需交给你一张牌，否则你对其造成1点伤害。" },
				},
			},
		},

		//吴珂
		old_mbzhuguo: {
			audio: "mbzhuguo",
			logAudio: index => (typeof index === "number" ? "mbzhuguo" + index + ".mp3" : 2),
			usable: 1,
			enable: "phaseUse",
			filterTarget: true,
			async content(event, trigger, player) {
				const target = event.targets[0];
				const num = target.maxHp - target.countCards("h");
				if (num > 0) {
					await target.draw(num);
				} else if (num < 0 && target.countDiscardableCards(target, "h") > 0) {
					await target.chooseToDiscard("h", -num, true, "allowChooseAll");
				}
				const isDraw = target.hasHistory("gain", evt => evt.getParent().name == "draw" && evt.getParent(2) == event);
				if (!isDraw && target.isDamaged()) {
					await target.recover();
				}
				//按描述来说是因此成为，所以必须得是调整前不是最多，而且还必须要有摸牌且最后是最多，共三个条件（官方实际的结算也是这么回事）
				if (target.isMaxHandcard()) {
					const result = await player
						.chooseTarget("助国：选择一名其他角色，令" + get.translation(target) + "选择是否对其使用一张无距离限制的【杀】", (card, player, targetx) => ![player, get.event().target].includes(targetx))
						.set("ai", targetz => {
							let player = get.player(),
								target = get.event().target;
							return get.effect(targetz, { name: "sha" }, target, player);
						})
						.set("target", target)
						.forResult();
					if (result.bool) {
						player.logSkill("old_mbzhuguo", [result.targets[0]], null, null, [3]);
						await target
							.chooseToUse(
								function (card, player, event) {
									return get.name(card, player) === "sha" && lib.filter.filterCard.apply(this, arguments);
								},
								`助国：是否对${get.translation(result.targets[0])}使用【杀】？`
							)
							.set("filterTarget", function (card, player, target) {
								const sourcex = get.event().sourcex;
								if (target != sourcex && !ui.selected.targets.includes(sourcex)) {
									return false;
								}
								return lib.filter.targetEnabled.apply(this, arguments);
							})
							.set("addCount", false)
							.set("sourcex", result.targets[0]);
					}
				}
			},
			ai: {
				order: 8,
				result: {
					target(player, target) {
						return target.maxHp - target.countCards("h");
					},
				},
			},
		},
		old_mbanda: {
			audio: "mbanda",
			trigger: { global: "dying" },
			usable: 1,
			check: (event, player) => get.attitude(player, event.player) > 0,
			filter: event => event.getParent().name == "damage" && event.getParent().source?.isIn(),
			logTarget: "player",
			async content(event, trigger, player) {
				const source = trigger.getParent().source;
				trigger.player.line(source);
				const result = await source
					.chooseToGive(
						"谙达：交给" + get.translation(trigger.player) + "两张不同颜色牌，否则其回复一点体力",
						(card, source) => {
							const selected = ui.selected.cards;
							if (!selected.length) {
								return true;
							}
							const targetColor = get.color(card, source);
							return !selected.some(selectedCard => get.color(selectedCard, source) === targetColor);
						},
						"he",
						2,
						trigger.player
					)
					.set("complexCard", true)
					.set("ai", card => {
						const player = get.player(),
							source = get.event().source;
						if (["tao", "jiu"].includes(get.name(card, source))) {
							return 0;
						}
						if (get.attitude(player, source) > 0) {
							return 11 - get.value(card);
						}
						return 7 - get.value(card);
					})
					.set("source", source)
					.forResult();
				if (!result.bool) {
					await trigger.player.recover();
				}
			},
		},

		//张布
		old_mbchengxiong: {
			audio: "mbchengxiong",
			trigger: {
				player: "useCardToTargeted",
			},
			locked: false,
			filter(event, player) {
				if (get.type2(event.card) != "trick") return false;
				if (player === event.target) return false;
				const num = lib.skill.old_mbchengxiong.phaseUsed(event, player);
				return game.hasPlayer(current => current.countCards("he") >= num);
			},
			phaseUsed(event, player) {
				let phase = null;
				for (let i of lib.phaseName) {
					if (event.getParent(i, true)) {
						phase = i;
						break;
					}
				}
				if (!phase) return 0;
				return player.getHistory("useCard", evt => evt.getParent(phase) == event.getParent(phase)).length;
			},
			async cost(event, trigger, player) {
				const num = lib.skill.old_mbchengxiong.phaseUsed(trigger, player);
				event.result = await player
					.chooseTarget(get.prompt2("old_mbchengxiong"), function (card, player, target) {
						const num = get.event().num;
						return target.countCards("he") >= num;
					})
					.set("num", num)
					.set("color", get.color(trigger.card))
					.set("ai", function (target) {
						let player = get.player(),
							eff = get.effect(target, { name: "guohe_copy2" }, player, player);
						const color = get.event().color;
						if (target.getCards("e").some(card => get.color(card) == color)) eff += get.damageEffect(target, player, player) / 2;
						return eff;
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				const result = await player
					.discardPlayerCard("he", target, true)
					.set("ai", function (button) {
						let val = get.buttonValue(button);
						if (get.attitude(_status.event.player, get.owner(button.link)) > 0) val *= -1;
						if (get.position(button.link) == "e" && get.color(button.link) == get.event().color) return (val *= 2);
						return val;
					})
					.set("color", get.color(trigger.card))
					.forResult();
				if (result.bool && get.color(result.links[0]) == get.color(trigger.card)) await target.damage();
			},
			mod: {
				aiOrder(player, card, num) {
					if (get.type2(card) == "trick") return num + 10;
				},
			},
		},
		old_mbwangzhuang: {
			audio: "mbwangzhuang",
			trigger: {
				global: "damageEnd",
			},
			filter(event, player) {
				if (event.card) return false;
				return [event.source, event.player].includes(player);
			},
			logTarget(event, player) {
				return _status.currentPhase || player;
			},
			async content(event, trigger, player) {
				await player.draw(2);
				if (_status.currentPhase) _status.currentPhase.addTempSkill("fengyin");
			},
		},

		//友徐庶
		old_friendxiaxing: {
			audio: "friendxiaxing",
			trigger: {
				global: "phaseBefore",
				player: "enterGame",
			},
			filter(event, player) {
				if (event.name === "phase") return game.phaseNumber === 0;
				return true;
			},
			forced: true,
			locked: true,
			async content(event, trigger, player) {
				const card = game.createCard2("xuanjian", "spade", 9);
				await player.gain([card], "gain2");
				await player.chooseUseTarget(card, true, false);
			},
			group: "old_friendxiaxing_gain",
			subSkill: {
				gain: {
					audio: "riendxiaxing",
					trigger: {
						global: ["loseEnd", "equipEnd", "addJudgeEnd", "gainEnd", "loseAsyncEnd", "addToExpansionEnd"],
					},
					filter(event, player) {
						if (!player.getStorage("friendqihui").length) return false;
						return event.getd()?.some(i => i.name == "xuanjian");
					},
					async cost(event, trigger, player) {
						const storage = player.getStorage("friendqihui");
						const gains = trigger.getd().filter(i => i.name == "xuanjian");
						const { links, bool } = await player
							.chooseButton(["###" + get.prompt("old_friendxiaxing") + '###<div class="text center">移去1枚“启诲”标记，获得' + get.translation(gains) + "</div>", [storage.map(c => [c, get.translation(c)]), "tdnodes"]])
							.set("ai", button => {
								const player = get.player();
								if (player.getVEquip("xuanjian")) return 0;
								return (
									1 +
									Math.random() +
									player.countCards("he", card => {
										return get.type2(card) === button.link && player.hasValueTarget(card);
									})
								);
							})
							.forResult();
						event.result = {
							bool: bool,
							cost_data: links,
						};
					},
					async content(event, trigger, player) {
						player.unmarkAuto("friendqihui", event.cost_data);
						await player.gain(
							trigger.getd().filter(i => i.name == "xuanjian"),
							"gain2"
						);
					},
				},
			},
		},

		//骥张辽
		old_hefeichonglei: {
			audio: "hefeichonglei",
			forced: true,
			trigger: {
				global: ["useCard", "respond"],
			},
			filter(event, player) {
				if (!player.isPhaseUsing()) {
					return false;
				}
				if (!event.respondTo || !Array.isArray(event.respondTo)) {
					return false;
				}
				if (player != event.player && player != event.respondTo[0]) {
					return false;
				}
				if (event.player == event.respondTo[0]) {
					return false;
				}
				const target = event.player == player ? event.respondTo[0] : event.player;
				return target.countGainableCards(player, "he");
			},
			logTarget(event, player) {
				if (event.player == player) {
					return event.respondTo[0];
				}
				return event.player;
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
				} = event;
				await player.gainPlayerCard(target, "he", true);
			},
			global: "old_hefeichonglei_wansha",
			subSkill: {
				wansha: {
					enable: ["chooseToUse", "chooseToRespond"],
					filterCard(card, player) {
						const target = get.event()?.getParent("phaseUse", true, true)?.player;
						if (!target || !target.hasSkill("old_hefeichonglei") || target == player || player.isDying()) {
							return false;
						}
						if (lib.skill.old_hefeiheyuzhangliao.hasYuejin(target)) {
							return true;
						}
						return get.name(card) != "sha";
					},
					position: "hs",
					viewAs: {
						name: "shan",
					},
					viewAsFilter(player) {
						const target = get.event()?.getParent("phaseUse", true, true)?.player;
						if (!target || !target.hasSkill("old_hefeichonglei") || target == player || player.isDying()) {
							return false;
						}
						if (
							player.countCards("hs", card => {
								if (lib.skill.old_hefeiheyuzhangliao.hasYuejin(target)) {
									return true;
								}
								return get.name(card) != "sha";
							})
						) {
							return true;
						}
						return false;
					},
					prompt() {
						const target = get.event()?.getParent("phaseUse", true, true)?.player;
						if (!target || !target.hasSkill("old_hefeichonglei")) {
							return "";
						}
						if (lib.skill.old_hefeiheyuzhangliao.hasYuejin(target)) {
							return "将一张手牌当作闪使用或打出";
						}
						return "将一张非【杀】手牌当作闪使用或打出";
					},
					check(card) {
						const val = get.value(card);
						if (_status.event.name == "chooseToRespond") {
							return 1 / Math.max(0.1, val);
						}
						return 5 - val;
					},
					locked: false,
					ai: {
						respondShan: true,
						skillTagFilter(player) {
							const target = get.event()?.getParent("phaseUse", true, true)?.player;
							if (!target || !target.hasSkill("old_hefeichonglei") || target == player || player.isDying()) {
								return false;
							}
							if (
								!player.countCards("hs", card => {
									if (lib.skill.old_hefeiheyuzhangliao.hasYuejin(target)) {
										return true;
									}
									return get.name(card) != "sha";
								})
							) {
								return false;
							}
						},
					},
					mod: {
						cardEnabled(card, player) {
							if (get.name(card) == "shan" || player.isDying()) {
								return;
							}
							const target = get.event()?.getParent("phaseUse", true, true)?.player;
							if (!target || !target.hasSkill("old_hefeichonglei") || target == player) {
								return;
							}
							const hs = player.getCards("hs", card => {
								if (lib.skill.old_hefeiheyuzhangliao.hasYuejin(target)) {
									return true;
								}
								return get.name(card) != "sha";
							});
							if ("cards" in card && Array.isArray(card.cards) && card.cards.containsSome(...hs)) {
								return false;
							}
						},
						cardRespondable(card, player) {
							if (get.name(card) == "shan" || player.isDying() || get.event().skill == "old_hefeichonglei_wansha") {
								return;
							}
							const target = get.event()?.getParent("phaseUse", true, true)?.player;
							if (!target || !target.hasSkill("old_hefeichonglei") || target == player) {
								return;
							}
							const hs = player.getCards("hs", card => {
								if (lib.skill.old_hefeiheyuzhangliao.hasYuejin(target)) {
									return true;
								}
								return get.name(card) != "sha";
							});
							if ("cards" in card && Array.isArray(card.cards) && card.cards.containsSome(...hs)) {
								return false;
							}
						},
						cardSavable(card, player) {
							if (get.name(card) == "shan" || player.isDying()) {
								return;
							}
							const target = get.event()?.getParent("phaseUse", true, true)?.player;
							if (!target || !target.hasSkill("old_hefeichonglei") || target == player) {
								return;
							}
							const hs = player.getCards("hs", card => {
								if (lib.skill.old_hefeiheyuzhangliao.hasYuejin(target)) {
									return true;
								}
								return get.name(card) != "sha";
							});
							if ("cards" in card && Array.isArray(card.cards) && card.cards.containsSome(...hs)) {
								return false;
							}
						},
					},
				},
			},
		},
		old_hefeidangshi: {
			audio: "hefeidangshi",
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				return get.is.damageCard(event.card) && event.targets?.some(target => target !== player && target.isIn());
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget({
						prompt: get.prompt2(event.skill),
						filterTarget(card, player, target) {
							return get.event().targets.includes(target);
						},
						ai(target) {
							const player = get.player();
							if (get.attitude(player, target) > 0) {
								return 0;
							}
							if (!target.countCards("he")) {
								return get.damageEffect(target, player, player);
							}
							return 10 / target.countCards("he");
						},
					})
					.set(
						"targets",
						trigger.targets.filter(target => target !== player && target.isIn())
					)
					.forResult();
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
					name,
				} = event;
				const getNum = player => {
					let num = Math.max(1, player.countMark(`old_hefeidangshi_count`));
					if (lib.skill.old_hefeiheyuzhangliao.hasLidian(player)) {
						num = 3;
					}
					return num;
				};
				const list = [
					["useCard", `对${get.translation(player)}使用一张非转化且非虚拟的【${get.translation(trigger.card.name)}】`],
					["discard", `弃置${get.cnNumber(getNum(player))}张牌`],
					["damage", `${get.translation(player)}对你造成1点伤害`],
				];
				const canChoose = list
					.map(info => info[0])
					.filter(info => {
						switch (info) {
							case "useCard": {
								return (
									target.countCards("hs", card => {
										if (get.name(card) != trigger.card.name) {
											return false;
										}
										return target.canUse(card, player);
									}) > 0
								);
							}
							case "discard": {
								const num = getNum(player);
								return target.countDiscardableCards(target, "he") >= num;
							}
							default: {
								return true;
							}
						}
					});
				const result =
					canChoose.length > 1
						? await target
								.chooseButton({
									createDialog: ["荡势：请选择一项", [list, "textbutton"]],
									forced: true,
									filterButton(button) {
										return get.event().canChoose?.includes(button.link);
									},
									ai(button) {
										const { player, getNum } = get.event(),
											trigger = get.event().getTrigger();
										if (button.link == "useCard") {
											const cards = player.getCards("hs", card => {
												if (get.name(card) != trigger.card.name) {
													return false;
												}
												return player.canUse(card, trigger.player);
											});
											const check = card => get.effect(trigger.player, card, player, player);
											return cards.length ? check(cards.maxBy(check)) : 0;
										}
										if (button.link == "discard") {
											return get.effect(player, { name: "guohe_copy2" }, player, player) / getNum;
										}
										return get.damageEffect(player, trigger.player, player);
									},
								})
								.set("getNum", getNum(player))
								.set("canChoose", canChoose)
								.forResult()
						: {
								bool: true,
								links: canChoose,
							};
				if (!result?.bool || !result.links?.length) {
					return;
				}
				const type = result.links[0];
				const index = ["useCard", "discard", "damage"].indexOf(type);
				game.log(target, "选择了", "#g【荡势】", "的", "#y选项" + get.cnNumber(index + 1, true));
				switch (type) {
					case "useCard": {
						await target
							.chooseToUse({
								filterCard(card, player, event) {
									if (get.itemtype(card) != "card" || get.name(card) != get.event().cardx) {
										return false;
									}
									return lib.filter.filterCard.apply(this, arguments);
								},
								prompt: `荡势：对${get.translation(player)}使用一张非转化且非虚拟的【${get.translation(trigger.card.name)}】`,
								addCount: false,
								forced: true,
								filterTarget(card, player, target) {
									if (target != get.event().sourcex) {
										return false;
									}
									return lib.filter.filterTarget.apply(this, arguments);
								},
							})
							.set("targetRequired", true)
							.set("complexTarget", true)
							.set("cardx", trigger.card.name)
							.set("sourcex", player);
						break;
					}
					case "discard": {
						const num = Math.min(target.countDiscardableCards(target, "he"), getNum(player));
						player.addMark(`${name}_count`, 1, false);
						player.addTempSkill(`${name}_count`, "roundStart");
						if (num > 0) {
							await target.chooseToDiscard({
								position: "he",
								forced: true,
								selectCard: num,
								allowChooseAll: true,
							});
						}
						break;
					}
					default: {
						await target.damage();
					}
				}
				const bool = !player.getStorage("old_hefeidangshi_choices").includes(type);
				if (bool) {
					for (const name of lib.phaseName) {
						const evt = event.getParent(name);
						if (!evt || evt.name != name) {
							continue;
						}
						player.addTempSkill("old_hefeidangshi_choices", name + "After");
						player.markAuto("old_hefeidangshi_choices", [type]);
						await player.draw();
						player.addTempSkill("old_hefeidangshi_effect", name + "After");
						player.addMark("old_hefeidangshi_effect", 1, false);
						break;
					}
				}
			},
			subSkill: {
				count: { charlotte: true, onremove: true },
				effect: {
					charlotte: true,
					onremove: true,
					intro: { content: "本阶段出杀次数+#" },
					mod: {
						cardUsable(card, player, num) {
							if (card.name == "sha") {
								return num + player.countMark("old_hefeidangshi_effect");
							}
						},
					},
				},
				choices: {
					charlotte: true,
					onremove: true,
					marktext: "势",
					intro: {
						content: (storage, player) =>
							`本阶段【荡势】已执行选项：${storage
								.map(item => {
									const index = ["useCard", "discard", "damage"].indexOf(item);
									return `选项${get.cnNumber(index + 1, true)}`;
								})
								.join("、")}`,
					},
				},
			},
		},
		old_hefeiheyuzhangliao: {
			audio: "hefeiheyuzhangliao",
			locked: true,
			ai: {
				combo: ["old_hefeichonglei", "old_hefeidangshi"],
			},
			// 只写本体名，靠 isFriendOf 里 get.nameList().endsWith 认人：old_ / characterx_ 等变体自动算作在场
			friendOf(player, name) {
				const friend = get.info("friendgongli");
				if (!friend || typeof friend.isFriendOf !== "function") {
					return false;
				}
				return friend.isFriendOf(player, name);
			},
			// 合御①：同阵营的骥乐进在场；合御②：同阵营的骥李典在场
			hasYuejin(player) {
				return player.hasSkill("old_hefeiheyuzhangliao") && lib.skill.old_hefeiheyuzhangliao.friendOf(player, "hefei_yuejin");
			},
			hasLidian(player) {
				return player.hasSkill("old_hefeiheyuzhangliao") && lib.skill.old_hefeiheyuzhangliao.friendOf(player, "hefei_lidian");
			},
		},

		//蒋干
		old_spdaoshu: {
			audio: "mbdaoshu",
			logAudio: () => 1,
			trigger: { global: "phaseUseBegin" },
			filter(event, player) {
				return !player.hasSkill("old_spdaoshu_used") && event.player !== player && event.player.countCards("h") > 0;
			},
			check: () => true,
			logTarget: "player",
			prompt2: "令其视为使用一张【酒】，然后由其声明一个基本牌的牌名，你判断其手牌区内是否有该牌名的牌。",
			async content(event, trigger, player) {
				const target = trigger.player;
				player.addTempSkill("old_spdaoshu_used", "roundStart");
				await target.useCard({ name: "jiu", isCard: true }, target);
				const list = get.inpileVCardList(info => info[0] === "basic" && !info[3]);
				const result = await target
					.chooseButton(["盗书：声明一个基本牌的牌名", [list, "vcard"]], true)
					.set("ai", () => 0.1 + Math.random())
					.forResult();
				if (!result?.bool || !result.links?.length) {
					return;
				}
				const name = result.links[0][2];
				game.log(target, "声明了", `#g【${get.translation(name)}】`);
				const has = target.getCards("h").some(card => get.name(card) === name);
				const guess = await player
					.chooseControl("有", "没有")
					.set("prompt", `盗书：判断${get.translation(target)}的手牌区内是否有【${get.translation(name)}】`)
					.set("ai", () => (Math.random() < 0.5 ? 0 : 1))
					.forResult();
				const correct = (guess?.control === "有") === has;
				game.log(player, "判断", correct ? "#g正确" : "#y错误");
				game.broadcastAll(correct => {
					if (lib.config.background_speak) {
						game.playAudio("skill", correct ? "mbdaoshu2" : "mbdaoshu3");
					}
				}, correct);
				if (correct) {
					const cards = target.getGainableCards(player, "h").randomGets(5);
					if (cards.length) {
						await player.gain(cards, "giveAuto");
					}
				} else {
					game.broadcastAll((player, target) => player.setStorage("old_spdaoshu_ban", target), player, target);
					player.addTempSkill("old_spdaoshu_ban");
				}
			},
			subSkill: {
				used: {
					charlotte: true,
				},
				ban: {
					charlotte: true,
					onremove: true,
					getSource(event) {
						if (!event || typeof event.getParent != "function") {
							event = get.event();
						}
						return event?.getParent("useCard", true, true);
					},
					isBanned(player, event) {
						const target = player.storage.old_spdaoshu_ban;
						if (!target || _status.currentPhase !== target) {
							return false;
						}
						const source = lib.skill.old_spdaoshu_ban.getSource(event);
						return !!source?.player && source.player.playerid === target.playerid;
					},
					mod: {
						cardEnabled(card, player, event) {
							if (!event || typeof event.getParent != "function") {
								event = get.event();
							}
							if (!["respondShan", "wuxie"].includes(event?.type)) {
								return;
							}
							if (lib.skill.old_spdaoshu_ban.isBanned(player, event)) {
								return false;
							}
						},
						cardRespondable(card, player) {
							if (lib.skill.old_spdaoshu_ban.isBanned(player)) {
								return false;
							}
						},
					},
				},
			},
		},

		//王经
		old_mbjiejian: {
			audio: "mbjiejian",
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			filter(event, player) {
				return player.countCards("h");
			},
			async cost(event, trigger, player) {
				if (_status.connectMode)
					game.broadcastAll(function () {
						_status.noclearcountdown = true;
					});
				const give_map = {};
				let used = [];
				do {
					const result = await player
						.chooseCardTarget({
							filterCard(card) {
								return get.itemtype(card) == "card" && !card.hasGaintag("old_mbjiejian_tag");
							},
							filterTarget: lib.filter.notMe,
							selectCard: [1, Infinity],
							prompt: used.length ? "是否继续分配手牌？" : get.prompt("old_mbjiejian"),
							prompt2: "请选择要分配的卡牌和目标",
							ai1(card) {
								if (!ui.selected.cards.length) return 8 - get.value(card);
								return 0;
							},
							ai2(target) {
								let player = _status.event.player,
									card = ui.selected.cards[0];
								let val = get.value(card),
									att = get.attitude(player, target);
								if (val <= 4) {
									if (get.event().used.includes(target)) return 0;
									return 1 / target.getUseValue(card);
								}
								return att * (target.getUseValue(card) + 4);
							},
						})
						.set("used", used)
						.forResult();
					if (result.bool && result.targets.length) {
						const id = result.targets[0].playerid,
							map = give_map;
						if (!map[id]) map[id] = [];
						map[id].addArray(result.cards);
						player.addGaintag(result.cards, "old_mbjiejian_tag");
						used.addArray(result.targets);
					} else break;
				} while (player.countCards("h"));
				if (_status.connectMode) {
					game.broadcastAll(function () {
						delete _status.noclearcountdown;
						game.stopCountChoose();
					});
				}
				const list = [],
					targets = [];
				for (const i in give_map) {
					const source = (_status.connectMode ? lib.playerOL : game.playerMap)[i];
					player.line(source, "green");
					if (player !== source && (get.mode() !== "identity" || player.identity !== "nei")) player.addExpose(0.2);
					targets.push(source);
					list.push([source, give_map[i]]);
				}
				event.result = {
					bool: list.length > 0,
					targets: targets,
					cost_data: list,
				};
			},
			logAudio: () => 1,
			async content(event, trigger, player) {
				const list = event.cost_data;
				await game
					.loseAsync({
						gain_list: list,
						player: player,
						cards: list.map(i => i[1]).flat(),
						giver: player,
						animate: "giveAuto",
					})
					.setContent("gaincardMultiple");
				for (let target of event.targets) {
					let num = target.hp - target.countMark("old_mbjiejian_mark");
					target.addMark("old_mbjiejian_mark", num, false);
				}
			},
			group: ["old_mbjiejian_liuli", "old_mbjiejian_remove"],
			subSkill: {
				liuli: {
					audio: "mbjiejian2.mp3",
					trigger: {
						global: "useCardToTarget",
					},
					filter(event, player) {
						if (event.player == player || get.type(event.card) == "equip") {
							return false;
						}
						if (!event.targets || event.targets.length != 1) {
							return false;
						}
						if (!event.targets[0].hasMark("old_mbjiejian_mark")) {
							return false;
						}
						return true;
					},
					prompt2: "将此牌转移给自己",
					check(event, player) {
						return get.effect(player, event.card, event.player, player) >= get.effect(event.targets[0], event.card, event.player, player);
					},
					logTarget: "target",
					async content(event, trigger, player) {
						const evt = trigger.getParent();
						evt.triggeredTargets2.removeArray(event.targets);
						evt.targets.removeArray(event.targets);
						if (lib.filter.targetEnabled2(trigger.card, trigger.player, player)) evt.targets.push(player);
						await player.draw();
					},
				},
				remove: {
					audio: "mbjiejian3.mp3",
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					filter(event, player) {
						return event.player.hasMark("old_mbjiejian_mark");
					},
					logTarget: "player",
					async content(event, trigger, player) {
						const target = event.targets[0],
							num = target.countMark("old_mbjiejian_mark");
						target.removeMark("old_mbjiejian_mark", num, false);
						if (target.hp >= num) await player.draw(2);
					},
				},
				mark: {
					intro: {
						content: "获得“节谏”时的体力值：$",
					},
				},
			},
		},

		//SP毌丘俭
		old_mbcuizhen: {
			trigger: {
				global: "phaseBefore",
				player: "enterGame",
			},
			filter(event, player) {
				return (
					(event.name != "phase" || game.phaseNumber == 0) &&
					game.hasPlayer(current => {
						return current !== player && current.hasEnabledSlot(1);
					})
				);
			},
			async cost(event, trigger, player) {
				const num = 3;
				event.result = await player
					.chooseTarget(get.prompt("old_mbcuizhen"), "废除至多" + get.cnNumber(num) + "名其他角色的武器栏", [1, num], (card, player, target) => {
						return target !== player && target.hasEnabledSlot(1);
					})
					.set("ai", target => {
						const player = get.event().player;
						return (1 - get.attitude(player, target)) * Math.sqrt(get.distance(player, target));
					})
					.forResult();
			},
			group: ["old_mbcuizhen_inphase", "old_mbcuizhen_draw"],
			async content(event, trigger, player) {
				const targets = event.targets.slice().sortBySeat();
				for (const target of targets) {
					if (target.identityShown) {
						if (get.mode() != "identity" || player.identity != "nei") player.addExpose(0.3);
					}
					await target.disableEquip(1);
				}
				await game.delay();
			},
			subSkill: {
				inphase: {
					audio: "mbcuizhen",
					trigger: {
						player: "useCardToPlayered",
					},
					filter(event, player) {
						if (!player.isPhaseUsing()) return false;
						if (!get.is.damageCard(card)) return false;
						const target = event.target;
						return target !== player && target.countCards("h") >= target.getHp() && target.hasEnabledSlot(1);
					},
					prompt2: "废除其的武器栏",
					logTarget: "target",
					check(event, player) {
						return get.attitude(player, event.target) <= 0;
					},
					async content(event, trigger, player) {
						await trigger.target.disableEquip(1);
						await game.delayx();
					},
				},
				draw: {
					audio: "mbcuizhen",
					trigger: { player: "phaseDrawBegin2" },
					forced: true,
					locked: false,
					filter(event, player) {
						return !event.numFixed;
					},
					async content(event, trigger, player) {
						trigger.num += Math.min(
							4,
							game.countPlayer(current => {
								return current.countDisabledSlot(1);
							}) + 1
						);
					},
				},
			},
		},

		//李遗
		old_jiaohua: {
			onremove: true,
			audio: "twjiaohua",
			enable: "phaseUse",
			usable: 4,
			chooseButton: {
				dialog(event, player) {
					return ui.create.dialog("###教化###选择一种牌的类型，令一名角色从牌堆获得此类型的一张牌");
				},
				chooseControl(event, player) {
					var list = ["basic", "trick", "equip"].filter(type => !player.getStorage("old_jiaohua").includes(type));
					list.push("cancel2");
					return list;
				},
				check(event, player) {
					var list = ["trick", "equip", "basic"].filter(type => !player.getStorage("old_jiaohua").includes(type));
					return list[0];
				},
				backup(result, player) {
					return {
						type: result.control,
						audio: "twjiaohua",
						filterCard: () => false,
						selectCard: -1,
						filterTarget: true,
						async content(event, trigger, player) {
							var type = lib.skill.old_jiaohua_backup.type;
							var card = get.cardPile2(card => get.type2(card) == type);
							if (card) {
								await event.target.gain(card, "gain2");
							} else {
								game.log("但牌堆里已经没有", "#y" + get.translation(type) + "牌", "了！");
							}
							player.markAuto("old_jiaohua", [lib.skill.old_jiaohua_backup.type]);
							if (!["basic", "trick", "equip"].some(type => !player.getStorage("old_jiaohua").includes(type))) {
								player.popup("教化");
								player.unmarkAuto("old_jiaohua", player.getStorage("old_jiaohua"));
								game.log(player, "清空了", "#g【教化】", "记录");
							}
						},
						ai: {
							result: { target: 1 },
						},
					};
				},
				prompt(result, player) {
					return "令一名角色从牌堆中获得一张" + get.translation(result.control) + "牌";
				},
			},
			ai: {
				order: 7,
				result: { player: 1 },
			},
			intro: { content: "已记录$牌" },
		},

		//杨阜
		old_jiebing: {
			audio: "jiebing",
			trigger: { player: ["damageEnd", "loseAfter"], global: ["loseAsyncAfter"] },
			direct: true,
			forced: true,
			filter(event, player, name) {
				if (name !== "damageEnd") {
					if ((event.relatedEvent || event.getParent())?.name === "useCard") {
						return false;
					}
					if (name === "loseAfter" && event.getParent()?.name === "loseAsync") {
						return false;
					}
					//只认手牌：loseAfter 直接读事件自身的 hs（gain 内部给原主建的那次 lose 带 getlx:false，getl 拿不到）；loseAsyncAfter 读 getl 汇总的 hs
					const lost = name === "loseAfter" ? event.hs : event.getl(player)?.hs;
					if (!lost?.length) {
						return false;
					}
				}
				const source = name === "damageEnd" ? event.source : null;
				return game.hasPlayer(current => current !== player && current !== source && current.countGainableCards(player, "he") > 0);
			},
			async content(event, trigger, player) {
				const source = event.triggername === "damageEnd" ? trigger.source : null;
				const result = await player
					.chooseTarget("借兵：选择一名其他角色", get.skillInfoTranslation("old_jiebing", null, false), true, (card, player, target) => {
						return player !== target && target !== _status.event.sourcex && target.countGainableCards(player, "he") > 0;
					})
					.set("sourcex", source)
					.set("ai", target => get.effect(target, { name: "shunshou_copy2" }, player, player))
					.forResult();
				if (!result.bool) {
					return;
				}
				const target = result.targets[0];
				player.logSkill("old_jiebing", target);
				if (target.ai.shown > 0) {
					player.addExpose(0.15);
				}
				const cards = target.getGainableCards(player, "he").randomGets(1);
				if (!cards.length) {
					return;
				}
				await player.gain({ cards, source: target, animate: "give" });
				await player.showCards(cards, "借兵");
				const card = cards[0];
				if (get.type(card) === "equip" && get.owner(card) === player && player.hasUseTarget(card)) {
					await player.chooseUseTarget(card, true);
				}
			},
			ai: {
				maixie: true,
				maixie_hp: true,
				effect: {
					target(card, player, target) {
						if (get.tag(card, "damage")) {
							if (player.hasSkillTag("jueqing", false, target)) {
								return [1, -2];
							}
							if (player !== target && !player.getFriends().length) {
								return;
							}
							if (
								game.hasPlayer(current => {
									return current !== player && get.attitude(player, current) > 0 && current.countGainableCards(target, "he") > 0;
								})
							) {
								return [1, 1];
							}
						}
					},
				},
			},
		},
		old_hannan: {
			audio: "hannan",
			enable: "phaseUse",
			usable: 2,
			filter(event, player) {
				return !player.hasSkillTag("noCompareSource");
			},
			filterTarget(card, player, target) {
				return target !== player && player.canCompare(target);
			},
			async content(event, trigger, player) {
				const target = event.target;
				const result = await player.chooseToCompare(target).forResult();
				if (!result.tie) {
					var players = [player, target];
					if (result.bool) {
						players.reverse();
					}
					players[1].line(players[0], "thunder");
					await players[0].damage(players[1], 1);
				}
				const cards = [result.player, result.target].filter(card => card && get.tag(card, "damage") && ["o", "d"].includes(get.position(card, true)));
				if (cards.length) {
					await player.gain({ cards, animate: "gain2" });
				}
			},
			ai: {
				order: 7,
				result: {
					target(player, target) {
						var hs = player.getCards("h").sort(function (a, b) {
							return get.number(b) - get.number(a);
						});
						var ts = target.getCards("h").sort(function (a, b) {
							return get.number(b) - get.number(a);
						});
						if (!hs.length || !ts.length) {
							return 0;
						}
						if (get.number(hs[0]) > get.number(ts[0]) || get.number(hs[0]) - ts.length >= 9 + Math.min(2, player.hp / 2)) {
							return get.sgnAttitude(player, target) * get.damageEffect(target, player, player);
						}
						return 0;
					},
				},
			},
		},

		//手杀陈珪
		old_guimou: {
			audio: "guimou",
			trigger: {
				global: "phaseBefore",
				player: ["enterGame", "phaseEnd", "phaseZhunbeiBegin"],
			},
			filter(event, player, name) {
				if (event.name == "phaseZhunbei" || name == "phaseEnd") return true;
				return event.name != "phase" || game.phaseNumber == 0;
			},
			direct: true,
			locked: true,
			async content(event, trigger, player) {
				if (trigger.name != "phaseZhunbei") {
					player.logSkill("old_guimou");
					var result,
						choiceList = ["惩罚期间使用牌最少的角色", "惩罚期间弃置牌最少的角色", "惩罚期间得到牌最少的角色"];
					if (trigger.name != "phase" || game.phaseNumber == 0) result = { index: get.rand(0, 2) };
					else
						result = await player
							.chooseControl()
							.set("choiceList", choiceList)
							.set("ai", () => get.rand(0, 2))
							.forResult();
					var str = choiceList[result.index];
					game.log(player, "选择", "#g" + str);
					player.addSkill("old_guimou_" + result.index);
					return;
				}
				var targets = [];
				for (var i = 0; i <= 2; i++) {
					var skill = "old_guimou_" + i;
					if (player.hasSkill(skill)) {
						var storage = player.storage[skill],
							nums = storage[0].slice();
						var targetx = nums.sort((a, b) => storage[1][storage[0].indexOf(a)] - storage[1][storage[0].indexOf(b)]);
						targetx = targetx.filter(target => storage[1][storage[0].indexOf(target)] == storage[1][storage[0].indexOf(targetx[0])]);
						targets.addArray(targetx);
						player.removeSkill(skill);
					}
				}
				targets = targets.filter(target => target != player && target.countCards("h"));
				if (targets.length) {
					var result = await player
						.chooseTarget(
							"请选择【诡谋】的目标",
							"观看一名可选择的角色的手牌并选择其中至多三张牌，然后你可以将其中至多两张牌交给另一名其他角色，然后弃置剩余的牌",
							(card, player, target) => {
								return _status.event.targets.includes(target) && target.countCards("h");
							},
							true
						)
						.set("ai", target => {
							return Math.sqrt(Math.min(3, target.countCards("h"))) * get.effect(target, { name: "guohe_copy2" }, player, player);
						})
						.set("targets", targets)
						.forResult();
					if (result.bool) {
						var target = result.targets[0];
						player.logSkill("old_guimou", target);
						player.addExpose(0.3);
						var result2 = await player
							.choosePlayerCard(target, "h", "visible", "<div class='text center'>选择其中至多三张牌，然后你可以将其中至多两张牌交给另一名其他角色，然后弃置剩余的牌</div>", [1, 3], true)
							.set("ai", button => get.value(button.link))
							.forResult();
						if (result2.bool) {
							var cards = result2.links.slice();
							var result3;
							if (!game.hasPlayer(targetx => targetx != player && targetx != target)) result3 = { bool: false };
							else
								result3 = await player
									.chooseCardButton("是否将其中至多两张牌交给另一名其他角色", cards, [1, Math.min(2, cards.length)])
									.set("ai", button => {
										var player = _status.event.player;
										if (!game.hasPlayer(target => target != player && target != _status.event.target && get.attitude(player, target) > 0)) return 0;
										return get.value(button.link, _status.event.player);
									})
									.set("target", target)
									.forResult();
							if (result3.bool) {
								var result4 = await player
									.chooseTarget("请选择获得" + get.translation(result3.links) + "的目标", (card, player, target) => {
										return target != player && target != _status.event.target;
									})
									.set("ai", target => get.attitude(_status.event.player, target))
									.set("target", target)
									.forResult();
								if (result4.bool) {
									var targetx = result4.targets[0];
									player.line(targetx);
									targetx.gain(result3.links, target, "give");
									cards.removeArray(result3.links);
								}
							}
							if (cards.length) target.discard(cards).discarder = player;
						}
					}
				}
			},
			subSkill: {
				0: {
					charlotte: true,
					onremove: true,
					init(player, skill) {
						if (!player.storage[skill]) {
							player.storage[skill] = [[], []];
							var targets = game.filterPlayer(i => i !== player).sortBySeat(player);
							targets.forEach(target => {
								player.storage[skill][0].push(target);
								player.storage[skill][1].push(0);
							});
						}
					},
					mark: true,
					intro: {
						markcount: storage => 0,
						content(storage, player) {
							var str = "当前使用牌数排行榜";
							var lose = storage[1].slice().sort((a, b) => a - b)[0];
							storage[0].forEach(target => {
								str += "<br><li>";
								var score = storage[1][storage[0].indexOf(target)];
								if (score == lose) str += '<span class="texiaotext" style="color:#FF0000">';
								str += " " + get.translation(target) + " ";
								str += score + "张";
								if (score == lose) str += "</span>";
							});
							return str;
						},
					},
					trigger: { global: "useCard1" },
					forced: true,
					popup: false,
					content() {
						var storage = player.storage["old_guimou_0"];
						if (!storage[0].includes(trigger.player)) {
							storage[0].push(trigger.player);
							storage[1].push(0);
						}
						storage[1][storage[0].indexOf(trigger.player)]++;
					},
				},
				1: {
					charlotte: true,
					onremove: true,
					init(player, skill) {
						if (!player.storage[skill]) {
							player.storage[skill] = [[], []];
							var targets = game.filterPlayer(i => i !== player).sortBySeat(player);
							targets.forEach(target => {
								player.storage[skill][0].push(target);
								player.storage[skill][1].push(0);
							});
						}
					},
					mark: true,
					intro: {
						markcount: storage => 0,
						content(storage, player) {
							var str = "当前弃置牌数排行榜";
							var lose = storage[1].slice().sort((a, b) => a - b)[0];
							storage[0].forEach(target => {
								str += "<br><li>";
								var score = storage[1][storage[0].indexOf(target)];
								if (score == lose) str += '<span class="texiaotext" style="color:#FF0000">';
								str += " " + get.translation(target) + " ";
								str += score + "张";
								if (score == lose) str += "</span>";
							});
							return str;
						},
					},
					trigger: { global: ["loseAfter", "loseAsyncAfter"] },
					filter(event, player) {
						return event.type == "discard" && game.hasPlayer(target => event.getl(target).cards2.length);
					},
					forced: true,
					popup: false,
					content() {
						var storage = player.storage["old_guimou_1"];
						var targets = game.filterPlayer(target => trigger.getl(target).cards2.length);
						targets.forEach(target => {
							if (!storage[0].includes(target)) {
								storage[0].push(target);
								storage[1].push(0);
							}
							storage[1][storage[0].indexOf(target)] += trigger.getl(target).cards2.length;
						});
					},
				},
				2: {
					charlotte: true,
					onremove: true,
					init(player, skill) {
						if (!player.storage[skill]) {
							player.storage[skill] = [[], []];
							var targets = game.filterPlayer(i => i !== player).sortBySeat(player);
							targets.forEach(target => {
								player.storage[skill][0].push(target);
								player.storage[skill][1].push(0);
							});
						}
					},
					mark: true,
					intro: {
						markcount: storage => 0,
						content(storage, player) {
							var str = "当前得到牌数排行榜";
							var lose = storage[1].slice().sort((a, b) => a - b)[0];
							storage[0].forEach(target => {
								str += "<br><li>";
								var score = storage[1][storage[0].indexOf(target)];
								if (score == lose) str += '<span class="texiaotext" style="color:#FF0000">';
								str += " " + get.translation(target) + " ";
								str += score + "张";
								if (score == lose) str += "</span>";
							});
							return str;
						},
					},
					trigger: { global: ["gainAfter", "loseAsyncAfter"] },
					forced: true,
					popup: false,
					content() {
						var storage = player.storage["old_guimou_2"];
						var targets = game.filterPlayer(target => trigger.getg(target).length);
						targets.forEach(target => {
							if (!storage[0].includes(target)) {
								storage[0].push(target);
								storage[1].push(0);
							}
							storage[1][storage[0].indexOf(target)] += trigger.getg(target).length;
						});
					},
				},
			},
		},

		//手杀郭照
		old_yichong: {
			initSkill(skill) {
				if (!lib.skill[skill]) {
					lib.skill[skill] = {
						charlotte: true,
						onremove: true,
						mark: true,
						marktext: "雀",
						intro: {
							markcount(storage) {
								return (storage || 0).toString();
							},
							content(storage) {
								return "已被掠夺" + (storage || 0) + "张牌";
							},
						},
					};
					lib.translate[skill] = "易宠";
					lib.translate[skill + "_bg"] = "雀";
				}
			},
			getLimit: 5,
			audio: "yichong",
			trigger: { player: "phaseZhunbeiBegin" },
			filter(event, player) {
				return game.hasPlayer(current => current != player);
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt("old_yichong"), "选择一名其他角色并选择一个花色，获得其此花色的所有牌并令其获得“雀”标记", lib.filter.notMe)
					.set("ai", target => {
						const player = get.player();
						const att = get.attitude(player, target);
						if (att > 0) {
							return 0;
						}
						const getNum = function (player) {
							const list = [];
							for (const i of lib.suit) {
								list.push(player.countCards("he", { suit: i }) + 3);
							}
							return list.sort((a, b) => b - a)[0];
						};
						return getNum(target) + target.countCards("h") / 10;
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				const result = await player
					.chooseControl(lib.suit.slice(0).reverse())
					.set("prompt", "请声明一个花色")
					.set("ai", () => {
						const target = _status.event.target,
							cards = target.getCards("he");
						const suits = lib.suit.slice(0);
						suits.sort(function (a, b) {
							var num = function (suit) {
								return cards.filter(function (card) {
									return get.suit(card) == suit;
								}).length;
							};
							return num(b) - num(a);
						});
						return suits[0];
					})
					.set("target", target)
					.forResult();
				if (!result?.control) {
					return;
				}
				const suit = result.control;
				event.suit = suit;
				player.chat(get.translation(suit + 2));
				game.log(player, "选择了", "#y" + get.translation(suit + 2));
				if (target.countCards("he", { suit: suit })) player.gain(target.getCards("he", { suit: suit }), target, "giveAuto");
				player.storage.old_yichong = suit;
				player.markSkill("old_yichong");
				const skill = `old_yichong_${player.playerid}`;
				game.broadcastAll(lib.skill.old_yichong.initSkill, skill);
				game.broadcastAll(
					function (player, suit) {
						if (player.marks.old_yichong) {
							player.marks.old_yichong.firstChild.innerHTML = get.translation(suit);
						}
					},
					player,
					suit
				);
				game.countPlayer(function (current) {
					current.removeSkill(`old_yichong_${player.playerid}`);
					if (current == target) {
						target.addSkill(`old_yichong_${player.playerid}`);
					}
				});
				player.addTempSkill("old_yichong_clear", { player: "phaseBegin" });
			},
			onremove: true,
			intro: { content: "拥有“雀”标记的角色得到$牌后，你获得之" },
			group: "old_yichong_gain",
			subSkill: {
				gain: {
					audio: "yichong",
					trigger: { global: ["gainAfter", "loseAsyncAfter"] },
					filter(event, player) {
						if (!player.storage.old_yichong) {
							return false;
						}
						return game.hasPlayer(function (current) {
							if (!event.getg(current).length || !current.hasSkill(`old_yichong_${player.playerid}`)) {
								return false;
							}
							if (current.countMark(`old_yichong_${player.playerid}`) >= lib.skill.old_yichong.getLimit) {
								return false;
							}
							return event.getg(current).some(card => get.suit(card, current) == player.storage.old_yichong && lib.filter.canBeGained(card, current, player));
						});
					},
					forced: true,
					async content(event, trigger, player) {
						const target = game.findPlayer(function (current) {
							if (!trigger.getg(current).length || !current.hasSkill(`old_yichong_${player.playerid}`)) {
								return false;
							}
							if (current.countMark(`old_yichong_${player.playerid}`) >= lib.skill.old_yichong.getLimit) {
								return false;
							}
							return trigger.getg(current).some(card => get.suit(card, current) == player.storage.old_yichong && lib.filter.canBeGained(card, current, player));
						});
						let cards = trigger.getg(target).filter(card => get.suit(card, target) == player.storage.old_yichong && lib.filter.canBeGained(card, target, player));
						const num = lib.skill.old_yichong.getLimit - target.countMark(`old_yichong_${player.playerid}`);
						cards = cards.randomGets(num);
						if (cards.length) {
							await player.gain(cards, target, "giveAuto");
							target.addMark(`old_yichong_${player.playerid}`, cards.length, false);
						}
					},
				},
				clear: {
					charlotte: true,
					onremove(player) {
						game.countPlayer(function (current) {
							current.removeSkill(`old_yichong_${player.playerid}`);
						});
					},
				},
			},
		},
		old_wufei: {
			audio: "wufei",
			trigger: { source: "damageBefore" },
			filter(event, player, name) {
				const target = game.findPlayer(current => current.hasSkill(`old_yichong_${player.playerid}`));
				if (!target) {
					return false;
				}
				return event.card && (event.card.name == "sha" || (get.type(event.card) == "trick" && get.is.damageCard(event.card)));
			},
			forced: true,
			locked: false,
			logTarget(event, player) {
				return game.findPlayer(current => current.hasSkill(`old_yichong_${player.playerid}`));
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				trigger.source = target;
				game.log(target, "成为了", trigger.card, "的伤害来源");
			},
			ai: { combo: "old_yichong" },
			group: "old_wufei_damage",
			subSkill: {
				damage: {
					audio: "wufei",
					trigger: { player: "damageEnd" },
					filter(event, player, name) {
						const target = game.findPlayer(current => current.hasSkill(`old_yichong_${player.playerid}`));
						if (!target) {
							return false;
						}
						const num = target.getHp();
						return num > 1 && num > player.getHp();
					},
					async cost(event, trigger, player) {
						const target = game.findPlayer(current => current.hasSkill(`old_yichong_${player.playerid}`));
						event.result = await player
							.chooseBool(get.prompt(event.skill, target), `令${get.translation(target)}受到1点无来源伤害`)
							.set("choice", get.damageEffect(target, player, player) > 0)
							.forResult();
					},
					logTarget(event, player) {
						return game.findPlayer(current => current.hasSkill(`old_yichong_${player.playerid}`));
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						await target.damage("nosource");
					},
				},
			},
		},

		//傅佥
		old_jueyong: {
			audio: "jueyong",
			trigger: { target: "useCardToTarget" },
			forced: true,
			filter(event, player) {
				return event.card.name !== "jiu" && event.card.name !== "tao" && event.targets.length === 1 && event.card.isCard && event.cards.length === 1 && event.getParent(2).name !== "old_jueyong_timeout" && get.position(event.cards[0], true) === "o" && event.card.name === event.cards[0].name;
			},
			async content(event, trigger, player) {
				trigger.targets.remove(player);
				trigger.getParent().triggeredTargets2.remove(player);
				trigger.untrigger();
				var card = trigger.cards[0];
				player.addToExpansion(card, "gain2").gaintag.add("old_jueyong");
				game.broadcastAll(
					(player, card, source) => {
						if (!player.storage.old_jueyong) {
							player.storage.old_jueyong = [[], []];
						}
						player.storage.old_jueyong[0].push(card);
						player.storage.old_jueyong[1].push(source);
					},
					player,
					card,
					trigger.player
				);
				game.delayx();
			},
			onremove(player, skill) {
				var cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile(cards);
				}
				delete player.storage[skill];
			},
			intro: {
				markcount(storage) {
					if (!storage) {
						return 0;
					}
					return storage[0].length;
				},
				mark(dialog, storage, player) {
					if (!storage) {
						return;
					}
					dialog.addAuto(storage[0]);
					dialog.addText(get.translation(storage[1]));
				},
				onunmark(storage, player) {
					player.storage.old_jueyong = [[], []];
				},
			},
			ai: {
				reverseEquip: true,
				effect: {
					target_use(card, player, target, current) {
						if (get.type(card) === "equip" && !get.tag(card, "gifts") && target.storage.old_jueyong && target.storage.old_jueyong[1].length) {
							var result1 = get.equipResult(player, target, card),
								subtype = get.subtype(card);
							for (var i of target.storage.old_jueyong[0]) {
								if (get.subtype(i, false) === subtype && get.equipResult(target, target, i) >= result1) {
									return "zerotarget";
								}
							}
						}
					},
				},
			},
			group: "old_jueyong_timeout",
			subSkill: {
				timeout: {
					audio: "jueyong",
					trigger: { player: "phaseJieshuBegin" },
					forced: true,
					filter(event, player) {
						const list = player.storage.old_jueyong;
						return Boolean(list) && list[0].length > 0;
					},
					async content(event, trigger, player) {
						var list = player.storage.old_jueyong,
							card = list[0].shift(),
							source = list[1].shift();
						if (player.getExpansions("old_jueyong").includes(card)) {
							if (source && source.isIn() && source.canUse(card, player, false)) {
								source.useCard(card, player, false);
							} else {
								player.loseToDiscardpile(card);
							}
						}
						if (list[0].length) {
							event.redo();
						}
					},
				},
			},
		},
		old_poxiang: {
			audio: "poxiang",
			enable: "phaseUse",
			usable: 1,
			filter: (event, player) => player.countCards("he") > 0,
			filterCard: true,
			filterTarget: lib.filter.notMe,
			position: "he",
			discard: false,
			lose: false,
			delay: false,
			check(card) {
				var player = _status.event.player;
				if (
					!player.storage.old_jueyong ||
					!player.storage.old_jueyong[0].length ||
					(player.hp <= 1 &&
						!player.storage.old_jueyong[0].some(function (card) {
							return get.tag(card, "damage") > 0;
						})) ||
					!player.storage.old_jueyong[0].some(function (card) {
						return get.effect(player, card, player.storage.old_jueyong[1][player.storage.old_jueyong[0].indexOf(card)], player) < 0;
					})
				) {
					return -1;
				}
				return 20 - get.value(card);
			},
			async content(event, trigger, player) {
				const { cards } = event;
				const target = event.targets[0];
				await player.give(cards, target);
				await player.draw(3);
				const expansionCards = player.getExpansions("old_jueyong");
				if (expansionCards.length) {
					await player.loseToDiscardpile(expansionCards);
				}
				player.unmarkSkill("old_jueyong");
				await player.loseHp();
				player.skip("phaseDiscard");
				await game.delayx();
			},
			ai: {
				order: 12,
				result: {
					player: 4,
					target: 1,
				},
			},
		},

		//SP甄宓
		old_mbbojian: {
			audio: "mbbojian",
			init(player, skill) {
				player.addSkill(skill + "_record");
			},
			onremove(player, skill) {
				player.removeTip(skill + "_record");
			},
			trigger: {
				player: "phaseUseEnd",
			},
			filter(event, player) {
				_status.old_mbbojian ??= {};
				_status.old_mbbojian[player.playerid] ??= [0, 0];
				const record = _status.old_mbbojian;
				const history = player.getHistory("useCard", evt => evt.getParent(event.name) == event);
				const num1 = history.length,
					num2 = history.map(evt => get.suit(evt.card)).toUniqued().length,
					cards = history.reduce((list, evt) => list.addArray(evt.cards.filterInD("d")), []);
				return (num1 != record[player.playerid][0] && num2 != record[player.playerid][1]) || cards.length;
			},
			forced: true,
			async content(event, trigger, player) {
				_status.old_mbbojian ??= {};
				_status.old_mbbojian[player.playerid] ??= [0, 0];
				const record = _status.old_mbbojian;
				const history = player.getHistory("useCard", evt => evt.getParent(trigger.name) == trigger);
				const num1 = history.length,
					num2 = history.map(evt => get.suit(evt.card)).toUniqued().length,
					cards = history.reduce((list, evt) => list.addArray(evt.cards.filterInD("d")), []);
				if (num1 != record[player.playerid][0] && num2 != record[player.playerid][1]) {
					await player.draw(2);
				} else {
					if (!cards.length) {
						return;
					}
					const result = await player
						.chooseButtonTarget({
							createDialog: [`博鉴：请将其中一张牌交给一名角色`, cards],
							forced: true,
							filterTarget: true,
							ai1(button) {
								return get.value(button.link);
							},
							canHidden: true,
							ai2(target) {
								const player = get.player();
								const card = ui.selected.buttons[0].link;
								if (card) {
									return get.value(card, target) * get.attitude(player, target);
								}
								return 1;
							},
						})
						.forResult();
					if (result?.bool) {
						await result.targets[0].gain(result.links, "gain2");
					}
				}
			},
			subSkill: {
				record: {
					init(player, skill) {
						_status.old_mbbojian ??= {};
						_status.old_mbbojian[player.playerid] ??= [0, 0];
						player.addTip(skill, `${get.translation(skill)} 上次 ${_status.old_mbbojian[player.playerid][0]}/${_status.old_mbbojian[player.playerid][1]}`);
						player.markSkill(skill);
					},
					onremove(player, skill) {
						player.removeTip(skill);
					},
					trigger: { player: "phaseUseAfter" },
					firstDo: true,
					charlotte: true,
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						const history = player.getHistory("useCard", evt => evt.getParent(trigger.name) == trigger);
						const num1 = history.length,
							num2 = history.map(evt => get.suit(evt.card)).toUniqued().length;
						_status.old_mbbojian ??= {};
						_status.old_mbbojian[player.playerid] = [num1, num2];
						player.addTip(event.name, `${get.translation(event.name)} 上次 ${_status.old_mbbojian[player.playerid][0]}/${_status.old_mbbojian[player.playerid][1]}`);
						player.markSkill(event.name);
					},
					intro: {
						markcount: () => 0,
						content(storage, player) {
							const record = _status.old_mbbojian || {};
							return "上个出牌阶段使用牌情况：①牌数：" + (record[player.playerid]?.[0] || 0) + "；②花色数：" + (record[player.playerid]?.[1] || 0);
						},
					},
				},
			},
		},

		//手杀界朱治
		old_sbanguo: {
			audio: "sbanguo",
			trigger: { global: "phaseBefore", player: "enterGame" },
			group: ["old_sbanguo_move", "old_sbanguo_damage", "old_sbanguo_dying"],
			logAudio: () => 2,
			filter(event, player) {
				return game.hasPlayer(current => current != player) && (event.name != "phase" || game.phaseNumber == 0);
			},
			async cost(event, trigger, player) {
				event.result = await player.chooseTarget("安国：令一名其他角色获得“安国”标记", lib.filter.notMe, true).forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				target.addMark("old_sbanguo_mark", 1, false);
				target.addAdditionalSkill("old_sbanguo_" + player.playerid, "old_sbanguo_mark");
				target.addMark("old_sbanguo_marked", 1, false);
			},
			subSkill: {
				mark: {
					onremove: true,
					marktext: "安",
					charlotte: true,
					intro: {
						name: "安国",
						name2: "安国",
						content: "已拥有“安国”标记",
					},
					mod: {
						maxHandcardBase(player, num) {
							return player.maxHp;
						},
					},
				},
				move: {
					audio: ["sbanguo1.mp3", "sbanguo2.mp3"],
					trigger: { player: "phaseUseBegin" },
					filter(event, player) {
						return game.hasPlayer(current => current.hasSkill("old_sbanguo_mark")) && game.hasPlayer(current => !current.hasMark("old_sbanguo_marked") && current != player);
					},
					async cost(event, trigger, player) {
						const targets = game.filterPlayer(current => current.hasSkill("old_sbanguo_mark"));
						const prompt2 = targets.length == 1 ? "将" + get.translation(targets[0]) + "的“安国”交给一名未获得过“安国”的其他角色" : "选择一名有“安国”的角色，将该标记交给一名未获得过“安国”的其他角色";
						event.result = await player
							.chooseTarget(get.prompt("old_sbanguo"), prompt2, targets.length == 1 ? 1 : 2, (card, player, target) => {
								if (ui.selected.targets.length == 0 && _status.event.targets.length > 1) {
									return target.hasSkill("old_sbanguo_mark");
								}
								return !target.hasMark("old_sbanguo_marked") && target != player;
							})
							.set("ai", target => {
								var player = _status.event.player;
								if (ui.selected.targets.length == 0 && _status.event.targets.length > 1) {
									return -get.attitude(player, target);
								}
								return get.attitude(player, _status.event.targets[0]) < get.attitude(player, target);
							})
							.set("targets", targets)
							.set("line", false)
							.forResult();
					},
					async content(event, trigger, player) {
						const { targets } = event;
						let target1, target2;
						if (targets.length == 1) {
							target1 = game.filterPlayer(current => current.hasSkill("old_sbanguo_mark"))[0];
							target2 = targets[0];
						} else {
							target1 = targets[0];
							target2 = targets[1];
						}
						player.line2([target1, target2], "green");
						const map = target1.additionalSkills;
						for (const key in map) {
							if (key.indexOf("old_sbanguo_") != 0) {
								continue;
							}
							const id = parseInt(key.slice(8));
							target1.removeAdditionalSkill("old_sbanguo_" + id);
							target2.addMark("old_sbanguo_mark", 1, false);
							target2.addAdditionalSkill("old_sbanguo_" + id, "old_sbanguo_mark");
							target2.addMark("old_sbanguo_marked", 1, false);
						}
					},
				},
				damage: {
					audio: ["sbanguo1.mp3", "sbanguo2.mp3"],
					forced: true,
					locked: false,
					trigger: { player: "damageBegin4" },
					filter(event, player) {
						if (!game.hasPlayer(current => current.hasSkill("old_sbanguo_mark"))) {
							return false;
						}
						if (event.source && event.source.isIn() && event.source.hasSkill("old_sbanguo_mark")) {
							return false;
						}
						return event.num >= player.hp;
					},
					async content(event, trigger, player) {
						trigger.cancel();
					},
					ai: {
						nofire: true,
						nothunder: true,
						nodamage: true,
						effect: {
							target(card, player, target, current) {
								if (!game.hasPlayer(current => current.hasSkill("old_sbanguo_mark"))) {
									return;
								}
								if (player.hasSkill("old_sbanguo_mark")) {
									return;
								}
								if (get.tag(card, "damage")) {
									if (target.hp <= 1) {
										return [0, 0];
									}
									return 0.5;
								}
							},
						},
					},
				},
				dying: {
					audio: "sbanguo3.mp3",
					forced: true,
					locked: false,
					trigger: { global: "dying" },
					filter(event, player) {
						var skills = event.player.additionalSkills["old_sbanguo_" + player.playerid];
						return skills && skills.length;
					},
					logTarget: "player",
					async content(event, trigger, player) {
						const target = trigger.player;
						target.removeAdditionalSkill("old_sbanguo_" + player.playerid);
						await target.recoverTo(1);
						const hp = player.hp - 1,
							maxhp = player.maxHp - 1;
						let result;
						if (hp > 0 && maxhp > 0) {
							result = await player
								.chooseControl()
								.set("prompt", "安国：请选择一项")
								.set("choiceList", ["失去" + hp + "点体力，令" + get.translation(target) + "获得" + hp + "点护甲", "减" + maxhp + "点体力上限，令" + get.translation(target) + "获得" + maxhp + "点护甲"])
								.set("ai", () => "选项一")
								.forResult();
						} else if (hp > 0) {
							result = { control: "选项一" };
						} else if (maxhp > 0) {
							result = { control: "选项二" };
						} else {
							return;
						}
						if (result?.control == "选项一") {
							var num = player.hp - 1;
							if (num > 0) {
								await player.loseHp(num);
								trigger.player.changeHujia(num);
							}
						} else if (result?.control == "选项二") {
							var num = player.maxHp - 1;
							if (num > 0) {
								await player.loseMaxHp(num);
								trigger.player.changeHujia(num);
							}
						}
					},
				},
			},
		},

		//手杀神吕布
		old_mbwuqian: {
			audio: "mbwuqian",
			enable: "phaseUse",
			filter(event, player) {
				return player.countMark("baonu") >= 2 && game.hasPlayer(target => lib.skill.old_mbwuqian.filterTarget(null, player, target));
			},
			filterTarget(card, player, target) {
				return target !== player && !target.getStorage("old_mbwuqian_targeted").includes(player);
			},
			async content(event, trigger, player) {
				const { target } = event;
				player.removeMark("baonu", 2);
				target.addSkill("old_mbwuqian_targeted");
				target.markAuto("old_mbwuqian_targeted", [player]);
				player.addSkill("old_mbwuqian_wushuang");
				await player.addAdditionalSkills("old_mbwuqian_wushuang", "wushuang");
			},
			ai: {
				order(item, player) {
					return get.order({ name: "sha" }, player) + 0.1;
				},
				result: { target: -1 },
				combo: "baonu",
			},
			locked: false,
			getTargets(player) {
				return game.countPlayer(target => target.getStorage("old_mbwuqian_targeted").includes(player));
			},
			mod: {
				cardUsable(card, player, num) {
					if (card.name === "sha") return num + lib.skill.old_mbwuqian.getTargets(player);
				},
			},
			derivation: "wushuang",
			group: "old_mbwuqian_phaseEnd",
			subSkill: {
				targeted: {
					charlotte: true,
					onremove: true,
					init(player, skill) {
						player.addTip(skill, `${get.translation(skill)} 防具失效`);
					},
					intro: {
						nocount: true,
						onunmark(storage, player, skill) {
							player.removeTip(skill);
							player.removeSkill(skill);
						},
						content: "防具牌失效",
					},
					ai: { unequip2: true },
				},
				wushuang: {
					charlotte: true,
					trigger: { player: ["useCardAfter", "die"] },
					filter(event, player) {
						if (event.name === "die") return true;
						return get.is.damageCard(event.card) && !player.hasHistory("sourceDamage", evt => evt.card === event.card);
					},
					silent: true,
					forceDie: true,
					async content(event, trigger, player) {
						for (const target of game.filterPlayer()) {
							target.unmarkAuto("old_mbwuqian_targeted", [player]);
							target.updateMarks("old_mbwuqian_targeted");
						}
						player.removeSkill(event.name);
					},
				},
				phaseEnd: {
					audio: "mbwuqian",
					trigger: { player: "phaseEnd" },
					filter(event, player) {
						return lib.skill.old_mbwuqian.getTargets(player) > 0;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						const num = lib.skill.old_mbwuqian.getTargets(player);
						const cards = [];
						for (let i = 0; i < num; i++) {
							const card = get.cardPile(card => get.is.damageCard(card) && !cards.includes(card));
							if (!card) break;
							cards.push(card);
						}
						if (cards.length) await player.gain(cards, "draw");
					},
				},
			},
		},

		//谋攻篇
		//曹丕
		old_sbxingshang: {
			getLimit: 9,
			//X：场上死亡角色数，至少为3
			getNum() {
				return Math.max(3, game.dead.length);
			},
			getList: [
				{
					cost: 2,
					prompt: () => "令一名角色摸" + get.cnNumber(get.info("old_sbxingshang").getNum()) + "张牌并复原武将牌",
					filter: () => true,
					filterTarget: {
						filterTarget: true,
					},
					async content(player, target) {
						await target.draw(get.info("old_sbxingshang").getNum());
						if (target.isLinked()) {
							await target.link(false);
						}
						if (target.isTurnedOver()) {
							await target.turnOver(false);
						}
					},
					ai: {
						result: {
							player(player, target) {
								return get.effect(target, { name: "draw" }, player, player) * get.info("old_sbxingshang").getNum();
							},
							target(player, target) {
								let res = 0;
								if (target.isLinked()) {
									res = 0.3;
								}
								if (target.isTurnedOver()) {
									res += 3.5 * get.threaten(target, player);
								}
								return res;
							},
						},
					},
				},
				{
					cost: 3,
					prompt: () => "令一名体力上限小于10的角色回复1点体力，增加1点体力上限，随机恢复一个废除的装备栏",
					filter: () => game.hasPlayer(target => target.maxHp < 10),
					filterTarget: {
						filterTarget: (card, player, target) => target.maxHp < 10,
					},
					async content(player, target) {
						await target.recover();
						await target.gainMaxHp();
						let list = Array.from({ length: 13 }).map((_, i) => `equip${parseFloat(i + 1)}`);
						list = list.filter(i => target.hasDisabledSlot(i));
						if (list.length) {
							await target.enableEquip(list.randomGet());
						}
					},
					ai: {
						result: {
							target(player, target) {
								let res = 0.2;
								if (target.isHealthy()) {
									res += 0.4;
								}
								if (
									Array.from({ length: 5 })
										.map((_, i) => `equip${parseFloat(i + 1)}`)
										.some(i => target.hasDisabledSlot(i))
								) {
									res += 0.3;
								}
								return res + get.recoverEffect(target, target, target) / 16;
							},
						},
					},
				},
				{
					cost: 4,
					prompt: () => "获得一名已阵亡角色的武将牌上除主公技外的所有技能，然后失去〖行殇〗〖放逐〗〖颂威〗",
					filter: () => game.dead.some(target => target.getStockSkills(true, true).some(i => get.info(i) && !get.info(i).charlotte && !get.info(i).zhuSkill)),
					filterTarget: {
						filterTarget(card, player, target) {
							if (!target.isDead()) {
								return false;
							}
							return target.getStockSkills(true, true).some(i => get.info(i) && !get.info(i).charlotte && !get.info(i).zhuSkill);
						},
						deadTarget: true,
					},
					async content(player, target) {
						await player.changeSkills(
							target.getStockSkills(true, true).filter(i => get.info(i) && !get.info(i).charlotte && !get.info(i).zhuSkill),
							["old_sbxingshang", "old_sbfangzhu", "old_sbsongwei"]
						);
					},
					ai: {
						result: {
							player(player, target) {
								return ["name", "name1", "name2"].reduce((sum, name) => {
									if (!target[name] || !lib.character[target[name]] || (name === "name1" && target.name1 === target.name)) {
										return sum;
									}
									return sum + get.rank(target[name], true);
								}, 0);
							},
						},
					},
				},
			],
			marktext: "颂",
			intro: {
				name: "颂",
				content: "mark",
			},
			audio: "sbxingshang",
			enable: "phaseUse",
			filter(event, player) {
				return get.info("old_sbxingshang").getList.some(effect => {
					return player.countMark("old_sbxingshang") >= effect.cost && effect.filter(player);
				});
			},
			usable: 2,
			chooseButton: {
				dialog() {
					const dialog = ui.create.dialog("行殇：请选择一项", "hidden");
					const list = get.info("old_sbxingshang").getList.slice();
					dialog.add([
						list.map(effect => {
							return [effect, `移去${effect.cost}个“颂”标记，${effect.prompt()}`];
						}),
						"textbutton",
					]);
					return dialog;
				},
				filter(button, player) {
					const effect = button.link;
					return player.countMark("old_sbxingshang") >= effect.cost && effect.filter(player);
				},
				check(button) {
					const player = get.event().player;
					const effect = button.link;
					return Math.max(
						...game
							.filterPlayer(target => {
								const filterTarget = effect.filterTarget.filterTarget;
								if (!filterTarget) {
									return target === player;
								}
								if (typeof filterTarget === "function") {
									return filterTarget(null, player, target);
								}
								return true;
							})
							.map(target => {
								game.broadcastAll(effect => (lib.skill["old_sbxingshang_aiSkill"].ai = effect.ai), effect);
								return get.effect(target, "old_sbxingshang_aiSkill", player, player);
							})
					);
				},
				backup(links, player) {
					const effect = links[0];
					return {
						effect: effect,
						audio: "sbxingshang",
						filterCard: () => false,
						selectCard: -1,
						...effect.filterTarget,
						async content(event, trigger, player) {
							const effect = lib.skill.old_sbxingshang_backup.effect;
							player.removeMark("old_sbxingshang", effect.cost);
							await effect.content(player, ...event.targets);
						},
						ai: effect.ai,
					};
				},
				prompt(links, player) {
					const effect = links[0];
					const str = "###行殇###";
					return `${str}<div class="text center">` + `移去${effect.cost}个“颂”标记，${effect.prompt()}</div>`;
				},
			},
			ai: {
				order: 6.5,
				result: {
					player(player) {
						const list = get.info("old_sbxingshang").getList.filter(effect => {
							return player.countMark("old_sbxingshang") >= effect.cost && effect.filter(player);
						});
						return Math.max(
							...list.map(effect => {
								return Math.max(
									...game
										.filterPlayer(target => {
											const filterTarget = effect.filterTarget.filterTarget;
											if (!filterTarget) {
												return target === player;
											}
											if (typeof filterTarget === "function") {
												return filterTarget(null, player, target);
											}
											return true;
										})
										.map(target => {
											game.broadcastAll(effect => (lib.skill["old_sbxingshang_aiSkill"].ai = effect.ai || {}), effect);
											return get.effect(target, "old_sbxingshang_aiSkill", player, player);
										})
								);
							})
						);
					},
				},
			},
			group: ["old_sbxingshang_gain", "old_sbxingshang_window"],
			subSkill: {
				aiSkill: {},
				backup: {},
				gain: {
					audio: "sbxingshang",
					trigger: { global: ["die", "damageEnd"] },
					filter(event, player) {
						if (player.countMark("old_sbxingshang") >= get.info("old_sbxingshang").getLimit) {
							return false;
						}
						return event.name === "die" || !player.getStorage("old_sbxingshang_damage", false);
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						player.addMark("old_sbxingshang", Math.min(2, get.info("old_sbxingshang").getLimit - player.countMark("old_sbxingshang")));
						if (trigger.name === "damage") {
							player.setStorage("old_sbxingshang_damage", true);
						}
					},
				},
				//伤害记账窗口：每轮结束时开一个新窗口（随后的“轮开始”仍在这个窗口里），每个回合正式开始后再开一个
				window: {
					charlotte: true,
					silent: true,
					popup: false,
					forced: true,
					firstDo: true,
					priority: 100,
					trigger: { global: ["roundEnd", "phaseBeginStart"] },
					async content(event, trigger, player) {
						player.setStorage("old_sbxingshang_damage", false);
					},
				},
			},
		},
		old_sbfangzhu: {
			//斗地主：标了 modeLimit 的效果不展示（不是变灰不可点）
			banMode() {
				return get.mode() === "doudizhu";
			},
			getAvailableList() {
				const list = get.info("old_sbfangzhu").getList;
				return get.info("old_sbfangzhu").banMode() ? list.filter(effect => !effect.modeLimit) : list.slice();
			},
			//技能描述随模式切换：斗地主用另一份文本。客机可能没装扩展（没有 dynamicTranslate），所以由主机算好文本再发出去
			init(player, skill) {
				const info = get.info("old_sbfangzhu");
				//留一份未被改写的常规文本，供同页面切模式后再取
				info.commonInfo ??= lib.translate.old_sbfangzhu_info;
				const text = get.mode() === "doudizhu" ? lib.translate.old_sbfangzhu_info_doudizhu : info.commonInfo;
				//①已在场的机器：直接广播
				game.broadcastAll((key, text) => (lib.translate[key] = text), "old_sbfangzhu_info", text);
				//②重连/中途旁观的客机：core 会重发 _status.postReconnect，其中扩展那条 translate 会把旧文本盖回来，
				//所以自己再挂一条，删了再挂是为了保证它排在 translate 那条之后
				delete _status.postReconnect.old_sbfangzhu_info;
				_status.postReconnect.old_sbfangzhu_info = [text => (lib.translate.old_sbfangzhu_info = text), text];
			},
			getList: [
				{
					cost: 1,
					modeLimit: true,
					prompt: () => "令一名其他角色于手牌中只能使用基本牌直到其回合结束",
					filter: player => game.hasPlayer(target => target !== player && !target.getStorage("old_sbfangzhu_ban").includes("basic")),
					filterTarget: {
						filterTarget: (card, player, target) => target !== player && !target.getStorage("old_sbfangzhu_ban").includes("basic"),
					},
					async content(player, target) {
						target.addTempSkill("old_sbfangzhu_ban", { player: "phaseEnd" });
						target.markAuto("old_sbfangzhu_ban", ["basic"]);
						lib.skill.old_sbfangzhu_ban.init(target, "old_sbfangzhu_ban");
					},
					ai: {
						result: {
							target(player, target) {
								return -(target.countCards("hs") + 2) / 3;
							},
						},
					},
				},
				{
					cost: 2,
					prompt: () => "令一名其他角色于手牌中只能使用锦囊牌直到其回合结束",
					filter: player => game.hasPlayer(target => target !== player && !target.getStorage("old_sbfangzhu_ban").includes("trick")),
					filterTarget: {
						filterTarget: (card, player, target) => target !== player && !target.getStorage("old_sbfangzhu_ban").includes("trick"),
					},
					async content(player, target) {
						target.addTempSkill("old_sbfangzhu_ban", { player: "phaseEnd" });
						target.markAuto("old_sbfangzhu_ban", ["trick"]);
						lib.skill.old_sbfangzhu_ban.init(target, "old_sbfangzhu_ban");
					},
					ai: {
						result: {
							target(player, target) {
								return -(target.countCards("hs") + 2) / 2;
							},
						},
					},
				},
				{
					cost: 3,
					modeLimit: true,
					prompt: () => "令一名其他角色于手牌中只能使用装备牌直到其回合结束",
					filter: player => game.hasPlayer(target => target !== player && !target.getStorage("old_sbfangzhu_ban").includes("equip")),
					filterTarget: {
						filterTarget: (card, player, target) => target !== player && !target.getStorage("old_sbfangzhu_ban").includes("equip"),
					},
					async content(player, target) {
						target.addTempSkill("old_sbfangzhu_ban", { player: "phaseEnd" });
						target.markAuto("old_sbfangzhu_ban", ["equip"]);
						lib.skill.old_sbfangzhu_ban.init(target, "old_sbfangzhu_ban");
					},
					ai: {
						result: {
							target(player, target) {
								return -target.countCards("hs") - 2;
							},
						},
					},
				},
				{
					cost: 2,
					modeLimit: true,
					prompt: () => "令一名其他角色的非Charlotte技能失效直到其回合结束",
					filter: player => game.hasPlayer(target => target !== player),
					filterTarget: {
						filterTarget: lib.filter.notMe,
					},
					async content(player, target) {
						target.addTempSkill("old_sbfangzhu_baiban", { player: "phaseEnd" });
					},
					ai: {
						result: {
							target(player, target) {
								return -target.getSkills(null, false).filter(i => get.info(i) && !get.info(i).charlotte).length * get.threaten(target, player);
							},
						},
					},
				},
				{
					cost: 2,
					prompt: () => "令一名其他角色不能响应另一名角色使用的牌直到其回合结束",
					filter(player) {
						return game.hasPlayer(target => {
							if (target !== player) {
								return game.hasPlayer(current => {
									if (current !== target) {
										return !current.getStorage("old_sbfangzhu_kill").includes(target);
									}
									return false;
								});
							}
							return false;
						});
					},
					filterTarget: {
						filterTarget(card, player, target) {
							return ui.selected.targets.length > 0 || target !== player;
						},
						selectTarget: 2,
						targetprompt: ["被响应", "响应源"],
						multitarget: true,
					},
					async content(player, target, source) {
						source.addTempSkill("old_sbfangzhu_kill", { player: "phaseEnd" });
						source.markAuto("old_sbfangzhu_kill", [target]);
					},
				},
				{
					cost: 3,
					prompt: () => "令一名其他角色将武将牌翻面",
					filter: player => game.hasPlayer(target => target !== player),
					filterTarget: {
						filterTarget: lib.filter.notMe,
					},
					async content(player, target) {
						await target.turnOver();
					},
					ai: {
						result: {
							target(player, target) {
								return target.isTurnedOver() ? 3.5 : -3.5;
							},
						},
					},
				},
			],
			audio: "sbfangzhu",
			enable: "phaseUse",
			filter(event, player) {
				return get
					.info("old_sbfangzhu")
					.getAvailableList()
					.some(effect => {
						return player.countMark("old_sbxingshang") >= effect.cost && effect.filter(player);
					});
			},
			usable: 1,
			chooseButton: {
				dialog() {
					const dialog = ui.create.dialog("放逐：请选择一项", "hidden");
					const list = get.info("old_sbfangzhu").getAvailableList();
					dialog.add([
						list.map(effect => {
							return [effect, `移去${effect.cost}个“颂”标记，${effect.prompt()}`];
						}),
						"textbutton",
					]);
					return dialog;
				},
				filter(button, player) {
					const effect = button.link;
					return player.countMark("old_sbxingshang") >= effect.cost && effect.filter(player);
				},
				check(button) {
					const player = get.event().player;
					const effect = button.link;
					return Math.max(
						...game
							.filterPlayer(target => {
								const filterTarget = effect.filterTarget.filterTarget;
								if (!filterTarget) {
									return target === player;
								}
								if (typeof filterTarget === "function") {
									return filterTarget(null, player, target);
								}
								return true;
							})
							.map(target => {
								game.broadcastAll(effect => (lib.skill["old_sbxingshang_aiSkill"].ai = effect.ai || {}), effect);
								return get.effect(target, "old_sbxingshang_aiSkill", player, player);
							})
					);
				},
				backup(links, player) {
					const effect = links[0];
					return {
						effect: effect,
						audio: "sbfangzhu",
						audioname: ["mb_caomao"],
						filterCard: () => false,
						selectCard: -1,
						...effect.filterTarget,
						async content(event, trigger, player) {
							const effect = lib.skill.old_sbfangzhu_backup.effect;
							player.removeMark("old_sbxingshang", effect.cost);
							await effect.content(player, ...event.targets);
						},
						ai: effect.ai,
					};
				},
				prompt(links, player) {
					const effect = links[0];
					const str = "###放逐###";
					return `${str}<div class="text center">` + `移去${effect.cost}个“颂”标记，${effect.prompt()}</div>`;
				},
			},
			ai: {
				combo: "old_sbxingshang",
				order: 7,
				result: {
					player(player) {
						const list = get
							.info("old_sbfangzhu")
							.getAvailableList()
							.filter(effect => {
								return player.countMark("old_sbxingshang") >= effect.cost && effect.filter(player);
							});
						return Math.max(
							...list.map(effect => {
								return Math.max(
									...game
										.filterPlayer(target => {
											const filterTarget = effect.filterTarget.filterTarget;
											if (!filterTarget) {
												return target === player;
											}
											if (typeof filterTarget === "function") {
												return filterTarget(null, player, target);
											}
											return true;
										})
										.map(target => {
											game.broadcastAll(effect => (lib.skill["old_sbxingshang_aiSkill"].ai = effect.ai), effect);
											return get.effect(target, "old_sbxingshang_aiSkill", player, player);
										})
								);
							})
						);
					},
				},
			},
			subSkill: {
				backup: {},
				baiban: {
					init(player, skill) {
						player.addSkillBlocker(skill);
						player.addTip(skill, "放逐 技能失效");
					},
					onremove(player, skill) {
						player.removeSkillBlocker(skill);
						player.removeTip(skill);
					},
					inherit: "baiban",
					marktext: "逐",
				},
				kill: {
					charlotte: true,
					onremove: true,
					marktext: "放",
					intro: { content: "$不能响应你使用的牌" },
					trigger: { player: "useCard1" },
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						trigger.directHit.addArray(player.getStorage(event.name));
					},
					ai: {
						directHit_ai: true,
						skillTagFilter(player, tag, arg) {
							return player.getStorage("old_sbfangzhu_kill").includes(arg?.target);
						},
					},
				},
				ban: {
					charlotte: true,
					mark: true,
					marktext: "禁",
					intro: {
						markcount: () => 0,
						content(storage) {
							if (storage.length > 1) {
								return "不能使用手牌";
							}
							return `于手牌中只能使用${get.translation(storage[0])}牌`;
						},
					},
					init(player, skill) {
						const storage = player.getStorage(skill);
						if (storage.length) {
							player.addTip(skill, `放逐 限${storage.length === 1 ? get.translation(storage[0])[0] : "手牌"}`);
						}
					},
					onremove(player, skill) {
						player.removeTip(skill);
						delete player.storage[skill];
					},
					mod: {
						cardEnabled(card, player) {
							const storage = player.getStorage("old_sbfangzhu_ban");
							const hs = player.getCards("h");
							const cards = [card];
							if (Array.isArray(card.cards)) {
								cards.addArray(card.cards);
							}
							if (cards.containsSome(...hs) && (storage.length > 1 || !storage.includes(get.type2(card)))) {
								return false;
							}
						},
						cardSavable(card, player) {
							const storage = player.getStorage("old_sbfangzhu_ban");
							const hs = player.getCards("h");
							const cards = [card];
							if (Array.isArray(card.cards)) {
								cards.addArray(card.cards);
							}
							if (cards.containsSome(...hs) && (storage.length > 1 || !storage.includes(get.type2(card)))) {
								return false;
							}
						},
					},
				},
			},
		},
		old_sbsongwei: {
			audio: "sbsongwei",
			trigger: { player: "phaseUseBegin" },
			filter(event, player) {
				if (player.countMark("old_sbxingshang") >= get.info("old_sbxingshang").getLimit) {
					return false;
				}
				return game.hasPlayer(target => target.group === "wei" && target !== player);
			},
			zhuSkill: true,
			forced: true,
			locked: false,
			async content(event, trigger, player) {
				player.addMark("old_sbxingshang", Math.min(get.info("old_sbxingshang").getLimit - player.countMark("old_sbxingshang"), 2 * game.countPlayer(target => target.group === "wei" && target !== player)));
			},
			group: "old_sbsongwei_delete",
			subSkill: {
				delete: {
					audio: "sbsongwei",
					enable: "phaseUse",
					filter(event, player) {
						if (player.storage.old_sbsongwei_delete) {
							return false;
						}
						return game.hasPlayer(target => lib.skill.old_sbsongwei.subSkill.delete.filterTarget(null, player, target));
					},
					filterTarget(card, player, target) {
						return target !== player && target.group === "wei" && target.getStockSkills(false, true).length;
					},
					skillAnimation: true,
					animationColor: "thunder",
					async content(event, trigger, player) {
						//每局限一次：storage 与 awakenSkill 两道门，storage 那句要广播，否则客机上②的按钮不会消失
						game.broadcastAll((player, skill) => (player.storage[skill] = true), player, "old_sbsongwei_delete");
						player.storage.old_sbsongwei_delete = true;
						player.awakenSkill(event.name);
						event.target.removeSkills(event.target.getStockSkills(false, true));
					},
					ai: {
						order: 13,
						result: {
							target(player, target) {
								return -target.getStockSkills(false, true).length;
							},
						},
					},
				},
			},
		},

		//姜维
		old_sbzhiji: {
			audio: "sbzhiji",
			trigger: { player: "phaseZhunbeiBegin" },
			juexingji: true,
			forced: true,
			skillAnimation: true,
			animationColor: "fire",
			filter(event, player) {
				return player.countCards("h") <= player.hp;
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.loseMaxHp();
				await player.recover();
				await player.draw(2);
				await player.addSkills("old_sbbeifa");
			},
			derivation: "old_sbbeifa",
		},
		old_sbbeifa: {
			audio: "sbbeifa",
			chargeSkill: 9,
			logAudio: index => (typeof index === "number" ? "sbbeifa" + index + ".mp3" : 2),
			init(player, skill) {
				player.addCharge(3, false);
			},
			onremove: true,
			intro: {
				content: "已记录牌名：$",
			},
			enable: "phaseUse",
			filter(event, player) {
				const cards = event.old_sbbeifa;
				return cards?.length > 0 && player.countCards("hs") > 0;
			},
			onChooseToUse(event) {
				if (game.online || event.old_sbbeifa) {
					return;
				}
				const player = event.player;
				const list = get.inpileVCardList(list => {
					if (!["basic", "trick", "delay"].includes(list[0])) {
						return false;
					}
					if (player.getStorage("old_sbbeifa").includes(list[2])) {
						return false;
					}
					const info = lib.card[list[2]];
					if (!info || info.notarget) {
						return false;
					}
					if (get.cardNameLength(list[2]) > player.countCharge()) {
						return false;
					}
					return (
						!player.canUse(list[2], player, null, event) &&
						game.hasPlayer(current => {
							return player.canUse(list[2], current, null, event);
						})
					);
				});
				event.set("old_sbbeifa", list);
			},
			chooseButton: {
				dialog(event, player) {
					return ui.create.dialog("北伐", [event.old_sbbeifa, "vcard"], "hidden");
				},
				check(button) {
					var player = _status.event.player,
						card = { name: button.link[2] };
					return player.getUseValue(card);
				},
				backup(links, player) {
					return {
						audio: "sbbeifa",
						logAudio: () => "sbbeifa",
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
						},
						ai1: card => 7 - get.value(card),
						async precontent(event, trigger, player) {
							const name = event.result.card.name;
							player.logSkill("old_sbbeifa", null, null, null, [get.rand(3, 4)]);
							player.addSkill("old_sbbeifa_used");
							player.markAuto("old_sbbeifa", name);
							player.removeCharge(get.cardNameLength(name));
							await event.trigger("old_sbbeifaRecord");
						},
						filterCard: true,
						position: "hs",
						popname: true,
						log: false,
					};
				},
				prompt(links, player) {
					return `将一张手牌当做${get.translation(links[0][3]) || ""}${get.translation(links[0][2])}使用`;
				},
			},
			ai: {
				order: 6,
				result: { player: 1 },
			},
			group: ["old_sbbeifa_backflow", "old_sbbeifa_benghuai"],
			subSkill: {
				used: {
					charlotte: true,
					onremove(player, skill) {
						player.setStorage("old_sbbeifa", [], true);
					},
				},
				backup: {},
				benghuai: {
					audio: ["sbbeifa5.mp3"],
					trigger: {
						player: ["damageEnd", "old_sbbeifaRecord"],
					},
					forced: true,
					locked: false,
					filter(event, player) {
						if (event.name == "damage") {
							return player == _status.currentPhase;
						}
						return player.getStorage("old_sbbeifa")?.length == 9 - player.countMark("old_sbbeifa_benghuai");
					},
					async content(event, trigger, player) {
						player.removeSkill("old_sbbeifa_used");
						if (player.countMark(event.name) < 8) {
							player.addMark(event.name, 1, false);
							game.log(player, "因", "#g【北伐】", "提供的蓄力值上限-1");
							if (player.countCharge(true) < 0) {
								player.removeCharge(-player.countCharge(true));
							}
						}
					},
					mod: {
						maxCharge(player, max) {
							return max - player.countMark("old_sbbeifa_benghuai");
						},
					},
				},
				backflow: {
					audio: ["sbbeifa1.mp3", "sbbeifa2.mp3"],
					trigger: {
						global: ["loseAfter", "loseAsyncAfter", "useCard", "respond"],
					},
					forced: true,
					locked: false,
					filter(event, player) {
						if (player != _status.currentPhase) {
							return false;
						}
						if (event.name.indexOf("lose") == 0) {
							return (
								event.type == "discard" &&
								game.hasPlayer2(current => {
									return event.getl(current)?.cards2?.length;
								})
							);
						}
						return get.is.convertedCard(event.card) && event.cards?.length;
					},
					async content(event, trigger, player) {
						let num = 0;
						if (trigger.name.indexOf("lose") == 0) {
							game.filterPlayer2(
								current => {
									num += trigger.getl(current).cards2.length;
								},
								null,
								true
							);
						} else {
							num += trigger.cards.length;
						}
						player.addCharge(num);
					},
				},
			},
		},

		//谋徐晃
		old_sbduanliang: {
			audio: "sbduanliang",
			enable: "phaseUse",
			usable: 2,
			logAudio: () => 1,
			filterTarget: lib.filter.notMe,
			async content(event, trigger, player) {
				const { target } = event;
				const result = await player
					.chooseToDuiben(target)
					.set("title", "谋弈")
					.set("namelist", ["固守城池", "突出重围", "围城断粮", "擂鼓进军"])
					.set("translationList", [`以防止${get.translation(player)}通过此技能对你使用【决斗】`, `以防止${get.translation(player)}通过此技能对你使用【兵粮寸断】`, `若成功，将牌堆顶的牌当做【兵粮寸断】对${get.translation(target)}使用`, `若成功，视为对${get.translation(target)}使用【决斗】`])
					.set("ai", button => {
						const source = _status.event.getParent().player;
						const target = _status.event.getParent().target;
						if (get.effect(target, { name: "juedou" }, source, source) >= 10 && button.link[2] === "db_def2" && Math.random() < 0.5) {
							return 10;
						}
						return 1 + Math.random();
					})
					.forResult();
				if (!result.bool) {
					return;
				}
				if (result.player !== "db_def1") {
					const card = get.autoViewAs({ name: "juedou", isCard: true });
					if (player.canUse(card, target)) {
						await player.useCard({ card, targets: [target] });
					}
					return;
				}
				if (target.hasJudge("bingliang")) {
					await player.gainPlayerCard({ target, position: "he", forced: true });
					return;
				}
				if (!ui.cardPile.childNodes.length) {
					return;
				}
				const card = get.autoViewAs({ name: "bingliang" }, [ui.cardPile.firstChild]);
				if (!player.canUse(card, target, false)) {
					return;
				}
				await player.useCard({
					card: get.autoViewAs({
						name: "bingliang",
					}),
					cards: get.cards(),
					targets: [target],
				});
			},
			ai: {
				threaten: 1.2,
				order: 5.5,
				result: {
					player: 1,
					target: -1,
				},
			},
			subSkill: {
				true1: {
					audio: "sbduanliang2.mp3",
				},
				true2: {
					audio: "sbduanliang3.mp3",
				},
				false: {
					audio: "sbduanliang4.mp3",
				},
			},
		},

		//谋袁绍
		old_sbluanji: {
			audio: "sbluanji",
			enable: "phaseUse",
			trigger: { global: "respond" },
			viewAs: { name: "wanjian" },
			forced: true,
			locked: false,
			filter(event, player) {
				if (event.name == "chooseToUse") return player.countCards("hs") > 1 && !player.hasSkill("old_sbluanji_used");
				var evt = event.getParent(2);
				return evt.name == "wanjian" && evt.getParent().player == player && event.player != player;
			},
			filterCard: true,
			selectCard: 2,
			position: "hs",
			prompt: "将两张手牌当【万箭齐发】使用",
			check(card) {
				var player = _status.event.player;
				var targets = game.filterPlayer(function (current) {
					return player.canUse("wanjian", current);
				});
				var num = 0;
				for (var i = 0; i < targets.length; i++) {
					var eff = get.sgn(get.effect(targets[i], { name: "wanjian" }, player, player));
					if (targets[i].hp == 1) {
						eff *= 1.5;
					}
					if (get.attitude(player, targets[i]) == 0 || targets[i].group == "qun") {
						eff += 0.5;
					}
					num += eff;
				}
				if (!player.needsToDiscard(-1)) {
					if (targets.length >= 7) {
						if (num < 1) return 0;
					} else if (targets.length >= 5) {
						if (num < 0.5) return 0;
					}
				}
				return 6 - get.value(card);
			},
			content() {
				player.draw();
			},
			precontent() {
				player.addTempSkill("old_sbluanji_used", "phaseUseAfter");
			},
			ai: {
				threaten: 1.6,
			},
			subSkill: { used: { charlotte: true } },
		},
		old_sbxueyi: {
			audio: "sbxueyi",
			trigger: { player: "useCardToTargeted" },
			filter(event, player) {
				return player.hasZhuSkill("old_sbxueyi") && event.target != player && event.target.group == "qun";
			},
			zhuSkill: true,
			forced: true,
			logTarget: "target",
			content() {
				player.draw();
			},
			mod: {
				maxHandcard(player, num) {
					if (player.hasZhuSkill("old_sbxueyi")) {
						return num + 2 * game.countPlayer(current => player != current && current.group == "qun");
					}
				},
			},
			ai: {
				effect: {
					player_use(card, player, target) {
						if (player != target && target && target.group == "qun" && player.hasZhuSkill("old_sbxueyi") && player.countSkill("old_sbxueyi") < 2) return [1, 0.6];
					},
				},
			},
		},

		//谋韩当
		old_sbjiefan: {
			audio: "sbjiefan",
			enable: "phaseUse",
			usable: 1,
			filterTarget: true,
			async content(event, trigger, player) {
				const { target } = event;
				const targets = game.filterPlayer(current => {
					return current.inRange(target);
				});
				const count = targets.length + 2;
				if (count <= 2) {
					target.chat("没人打得到我喔！");
					return;
				}
				const controls = ["选项一", "选项二", "背水！"];
				const { control } = await target
					.chooseControl(controls)
					.set("choiceList", [`令所有攻击范围内含有你的角色依次弃置两张牌（${get.translation(targets)}）`, `你摸等同于攻击范围内含有你的角色数+2的牌（${get.cnNumber(count)}张牌）`, `背水！令${get.translation(player)}的〖解烦〗失效直到其杀死一名角色，然后你依次执行上述所有选项`])
					.set("ai", () => {
						return get.event().choice;
					})
					.set(
						"choice",
						(() => {
							const eff1 = targets
								.map(current => {
									let position = "h";
									if (!current.countCards("h")) {
										position += "e";
									}
									return get.effect(current, { name: "guohe_copy", position }, target, target);
								})
								.reduce((p, c) => p + c, 0);
							const eff2 = (get.effect(target, { name: "wuzhong" }, target) * count) / 2;
							if (
								game.hasPlayer(current => {
									const att1 = get.attitude(player, current),
										att2 = get.attitude(target, current);
									if (att1 < 0 && att2 < 0) {
										return current.getHp() <= 1;
									}
									return false;
								}) &&
								eff1 > 15 &&
								eff2 > 0
							) {
								return "背水！";
							}
							if (eff1 > 3 * eff2) {
								return "选项一";
							}
							return "选项二";
						})()
					)
					.forResult();
				game.log(target, "选择了", "#g" + control);
				if (control !== "选项二") {
					for (const current of targets) {
						target.line(current, "thunder");
						await current.chooseToDiscard("解烦：请弃置两张牌", 2, "he", true);
					}
				}
				if (control !== "选项一") {
					await target.draw(count);
				}
				if (control === "背水！") {
					player.tempBanSkill("old_sbjiefan", { source: "die" });
				}
			},
			ai: {
				order: 8,
				result: {
					target(player, target) {
						const targets = game.filterPlayer(current => {
							return current.inRange(target);
						});
						return Math.min(2, targets.length) / 2;
					},
				},
			},
		},

		//谋贾诩
		old_sbwansha: {
			audio: "sbwansha",
			trigger: { global: "dying" },
			filter(event, player) {
				const position = player.storage.old_sbwansha ? "hej" : "h";
				return event.player.countCards(position);
			},
			check(event, player) {
				return get.attitude(player, event.player) <= 0;
			},
			logTarget: "player",
			async content(event, trigger, player) {
				const target = trigger.player,
					position = player.storage.old_sbwansha ? "hej" : "h";
				const bool1 = player.storage.old_sbwansha,
					num = bool1 ? 3 : 2,
					prompt = `选择其中〇至${get.cnNumber(num)}张牌`;
				let result;
				result = await player.choosePlayerCard(target, position, [0, num], true, prompt).set("visible", true).forResult();
				if (!result?.cards?.length) {
					return;
				}
				let { cards } = result;
				if (game.hasPlayer(current => current != target)) {
					result = await target
						.chooseControl()
						.set("choiceList", [`令${get.translation(player)}将${player === target ? get.translation(cards) : "其选择的牌"}分配给其他角色`, `弃置所有未被${get.translation(player)}选择的牌`])
						.set("ai", () => {
							return get.event().goon ? 0 : 1;
						})
						.set(
							"goon",
							(() => {
								const att = get.sgnAttitude(target, player),
									hs = target.countCards(position);
								if (att > 0 || hs > 5) {
									return true;
								}
								if (hs < 2) {
									return false;
								}
								let num;
								if (att === 0) {
									num = Math.min(hs, 2);
									return hs > 2 * num;
								}
								num = Math.min(hs, 0.5 + 1.2 * Math.random());
								return hs > 3 * num;
							})()
						)
						.forResult();
				} else {
					result = { index: 1 };
				}
				if (result?.index === 0 && cards.length) {
					if (_status.connectMode) {
						game.broadcastAll(() => (_status.noclearcountdown = true));
					}
					let given_map = {};
					while (cards.length && game.hasPlayer(current => current != target)) {
						let result;
						if (cards.length == 1) {
							result = { bool: true, links: cards.slice() };
						} else {
							result = await player
								.chooseCardButton("完杀：请选择要分配的牌", cards, [1, cards.length], true)
								.set("ai", button => {
									if (!ui.selected.buttons.length) {
										return get.buttonValue(button);
									}
									return 0;
								})
								.forResult();
						}
						if (result?.links?.length) {
							const gives = result.links;
							result = await player
								.chooseTarget("选择获得" + get.translation(gives) + "的角色", true, (card, player, target) => {
									return target != get.event().getTrigger().player;
								})
								.set("ai", target => {
									return get.attitude(get.event().player, target) * get.sgn(get.sgn(get.event().goon) + 0.5);
								})
								.set(
									"goon",
									gives.reduce((sum, card) => sum + get.value(card), 0)
								)
								.forResult();
							if (result?.bool && result?.targets?.length) {
								cards.removeArray(gives);
								const id = result.targets[0].playerid;
								if (!given_map[id]) {
									given_map[id] = [];
								}
								given_map[id].addArray(gives);
							} else {
								break;
							}
						} else {
							break;
						}
					}
					if (_status.connectMode) {
						game.broadcastAll(() => delete _status.noclearcountdown);
					}
					let list = [];
					for (const i in given_map) {
						const source = (_status.connectMode ? lib.playerOL : game.playerMap)[i];
						player.line(source, "green");
						game.log(source, "获得了", given_map[i]);
						list.push([source, given_map[i]]);
					}
					await game
						.loseAsync({
							gain_list: list,
							giver: player,
							animate: "draw",
						})
						.setContent("gaincardMultiple");
				} else if (result?.index === 1) {
					const discard = target.getCards(position).removeArray(cards);
					if (discard.length) {
						await target.discard(discard);
					}
				}
			},
			global: "old_sbwansha_global",
			subSkill: {
				global: {
					mod: {
						cardEnabled(card, player) {
							var source = _status.currentPhase;
							if (card.name == "tao" && source?.isIn() && source != player && source.hasSkill("old_sbwansha") && !player.isDying()) {
								return false;
							}
						},
						cardSavable(card, player) {
							var source = _status.currentPhase;
							if (card.name == "tao" && source?.isIn() && source != player && source.hasSkill("old_sbwansha") && !player.isDying()) {
								return false;
							}
						},
					},
				},
			},
		},
		old_sbluanwu: {
			audio: "sbluanwu",
			logAudio: () => 2,
			inherit: "luanwu",
			async contentBefore(event, trigger, player) {
				player.addTempSkill(event.skill + "_add");
				player.awakenSkill(event.skill);
			},
			async content(event, trigger, player) {
				const { target } = event;
				const result = await target
					.chooseToUse(
						"乱武：使用一张【杀】或失去1点体力",
						function (card) {
							if (get.name(card) != "sha") {
								return false;
							}
							return lib.filter.filterCard.apply(this, arguments);
						},
						function (card, player, target) {
							if (player == target || target == get.event().targetx) {
								return false;
							}
							const dist = get.distance(player, target);
							if (dist > 1) {
								if (game.hasPlayer(current => current != player && get.distance(player, current) < dist)) {
									return false;
								}
							}
							return lib.filter.filterTarget.apply(this, arguments);
						}
					)
					.set("ai2", function () {
						return get.effect_use.apply(this, arguments) - get.event().effect;
					})
					.set("effect", get.effect(target, { name: "losehp" }, target, target))
					.set("addCount", false)
					.set("targetx", player)
					.forResult();
				if (!result?.bool) {
					await target.loseHp();
				}
			},
			subSkill: {
				add: {
					audio: ["sbluanwu3.mp3", "sbluanwu4.mp3"],
					trigger: { global: "loseHpEnd" },
					filter(event, player) {
						if (event.getParent().name != "old_sbluanwu") {
							return false;
						}
						return ["old_sbwansha", "sbweimu"].some(skill => player.hasSkill(skill, null, null, false) && !player.storage[skill]);
					},
					async cost(event, trigger, player) {
						const choices = [],
							list = ["old_sbwansha", "sbweimu"];
						const choiceList = ["修改【完杀】", "修改【帷幕】"];
						for (let i = 0; i < 2; i++) {
							if (!player.hasSkill(list[i], null, null, false) || player.storage[list[i]]) {
								choiceList[i] = '<span style="opacity:0.5;">' + choiceList[i] + "</span>";
							} else {
								choices.push(`选项${get.cnNumber(i + 1, true)}`);
							}
						}
						const { control } = await player
							.chooseControl(choices, "cancel2")
							.set("choiceList", choiceList)
							.set("prompt", get.prompt(event.name.slice(0, -5)))
							.set("ai", () => {
								const choices = get.event().controls.slice().remove("cancel2");
								return choices.randomGet();
							})
							.forResult();
						event.result = {
							bool: control != "cancel2",
							cost_data: control,
						};
					},
					async content(event, trigger, player) {
						const list = ["old_sbwansha", "sbweimu"],
							index = ["选项一", "选项二"].indexOf(event.cost_data);
						player.storage[list[index]] = true;
					},
				},
			},
			derivation: ["old_sbwansha_rewrite", "sbweimu_rewrite"],
		},
		old_sbwansha_rewrite: {
			nopop: true,
		},

		//谋诸葛瑾
		old_sbhuanshi: {
			audio: "sbhuanshi",
			trigger: { global: "judge" },
			filter(event, player) {
				return player.countCards("hs") + player.hp > 0;
			},
			async cost(event, trigger, player) {
				let cardsx = get.cards(player.hp, true).map(card => {
					const cardx = game.createFakeCards(card)[0];
					cardx.preCard = card;
					return cardx;
				});
				if (cardsx.length) {
					player.directgains(cardsx, null, "old_sbhuanshi_tag");
				}
				const result = await player
					.chooseCard(`${get.translation(trigger.player)}的${trigger.judgestr || ""}判定为${get.translation(trigger.player.judging[0])}，${get.prompt(event.skill)}`, "hs", card => {
						const player = _status.event.player;
						const mod2 = game.checkMod(card, player, "unchanged", "cardEnabled2", player);
						if (mod2 != "unchanged") {
							return mod2;
						}
						const mod = game.checkMod(card, player, "unchanged", "cardRespondable", player);
						if (mod != "unchanged") {
							return mod;
						}
						return true;
					})
					.set("ai", card => {
						const trigger = _status.event.getTrigger();
						const player = _status.event.player;
						const judging = _status.event.judging;
						const result = trigger.judge(card) - trigger.judge(judging);
						const attitude = get.attitude(player, trigger.player);
						if (attitude == 0 || result == 0) {
							return 0;
						}
						if (get.event().pile.includes(card)) {
							return attitude > 0 ? result : -result;
						}
						if (attitude > 0) {
							return result - get.value(card) * 0.3;
						} else {
							return -result - get.value(card) * 0.3;
						}
					})
					.set("judging", trigger.player.judging[0])
					.set("pile", cardsx)
					.forResult();
				let cards = [];
				if (result?.cards?.length) {
					cards = result.cards;
					cardsx = player.getCards("s", card => card.hasGaintag("old_sbhuanshi_tag"));
					if (cardsx.length) {
						if (cards) {
							cards = cards.map(card => {
								if (cardsx.includes(card)) {
									return card.preCard;
								}
								return card;
							});
						}
					}
				}
				game.deleteFakeCards(cardsx);
				event.result = {
					bool: result?.bool,
					cards: cards,
					cost_data: result?.cards?.length && !result.cards[0].hasGaintag("old_sbhuanshi_tag"),
				};
			},
			popup: false,
			async content(event, trigger, player) {
				const { cards } = await player.respond(event.cards, event.name, "highlight", "noOrdering");
				if (!cards?.length) {
					return;
				}
				if (trigger.player.judging[0].clone) {
					trigger.player.judging[0].clone.classList.remove("thrownhighlight");
					game.broadcast(function (card) {
						if (card.clone) {
							card.clone.classList.remove("thrownhighlight");
						}
					}, trigger.player.judging[0]);
					game.addVideo("deletenode", player, get.cardsInfo([trigger.player.judging[0].clone]));
				}
				if (event.cost_data) {
					await player.gain(trigger.player.judging, "gain2");
				} else {
					await game.cardsDiscard(trigger.player.judging);
				}
				trigger.player.judging[0] = cards[0];
				trigger.orderingCards.addArray(cards);
				game.log(trigger.player, "的判定牌改为", cards[0]);
				await game.delay(2);
			},
			locked: false,
			mod: {
				cardRespondable(card, player) {
					if (!card.preCard) {
						return;
					}
					return _status.event?.getParent()?.name == "old_sbhuanshi_cost";
				},
			},
			ai: {
				rejudge: true,
				tag: { rejudge: 1 },
			},
		},
		old_sbhongyuan: {
			audio: "sbhongyuan",
			trigger: {
				global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			chargeSkill: 4,
			getIndex(event, player) {
				if (!player.countCharge()) return [];
				let list = [];
				if (event.getg && event.getg(player)?.length > 1) list.push([player, "gain"]);
				if (!event.getl) return list;
				for (let target of game.players) {
					let evt = event.getl(target);
					if (!evt || !evt.cards2 || !evt.cards2.length) continue;
				}
				return game
					.filterPlayer(current => {
						if (current == player) return event.getg && event.getg(player)?.length > 1;
						if (!event.getl) return false;
						let evt = event.getl(current);
						if (!evt || !evt.cards2) return false;
						return evt.cards2.length > 1;
					})
					.sortBySeat();
			},
			filter(event, player) {
				return player.countCharge();
			},
			async cost(event, trigger, player) {
				const target = event.indexedData;
				if (target == player) {
					event.result = await player
						.chooseTarget([1, 2], get.prompt("old_sbhongyuan"), "令至多两名角色各摸一张牌")
						.set("ai", target => {
							const player = get.player();
							return get.effect(target, { name: "draw" }, player, player);
						})
						.forResult();
					event.result.cost_data = "gain";
				} else {
					event.result = await player
						.chooseBool(get.prompt("old_sbhongyuan", target), "令其摸两张牌")
						.set("choice", get.effect(target, { name: "draw" }, player, player) > 0)
						.forResult();
					event.result.targets = [target];
					event.result.cost_data = "lose";
				}
			},
			async content(event, trigger, player) {
				player.removeCharge();
				if (event.cost_data == "gain") {
					const targets = event.targets;
					await game.asyncDraw(targets);
				} else {
					const target = event.targets[0];
					await target.draw(2);
				}
			},
			group: "old_sbhongyuan_init",
			subSkill: {
				init: {
					audio: "sbhongyuan",
					trigger: {
						player: "enterGame",
						global: "phaseBefore",
					},
					filter(event, player) {
						return event.name != "phase" || game.phaseNumber == 0;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						player.addCharge();
					},
				},
			},
			ai: {
				combo: "old_sbmingzhe",
			},
		},
		old_sbmingzhe: {
			audio: "sbmingzhe",
			trigger: {
				player: "loseAfter",
				global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			locked: true,
			filter(event, player) {
				if (player == _status.currentPhase) return false;
				if (player.countMark("old_sbmingzhe_used") >= 3) return false;
				var evt = event.getl(player);
				return evt.cards2?.length;
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2("old_sbmingzhe"), true)
					.set("ai", target => {
						const player = get.player();
						let eff = get.effect(target, { name: "draw" }, player, player);
						if (target.countCharge(true) > 0) eff *= 2.1;
						return eff;
					})
					.forResult();
			},
			async content(event, trigger, player) {
				player.addTempSkill("old_sbmingzhe_used", "roundStart");
				player.addMark("old_sbmingzhe_used", 1, false);
				const target = event.targets[0];
				const cards = trigger.getl(player).cards2;
				if (target.countCharge(true)) target.addCharge();
				if (cards.some(card => get.type(card) != "basic")) await target.draw();
			},
			ai: {
				effect: {
					player(card, player, target) {
						if (player === _status.currentPhase || player.countMark("old_sbmingzhe_used") >= 2) return;
						if (typeof card === "object" && get.position(card) === "h") return [1, 1];
					},
					target(card, player, target) {
						if (target === _status.currentPhase || target.countMark("old_sbmingzhe_used") >= 2) return;
						if (get.tag(card, "lose") || get.tag(card, "discard")) return [1, 1];
					},
				},
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
			},
		},

		//谋张辽
		old_sbtuxi: {
			audio: "sbtuxi",
			trigger: {
				player: "gainAfter",
				global: "loseAsyncAfter",
			},
			filter(event, player) {
				if (player != _status.currentPhase || event.getParent("old_sbtuxi").player == player) return false;
				return event.getg(player).length;
			},
			usable: 3,
			async cost(event, trigger, player) {
				const cards = trigger.getg(player).filter(i => get.owner(i) == player);
				event.result = await player
					.chooseCard(get.prompt(event.name.slice(0, -5)), "将本次获得的任意张牌置于弃牌堆，然后获得至多等量名其他角色的各一张手牌", card => get.event().cards.includes(card), [1, cards.length])
					.set("ai", card => {
						const player = get.player();
						const targets = game.filterPlayer(current => player != current && current.countGainableCards(player, "h") && get.effect(current, { name: "shunshou_copy2" }, player, player) > 0);
						if (ui.selected.cards.length > targets.length) return 0;
						return 6.5 - get.value(card);
					})
					.set("cards", cards)
					.forResult();
			},
			async content(event, trigger, player) {
				const { cards } = event,
					num = cards.length;
				await player.loseToDiscardpile(cards);
				if (!game.hasPlayer(current => player != current && current.countGainableCards(player, "h"))) return;
				const { bool, targets } = await player
					.chooseTarget(
						`获得至多${get.cnNumber(num)}名其他角色的各一张手牌`,
						(card, player, target) => {
							return player != target && target.countGainableCards(player, "h");
						},
						[1, num],
						true
					)
					.set("ai", target => {
						const player = get.player();
						return get.effect(target, { name: "shunshou_copy2" }, player, player);
					})
					.forResult();
				if (bool) await player.gainMultiple(targets.sortBySeat());
			},
		},
		old_sbdengfeng: {
			audio: "sbdengfeng",
			trigger: {
				player: "phaseZhunbeiBegin",
			},
			filter(event, player) {
				return game.hasPlayer(current => player != current);
			},
			async cost(event, trigger, player) {
				const { bool, targets, links } = await player
					.chooseButtonTarget({
						createDialog: [
							`###${get.prompt(event.skill)}###选择一名其他角色并执行一项`,
							[
								[
									["equip", "令一名其他角色获得其装备区里的至多两张牌"],
									["sha", "获得牌堆里的一张【杀】"],
									["all", "背水！失去1点体力并执行所有选项"],
								],
								"textbutton",
							],
						],
						complexSelect: true,
						filterButton(button) {
							if (
								button.link != "sha" &&
								!game.hasPlayer(current => {
									return current != get.player() && current.countCards("e");
								})
							) {
								return false;
							}
							return true;
						},
						filterTarget(card, player, target) {
							if (ui.selected.buttons[0]?.link != "sha") {
								return target.countCards("e") && target != player;
							}
							return target != player;
						},
						ai1(button) {
							const { player } = get.event();
							const bool1 = game.hasPlayer(current => {
								const es = current.getCards("e"),
									att = get.attitude(player, current);
								return (
									current != player &&
									es.some(card => {
										if (att > 0) {
											return get.equipValue(card, current) <= 4;
										}
										return get.equipValue(card, current) > 7;
									})
								);
							});
							let num = 0;
							if (bool1 && ["all", "equip"].includes(button.link)) {
								num++;
							}
							const bool2 = !player.countCards("hs", { name: "sha" }) || player.hasSkill("old_sbtuxi");
							if (bool2 && ["all", "sha"].includes(button.link)) {
								num++;
							}
							if (player.getHp() <= 2 && get.effect(player, { name: "losehp" }, player, player) <= 0) {
								if (button.link == "all") {
									num = 0;
								}
							}
							return num;
						},
						ai2(target) {
							const player = get.player();
							const att = get.attitude(player, target);
							const es = target.getCards("e");
							if ((es.some(card => get.equipValue(card, target) <= 4) && att > 0) || (es.some(card => get.equipValue(card, target) > 7) && att < 0)) {
								return 10;
							}
							return 1;
						},
					})
					.forResult();
				event.result = {
					bool: bool,
					targets: targets,
					cost_data: links,
				};
			},
			async content(event, trigger, player) {
				const {
					cost_data: [control],
					targets: [target],
				} = event;
				if (["equip", "all"].includes(control) && target.countCards("e")) {
					const { cards } = await player.choosePlayerCard(target, true, "e", `选择${get.translation(target)}的至多两张装备牌令其获得之`, [1, 2]).forResult();
					if (cards?.length) {
						await target.gain(cards, "gain2");
					}
				}
				if (["sha", "all"].includes(control)) {
					const card = get.cardPile2(card => card.name == "sha");
					if (card) {
						await player.gain(card, "gain2");
					}
				}
				if (control == "all") {
					await player.loseHp();
				}
			},
		},

		//张郃
		old_sbliaoshi: {
			audio: "sbliaoshi",
			enable: ["chooseToUse", "chooseToRespond"],
			hiddenCard(player, name) {
				return get.type(name) === "basic" && lib.inpile.includes(name) && player.hasCards("he", card => card.hasGaintag("sbqiaobian")) && !player.getStat().skill.old_sbliaoshi;
			},
			getList(event, player) {
				return get.inpileVCardList(info => {
					// 任意基本牌（【杀】的各属性变体由 inpileVCardList 自动展开）
					if (get.type(info[2]) !== "basic") {
						return false;
					}
					const card = get.autoViewAs({ name: info[2], nature: info[3] }, "unsure");
					return event.filterCard(card, player, event);
				});
			},
			usable: 1,
			filter(event, player) {
				return get.info("old_sbliaoshi").getList(event, player).length && player.hasCards("he", card => card.hasGaintag("sbqiaobian"));
			},
			chooseButton: {
				dialog(event, player) {
					const list = get.info("old_sbliaoshi").getList(event, player);
					const dialog = ui.create.dialog("料势", [list, "vcard"], "hidden");
					dialog.direct = true;
					return dialog;
				},
				check(button) {
					if (_status.event.getParent().type !== "phase") {
						return 1;
					}
					const player = get.player();
					const name = button.link[2];
					// 出牌阶段“使用”【闪】没有任何效果，不必为此消耗“巧变”牌
					if (name === "shan") {
						return 0;
					}
					// 【酒】：只有能配合【杀】或用于自救时才有价值
					if (name === "jiu") {
						const value = player.getUseValue({ name: "jiu" });
						if (value <= 0) {
							return 0;
						}
						if (player.countCards("h", "sha")) {
							return value;
						}
					}
					// 【桃】：回复收益较高，但毕竟要消耗“巧变”牌，按半数计
					if (name === "tao") {
						return player.getUseValue({ name: "tao" }) / 2;
					}
					return player.getUseValue({ name, nature: button.link[3] }) / 4;
				},
				backup(links, player) {
					return {
						audio: "sbliaoshi",
						filterCard(card, player) {
							return card.hasGaintag("sbqiaobian");
						},
						position: "he",
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
						},
						popname: true,
					};
				},
				prompt(links, player) {
					return `将一张“巧变”牌当作${get.translation(links[0][3]) || ""}【${get.translation(links[0][2])}】使用或打出`;
				},
			},
			ai: {
				order: 6,
				combo: "sbqiaobian",
				respondShan: true,
				respondSha: true,
				respondTao: true,
				save: true,
				skillTagFilter(player) {
					if (!player.hasCards("he", card => card.hasGaintag("sbqiaobian"))) {
						return false;
					}
				},
				/* tag 只对 get.tag（牌面标记）生效，hasSkillTag 读的是同级字段，
			   所以“可救助/可救人”应由上面的 save、respondTao 表示
			tag: {
				recover: 1,
				save: 1,
			},*/
				result: {
					player(player) {
						if (_status.event.dying) {
							return get.attitude(player, _status.event.dying);
						}
						return 1;
					},
				},
			},
		},

		//谋郭嘉
		old_sbyiji: {
			audio: "sbyiji",
			trigger: { player: ["damageEnd", "dying"] },
			filter(event, player, name) {
				if (event.name == "damage") {
					return event.num > 0;
				}
				const history = game.getAllGlobalHistory();
				for (let i = history.length - 1; i >= 0; i--) {
					const evt = history[i]["everything"];
					for (let j = evt.length - 1; j >= 0; j--) {
						if (evt[j].name == "dying" && evt[j].player == player && evt[j] != event) return false;
					}
					if (history[i].isRound) break;
				}
				return true;
			},
			getIndex(event, player, triggername) {
				if (event.name == "damage") {
					return event.num;
				}
				return 1;
			},
			frequent: true,
			async content(event, trigger, player) {
				const mode = get.mode(),
					name = trigger.name;
				let num = 3;
				await player.draw(num);
				if (!game.hasPlayer(target => target != player) || !player.hasCards("he")) {
					return;
				}
				if (_status.connectMode) game.broadcastAll(() => (_status.noclearcountdown = true));
				let given_map = [];
				while (num > 0 && player.hasCards("he")) {
					const { bool, cards, targets } = await player
						.chooseCardTarget({
							filterCard(card) {
								return !card.hasGaintag("olsujian_given");
							},
							selectCard: [1, num],
							filterTarget: lib.filter.notMe,
							position: "he",
							prompt: "遗计：请选择要分配的卡牌和目标",
							prompt2: "（还可分配" + num + "张）",
							ai1(card) {
								return !ui.selected.cards.length && card.name == "du" ? 1 : 0;
							},
							ai2(target) {
								const player = get.event().player;
								const card = ui.selected.cards[0];
								if (card) return get.value(card, target) * get.attitude(player, target);
								return 0;
							},
						})
						.forResult();
					if (bool) {
						num -= cards.length;
						const target = targets[0];
						if (given_map.some(i => i[0] == target)) {
							given_map[given_map.indexOf(given_map.find(i => i[0] == target))][1].addArray(cards);
						} else given_map.push([target, cards]);
						player.addGaintag(cards, "olsujian_given");
					} else break;
				}
				if (_status.connectMode) {
					game.broadcastAll(() => {
						delete _status.noclearcountdown;
						game.stopCountChoose();
					});
				}
				if (given_map.length) {
					await game
						.loseAsync({
							gain_list: given_map,
							player: player,
							cards: given_map.slice().map(list => list[1]),
							giver: player,
							animate: "giveAuto",
						})
						.setContent("gaincardMultiple");
				}
				player.removeGaintag("olsujian_given");
			},
			ai: {
				maixie: true,
				maixie_hp: true,
				effect: {
					target(card, player, target) {
						if (get.tag(card, "damage")) {
							if (player.hasSkillTag("jueqing", false, target)) return [1, -2];
							if (!target.hasFriend()) return;
							if (target.hp >= 4) return [1, 2];
							if (target.hp == 3) return [1, 1.5];
							if (target.hp == 2) return [1, 0.5];
						}
					},
				},
			},
		},

		//谋高顺
		old_sbxianzhen: {
			audio: "sbxianzhen",
			enable: "phaseUse",
			usable: 1,
			filterTarget(card, player, target) {
				return target !== player;
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				player.addTempSkill("old_sbxianzhen_attack", "phaseUseAfter");
				player.markAuto("old_sbxianzhen_attack", target);
			},
			ai: {
				expose: 0.2,
				order(item, player) {
					return get.order({ name: "sha" }) + 1;
				},
				result: {
					target(player, target) {
						if (
							!player.countCards("hs", card => {
								return get.name(card) === "sha" && player.canUse(card, target, false);
							})
						)
							return -0.1;
						if (target.countCards("h") === 1 && player.canCompare(target)) return -2;
						return -1.5;
					},
				},
			},
			subSkill: {
				attack: {
					audio: "sbxianzhen",
					trigger: { player: "useCardToPlayered" },
					filter(event, player) {
						if (event.card.name !== "sha") return false;
						return player.getStorage("old_sbxianzhen_attack").includes(event.target) && event.target.isIn() && player.canCompare(event.target);
					},
					charlotte: true,
					onremove: true,
					logTarget: "target",
					check(event, player) {
						return get.attitude(player, event.target) < 0;
					},
					prompt(event, player) {
						return `陷阵：是否与${get.translation(event.target)}拼点？`;
					},
					prompt2(event, player) {
						const target = event.target,
							card = event.card;
						return `若你赢，${get.translation(card)}无视防具且不计入次数，且若你本回合未以此法造成过伤害，你对其造成1点伤害；<br>若其拼点牌为【杀】，则你获得之；<br>若其拼点牌为其最后的手牌，则${get.translation(card)}对其造成伤害时，此伤害+1。`;
					},
					group: "old_sbxianzhen_record",
					async content(event, trigger, player) {
						const target = trigger.target,
							card = trigger.card;
						const next = player.chooseToCompare(target);
						let result = await next.forResult();
						if (result.bool) {
							target.addTempSkill("qinggang2");
							target.storage.qinggang2.add(card);
							if (trigger.addCount !== false) {
								trigger.addCount = false;
								const stat = player.getStat("card");
								if (stat[card.name] && stat[card.name] > 0) stat[card.name]--;
							}
							game.log(card, "无视防具且不计入次数限制");
							if (!player.storage.old_sbxianzhen_damaged) {
								player.storage.old_sbxianzhen_damaged = (player.storage.old_sbxianzhen_damaged || 0) + 1;
								player.when("phaseAfter").step(async () => {
									delete player.storage.old_sbxianzhen_damaged;
								});
							}
							if (player.storage.old_sbxianzhen_damaged <= 2) {
								await target.damage();
								await game.delayx();
							}
						}
						const toGain = [];
						for (const lose_list of next.lose_list) {
							let [comparer, cards] = lose_list;
							if (!Array.isArray(cards)) cards = [cards];
							if (comparer === player) continue;
							for (const card of cards) {
								if (get.name(card, comparer) == "sha" && get.position(card, true) == "d") {
									toGain.push(card);
								}
							}
						}
						if (toGain.length) await player.gain(toGain, "gain2");
						if (player.getStorage("old_sbxianzhen_recorded").includes(target)) {
							const id = target.playerid;
							const map = trigger.getParent().customArgs;
							if (!map[id]) map[id] = {};
							if (typeof map[id].extraDamage != "number") {
								map[id].extraDamage = 0;
							}
							map[id].extraDamage++;
							game.log(card, "对", target, "造成的伤害+1");
						}
					},
					intro: {
						content: "本阶段对$使用牌无距离限制，且使用杀指定其为目标后可以与其拼点",
					},
					mod: {
						targetInRange(card, player, target) {
							if (player.getStorage("old_sbxianzhen_attack").includes(target)) return true;
						},
					},
				},
				record: {
					trigger: {
						global: "loseAsyncEnd",
					},
					charlotte: true,
					silent: true,
					filter(event, player) {
						if (event.getParent(2).name !== "old_sbxianzhen_attack") return false;
						return game.hasPlayer(current => {
							if (current.countCards("h")) return false;
							const evt = event.getl(current);
							return evt && evt.hs && evt.hs.length;
						});
					},
					async content(event, trigger, player) {
						const targets = [];
						game.countPlayer(current => {
							if (current.countCards("h")) return false;
							const evt = trigger.getl(current);
							if (evt && evt.hs && evt.hs.length) targets.add(current);
						});
						if (!player.storage.old_sbxianzhen_recorded) {
							player.when("old_sbxianzhen_attackAfter").step(async () => {
								delete player.storage.old_sbxianzhen_recorded;
							});
						}
						player.markAuto("old_sbxianzhen_recorded", targets);
					},
				},
			},
		},

		//谋夏侯渊
		old_sbzhengzi: {
			audio: "sbzhengzi",
			trigger: { player: "phaseEnd" },
			filter(event, player) {
				if (player.isHealthy()) return false;
				return player.getHistory("sourceDamage").reduce((sum, evt) => sum + evt.num, 0) >= player.getHp();
			},
			frequent: true,
			content() {
				player.link(false);
				player.turnOver(false);
				player.draw(2);
			},
		},

		//谋吕布
		old_sbwushuang: {
			audio: "sbwushuang",
			trigger: { source: "damageBegin1" },
			filter(event, player) {
				const target = event.player;
				const evtx = event.getParent(2);
				const card = event.card;
				const name = card?.name;
				if (!card || !["sha", "juedou"].includes(name)) {
					return false;
				}
				if (name == "sha") {
					return !target.hasHistory("useCard", evt => {
						return evt.card.name == "shan" && evt.respondTo && evt.getParent(3) == evtx;
					});
				}
				return !target.hasHistory("respond", evt => {
					return evt.card.name == "sha" && evt.respondTo && evt.getParent(3) == evtx;
				});
			},
			forced: true,
			logTarget: "player",
			logAudio: () => ["sbwushuang4.mp3", "sbwushuang5.mp3"],
			content() {
				trigger.num++;
			},
			group: ["old_sbwushuang_1", "old_sbwushuang_2"],
			preHidden: ["old_sbwushuang_1", "old_sbwushuang_2"],
			subSkill: {
				1: {
					audio: "sbwushuang",
					sourceSkill: "old_sbwushuang",
					logAudio: () => ["sbwushuang1.mp3", "sbwushuang6.mp3"],
					inherit: "wushuang1",
				},
				2: {
					audio: "sbwushuang",
					sourceSkill: "old_sbwushuang",
					logAudio: () => ["sbwushuang1.mp3", "sbwushuang6.mp3"],
					inherit: "wushuang2",
				},
			},
		},
		old_sbliyu: {
			audio: "sbliyu",
			logAudio: index => (typeof index === "number" ? "sbliyu" + index + ".mp3" : 2),
			trigger: { source: "damageSource" },
			filter(event, player) {
				return event.player != player && event?.card?.name == "sha" && event.player.countGainableCards(player, "hej") > 0 && event.player.isIn();
			},
			async cost(event, trigger, player) {
				const target = trigger.player;
				event.result = await player
					.gainPlayerCard(get.prompt2(event.skill), trigger.player, "hej", [1, trigger.num])
					.set("logSkill", [event.skill, [target], null, null, [get.rand(1, 2)]])
					.forResult();
			},
			popup: false,
			async content(event, trigger, player) {
				const cards = event.cards;
				const target = trigger.player;
				const draw = (await target.draw(cards.length).forResult()).cards;
				if (Array.isArray(cards) && Array.isArray(draw)) {
					let types = [cards, draw]
						.map(list => list.map(card => get.type2(card)))
						.flat()
						.unique();
					if (types.length >= 3) {
						let list = [`${get.translation(player)}视为对你指定的另一名其他角色使用一张【决斗】`, `你获得技能〖无双〗直至你下个回合结束`];
						let result;
						const juedou = game.hasPlayer(current => current != player && current != target && player.canUse(new lib.element.VCard({ name: "juedou", isCard: true }), current, false));
						const wushuang = !target.hasSkill("old_sbwushuang", null, false, false);
						if (juedou || wushuang) {
							if (!juedou) {
								result = { control: "选项二" };
							} else if (!wushuang) {
								result = { control: "选项一" };
							} else {
								result = await target
									.chooseControl()
									.set("prompt", get.translation(event.name) + "：请选择一项")
									.set("choiceList", list)
									.set("ai", () => {
										const player = get.player();
										const source = get.event().getParent().player;
										const juedou = new lib.element.VCard({
											name: "juedou",
											isCard: true,
										});
										return game.hasPlayer(target => {
											return ![player, source].includes(target) && source.canUse(juedou, target, false) && get.effect(target, juedou, source, player) > 0;
										})
											? "选项一"
											: "选项二";
									})
									.forResult();
							}
							player.logSkill("old_sbliyu", null, null, null, [result.control == "选项一" ? get.rand(3, 4) : 5]);
							if (result.control == "选项一") {
								const result2 = await target
									.chooseTarget(
										true,
										(card, player, target) => {
											var evt = get.event().getParent();
											return evt.player.canUse({ name: "juedou" }, target) && target != get.player();
										},
										"利驭：请选择一名角色，视为" + get.translation(player) + "对其使用【决斗】"
									)
									.set("ai", function (target) {
										var evt = get.event().getParent();
										return get.effect(target, { name: "juedou" }, evt.player, get.player());
									})
									.set("animate", false)
									.forResult();
								if (result2?.bool && result2.targets?.length) {
									target.line2([player, result2.targets[0]]);
									await game.delayx();
									await player.useCard(new lib.element.VCard({ name: "juedou", isCard: true }), result2.targets[0], false, "noai").set("animate", false);
								}
							} else {
								const skill = event.name + "_effect";
								await target.addAdditionalSkills(skill, "old_sbwushuang");
								target.addTempSkill(skill, { player: "phaseAfter" });
							}
						}
					}
				}
			},
			derivation: "old_sbwushuang",
			subSkill: {
				effect: {
					charlotte: true,
					init(player) {
						game.broadcastAll(player => Array.isArray(player.tempname) && player.tempname.add("sb_lvbu"), player);
					},
					onremove(player) {
						game.broadcastAll(player => Array.isArray(player.tempname) && player.tempname.remove("sb_lvbu"), player);
					},
					mark: true,
					audio: ["sbwushuang2.mp3", "sbwushuang3.mp3"],
					intro: { content: "这熟悉的力量！！！" },
				},
			},
		},

		//谋大乔
		old_sbguose: {
			audio: "sbguose",
			enable: "phaseUse",
			usable: 4,
			discard: false,
			lose: false,
			delay: false,
			filter(event, player) {
				return player.hasCard(card => get.suit(card) == "diamond", "hes") || game.hasPlayer(current => current.hasJudge("lebu"));
			},
			position: "hes",
			filterCard(card, player) {
				if (get.suit(card) != "diamond") {
					return false;
				}
				if (game.checkMod(card, player, "unchanged", "cardEnabled2", player) === false) {
					return false;
				}
				return true;
			},
			selectCard: [0, 1],
			filterTarget(card, player, target) {
				if (!ui.selected.cards.length) {
					if (target.hasJudge("lebu")) {
						return true;
					}
					return false;
				}
				if (player == target) {
					return false;
				}
				return player.canUse(get.autoViewAs({ name: "lebu" }, ui.selected.cards), target);
			},
			complexSelect: true,
			check(card) {
				return 7 - get.value(card);
			},
			async content(event, trigger, player) {
				const [target] = event.targets;
				if (target.hasJudge("lebu")) {
					await target.discard(target.getJudge("lebu"));
				} else {
					const next = player.useCard({ name: "lebu" }, target, event.cards);
					next.audio = false;
					await next;
				}
				await player.draw(2);
			},
			ai: {
				result: {
					target(player, target) {
						if (target.hasJudge("lebu")) {
							return -get.effect(target, { name: "lebu" }, player, target);
						}
						return get.effect(target, { name: "lebu" }, player, target);
					},
				},
				order: 9,
			},
		},

		//谋孙策
		old_sbjiang: {
			audio: "sbjiang",
			trigger: {
				player: "useCardToPlayered",
				target: "useCardToTargeted",
			},
			filter(event, player) {
				return event.card.name === "juedou" || (event.card.name === "sha" && get.color(event.card) === "red");
			},
			frequent: true,
			onremove: true,
			group: ["old_sbjiang_add", "old_sbjiang_qiben"],
			async content(event, trigger, player) {
				await player.draw();
			},
			ai: {
				effect: {
					target_use(card, player, target) {
						if (card.name === "sha" && get.color(card) === "red") {
							return [1, 0.6];
						}
					},
					player_use(card, player, target) {
						if (card.name === "sha" && get.color(card) === "red") {
							return [1, 1];
						}
					},
				},
			},
			subSkill: {
				add: {
					audio: "sbjiang",
					trigger: { player: "useCard2" },
					direct: true,
					filter(event, player) {
						if (event.card.name !== "juedou") {
							return false;
						}
						const info = get.info(event.card);
						if (info.allowMultiple === false) {
							return false;
						}
						if (!event.targets || info.multitarget) {
							return false;
						}
						return game.hasPlayer(current => !event.targets.includes(current) && lib.filter.targetEnabled2(event.card, player, current) && lib.filter.targetInRange(event.card, player, current));
					},
					async content(event, trigger, player) {
						const result = await player
							.chooseTarget({
								prompt: get.prompt("old_sbjiang_add"),
								prompt2: `为${get.translation(trigger.card)}额外指定一个目标，然后失去1点体力`,
								filterTarget: (_card, player, target) => {
									if (_status.event.targets.includes(target)) {
										return false;
									}
									return lib.filter.targetEnabled2(_status.event.card, player, target);
								},
								ai: target => {
									const trigger = _status.event.getTrigger();
									const player = _status.event.player;
									const eff = get.effect(target, trigger.card, player, player);
									if (player.hasZhuSkill("old_sbzhiba") && !player.hasMark("old_sbjiang")) {
										return eff;
									}
									if (eff + get.effect(player, { name: "losehp" }, player) / 8 > 0) {
										return eff;
									}
									return 0;
								},
							})
							.set("targets", trigger.targets)
							.set("card", trigger.card)
							.forResult();
						if (!result.bool) {
							return;
						}
						if (!event.isMine() && !event.isOnline()) {
							await game.delayx();
						}
						player.logSkill("old_sbjiang_add", result.targets);
						trigger.targets.addArray(result.targets);
						await player.loseHp();
					},
				},
				qiben: {
					audio: "sbjiang",
					enable: "phaseUse",
					usable(skill, player) {
						return player.hasMark("old_sbjiang") ? game.countPlayer(current => current.group === "wu") : 1;
					},
					viewAs: { name: "juedou" },
					filterCard: true,
					position: "h",
					selectCard: -1,
					prompt() {
						const player = _status.event.player;
						const limit = player.hasMark("old_sbjiang") ? game.countPlayer(current => current.group === "wu") : 1;
						return `出牌阶段限${get.cnNumber(limit)}次。你可以将所有手牌当【决斗】使用`;
					},
					filter(event, player) {
						const hs = player.getCards("h");
						if (!hs.length) {
							return false;
						}
						for (const card of hs) {
							const mod2 = game.checkMod(card, player, "unchanged", "cardEnabled2", player);
							if (mod2 === false) {
								return false;
							}
						}
						return event.filterCard(get.autoViewAs({ name: "juedou" }, hs));
					},
					ai: {
						order: 0.001,
						result: {
							player(player, target) {
								const cards = player.getCards("h");
								return get.value(cards, player) * Math.sqrt(cards.length) <= 12;
							},
						},
						nokeep: true,
						skillTagFilter(player, tag, arg) {
							if (tag !== "nokeep") {
								return;
							}
							if (arg && (!arg.card || get.name(arg.card) !== "tao")) {
								return false;
							}
							const limit = player.hasMark("old_sbjiang") ? game.countPlayer(current => current.group === "wu") : 1;
							return player.isPhaseUsing() && (player.getStat("skill").old_sbjiang_qiben || 0) < limit && player.hasCard(card => get.name(card) !== "tao", "h");
						},
					},
				},
			},
		},
		old_sbhunzi: {
			audio: "sbhunzi",
			trigger: { player: "dyingAfter" },
			juexingji: true,
			forced: true,
			skillAnimation: true,
			animationColor: "wood",
			derivation: ["sbyingzi", "gzyinghun"],
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.loseMaxHp();
				await player.changeHujia(2, null, true);
				await player.draw(3);
				await player.addSkills(["sbyingzi", "gzyinghun"]);
			},
			ai: {
				threaten(player, target) {
					if (target.hp === 1) {
						return 2;
					}
					return 0.5;
				},
				maixie: true,
				effect: {
					target(card, player, target) {
						if (!target.hasFriend() || target.hp > 1) {
							return;
						}
						if (get.tag(card, "damage") === 1 && ((target.hasZhuSkill("old_sbzhiba") && game.countPlayer(current => current !== target && current.group === "wu")) || player.countCards("hs", card => player.canSaveCard(card, target)) + target.countCards("hs", card => target.canSaveCard(card, target)) > 0) && !target.isTurnedOver() && _status.currentPhase !== target && get.distance(_status.currentPhase, target, "absolute") <= 3) {
							return [0.5, 1];
						}
					},
				},
			},
		},
		old_sbzhiba: {
			audio: "sbzhiba",
			trigger: { player: "dying" },
			filter(event, player) {
				if (!player.hasZhuSkill("old_sbzhiba")) {
					return false;
				}
				return player.hp <= 0;
			},
			zhuSkill: true,
			limited: true,
			skillAnimation: true,
			animationColor: "wood",
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				const targets = game.filterPlayer(current => current.group === "wu" && current !== player).sortBySeat(_status.currentPhase);
				const num = game.countPlayer(current => current.group === "wu");
				const recoverEvent = player.recover(num);
				player.addMark("old_sbjiang", 1, false);
				player.addTempSkill("old_sbzhiba_draw");
				await recoverEvent;
				for (const target of targets) {
					await target.damage({ nosource: true });
				}
			},
			subSkill: {
				draw: {
					trigger: { global: "dieAfter" },
					filter(event, player) {
						return event.getParent(3).name === "old_sbzhiba";
					},
					forced: true,
					charlotte: true,
					async content(event, trigger, player) {
						await player.draw(3);
					},
				},
			},
		},

		//初版谋诸葛亮
		old_sbhuoji: {
			audio: "sbhuoji",
			dutySkill: true,
			onremove(player, skill) {
				player.removeSkill("old_sbhuoji_count");
			},
			derivation: ["old_sbguanxing", "old_sbkongcheng"],
			group: ["old_sbhuoji_fire", "old_sbhuoji_achieve", "old_sbhuoji_fail", "old_sbhuoji_mark"],
			subSkill: {
				fire: {
					audio: "sbhuoji1.mp3",
					enable: "phaseUse",
					filterTarget: lib.filter.notMe,
					prompt: "选择一名其他角色，对其与其势力相同的所有其他角色各造成1点火属性伤害",
					usable: 1,
					line: "fire",
					async content(event, trigger, player) {
						const { target } = event;
						await target.damage({ nature: "fire" });
						const targets = game.filterPlayer(current => current !== player && current !== target && current.group === target.group);
						if (!targets.length) {
							return;
						}
						player.line(targets, "fire");
						await game.delayx();
						await game.doAsyncInOrder(targets, current => current.damage({ nature: "fire" }));
					},
					ai: {
						order: 7,
						fireAttack: true,
						result: {
							target(player, target) {
								const att = get.attitude(player, target);
								return get.sgn(att) * game.filterPlayer(current => current !== player && current.group === target.group).reduce((num, current) => num + get.damageEffect(current, player, player, "fire"), 0);
							},
						},
					},
				},
				achieve: {
					audio: "sbhuoji2.mp3",
					trigger: { player: "phaseZhunbeiBegin" },
					filter(event, player) {
						return player.getAllHistory("sourceDamage", evt => evt.hasNature("fire") && evt.player !== player).reduce((num, evt) => num + evt.num, 0) >= game.players.length + game.dead.length;
					},
					forced: true,
					locked: false,
					skillAnimation: true,
					animationColor: "fire",
					async content(event, trigger, player) {
						player.awakenSkill("old_sbhuoji");
						game.log(player, "成功完成使命");
						player.changeSkin("old_sbhuoji", "sb_zhugeliang");
						player.changeSkills(["old_sbguanxing", "old_sbkongcheng"], ["old_sbhuoji", "old_sbkanpo", "twkanpo"]);
					},
				},
				fail: {
					audio: "sbhuoji3.mp3",
					trigger: { player: "dying" },
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						player.awakenSkill("old_sbhuoji");
						game.log(player, "使命失败");
					},
				},
				mark: {
					charlotte: true,
					trigger: { source: "damage" },
					filter(event, player) {
						return event.hasNature("fire");
					},
					firstDo: true,
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						player.addTempSkill("old_sbhuoji_count", {
							player: ["old_sbhuoji_achieveBegin", "old_sbhuoji_failBegin"],
						});
						player.storage.old_sbhuoji_count = player.getAllHistory("sourceDamage", evt => evt.hasNature("fire") && evt.player !== player).reduce((num, evt) => num + evt.num, 0);
						player.markSkill("old_sbhuoji_count");
					},
				},
				count: {
					charlotte: true,
					onremove: true,
					intro: { content: "本局游戏已造成过#点火属性伤害" },
				},
			},
		},
		old_sbkanpo: {
			audio: "sbkanpo",
			trigger: { global: "roundStart" },
			forced: true,
			locked: false,
			init(player) {
				if (!player.storage.old_sbkanpo) {
					player.storage.old_sbkanpo = [[], []];
					player.markSkill("old_sbkanpo");
				}
			},
			async content(event, trigger, player) {
				const storage = player.storage.old_sbkanpo;
				const sum = 3;
				storage[0] = [];
				player.markSkill("old_sbkanpo");
				const list = get.inpileVCardList(info => {
					if (info[2] === "sha" && info[3]) {
						return false;
					}
					return info[0] !== "equip";
				});
				const func = () => {
					const event = get.event();
					const controls = [
						link => {
							const evt = get.event();
							if (evt.dialog && evt.dialog.buttons) {
								for (const button of evt.dialog.buttons) {
									button.classList.remove("selectable");
									button.classList.remove("selected");
									const counterNode = button.querySelector(".caption");
									if (counterNode) {
										counterNode.childNodes[0].innerHTML = ``;
									}
								}
								ui.selected.buttons.length = 0;
								game.check();
							}
						},
					];
					event.controls = [ui.create.control(controls.concat(["清除选择", "stayleft"]))];
				};
				const closeFunc = () => {
					const event = get.event();
					if (!event?.controls) {
						return;
					}
					event.controls[0].close();
				};
				if (event.isMine()) {
					func();
				} else if (event.isOnline()) {
					event.player.send(func);
				}
				const result = await player
					.chooseButton({
						createDialog: [`看破：是否记录至多${get.cnNumber(sum)}个牌名？`, [list, "vcard"]],
						selectButton: [1, sum],
						forced: false,
						ai: button => {
							if (ui.selected.buttons.length >= Math.max(3, game.countPlayer() / 2)) {
								return 0;
							}
							switch (button.link[2]) {
								case "wuxie":
									return 5 + Math.random();
								case "sha":
									return 5 + Math.random();
								case "tao":
									return 4 + Math.random();
								case "jiu":
									return 3 + Math.random();
								case "lebu":
									return 3 + Math.random();
								case "shan":
									return 4.5 + Math.random();
								case "wuzhong":
									return 4 + Math.random();
								case "shunshou":
									return 2.7 + Math.random();
								case "nanman":
									return 2 + Math.random();
								case "wanjian":
									return 1.6 + Math.random();
								default:
									return 1.5 + Math.random();
							}
						},
						filterButton: button => !_status.event.names.includes(button.link[2]),
					})
					.set("names", storage[1])
					.set("custom", {
						add: {
							confirm(bool) {
								if (bool !== true) {
									return;
								}
								const event = get.event().parent;
								if (event.controls) {
									for (const control of event.controls) {
										control.close();
									}
								}
								if (ui.confirm) {
									ui.confirm.close();
								}
								game.uncheck();
							},
							button() {
								if (ui.selected.buttons.length) {
									return;
								}
								const event = get.event();
								if (event.dialog && event.dialog.buttons) {
									for (const button of event.dialog.buttons) {
										const counterNode = button.querySelector(".caption");
										if (counterNode) {
											counterNode.childNodes[0].innerHTML = ``;
										}
									}
								}
								const evt = event.parent;
								if (evt.controls) {
									evt.controls[0].classList.add("disabled");
								}
							},
						},
						replace: {
							button(button) {
								const event = get.event();
								const sum = event.sum;
								if (!event.isMine()) {
									return;
								}
								if (!button.classList.contains("selectable")) {
									return;
								}
								if (ui.selected.buttons.length >= sum) {
									return false;
								}
								button.classList.add("selected");
								ui.selected.buttons.push(button);
								let counterNode = button.querySelector(".caption");
								const count = ui.selected.buttons.filter(current => current === button).length;
								if (counterNode) {
									counterNode = counterNode.childNodes[0];
									counterNode.innerHTML = `×${count}`;
								} else {
									counterNode = ui.create.caption(`<span style="font-size:24px; font-family:xinwei; text-shadow:#FFF 0 0 4px, #FFF 0 0 4px, rgba(74,29,1,1) 0 0 3px;">×${count}</span>`, button);
									counterNode.style.right = "5px";
									counterNode.style.bottom = "2px";
								}
								const evt = event.parent;
								if (evt.controls) {
									evt.controls[0].classList.remove("disabled");
								}
								game.check();
							},
						},
					})
					.set("sum", sum)
					.forResult();
				if (result.bool) {
					const names = result.links.map(link => link[2]);
					storage[0] = names;
					storage[1] = names;
				} else {
					storage[1] = [];
					if (event.isMine()) {
						closeFunc();
					} else if (event.isOnline()) {
						event.player.send(closeFunc);
					}
				}
				player.markSkill("old_sbkanpo");
			},
			marktext: "破",
			intro: {
				markcount(storage) {
					return storage[0].length;
				},
				mark(dialog, content, player) {
					const names = player.getStorage("old_sbkanpo")[0];
					if (player.isUnderControl(true) && names.length) {
						dialog.addText("当前记录牌名：");
						dialog.addSmall([names, "vcard"]);
					}
				},
			},
			group: "old_sbkanpo_kanpo",
			subSkill: {
				kanpo: {
					audio: "sbkanpo",
					trigger: { global: "useCard" },
					filter(event, player) {
						return event.player !== player && player.storage.old_sbkanpo[0].includes(event.card.name);
					},
					prompt2(event, player) {
						return `移除${get.translation(event.card.name)}的记录，令${get.translation(event.card)}无效`;
					},
					check(event, player) {
						let effect = 0;
						if (["wuxie", "shan"].includes(event.card.name)) {
							if (get.attitude(player, event.player) < -1) {
								effect = -1;
							}
						} else if (event.targets && event.targets.length) {
							for (const target of event.targets) {
								effect += get.effect(target, event.card, event.player, player);
							}
						}
						if (effect >= 0) {
							return false;
						}
						if (event.card.name !== "sha") {
							return true;
						}
						const target = event.targets[0];
						if (target === player) {
							return !player.countCards("h", "shan");
						}
						return target.hp === 1 || (target.countCards("h") <= 2 && target.hp <= 2);
					},
					logTarget: "player",
					async content(event, trigger, player) {
						player.storage.old_sbkanpo[0].remove(trigger.card.name);
						player.markSkill("old_sbkanpo");
						trigger.targets.length = 0;
						trigger.all_excluded = true;
						await player.draw();
					},
				},
			},
		},
		old_sbguanxing: {
			audio: "sbguanxing",
			trigger: { player: ["phaseZhunbeiBegin", "phaseJieshuBegin"] },
			filter(event, player) {
				const hasStars = player.hasCard(card => card.hasGaintag("old_sbguanxing"), "s");
				if (event.name === "phaseZhunbei") {
					return true;
				}
				return hasStars && player.hasSkill("old_sbguanxing_on");
			},
			forced: true,
			locked: false,
			async content(event, trigger, player) {
				if (trigger.name === "phaseZhunbei") {
					const oldCards = player.getCards("s", card => card.hasGaintag("old_sbguanxing"));
					const first = player.countMark("old_sbguanxingx") === 0;
					player.addMark("old_sbguanxingx", 1, false);
					const num = first ? 7 : Math.min(7, oldCards.length + 1);
					if (oldCards.length) {
						await player.loseToDiscardpile({ cards: oldCards });
					}
					const newCards = get.cards(num);
					player.$gain2(newCards, false);
					game.log(player, "将", newCards, "置于了武将牌上");
					const loseEvent = player.loseToSpecial(newCards, "old_sbguanxing");
					loseEvent.visible = true;
					player.markSkill("old_sbguanxing");
					await loseEvent;
				}
				const cards = player.getCards("s", card => card.hasGaintag("old_sbguanxing"));
				if (!cards.length) {
					if (trigger.name === "phaseZhunbei") {
						player.addTempSkill("old_sbguanxing_on");
					}
					return;
				}
				const result = await player
					.chooseToMove({
						allowChooseAll: true,
						list: [["你的“星”", cards], ["牌堆顶"]],
						prompt: "观星：点击或拖动将牌移动到牌堆顶",
						processAI: list => {
							const cards = list[0][1].slice();
							const player = _status.event.player;
							const name = _status.event.getTrigger().name;
							const target = name === "phaseZhunbei" ? player : player.getNext();
							const judges = target.getCards("j");
							const top = [];
							const att = get.sgn(get.attitude(player, target));
							if (judges.length && att !== 0 && (target !== player || !player.hasWuxie())) {
								for (const _judgeCard of judges) {
									const judge = (card, num) => get.judge(card) * num;
									cards.sort((a, b) => judge(b, att) - judge(a, att));
									if (judge(cards[0], att) < 0) {
										break;
									}
									top.unshift(cards.shift());
								}
							}
							return [cards, top];
						},
					})
					.forResult();
				if (!result.bool) {
					if (trigger.name === "phaseZhunbei") {
						player.addTempSkill("old_sbguanxing_on");
					}
					return;
				}
				const topCards = result.moved[1];
				if (!topCards.length && trigger.name === "phaseZhunbei") {
					player.addTempSkill("old_sbguanxing_on");
				}
				const loseEvent = player.loseToDiscardpile({
					cards: topCards,
					position: ui.cardPile,
					insert_card: true,
				});
				loseEvent.log = false;
				game.log(player, "将", topCards, "置于了牌堆顶");
				await loseEvent;
			},
			group: "old_sbguanxing_unmark",
			subSkill: {
				on: { charlotte: true },
				unmark: {
					trigger: { player: "loseAfter" },
					filter(event, player) {
						if (!event.ss || !event.ss.length) {
							return false;
						}
						return !player.countCards("s", card => card.hasGaintag("old_sbguanxing"));
					},
					charlotte: true,
					forced: true,
					silent: true,
					async content(event, trigger, player) {
						player.unmarkSkill("old_sbguanxing");
					},
				},
			},
			marktext: "星",
			intro: {
				mark(dialog, storage, player) {
					const cards = player.getCards("s", card => card.hasGaintag("old_sbguanxing"));
					if (!cards.length) {
						return;
					}
					dialog.addAuto(cards);
				},
				markcount(storage, player) {
					return player.countCards("s", card => card.hasGaintag("old_sbguanxing"));
				},
				onunmark(storage, player) {
					const cards = player.getCards("s", card => card.hasGaintag("old_sbguanxing"));
					if (cards.length) {
						player.loseToDiscardpile({ cards });
					}
				},
			},
			mod: {
				aiOrder(player, card, num) {
					const cards = player.getCards("s", card => card.hasGaintag("old_sbguanxing"));
					if (get.itemtype(card) === "card" && card.hasGaintag("old_sbguanxing")) {
						return num + (cards.length > 1 ? 0.5 : -0.0001);
					}
				},
			},
		},
		old_sbkongcheng: {
			audio: "sbkongcheng",
			trigger: { player: ["damageBegin3", "damageBegin4"] },
			filter(event, player, name) {
				if (!player.hasSkill("old_sbguanxing")) {
					return false;
				}
				const num = player.countCards("s", card => card.hasGaintag("old_sbguanxing"));
				if (name === "damageBegin3" && !num) {
					return true;
				}
				if (name === "damageBegin4" && num) {
					return true;
				}
				return false;
			},
			forced: true,
			async content(event, trigger, player) {
				const num = player.countCards("s", card => card.hasGaintag("old_sbguanxing"));
				if (!num && event.triggername === "damageBegin3") {
					trigger.num++;
				} else if (num && event.triggername === "damageBegin4") {
					await player
						.judge({
							judge: result => (get.number(result) <= get.player().countCards("s", card => card.hasGaintag("old_sbguanxing")) ? 2 : -1),
							judge2: result => result.bool,
						})
						.set("callback", async (event, trigger, player) => {
							if (event.judgeResult.number <= player.countCards("s", card => card.hasGaintag("old_sbguanxing"))) {
								event.getParent("old_sbkongcheng").getTrigger().num--;
							}
						});
				}
			},
			ai: {
				combo: "old_sbguanxing",
			},
		},

		//二版谋诸葛亮
		oldx_sbhuoji: {
			audio: "sbhuoji",
			dutySkill: true,
			onremove(player, skill) {
				player.removeSkill("oldx_sbhuoji_count");
			},
			derivation: ["oldx_sbguanxing", "oldx_sbkongcheng"],
			group: ["oldx_sbhuoji_fire", "oldx_sbhuoji_achieve", "oldx_sbhuoji_fail", "oldx_sbhuoji_mark"],
			subSkill: {
				fire: {
					audio: "sbhuoji1.mp3",
					enable: "phaseUse",
					filterTarget: lib.filter.notMe,
					prompt: "选择一名其他角色，对其与其势力相同的所有其他角色各造成1点火属性伤害",
					usable: 1,
					line: "fire",
					async content(event, trigger, player) {
						const { target } = event;
						await target.damage({ nature: "fire" });
						const targets = game.filterPlayer(current => current !== player && current !== target && current.group === target.group);
						if (!targets.length) {
							return;
						}
						player.line(targets, "fire");
						await game.delayx();
						await game.doAsyncInOrder(targets, current => current.damage({ nature: "fire" }));
					},
					ai: {
						order: 7,
						fireAttack: true,
						result: {
							target(player, target) {
								const att = get.attitude(player, target);
								return get.sgn(att) * game.filterPlayer(current => current !== player && current.group === target.group).reduce((num, current) => num + get.damageEffect(current, player, player, "fire"), 0);
							},
						},
					},
				},
				achieve: {
					audio: "sbhuoji2.mp3",
					trigger: { player: "phaseZhunbeiBegin" },
					filter(event, player) {
						return player.getAllHistory("sourceDamage", evt => evt.hasNature("fire") && evt.player !== player).reduce((num, evt) => num + evt.num, 0) >= game.players.length + game.dead.length;
					},
					forced: true,
					locked: false,
					skillAnimation: true,
					animationColor: "fire",
					async content(event, trigger, player) {
						player.awakenSkill("oldx_sbhuoji");
						game.log(player, "成功完成使命");
						player.changeSkin("oldx_sbhuoji", "sb_zhugeliang");
						player.changeSkills(["oldx_sbguanxing", "oldx_sbkongcheng"], ["oldx_sbhuoji", "oldx_sbkanpo", "twkanpo"]);
					},
				},
				fail: {
					audio: "sbhuoji3.mp3",
					trigger: { player: "dying" },
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						player.awakenSkill("oldx_sbhuoji");
						game.log(player, "使命失败");
					},
				},
				mark: {
					charlotte: true,
					trigger: { source: "damage" },
					filter(event, player) {
						return event.hasNature("fire");
					},
					firstDo: true,
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						player.addTempSkill("oldx_sbhuoji_count", {
							player: ["oldx_sbhuoji_achieveBegin", "oldx_sbhuoji_failBegin"],
						});
						player.storage.oldx_sbhuoji_count = player.getAllHistory("sourceDamage", evt => evt.hasNature("fire") && evt.player !== player).reduce((num, evt) => num + evt.num, 0);
						player.markSkill("oldx_sbhuoji_count");
					},
				},
				count: {
					charlotte: true,
					onremove: true,
					intro: { content: "本局游戏已造成过#点火属性伤害" },
				},
			},
		},
		oldx_sbkanpo: {
			audio: "sbkanpo",
			trigger: { global: "roundStart" },
			filter(event, player) {
				const storage = player.storage.oldx_sbkanpo;
				return storage[0] || storage[1].length;
			},
			forced: true,
			locked: false,
			init(player) {
				if (!player.storage.oldx_sbkanpo) {
					player.storage.oldx_sbkanpo = [10, [], []];
					player.markSkill("oldx_sbkanpo");
				}
			},
			async content(event, trigger, player) {
				const storage = player.storage.oldx_sbkanpo;
				const sum = storage[0];
				storage[1] = [];
				player.markSkill("oldx_sbkanpo");
				if (!sum) {
					return;
				}
				const list = get.inpileVCardList(info => {
					if (info[2] === "sha" && info[3]) {
						return false;
					}
					return info[0] !== "equip";
				});
				const func = () => {
					const event = get.event();
					const controls = [
						link => {
							const evt = get.event();
							if (evt.dialog && evt.dialog.buttons) {
								for (const button of evt.dialog.buttons) {
									button.classList.remove("selectable");
									button.classList.remove("selected");
									const counterNode = button.querySelector(".caption");
									if (counterNode) {
										counterNode.childNodes[0].innerHTML = ``;
									}
								}
								ui.selected.buttons.length = 0;
								game.check();
							}
						},
					];
					event.controls = [ui.create.control(controls.concat(["清除选择", "stayleft"]))];
				};
				const closeFunc = () => {
					const event = get.event();
					if (!event?.controls) {
						return;
					}
					event.controls[0].close();
				};
				if (event.isMine()) {
					func();
				} else if (event.isOnline()) {
					event.player.send(func);
				}
				const result = await player
					.chooseButton({
						createDialog: [`看破：是否记录至多${get.cnNumber(sum)}个牌名？`, [list, "vcard"]],
						selectButton: [1, sum],
						forced: false,
						ai: button => {
							if (ui.selected.buttons.length >= Math.max(3, game.countPlayer() / 2)) {
								return 0;
							}
							switch (button.link[2]) {
								case "wuxie":
									return 5 + Math.random();
								case "sha":
									return 5 + Math.random();
								case "tao":
									return 4 + Math.random();
								case "jiu":
									return 3 + Math.random();
								case "lebu":
									return 3 + Math.random();
								case "shan":
									return 4.5 + Math.random();
								case "wuzhong":
									return 4 + Math.random();
								case "shunshou":
									return 2.7 + Math.random();
								case "nanman":
									return 2 + Math.random();
								case "wanjian":
									return 1.6 + Math.random();
								default:
									return 1.5 + Math.random();
							}
						},
						filterButton: button => !_status.event.names.includes(button.link[2]),
					})
					.set("names", storage[2])
					.set("custom", {
						add: {
							confirm(bool) {
								if (bool !== true) {
									return;
								}
								const event = get.event().parent;
								if (event.controls) {
									for (const control of event.controls) {
										control.close();
									}
								}
								if (ui.confirm) {
									ui.confirm.close();
								}
								game.uncheck();
							},
							button() {
								if (ui.selected.buttons.length) {
									return;
								}
								const event = get.event();
								if (event.dialog && event.dialog.buttons) {
									for (const button of event.dialog.buttons) {
										const counterNode = button.querySelector(".caption");
										if (counterNode) {
											counterNode.childNodes[0].innerHTML = ``;
										}
									}
								}
								const evt = event.parent;
								if (evt.controls) {
									evt.controls[0].classList.add("disabled");
								}
							},
						},
						replace: {
							button(button) {
								const event = get.event();
								const sum = event.sum;
								if (!event.isMine()) {
									return;
								}
								if (!button.classList.contains("selectable")) {
									return;
								}
								if (ui.selected.buttons.length >= sum) {
									return false;
								}
								button.classList.add("selected");
								ui.selected.buttons.push(button);
								let counterNode = button.querySelector(".caption");
								const count = ui.selected.buttons.filter(current => current === button).length;
								if (counterNode) {
									counterNode = counterNode.childNodes[0];
									counterNode.innerHTML = `×${count}`;
								} else {
									counterNode = ui.create.caption(`<span style="font-size:24px; font-family:xinwei; text-shadow:#FFF 0 0 4px, #FFF 0 0 4px, rgba(74,29,1,1) 0 0 3px;">×${count}</span>`, button);
									counterNode.style.right = "5px";
									counterNode.style.bottom = "2px";
								}
								const evt = event.parent;
								if (evt.controls) {
									evt.controls[0].classList.remove("disabled");
								}
								game.check();
							},
						},
					})
					.set("sum", sum)
					.forResult();
				if (result.bool) {
					const names = result.links.map(link => link[2]);
					storage[0] -= names.length;
					storage[1] = names;
					storage[2] = names;
				} else {
					storage[2] = [];
					if (event.isMine()) {
						closeFunc();
					} else if (event.isOnline()) {
						event.player.send(closeFunc);
					}
				}
				player.markSkill("oldx_sbkanpo");
			},
			marktext: "破",
			intro: {
				markcount(storage) {
					return storage[1].length;
				},
				mark(dialog, content, player) {
					const storage = player.getStorage("oldx_sbkanpo");
					const sum = storage[0];
					const names = storage[1];
					dialog.addText(`剩余可记录${sum}次牌名`);
					if (player.isUnderControl(true) && names.length) {
						dialog.addText("当前记录牌名：");
						dialog.addSmall([names, "vcard"]);
					}
				},
			},
			group: "oldx_sbkanpo_kanpo",
			subSkill: {
				kanpo: {
					audio: "sbkanpo",
					trigger: { global: "useCard" },
					filter(event, player) {
						return event.player !== player && player.storage.oldx_sbkanpo[1].includes(event.card.name);
					},
					prompt2(event, player) {
						return `移除${get.translation(event.card.name)}的记录，令${get.translation(event.card)}无效`;
					},
					check(event, player) {
						let effect = 0;
						if (["wuxie", "shan"].includes(event.card.name)) {
							if (get.attitude(player, event.player) < -1) {
								effect = -1;
							}
						} else if (event.targets && event.targets.length) {
							for (const target of event.targets) {
								effect += get.effect(target, event.card, event.player, player);
							}
						}
						if (effect >= 0) {
							return false;
						}
						if (event.card.name !== "sha") {
							return true;
						}
						const target = event.targets[0];
						if (target === player) {
							return !player.countCards("h", "shan");
						}
						return target.hp === 1 || (target.countCards("h") <= 2 && target.hp <= 2);
					},
					logTarget: "player",
					async content(event, trigger, player) {
						player.storage.oldx_sbkanpo[1].remove(trigger.card.name);
						player.markSkill("oldx_sbkanpo");
						trigger.targets.length = 0;
						trigger.all_excluded = true;
						await player.draw();
					},
				},
			},
		},
		oldx_sbguanxing: {
			audio: "sbguanxing",
			trigger: { player: ["phaseZhunbeiBegin", "phaseJieshuBegin"] },
			filter(event, player) {
				const hasStars = player.hasCard(card => card.hasGaintag("oldx_sbguanxing"), "s");
				if (event.name === "phaseZhunbei") {
					return hasStars || 7 - lib.skill.oldx_sbguanxing.getNum * player.countMark("oldx_sbguanxingx") > 0;
				}
				return hasStars && player.hasSkill("oldx_sbguanxing_on");
			},
			forced: true,
			locked: false,
			async content(event, trigger, player) {
				if (trigger.name === "phaseZhunbei") {
					player.addMark("oldx_sbguanxingx", 1, false);
					const oldCards = player.getCards("s", card => card.hasGaintag("oldx_sbguanxing"));
					const markCount = player.countMark("oldx_sbguanxingx") - 1;
					const num = Math.max(0, 7 - lib.skill.oldx_sbguanxing.getNum * markCount);
					if (oldCards.length) {
						await player.loseToDiscardpile({ cards: oldCards });
					}
					if (num) {
						const newCards = get.cards(num);
						player.$gain2(newCards, false);
						game.log(player, "将", newCards, "置于了武将牌上");
						const loseEvent = player.loseToSpecial(newCards, "oldx_sbguanxing");
						loseEvent.visible = true;
						player.markSkill("oldx_sbguanxing");
						await loseEvent;
					}
				}
				const cards = player.getCards("s", card => card.hasGaintag("oldx_sbguanxing"));
				if (!cards.length) {
					if (trigger.name === "phaseZhunbei") {
						player.addTempSkill("oldx_sbguanxing_on");
					}
					return;
				}
				const result = await player
					.chooseToMove({
						allowChooseAll: true,
						list: [["你的“星”", cards], ["牌堆顶"]],
						prompt: "观星：点击或拖动将牌移动到牌堆顶",
						processAI: list => {
							const cards = list[0][1].slice();
							const player = _status.event.player;
							const name = _status.event.getTrigger().name;
							const target = name === "phaseZhunbei" ? player : player.getNext();
							const judges = target.getCards("j");
							const top = [];
							const att = get.sgn(get.attitude(player, target));
							if (judges.length && att !== 0 && (target !== player || !player.hasWuxie())) {
								for (const _judgeCard of judges) {
									const judge = (card, num) => get.judge(card) * num;
									cards.sort((a, b) => judge(b, att) - judge(a, att));
									if (judge(cards[0], att) < 0) {
										break;
									}
									top.unshift(cards.shift());
								}
							}
							return [cards, top];
						},
					})
					.forResult();
				if (!result.bool) {
					if (trigger.name === "phaseZhunbei") {
						player.addTempSkill("oldx_sbguanxing_on");
					}
					return;
				}
				const topCards = result.moved[1];
				if (!topCards.length && trigger.name === "phaseZhunbei") {
					player.addTempSkill("oldx_sbguanxing_on");
				}
				const loseEvent = player.loseToDiscardpile({
					cards: topCards,
					position: ui.cardPile,
					insert_card: true,
				});
				loseEvent.log = false;
				game.log(player, "将", topCards, "置于了牌堆顶");
				await loseEvent;
			},
			getNum: 2,
			group: "oldx_sbguanxing_unmark",
			subSkill: {
				on: { charlotte: true },
				unmark: {
					trigger: { player: "loseAfter" },
					filter(event, player) {
						if (!event.ss || !event.ss.length) {
							return false;
						}
						return !player.countCards("s", card => card.hasGaintag("oldx_sbguanxing"));
					},
					charlotte: true,
					forced: true,
					silent: true,
					async content(event, trigger, player) {
						player.unmarkSkill("oldx_sbguanxing");
					},
				},
			},
			marktext: "星",
			intro: {
				mark(dialog, storage, player) {
					const cards = player.getCards("s", card => card.hasGaintag("oldx_sbguanxing"));
					if (!cards.length) {
						return;
					}
					dialog.addAuto(cards);
				},
				markcount(storage, player) {
					return player.countCards("s", card => card.hasGaintag("oldx_sbguanxing"));
				},
				onunmark(storage, player) {
					const cards = player.getCards("s", card => card.hasGaintag("oldx_sbguanxing"));
					if (cards.length) {
						player.loseToDiscardpile({ cards });
					}
				},
			},
			mod: {
				aiOrder(player, card, num) {
					const cards = player.getCards("s", card => card.hasGaintag("oldx_sbguanxing"));
					if (get.itemtype(card) === "card" && card.hasGaintag("oldx_sbguanxing")) {
						return num + (cards.length > 1 ? 0.5 : -0.0001);
					}
				},
			},
		},
		oldx_sbkongcheng: {
			audio: "sbkongcheng",
			trigger: { player: ["damageBegin3", "damageBegin4"] },
			filter(event, player, name) {
				if (!player.hasSkill("oldx_sbguanxing")) {
					return false;
				}
				const num = player.countCards("s", card => card.hasGaintag("oldx_sbguanxing"));
				if (name === "damageBegin3" && !num) {
					return true;
				}
				if (name === "damageBegin4" && num) {
					return true;
				}
				return false;
			},
			forced: true,
			async content(event, trigger, player) {
				const num = player.countCards("s", card => card.hasGaintag("oldx_sbguanxing"));
				if (!num && event.triggername === "damageBegin3") {
					trigger.num++;
				} else if (num && event.triggername === "damageBegin4") {
					await player
						.judge({
							judge: result => (get.number(result) <= get.player().countCards("s", card => card.hasGaintag("oldx_sbguanxing")) ? 2 : -1),
							judge2: result => result.bool,
						})
						.set("callback", async (event, trigger, player) => {
							if (event.judgeResult.number <= player.countCards("s", card => card.hasGaintag("oldx_sbguanxing"))) {
								event.getParent("oldx_sbkongcheng").getTrigger().num--;
							}
						});
				}
			},
			ai: {
				combo: "oldx_sbguanxing",
			},
		},

		//谋孟获
		old_sbzaiqi: {
			audio: "sbzaiqi",
			trigger: {
				player: "phaseDiscardEnd",
			},
			chargeSkill: 7,
			init(player) {
				player.addCharge(3, false);
			},
			filter(event, player) {
				return player.countCharge() > 0;
			},
			group: "old_sbzaiqi_backflow",
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget({
						prompt: get.prompt("old_sbzaiqi"),
						prompt2: "选择任意名角色并消耗等量蓄力值，令这些角色选择一项：1.令你摸一张牌；2.弃置一张牌，然后你回复1点体力",
						selectTarget: [1, player.countMark("charge")],
						ai: target => {
							const player = _status.event.player;
							const att = get.attitude(player, target);
							return 3 - get.sgn(att) + Math.abs(att / 1000);
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const targets = event.targets.sortBySeat();
				player.removeCharge(targets.length);
				for (const target of targets) {
					let discarded = false;
					if (target.hasCards("he")) {
						const result = await target
							.chooseToDiscard({
								prompt: `${get.translation(player)}对你发动了【再起】`,
								prompt2: "是否弃置一张牌令其回复1点体力？或者点击“取消”，令该角色摸一张牌。",
								position: "he",
								ai: card => {
									const eff = _status.event.eff;
									const att = _status.event.att;
									if ((eff > 0 && att > 0) || (eff <= 0 && att < 0)) {
										return 5.5 - get.value(card);
									}
									return 0;
								},
							})
							.set("eff", get.recoverEffect(player, player, target))
							.set("att", get.attitude(player, target))
							.forResult();
						discarded = result.bool;
					}
					target.line(player);
					if (discarded) {
						await player.recover({ source: target });
					} else {
						await player.draw();
					}
					await game.delayex();
				}
			},
			subSkill: {
				backflow: {
					audio: "sbzaiqi",
					trigger: {
						source: "damageSource",
					},
					usable: 1,
					filter(event, player) {
						if (!player.countCharge(true)) {
							return false;
						}
						if (event.name === "damage") {
							return true;
						}
						return event.name !== "phase" || game.phaseNumber === 0;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						player.addCharge(trigger.name === "damage" ? 1 : 3);
					},
				},
			},
		},

		//谋祝融
		old_sblieren: {
			audio: "sblieren",
			trigger: { player: "useCardToPlayered" },
			filter(event, player) {
				return event.targets.length === 1 && event.card.name === "sha" && player.canCompare(event.target, true);
			},
			check(event, player) {
				return get.attitude(player, event.target) <= 0 || game.hasPlayer(current => get.damageEffect(current, player, player) > 0);
			},
			logTarget: "target",
			async content(event, trigger, player) {
				await player.draw();
				const result = await player.chooseToCompare(trigger.target).forResult();
				if (result?.bool) {
					player.addTempSkill("old_sblieren_damage");
					if (!trigger.card.storage) {
						trigger.card.storage = {};
					}
					trigger.card.storage.old_sblieren = [player, trigger.target];
				}
			},
			subSkill: {
				damage: {
					audio: "sblieren",
					trigger: { global: "useCardAfter" },
					filter(event, player) {
						return (
							event.card.name === "sha" &&
							event.card.storage &&
							event.card.storage.old_sblieren &&
							event.card.storage.old_sblieren[0] === player &&
							game.hasPlayer(current => {
								return !event.card.storage.old_sblieren.includes(current);
							})
						);
					},
					charlotte: true,
					async cost(event, trigger, player) {
						const target = trigger.card.storage.old_sblieren[1];
						event.result = await player
							.chooseTarget({
								prompt: `烈刃：是否对除${get.translation(target)}外的一名其他角色造成1点伤害？`,
								filterTarget: (card, player, target) => target !== _status.event.targeted && target !== player,
							})
							.set("targeted", target)
							.set("ai", targetx => get.damageEffect(targetx, _status.event.player, _status.event.player))
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						await target.damage();
					},
				},
			},
		},
		old_sbjuxiang: {
			audio: "sbjuxiang",
			trigger: {
				player: "phaseJieshuBegin",
			},
			forced: true,
			direct: true,
			filter(event, player) {
				return !player.hasHistory("useCard", evt => evt.card.name === "nanman") && (!_status.old_sbjuxiang_nanman || _status.old_sbjuxiang_nanman.length);
			},
			group: ["old_sbjuxiang_cancel", "old_sbjuxiang_gain"],
			async content(event, trigger, player) {
				if (!_status.old_sbjuxiang_nanman) {
					_status.old_sbjuxiang_nanman = [
						{ name: "nanman", number: 7, suit: "spade" },
						{ name: "nanman", number: 9, suit: "spade" },
						{ name: "nanman", number: 11, suit: "spade" },
						{ name: "nanman", number: 13, suit: "spade" },
						{ name: "nanman", number: 7, suit: "club" },
						{ name: "nanman", number: 9, suit: "club" },
						{ name: "nanman", number: 11, suit: "club" },
						{ name: "nanman", number: 13, suit: "club" },
					];
					game.broadcastAll(() => {
						if (!lib.inpile.includes("nanman")) {
							lib.inpile.add("nanman");
						}
					});
				}
				const result = await player
					.chooseTarget({
						prompt: "请选择【巨象】的目标",
						prompt2: `将游戏外的随机一张【南蛮入侵】交给一名角色（剩余${get.cnNumber(_status.old_sbjuxiang_nanman.length)}张）`,
						forced: true,
						ai: target => {
							const player = _status.event.player;
							return Math.max(0, target.getUseValue({ name: "nanman" })) * get.attitude(player, target) * (target === player ? 0.5 : 1);
						},
					})
					.forResult();
				if (!result.bool) {
					return;
				}
				const target = result.targets[0];
				player.logSkill("old_sbjuxiang", target);
				if (!_status.old_sbjuxiang_nanman.length) {
					return;
				}
				const info = _status.old_sbjuxiang_nanman.randomRemove();
				const card = game.createCard2(info);
				const gainEvent = target.gain({ cards: [card], animate: "gain2" });
				gainEvent.giver = player;
				await gainEvent;
			},
			ai: {
				expose: 0.05,
				effect: {
					target(card) {
						if (card.name === "nanman") {
							return [0, 1, 0, 0];
						}
					},
				},
			},
			subSkill: {
				cancel: {
					audio: "sbjuxiang",
					trigger: { target: "useCardToBefore" },
					forced: true,
					priority: 15,
					filter(event, player) {
						return event.card.name === "nanman";
					},
					async content(event, trigger, player) {
						trigger.cancel();
					},
				},
				gain: {
					audio: "sbjuxiang",
					trigger: { global: "useCardAfter" },
					forced: true,
					filter(event, player) {
						return event.card.name === "nanman" && event.player !== player && event.cards.filterInD().length > 0;
					},
					async content(event, trigger, player) {
						await player.gain({ cards: trigger.cards.filterInD(), animate: "gain2" });
					},
				},
			},
		},

		//关羽
		//矢
		old_sbwusheng: {
			audio: "sbwusheng",
			trigger: { player: "phaseUseBegin" },
			filter(event, player) {
				return game.hasPlayer(target => target != player && !target.isZhu2());
			},
			direct: true,
			async content(event, trigger, player) {
				var result = await player
					.chooseTarget(get.prompt("old_sbwusheng"), "选择一名非主公的其他角色，本阶段对其使用【杀】无距离和次数限制，使用【杀】指定其为目标后摸一张牌，对其使用五张【杀】后不能对其使用【杀】", (card, player, target) => {
						return target != player && !target.isZhu2();
					})
					.set("ai", target => {
						var player = _status.event.player;
						return get.effect(target, { name: "sha" }, player, player);
					})
					.forResult();
				if (result.bool) {
					var target = result.targets[0];
					player.logSkill("old_sbwusheng", target);
					if (get.mode() !== "identity" || player.identity !== "nei") player.addExpose(0.25);
					player.addTempSkill("old_sbwusheng_effect", {
						player: "phaseUseAfter",
					});
					player.storage.old_sbwusheng_effect[target.playerid] = 0;
				}
			},
			group: "old_sbwusheng_wusheng",
			subSkill: {
				wusheng: {
					audio: "sbwusheng",
					enable: ["chooseToUse", "chooseToRespond"],
					hiddenCard(player, name) {
						return name == "sha" && player.countCards("hs");
					},
					filter(event, player) {
						return event.filterCard(get.autoViewAs({ name: "sha" }, "unsure"), player, event) || lib.inpile_nature.some(nature => event.filterCard(get.autoViewAs({ name: "sha", nature }, "unsure"), player, event));
					},
					chooseButton: {
						dialog(event, player) {
							var list = [];
							if (event.filterCard({ name: "sha" }, player, event)) list.push(["基本", "", "sha"]);
							for (var j of lib.inpile_nature) {
								if (event.filterCard({ name: "sha", nature: j }, player, event)) list.push(["基本", "", "sha", j]);
							}
							var dialog = ui.create.dialog("武圣", [list, "vcard"], "hidden");
							dialog.direct = true;
							return dialog;
						},
						check(button) {
							var player = _status.event.player;
							var card = { name: button.link[2], nature: button.link[3] };
							if (
								_status.event.getParent().type == "phase" &&
								game.hasPlayer(function (current) {
									return player.canUse(card, current) && get.effect(current, card, player, player) > 0;
								})
							) {
								switch (button.link[2]) {
									case "sha":
										if (button.link[3] == "fire") return 2.95;
										else if (button.link[3] == "thunder" || button.link[3] == "ice") return 2.92;
										else return 2.9;
								}
							}
							return 1 + Math.random();
						},
						backup(links, player) {
							return {
								audio: "sbwusheng",
								filterCard: true,
								check(card) {
									return 6 - get.value(card);
								},
								viewAs: { name: links[0][2], nature: links[0][3] },
								position: "hs",
								popname: true,
							};
						},
						prompt(links, player) {
							return "将一张手牌当作" + get.translation(links[0][3] || "") + "【" + get.translation(links[0][2]) + "】" + (_status.event.name == "chooseToUse" ? "使用" : "打出");
						},
					},
					ai: {
						respondSha: true,
						fireAttack: true,
						skillTagFilter(player, tag) {
							if (!player.countCards("hs")) return false;
						},
						order(item, player) {
							if (player && _status.event.type == "phase") {
								var max = 0;
								if (lib.inpile_nature.some(i => player.getUseValue({ name: "sha", nature: i }) > 0)) {
									var temp = get.order({ name: "sha" });
									if (temp > max) max = temp;
								}
								if (max > 0) max += 0.3;
								return max;
							}
							return 4;
						},
						result: { player: 1 },
					},
				},
				effect: {
					charlotte: true,
					onremove: true,
					init(player) {
						if (!player.storage.old_sbwusheng_effect) player.storage.old_sbwusheng_effect = {};
					},
					mod: {
						targetInRange(card, player, target) {
							if (card.name == "sha" && typeof player.storage.old_sbwusheng_effect[target.playerid] == "number") return true;
						},
						cardUsableTarget(card, player, target) {
							if (card.name !== "sha" || typeof player.storage.old_sbwusheng_effect[target.playerid] !== "number") return;
							return player.storage.old_sbwusheng_effect[target.playerid] < 5;
						},
						playerEnabled(card, player, target) {
							if (card.name != "sha" || typeof player.storage.old_sbwusheng_effect[target.playerid] != "number") return;
							if (player.storage.old_sbwusheng_effect[target.playerid] >= 5) return false;
						},
					},
					audio: "sbwusheng",
					trigger: { player: ["useCardToPlayered", "useCardAfter"] },
					filter(event, player) {
						if (event.card.name != "sha") return false;
						if (event.name == "useCard") return event.targets.some(target => typeof player.storage.old_sbwusheng_effect[target.playerid] == "number");
						return typeof player.storage.old_sbwusheng_effect[event.target.playerid] == "number";
					},
					direct: true,
					content() {
						if (trigger.name == "useCard") {
							var targets = trigger.targets.filter(target => typeof player.storage.old_sbwusheng_effect[target.playerid] == "number");
							targets.forEach(target => player.storage.old_sbwusheng_effect[target.playerid]++);
						} else {
							player.logSkill("old_sbwusheng_effect", trigger.target);
							player.draw();
						}
					},
				},
			},
			ai: { threaten: 114514 },
		},

		//谋赵云
		old_sblongdan: {
			audio: "sblongdan",
			enable: ["chooseToUse", "chooseToRespond"],
			chargeSkill: 4,
			init(player) {
				player.addCharge(1, false);
			},
			filter(event, player) {
				if (event.type === "wuxie" || !player.countCharge()) {
					return false;
				}
				const marked = player.hasSkill("old_sblongdan_mark", null, null, false);
				for (const name of lib.inpile) {
					if (!marked && name !== "sha" && name !== "shan") {
						continue;
					}
					if (get.type(name) !== "basic") {
						continue;
					}
					if (player.hasCard(lib.skill.old_sblongdan.getFilter(name, player), "hs")) {
						if (event.filterCard(get.autoViewAs({ name }, "unsure"), player, event)) {
							return true;
						}
						if (marked && name === "sha") {
							for (const nature of lib.inpile_nature) {
								if (event.filterCard(get.autoViewAs({ name, nature }, "unsure"), player, event)) {
									return true;
								}
							}
						}
					}
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					const list = [];
					const marked = player.hasSkill("old_sblongdan_mark", null, null, false);
					for (const name of lib.inpile) {
						if (!marked && name !== "sha" && name !== "shan") {
							continue;
						}
						if (get.type(name) !== "basic") {
							continue;
						}
						if (player.hasCard(lib.skill.old_sblongdan.getFilter(name, player), "hs")) {
							if (event.filterCard(get.autoViewAs({ name }, "unsure"), player, event)) {
								list.push(["基本", "", name]);
							}
							if (marked && name === "sha") {
								for (const nature of lib.inpile_nature) {
									if (event.filterCard(get.autoViewAs({ name, nature }, "unsure"), player, event)) {
										list.push(["基本", "", name, nature]);
									}
								}
							}
						}
					}
					const dialog = ui.create.dialog("龙胆", [list, "vcard"], "hidden");
					dialog.direct = true;
					return dialog;
				},
				check(button) {
					if (_status.event.getParent().type !== "phase") {
						return 1;
					}
					const player = _status.event.player;
					const card = { name: button.link[2], nature: button.link[3] };
					if (card.name === "jiu" && Math.min(player.countMark("charge"), player.countCards("h", { type: "basic" })) < 2) {
						return 0;
					}
					return player.getUseValue(card, null, true);
				},
				backup(links, player) {
					return {
						audio: "sblongdan",
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
						},
						filterCard: lib.skill.old_sblongdan.getFilter(links[0][2], player),
						position: "he",
						popname: true,
						check(card) {
							return 6 / Math.max(1, get.value(card));
						},
						async precontent(event, trigger, player) {
							player.removeCharge();
							player.addTempSkill("old_sblongdan_draw");
						},
					};
				},
				prompt(links, player) {
					const marked = player.hasSkill("old_sblongdan_mark", null, null, false);
					const card = {
						name: links[0][2],
						nature: links[0][3],
						isCard: true,
					};
					if (marked) {
						return `将一张基本牌当做${get.translation(card)}使用`;
					}
					return `将一张${card.name === "sha" ? "闪" : "杀"}当做${get.translation(card)}使用`;
				},
			},
			hiddenCard(player, name) {
				if (get.type(name) !== "basic" || !player.countCharge()) {
					return false;
				}
				const marked = player.hasSkill("old_sblongdan_mark", null, null, false);
				if (!marked && name !== "sha" && name !== "shan") {
					return false;
				}
				return player.hasCard(lib.skill.old_sblongdan.getFilter(name, player), "hs");
			},
			ai: {
				respondSha: true,
				respondShan: true,
				skillTagFilter(player, tag) {
					return lib.skill.old_sblongdan.hiddenCard(player, tag === "respondSha" ? "sha" : "shan");
				},
				order: 9,
				result: {
					player(player) {
						if (_status.event.dying) {
							return get.attitude(player, _status.event.dying);
						}
						return 1;
					},
				},
			},
			getFilter(name, player) {
				if (!player.hasSkill("old_sblongdan_mark", null, null, false)) {
					if (name === "sha") {
						return { name: "shan" };
					}
					if (name === "shan") {
						return { name: "sha" };
					}
					return () => false;
				}
				return { type: "basic" };
			},
			group: "old_sblongdan_charge",
			derivation: "old_sblongdan_shabi",
			onremove(player) {
				player.removeSkill("old_sblongdan_mark");
			},
			subSkill: {
				backup: {},
				mark: { charlotte: true },
				draw: {
					charlotte: true,
					trigger: { player: ["useCardAfter", "respondAfter"] },
					forced: true,
					popup: false,
					filter(event, player) {
						return event.skill === "old_sblongdan_backup";
					},
					async content(event, trigger, player) {
						await player.draw();
					},
				},
				charge: {
					audio: "sblongdan",
					trigger: {
						global: "phaseEnd",
					},
					forced: true,
					filter(event, player) {
						return player.countCharge(true);
					},
					async content(event, trigger, player) {
						player.addCharge();
					},
				},
			},
		},
		old_sbjizhu: {
			audio: "sbjizhu",
			logAudio: () => 2,
			trigger: { player: "phaseZhunbeiBegin" },
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget({ filterTarget: lib.filter.notMe, prompt: get.prompt(event.skill), prompt2: "和一名其他角色进行“协力”" })
					.set("ai", target => {
						return get.threaten(target) * Math.sqrt(1 + target.countCards("h")) * (target.isTurnedOver() || target.hasJudge("lebu") ? 0.1 : 1);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				await player
					.chooseCooperationFor(target, "old_sbjizhu")
					.set("ai", button => {
						let base = 0;
						switch (button.link) {
							case "cooperation_damage":
								base = 0.1;
								break;
							case "cooperation_draw":
								base = 0.6;
								break;
							case "cooperation_discard":
								base = 0.1;
								break;
							case "cooperation_use":
								base = 0.6;
								break;
						}
						return base + Math.random();
					})
					.forResult();
				player.addAdditionalSkill("cooperation", "old_sbjizhu_effect");
				await game.delayx();
			},
			subSkill: {
				effect: {
					audio: "sbjizhu3.mp3",
					charlotte: true,
					trigger: { global: "phaseJieshuBegin" },
					forced: true,
					logTarget: "player",
					filter(event, player) {
						return player.checkCooperationStatus(event.player, "old_sbjizhu") && ["old_sblongdan", "jdlongdan"].some(skill => player.hasSkill(skill, null, null, false));
					},
					async content(event, trigger, player) {
						game.log(player, "和", trigger.player, "的协力成功");
						player.addTempSkill("old_sblongdan_mark", { player: "phaseAfter" });
						await game.delayx();
					},
				},
			},
			ai: {
				combo: "old_sblongdan",
			},
		},

		//谋法正
		old_sbxuanhuo: {
			audio: "sbxuanhuo",
			enable: "phaseUse",
			usable: 1,
			group: "old_sbxuanhuo_rob",
			filterTarget(card, player, target) {
				return !target.hasMark("old_sbxuanhuo_mark") && player != target;
			},
			filterCard: true,
			position: "he",
			discard: false,
			lose: false,
			delay: false,
			onremove(player) {
				delete player.storage.old_sbxuanhuo;
				player.unmarkSkill("old_sbxuanhuo");
			},
			check(card) {
				return 6.5 - get.value(card);
			},
			async content(event, trigger, player) {
				const target = event.targets[0],
					cards = event.cards;
				await player.give(cards, target);
				if (player.storage[event.name] && player.storage[event.name][target.playerid]) {
					delete player.storage[event.name][target.playerid];
				}
				target.addMark(event.name + "_mark");
				var history = target.getAllHistory("lose");
				if (history.length) {
					history[history.length - 1][event.name + "_mark"] = true;
				}
			},
			getNum(current, skill, mark) {
				var num = 0;
				var history = current.getAllHistory("lose");
				if (history.length) {
					for (var i = history.length - 1; i >= 0; i--) {
						var evt = history[i];
						if (evt[mark]) {
							break;
						}
						if (typeof skill == "string") {
							if (evt.getParent(2).name == skill || evt.getParent(3).name == skill) {
								num += evt.cards2.length;
							}
						} else {
							var evtx = evt.getParent(),
								player = skill;
							if (evtx.name == "gain") {
								var cards = evtx.cards;
								if (evtx.player == player && cards.length > 0) {
									num += cards.length;
								}
							} else if (evtx.name == "loseAsync") {
								if (evtx.type != "gain" || evtx.giver) {
									return false;
								}
								var cards = evtx.getl(current).cards2;
								var cardsx = evtx.getg(player);
								if (cardsx.length > 0) {
									num += cardsx.length;
								}
							}
						}
					}
				}
				return num;
			},
			ai: {
				order: 9,
				result: {
					target(player, target) {
						return -Math.sqrt(Math.max(target.hp, 1));
					},
				},
			},
			marktext: "惑",
			intro: {
				content(storage, player) {
					if (!storage || get.is.empty(storage)) {
						return "未得到过牌";
					}
					var map = _status.connectMode ? lib.playerOL : game.playerMap;
					var str = "已得到";
					for (var i in storage) {
						str += get.translation(map[i]) + "的" + get.cnNumber(storage[i]) + "张牌、";
					}
					return str.slice(0, -1);
				},
			},
			subSkill: {
				mark: {
					marktext: "眩",
					intro: {
						name: "眩惑",
						name2: "眩",
						markcount: () => 0,
						content: "已获得“眩”标记",
					},
				},
				rob: {
					audio: "sbxuanhuo",
					trigger: {
						global: ["gainAfter", "loseAsyncAfter"],
					},
					filter(event, player, name, target) {
						return target?.isIn();
					},
					getIndex(event, player) {
						const evt = event.getParent("phaseDraw");
						if (evt?.name == "phaseDraw") {
							return false;
						}
						return game
							.filterPlayer(current => {
								if (!event.getg(current).length || !current.hasMark("old_sbxuanhuo_mark")) {
									return false;
								}
								if (evt?.player == current) {
									return false;
								}
								if (lib.skill.old_sbxuanhuo.getNum(current, "old_sbxuanhuo_rob", "old_sbxuanhuo_mark") >= 5) {
									return false;
								}
								return current.hasCard(card => lib.filter.canBeGained(card, current, player), "he");
							})
							.sortBySeat();
					},
					logTarget(event, player, triggername, target) {
						return target;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						const target = event.targets[0],
							hs = target.getCards("h", card => lib.filter.canBeGained(card, target, player));
						if (hs.length) {
							await player.gain(hs.randomGet(), target, "giveAuto");
							if (!player.storage.old_sbxuanhuo) {
								player.storage.old_sbxuanhuo = {};
							}
							player.storage.old_sbxuanhuo[target.playerid] = lib.skill.old_sbxuanhuo.getNum(target, "old_sbxuanhuo_rob", "old_sbxuanhuo_mark");
							player.markSkill("old_sbxuanhuo");
						}
					},
				},
			},
		},
		old_sbenyuan: {
			audio: "sbenyuan",
			trigger: { player: "phaseZhunbeiBegin" },
			filter(event, player, name, target) {
				return target?.isIn();
			},
			getIndex(event, player) {
				return game.filterPlayer(target => target.hasMark("old_sbxuanhuo_mark")).sortBySeat();
			},
			logTarget(event, player, triggername, target) {
				return target;
			},
			logAudio: index => (typeof index === "number" ? "old_sbenyuan" + index + ".mp3" : 2),
			direct: true,
			locked: true,
			async content(event, trigger, player) {
				const target = event.targets[0];
				target.clearMark("old_sbxuanhuo_mark");
				for (const current of game.players) {
					const storage = current.storage.old_sbxuanhuo;
					if (storage && storage[target.playerid]) {
						delete storage[target.playerid];
					}
					if (storage && get.is.empty(storage)) {
						delete current.storage.old_sbxuanhuo;
						current.unmarkSkill("old_sbxuanhuo");
					}
				}
				const num = lib.skill.old_sbxuanhuo.getNum(target, player, "old_sbxuanhuo_mark");
				player.logSkill("old_sbenyuan", target, null, null, [num >= 3 ? 1 : 2]);
				if (num >= 3) {
					const num = Math.min(player.countCards("he"), 2);
					if (num) {
						await player.chooseToGive(target, `恩怨：交给${get.translation(target)}${get.cnNumber(num)}张牌`, true, num, "he");
					}
				} else {
					await target.loseHp();
					await player.recover();
				}
			},
			ai: {
				combo: "old_sbxuanhuo",
			},
		},

		//谋黄忠
		old_sbliegong: {
			audio: "sbliegong",
			mod: {
				targetInRange(card, player, target) {
					if (card.name == "sha" && typeof get.number(card) == "number" && get.distance(player, target) <= get.number(card)) {
						return true;
					}
				},
			},
			trigger: { player: "useCardToPlayered" },
			filter(event, player) {
				return !event.getParent()._old_sbliegong_player && event.targets.length === 1 && event.card.name === "sha" && player.getStorage("old_sbliegong").length > 0;
			},
			prompt2(event, player) {
				const storage = player.getStorage("old_sbliegong");
				const prefix = storage.length > 1 ? `亮出牌堆顶的${get.cnNumber(storage.length - 1)}张牌并增加伤害；且` : "";
				const suits = storage.map(suit => get.translation(suit)).join("");
				return `${prefix}令${get.translation(event.target)}不能使用花色为${suits}的牌响应${get.translation(event.card)}`;
			},
			logTarget: "target",
			locked: false,
			check(event, player) {
				const target = event.target;
				if (get.attitude(player, target) > 0) {
					return false;
				}
				if (
					target.hasSkillTag("filterDamage", null, {
						player: player,
						card: event.card,
					})
				) {
					return false;
				}
				const storage = player.getStorage("old_sbliegong");
				if (storage.length >= 4) {
					return true;
				}
				if (storage.length < 3) {
					return false;
				}
				if (target.hasShan()) {
					return storage.includes("heart") && storage.includes("diamond");
				}
				return true;
			},
			async content(event, trigger, player) {
				const storage = player.getStorage("old_sbliegong").slice(0);
				const num = storage.length - 1;
				const evt = trigger.getParent();
				if (num > 0) {
					if (typeof evt.baseDamage !== "number") {
						evt.baseDamage = 1;
					}
					const cards = get.cards(num);
					await game.cardsGotoOrdering(cards);
					await player.showCards(cards.slice(0), `${get.translation(player)}发动了【烈弓】`);
					while (cards.length > 0) {
						const card = cards.pop();
						if (storage.includes(get.suit(card, false))) {
							evt.baseDamage++;
						}
					}
				}
				evt._old_sbliegong_player = player;
				player.addTempSkill("old_sbliegong_clear");
				const target = trigger.target;
				target.addTempSkill("old_sbliegong_block");
				if (!target.storage.old_sbliegong_block) {
					target.storage.old_sbliegong_block = [];
				}
				target.storage.old_sbliegong_block.push([evt.card, storage]);
				lib.skill.old_sbliegong.updateBlocker(target);
			},
			updateBlocker(player) {
				const list = [];
				const storage = player.storage.old_sbliegong_block;
				if (storage?.length) {
					for (const i of storage) {
						list.addArray(i[1]);
					}
				}
				player.storage.old_sbliegong_blocker = list;
			},
			ai: {
				threaten: 3.5,
				directHit_ai: true,
				skillTagFilter(player, tag, arg) {
					if (arg?.card?.name === "sha") {
						const storage = player.getStorage("old_sbliegong");
						if (storage.length < 3 || !storage.includes("heart") || !storage.includes("diamond")) {
							return false;
						}
						const target = arg.target;
						if (target.hasSkill("bagua_skill") || target.hasSkill("bazhen") || target.hasSkill("rw_bagua_skill")) {
							return false;
						}
						return true;
					}
					return false;
				},
			},
			intro: {
				content: "已记录花色：$",
				onunmark: true,
			},
			onremove(player, skill) {
				delete player.storage[skill];
				player.removeTip(skill);
			},
			group: "old_sbliegong_count",
			subSkill: {
				clear: {
					trigger: { player: "useCardAfter" },
					forced: true,
					charlotte: true,
					popup: false,
					filter(event, player) {
						return event._old_sbliegong_player === player;
					},
					async content(event, trigger, player) {
						player.unmarkSkill("old_sbliegong");
						player.removeTip("old_sbliegong");
					},
				},
				block: {
					mod: {
						cardEnabled(card, player) {
							if (!player.storage.old_sbliegong_blocker) {
								return;
							}
							const suit = get.suit(card);
							if (suit === "none") {
								return;
							}
							let evt = _status.event;
							if (evt.name !== "chooseToUse") {
								evt = evt.getParent("chooseToUse");
							}
							const cards = player.storage.old_sbliegong_block.map(i => i[0]);
							if (!evt || !evt.respondTo || !cards.includes(evt.respondTo[1])) {
								return;
							}
							if (player.storage.old_sbliegong_blocker.includes(suit)) {
								return false;
							}
						},
					},
					trigger: {
						player: ["damageBefore", "damageCancelled", "damageZero"],
						target: ["shaMiss", "useCardToExcluded", "useCardToEnd"],
						global: ["useCardEnd"],
					},
					forced: true,
					firstDo: true,
					charlotte: true,
					popup: false,
					onremove(player) {
						delete player.storage.old_sbliegong_block;
						delete player.storage.old_sbliegong_blocker;
					},
					filter(event, player) {
						const evt = event.getParent("useCard", true, true);
						if (evt && evt.effectedCount < evt.effectCount) {
							return false;
						}
						if (!event.card || !player.storage.old_sbliegong_block) {
							return false;
						}
						return player.storage.old_sbliegong_block.some(i => i[0] === event.card);
					},
					async content(event, trigger, player) {
						const storage = player.storage.old_sbliegong_block;
						for (const item of storage.slice()) {
							if (item[0] === trigger.card) {
								storage.remove(item);
							}
						}
						if (!storage.length) {
							player.removeSkill(event.name);
						} else {
							lib.skill.old_sbliegong.updateBlocker(player);
						}
					},
				},
				count: {
					trigger: {
						player: "useCard",
						target: "useCardToTargeted",
					},
					forced: true,
					locked: false,
					popup: false,
					filter(event, player, name) {
						if (name !== "useCard" && player === event.player) {
							return false;
						}
						const suit = get.suit(event.card);
						if (!lib.suit.includes(suit)) {
							return false;
						}
						if (player.storage.old_sbliegong?.includes(suit)) {
							return false;
						}
						return true;
					},
					async content(event, trigger, player) {
						player.markAuto("old_sbliegong", [get.suit(trigger.card)]);
						player.storage.old_sbliegong.sort((a, b) => lib.suit.indexOf(b) - lib.suit.indexOf(a));
						const suits = player
							.getStorage("old_sbliegong")
							.map(suit => get.translation(suit))
							.join("");
						player.addTip("old_sbliegong", `${get.translation("old_sbliegong")}${suits}`);
					},
				},
			},
		},

		//谋公孙瓒
		old_sbqiaomeng: {
			audio: "sbqiaomeng",
			trigger: {
				source: "damageSource",
			},
			filter(event, player) {
				if (!event.card || event.card.name !== "sha") return false;
				if (!player.hasSkill("sbyicong", null, false, false)) return false;
				if (player.countCharge(true)) return true;
				if (event.player.isIn() && event.player.countDiscardableCards(player, "hej")) return true;
				return false;
			},
			async cost(event, trigger, player) {
				const list = ["cancel2"];
				const choiceList = [`弃置${get.translation(trigger.player)}区域里的一张牌，你摸两张牌`, `获得4点蓄力值`];
				if (player.countCharge(true)) {
					list.unshift("蓄力");
				} else {
					choiceList[1] = `<span style="opacity:0.5">${choiceList[1]}</span>`;
				}
				if (trigger.player.isIn() && trigger.player.countDiscardableCards(player, "hej")) {
					list.unshift("弃牌");
				} else {
					choiceList[0] = `<span style="opacity:0.5">${choiceList[0]}</span>`;
				}
				const result = await player
					.chooseControl(list)
					.set("prompt", get.prompt("old_sbqiaomeng"))
					.set("choiceList", choiceList)
					.set("ai", () => {
						return get.event().choice;
					})
					.set(
						"choice",
						(() => {
							const eff = get.effect(trigger.player, { name: "guohe" }, player, player);
							if (list.length == 2) {
								if (!list.includes("弃牌")) return "蓄力";
								if (eff >= 0) return "弃牌";
								return "cancel2";
							}
							if (player.countCharge() >= 2 && eff >= 0) return "弃牌";
							return "蓄力";
						})()
					)
					.forResult();
				if (result.control !== "cancel2") {
					event.result = {
						bool: true,
						cost_data: {
							control: result.control,
						},
					};
				}
			},
			async content(event, trigger, player) {
				const { control } = event.cost_data;
				if (control === "弃牌") {
					player.line(trigger.player);
					await player.discardPlayerCard(trigger.player, "hej", true);
					await player.draw(2);
				} else {
					player.addCharge(4);
				}
			},
			ai: {
				combo: "sbyicong",
			},
		},

		//谋黄盖
		old_sbzhaxiang: {
			audio: "sbzhaxiang",
			trigger: { player: "useCard1" },
			forced: true,
			group: ["old_sbzhaxiang_draw", "old_sbzhaxiang_mark"],
			filter(event, player) {
				return player.getHistory("useCard").length <= player.getDamagedHp();
			},
			content() {
				trigger.directHit.addArray(game.filterPlayer());
				game.log(trigger.card, "不可被响应");
			},
			ai: {
				threaten: 1.5,
				directHit_ai: true,
				skillTagFilter(player, tag, arg) {
					return player.countUsed() < player.getDamagedHp();
				},
			},
			mod: {
				targetInRange(card, player) {
					if (player.countUsed() < player.getDamagedHp()) {
						return true;
					}
				},
				cardUsable(card, player) {
					if (player.countUsed() < player.getDamagedHp()) {
						return Infinity;
					}
				},
				aiOrder(player, card, num) {
					if (player.countUsed() >= player.getDamagedHp()) {
						return;
					}
					var numx = get.info(card).usable;
					if (typeof numx == "function") {
						return numx(card, player) + 10;
					}
					if (typeof numx == "number") {
						return num + 10;
					}
				},
			},
			subSkill: {
				mark: {
					charlotte: true,
					silent: true,
					firstDo: true,
					trigger: {
						player: ["changeHp", "useCard"],
						global: ["phaseBegin", "phaseAfter"],
					},
					filter(event, player) {
						return true;
					},
					content() {
						const skill = event.name;
						if (event.triggername != "phaseAfter") {
							const num = Math.max(0, player.getDamagedHp() - player.getHistory("useCard").length);
							if (player.countMark(skill) != num) {
								player.setMark(skill, num, false);
							}
							player.addTip(skill, `${get.translation(skill)}剩余${num}`);
						} else {
							player.clearMark(skill, false);
							player.removeTip(skill);
						}
					},
					intro: {
						content: "还剩 # 张牌无距离次数限制且不可被响应",
					},
				},
				draw: {
					audio: "sbzhaxiang",
					mod: {
						aiOrder(player, card, num) {
							if (num > 0 && _status.event && _status.event.type == "phase" && get.tag(card, "recover")) {
								return num / 5;
							}
						},
					},
					trigger: { player: "phaseDrawBegin2" },
					forced: true,
					filter(event, player) {
						return !event.numFixed && player.getDamagedHp() > 0;
					},
					content() {
						trigger.num += player.getDamagedHp();
					},
					ai: {
						effect: {
							target(card, player, target) {
								if (get.tag(card, "recover") && target.hp > 0 && target.needsToDiscard() < 1) {
									return [0, 0];
								}
							},
						},
					},
				},
			},
		},

		//谋甘宁
		old_sbqixi: {
			audio: "sbqixi",
			enable: "chooseToUse",
			position: "hes",
			filterCard(card) {
				return get.color(card) === "black";
			},
			viewAs: { name: "guohe" },
			viewAsFilter(player) {
				if (!player.hasCards("hes", { color: "black" })) {
					return false;
				}
			},
			prompt: "将一张黑色牌当过河拆桥使用",
			check(card) {
				return 4 - get.value(card);
			},
			group: ["old_sbqixi_upgrade"],
			subSkill: {
				upgrade: {
					audio: "sbqixi",
					trigger: { player: "useCardToBegin" },
					logTarget: "target",
					filter(event, player) {
						const card = event.card;
						if (!card || card.name !== "guohe") {
							return false;
						}
						if (get.is.convertedCard(card) || get.is.virtualCard(card)) {
							return false;
						}
						if (event.finished || event._neutralized) {
							return false;
						}
						const target = event.target;
						if (!target || target == player) {
							return false;
						}
						const evt = event.getParent("phaseUse");
						if (!evt || evt.player !== player) {
							return false;
						}
						return target.getCards("hej").some(cardx => lib.filter.canBeDiscarded(cardx, player, target));
					},
					prompt2(event, player) {
						return `改为弃置${get.translation(event.target)}区域内的所有牌`;
					},
					check(event, player) {
						const target = event.target;
						if (get.attitude(player, target) >= 0) {
							return false;
						}
						return target.getCards("hej").filter(card => lib.filter.canBeDiscarded(card, player, target)).length > 1;
					},
					async content(event, trigger, player) {
						const target = trigger.target;
						trigger.finish();
						const cards = target.getCards("hej").filter(card => lib.filter.canBeDiscarded(card, player, target));
						game.log(player, "改为弃置", target, "区域内的所有牌");
						if (cards.length) {
							await target.discard({ cards, discarder: player });
						}
					},
				},
			},
		},
		old_sbfenwei: {
			audio: "fenwei",
			audioname2: { heqi: "fenwei_heqi" },
			limited: true,
			trigger: { global: "useCardToPlayered" },
			filter(event, player) {
				if (event.getParent().triggeredTargets3.length > 1) {
					return false;
				}
				if (get.type(event.card) !== "trick") {
					return false;
				}
				if (get.info(event.card).multitarget) {
					return false;
				}
				if (event.targets.length < 2) {
					return false;
				}
				return true;
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt(event.skill), `令${get.translation(trigger.card)}对任意名角色无效`, [1, trigger.targets.length], (card, player, target) => {
						return get.event().targets.includes(target);
					})
					.set("ai", target => {
						const player = get.player();
						const trigger = get.event().getTrigger();
						return -get.effect(target, trigger.card, trigger.player, player);
					})
					.set("targets", trigger.targets)
					.forResult();
			},
			skillAnimation: true,
			animationColor: "wood",
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				trigger.getParent().excluded.addArray(event.targets);
				await game.delayx();
				const num = event.targets.length;
				const cards = [];
				for (let i = 0; i < num; i++) {
					const card = get.cardPile2(card => card.name === "guohe" && !cards.includes(card));
					if (!card) {
						break;
					}
					cards.push(card);
				}
				if (cards.length) {
					await player.gain({ cards, animate: "gain2" });
				}
			},
		},

		//谋小乔
		old_sbtianxiang: {
			audio: "sbtianxiang",
			enable: "phaseUse",
			filter(event, player) {
				return player.countCards("he", card => lib.skill.old_sbtianxiang.filterCard(card, player)) && game.hasPlayer(target => lib.skill.old_sbtianxiang.filterTarget(null, player, target));
			},
			filterCard(card, player) {
				return get.color(card, player) == "red";
			},
			filterTarget(card, player, target) {
				return target != player && !target.getSkills().some(skill => skill.indexOf("old_sbtianxiang_") == 0);
			},
			position: "he",
			discard: false,
			lose: false,
			delay: 0,
			usable: 3,
			prompt: "将一张红色牌交给一名角色并令其获得此花色的“天香”标记",
			content() {
				player.give(cards, target);
				var suit = get.suit(cards[0], player);
				target.addSkill("old_sbtianxiang_" + suit);
			},
			ai: {
				order: 5,
				result: { target: -1 },
			},
			group: ["old_sbtianxiang_draw", "old_sbtianxiang_effect"],
			subSkill: {
				heart: {
					charlotte: true,
					mark: true,
					marktext: "♥︎",
					intro: { content: "伤害转移术" },
				},
				diamond: {
					charlotte: true,
					mark: true,
					marktext: "♦︎",
					intro: { content: "掳掠大法" },
				},
				draw: {
					audio: "sbtianxiang",
					trigger: { player: "phaseZhunbeiBegin" },
					filter(event, player) {
						return game.hasPlayer(target => target.getSkills().some(skill => skill.indexOf("old_sbtianxiang_") == 0));
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						var num = 0;
						game.countPlayer(target => {
							var skills = target.getSkills().filter(skill => skill.indexOf("old_sbtianxiang_") == 0);
							target.removeSkill(skills);
							num += skills.length;
						});
						num += 3;
						await player.draw(num);
					},
				},
				effect: {
					trigger: { player: "damageBegin3" },
					filter(event, player) {
						return game.hasPlayer(target => target.getSkills().some(skill => skill.indexOf("old_sbtianxiang_") == 0));
					},
					async cost(event, trigger, player) {
						event.result = await player
							.chooseTarget(get.prompt("old_sbtianxiang"), "移去一名角色的“天香”标记并执行相应效果", function (card, player, target) {
								return target.getSkills().some(skill => skill.indexOf("old_sbtianxiang_") == 0);
							})
							.set("ai", target => {
								var player = _status.event.player;
								return -get.attitude(player, target) * target.getSkills().filter(skill => skill.indexOf("old_sbtianxiang_") == 0).length;
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const target = event.targets[0];
						const skills = target.getSkills().filter(skill => skill.indexOf("old_sbtianxiang_") == 0);
						target.removeSkill(skills);
						if (skills.includes("old_sbtianxiang_heart")) {
							target.damage(trigger.source ? trigger.source : "nosource");
							trigger.cancel();
						}
						if (skills.includes("old_sbtianxiang_diamond")) {
							var cards = target.getCards("he");
							if (!cards.length) {
								return;
							}
							await target.chooseToGive(player, "he", 2, "天香：交给" + get.translation(player) + "两张牌", true);
						} else {
							return;
						}
					},
				},
			},
		},

		//兵势篇
		//势陈群
		old_potfaen: {
			audio: "potfaen",
			logAudio: () => 2,
			trigger: { global: "useCard" },
			filter(event, player) {
				const history = game.getAllGlobalHistory("useCard");
				const index = history.indexOf(event);
				if (!event.player?.isIn()) {
					return false;
				}
				if (index > 0) {
					return history[index - 1].player == player;
				}
				return false;
			},
			async cost(event, trigger, player) {
				const target = trigger.player;
				const list = [`令${get.translation(target)}摸一张牌`];
				if (target.countDiscardableCards(target, "he")) {
					list.push(`令${get.translation(target)}弃一张牌`);
				}
				list.push("cancel2");
				const result = await player
					.chooseControl({
						controls: list,
						prompt: "法恩：你可以选择一项",
						ai() {
							const { player, target, controls } = get.event();
							if (get.attitude(player, target) > 0) {
								controls.remove(controls[1]);
							}
							return controls.slice(0).remove("cancel2").randomGet();
						},
					})
					.set("target", target)
					.forResult();
				if (typeof result?.control == "string" && result.control != "cancel2") {
					event.result = {
						bool: true,
						cost_data: result.control,
					};
				}
			},
			logTarget: "player",
			async content(event, trigger, player) {
				const {
					cost_data: link,
					targets: [target],
				} = event;
				if (link == `令${get.translation(target)}摸一张牌`) {
					await target.draw({ num: 1 });
				} else {
					if (target.countDiscardableCards(target, "he")) {
						await target.chooseToDiscard({ forced: true, position: "he" });
					}
				}
				player.addTempSkill(event.name + "_effect");
				player.markAuto(event.name + "_effect", [link == `令${get.translation(target)}摸一张牌` ? "discard" : "draw"]);
			},
			subSkill: {
				effect: {
					audio: "potfaen",
					logAudio: () => ["potfaen3.mp3", "potfaen4.mp3"],
					charlotte: true,
					forced: true,
					onremove: true,
					firstDo: true,
					intro: {
						content(storage, player) {
							return "本回合下一张牌被使用时，使用者须" + (storage.includes("draw") ? "摸" : "") + (storage.includes("discard") ? "弃" : "") + "一张牌";
						},
					},
					trigger: { global: "useCard" },
					filter(event, player) {
						return player.getStorage("old_potfaen_effect").length && event.player?.isIn();
					},
					logTarget: "player",
					async content(event, trigger, player) {
						const {
							targets: [target],
						} = event;
						const storage = player.getStorage(event.name).slice();
						player.removeSkill(event.name);
						if (storage.includes("draw")) {
							await target.draw({ num: 1 });
						}
						if (storage.includes("discard") && target.countDiscardableCards(target, "he")) {
							await target.chooseToDiscard({ forced: true, position: "he" });
						}
					},
				},
			},
		},

		old_potdingpin: {
			audio: "potdingpin", //复用核心【定品】语音
			round: 1,
			trigger: { global: "phaseEnd" },
			filter(event, player) {
				return game.hasPlayer(current => current.hasHistory("lose", evt => evt.cards2?.length));
			},
			async cost(event, trigger, player) {
				let maxLose = 0,
					targets = [];
				for (const target of game.filterPlayer()) {
					const lose = target
						.iterHistory("lose", evt => evt.cards2?.length)
						.map(evt => evt.cards2.length)
						.reduce((sum, len) => sum + len, 0);
					if (lose > maxLose) {
						maxLose = lose;
						targets = [target];
					} else if (lose === maxLose) {
						targets.push(target);
					}
				}
				event.result = await player
					.chooseTarget({
						prompt: get.prompt2(event.skill),
						filterTarget(card, player, target) {
							return get.event().targets.includes(target);
						},
						ai(target) {
							return get.effect(target, { name: "draw" }, get.player(), get.player());
						},
					})
					.set("targets", targets)
					.forResult();
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
				} = event;
				await target.phaseDraw();
			},
		},

		//势贺齐
		old_potshanxi: {
			audio: "potshanxi",
			enable: "phaseUse",
			filter(event, player) {
				const num = player.countCards("h", card => card.hasGaintag("potshanxi_tag"));
				return num > player.countCards("h") - num;
			},
			filterTarget(card, player, target) {
				return !player.getStorage("old_potshanxi_used").includes(target) && player.canUse(card, target);
			},
			filterCard(card) {
				return card.hasGaintag("potshanxi_tag");
			},
			position: "h",
			selectCard: [1, Infinity],
			check(card) {
				return 114514 - get.value(card);
			},
			viewAs: { name: "juedou" },
			onuse(result, player) {
				const cards = result.cards || [];
				if (result.card) {
					result.card.storage = {
						...result.card.storage,
						old_potshanxi: cards.length || 1,
					};
				}
				const target = result.targets?.[0];
				if (target) {
					player.addTempSkill("old_potshanxi_used", "phaseAnyAfter");
					player.markAuto("old_potshanxi_used", [target]);
				}
			},
			group: ["old_potshanxi_damage"],
			ai: {
				combo: "potqizhou",
				order() {
					return get.order({ name: "juedou" }) + 0.5;
				},
			},
			subSkill: {
				used: { charlotte: true, onremove: true },
				damage: {
					charlotte: true,
					silent: true,
					trigger: { global: "damageBegin1" },
					filter(event) {
						return typeof event.card?.storage?.old_potshanxi == "number";
					},
					async content(event, trigger, player) {
						trigger.num = trigger.card.storage.old_potshanxi;
					},
				},
			},
		},
		old_potqizhou: {
			audio: "potqizhou",
			init(player, skill) {
				game.addGlobalSkill("potshanxi_tag");
			},
			trigger: {
				player: ["addJudgeAfter", "equipAfter"],
			},
			filter(event, player) {
				return game.hasPlayer(current => current.hasCards("h"));
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget({
						prompt: get.prompt(event.skill),
						prompt2: "将一名角色的至多X张手牌标记为应机牌",
						filterTarget(card, player, target) {
							return target.hasCards("h");
						},
						ai(target) {
							const player = get.player();
							return get.effect(target, { name: "guohe_copy", position: "h" }, player, player) * (target.countCards("h") - target.countCards("h", card => card.hasGaintag("potshanxi_tag")));
						},
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				//"此牌使用者"＝把那张牌放进你场上的角色（延时锦囊的使用者；自己装备时就是你）
				const user = trigger.getParent("useCard")?.player;
				const num = player.countCards("ej") + (user && user != player ? user.countCards("ej") : 0);
				if (num < 1) {
					return;
				}
				const result = await player
					.choosePlayerCard({
						prompt: `将${get.translation(target)}的至多${get.cnNumber(num)}张手牌标记为应机牌`,
						target,
						forced: true,
						position: "h",
						selectButton: [1, num],
						ai(button) {
							if (button.link.name == "sha") {
								return 2 + Math.random();
							}
							return 1 + Math.random();
						},
					})
					.forResult();
				if (result?.bool && result.links?.length) {
					const cards = result.links;
					target.addGaintag(cards, "potshanxi_tag");
					const counts = {};
					cards.forEach(card => (counts[get.name(card)] = (counts[get.name(card)] || 0) + 1));
					const sha = counts.sha || 0;
					if (sha > 0 && sha >= Math.max(...Object.values(counts))) {
						player
							.when({ player: "old_potqizhouAfter" })
							.filter(evt => evt != event)
							.step(async (event, trigger, player) => {
								await player.draw({ num, gaintag: ["potshanxi_tag"] });
							});
					}
				}
			},
			locked: false,
			//应机牌仅对自己可见所以只给自己加个ai
			mod: {
				aiOrder(player, card, num) {
					if (get.itemtype(card) == "card" && card.hasGaintag("potshanxi_tag")) {
						return num + 0.1;
					}
				},
				aiValue(player, card, num) {
					if (get.itemtype(card) == "card" && card.hasGaintag("potshanxi_tag")) {
						return num / 114514;
					}
				},
				aiUseful() {
					return lib.skill.old_potqizhou.mod.aiValue.apply(this, arguments);
				},
			},
			group: ["old_potqizhou_draw"],
			subSkill: {
				draw: {
					audio: "potqizhou",
					forced: true,
					locked: false,
					trigger: { player: "phaseDrawBegin2" },
					filter(event, player) {
						return !event.numFixed;
					},
					async content(event, trigger, player) {
						await player.draw({ num: 2, gaintag: ["potshanxi_tag"] });
					},
				},
			},
		},

		//势鲁肃
		old_pothaoshi: {
			audio: "pothaoshi",
			logAudio: () => 2,
			trigger: { player: "phaseJieshuBegin" },
			filter(event, player) {
				return game.hasPlayer(target => target != player);
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.skill), (card, player, target) => {
						return target != player;
					})
					.set("ai", target => {
						return get.attitude(get.player(), target);
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				target.markAuto(event.name + "_use", player);
				target.addAdditionalSkill(`${event.name}_use_${player.playerid}`, event.name + "_use");
				player.markAuto(event.name + "_clear", target);
				player.addTempSkill(event.name + "_clear", {
					player: "phaseBeforeStart",
				});
				player.addTempSkill(event.name + "_change", {
					player: "phaseBeforeStart",
				});
			},
			group: ["old_pothaoshi_draw"],
			subSkill: {
				tag: {},
				draw: {
					audio: "pothaoshi",
					logAudio: () => "pothaoshi3.mp3",
					trigger: { player: "loseAfter" },
					forced: true,
					locked: false,
					filter(event, player) {
						return event.getl(player)?.hs?.length && !player.countCards("h") && event.getParent().old_pothaoshi;
					},
					async content(event, trigger, player) {
						await player.drawTo(player.maxHp);
					},
				},
				clear: {
					charlotte: true,
					onremove(player, skill) {
						player.storage[skill].forEach(target => {
							target.unmarkAuto("old_pothaoshi_use", [player]);
							lib.skill.old_pothaoshi_use.init(target, "old_pothaoshi_use");
							target.removeAdditionalSkill(`old_pothaoshi_use_${player.playerid}`);
						});
						delete player.storage[skill];
					},
				},
				change: {
					trigger: {
						global: ["loseEnd", "loseAsyncEnd", "gainEnd", "addToExpansionEnd", "equipEnd", "addJudgeEnd"],
					},
					silent: true,
					charlrotte: true,
					filter(event, player) {
						return event.getg?.(player)?.length || event.getl?.(player)?.hs?.length;
					},
					forceDie: true,
					async content(event, trigger, player) {
						const toAdd = trigger.getg?.(player) || [],
							toRemove = trigger.getl?.(player)?.hs || [];
						event.set("toAdd", toAdd);
						event.set("toRemove", toRemove);
						await event.trigger("old_pothaoshiChange");
					},
				},
				use: {
					init(player, skill) {
						const toRemove = player.getCards("s", card => card.hasGaintag("old_pothaoshi_tag"));
						game.deleteFakeCards(toRemove);
						const cards = player.getStorage(skill).reduce((cards, target) => {
							const fake = target.isAlive() && target.countCards("h") ? game.createFakeCards(target.getCards("h")) : [];
							return cards.addArray(fake);
						}, []);
						player.directgains(cards, null, "old_pothaoshi_tag");
					},
					onremove(player, skill) {
						const toRemove = player.getCards("s", card => card.hasGaintag("old_pothaoshi_tag"));
						game.deleteFakeCards(toRemove);
					},
					mark: true,
					intro: {
						content: "你可以如手牌般使用或打出<span class=thundertext>$</span>的手牌",
					},
					forced: true,
					popup: false,
					delay: false,
					charlotte: true,
					trigger: {
						player: ["useCardBefore", "respondBefore"],
						global: ["old_pothaoshiChange"],
					},
					filter(event, player) {
						if (["useCard", "respond"].includes(event.name)) {
							const cards = player.getCards("s", card => card.hasGaintag("old_pothaoshi_tag"));
							return event.cards && event.cards.some(card => cards.includes(card));
						}
						return player.getStorage("old_pothaoshi_use").includes(event.player);
					},
					async content(event, trigger, player) {
						const tag = "old_pothaoshi_tag";
						if (["useCard", "respond"].includes(trigger.name)) {
							trigger.set("old_pothaoshi", true);
							const real = player.getStorage(event.name).reduce((cards, target) => {
								const hs = target.isAlive() && target.countCards("h") ? target.getCards("h") : [];
								return cards.addArray(hs);
							}, []);
							for (let i = 0; i < trigger.cards.length; i++) {
								const card = trigger.cards[i];
								const cardx = real.find(cardx => cardx.cardid == card._cardid);
								if (cardx) {
									trigger.cards[i] = cardx;
									trigger.card.cards[i] = cardx;
									trigger.throw = false;
									get.owner(cardx)?.$throw(cardx);
								}
							}
						} else {
							game.deleteFakeCards(player.getCards("s", card => trigger.toRemove.find(cardx => cardx.cardid == card._cardid)));
							player.directgains(game.createFakeCards(trigger.toAdd), null, tag);
						}
					},
				},
			},
		},

		//庞羲
		old_mbxuye: {
			audio: "mbxuye",
			trigger: { global: "damageEnd" },
			filter(event, player) {
				return event.player.isMinHandcard() && event.player.isAlive();
			},
			logTarget: "player",
			check(event, player) {
				return get.attitude(player, event.player) > 0;
			},
			logAudio: index => "mbxuye" + (typeof index === "number" ? index : [1, 3].randomGet()) + ".mp3",
			async content(event, trigger, player) {
				const target = event.targets[0]; //兼容匡襄后续效果才这么写的
				const isMax = target.isMaxHandcard();
				await target.draw(2);
				if (!isMax && target.isMaxHandcard() && target.countCards("hej") > 0) {
					player.logSkill("old_mbxuye", target, null, null, [2]);
					const result = await player.choosePlayerCard(`蓄业：将${get.translation(target)}场上一张牌置于牌堆顶`, target, "hej", true).forResult();
					const card = result.cards[0];
					target.$throw(card, 1000);
					game.log(player, "将", card, "置于牌堆顶");
					await target.lose(card, ui.cardPile, "insert");
					game.updateRoundNumber();
				}
			},
			ai: { expose: 0.2 },
		},
		old_mbkuangxiang: {
			audio: "mbkuangxiang",
			enable: "phaseUse",
			filter(event, player) {
				return game.hasPlayer(target => {
					return target != player && target.countCards("h") <= player.countCards("h");
				});
			},
			filterTarget(card, player, target) {
				return target != player && target.countCards("h") <= player.countCards("h");
			},
			usable: 1,
			logAudio: index => "mbkuangxiang" + [1, 3].randomGet() + ".mp3",
			async content(event, trigger, player) {
				const target = event.targets[0];
				player.addTempSkill("old_mbkuangxiang_effect", {
					player: "phaseUseBegin",
				});
				player.markAuto("old_mbkuangxiang_effect", [player, target]);
				await player.swapHandcards(target);
			},
			derivation: "old_mbxuye",
			//ai待补充
			ai: {
				order: 6,
				result: {
					target(player, target) {
						const hs1 = player.getCards("h"),
							hs2 = target.getCards("h");
						return get.value(hs1, player) - get.value(hs2, target);
					},
				},
			},
			group: ["old_mbkuangxiang_mark"],
			subSkill: {
				//给交换的牌上标记
				mark: {
					charlotte: true,
					trigger: { global: "loseAsyncBegin" },
					filter(event, player) {
						return event.getParent(2).name == "old_mbkuangxiang" && event.getParent(2).player == player;
					},
					silent: true,
					firstDo: true,
					content() {
						//考虑场上出现复数个技能的情况
						game.broadcastAll(player => {
							lib.translate["old_mbkuangxiang_" + player.playerid] = "匡襄";
						}, player);
						trigger.set("gaintag", ["old_mbkuangxiang_" + player.playerid]);
					},
				},
				effect: {
					charlotte: true,
					onremove(player, skill) {
						game.filterPlayer(target => {
							return player.storage[skill].includes(target);
						}).forEach(target => target.removeGaintag("old_mbkuangxiang_" + player.playerid));
						delete player.storage[skill];
					},
					intro: { content: "players" },
					audio: "mbkuangxiang2.mp3",
					trigger: {
						global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					getIndex(event, player) {
						return game
							.filterPlayer2(target => {
								if (!player.getStorage("old_mbkuangxiang_effect").includes(target)) {
									return false;
								}
								let evt = event.getl(target);
								if (!evt?.hs?.length) {
									return false;
								}
								if (event.name == "lose") {
									return Object.values(event.gaintag_map)
										.flat()
										.includes("old_mbkuangxiang_" + player.playerid);
								}
								return target.hasHistory("lose", evtx => {
									return (
										evtx.getParent() == event &&
										evtx.hs.length &&
										Object.values(evtx.gaintag_map)
											.flat()
											.includes("old_mbkuangxiang_" + player.playerid)
									);
								});
							})
							.sortBySeat();
					},
					check: () => true,
					prompt2: "你执行一次〖蓄业〗的效果：摸两张牌，然后若手牌数因此成为全场最多，你将场上的一张牌置于牌堆顶。",
					filter(event, player, triggername, target) {
						return !target.hasCard(card => card.hasGaintag("old_mbkuangxiang_" + player.playerid), "h");
					},
					async content(event, trigger, player) {
						var next = game.createEvent("old_mbkuangxiang_xuye");
						next.set("player", player);
						next.set("targets", [player]);
						next.setContent(lib.skill.old_mbxuye.content);
					},
				},
			},
		},

		//张燕
		old_mbfeijing: {
			audio: "mbfeijing",
			logAudio() {
				return ["mbfeijing1.mp3", "mbfeijing3.mp3"];
			},
			trigger: { player: "useCardToPlayer" },
			filter(event, player) {
				if (event.card.name != "sha" || !event.isFirstTarget) {
					return false;
				}
				if (event.targets?.length != 1 || !event.target?.isIn()) {
					return false;
				}
				const [left, right] = get.info("old_mbfeijing").getTargets(player, event.target);
				return left.length || right.length;
			},
			getTargets(source, target) {
				let left = [],
					right = [],
					left2 = source,
					right2 = source;
				while (!(left2 == target && right2 == target)) {
					if (left2 != target) {
						left2 = left2.getPrevious();
						if (left2.isIn() && left2 != target) {
							left.push(left2);
						}
					}
					if (right2 != target) {
						right2 = right2.getNext();
						if (right2.isIn() && right2 != target) {
							right.push(right2);
						}
					}
				}
				return [left, right];
			},
			async cost(event, trigger, player) {
				const [left, right] = get.info(event.skill).getTargets(player, trigger.target);
				if (left.length && right.length) {
					const shun = `顺时针：${left.map(i => get.translation(i)).join("、")}`,
						ni = `逆时针：${right.map(i => get.translation(i)).join("、")}`,
						prompt = "令顺时针或逆时针上的角色同时展示并依次弃置一张手牌，然后你可令弃置一种颜色牌的所有角色成为此【杀】额外目标";
					const result = await player
						.chooseButton([
							get.prompt(event.skill),
							prompt,
							[
								[
									[left, shun],
									[right, ni],
								],
								"textbutton",
							],
						])
						.set("ai", button => {
							const player = get.player(),
								trigger = get.event().getTrigger(),
								targets = button.link;
							let eff = 0;
							for (let target of targets) {
								if (lib.filter.targetEnabled2(trigger.card, player, target)) {
									eff += get.effect(target, trigger.card, player, player);
								}
							}
							return eff;
						})
						.forResult();
					event.result = {
						bool: result?.bool,
						targets: result?.links?.[0],
					};
				} else {
					const targets = left.length ? left : right;
					event.result = await player.chooseBool(get.prompt2(event.skill, targets)).forResult();
					if (event.result?.bool) {
						event.result.targets = targets;
					}
				}
			},
			async content(event, trigger, player) {
				const targets = event.targets.filter(target => target.countCards("h", card => lib.filter.cardDiscardable(card, target, "old_mbfeijing")));
				if (targets.length) {
					const next = player
						.chooseCardOL(targets, "h", true, "飞径：展示并弃置一张手牌", (card, player) => {
							return lib.filter.cardDiscardable(card, player, "old_mbfeijing");
						})
						.set("ai", get.unuseful)
						.set("aiCard", target => {
							const cards = target.getCards("h");
							return { bool: true, cards: [cards.randomGet()] };
						});
					next._args.remove("glow_result");
					const result = await next.forResult();
					const cards = [];
					for (let i = 0; i < result.length; i++) {
						const current = targets[i],
							card = result[i].cards[0];
						cards.push(card);
					}
					event.videoId = lib.status.videoId++;
					game.log(player, "展示了", targets, "的", cards);
					game.broadcastAll(
						(targets, cards, id, player) => {
							const dialog = ui.create.dialog(get.translation(player) + "发动了【飞径】", cards);
							dialog.videoId = id;
							for (let i = 0; i < targets.length; i++) {
								game.createButtonCardsetion(`${targets[i].getName(true)}${get.translation(cards[i].suit)}`, dialog.buttons[i]);
							}
						},
						targets,
						cards,
						event.videoId,
						player
					);
					await game.delay(4);
					game.broadcastAll("closeDialog", event.videoId);
					const colors = {};
					for (let i = 0; i < result.length; i++) {
						const current = targets[i],
							card = result[i].cards[0],
							color = get.color(card, current);
						await current.discard([card]);
						if (!colors[color]) {
							colors[color] = [];
						}
						colors[color].add(current);
					}
					const list = [];
					for (let color in colors) {
						list.add([colors[color], `${get.translation(color)}：${colors[color].map(i => get.translation(i)).join("、")}`]);
					}
					if (!list.length) {
						return;
					}
					const result2 = await player
						.chooseButton(["飞径：是否令弃置一种颜色牌的所有角色成为此【杀】额外目标？", [list, "textbutton"]])
						.set("ai", button => {
							const player = get.player(),
								trigger = get.event().getTrigger(),
								targets = button.link;
							let eff = 0;
							for (let target of targets) {
								if (lib.filter.targetEnabled2(trigger.card, player, target)) {
									eff += get.effect(target, trigger.card, player, player);
								}
							}
							return eff;
						})
						.forResult();
					if (result2?.bool && result2.links?.length) {
						const targetx = result2.links[0].filter(target => lib.filter.targetEnabled2(trigger.card, player, target));
						if (targetx.length) {
							player.line(targetx);
							trigger.targets.addArray(targetx);
							trigger.getParent().feijingExtra ??= [];
							trigger.getParent().feijingExtra.addArray(targetx);
						}
					}
				}
			},
			group: "old_mbfeijing_viewas",
			subSkill: {
				viewas: {
					audio: ["mbfeijing2.mp3", "mbfeijing4.mp3"],
					enable: ["chooseToRespond", "chooseToUse"],
					filterCard(card, player) {
						return get.type2(card) == "trick" && get.tag(card, "damage");
					},
					position: "hes",
					viewAs: {
						name: "sha",
					},
					viewAsFilter(player) {
						if (!player.countCards("hes", card => get.type2(card) == "trick" && get.tag(card, "damage"))) {
							return false;
						}
					},
					prompt: "将一张伤害类锦囊牌当杀使用或打出",
					check(card) {
						const val = get.value(card);
						if (_status.event.name == "chooseToRespond") {
							return 1 / Math.max(0.1, val);
						}
						return 7 - val;
					},
					ai: {
						skillTagFilter(player) {
							if (!player.countCards("hes", card => get.type2(card) == "trick" && get.tag(card, "damage"))) {
								return false;
							}
						},
						respondSha: true,
					},
				},
			},
		},
		old_mbxiaoge: {
			audio: "mbxiaoge",
			trigger: {
				source: "damageBegin2",
				player: "useCardAfter",
			},
			forced: true,
			filter(event, player) {
				if (event.name == "damage") {
					const evt = event.getParent("useCard", true);
					return evt?.feijingExtra?.includes(event.player) && evt?.targets?.includes(event.player) && evt?.card?.name == "sha";
				}
				return event.card.name == "sha" && event.targets.length == 1;
			},
			logTarget(event, player) {
				return event[event.name == "damage" ? "player" : "targets"];
			},
			logAudio(event) {
				if (event.name == "damage") {
					return 2;
				}
				return ["mbxiaoge3.mp3", "mbxiaoge4.mp3"];
			},
			async content(event, trigger, player) {
				if (trigger.name == "damage") {
					trigger.cancel();
					if (player.isDamaged()) {
						await player.recover();
					}
					const target = trigger.player,
						evt = trigger.getParent("useCard", true);
					let cards;
					target.getHistory("lose", evtx => {
						const evtv = evtx.getParent(2);
						if (evtv?.name != "old_mbfeijing") {
							return false;
						}
						if (evtv?.getTrigger()?.getParent() != evt) {
							return false;
						}
						cards = evtx.cards2.filterInD("d");
					});
					if (cards?.length) {
						await player.gain(cards, "gain2");
					}
				} else {
					const card = { name: "juedou", isCard: true },
						target = event.targets[0];
					if (player.canUse(card, target)) {
						await player.useCard(card, target);
					}
				}
			},
		},

		//势辛宪英
		old_potjiejie: {
			global: "old_potjiejie_global",
			audio: "potjiejie",
			subSkill: {
				global: {
					audio: "potjiejie",
					enable: "phaseUse",
					filter(event, player) {
						if (player != _status.currentPhase) {
							return false;
						}
						if (!player.countCards("h") || player.hasSkill("old_potjiejie_used")) {
							return false;
						}
						return game.hasPlayer(current => current.hasSkill("old_potjiejie"));
					},
					filterTarget(card, player, target) {
						return target.hasSkill("old_potjiejie");
					},
					selectTarget() {
						if (
							game.countPlayer(current => {
								return current.hasSkill("old_potjiejie");
							}) > 1
						) {
							return 1;
						}
						return -1;
					},
					prompt() {
						const player = get.player(),
							targets = game.filterPlayer(current => {
								return current.hasSkill("old_potjiejie");
							});
						let list = get.translation(targets);
						if (targets.length > 1) {
							list += "中的一人";
						}
						if (targets.length == 1 && targets[0] == player) {
							return "观看自己手牌并选择花色执行对应效果";
						}
						return `令${list}观看你的手牌并选择花色执行效果`;
					},
					prepare(cards, player, targets) {
						targets[0].logSkill("old_potjiejie", [player]);
					},
					log: false,
					manualConfirm: true,
					async content(event, trigger, player) {
						const target = event.target;
						player.addTempSkill("old_potjiejie_used", "phaseUseAfter");
						game.addCardKnower(player.getCards("h"), target);
						player.getHistory("custom").push({
							old_potjiejie: true,
							suits: player
								.getCards("h")
								.map(card => get.suit(card, player))
								.toUniqued(),
							target: target,
						});
						const list = get.addNewRowList(player.getCards("h"), "suit", player);
						const result = await target
							.chooseButton([
								[
									[[`诫节：请选择一个花色<div class="text center">若${get.translation(player)}手牌包含此花色，其本回合使用此花色的牌无次数限制，然后弃置其余花色的手牌，否则其获得此花色的一张牌</div>`], "addNewRow"],
									[
										dialog => {
											dialog.classList.add("fullheight");
											dialog.forcebutton = false;
											dialog._scrollset = false;
										},
										"handle",
									],
									list.map(item => [Array.isArray(item) ? item : [item], "addNewRow"]),
								],
							])
							.set("ai", button => {
								const { player, target } = get.event();
								const att = get.attitude(player, target);
								const { links } = button;
								const hs = target.getCards("h");
								if (att > 0) {
									if (!links.length) {
										return 2;
									}
									if (links.filter(card => card.name == "sha" && target.getUseValue(card, true, false)).length > 1 && hs.length - links.length < 3) {
										return 1;
									}
									return get.event().getRand();
								} else if (att <= 0) {
									if (!links.length) {
										return 0;
									}
									if (links.length < 2) {
										return 2;
									}
									if (links.filter(card => card.name == "sha" && target.getUseValue(card, true, false)).length < 2) {
										return 1;
									}
									return 0;
								}
							})
							.set("target", player)
							.forResult();
						if (result?.links?.length) {
							const [choice] = result.links;
							game.log(target, "选择了" + get.translation(choice));
							target.popup(choice);
							if (player.hasCard(card => get.suit(card, player) == choice, "h")) {
								const skill = "old_potjiejie_effect";
								player.markAuto(skill, [choice]);
								player.addTip(
									skill,
									`诫节${player
										.getStorage(skill)
										.sort((a, b) => lib.suit.indexOf(b) - lib.suit.indexOf(a))
										.map(suit => get.translation(suit))
										.join("")}`
								);
								player.addTempSkill(skill);
								await player.modedDiscard(player.getCards("h", card => get.suit(card, player) != choice));
							} else {
								const card = get.cardPile2(card => {
									return get.suit(card) == choice;
								});
								if (card) {
									await player.gain(card, "gain2");
								}
							}
						}
						let getSuits = current =>
							current
								.getRoundHistory("custom", evt => {
									return evt?.old_potjiejie && evt.target == target;
								})
								.reduce((arr, evt) => arr.addArray(evt?.suits || []), []);
						const num = getSuits(player).length;
						if (!game.hasPlayer(current => current != player && getSuits(current).length >= num)) {
							await target.useSkill("potqingshi", [player]);
						}
					},
					ai: {
						order: 5,
						result: {
							player(player, target) {
								return get.attitude(player, target);
							},
						},
					},
				},
				used: {
					charlotte: true,
				},
				effect: {
					charlotte: true,
					onremove(player, skill) {
						delete player.storage[skill];
						player.removeTip(skill);
					},
					mark: true,
					intro: {
						content: storage => `本回合使用${get.translation(storage)}牌无次数限制`,
					},
					mod: {
						cardUsable(card, player) {
							const list = player.getStorage("old_potjiejie_effect");
							const suit = get.suit(card);
							if (suit === "unsure" || list.includes(suit)) {
								return Infinity;
							}
						},
					},
				},
			},
		},

		//国渊
		old_mbxiugeng: {
			audio: "mbxiugeng",
			logAudio: index => (typeof index === "number" ? "mbxiugeng" + index + ".mp3" : 2),
			trigger: { player: "phaseBegin" },
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget(get.prompt2(event.skill), [1, 3])
					.set("ai", target => get.attitude(get.player(), target))
					.forResult();
			},
			async content(event, trigger, player) {
				player.line(event.targets);
				for (const target of event.targets.sortBySeat()) {
					target.removeSkill("old_mbxiugeng_effect");
					target.setStorage("old_mbxiugeng_effect", target.countCards("h"));
					target.addSkill("old_mbxiugeng_effect");
				}
			},
			subSkill: {
				effect: {
					charlotte: true,
					forced: true,
					popup: false,
					init(player, skill) {
						const storage = player.storage[skill];
						if (storage >= 0) {
							player.addTip(skill, `${get.translation(skill)} ${storage}`);
						}
					},
					onremove(player, skill) {
						delete player.storage[skill];
						player.removeTip(skill);
					},
					mark: true,
					intro: {
						content: "当前记录值为：#",
					},
					trigger: { player: "phaseDrawBegin" },
					async content(event, trigger, player) {
						const record = player.storage[event.name];
						if (typeof record === "number") {
							player.logSkill("old_mbxiugeng", null, null, null, [player.countCards("h") >= record ? 4 : 3]);
							if (player.countCards("h") <= record) {
								await player.draw({ num: 2 });
							}
							if (player.countCards("h") >= record) {
								player.addSkill("old_mbxiugeng_handcard");
								player.addMark("old_mbxiugeng_handcard", 1, false);
							}
						}
						player.removeSkill(event.name);
					},
				},
				handcard: {
					markimage: "image/card/handcard.png",
					charlotte: true,
					onremove: true,
					intro: {
						content: "手牌上限+#",
					},
					mark: true,
					mod: {
						maxHandcard(player, num) {
							return num + player.countMark("old_mbxiugeng_handcard");
						},
					},
				},
			},
		},
		old_mbchenshe: {
			audio: "mbchenshe",
			logAudio: index => (typeof index === "number" ? "mbchenshe" + index + ".mp3" : 2),
			trigger: { global: "dying" },
			filter(event, player) {
				return event.player != player && lib.skill.old_mbchenshe.logTarget(event, player).length;
			},
			logTarget(event, player) {
				return [player, event.player, event.source].filter(target => target?.isIn() && target?.countDiscardableCards(player, "he"));
			},
			check(event, player) {
				const targets = lib.skill.old_mbchenshe.logTarget(event, player);
				return (
					targets.reduce((sum, target) => {
						return sum + get.effect(target, { name: "guohe_copy2" }, player, player);
					}, 0) > 0
				);
			},
			async content(event, trigger, player) {
				const targets = lib.skill.old_mbchenshe.logTarget(trigger, player),
					cards = [];
				for (const target of targets) {
					let result;
					if (!target.countDiscardableCards(player, "he")) {
						continue;
					}
					if (target == player) {
						result = await target.chooseToDiscard(`陈赦：请弃置一张牌`, "he", true).forResult();
					} else {
						result = await player.discardPlayerCard(`陈赦：请弃置${get.translation(target)}一张牌`, target, "he", true).forResult();
					}
					if (result?.cards) {
						cards.addArray(result.cards);
					}
				}
				if (cards.length == 3 && cards.map(card => get.color(card, false)).unique().length == 1) {
					player.logSkill("old_mbchenshe", trigger.player, null, null, [3]);
					await trigger.player.recoverTo(trigger.player.maxHp);
					await player.removeSkills(event.name);
				}
			},
		},

		//陈祇
		old_mbrenxing: {
			audio: "mbrenxing",
			trigger: { global: ["loseAfter", "loseAsyncAfter"] },
			filter(event, player) {
				if (game.players.every(target => !event.getl(target)?.cards?.length) || event.getParent("phaseDiscard", true)) {
					return false;
				}
				return (
					game
						.getGlobalHistory("everything", evt => {
							if (!["lose", "loseAsync"].includes(evt.name) || evt.type != "discard" || evt.getParent("phaseDiscard", true)) {
								return false;
							}
							return game.players.some(target => evt.getl(target)?.cards?.length);
						})
						.indexOf(event) == 0 &&
					(_status.currentPhase?.isIn() ||
						game.hasPlayer(current => {
							return ["useCard", "respond"].every(key => !current.getHistory(key, evt => evt.card?.name == "sha").length) && current.countDiscardableCards(player, "he");
						}))
				);
			},
			async cost(event, trigger, player) {
				const result = await player
					.chooseButtonTarget({
						createDialog: [
							"任行：你可选择一项",
							[
								[
									["draw", "你与当前回合角色各摸一张牌"],
									["discard", "弃置一名本回合未使用或打出过【杀】的角色一张牌"],
								],
								"textbutton",
							],
						],
						noShas: (() => {
							return game.filterPlayer(current => {
								return ["useCard", "respond"].every(key => !current.getHistory(key, evt => evt.card?.name == "sha").length) && current.countDiscardableCards(player, "he");
							});
						})(),
						filterButton(button) {
							if (button.link == "discard") {
								return get.event().noShas?.length;
							}
							return _status.currentPhase?.isIn();
						},
						selectTarget() {
							const link = ui.selected.buttons?.[0]?.link;
							return link == "discard" ? 1 : -1;
						},
						filterTarget(card, player, target) {
							const link = ui.selected.buttons?.[0]?.link;
							if (link == "discard") {
								return get.event().noShas?.includes(target);
							}
							return target == _status.currentPhase || target == player;
						},
						ai1(button) {
							const player = get.player();
							const target = _status.currentPhase;
							if (button.link === "draw" && target?.isIn()) {
								return get.effect(target, { name: "draw" }, target, player) + get.effect(player, { name: "draw" }, player, player);
							} else {
								return Math.max(...game.filterPlayer().map(current => get.effect(current, { name: "guohe_copy2" }, player, player)));
							}
						},
						ai2(target) {
							const player = get.player();
							return get.effect(target, { name: "guohe_copy2" }, player, player);
						},
					})
					.forResult();
				event.result = {
					bool: result?.bool,
					targets: result?.targets,
					cost_data: result?.links,
				};
			},
			async content(event, trigger, player) {
				const { targets, cost_data: choice } = event;
				if (choice.includes("draw")) {
					if (player == _status.currentPhase) {
						targets.push(player);
					}
					await game.asyncDraw(targets);
				} else {
					await player.discardPlayerCard(event.targets[0], "he", true);
				}
			},
		},

		//势魏延
		old_potzhongao: {
			audio: "potzhongao",
			dutySkill: true,
			derivation: ["potkuanggu", "potkuanggu_pot_weiyan_achieve", "kunfen"],
			group: ["old_potzhongao_start", "old_potzhongao_achieve", "old_potzhongao_fail"],
			subSkill: {
				start: {
					audio: "potzhongao1.mp3",
					trigger: {
						global: "phaseBefore",
						player: "enterGame",
					},
					filter(event, player) {
						return event.name != "phase" || game.phaseNumber == 0;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						await player.addSkills("potkuanggu");
					},
				},
				achieve: {
					audio: ["potzhongao2.mp3", "potzhongao3.mp3"],
					trigger: {
						source: "dieAfter",
					},
					forced: true,
					locked: false,
					skillAnimation: true,
					animationColor: "fire",
					async content(event, trigger, player) {
						player.awakenSkill(event.name.slice(0, -8));
						game.log(player, "成功完成使命");
						player.changeSkin("old_potzhongao", "pot_weiyan_achieve");
						player.setStorage("potkuanggu", 1);
						const num = player.countMark("old_potzhuangshi_limit") + player.countMark("old_potzhuangshi_directHit");
						if (num > 0) {
							if (!player.isDamaged()) {
								await player.draw(num);
							} else {
								await player.recover(num);
							}
							await player.draw(num);
						}
					},
				},
				fail: {
					audio: ["potzhongao4.mp3", "potzhongao5.mp3"],
					trigger: {
						player: ["dying", "phaseUseBegin"],
					},
					filter(event, player) {
						return event.name == "dying" || !event.usedZhuangshi;
					},
					lastDo: true,
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						player.awakenSkill(event.name.slice(0, -5));
						game.log(player, "使命失败");
						player.changeSkin("old_potzhongao", "pot_weiyan_fail");
						await player.changeSkills(["kunfen"], ["old_potzhuangshi"]);
						await player.recover();
						await player.draw(2);
					},
				},
			},
		},
		old_potzhuangshi: {
			audio: "potzhuangshi",
			audioname: ["pot_weiyan_achieve"],
			trigger: {
				player: "phaseUseBegin",
			},
			async cost(event, trigger, player) {
				const { bool: bool1, cards } = await player
					.chooseToDiscard(get.prompt(event.skill), [1, Infinity], "h")
					.set("prompt2", "弃置任意张手牌，令你此阶段使用的前等量张牌无距离限制且不可被响应")
					.set("ai", card => {
						const player = get.player();
						let num = Math.floor(player.countCards("h") / 2);
						if (ui.selected.cards.length < num) {
							if (get.tag(card, "damage")) {
								return 0.1;
							}
							return 7 - get.value(card);
						}
						return 0;
					})
					.set("chooseonly", true)
					.forResult();
				if (bool1 && cards.length) {
					game.broadcastAll(cards => {
						cards.forEach(card => card.addGaintag("old_potzhuangshi_tag"));
					}, cards);
				}
				const { bool: bool2, numbers } = await player
					.chooseNumbers(get.prompt(event.skill), [
						{
							prompt: "失去任意点体力值，令你此阶段使用的前等量张牌不计入次数限制",
							min: 1,
							max: player.getHp(),
						},
					])
					.set("processAI", () => {
						const player = get.player();
						if (player.hp < 2) {
							return false;
						}
						let num = Math.min(Math.floor(player.countCards("h") / 2), player.hp - 1);
						return [num];
					})
					.forResult();
				event.result = {
					bool: true,
					cards: cards,
					cost_data: numbers,
				};
				player.removeGaintag("old_potzhuangshi_tag");
			},
			async content(event, trigger, player) {
				const { cards, cost_data: numbers } = event;
				if (cards || numbers) {
					trigger.set("usedZhuangshi", true);
					if (cards) {
						const number = cards.length;
						player.addTempSkill("old_potzhuangshi_directHit", "phaseChange");
						player.addMark("old_potzhuangshi_directHit", number, false);
						player.addTip("old_potzhuangshi_directHit", `不可响应 ${number}`);
					}
					if (numbers) {
						const number = numbers[0];
						player.addTempSkill("old_potzhuangshi_limit", "phaseChange");
						player.addMark("old_potzhuangshi_limit", number, false);
						player.addTip("old_potzhuangshi_limit", `不计次数 ${number}`);
					}
					if (cards) {
						await player.modedDiscard(cards);
					}
					if (numbers) {
						const number = numbers[0];
						await player.loseHp(number);
					}
				} else {
					await player.gainMaxHp();
					await player.recover();
				}
			},
			onremove(player) {
				player.removeSkill("old_potzhuangshi_directHit");
				player.removeSkill("old_potzhuangshi_limit");
			},
			subSkill: {
				limit: {
					trigger: {
						player: "useCard0",
					},
					charlotte: true,
					filter(event, player) {
						return player.hasMark("old_potzhuangshi_limit");
					},
					forced: true,
					popup: false,
					firstDo: true,
					async content(event, trigger, player) {
						if (trigger.addCount !== false) {
							trigger.addCount = false;
							player.getStat("card")[trigger.card.name]--;
						}
						player.removeMark("old_potzhuangshi_limit", 1, false);
						const num = player.countMark("old_potzhuangshi_limit");
						if (num > 0) {
							player.addTip("old_potzhuangshi_limit", `不计次数 ${num}`);
						} else {
							player.removeTip("old_potzhuangshi_limit");
						}
					},
					onremove(player, skill) {
						player.clearMark(skill, false);
						player.removeTip(skill);
					},
					ai: {
						presha: true,
						skillTagFilter(player, tag, arg) {
							if (!player.hasMark("old_potzhuangshi_limit")) {
								return false;
							}
						},
					},
				},
				directHit: {
					trigger: {
						player: "useCard0",
					},
					charlotte: true,
					filter(event, player) {
						return player.hasMark("old_potzhuangshi_directHit");
					},
					forced: true,
					popup: false,
					firstDo: true,
					async content(event, trigger, player) {
						trigger.directHit.addArray(game.players);
						player.removeMark("old_potzhuangshi_directHit", 1, false);
						const num = player.countMark("old_potzhuangshi_directHit");
						if (num > 0) {
							player.addTip("old_potzhuangshi_directHit", `不可响应 ${num}`);
						} else {
							player.removeTip("old_potzhuangshi_directHit");
						}
					},
					onremove(player, skill) {
						player.clearMark(skill, false);
						player.removeTip(skill);
					},
					mod: {
						targetInRange(card, player) {
							if (player.hasMark("old_potzhuangshi_directHit")) {
								return true;
							}
						},
					},
				},
			},
		},

		//势太史慈
		old_potzhanlie: {
			audio: "potzhanlie",
			trigger: { global: "phaseBegin" },
			forced: true,
			locked: false,
			logAudio: () => 2,
			content() {
				const effectMap = new Map([
					["hp", player.getHp()],
					["damagedHp", player.getDamagedHp()],
					["countplayer", game.countPlayer()],
				]);
				const num = effectMap.get(player.storage.old_potzhanlie) || player.getAttackRange();
				player.addTempSkill("old_potzhanlie_addMark");
				if (num > 0) {
					player.addMark("old_potzhanlie_addMark", num, false);
				}
			},
			get limit() {
				return 8;
			},
			group: "old_potzhanlie_lie",
			subSkill: {
				addMark: {
					charlotte: true,
					onremove: true,
					audio: "potzhanlie3.mp3",
					trigger: {
						global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
					},
					getIndex(event, player) {
						return Math.min(
							event.getd().filter(i => i.name === "sha").length,
							get.info("old_potzhanlie").limit - player.countMark("old_potzhanlie_lie"),
							Math.max(
								player.countMark("old_potzhanlie_addMark") -
									game
										.getGlobalHistory(
											"everything",
											evt => {
												if (evt === event) {
													return false;
												}
												return ["lose", "loseAsync", "cardsDiscard"].includes(evt.name) && evt.getd().some(i => i.name === "sha");
											},
											event
										)
										.reduce((sum, evt) => sum + evt.getd().filter(i => i.name === "sha").length, 0),
								0
							)
						);
					},
					forced: true,
					content() {
						player.addMark("old_potzhanlie_lie", 1);
					},
					intro: { content: "本回合前#张【杀】进入弃牌堆后，获得等量“烈”标记" },
				},
				lie: {
					trigger: { player: "phaseUseEnd" },
					filter: (event, player) => player.hasUseTarget(new lib.element.VCard({ name: "sha" }), false),
					direct: true,
					content() {
						const str = player.hasMark("old_potzhanlie_lie") ? "移去所有“烈”，" : "";
						player.chooseUseTarget("###" + get.prompt("old_potzhanlie") + '###<div class="text center">' + str + "视为使用一张无次数限制的【杀】</div>", new lib.element.VCard({ name: "sha" }), false).set("oncard", () => {
							const event = get.event(),
								{ player } = event,
								num = player.countMark("old_potzhanlie_lie");
							player.addTempSkill("old_potzhanlie_buff");
							player.clearMark("old_potzhanlie_lie");
							event.set("old_potzhanlie", Math.floor(num / 2));
						}).logSkill = "old_potzhanlie";
					},
					marktext: "烈",
					intro: {
						name: "烈",
						content: "mark",
					},
				},
				buff: {
					charlotte: true,
					trigger: { player: "useCard1" },
					filter: event => event?.old_potzhanlie,
					forced: true,
					locked: false,
					popup: false,
					async content(event, trigger, player) {
						const num = trigger.old_potzhanlie,
							str = get.translation(trigger.card);
						const result = await player
							.chooseButton([
								"战烈：是否选择至多" + get.cnNumber(num) + "项执行？",
								[
									[
										["目标+1", "令" + str + "可以额外指定一个目标"],
										["伤害+1", "令" + str + "基础伤害值+1"],
										["弃牌响应", "令" + str + "需额外弃置一张牌方可响应"],
										["摸牌", str + "结算完毕后，你摸两张牌"],
									],
									"textbutton",
								],
							])
							.set("selectButton", [1, num])
							.set("ai", button => {
								const player = get.player(),
									trigger = get.event().getTrigger(),
									choice = button.link;
								switch (choice) {
									case "目标+1":
										return Math.max(
											...game
												.filterPlayer(target => {
													return !trigger.targets?.includes(target) && lib.filter.targetEnabled2(trigger.card, player, target) && lib.filter.targetInRange(trigger.card, player, target);
												})
												.map(target => get.effect(target, trigger.card, player, player))
										);
									case "伤害+1":
										return (trigger.targets || []).reduce((sum, target) => {
											const effect = get.damageEffect(target, player, player);
											return (
												sum +
												effect *
													(target.hasSkillTag("filterDamage", null, {
														player: player,
														card: trigger.card,
													})
														? 1
														: 1 + (trigger.baseDamage || 1) + (trigger.extraDamage || 0))
											);
										}, 0);
									case "弃牌响应":
										return (trigger.targets || []).reduce((sum, target) => {
											const card = get.copy(trigger.card);
											game.setNature(card, "stab");
											return sum + get.effect(target, card, player, player);
										}, 0);
									case "摸牌":
										return get.effect(player, { name: "draw" }, player, player) * 2;
								}
							})
							.forResult();
						if (result.bool) {
							const choices = result.links;
							game.log(player, "选择了", "#g【战烈】", "的", "#y" + choices);
							for (const choice of choices) {
								player.popup(choice);
								switch (choice) {
									case "目标+1":
										player
											.when("useCard2")
											.filter(evt => evt === trigger)
											.step(async (event, trigger, player) => {
												const result = await player
													.chooseTarget("是否为" + get.translation(trigger.card) + "增加一个目标？", (card, player, target) => {
														const evt = get.event().getTrigger();
														return !evt.targets.includes(target) && lib.filter.targetEnabled2(evt.card, player, target) && lib.filter.targetInRange(evt.card, player, target);
													})
													.set("ai", target => {
														const player = get.player(),
															evt = get.event().getTrigger();
														return get.effect(target, evt.card, player);
													})
													.forResult();
												if (result?.bool && result.targets?.length) {
													const [target] = result.targets;
													player.line(target, trigger.card.nature);
													trigger.targets.add(target);
													game.log(target, "成为了", trigger.card, "的额外目标");
												}
											});
										break;
									case "伤害+1":
										trigger.baseDamage++;
										game.log(trigger.card, "造成的伤害", "#y+1");
										break;
									case "弃牌响应":
										player.addTempSkill("old_potzhanlie_guanshi");
										player.markAuto("old_potzhanlie_guanshi", [trigger.card]);
										break;
									case "摸牌":
										player
											.when("useCardAfter")
											.filter(evt => evt === trigger)
											.step(async () => await player.draw(2));
										break;
								}
							}
						}
					},
				},
				guanshi: {
					charlotte: true,
					onremove: true,
					audio: "potzhanlie",
					trigger: { player: "useCardToBegin" },
					filter(event, player) {
						if (!event.target?.isIn()) {
							return false;
						}
						return !event.getParent().directHit.includes(event.target) && player.getStorage("old_potzhanlie_guanshi").includes(event.card);
					},
					forced: true,
					logTarget: "target",
					async content(event, trigger, player) {
						const { target } = trigger;
						const result = await target
							.chooseToDiscard("战烈：弃置一张牌，否则不可响应" + get.translation(trigger.card))
							.set("ai", card => {
								const player = get.player(),
									trigger = get.event().getTrigger();
								if (get.effect(player, trigger.card, trigger.player, player) >= 0) {
									return 0;
								}
								const num = player.countCards("hs", { name: "shan" });
								if (num === 0) {
									return 0;
								}
								if (card.name === "shan" && num <= 1) {
									return 0;
								}
								return 8 - get.value(card);
							})
							.forResult();
						if (!result?.bool) {
							trigger.set("directHit", true);
							game.log(target, "不可响应", trigger.card);
						}
					},
				},
			},
		},
		old_pothanzhan: {
			audio: "pothanzhan",
			enable: "phaseUse",
			usable: 1,
			filterTarget: lib.filter.notMe,
			async content(event, trigger, player) {
				const target = event.targets[0];
				for (const drawer of [player, target]) {
					const num = (() => {
						return (
							({
								hp: drawer.getHp(),
								damagedHp: drawer.getDamagedHp(),
								countplayer: game.countPlayer(),
							}[player.storage.old_pothanzhan] ?? drawer.maxHp) - drawer.countCards("h")
						);
					})();
					if (num > 0) {
						await drawer.draw(Math.min(num, 3));
					}
				}
				const juedou = new lib.element.VCard({ name: "juedou" });
				if (player.canUse(juedou, target)) {
					await player.useCard(juedou, target, false);
				}
			},
			ai: {
				order(item, player) {
					if ((player.countCards("h", { name: "sha" }) || player.maxHp - player.countCards("h")) > 1) {
						return 10;
					}
					return 1;
				},
				result: {
					target(player, target) {
						return (
							get.effect(target, new lib.element.VCard({ name: "juedou" }), player, player) -
							Math.max(
								0,
								Math.min(
									3,
									(() => {
										return (
											({
												hp: target.getHp(),
												damagedHp: target.getDamagedHp(),
												countplayer: game.countPlayer(),
											}[player.storage.old_pothanzhan] ?? target.maxHp) - target.countCards("h")
										);
									})()
								)
							) *
								get.effect(target, { name: "draw" }, player, player)
						);
					},
				},
			},
		},
		old_potzhenfeng: {
			limited: true,
			audio: "potzhenfeng",
			enable: "phaseUse",
			filter(event, player) {
				return player.isDamaged() || ["old_pothanzhan", "old_potzhanlie"].some(skill => player.hasSkill(skill, null, null, false));
			},
			skillAnimation: true,
			animationColor: "metal",
			logAudio: index => (typeof index === "number" ? "potzhenfeng" + index + ".mp3" : 2),
			chooseButton: {
				dialog(event, player) {
					const dialog = ui.create.dialog("振锋：你可以选择一项", "hidden");
					dialog.add([
						[
							["recover", "回复2点体力"],
							["cover", "修改〖酣战〗和〖战烈〗描述中的“X”值"],
						],
						"textbutton",
					]);
					return dialog;
				},
				filter(button, player) {
					switch (button.link) {
						case "recover":
							return player.isDamaged();
						case "cover":
							return ["old_pothanzhan", "old_potzhanlie"].some(skill => player.hasSkill(skill, null, null, false));
					}
				},
				check(button) {
					const player = get.player();
					if (button.link == "recover") {
						return player.getHp() + player.countCards("h", { name: "tao" }) < 2;
					}
					if (button.link == "cover") {
						let numbers = [player.getHp(), player.getDamagedHp(), game.countPlayer()];
						if (numbers.some(c => c > player.getAttackRange())) {
							return Math.max(...numbers) * 2;
						}
					}
					return 0.1;
				},
				backup(links) {
					return {
						item: links[0],
						skillAnimation: true,
						animationColor: "metal",
						log: false,
						async content(event, trigger, player) {
							player.awakenSkill("old_potzhenfeng");
							if (get.info(event.name).item === "recover") {
								player.logSkill("old_potzhenfeng", null, null, null, [null]);
								player.changeSkin({ characterName: "old_pot_taishici" }, "pot_taishici_shadow1");
								await player.recover(2);
							} else {
								let dialog = [],
									skills = ["old_pothanzhan", "old_potzhanlie"].filter(skill => player.hasSkill(skill, null, null, false)),
									list = [
										["hp", "当前体力值"],
										["damagedHp", "当前已损失体力值"],
										["countplayer", "场上存活角色数"],
									];
								dialog.push("振锋：修改" + skills.map(skill => "〖" + get.translation(skill) + "〗").join("和") + "描述中的“X”为...");
								for (const skill of skills) {
									dialog.push('<div class="text center">' + get.translation(skill) + "</div>");
									dialog.push([list.map(item => [item[0] + "|" + skill, item[1]]), "tdnodes"]);
								}
								const result = await player
									.chooseButton(dialog, [1, Math.min(2, skills.length)], true)
									.set("filterButton", button => {
										return !ui.selected.buttons.some(but => but.link.split("|")[1] === button.link.split("|")[1]);
									})
									.set("ai", button => {
										const player = get.player();
										switch (button.link.split("|")[0]) {
											case "hp":
												return player.getHp();
											case "damagedHp":
												return player.getDamagedHp();
											case "countplayer":
												return game.countPlayer();
										}
									})
									.forResult();
								if (result?.bool && result.links?.length) {
									player.logSkill("old_potzhenfeng", null, null, null, [get.rand(3, 4)]);
									let changeList = [];
									for (const link of result.links) {
										const [change, skill] = link.split("|");
										if (skill == "old_pothanzhan") {
											changeList.push(change);
										}
										player.storage[skill] = change;
										player.popup(skill);
										game.log(player, "修改", "#g【" + get.translation(skill) + "】", "的", "#yX", "为", "#g" + list.find(item => item[0] === change)[1]);
									}
									if (changeList[0]) {
										switch (changeList[0]) {
											case "hp":
												player.changeSkin({ characterName: "old_pot_taishici" }, "pot_taishici_shadow2");
												break;
											case "damagedHp":
												player.changeSkin({ characterName: "old_pot_taishici" }, "pot_taishici_shadow3");
												break;
											case "countplayer":
												player.changeSkin({ characterName: "old_pot_taishici" }, "pot_taishici_shadow4");
										}
									} else {
										player.changeSkin({ characterName: "old_pot_taishici" }, "pot_taishici_shadow1");
									}
								}
							}
						},
					};
				},
				prompt(links) {
					return `点击“确定”，${links[0] === "recover" ? "回复2点体力" : "修改〖酣战〗和〖战烈〗描述中的“X”值"}`;
				},
			},
			subSkill: {
				backup: {},
			},
			ai: {
				order: 15,
				threaten: 2,
				result: {
					player(player) {
						if ([player.getHp(), player.getDamagedHp(), game.countPlayer()].some(c => c > player.getAttackRange())) {
							return 10;
						}
						return get.recoverEffect(player, player, player);
					},
				},
			},
		},

		//势娄圭
		old_potjiyu: {
			audio: "potjiyu",
			enable: "phaseUse",
			filter(event, player) {
				return player.hasCard(card => lib.filter.cardDiscardable(card, player), "h");
			},
			filterCard: lib.filter.cardDiscardable,
			check(card) {
				return 8 - get.value(card);
			},
			prompt() {
				return lib.translate["old_potjiyu_info"].split("②")[0].slice(1);
			},
			usable: 1,
			content() {
				let gains = [];
				let types = [get.type2(cards[0])];
				while (true) {
					const card = get.cardPile2(card => !types.includes(get.type2(card)));
					if (card) {
						gains.push(card);
						types.push(get.type2(card));
					} else break;
				}
				if (gains.length) {
					player.addTempSkill("old_potjiyu_effect", ["phaseBefore", "phaseChange", "phaseAfter", ...lib.phaseName.map(i => i + "After")]);
					player.gain(gains, "gain2").gaintag.add("old_potjiyu_effect");
				}
			},
			ai: {
				order: 10,
				result: { player: 1 },
			},
			group: "old_potjiyu_refresh",
			subSkill: {
				effect: {
					charlotte: true,
					onremove(player, skill) {
						player.removeGaintag(skill);
						if (typeof player.storage?.counttrigger?.["old_potjiyu_refresh"] === "number") {
							delete player.storage.counttrigger["old_potjiyu_refresh"];
						}
					},
				},
				refresh: {
					audio: "jsrgshacheng",
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					filter(event, player) {
						if (player.hasCard(card => card.hasGaintag("old_potjiyu_effect"), "h") || typeof player.getStat("skill")?.["old_potjiyu"] !== "number") return false;
						const evt = event.getl(player);
						if (!evt?.hs?.length) return false;
						if (event.name === "lose") {
							return Object.values(event.gaintag_map).flat().includes("old_potjiyu_effect");
						}
						return player.hasHistory("lose", evt => {
							if (event !== evt.getParent()) return false;
							return Object.values(evt.gaintag_map).flat().includes("old_potjiyu_effect");
						});
					},
					forced: true,
					locked: false,
					content() {
						delete player.getStat("skill")["old_potjiyu"];
						player.popup("old_potjiyu");
						game.log(player, "重置了技能", "#g【" + get.translation("old_potjiyu") + "】");
					},
				},
			},
		},

		//势陈到
		old_pothongyi: {
			audio: "pothongyi",
			locked: true,
			popup: false,
			trigger: { player: "phaseZhunbeiBegin" },
			filter(event, player) {
				return player.hasMark("old_pothongyi");
			},
			maxMark() {
				return 4;
			},
			logAudio: index => (typeof index === "number" ? "pothongyi" + index + ".mp3" : 2),
			async cost(event, trigger, player) {
				const num = player.countMark("old_pothongyi");
				let list = [`摸${get.cnNumber(num)}张牌`, `移去所有“毅”标记，视为使用${get.cnNumber(num)}张【杀】`];
				const result = await player
					.chooseControl()
					.set("prompt", get.translation(event.skill) + "：请选择一项执行")
					.set("choiceList", list)
					.set("num", num)
					.set("ai", () => {
						const { player, num } = get.event();
						const card = new lib.element.VCard({ name: "sha", isCard: true });
						if (num < get.info("old_pothongyi").maxMark() || !player.hasValueTarget(card)) return 0;
						return 1;
					})
					.forResult();
				event.result = { bool: true, cost_data: result.index };
			},
			async content(event, trigger, player) {
				player.logSkill("old_pothongyi", null, null, null, [get.rand(1, 2)]);
				const control = event.cost_data;
				const num = player.countMark("old_pothongyi");
				if (!num) return;
				if (control === 0) {
					await player.draw(num);
				} else if (control === 1) {
					player.clearMark("old_pothongyi");
					for (let i = 0; i < num; i++) {
						const card = new lib.element.VCard({ name: "sha", isCard: true });
						if (player.hasUseTarget(card)) await player.chooseUseTarget(card, true, false).set("prompt2", `还可以再使用${num - i}张`);
						else break;
					}
				}
			},
			marktext: "毅",
			intro: {
				name2: "毅",
				content: "mark",
			},
			group: "old_pothongyi_mark",
			subSkill: {
				mark: {
					audio: ["pothongyi3.mp3", "pothongyi4.mp3"],
					trigger: {
						global: "phaseBefore",
						source: "damageSource",
						player: ["enterGame", "damageEnd"],
					},
					getIndex: event => (event.name === "damage" ? event.num : 1),
					filter(event, player) {
						if (player.countMark("old_pothongyi") >= get.info("old_pothongyi").maxMark()) return false;
						return event.name != "phase" || game.phaseNumber == 0;
					},
					forced: true,
					async content(event, trigger, player) {
						const num = get.info("old_pothongyi").maxMark() - player.countMark("old_pothongyi");
						player.addMark("old_pothongyi", Math.min(trigger.name === "damage" ? 1 : 2, num));
					},
				},
			},
		},

		//势于吉
		old_potdaozhuan: {
			audio: "potdaozhuan",
			enable: "chooseToUse",
			logAudio: index => (typeof index === "number" ? "potdaozhuan" + index + ".mp3" : 2),
			filter(event, player) {
				if (event.old_potdaozhuan) return false;
				let num = game
					.getGlobalHistory("useCard")
					.map(evt => get.type2(evt.card))
					.unique().length;
				num -= player.countCards("he");
				if (_status.currentPhase?.isIn() && _status.currentPhase !== player) num -= _status.currentPhase.countCards("he");
				if (num > 0) return false;
				return get
					.inpileVCardList(info => {
						const name = info[2];
						if (get.type(name) !== "basic") return false;
						return !player.getStorage("old_potdaozhuan_used").includes(name);
					})
					.some(card => event.filterCard(new lib.element.VCard({ name: card[2], nature: card[3] }), player, event));
			},
			chooseButton: {
				dialog(event, player) {
					return ui.create.dialog("道转", [get.inpileVCardList(info => get.type(info[2]) === "basic"), "vcard"]);
				},
				filter(button, player) {
					const event = get.event().getParent();
					if (player.getStorage("old_potdaozhuan_used").includes(button.link[2])) return false;
					return event.filterCard(
						new lib.element.VCard({
							name: button.link[2],
							nature: button.link[3],
						}),
						player,
						event
					);
				},
				check(button) {
					const event = get.event().getParent();
					if (event.type !== "phase") return 1;
					return get.player().getUseValue(
						new lib.element.VCard({
							name: button.link[2],
							nature: button.link[3],
						})
					);
				},
				prompt(links, player) {
					const num = game
						.getGlobalHistory("useCard")
						.map(evt => get.type2(evt.card))
						.unique().length;
					let prompt = "";
					if (num > 0) {
						prompt += "将你";
						if (_status.currentPhase?.isIn() && _status.currentPhase !== player) prompt += "与" + get.translation(_status.currentPhase);
						prompt += "的共计" + get.cnNumber(num) + "张牌置入弃牌堆，";
					}
					return '###道转###<div class="text center">' + prompt + "视为使用" + (get.translation(links[0][3]) || "") + "【" + get.translation(links[0][2]) + "】</div>";
				},
				backup(links) {
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: links[0][2], nature: links[0][3] },
						log: false,
						async precontent(event, trigger, player) {
							const num = game
								.getGlobalHistory("useCard")
								.map(evt => get.type2(evt.card))
								.unique().length;
							let result;
							if (num === 0) result = { bool: true };
							else {
								const goon = _status.currentPhase?.isIn() && _status.currentPhase !== player;
								let prompt = "将你";
								if (goon) prompt += "与" + get.translation(_status.currentPhase);
								prompt += "的共计" + get.cnNumber(num) + "张牌置入弃牌堆";
								let dialog = ["道转：" + prompt];
								if (player.countCards("h")) {
									dialog.push('<div class="text center">你的手牌</div>');
									dialog.push(player.getCards("h"));
								}
								if (player.countCards("e")) {
									dialog.push('<div class="text center">你的装备牌</div>');
									dialog.push(player.getCards("e"));
								}
								if (goon) {
									const target = _status.currentPhase;
									if (target.countCards("h")) {
										const cards = target.getCards("h");
										dialog.push('<div class="text center">' + get.translation(target) + "的手牌</div>");
										if (player.hasSkillTag("viewHandcard", null, target, true)) dialog.push(cards);
										else dialog.push([cards.slice().randomSort(), "blank"]);
									}
									if (target.countCards("e")) {
										dialog.push('<div class="text center">' + get.translation(target) + "的装备牌</div>");
										dialog.push(target.getCards("e"));
									}
								}
								result = await player
									.chooseButton(dialog, num, true)
									.set("ai", button => {
										const player = get.player(),
											source = get.owner(button.link);
										return get.value(button.link, get.owner(source)) * Math.sign(-get.attitude(player, source));
									})
									.forResult();
							}
							if (result?.bool) {
								player.logSkill("old_potdaozhuan", null, null, null, [get.rand(1, 2)]);
								player.addTempSkill("old_potdaozhuan_used", "roundStart");
								player.markAuto("old_potdaozhuan_used", [event.result.card.name]);
								if (result.links?.length) {
									const target = _status.currentPhase;
									const owners = result.links.map(i => get.owner(i)).unique();
									if (owners.length <= 1) {
										await owners[0].loseToDiscardpile(result.links);
										if (owners[0] === target) {
											player.tempBanSkill("old_potdaozhuan", "roundStart");
											player.logSkill("old_potdaozhuan", null, null, null, [get.rand(3, 4)]);
										}
									} else {
										const cards = [player.getCards("he", i => result.links.includes(i)), target.getCards("he", i => result.links.includes(i))];
										await game
											.loseAsync({
												lose_list: [
													[player, cards[0]],
													[target, cards[1]],
												],
											})
											.setContent(get.info("mbzengou").loseToDiscardpileMultiple);
									}
								}
								return;
							}
							const evt = event.getParent();
							evt.set("old_potdaozhuan", true);
							evt.goto(0);
						},
					};
				},
			},
			hiddenCard(player, name) {
				if (player.isTempBanned("old_potdaozhuan")) return false;
				return get.type(name) === "basic" && !player.getStorage("old_potdaozhuan_used").includes(name);
			},
			ai: {
				fireAttack: true,
				respondSha: true,
				respondShan: true,
				skillTagFilter(player, tag, arg) {
					if (arg === "respond") return false;
					return get.info("old_potdaozhuan").hiddenCard(
						player,
						(() => {
							switch (tag) {
								case "fireAttack":
									return "sha";
								default:
									return tag.slice("respond".length).toLowerCase();
							}
						})()
					);
				},
				order(item, player) {
					if (player && _status.event.type === "phase") {
						let max = 0,
							names = get.inpileVCardList(info => {
								const name = info[2];
								if (get.type(name) !== "basic") return false;
								return !player.getStorage("old_potdaozhuan_used").includes(name);
							});
						names = names.map(namex => new lib.element.VCard({ name: namex[2], nature: namex[3] }));
						names.forEach(card => {
							if (player.getUseValue(card) > 0) {
								let temp = get.order(card);
								if (temp > max) max = temp;
							}
						});
						return max + (max > 0 ? 0.2 : 0);
					}
					return 10;
				},
				result: {
					player(player) {
						if (_status.event.dying) return get.attitude(player, _status.event.dying);
						return 1;
					},
				},
			},
			subSkill: {
				backup: {},
				used: {
					charlotte: true,
					onremove: true,
					intro: { content: "本轮已使用牌名：$" },
				},
			},
		},
		old_potfuji: {
			audio: "potfuji",
			logAudio: index => (typeof index == "number" ? `potfuji${index}.mp3` : 2),
			enable: "phaseUse",
			filter(event, player) {
				return game.countPlayer(t => t.countCards("h")) > 0 && game.hasPlayer(target => target !== player);
			},
			usable: 1,
			chooseButton: {
				dialog(event, player) {
					const targets = game.filterPlayer(target => target.countCards("h"));
					return ui.create.dialog(
						"符济",
						...targets
							.map(target => {
								let list = [],
									cards = target.getCards("h");
								list.push('<div class="text center">' + get.translation(target) + "的手牌</div>");
								if (target === player || player.hasSkillTag("viewHandcard", null, target, true)) list.push(cards);
								else list.push([cards.slice().randomSort(), "blank"]);
								return list;
							})
							.flat(),
						"hidden"
					);
				},
				select: () => [1, game.countPlayer(target => target !== get.player())],
				check(button) {
					const player = get.player(),
						owner = get.owner(button.link);
					return get.value(button.link, owner) * Math.sign(-get.attitude(player, owner));
				},
				prompt(links) {
					let prompt = "将" + get.translation(links) + "交给至多等量角色。";
					prompt += "因此获得【杀】的角色使用【杀】造成的伤害+1直到你的下个回合开始；";
					prompt += "因此获得【闪】的角色使用【闪】结算完毕后摸一张牌直到你的下个回合开始。";
					prompt += "然后若你的手牌数为全场最低，则你摸两张牌，获得这两项效果直到你的下个回合开始。";
					return '###符济###<div class="text center">' + prompt + "</div>";
				},
				backup(links) {
					return {
						giveCards: links,
						filterCard: () => false,
						selectCard: -1,
						filterTarget: lib.filter.all,
						selectTarget: links.length,
						targetprompt() {
							const links = get.info("old_potfuji_backup").giveCards;
							return ["获得", get.translation(links[ui.selected.targets.length - 1])].join("<br>");
						},
						multiline: true,
						multitarget: true,
						complexSelect: true,
						async content(event, trigger, player) {
							const targets = event.targets;
							const links = get.info("old_potfuji_backup").giveCards;
							let map = new Map(),
								lose_list = [];
							for (const link of links) {
								const owner = get.owner(link);
								map.set(owner, (map.get(owner) || []).concat([link]));
							}
							for (const [owner, cards] of Array.from(map.entries())) {
								owner.$throw(cards.length, 500);
								game.log(owner, "将", get.cnNumber(cards.length), "张牌置入了处理区");
								lose_list.push([owner, cards]);
							}
							await game
								.loseAsync({
									lose_list: lose_list,
								})
								.setContent("chooseToCompareLose");
							await game.delayx();
							const gain_list = links.map((link, i) => [targets[i], [link]]);
							await game
								.loseAsync({
									gain_list: gain_list,
									giver: player,
									animate: "gain2",
								})
								.setContent("gaincardMultiple");
							for (const [target, [link]] of gain_list) {
								const name = get.name(link, false);
								if (["sha", "shan"].includes(name)) {
									player.addTempSkill("old_potfuji_clear", {
										player: "phaseBegin",
									});
									await target.addAdditionalSkills("old_potfuji_" + player.playerid, "old_potfuji_" + name, true);
								}
							}
							if (player.isMinHandcard()) {
								player.changeSkin({ characterName: "old_pot_yuji" }, "pot_yuji_shadow");
								get.info(event.name).dynamic(player);
								await player.draw(2);
								player.addTempSkill("old_potfuji_clear", {
									player: "phaseBegin",
								});
								await player.addAdditionalSkills("old_potfuji_" + player.playerid, ["old_potfuji_sha", "old_potfuji_shan"], true);
							}
						},
						dynamic(player) {
							game.broadcastAll(function (player) {
								if (
									(() => {
										for (const sheet of document.styleSheets) {
											try {
												const rules = sheet.cssRules || sheet.rules;
												for (const rule of rules) {
													if (rule.selectorText === ".player .player_fuji") {
														return false;
													}
												}
											} catch (e) {
												continue;
											}
										}
										return true;
									})()
								) {
									lib.init.sheet(".player .player_fuji { animation: game_start 0.5s; -webkit-animation: game_start 0.5s; position: absolute; width: 100%; height: 100%; left: 0; top: 0; z-index: 4; pointer-events: none; background: linear-gradient( to top, rgba(0, 255, 255, 0.3) 0%, rgba(0, 255, 255, 0.3) 60%, rgba(0, 255, 255, 0) 80%, rgba(0, 255, 255, 0) 100% );}");
								}
								if (!player.node.old_potfuji_dynamic) {
									player.node.old_potfuji_dynamic = ui.create.div(".player_fuji", player.node.avatar);
									player.node.old_potfuji_dynamic2 = ui.create.div(".player_fuji", player.node.avatar2);
								}
							}, player);
						},
						ai: {
							result: {
								player(player, target) {
									const links = get.info("old_potfuji_backup").giveCards;
									return get.value(links[ui.selected.targets.length], target) * get.attitude(player, target);
								},
							},
						},
					};
				},
			},
			ai: {
				order: 10,
				threaten: 4,
				result: { player: 1 },
			},
			subSkill: {
				backup: {},
				clear: {
					charlotte: true,
					onremove(player) {
						game.filterPlayer().forEach(current => current.removeAdditionalSkills("old_potfuji_" + player.playerid));
						player.changeSkin({ characterName: "old_pot_yuji" }, "pot_yuji");
						game.broadcastAll(function (player) {
							if (player.node.old_potfuji_dynamic) {
								player.node.old_potfuji_dynamic.delete();
								player.node.old_potfuji_dynamic2.delete();
								delete player.node.old_potfuji_dynamic;
								delete player.node.old_potfuji_dynamic2;
							}
						}, player);
					},
				},
				sha: {
					charlotte: true,
					mark: true,
					marktext: "杀",
					intro: {
						name: "符济 - 杀",
						content: "使用【杀】造成的伤害+1",
					},
					audio: "potfuji4.mp3",
					trigger: { source: "damageBegin1" },
					filter(event, player) {
						return event.card && event.card.name === "sha";
					},
					forced: true,
					logTarget: "player",
					async content(event, trigger, player) {
						trigger.num++;
					},
				},
				shan: {
					charlotte: true,
					mark: true,
					marktext: "闪",
					intro: {
						name: "符济 - 闪",
						content: "使用【闪】结算完毕后摸一张牌",
					},
					audio: "potfuji5.mp3",
					trigger: { player: "useCardAfter" },
					filter(event, player) {
						return event.card.name === "shan";
					},
					forced: true,
					async content(event, trigger, player) {
						await player.draw();
					},
				},
			},
		},

		//海外
		//TW霍峻
		old_twjieyu: {
			audio: "twjieyu",
			trigger: { player: ["phaseJieshuBegin", "damageEnd"] },
			filter(event, player) {
				if (event.name !== "phaseJieshu") {
					const history = player.getHistory("damage");
					for (const historyEvent of history) {
						if (historyEvent === event) {
							break;
						}
						return false;
					}
					const all = player.actionHistory;
					for (let i = all.length - 2; i >= 0; i--) {
						if (all[i].damage.length) {
							return false;
						}
						if (all[i].isRound) {
							break;
						}
					}
				}
				return (
					player.countCards("h") > 0 &&
					!player.hasCard(function (card) {
						return !lib.filter.cardDiscardable(card, player, "old_twjieyu");
					}, "h")
				);
			},
			check(event, player) {
				const cards = [];
				const names = [];
				for (const card of ui.discardPile.childNodes) {
					if (get.type(card, null, false) === "basic" && !names.includes(card.name)) {
						cards.push(card);
						names.push(card.name);
					}
				}
				if (!names.includes("shan") || !names.includes("tao")) {
					return false;
				}
				if (player.countCards("h", "shan") < 2 && player.countCards("h", "tao") < 1) {
					return true;
				}
				return false;
			},
			async content(event, trigger, player) {
				await player.discard({ cards: player.getCards("h") });
				const cards = [];
				const names = [];
				for (const card of ui.discardPile.childNodes) {
					if (get.type(card, null, false) === "basic" && !names.includes(card.name)) {
						cards.push(card);
						names.push(card.name);
					}
				}
				if (cards.length) {
					await player.gain({ cards, animate: "gain2" });
				}
			},
		},

		//TW郭淮
		old_twjingce: {
			marktext: "策",
			intro: {
				name: "策",
				content: "mark",
			},
			audio: "twjingce",
			trigger: { player: "useCardAfter" },
			frequent: true,
			filter(event, player) {
				const evt = event.getParent("phaseUse");
				if (!evt || evt.player !== player) {
					return false;
				}
				const history = player.getHistory("useCard", evtx => {
					return evtx.getParent("phaseUse") === evt;
				});
				return history && history.indexOf(event) === player.hp - 1;
			},
			async content(event, trigger, player) {
				await player.draw(player.hp);
				if (
					player.getHistory("sourceDamage").length ||
					player.getHistory("gain", evt => {
						return evt.getParent("phaseUse") === trigger.getParent("phaseUse") && evt.getParent().name === "draw";
					}).length > 1
				) {
					player.addMark("old_twjingce", 1);
				}
			},
		},
		old_yuzhang: {
			audio: "yuzhang",
			trigger: {
				player: "damageEnd",
			},
			filter(event, player) {
				return event.source && player.hasMark("old_twjingce");
			},
			async cost(event, trigger, player) {
				const { source } = trigger;
				const choiceList = [`令${get.translation(source)}本回合不能再使用或打出牌`];
				if (source.hasCards("he")) {
					choiceList.push(`令${get.translation(source)}弃置${source.hp}张牌`);
				}
				const result = await player
					.chooseControl({
						controls: ["cancel2"],
						prompt2: get.prompt2(event.skill),
						choiceList,
						ai: () => {
							if (get.attitude(player, source) >= 0) {
								return "cancel2";
							}
							if (source.hasSkillTag("noh") || source.hasSkillTag("noe") || source.countCards("h") >= 4) {
								return 0;
							}
							if (source.hp > 1 && source.countCards("he") > 1) {
								return 1;
							}
							return [0, 1].randomGet();
						},
					})
					.forResult();
				event.result = {
					bool: result.control !== "cancel2",
					targets: [source],
					cost_data: result.index,
				};
			},
			async content(event, trigger, player) {
				const { source } = trigger;
				player.removeMark("old_twjingce", 1);
				if (event.cost_data === 0) {
					source.addTempSkill("old_yuzhang_dontuse");
				} else {
					await source.chooseToDiscard({
						position: "he",
						selectCard: source.hp,
						forced: true,
					});
				}
			},
			group: "old_yuzhang_skip",
			subSkill: {
				skip: {
					audio: "yuzhang",
					trigger: {
						player: ["phaseZhunbeiBefore", "phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore", "phaseJieshuBefore"],
					},
					filter(event, player) {
						return player.hasMark("old_twjingce");
					},
					prompt2(event, player) {
						const list = lib.skill.old_yuzhang.subSkill.skip.trigger.player.slice().map(i => i.slice(0, -6));
						const phaseName = ["准备", "判定", "摸牌", "出牌", "弃牌", "结束"][list.indexOf(event.name)];
						return `弃置一枚“策”并跳过${phaseName}阶段`;
					},
					check(event, player) {
						if (event.name === "phaseDiscard") {
							return player.needsToDiscard();
						}
						if (event.name === "phaseJudge") {
							return player.hasCards("j");
						}
						return false;
					},
					async content(event, trigger, player) {
						player.removeMark("old_twjingce", 1);
						trigger.cancel();
					},
				},
				dontuse: {
					charlotte: true,
					mark: true,
					mod: {
						cardEnabled(card) {
							return false;
						},
						cardRespondable(card) {
							return false;
						},
						cardSavable(card) {
							return false;
						},
					},
					intro: {
						content: "不能使用或打出牌",
					},
				},
			},
			ai: {
				combo: "old_twjingce",
			},
		},

		//全琮
		old_zhenshan: {
			audio: "zhenshan",
			enable: ["chooseToUse", "chooseToRespond"],
			filter(event, player) {
				if (event.type === "wuxie") {
					return false;
				}
				const nh = player.countCards("h");
				if (
					!game.hasPlayer(function (current) {
						return current !== player && current.countCards("h") < nh;
					})
				) {
					return false;
				}
				for (const i of lib.inpile) {
					if (get.type(i) !== "basic") {
						continue;
					}
					const card = { name: i, isCard: true };
					if (event.filterCard(card, player, event)) {
						return true;
					}
					if (i === "sha") {
						for (const j of lib.inpile_nature) {
							card.nature = j;
							if (event.filterCard(card, player, event)) {
								return true;
							}
						}
					}
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					const list = [];
					for (const i of lib.inpile) {
						if (get.type(i) !== "basic") {
							continue;
						}
						const card = { name: i, isCard: true };
						if (event.filterCard(card, player, event)) {
							list.push(["基本", "", i]);
						}
						if (i === "sha") {
							for (const j of lib.inpile_nature) {
								card.nature = j;
								if (event.filterCard(card, player, event)) {
									list.push(["基本", "", i, j]);
								}
							}
						}
					}
					return ui.create.dialog("振赡", [list, "vcard"], "hidden");
				},
				check(button) {
					const player = _status.event.player;
					const card = { name: button.link[2], nature: button.link[3] };
					if (card.name === "jiu") {
						return 0;
					}
					if (
						game.hasPlayer(function (current) {
							return get.effect(current, card, player, player) > 0;
						})
					) {
						if (card.name === "sha") {
							const eff = player.getUseValue(card);
							if (eff > 0) {
								return 2.9 + eff / 10;
							}
							return 0;
						} else if (card.name === "tao" || card.name === "shan") {
							return 4;
						}
					}
					return 0;
				},
				backup(links, player) {
					return {
						filterCard: () => false,
						viewAs: {
							name: links[0][2],
							nature: links[0][3],
							isCard: true,
						},
						selectCard: -1,
						log: false,
						async precontent(event, trigger, player) {
							const result = await player
								.chooseTarget({
									prompt: "赈赡：选择一名手牌数小于你的角色交换手牌",
									filterTarget(card, player, target) {
										return target !== player && target.countCards("h") < player.countCards("h");
									},
									forced: true,
									ai(target) {
										return get.attitude(get.player(), target) * Math.sqrt(target.countCards("h") + 1);
									},
								})
								.forResult();
							if (result?.bool) {
								player.logSkill("old_zhenshan", result.targets);
								await player.swapHandcards(result.targets[0]);
							} else {
								event.result.cancel = true;
							}
							await game.delayx();
						},
					};
				},
				prompt(links, player) {
					return "选择" + get.translation(links[0][3] || "") + "【" + get.translation(links[0][2]) + "】的目标";
				},
			},
			ai: {
				order() {
					const player = _status.event.player;
					const event = _status.event;
					const nh = player.countCards("h");
					if (
						game.hasPlayer(function (current) {
							return get.attitude(player, current) > 0 && current.countCards("h") < nh;
						})
					) {
						if (event.type === "dying") {
							if (event.filterCard({ name: "tao" }, player, event)) {
								return 0.5;
							}
						} else {
							if (event.filterCard({ name: "tao" }, player, event) || event.filterCard({ name: "shan" }, player, event)) {
								return 4;
							}
							if (event.filterCard({ name: "sha" }, player, event)) {
								return 2.9;
							}
						}
					}
					return 0;
				},
				save: true,
				respondSha: true,
				respondShan: true,
				skillTagFilter(player, tag, arg) {
					const nh = player.countCards("h");
					return game.hasPlayer(function (current) {
						return current !== player && current.countCards("h") < nh;
					});
				},
				result: {
					player(player) {
						if (_status.event.type === "dying") {
							return get.attitude(player, _status.event.dying);
						}
						return 1;
					},
				},
			},
		},

		//TW鲍信
		old_twmutao: {
			audio: "twmutao",
			enable: "phaseUse",
			filterTarget(card, player, target) {
				return target.countCards("h");
			},
			usable: 1,
			async content(event, trigger, player) {
				let source = event.target;
				let cards = source.getCards("h", { name: "sha" });
				if (!cards.length) {
					game.log("但", source, "没有", "#y杀", "！");
					return;
				}
				let togive = source.getNext();
				let gained;
				while (true) {
					let card = source.getCards("h", { name: "sha" }).randomGet();
					if (togive == gained) break;
					if (togive.isIn()) {
						await source.give(card, togive);
						gained = togive;
					}
					let num = togive == source ? 1 : 0;
					if (source.countCards("h", { name: "sha" }) > num) togive = togive.getNext();
					else break;
				}
				source.line(togive);
				let num = togive.countCards("h", { name: "sha" });
				if (num) await togive.damage(Math.min(3, num), source);
			},
			ai: {
				order: 10,
				result: {
					player(player, target) {
						var numx = target.countCards("h", { name: "sha" }),
							targetx = target,
							map = {};
						for (var i = 0; i < numx; i++) {
							targetx = targetx.getNext();
							map[targetx.playerid] ??= 0;
							map[targetx.playerid]++;
						}
						var att = get.damageEffect(targetx, player, player);
						return att * numx * Math.min(3, targetx.countCards("h", { name: "sha" }) + map[targetx.playerid]);
					},
				},
			},
		},
		old_twyimou: {
			audio: "twyimou",
			trigger: {
				global: "damageEnd",
			},
			filter(event, player) {
				return event.player.isIn() && get.distance(event.player, player) <= 1;
			},
			logTarget: "player",
			check(event, player) {
				return get.attitude(player, event.player) > 0;
			},
			async content(event, trigger, player) {
				const target = trigger.player,
					name = get.translation(target);
				if (trigger.player != player) {
					player.addExpose(0.3);
				}
				let choiceList = [`令${name}获得牌堆里的一张【杀】`, `令${name}将一张手牌交给另一名角色，然后${name}摸两张牌`, `背水！${target != player ? "将所有手牌交给" + name + "，然后" : ""}依次执行以上所有选项`];
				let list = ["选项一"];
				if (target.countCards("h") && game.hasPlayer(t => t !== target)) {
					list.push("选项二");
				} else {
					choiceList[1] = '<span style="opacity:0.5">' + choiceList[1] + "</span>";
				}
				if (player.countCards("h") && player !== target) {
					list.push("背水！");
				} else {
					choiceList[2] = '<span style="opacity:0.5">' + choiceList[2] + "</span>";
				}
				const { control } = await player
					.chooseControl(list)
					.set("prompt", "毅谋：请选择一项")
					.set("choiceList", choiceList)
					.set("ai", function () {
						var evt = _status.event.getTrigger(),
							list = _status.event.list;
						var player = _status.event.player;
						var target = evt.player;
						if ((target.hp >= target.countCards("h") + 2 || target == player) && list.includes("背水！")) {
							return "背水！";
						}
						if (target.countCards("h") && list.includes("选项二")) {
							return "选项二";
						}
						return "选项一";
					})
					.set("list", list)
					.forResult();
				if (control != "选项二") {
					let card = get.cardPile2(function (card) {
						return card.name == "sha";
					});
					if (card) {
						await target.gain(card, "gain2");
					} else {
						game.log("但牌堆里已经没有", "#y杀", "了！");
					}
				}
				if (control != "选项一") {
					if (target.countCards("h") && game.hasPlayer(t => t !== target)) {
						const result = await target
							.chooseCardTarget({
								prompt: "将一张手牌交给另一名角色并摸两张牌",
								filterCard: true,
								forced: true,
								filterTarget: lib.filter.notMe,
								ai1(card) {
									return 1 / Math.max(0.1, get.value(card));
								},
								ai2(target) {
									var player = _status.event.player,
										att = get.attitude(player, target);
									if (target.hasSkillTag("nogain")) {
										att /= 9;
									}
									return 4 + att;
								},
							})
							.forResult();
						if (result?.bool && result?.cards?.length && result?.targets?.length) {
							const targetx = result.targets[0];
							target.line(targetx);
							await target.give(result.cards, targetx);
							await target.draw(2);
						}
					}
				}
				if (control == "背水！" && player != target && player.countCards("h")) {
					await player.give(player.getCards("h"), target);
				}
			},
			ai: {
				threaten: 2.5,
			},
		},

		//TW张曼成
		old_twbudao: {
			audio: "twbudao",
			trigger: { player: "phaseZhunbeiBegin" },
			derivation: ["twzhouhu", "twharvestinori", "twzuhuo", "twzhouzu", "twhuangjin", "twguimen", "twdidao"],
			limited: true,
			skillAnimation: true,
			animationColor: "metal",
			check(event, player) {
				return !player.hasUnknown() || !player.hasFriend();
			},
			skillValue: {
				twzhouhu: target => (Math.random() < 0.6 ? 0.1 : 1),
				twzuhuo: (target, player) => (get.damageEffect(target, player, player) > 0 ? 0.1 : 1),
				twharvestinori: target => 0.9 + Math.random() / 5,
				twhuangjin: target => Math.random() / 5,
				twguimen: target => Math.sqrt(Math.min(3, target.countCards("he", { suit: "spade" }))) * 0.09,
				twzhouzu: target => {
					const rand = Math.random();
					if (rand < 0.8) {
						return 1 - Math.sqrt(0.8 - rand);
					}
					return 1;
				},
				twdidao: (target, player) => {
					if ([target, player].some(current => current.getSkills().some(skill => Boolean(get.info(skill)?.ai?.rejudge)))) {
						return 0.05;
					}
					return 0.85 + Math.random() / 5;
				},
			},
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.loseMaxHp();
				await player.recover();
				const skills = lib.skill.old_twbudao.derivation.slice();
				const map = lib.skill.old_twbudao.skillValue;
				const bestTarget = game.filterPlayer().sort((a, b) => get.attitude(player, b) - get.attitude(player, a))[0];
				const aiTarget = player.identity === "nei" || get.attitude(player, bestTarget) < 6 ? player : bestTarget;
				const choiceList = skills.map(skill => `<div class="skill">【${get.translation(lib.translate[`${skill}_ab`] || get.translation(skill).slice(0, 2))}】</div><div>${get.skillInfoTranslation(skill, player, false)}</div>`);
				const choice = [...skills].sort((a, b) => (map[b](aiTarget, player) || 0.5) - (map[a](aiTarget, player) || 0.5))[0];
				const controlResult = await player
					.chooseControl({
						controls: skills,
						choiceList,
						prompt: "布道：选择获得一个技能",
						ai: () => _status.event.choice,
						choice,
					})
					.set("displayIndex", false)
					.forResult();
				const skill = controlResult.control;
				await player.addSkills(skill);
				const targetResult = await player
					.chooseTarget({
						prompt: `是否令一名其他角色也获得【${get.translation(skill)}】？`,
						filterTarget: lib.filter.notMe,
						ai: target => {
							const player = _status.event.player;
							if (player.identity === "nei") {
								return 0;
							}
							return get.attitude(player, target);
						},
					})
					.forResult();
				if (!targetResult.bool) {
					return;
				}
				const target = targetResult.targets[0];
				player.line(target, "green");
				const addSkillEvent = target.addSkills(skill);
				let cards = target.getCards("he");
				await addSkillEvent;
				if (!cards.length) {
					return;
				}
				if (cards.length > 1) {
					const cardResult = await target
						.chooseCard({
							position: "he",
							forced: true,
							prompt: `交给${get.translation(player)}一张牌作为学费`,
						})
						.forResult();
					if (!cardResult.bool) {
						return;
					}
					cards = cardResult.cards;
				}
				await target.give(cards, player);
			},
		},

		//牛辅董翓
		old_twjuntun: {
			audio: "twjuntun",
			trigger: {
				global: ["phaseBefore", "dieAfter"],
				player: "enterGame",
			},
			init(player) {
				lib.skill.baonvezhi.change(player, 0);
			},
			derivation: ["old_twxiongjun", "baonvezhi_faq"],
			group: "old_twjuntun_extra",
			filter(event, player) {
				return (
					(event.name !== "phase" || game.phaseNumber === 0) &&
					game.hasPlayer(current => {
						return !current.hasSkill("old_twxiongjun");
					})
				);
			},
			async cost(event, trigger, player) {
				event.result = await player
					.chooseTarget({
						prompt: get.prompt(event.skill),
						prompt2: "令一名角色获得〖凶军〗",
						filterTarget: (_card, _player, target) => !target.hasSkill("old_twxiongjun"),
						ai: target => get.attitude(get.player(), target) - 2,
					})
					.forResult();
			},
			async content(event, trigger, player) {
				const target = event.targets[0];
				await target.addSkills("old_twxiongjun");
				if (target !== player) {
					player.addExpose(0.25);
				}
			},
			subSkill: {
				extra: {
					audio: "twjuntun",
					trigger: { global: "damageSource" },
					forced: true,
					locked: false,
					filter(event, player) {
						return event.source && event.source.hasSkill("old_twxiongjun") && event.source !== player;
					},
					logTarget: "source",
					async content(event, trigger, player) {
						lib.skill.baonvezhi.change(player, trigger.num);
					},
				},
			},
		},
		old_twxiongjun: {
			audio: "twxiongjun",
			init(player) {
				lib.skill.baonvezhi.change(player, 0);
			},
			trigger: { source: "damageSource" },
			forced: true,
			async content(event, trigger, player) {
				const targets = game.filterPlayer(current => current.hasSkill("old_twxiongjun")).sortBySeat();
				player.line(targets, "green");
				await game.asyncDraw(targets);
			},
		},
		old_twxiongxi: {
			audio: "twxiongxi",
			enable: "phaseUse",
			init(player) {
				lib.skill.baonvezhi.change(player, 0);
			},
			filterCard: () => true,
			selectCard() {
				return (lib.skill.baonvezhi.baonvezhi_max || 5) - _status.event.player.countMark("baonvezhi");
			},
			check(card) {
				return 8 - get.value(card);
			},
			position: "he",
			filterTarget(card, player, target) {
				return target !== player && !player.getStorage("old_twxiongxi_used").includes(target);
			},
			async content(event, trigger, player) {
				const { target } = event;
				player.addTempSkill("old_twxiongxi_used", "phaseUseAfter");
				player.markAuto("old_twxiongxi_used", [target]);
				await target.damage();
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
			},
			ai: {
				combo: "old_twjuntun",
				expose: 0.25,
				order: 1,
				result: {
					player(player, target) {
						let num = -ui.selected.cards.length;
						if (player.hasSkill("old_twxiongjun")) {
							num += game.countPlayer(current => {
								if (current.hasSkill("old_twxiongjun")) {
									return get.sgnAttitude(player, current);
								}
							});
						}
						return num * get.effect(player, { name: "draw" }, player, player);
					},
					target(player, target) {
						return get.damageEffect(target, player, target);
					},
				},
			},
		},

		//赵娥
		old_twyanshi: {
			audio: "twyanshi",
			trigger: { global: "phaseBefore", player: "enterGame" },
			forced: true,
			locked: false,
			direct: true,
			intro: {
				content: "players",
			},
			filter(event, player) {
				return game.hasPlayer(current => current !== player) && (event.name !== "phase" || game.phaseNumber === 0);
			},
			group: ["old_twyanshi_hurt", "old_twyanshi_damage"],
			mod: {
				targetInRange(card, player, target) {
					if (target.hasMark("old_twyanshi_mark")) {
						return true;
					}
				},
			},
			//forced 会整段跳过 cost（content.ts:4126-4128），选目标只能写进 content；
			//direct 用来关掉引擎那条不带目标的自动战报，改由 content 手动 logSkill
			async content(event, trigger, player) {
				const result = await player
					.chooseTarget("言誓：选择一名其他角色", lib.filter.notMe, true)
					.set("ai", target => get.attitude(get.player(), target))
					.forResult();
				if (!result?.bool || !result.targets?.length) {
					return;
				}
				const target = result.targets[0];
				player.logSkill("old_twyanshi", target);
				//描述是「一名」：换人上场的 enterGame 再触发时覆盖前一个，不是累加
				player.setStorage("old_twyanshi", [target], true);
			},
			onremove(player, skill) {
				//失去言誓时把已经发出去的“誓”一并收回，别留孤儿标记
				for (const current of game.players.concat(game.dead)) {
					if (current.hasMark("old_twyanshi_mark")) {
						current.clearMark("old_twyanshi_mark");
					}
				}
				player.storage[skill] = [];
			},
			subSkill: {
				hurt: {
					audio: "twyanshi",
					trigger: { global: "damageEnd" },
					forced: true,
					locked: false,
					filter(event, player) {
						if (!event.source || !event.source.isIn()) {
							return false;
						}
						const yanshi = player.getStorage("old_twyanshi");
						if (event.source === player || yanshi.includes(event.source)) {
							return false;
						}
						return event.player === player || yanshi.includes(event.player);
					},
					async content(event, trigger, player) {
						await player.draw();
						trigger.source.addMark("old_twyanshi_mark", 1);
					},
				},
				damage: {
					audio: "twyanshi",
					trigger: { source: ["damageBegin3", "damageSource"] },
					forced: true,
					locked: false,
					filter(event, player) {
						return event.player.hasMark("old_twyanshi_mark");
					},
					async content(event, trigger, player) {
						if (event.triggername === "damageBegin3") {
							trigger.num++;
						} else {
							await player.draw(trigger.num);
							trigger.player.removeMark("old_twyanshi_mark", 1);
						}
					},
				},
				mark: {
					marktext: "誓",
					intro: {
						name: "誓",
						name2: "誓",
						content: "mark",
					},
				},
			},
		},
		old_twrenchou: {
			audio: "twrenchou",
			trigger: { global: "die" },
			forced: true,
			forceDie: true,
			line: false,
			skillAnimation: true,
			animationColor: "water",
			global: "old_twrenchou_ai",
			filter(event, player) {
				if (!event.source || !event.source.isIn()) {
					return false;
				}
				const yanshi = player.getStorage("old_twyanshi");
				if (event.player === player) {
					return yanshi.some(i => i.isIn() && i.hp > 0);
				}
				return yanshi.includes(event.player) && player.isIn() && player.hp > 0;
			},
			logTarget: "source",
			async content(event, trigger, player) {
				//「另一名角色A」按单数处理：只取一名存活的言誓角色反伤，不连段
				const avenger = trigger.player === player ? player.getStorage("old_twyanshi").find(i => i.isIn() && i.hp > 0) : player;
				if (!avenger || !trigger.source.isIn()) {
					return;
				}
				avenger.line(trigger.source, "fire");
				await trigger.source.damage(avenger, avenger.hp);
			},
			ai: {
				combo: "old_twyanshi",
			},
			subSkill: {
				ai: {
					ai: {
						effect: {
							target(card, player, target) {
								if (!get.tag(card, "damage")) {
									return;
								}
								if (target.hp > 1) {
									return;
								}
								let num = 0;
								game.filterPlayer(current => {
									if (current.getStorage("old_twyanshi").some(i => target === i)) {
										num += current.hp;
									}
								});
								for (const targetx of target.getStorage("old_twyanshi").filter(i => i.isIn())) {
									num += targetx.hp;
								}
								if (num >= player.hp) {
									return 0;
								}
								if (num > 0) {
									return [1, 0, 0, 0.5 - 1.5 * num];
								}
							},
						},
					},
				},
			},
		},

		//侠关羽
		old_twzhongyi: {
			mod: {
				targetInRange(card) {
					if (card.name == "sha") return true;
				},
			},
			audio: "twzhongyi",
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				if (event.card.name != "sha") return false;
				return player.getHistory("sourceDamage", evt => evt.card && evt.card == event.card).length;
			},
			forced: true,
			async content(event, trigger, player) {
				const num = player.getHistory("sourceDamage", evt => evt.card && evt.card == trigger.card).reduce((sum, evt) => sum + evt.num, 0);
				const num2 = 1 + player.getAllHistory("custom", evt => evt.old_twzhongyi).length;
				let choice = ["摸牌"],
					choiceList = ["摸" + get.cnNumber(num) + "张牌"];
				if (player.isDamaged()) {
					choice.addArray(["回血", "背水！"]);
					choiceList.addArray(["回复" + num + "点体力", "失去" + num2 + "点体力，依次执行以上所有项"]);
				}
				const { control } = await player
					.chooseControl(choice)
					.set("prompt", "忠义：请选择一项")
					.set("choiceList", choiceList)
					.set("ai", () => {
						const player = get.event().player;
						const num = get.event().num,
							num2 = get.event().num2;
						if (player.isHealthy()) return "摸牌";
						return player.hp + player.countCards("hs", card => player.canSaveCard(card, player)) - num2 > 0 && num > num2 ? "背水！" : "回血";
					})
					.set("num", num)
					.set("num2", num2)
					.forResult();
				if (control != "cancel2") {
					if (control == "背水！") {
						await player.loseHp(num2);
						player.getHistory("custom").push({ old_twzhongyi: true });
					}
					if (control != "回血") await player.draw(num);
					if (control != "摸牌") await player.recover(num);
				}
			},
		},

		//幻诸葛亮
		old_twhunyou: {
			audio: "twhunyou",
			unique: true,
			limited: true,
			enable: "chooseToUse",
			filter(event, player) {
				return event.type == "dying" && event.dying == player;
			},
			skillAnimation: true,
			animationColor: "orange",
			async content(event, trigger, player) {
				player.awakenSkill(event.name);
				await player.recoverTo(1);
				player.addTempSkill(event.name + "_buff");
				if (!_status.currentPhase) return;
				player.when({ global: "phaseAfter" }).step(async (event, trigger, player) => {
					player.insertPhase();
					const num = Math.min(7, player.getStorage("twbeiding").length);
					if (num > 0) await player.draw(num);
					player.storage.isInHuan = true;
					player.changeSkin({ characterName: "old_huan_zhugeliang" }, "huan_zhugeliang_shadow");
					player.changeSkills(get.info("old_twhunyou").derivation, ["old_twhunyou"]);
				});
			},
			derivation: ["twhuanji", "old_twchanggui"],
			subSkill: {
				buff: {
					trigger: {
						player: ["damageBefore", "loseHpBefore"],
					},
					forced: true,
					charlotte: true,
					async content(event, trigger, player) {
						trigger.cancel();
						game.log(player, "防止此次了" + (trigger.name == "damage" ? "伤害" : "失去体力"));
					},
					ai: {
						nofire: true,
						nothunder: true,
						nodamage: true,
						effect: {
							target(card, player, target, current) {
								if (get.tag(card, "damage")) return "zeroplayertarget";
							},
						},
					},
					mark: true,
					intro: {
						content: "我是无敌的",
					},
				},
			},
			ai: {
				order: 1,
				save: true,
				skillTagFilter(player, tag, target) {
					if (player != target || player.storage.old_twhunyou) return false;
				},
				result: {
					player: 1,
				},
			},
		},
		old_twchanggui: {
			audio: "twchanggui",
			trigger: {
				player: "phaseJieshuBegin",
			},
			filter(event, player) {
				return player.isMinHp() && player.maxHp != player.getHp();
			},
			forced: true,
			async content(event, trigger, player) {
				const num = player.maxHp - player.getHp();
				await player[num > 0 ? "loseMaxHp" : "gainMaxHp"](Math.abs(num));
				delete player.storage.isInHuan;
				player.changeSkin({ characterName: "old_huan_zhugeliang" }, "huan_zhugeliang");
				await player.changeSkills(["old_twhunyou"], get.info("old_twhunyou").derivation);
			},
			derivation: ["old_twhunyou"],
		},

		//幻魏延
		old_twpiankuang: {
			audio: "twpiankuang",
			getNum: (event, player) => Math.min(3, player.getHistory("sourceDamage", evt => evt.card && evt.card.name == event.card.name && evt.card != event.card).length),
			trigger: {
				source: "damageBegin1",
			},
			filter(event, player) {
				return event.card && event.getParent().type == "card" && get.info("old_twpiankuang").getNum(event, player) > 0;
			},
			forced: true,
			async content(event, trigger, player) {
				trigger.num += get.info("old_twpiankuang").getNum(trigger, player);
			},
		},

		//幻诸葛果
		old_rexianyuan: {
			audio: "twxianyuan",
			trigger: { global: "phaseUseBegin" },
			filter(event, player) {
				return event.player.hasMark("old_rexianyuan");
			},
			forced: true,
			locked: false,
			logTarget: "player",
			async content(event, trigger, player) {
				const target = trigger.player,
					str = get.translation(target);
				const num = target.countMark("old_rexianyuan");
				let choice;
				if (!target.countCards("h")) {
					choice = 1;
				} else {
					choice = (
						await player
							.chooseControl()
							.set("choiceList", ["观看" + str + "的手牌并将其中至多" + get.cnNumber(num) + "张牌置于牌堆顶", "令" + str + "摸" + get.cnNumber(num) + "张牌"])
							.set("ai", () => (get.attitude(get.player(), get.event().getTrigger().player) > 0 ? 1 : 0))
							.forResult()
					).index;
				}
				if (typeof choice != "number") {
					return;
				}
				if (choice == 0) {
					const result = await player.choosePlayerCard(target, "h", "visible", [1, num], true, '###仙援###<div class="text center">将其中至多' + get.cnNumber(num) + "张牌置于牌堆顶（先选择的在上）</div>").forResult();
					if (result.bool && result.cards?.length) {
						const cards = result.cards.slice();
						target.$throw(cards.length, 1000);
						await target.lose(cards, ui.cardPile, "insert");
					}
				} else {
					await target.draw(num);
				}
				if (_status.currentPhase !== player) {
					target.clearMark("old_rexianyuan");
				}
			},
			limit: 4,
			intro: { content: "mark" },
			group: ["old_rexianyuan_give", "old_rexianyuan_gain"],
			subSkill: {
				give: {
					audio: "twxianyuan",
					enable: "phaseUse",
					filter(event, player) {
						return player.hasMark("old_rexianyuan") && game.hasPlayer(i => lib.skill.old_rexianyuan.subSkill.give.filterTarget(null, player, i));
					},
					filterTarget(card, player, target) {
						return target != player && target.countMark("old_rexianyuan") < lib.skill.old_rexianyuan.limit;
					},
					prompt: "将“仙援”标记分配给其他角色",
					async content(event, trigger, player) {
						const target = event.target;
						const gives = Array.from({
							length: player.countMark("old_rexianyuan"),
						}).map((_, i) => get.cnNumber(i + 1) + "枚");
						let give;
						if (gives.length == 1) {
							give = 0;
						} else {
							give = (
								await player
									.chooseControl(gives)
									.set("ai", () => 0)
									.set("prompt", "仙援：将任意枚“仙援”标记分配给" + get.translation(target))
									.forResult()
							).index;
						}
						if (typeof give != "number") {
							return;
						}
						give++;
						player.removeMark("old_rexianyuan", give);
						target.addMark("old_rexianyuan", give);
					},
					ai: {
						order: 1,
						result: {
							player: 1,
							target(player, target) {
								const sgn = get.sgn(get.attitude(player, target));
								return sgn == 0 ? 0.5 : sgn * (2 - sgn);
							},
						},
					},
				},
				gain: {
					audio: "twxianyuan",
					trigger: { global: "roundStart" },
					filter(event, player) {
						return player.countMark("old_rexianyuan") < lib.skill.old_rexianyuan.limit;
					},
					forced: true,
					locked: false,
					content() {
						player.addMark("old_rexianyuan", Math.min(4, lib.skill.old_rexianyuan.limit - player.countMark("old_rexianyuan")));
					},
				},
			},
		},

		//幻曹昂
		old_twchihui: {
			audio: "twchihui",
			audioname: ["huan_caoang_shadow"],
			trigger: { global: "phaseBegin" },
			filter(event, player) {
				return event.player != player && player.hasEnabledSlot();
			},
			async cost(event, trigger, player) {
				const { player: target } = trigger,
					equips = Array.from({ length: 5 })
						.map((_, i) => [i + 1, get.translation(`equip${i + 1}`)])
						.filter(i => player.hasEnabledSlot(`equip${i[0]}`));
				const { bool, links } = await player
					.chooseButton(2, [
						"炽灰：请选择你要废除的装备栏和相应操作",
						'<div class="text center">即将废除的装备栏</div>',
						[equips, "tdnodes"],
						`<div class="text center">对${get.translation(target)}执行的操作</div>`,
						[
							[
								["discard", `弃置其牌`],
								["equip", `置入装备牌`],
							],
							"tdnodes",
						],
					])
					.set("filterButton", button => {
						const { link } = button,
							{ player, target } = get.event();
						if (Boolean(ui.selected.buttons.length) == (typeof link == "number")) return false;
						if (ui.selected.buttons.length) {
							return link == "equip" || target.countDiscardableCards(player, "hej");
						}
						return true;
					})
					.set("ai", button => {
						const { link } = button,
							{ player, target, list } = get.event();
						let att = get.attitude(player, target);
						if (att < 0) {
							att = -Math.sqrt(-att);
						} else {
							att = Math.sqrt(att);
						}
						const eff = att * lib.card.guohe.ai.result.target(player, target);
						if (!ui.selected.buttons.length) {
							const bool = player.hasSkill("old_twfuxi");
							const getVal = num => {
								const card = player.getEquip(`equip${num}`);
								if (card) {
									const val = get.value(card);
									if (val > 0) return 0;
									return 5 - val;
								}
								switch (num) {
									case "3":
										return 4.5;
									case "4":
										return 4.4;
									case "5":
										return 4.3;
									case "2":
										return (3 - player.hp) * 1.5;
									case "1": {
										if (game.hasPlayer(current => (get.realAttitude || get.attitude)(player, current) < 0 && get.distance(player, current) > 1) && !bool) return 0;
										return bool ? 4.9 : 3.2;
									}
								}
							};
							list.sort((a, b) => getVal(b) - getVal(a));
							if (link == list[0]) return 1;
							return 0;
						}
						if (link == "discard" && eff < 0) return 0;
						if ((att < 0 || target.isMaxEquip()) && link == "equip") return 0;
						return 1;
					})
					.set("target", target)
					.set(
						"list",
						equips.map(i => i[0])
					)
					.forResult();
				event.result = {
					bool: bool,
					cost_data: links,
				};
			},
			logTarget: "player",
			async content(event, trigger, player) {
				const { player: target } = trigger,
					{ cost_data: links } = event;
				await player.disableEquip(`equip${links[0]}`);
				if (links[1] == "discard") {
					if (target.countDiscardableCards(player, "hej")) await player.discardPlayerCard(target, "hej", true);
				} else {
					const equip = get.cardPile2(card => get.subtype(card) == `equip${links[0]}`);
					if (equip) {
						await target.equip(equip);
						await game.delayx();
					}
				}
				await player.loseHp();
				const num = player.getDamagedHp();
				if (num) await player.draw(num);
			},
		},
		old_twfuxi: {
			audio: "twfuxi",
			persevereSkill: true,
			trigger: { player: ["dying", "disableEquipAfter"] },
			filter(event, player) {
				return event.name == "dying" || !player.hasEnabledSlot();
			},
			async cost(event, trigger, player) {
				const { bool, links } = await player
					.chooseButton([
						get.prompt(event.name.slice(0, -5)),
						[
							[
								["phase", "当前回合结束后执行一个额外的回合"],
								["old_twchihui", `保留〖炽灰〗直到下次退幻`],
								["draw", `摸牌至体力上限`],
								["enable", `恢复所有装备栏`],
							],
							"textbutton",
						],
					])
					.set("filterButton", button => {
						const { link } = button,
							player = get.player();
						if (link == "draw" && player.countCards("h") >= player.maxHp) return false;
						if (link == "enable" && player.hasEnabledSlot()) return false;
						return true;
					})
					.set("ai", button => {
						const { link } = button,
							player = get.player();
						const num = player.getAllHistory("useSkill", evt => evt.skill == "old_twfuxi")?.lastItem?.old_twfuxi_num;
						if (num == 2 && player.maxHp <= 2 && ui.selected.buttons.length) return 0;
						if (link == "enable") return 5;
						if (link == "draw") return 5 - player.countCards("h");
						if (link == "phase") return Math.max(4, player.countCards("h"));
						return 1;
					})
					.set("selectButton", [1, 2])
					.forResult();
				event.result = {
					bool: bool,
					cost_data: links,
				};
			},
			async content(event, trigger, player) {
				const { cost_data: choices } = event,
					num = choices.length,
					history = player.getAllHistory("useSkill", evt => evt.skill == event.name);
				const skills = ["old_twchihui", "old_twfuxi"];
				if (history.length) {
					history[history.length - 1][event.name + "_num"] = num;
				}
				if (choices.includes("phase")) {
					game.log(player, "选择了", "#y选项一");
					player.addTempSkill(event.name + "_mark");
					player.insertPhase();
				}
				if (choices.includes("old_twchihui")) {
					game.log(player, "选择了", "#y选项二");
					skills.remove("old_twchihui");
				}
				if (choices.includes("draw")) {
					game.log(player, "选择了", "#y选项三");
					await player.drawTo(Math.min(player.maxHp, 5));
				}
				if (choices.includes("enable")) {
					game.log(player, "选择了", "#y选项四");
					const list = Array.from({ length: 5 })
						.map((_, i) => `equip${i + 1}`)
						.filter(i => player.hasDisabledSlot(i));
					await player.enableEquip(list);
				}
				await player.recoverTo(player.maxHp);
				player.changeSkin({ characterName: "old_huan_caoang" }, "huan_caoang_shadow");
				await player.changeSkills(["old_twhuangzhu", "old_twliyuan", "old_twjifa"], skills);
			},
			derivation: ["old_twhuangzhu", "old_twliyuan", "old_twjifa"],
			subSkill: {
				mark: {
					charlotte: true,
					mark: true,
					intro: {
						content: "本回合结束后执行一个额外回合",
					},
				},
			},
		},
		old_twhuangzhu: {
			audio: "twhuangzhu",
			audioname: ["huan_caoang"],
			trigger: { player: ["phaseZhunbeiBegin", "phaseUseBegin"] },
			filter(event, player) {
				if (event.name == "phaseZhunbei") {
					return player.hasDisabledSlot();
				}
				return player.getStorage("old_twhuangzhu_effect").length && player.hasDisabledSlot();
			},
			async cost(event, trigger, player) {
				if (trigger.name == "phaseZhunbei") {
					const list = Array.from({ length: 5 })
						.map((_, i) => `equip${i + 1}`)
						.filter(i => player.hasDisabledSlot(i))
						.concat(["cancel2"]);
					const { control } = await player
						.chooseControl(list)
						.set("prompt", "煌烛：选择一个已废除装备栏的类别")
						.set("prompt2", "从牌堆或弃牌堆中随机获得一张对应副类别的装备牌，并记录其牌名")
						.set("ai", () => {
							return get
								.event()
								.controls.filter(i => i !== "cancel2")
								.randomGet();
						})
						.forResult();
					event.result = {
						bool: control != "cancel2",
						cost_data: control,
					};
				} else {
					const storage = player.getStorage("old_twhuangzhu_effect");
					const st2 = player
						.getStorage("old_twhuangzhu_equip")
						.slice()
						.map(equip => equip[2]);
					let virtualList = {};
					let disabled = [1, 2, 3, 4, 5].filter(num => player.countDisabledSlot(num)).map(num => "equip" + num);
					for (let i of disabled) virtualList[i] = [];
					console.log(disabled);
					if (st2?.length) {
						for (let i of st2) {
							if (disabled.includes(get.subtype(i))) {
								virtualList[get.subtype(i)].add(i);
							}
						}
					}
					let chooseList = [];
					chooseList.push('###煌烛###<div class="text center">为至多两个已废除的装备栏选择或替换牌名</div>');
					for (let i of disabled) {
						let str = get.translation(i) + "栏：";
						if (virtualList[i]?.length) {
							str += "已视为装备" + get.translation(virtualList[i]);
						} else {
							str += "未视为装备任何牌";
						}
						chooseList.push(str);
						let equips = storage.slice().filter(name => get.subtypes(name).includes(i));
						let list = [equips, "vcard"];
						if (equips.length) {
							chooseList.push(list);
						}
					}
					console.log(chooseList);
					const { bool, links } = await player
						.chooseButton(chooseList, [1, 2])
						.set("filterButton", button => {
							let st2 = get.event().st2;
							if (st2.includes(button.link[2])) {
								return false;
							}
							if (ui.selected.buttons.length) {
								if (get.subtype(ui.selected.buttons[0].link[2]) == get.subtype(button.link[2])) {
									return false;
								}
							}
							return true;
						})
						.set("st2", st2)
						.set("ai", button => get.equipValue({ name: button.link[2] }, get.player()))
						.forResult();
					event.result = {
						bool: bool,
						cost_data: links,
					};
				}
			},
			async content(event, trigger, player) {
				const { cost_data } = event;
				if (trigger.name == "phaseZhunbei") {
					const equip = get.cardPile(card => get.subtype(card) == cost_data);
					if (equip) {
						await player.gain(equip, "gain2");
						await game.delayx();
						player.addSkill(event.name + "_effect");
						player.markAuto(event.name + "_effect", [get.name(equip)]);
					}
				} else {
					const equip = event.name + "_equip";
					const subtypes = cost_data.map(name => get.subtypes(name[2])).flat();
					player.unmarkAuto(
						equip,
						player.getStorage(equip).filter(name => subtypes.some(t => get.subtypes(name[2]).includes(t)))
					);
					player.addSkill(equip);
					player.markAuto(equip, cost_data);
					player.addAdditionalSkill(
						equip,
						player
							.getStorage(equip)
							.map(name => lib.card[name[2]]?.skills || [])
							.flat()
					);
					player.addExtraEquip(
						equip,
						player.getStorage(equip).map(name => name[2]),
						true
					);
				}
			},
			subSkill: {
				effect: {
					charlotte: true,
					onremove: true,
					intro: { content: "已记录牌名：$" },
				},
				equip: {
					charlotte: true,
					mod: {
						globalFrom(from, to, distance) {
							return distance + from.getStorage("old_twhuangzhu_equip").reduce((sum, name) => sum + (lib.card[name[2]]?.distance?.globalFrom || 0), 0);
						},
						globalTo(from, to, distance) {
							return distance + to.getStorage("old_twhuangzhu_equip").reduce((sum, name) => sum + (lib.card[name[2]]?.distance?.globalTo || 0), 0);
						},
						attackRange(from, distance) {
							return distance - from.getStorage("old_twhuangzhu_equip").reduce((sum, name) => sum + (lib.card[name[2]]?.distance?.attackFrom || 0), 0);
						},
						attackTo(from, to, distance) {
							return distance + to.getStorage("old_twhuangzhu_equip").reduce((sum, name) => sum + (lib.card[name[2]]?.distance?.attackTo || 0), 0);
						},
					},
					onremove(player, skill) {
						player.removeAdditionalSkill(skill);
					},
					intro: {
						markcount: "expansion",
						mark(dialog, storage = []) {
							if (!storage.length) return "当前未视为装备任意牌";
							dialog.addText("当前视为装备");
							dialog.addSmall([storage, "vcard"]);
						},
					},
					trigger: { player: "enableEquipEnd" },
					filter(event, player) {
						if (!event.slots?.length) return false;
						return player.getStorage("old_twhuangzhu_equip").some(name => event.slots.some(t => get.subtypes(name[2]).includes(t)));
					},
					forced: true,
					popup: false,
					content() {
						player.removeExtraEquip(event.name);
						player.unmarkAuto(
							event.name,
							player.getStorage(event.name).filter(name => trigger.slots.some(t => get.subtypes(name[2]).includes(t)))
						);
						if (!player.getStorage(event.name).length) {
							player.removeSkill(event.name);
						} else {
							player.addAdditionalSkill(
								event.name,
								player
									.getStorage(equip)
									.map(name => lib.card[name[2]]?.skills || [])
									.flat()
							);
						}
					},
				},
			},
		},
		old_twliyuan: {
			audio: "twliyuan",
			audioname: ["huan_caoang"],
			mod: {
				targetInRange(card) {
					if (card.storage?.old_twliyuan) return true;
				},
				cardUsable(card, player, num) {
					if (card.storage?.old_twliyuan) return Infinity;
				},
			},
			enable: ["chooseToUse", "chooseToRespond"],
			filterCard(card, player) {
				return get.subtypes(card).some(i => player.hasDisabledSlot(i));
			},
			locked: false,
			viewAs: {
				name: "sha",
				storage: {
					old_twliyuan: true,
				},
			},
			filter(event, player) {
				return player.countCards("hes", card => get.subtypes(card).some(i => player.hasDisabledSlot(i)));
			},
			position: "hes",
			precontent() {
				event.getParent().addCount = false;
			},
			prompt: "将一张与你已废除的装备栏对应副类别的装备牌当【杀】使用或打出",
			check(card) {
				const val = get.value(card);
				if (_status.event.name == "chooseToRespond") return 1 / Math.max(0.1, val);
				return 6 - val;
			},
			group: "old_twliyuan_effect",
			subSkill: {
				effect: {
					audio: "twliyuan",
					audioname: ["huan_caoang_shadow"],
					trigger: { player: ["useCard", "respond"] },
					filter: evt => evt.skill == "old_twliyuan",
					forced: true,
					popup: false,
					content() {
						player.draw(2);
					},
				},
			},
		},
		old_twjifa: {
			audio: "twjifa",
			trigger: { player: "dying" },
			forced: true,
			async content(event, trigger, player) {
				const num = player.getAllHistory("useSkill", evt => evt.skill == "old_twfuxi")?.lastItem?.old_twfuxi_num;
				if (num > 0) await player.loseMaxHp(num);
				const { control } = await player
					.chooseControl(["old_twhuangzhu", "old_twliyuan"])
					.set("prompt", "选择保留的技能")
					.set("ai", () => {
						return get.event().controls.randomGet();
					})
					.forResult();
				await player.recoverTo(player.maxHp);
				player.changeSkin({ characterName: "old_huan_caoang" }, "huan_caoang");
				await player.changeSkills(["old_twchihui", "old_twfuxi"], ["old_twhuangzhu", "old_twliyuan", "old_twjifa"].remove(control));
			},
		},

		//TW葛玄
		old_twdanfa: {
			audio: "twdanfa",
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			onremove(player, skill) {
				const cards = player.getExpansions(skill);
				if (cards.length) {
					player.loseToDiscardpile(cards);
				}
			},
			check: () => true,
			trigger: { player: ["useCardAfter", "respondAfter"] },
			filter(event, player) {
				return event.cards?.some(card => get.owner(card) == player || !get.owner(card)) && !player.getExpansions("old_twdanfa").some(card => get.suit(card) == get.suit(event.card));
			},
			async content(event, trigger, player) {
				await player
					.addToExpansion(
						trigger.cards.filter(card => get.owner(card) == player || !get.owner(card)),
						"gain2"
					)
					.set("gaintag", [event.name]);
				await player.draw();
			},
		},
		old_twlingbao: {
			audio: "twlingbao",
			enable: "phaseUse",
			filter(event, player) {
				return (
					player
						.getExpansions("old_twdanfa")
						.map(card => get.suit(card))
						.unique().length > 1
				);
			},
			chooseButton: {
				dialog(event, player) {
					return ui.create.dialog("灵宝", player.getExpansions("old_twdanfa"));
				},
				filter(button) {
					const buttons = ui.selected.buttons;
					if (!buttons.length) {
						return true;
					}
					return get.suit(buttons[0].link) != get.suit(button.link);
				},
				complexSelect: true,
				check(button) {
					const card = button.link;
					const suits = get
						.player()
						.getHistory("lose", evt => {
							return evt.getParent().name == "discard" && evt.getParent(2).skill == "old_twlingbao_backup";
						})
						.map(evt => evt.cards.map(card => get.suit(card)))
						.flat();
					if (!suits.includes(get.suit(card))) {
						return 2;
					}
					return 1;
				},
				select: 2,
				backup(links, player) {
					return {
						audio: "twlingbao",
						filterCard(card) {
							return links.includes(card);
						},
						selectCard: -1,
						position: "x",
						async content(event, trigger, player) {
							const cards = links,
								colors = cards.map(card => get.color(card)).unique();
							await player.draw(2);
							if (colors.length == 1 && colors[0] == "red") {
								const result = await player
									.chooseTarget(`灵宝：令一名角色从牌堆中获得两张基本牌`, true)
									.set("ai", target => get.effect(target, { name: "wuzhong" }, get.player(), get.player()))
									.forResult();
								if (result?.targets?.length) {
									const target = result.targets[0];
									player.line(target);
									const gain = [];
									while (gain.length < 2) {
										const card = get.cardPile(cardx => get.type(cardx) == "basic" && !gain.includes(cardx));
										if (card) {
											gain.push(card);
										} else {
											break;
										}
									}
									if (gain.length) {
										await target.gain(gain, "gain2");
									}
								}
							}
							if (colors.length == 1 && colors[0] == "black" && game.hasPlayer(target => target.countDiscardableCards(player, "hej"))) {
								const result = await player
									.chooseTarget(`灵宝：你弃置一名角色至多两个不同区域的共计至多两张牌`, true, (card, player, target) => {
										return target.countDiscardableCards(player, "hej");
									})
									.set("ai", target => get.effect(target, { name: "guohe_copy" }, get.player(), get.player()))
									.forResult();
								if (result?.targets?.length) {
									const target = result.targets[0];
									player.line(target);
									await player.discardPlayerCard(target, "hej", [1, 2], true);
								}
							}
							if (colors.length > 1) {
								const canDiscard = game.hasPlayer(target => target.countDiscardableCards(target, "hej"));
								const result = await player
									.chooseTarget(`灵宝：你令一名角色摸两张牌` + (canDiscard ? `，另一名角色弃置一张牌` : ``), true, (card, player, target) => {
										if (!ui.selected.targets.length) {
											return true;
										}
										return target.countDiscardableCards(target, "hej");
									})
									.set("selectTarget", canDiscard ? 2 : 1)
									.set("ai", target => {
										const player = get.player();
										if (!ui.selected.targets.length) {
											return get.effect(target, { name: "wuzhong" }, player, player);
										}
										return get.effect(target, { name: "guohe_copy" }, player, player);
									})
									.set("complexTarget", true)
									.set("complexSelect", true)
									.set("targetprompt", ["摸牌", "弃牌"])
									.forResult();
								if (result?.targets?.length) {
									const draw = result.targets[0],
										discard = result.targets[1];
									player.line(result.targets);
									await draw.draw(2);
									if (discard) {
										await discard.chooseToDiscard("he", true);
									}
								}
							}
							const suits = player
								.getHistory("lose", evt => {
									return evt.getParent().name == "discard" && evt.getParent(2).skill == "old_twlingbao_backup";
								})
								.map(evt => evt.cards.map(card => get.suit(card)))
								.flat();
							if (suits.length != suits.unique().length) {
								player.tempBanSkill("old_twlingbao");
							}
						},
					};
				},
			},
			ai: {
				order: 7,
				result: {
					player: 1,
				},
			},
			subSkill: {
				backup: {},
			},
		},

		//TW起皇甫嵩
		old_twjuxia: {
			audio: "jsrgjuxia",
			trigger: {
				player: "phaseZhunbeiBegin",
				target: "useCardToTargeted",
			},
			filter(event, player) {
				if (event.name === "phaseZhunbei") {
					return !player.hasSkill("twguanhuo", null, false, false);
				} else if (player.hasSkill("old_twjuxia_used")) {
					return false;
				}
				return event.player !== player && lib.skill.jsrgjuxia.countSkill(event.player) > lib.skill.jsrgjuxia.countSkill(player);
			},
			logTarget: "player",
			derivation: "twguanhuo",
			prompt2(event, player) {
				if (event.name !== "phaseZhunbei") {
					return `令${get.translation(event.card)}对你无效，然后你摸两张牌`;
				}
				return `获得技能〖观火〗`;
			},
			frequent(event, player) {
				return event.name === "phaseZhunbei";
			},
			check(event, player) {
				return event.name === "phaseZhunbei" || get.effect(player, { name: "draw" }, player, player) * 2 - get.effect(player, event.card, event.player, player) > 0;
			},
			async content(event, trigger, player) {
				if (trigger.name === "phaseZhunbei") {
					await player.addSkills("twguanhuo");
				} else {
					player.addTempSkill("old_twjuxia_used");
					trigger.excluded.add(player);
					game.log(trigger.card, "对", player, "无效");
					await player.draw(2);
				}
			},
			ai: {
				effect: {
					target_use(card, player, target) {
						if (lib.skill.jsrgjuxia.countSkill(target) >= lib.skill.jsrgjuxia.countSkill(player)) {
							return;
						}
						if (card && (card.cards || card.isCard) && !target.hasSkill("old_twjuxia_used")) {
							return [0, 0.5, 0, 0.5];
						}
					},
				},
			},
			subSkill: {
				used: { charlotte: true },
			},
		},

		//海外皇甫嵩
		old_twtaoluan: {
			audio: "sptaoluan",
			trigger: {
				global: "judgeFixing",
			},
			usable: 1,
			filter(event, player) {
				return event.result && player.countDiscardableCards(player, "he", card => get.color(card) == event.result.color) > 0;
			},
			async cost(event, trigger, player) {
				const color = trigger.result.color;
				event.result = await player
					.chooseToDiscard(get.prompt(event.skill), `你可以弃置一张${get.translation(color)}牌以中止此判定并获得${get.translation(trigger.result.card)}。`, "chooseonly", { color: color }, "he")
					.set("ai", card => {
						if (get.event().goon) {
							return 6 - get.value(card);
						}
						return 0;
					})
					.set("goon", trigger.result.judge * get.attitude(player, trigger.player) <= 0)
					.forResult();
			},
			async content(event, trigger, player) {
				await player.discard(event.cards);
				let evt = trigger.getParent();
				if (evt.name === "phaseJudge") {
					evt.excluded = true;
				} else {
					const stopevt = ev => {
						ev.finish();
						ev._triggered = null;
					};
					stopevt(evt);
					if (evt.name.startsWith("pre_")) {
						stopevt(evt.getParent());
					}
					trigger.next = trigger.next.filter(next => next.name !== "judgeCallback");
					const evts = game.getGlobalHistory("cardMove", e => e.getParent(2) === evt);
					const cards = evts.flatMap(e => e.cards).filter(card => get.position(card, true) === "o");
					trigger.orderingCards.addArray(cards);
				}
				const card = trigger.result.card;
				if (get.position(card) == "d") {
					await player.gain(card, "gain2");
				}
			},
		},
		old_twshiji: {
			group: "old_twshiji_gain",
			audio: "spshiji",
			trigger: {
				player: ["damageEnd", "phaseZhunbeiBegin"],
			},
			forced: true,
			locked: false,
			async content(event, trigger, player) {
				const cards = [];
				for (let color of ["black", "red"]) {
					const card = get.cardPile(card => get.color(card) == color);
					if (card) {
						cards.push(card);
					}
				}
				if (cards.length) {
					await player.gain(cards, "gain2");
				}
				const result2 = await player
					.chooseToDiscard(`势击：你可以弃置一张牌，然后与弃置牌颜色相同的牌于本回合内被展示后，你摸一张牌。`, "he")
					.set("ai", card => {
						return 6 - get.value(card);
					})
					.forResult();
				if (result2?.bool && result2?.cards?.length) {
					const skill = `${event.name}_draw`;
					player.addTempSkill(skill);
					player.markAuto(skill, get.color(result2.cards[0]));
				}
			},
			subSkill: {
				draw: {
					audio: "mbshiji",
					trigger: {
						global: "showCardsAfter",
					},
					onremove: true,
					charlotte: true,
					forced: true,
					filter(event, player) {
						return event.cards?.some(card => player.getStorage("old_twshiji_draw").includes(get.color(card)));
					},
					async content(event, trigger, player) {
						const num = trigger.cards
							.map(card => get.color(card))
							.unique()
							.filter(i => player.getStorage(event.name).includes(i)).length;
						await player.draw(num);
					},
				},
				gain: {
					audio: "mbshiji",
					getcard(event, player) {
						const { card } = event;
						if (get.name(card) != "huogong") {
							return [];
						}
						const evt = event.getParent(evt => evt.card == card && evt.name == "huogong", true);
						if (!evt) {
							return [];
						}
						const cards = evt.showResult?.cards;
						return cards?.filter(card => ["c", "d"].includes(get.position(card)) || (get.owner(card) == evt.target && lib.filter.canBeGained(card, player, evt.target)));
					},
					trigger: {
						source: "damageSource",
					},
					prompt2(event, player) {
						return `是否获得${get.translation(get.info("old_twshiji_gain").getcard(event, player))}？`;
					},
					filter(event, player) {
						return get.info("old_twshiji_gain").getcard(event, player)?.length;
					},
					async content(event, trigger, player) {
						const cards = get.info("old_twshiji_gain").getcard(trigger, player);
						const map = new Map();
						const directGain = [];
						for (const card of cards) {
							const owner = get.owner(card);
							if (owner) {
								map.set(owner, (map.get(owner) || []).concat(card));
							} else {
								directGain.push(card);
							}
						}
						await player
							.gain(cards)
							.set("map", map)
							.set("directGain", directGain)
							.set("animate", event => {
								const { map, directGain } = event;
								if (directGain.length) {
									player.$gain2(directGain, true);
								}
								if (Array.from(map.values()).flat()?.length) {
									for (const [giver, cards] of map.entries()) {
										giver.$giveAuto(cards, player);
									}
								}
							});
					},
				},
			},
		},
		old_twzhengjun: {
			audio: "spzhengjun",
			trigger: {
				global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			filter(event, player) {
				const evt = event.relatedEvent || event.getParent();
				const evtx = event?.getl(player);
				return evtx?.hs?.length && !["useCard", "respond"].includes(evt?.name);
			},
			group: "old_twzhengjun_tempBan",
			async cost(event, trigger, player) {
				const num = player.maxHp - player.countCards("h");
				const result = await player
					.chooseControl(["获得【火攻】", `摸${num >= 0 ? num : 0}张牌`, "cancel2"])
					.set("ai", () => {
						const player = get.player();
						if (player.maxHp - player.countCards("h") > 2) {
							return 1;
						}
						return 0;
					})
					.set("prompt", get.prompt2(event.skill))
					.forResult();
				event.result = {
					bool: result.control != "cancel2",
					cost_data: result.index,
				};
			},
			async content(event, trigger, player) {
				if (event.cost_data == 0) {
					const card = get.cardPile(card => get.name(card) == "huogong");
					if (card) {
						await player.gain(card, "gain2");
					} else {
						player.chat("牌喵？");
					}
				} else {
					const num = player.maxHp - player.countCards("h");
					if (num > 0) {
						await player.drawTo(player.maxHp);
					}
				}
			},
			subSkill: {
				tempBan: {
					forced: true,
					locked: false,
					audio: "spzhengjun",
					trigger: {
						player: "gainAfter",
					},
					filter(event, player) {
						const check = evt => evt.getParent().name == "old_twzhengjun" || (evt.getParent().name == "draw" && evt.getParent(2).name == "old_twzhengjun");
						return event.getg(player)?.length && check(event) && player.getHistory("gain", evt => check(evt) && evt.cards.length).flatMap(evt => evt.cards).length >= 3;
					},
					async content(event, trigger, player) {
						player.tempBanSkill("old_twzhengjun");
					},
				},
			},
		},

		//蒋济
		old_twjilun: {
			audio: "twjilun",
			trigger: { player: "damageEnd" },
			async cost(event, trigger, player) {
				const num = Math.max(1, player.getStorage("twjichou").length);
				const list = get
					.inpileVCardList(info => {
						return info[0] == "basic" && !player.getStorage(event.skill).includes(info[2]);
					})
					.addArray(
						player
							.getStorage("twjichou")
							.filter(name => !player.getStorage(event.skill).includes(name))
							.map(name => ["锦囊", "", name])
					);
				const result = await player
					.chooseButton([`###${get.prompt(event.skill)}###摸${get.cnNumber(num)}张牌或者视为使用一张牌`, [[[num, `摸${get.cnNumber(num)}张牌`]], "tdnodes"], [list, "vcard"]])
					.set("filterButton", button => {
						const { player } = get.event();
						const { link } = button;
						if (!Array.isArray(link)) {
							return true;
						}
						return player.hasUseTarget({ name: link[2], nature: link[3] });
					})
					.set("ai", button => {
						const { player, numx } = get.event();
						const { link } = button;
						const val = numx > 2 ? Math.min(1.5, 1 + (numx - 2) * 0.1) : 1;
						if (Array.isArray(link)) {
							if (player.getUseValue({ name: link[2], nature: link[3] }) > 4 * val) {
								return 1;
							}
						}
						if (typeof link == "number") {
							return 1;
						}
						return 0;
					})
					.set("numx", num)
					.forResult();
				event.result = {
					bool: result?.bool,
					cost_data: result?.links,
				};
			},
			async content(event, trigger, player) {
				const { cost_data: links } = event;
				if (typeof links[0] == "number") {
					await player.draw(links[0]);
				} else {
					const card = get.autoViewAs({ name: links[0][2], nature: links[0][3], isCard: true });
					player.markAuto(event.name, [card.name]);
					await player.chooseUseTarget(card, true);
				}
			},
			marktext: "论",
			intro: { content: "已记录牌名：$" },
			onremove: true,
			ai: { combo: "twjichou" },
		},

		//tw神吕蒙
		old_twshelie: {
			audio: "shelie",
			inherit: "shelie",
			prompt2: () => lib.translate.shelie_info,
			group: "old_twshelie_jingce",
			subSkill: {
				round: { charlotte: true },
				count: {
					charlotte: true,
					onremove: true,
					intro: {
						markcount(storage) {
							return storage.length;
						},
						content: "本回合已使用$花色的牌",
					},
				},
				jingce: {
					audio: "shelie",
					trigger: { player: ["phaseJieshuBegin", "useCard1"] },
					filter(event, player) {
						if (player.hasSkill("old_twshelie_round") || player != _status.currentPhase) {
							return false;
						}
						var list = [];
						player.getHistory("useCard", function (evt) {
							if (lib.suit.includes(get.suit(evt.card)) && !list.includes(get.suit(evt.card))) {
								list.push(get.suit(evt.card));
							}
						});
						if (list.length) {
							player.addTempSkill("old_twshelie_count");
							player.storage.old_twshelie_count = list.sort(function (a, b) {
								return lib.suit.indexOf(b) - lib.suit.indexOf(a);
							});
							player.markSkill("old_twshelie_count");
							player.syncStorage("old_twshelie_count");
						}
						return event.name != "useCard" && list.length >= player.hp;
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						player.addTempSkill("old_twshelie_round", "roundStart");
						let result;
						result = await player.chooseControl("摸牌阶段", "出牌阶段").set("prompt", "涉猎：请选择要执行的额外阶段").forResult();
						player.setStorage("old_twshelie", 1 - result.index);
						const evt = trigger.getParent("phase", true, true);
						if (result.index == 0) {
							if (evt?.phaseList) {
								evt.phaseList.splice(evt.num + 1, 0, "phaseDraw|old_twshelie");
							}
						}
						if (result.index == 1) {
							if (evt?.phaseList) {
								evt.phaseList.splice(evt.num + 1, 0, "phaseUse|old_twshelie");
							}
						}
					},
				},
			},
		},
		old_twgongxin: {
			audio: "gongxin",
			enable: "phaseUse",
			filter(event, player) {
				return game.hasPlayer(function (current) {
					return current != player && current.countCards("h");
				});
			},
			filterTarget(card, player, target) {
				return target != player && target.countCards("h") > 0;
			},
			usable: 1,
			async content(event, trigger, player) {
				const { target } = event;
				const cards = target.getCards("h");
				const num = cards.reduce(function (arr, card) {
					arr.add(get.suit(card, player));
					return arr;
				}, []).length;
				const result = await player
					.chooseToMove_new("攻心")
					.set("list", [
						[get.translation(target) + "的手牌", cards],
						[["弃置"], ["置于牌堆顶"]],
					])
					.set("filterOk", moved => {
						return moved[1].slice().concat(moved[2]).length == 1;
					})
					.set("processAI", list => {
						let card = list[0][1].slice().sort((a, b) => {
							return get.value(b) - get.value(a);
						})[0];
						if (!card) {
							return false;
						}
						return [list[0][1].slice().remove(card), [card], []];
					})
					.forResult();
				if (result.bool) {
					if (result.moved[1].length) {
						await target.modedDiscard(result.moved[1]);
					} else {
						await player.showCards(result.moved[2], get.translation(player) + "对" + get.translation(target) + "发动了【攻心】");
						await target.lose(result.moved[2], ui.cardPile, "visible", "insert");
					}
					if (
						num >
						target.getCards("h").reduce(function (arr, card) {
							arr.add(get.suit(card, target));
							return arr;
						}, []).length
					) {
						var num1 = 0;
						for (var card of target.getCards("h")) {
							if (get.color(card) == "red") num1++;
						}
						var num2 = target.countCards("h") - num1;

						const choice = await player
							.chooseControl(["红色", "黑色", "cancel2"])
							.set("prompt", "是否令" + get.translation(target) + "本回合无法使用一种颜色的牌？")
							.set("ai", function () {
								return num1 >= num2 ? "红色" : "黑色";
							})
							.forResult(); // 异步函数中必须使用 .forResult()
						if (choice.control != "cancel2") {
							player.line(target);
							target.addTempSkill("old_twgongxin2");
							target.markAuto("old_twgongxin2", [choice.control == "红色" ? "red" : "black"]);
							game.log(target, "本回合无法使用" + choice.control + "牌");
							if (!event.isMine() && !event.isOnline()) {
								game.delayx();
							}
						}
					}
				}
			},
			ai: {
				order: 10,
				expose: 0.25,
				result: {
					target(player, target) {
						return -target.countCards("h");
					},
				},
			},
		},
		old_twgongxin2: {
			mod: {
				cardEnabled2(card, player) {
					if (player.getStorage("old_twgongxin2").contains(get.color(card))) return false;
				},
			},
			charlotte: true,
			onremove: true,
			intro: { content: "本回合内不能使用或打出$牌" },
		},

		//联动卡
		//哈基术
		old_mbmaodie: {
			audio: "mbmaodie",
			forced: true,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				if (player.hasHistory("sourceDamage", evt => evt.card == event.card)) {
					return true;
				}
				return get.info("old_mbmaodie").getCards(player, event.targets || []).length > 0;
			},
			getCards(player, targets) {
				return targets.flatMap(target => target._start_cards.filter(card => "cdhej".includes(get.position(card)) && get.owner(card) !== player));
			},
			async content(event, trigger, player) {
				if (player.hasHistory("sourceDamage", evt => evt.card == trigger.card)) {
					player.addTempSkill(`${event.name}_limit`);
					player.setStorage(`${event.name}_limit`, get.cardNameLength(trigger.card), true);
				} else {
					const card = get.info(event.name).getCards(player, trigger.targets).randomGet();
					if (card) {
						let animate = ["gain2"];
						if (get.owner(card)) {
							animate = [get.owner(card), "giveAuto"];
						}
						await player.gain(card, ...animate);
						return;
					}
				}
			},
			subSkill: {
				limit: {
					charlotte: true,
					onremove: true,
					silent: true,
					trigger: { player: "useCard1" },
					filter(event, player) {
						return get.is.damageCard(card);
					},
					async content(event, trigger, player) {
						player.removeSkill(event.name);
					},
					mod: {
						cardEnabled(card, player) {
							const storage = player.storage.old_mbmaodie_limit;
							if (!storage || typeof storage != "number" || !get.tag(card, "damage")) {
								return;
							}
							return get.cardNameLength(card) > storage;
						},
					},
					intro: {
						markcount: storage => storage,
						content: "下一次使用的伤害牌字数需大于#",
					},
				},
			},
		},

		//怀旧
		//应天司马懿！复活
		old_jilin: {
			audio: "jilin",
			trigger: {
				global: "phaseBefore",
				player: "enterGame",
			},
			filter(event, player) {
				return event.name != "phase" || game.phaseNumber == 0;
			},
			forced: true,
			locked: false,
			logAudio: () => ["jilin1.mp3"],
			async content(event, trigger, player) {
				const cards = get.cards(3);
				const next = player.addToExpansion(cards, "draw");
				next.gaintag.add(event.name);
				await next;
			},
			marktext: "志",
			intro: {
				markcount: "expansion",
				mark(dialog, content, player) {
					const cards = player.getExpansions("old_jilin"),
						mingzhi = cards.filter(card => card.storage.old_jilin),
						hidden = cards.removeArray(mingzhi);
					if (mingzhi.length) {
						dialog.addText("已明之志");
						dialog.addSmall(mingzhi);
					}
					if (hidden.length) {
						if (player == game.me || player.isUnderControl()) {
							dialog.addText("未明之志");
							dialog.addSmall(hidden);
						} else {
							return "共有" + get.cnNumber(hidden.length) + "张暗“志”";
						}
					}
				},
				content(content, player) {
					const cards = player.getExpansions("old_jilin"),
						mingzhi = cards.filter(card => card.storage.old_jilin),
						hidden = cards.removeArray(mingzhi);
					if (mingzhi.length) {
						dialog.addText("已明之志");
						dialog.addSmall(mingzhi);
					}
					if (hidden.length) {
						if (player == game.me || player.isUnderControl()) {
							dialog.addText("未明之志");
							dialog.addSmall(hidden);
						} else {
							return "共有" + get.cnNumber(hidden.length) + "张暗“志”";
						}
					}
				},
			},
			group: ["old_jilin_kanpo", "old_jilin_change"],
			subSkill: {
				kanpo: {
					audio: "jilin",
					logAudio: () => ["jilin2.mp3", "jilin3.mp3"],
					trigger: {
						target: "useCardToTarget",
					},
					filter(event, player) {
						return event.player != player && player.getExpansions("old_jilin").some(card => !card.storage.old_jilin);
					},
					async cost(event, trigger, player) {
						const hidden = player.getExpansions("old_jilin").filter(card => !card.storage.old_jilin);
						const goon = get.effect(player, trigger.card, trigger.player, player) < 0;
						const suits = player
							.getExpansions("old_jilin")
							.filter(card => card.storage.old_jilin)
							.map(card => get.suit(card))
							.toUniqued();
						if (hidden.length == 1) {
							const { bool } = await player
								.chooseBool("戢鳞：明置一张“志”", `令${get.translation(trigger.card)}对你无效`)
								.set("choice", goon)
								.forResult();
							event.result = {
								bool: bool,
								cost_data: hidden,
							};
						} else {
							const { bool, links } = await player
								.chooseButton(["戢鳞：明置一张“志”", hidden])
								.set("ai", button => {
									const player = get.player(),
										card = button.link,
										suits = get.event().suits;
									if (!get.event().goon) return 0;
									if (!suits.includes(get.suit(card))) return 10;
									return 6 - get.value(card);
								})
								.set("suits", suits)
								.set("goon", goon)
								.forResult();
							event.result = {
								bool: bool,
								cost_data: links,
							};
						}
					},
					async content(event, trigger, player) {
						event.cost_data[0].storage.old_jilin = true;
						trigger.getParent().excluded.add(player);
					},
				},
				change: {
					audio: "jilin",
					logAudio: () => ["jilin4.mp3", "jilin5.mp3"],
					trigger: {
						player: "phaseBegin",
					},
					filter(event, player) {
						return player.countCards("h") && player.getExpansions("old_jilin").some(card => !card.storage.old_jilin);
					},
					async cost(event, trigger, player) {
						const hidden = player.getExpansions("old_jilin").filter(card => !card.storage.old_jilin);
						const next = player.chooseToMove("戢鳞：是否交换“志”和手牌？");
						next.set("list", [
							[get.translation(player) + "（你）的未明之“志”", hidden],
							["手牌区", player.getCards("h")],
						]);
						next.set("filterMove", (from, to) => {
							return typeof to != "number";
						});
						next.set("processAI", list => {
							let player = get.player(),
								cards = list[0][1].concat(list[1][1]).sort(function (a, b) {
									return get.useful(a) - get.useful(b);
								}),
								cards2 = cards.splice(0, player.getExpansions("old_jilin").length);
							return [cards2, cards];
						});
						const { bool, moved } = await next.forResult();
						event.result = {
							bool: bool,
							cost_data: moved,
						};
					},
					async content(event, trigger, player) {
						const moved = event.cost_data;
						const pushs = moved[0],
							gains = moved[1];
						pushs.removeArray(player.getExpansions("old_jilin"));
						gains.removeArray(player.getCards("h"));
						if (!pushs.length || pushs.length != gains.length) return;
						const next = player.addToExpansion(pushs);
						next.gaintag.add("old_jilin");
						await next;
						await player.gain(gains, "draw");
					},
				},
			},
		},
		old_yingyou: {
			audio: "yingyou",
			trigger: {
				player: "phaseUseBegin",
			},
			filter(event, player) {
				return player.countCards("h") && player.getExpansions("old_jilin").some(card => !card.storage.old_jilin);
			},
			async cost(event, trigger, player) {
				const hidden = player.getExpansions("old_jilin").filter(card => !card.storage.old_jilin);
				const suits = player
					.getExpansions("old_jilin")
					.filter(card => card.storage.old_jilin)
					.map(card => get.suit(card))
					.toUniqued();
				const { bool, links } = await player
					.chooseButton(["英猷：你可以明志", hidden])
					.set("ai", button => {
						const player = get.player(),
							card = button.link,
							suits = get.event().suits;
						const getNum = player => {
							var list = [];
							for (var i of lib.suit) list.push(player.countCards("h", { suit: i }) + 3);
							return list.sort((a, b) => b - a)[0];
						};
						if (!suits.includes(get.suit(card))) return 10;
						if (get.suit(card) == getNum(player)) return 5;
						return 0;
					})
					.set("suits", suits)
					.forResult();
				event.result = {
					bool: bool,
					cost_data: links,
				};
			},
			logAudio: () => ["yingyou1.mp3", "yingyou2.mp3"],
			async content(event, trigger, player) {
				event.cost_data[0].storage.old_jilin = true;
				const num = player.getExpansions("old_jilin").filter(card => card.storage.old_jilin).length;
				await player.draw(num);
			},
			ai: {
				combo: "old_jilin",
			},
			group: "old_yingyou_draw",
			subSkill: {
				draw: {
					audio: "yingyou",
					logAudio: () => ["yingyou3.mp3", "yingyou4.mp3"],
					trigger: {
						player: "loseAfter",
						global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					},
					filter(event, player) {
						const suits = player
							.getExpansions("old_jilin")
							.filter(card => card.storage.old_jilin)
							.map(card => get.suit(card))
							.toUniqued();
						const evt = event.getl(player);
						if (!evt || !evt.cards2 || !evt.cards2.length) return false;
						return evt.cards2.some(card => {
							return suits.includes(get.suit(card, player));
						});
					},
					forced: true,
					locked: false,
					async content(event, trigger, player) {
						const suits = player
							.getExpansions("old_jilin")
							.filter(card => card.storage.old_jilin)
							.map(card => get.suit(card))
							.toUniqued();
						const num = trigger.getl(player).cards2.filter(card => {
							return suits.includes(get.suit(card, player));
						}).length;
						await player.draw(num);
					},
				},
			},
		},
		old_yingtian: {
			audio: "yingtian",
			trigger: {
				global: "dieAfter",
			},
			filter(event, player) {
				return game.countGroup() < 3;
			},
			forced: true,
			juexingji: true,
			skillAnimation: true,
			animationColor: "gray",
			async content(event, trigger, player) {
				const skill = event.name;
				player.awakenSkill(skill);
				await player.changeSkills(get.info(skill).derivation, ["old_yingyou"]);
				player.addSkill(skill + "_effect");
			},
			derivation: ["reguicai", "rewansha", "lianpo"],
			subSkill: {
				effect: {
					mod: {
						targetInRange: () => true,
					},
				},
			},
		},

		//新一将成名
		//威孙策
		old_dczhifeng: {
			audio: "dczhifeng",
			locked: false,
			mod: {
				cardUsable(card, player, num) {
					if (card.storage?.old_dczhifeng) {
						return Infinity;
					}
				},
				targetInRange(card, player) {
					if (card.storage?.old_dczhifeng && card.name == "sha") {
						return true;
					}
				},
			},
			hiddenCard(player, name) {
				if ((player.getStat().skill.old_dczhifeng || 0) >= game.players.length + game.dead.length) {
					return false;
				}
				const [cards, bool] = get.info("old_dczhifeng").getFilter(player);
				if (_status.event.name == "chooseToRespond" && !["sha", "shan"].includes(name)) {
					return false;
				}
				return cards.some(namex => namex == name) && bool;
			},
			onChooseToUse(event) {
				if (game.online) {
					return;
				}
				event.set("old_dczhifeng", get.info("old_dczhifeng").getFilter(event.player));
			},
			onChooseToRespond(event) {
				if (game.online) {
					return;
				}
				event.set("old_dczhifeng", get.info("old_dczhifeng").getFilter(event.player));
			},
			enable: ["chooseToUse", "chooseToRespond"],
			usable() {
				return game.players.length + game.dead.length;
			},
			filter(event, player) {
				if (!event.old_dczhifeng?.length) {
					return false;
				}
				const [cards, bool] = event.old_dczhifeng;
				if (!bool || (event.name == "chooseToRespond" && cards.some(name => !["sha", "shan"].includes(name)))) {
					return false;
				}
				return (
					get.inpileVCardList(([_, __, name, nature]) => {
						if (!cards.some(namex => namex == name)) {
							return false;
						}
						const card = get.autoViewAs({ name, nature, storage: { old_dczhifeng: true } }, "unsure");
						return event.filterCard(card, player, event);
					}).length > 0
				);
			},
			chooseButton: {
				dialog(event, player) {
					const [cards] = event.old_dczhifeng;
					const vcards = get.inpileVCardList(([_, __, name, nature]) => {
						if (!cards.some(namex => namex == name)) {
							return false;
						}
						const card = get.autoViewAs({ name, nature, storage: { old_dczhifeng: true } }, "unsure");
						return event.filterCard(card, player, event);
					});
					const dialog = ui.create.dialog("猘锋", [vcards, "vcard"]);
					dialog.direct = true;
					return dialog;
				},
				check({ link: [_, __, name] }) {
					return get.order({ name }, get.player());
				},
				backup(links) {
					const backup = get.info("old_dczhifeng_backup");
					backup.audio = "dczhifeng";
					backup.viewAs = {
						name: links[0][2],
						nature: links[0][3],
						storage: { old_dczhifeng: true },
					};
					return backup;
				},
				prompt(links) {
					let str;
					if (["sha", "shan"].includes(links[0][2])) {
						str = "一张红色";
					} else if (links[0][2] == "jiu") {
						str = "至少一张黑色";
					} else {
						str = "任意张";
					}
					return `###猘锋###将${str}牌当做${get.translation(links[0][3]) || ""}${get.translation(links[0][2])}使用`;
				},
			},
			getFilter(player, toOther) {
				const hp = player.getHp(),
					num = player.countCards("h") - (toOther ? 1 : 0);
				if (num > hp) {
					return [["jiu"], player.countCards("hes", { color: "black" }) >= 1];
				} else if (num == hp) {
					return [["juedou"], player.countCards("hes")];
				}
				return [["sha", "shan"], player.countCards("hes", { color: "red" })];
			},
			ai: {
				respondShan: true,
				respondSha: true,
				skillTagFilter(player) {
					if ((player.getStat().skill.old_dczhifeng || 0) >= game.players.length + game.dead.length) {
						return false;
					}
					return (
						player.getHp() > player.countCards("h") &&
						player.hasCard(card => {
							if (get.position(card) === "h" && _status.connectMode) {
								return true;
							}
							return get.color(card) === "red";
						}, "hes")
					);
				},
				order(item, player) {
					player = player || get.player();
					const cards = get
						.info("old_dczhifeng")
						.getFilter(player)[0]
						.map(name => get.order({ name }, player));
					return Math.max(...cards) + 0.5;
				},
				result: {
					player: 1,
				},
			},
			subSkill: {
				backup: {
					position: "hes",
					selectCard() {
						const choice = get.info("old_dczhifeng_backup").viewAs.name;
						if (["sha", "shan"].includes(choice)) {
							return [1, 1];
						} else if (choice == "jiu") {
							return [1, Infinity];
						}
						return [1, Infinity];
					},
					filterCard(card, player) {
						const choice = get.info("old_dczhifeng_backup").viewAs.name;
						if (["sha", "shan"].includes(choice)) {
							return get.color(card, player) == "red";
						} else if (choice == "jiu") {
							return get.color(card, player) == "black";
						}
						return true;
					},
					selectTarget() {
						const card = get.card();
						if (card.name == "juedou") {
							return [1, 2];
						}
						const info = get.info(card);
						return get.select(get.copy(info.selectTarget));
					},
					popname: true,
					allowChooseAll: true,
					log: false,
					async precontent(event, trigger, player) {
						player.logSkill("old_dczhifeng");
						const name = event.result.card.name;
						if (["sha", "shan"].includes(name)) {
							player.addTempSkill("old_dczhifeng_draw");
						} else if (name == "jiu") {
							event.getParent().addCount = false;
						}
					},
					ai1(card) {
						const player = get.player(),
							name = get.info("old_dczhifeng_backup").viewAs.name,
							num = ui.selected.cards.length;
						if (num) {
							if (name == "jiu" && num > 1) {
								return 0;
							} else if (name == "juedou") {
								return 0;
							}
						}
						return 7 - get.value(card, player);
					},
				},
				draw: {
					charlotte: true,
					trigger: { player: ["useCard", "respond"] },
					filter(event) {
						return ["sha", "shan"].includes(event.card.name) && event.skill == "old_dczhifeng_backup";
					},
					forced: true,
					popup: false,
					async content(event, trigger, player) {
						await player.drawTo(player.maxHp);
						player.removeSkill(event.name);
					},
				},
			},
		},
		old_dcweijing: {
			audio: "dcweijing",
			trigger: { global: "phaseBegin" },
			derivation: "old_dczhifeng",
			filter(event, player) {
				return event.player != player && event.player.group === "wu" && event.player.isIn();
			},
			async cost(event, trigger, player) {
				const choiceList = [`对${get.translation(trigger.player)}造成1点伤害`, `令${get.translation(trigger.player)}交给你一张牌然后其可发动一次〖猘锋〗`],
					choice = ["选项一", "选项二"];
				if (!trigger.player.countGainableCards(player, "he")) {
					choiceList[1] = `<span style="opacity:0.5">${choiceList[1]}</span>`;
					choice.remove("选项二");
				}
				const { control } = await player
					.chooseControl(choice, "cancel2")
					.set("choiceList", choiceList)
					.set("ai", (event, player) => {
						const target = event.getTrigger().player;
						if (get.damageEffect(target, player, player) > 0) {
							return 0;
						} else if (get.event().controls.includes("选项二")) {
							const cards = get
								.info("old_dczhifeng")
								.getFilter(player, target != player)[0]
								.flatMap(name => {
									const card = get.autoViewAs({ name, storage: { old_dczhifeng: name == "jiu" } }, "unsure");
									return target.hasUseTarget(card) ? [card] : [];
								});
							if (cards.some(card => target.getUseValue(card) * get.sgnAttitude(player, target) > 0)) {
								return 1;
							} else if (get.attitude(player, target) < 0 && !cards.length) {
								return 1;
							}
						}
						return "cancel2";
					})
					.forResult();
				event.result = {
					bool: control != "cancel2",
					targets: [trigger.player],
					cost_data: control,
				};
			},
			async content(event, trigger, player) {
				const {
					targets: [target],
					cost_data: control,
				} = event;
				if (control == "选项一") {
					await target.damage();
				} else {
					if (player !== target) {
						await target.chooseToGive(`威靖：交给${get.translation(player)}一张牌然后可发动一次【猘锋】`, player, "he", true);
					}
					const info = get.info("old_dczhifeng");
					const [cards, bool] = info.getFilter(target);
					const vcards = get.inpileVCardList(([_, __, name, nature]) => {
						if (nature || !cards.some(namex => namex == name)) {
							return false;
						}
						return target.hasUseTarget(get.autoViewAs({ name }, "unsure"));
					});
					if (!bool || !vcards.length) {
						return;
					}
					const choice = vcards[0][2];
					game.broadcastAll(
						function (skill, name) {
							lib.skill[skill].viewAs = { name };
							lib.skill[skill].prompt = lib.skill.old_dczhifeng.chooseButton.prompt([[null, null, name]]);
						},
						"old_dczhifeng_backup",
						choice
					);
					await target
						.chooseToUse()
						.set("openskilldialog", info.chooseButton.prompt([[null, null, choice]]))
						.set("norestore", true)
						.set("_backupevent", "old_dczhifeng_backup")
						.set("custom", {
							add: {},
							replace: { window() {} },
						})
						.set("filterTarget", (card, player, target) => {
							if (card.name == "sha") {
								return lib.filter.targetEnabled.call(this, card, player, target);
							}
							return lib.filter.filterTarget.call(this, card, player, target);
						})
						.set("addCount", choice != "jiu")
						.set("oncard", () => {
							get.event().addSkillCount = false;
						})
						.backup("old_dczhifeng_backup");
				}
			},
		},

		//陆凯
		old_bushi: {
			audio: "lkbushi",
			getBushi(player) {
				if (!player.storage.old_bushi) {
					return ["spade", "heart", "club", "diamond"];
				}
				return player.storage.old_bushi;
			},
			init(player, skill) {
				player.addTip(
					skill,
					`${get.translation(skill)}${lib.skill.old_bushi
						.getBushi(player)
						.map(i => get.translation(i))
						.join("")}`
				);
			},
			onremove(player, skill) {
				delete player.storage[skill];
				player.removeTip(skill);
			},
			trigger: { player: "phaseZhunbeiBegin" },
			direct: true,
			locked: false,
			async content(event, trigger, player) {
				const list = lib.skill.old_bushi.getBushi(player).map(i => ["", "", `lukai_${i}`]);
				const result = await player
					.chooseToMove({
						prompt: "卜筮：是否调整〖卜筮〗的花色顺序？",
						list: [
							[
								"无次数限制/使用打出摸牌<br>成为目标拿牌/结束阶段或被指定时拿牌",
								[list, "vcard"],
								list => {
									const list2 = list.map(i => get.translation(i[2].slice(6)));
									return `你使用${list2[0]}牌时无次数限制；使用或打出${list2[1]}时，摸两张牌；<br>结束阶段或当你成为${list2[2]}牌目标后，获得一张${list2[3]}牌`;
								},
							],
						],
						processAI() {
							const player = _status.event.player;
							const list = lib.skill.old_bushi.getBushi(player);
							const list2 = [];
							let hs = player.getCards("hs", card => player.hasValueTarget(card));
							list.sort((a, b) => hs.filter(i => get.suit(i) === b).length - hs.filter(i => get.suit(i) === a).length);
							list2.push(list.shift());
							hs = player.getCards("hs", "sha");
							list.sort((a, b) => hs.filter(i => get.suit(i) === b).length - hs.filter(i => get.suit(i) === a).length);
							list2.unshift(list.shift());
							list.randomSort();
							list2.addArray(list);
							return [list2.map(i => ["", "", `lukai_${i}`])];
						},
					})
					.forResult();
				if (!result.bool) {
					return;
				}
				const oldList = lib.skill.old_bushi.getBushi(player);
				const list2 = result.moved[0].map(i => i[2].slice(6));
				if (oldList.every((suit, index) => suit === list2[index])) {
					return;
				}
				player.logSkill("old_bushi");
				player.storage.old_bushi = list2;
				player.addTip(
					"old_bushi",
					`${get.translation("old_bushi")}${lib.skill.old_bushi
						.getBushi(player)
						.map(i => get.translation(i))
						.join("")}`
				);
				const str = `#g${list2.map(i => get.translation(i)).join("/")}`;
				game.log(player, "将", "#g【卜筮】", "的花色序列改为", str);
				await game.delayx();
			},
			mark: true,
			marktext: "筮",
			intro: {
				content(storage, player) {
					const list = lib.skill.old_bushi.getBushi(player).map(i => get.translation(i));
					return `①你使用${list[0]}牌无次数限制。②当你使用或打出${list[1]}牌后，你摸两张牌。③结束阶段或当你成为${list[2]}牌的目标后，你从牌堆或弃牌堆获得一张${list[3]}牌。④准备阶段开始时，你可调整此技能中四种花色的对应顺序。`;
				},
			},
			group: ["old_bushi_unlimit", "old_bushi_draw", "old_bushi_gain"],
			subSkill: {
				unlimit: {
					mod: {
						cardUsable(card, player) {
							const list = lib.skill.old_bushi.getBushi(player);
							const suit = get.suit(card);
							if (suit === "unsure" || list[0] === suit) {
								return Infinity;
							}
						},
					},
					trigger: { player: "useCard1" },
					forced: true,
					popup: false,
					silent: true,
					firstDo: true,
					filter(event, player) {
						if (event.addCount === false) {
							return false;
						}
						const list = lib.skill.old_bushi.getBushi(player);
						return list[0] === get.suit(event.card);
					},
					async content(event, trigger, player) {
						trigger.addCount = false;
						const stat = player.getStat().card;
						const name = trigger.card.name;
						if (stat[name] && typeof stat[name] === "number") {
							stat[name]--;
						}
					},
				},
				draw: {
					audio: "lkbushi",
					trigger: { player: ["useCardAfter", "respondAfter"] },
					forced: true,
					locked: false,
					filter(event, player) {
						const list = lib.skill.old_bushi.getBushi(player);
						return list[1] === get.suit(event.card);
					},
					async content(event, trigger, player) {
						await player.draw(2);
					},
				},
				gain: {
					audio: "lkbushi",
					trigger: {
						player: "phaseJieshuBegin",
						target: "useCardToTargeted",
					},
					forced: true,
					locked: false,
					filter(event, player) {
						const list = lib.skill.old_bushi.getBushi(player);
						if (event.name != "phaseJieshu") {
							return list[2] === get.suit(event.card) && !event.excluded.contains(player);
						} else {
							return true;
						}
					},
					async content(event, trigger, player) {
						const list = lib.skill.old_bushi.getBushi(player);
						const card = get.cardPile(card => get.suit(card, false) === list[3]);
						if (card) {
							await player.gain({
								cards: [card],
								animate: "gain2",
							});
						}
					},
				},
			},
		},
		old_zhongzhuang: {
			audio: "lkzhongzhuang",
			trigger: {
				source: ["damageBegin1", "damageBegin4"],
			},
			forced: true,
			filter(event, player, name) {
				const range = player.getAttackRange();
				if (name === "damageBegin1") {
					return range < 3;
				}
				return range > 3 && event.num > 1;
			},
			async content(event, trigger) {
				if (event.triggername === "damageBegin1") {
					trigger.num++;
				} else {
					trigger.num = 1;
				}
			},
			global: "old_zhongzhuang_ai",
			subSkill: {
				ai: {
					filterDamage: true,
					skillTagFilter: function (player, tag, arg) {
						const source = arg.source || arg.from;
						if (source && source.hasSkill("old_zhongzhuang")) {
							const range = source.getAttackRange();
							if (range < 3) return true;
							if (range > 3) return false;
						}
						return false;
					},
				},
			},
		},

		//马钧
		old_jingyi: {
			audio: "jingyi",
			trigger: { player: "equipAfter" },
			forced: true,
			filter(event, player) {
				return event.cards?.length > 0;
			},
			async content(event, trigger, player) {
				const num = player.countCards("e");
				if (num > 0) await player.draw(num);
				if (player.countCards("he") > 0) await player.chooseToDiscard(2, "he", true);
			},
		},

		//荀彧荀攸
		old_zhinang: {
			getMap() {
				if (!_status.old_zhinang_map) {
					_status.old_zhinang_map = {
						name: {},
						info: {},
					};
					let list;
					if (_status.connectMode) {
						list = get.charactersOL();
					} else {
						list = get.gainableCharacters();
					}
					list.forEach(name => {
						if (name !== "old_xunyuxunyou") {
							const skills = get.character(name, 3);
							skills.forEach(skill => {
								const info = get.info(skill);
								if (!info || (info.ai && info.ai.combo)) return;
								if (skill in _status.old_zhinang_map) return;
								if (get.translation(skill).includes("谋")) _status.old_zhinang_map.name[skill] = name;
								const voices = game.parseSkillText(skill, name);
								if (voices.some(data => data.includes("谋"))) {
									_status.old_zhinang_map.info[skill] = name;
								}
							});
						}
					});
				}
				return _status.old_zhinang_map;
			},
			trigger: {
				player: "useCardAfter",
			},
			filter(event, player) {
				return ["trick", "equip"].includes(get.type2(event.card));
			},
			frequent: true,
			async content(event, trigger, player) {
				const map = lib.skill.old_zhinang.getMap(),
					type = get.type2(trigger.card) == "equip" ? "name" : "info",
					list = Object.keys(map[type]);
				if (list.length > 0) {
					const skill = list.randomGet(),
						voiceMap = game.parseSkillTextMap(skill, map[type][skill]);
					if (type == "info") {
						findaudio: for (let data of voiceMap) {
							if (!data.text) continue;
							if (data.text.includes("谋")) {
								player.chat(data.text);
								game.broadcastAll(file => game.playAudio(file), data.file);
								break findaudio;
							}
						}
					} else player.flashAvatar("old_zhinang", map[type][skill]);
					player.popup(skill);
					await player.addSkills(skill);
				}
			},
		},
		old_gouzhu: {
			trigger: {
				player: ["useSkillAfter", "logSkill"],
			},
			filter(event, player) {
				if (["global", "equip"].includes(event.type)) return false;
				let skill = get.sourceSkillFor(event);
				if (!skill || skill == "old_gouzhu") return false;
				let info = get.info(skill);
				while (true) {
					if (!info || info.charlotte || info.equipSkill) return false;
					if (info && !info.sourceSkill) break;
					skill = info.sourceSkill;
					info = get.info(skill);
				}
				let list = get.skillCategoriesOf(skill, player);
				return list.length && list.some(item => item in lib.skill.old_gouzhu.effectMap);
			},
			frequent: true,
			effectMap: {
				锁定技: async function () {
					let player = _status.event.player;
					if (player.isDamaged()) await player.recover();
				},
				觉醒技: async function () {
					let player = _status.event.player;
					let card = get.cardPile(card => get.type(card) == "basic");
					if (card) await player.gain(card, "gain2");
				},
				限定技: async function () {
					let player = _status.event.player;
					let target = game.filterPlayer(current => current != player).randomGet();
					if (target) {
						player.line(target, "green");
						await target.damage(player);
					}
				},
				转换技: async function () {
					let player = _status.event.player;
					player.addMark("old_gouzhu", 1, false);
					game.log(player, "手牌上限+1");
					await game.delay();
				},
				主公技: async function () {
					let player = _status.event.player;
					await player.gainMaxHp();
				},
			},
			mod: {
				maxHandcard(player, num) {
					return num + player.countMark("old_gouzhu");
				},
			},
			intro: {
				content: "手牌上限+#",
			},
			locked: false,
			onremove: true,
			async content(event, trigger, player) {
				let skill = get.sourceSkillFor(trigger),
					info = get.info(skill);
				while (true) {
					if (info && !info.sourceSkill) break;
					skill = info.sourceSkill;
					info = get.info(skill);
				}
				let list = get.skillCategoriesOf(skill, player);
				for (const item of list) {
					if (item in lib.skill.old_gouzhu.effectMap) {
						const next = game.createEvent("old_gouzhu_effect", false);
						next.player = player;
						next.setContent(lib.skill.old_gouzhu.effectMap[item]);
						await next;
					}
				}
			},
		},

		//威孙权
		old_dcwoheng: {
			audio: "dcwoheng",
			trigger: {
				player: "damageEnd",
			},
			enable: "phaseUse",
			filterTarget: true,
			mark: true,
			intro: {
				markcount(_, player) {
					const num = player.countMark("old_dcwoheng_used");
					return num + 1;
				},
				content(storage, player) {
					const num = player.countMark("old_dcwoheng_used");
					return `令一名角色摸或弃置${num + 1}张牌`;
				},
			},
			prompt(event) {
				const { player } = event;
				const num = player.countMark("old_dcwoheng_used");
				return `斡衡：令一名角色摸或弃置${num + 1}张牌`;
			},
			async cost(event, trigger, player) {
				const num = player.countMark("old_dcwoheng_used");
				event.result = await player.chooseTarget(`斡衡：令一名角色摸或弃置${num + 1}张牌`).forResult();
			},
			async content(event, trigger, player) {
				player.addTempSkill("old_dcwoheng_used", { global: "roundStart" });
				player.addMark("old_dcwoheng_used");
				const num = player.countMark("old_dcwoheng_used");
				const [target] = event.targets;
				const str1 = "摸" + get.cnNumber(num, true);
				const str2 = "弃" + get.cnNumber(num, true);
				const list = [str1];
				if (
					target.countCards("he", function (card) {
						return lib.filter.cardDiscardable(card, target);
					})
				) {
					list.push(str2);
				}
				let directcontrol =
					str1 ==
					(
						await player
							.chooseControl(list, function (event, player) {
								return _status.event.choice;
							})
							.set("choice", get.attitude(player, target) > 0 ? str1 : str2)
							.forResult()
					).control;
				if (directcontrol) {
					await target.draw(num);
				} else {
					await target.chooseToDiscard(num, true, "he");
				}
				if (target == player || player.countCards("h") !== target.countCards("h")) {
					player.tempBanSkill("old_dcwoheng");
				}
			},
			subSkill: {
				used: {
					charlotte: true,
					onremove: true,
				},
			},
		},
		old_dcjizheng: {
			feedPigSkill: true,
			zhuSkill: true,
			unique: true,
			audio: "dcyuhui",
			global: "old_dcjizheng_global",
			subSkill: {
				global: {
					audiol: "old_dcjizheng",
					enable: "phaseUse",
					discard: false,
					lose: false,
					delay: false,
					line: true,
					log: false,
					prepare: function (cards, player, targets) {
						targets[0].logSkill("old_dcjizheng");
					},
					prompt: function () {
						var player = _status.event.player;
						var list = game.filterPlayer(function (target) {
							return target != player && target.hasZhuSkill("old_dcjizheng", player);
						});
						var str = "将一张牌交给" + get.translation(list);
						if (list.length > 1) str += "中的一人";
						return str;
					},
					filter: function (event, player) {
						if (player.countCards("h", lib.skill.old_dcjizheng_global.filterCard) == 0) return false;
						return game.hasPlayer(function (target) {
							return target != player && target.hasZhuSkill("old_dcjizheng", player) && !target.hasSkill("old_dcjizheng_blocker");
						});
					},
					filterCard: function (card) {
						return true;
					},
					visible: true,
					filterTarget: function (card, player, target) {
						return target != player && target.hasZhuSkill("old_dcjizheng", player) && !target.hasSkill("old_dcjizheng_blocker");
					},
					async content(event, trigger, player) {
						const { cards, targets } = event;
						await player.give(cards, targets[0]);
						targets[0].addTempSkill("old_dcjizheng_blocker", "phaseUseEnd");
						if (player.group == "wu") {
							player.addTempSkill("old_dcjizheng_buff");
						} else {
							player.addTempSkill("old_dcjizheng_buff", {
								player: "useCardAfter",
							});
						}
					},
					ai: {
						expose: 0.3,
						order: 13,
						result: {
							player: 1,
							target: 5,
						},
					},
				},
				blocker: {
					charlotte: true,
					onremove: true,
				},
				buff: {
					charlotte: true,
					mod: {
						targetInRange: function (card, player) {
							return true;
						},
					},
				},
			},
		},

		//线下
		//朱儁
		diy_juxiang: {
			audio: "zjjuxiang",
			inherit: "zjjuxiang",
			forced: true,
			async content(event, trigger, player) {
				trigger.player.damage();
			},
		},

		//廖化
		diy_fuli: {
			skillAnimation: true,
			animationColor: "soil",
			audio: "xinfuli",
			enable: "chooseToUse",
			locked: true,
			init(player, skill) {
				player.storage[skill] = false;
			},
			mark: true,
			filter(event, player) {
				if (event.type != "dying") return false;
				if (player != event.dying) return false;
				if (player.storage.fuli) return false;
				return true;
			},
			async content(event, trigger, player) {
				await player.recoverTo(game.countGroup());
				if (player.isMaxHp(true)) {
					await player.turnOver();
				}
			},
			ai: {
				save: true,
				skillTagFilter(player, arg, target) {
					return player == target && player.storage.diy_fuli != true;
				},
				result: {
					player: 10,
				},
				threaten(player, target) {
					if (!target.storage.diy_fuli) return 0.9;
				},
			},
			intro: {
				content: "limited",
			},
		},

		//张飞
		diy_paoxiao: {
			audio: "paoxiao",
			trigger: { player: "shaMiss" },
			forced: true,
			content() {
				player.addTempSkill("diy_paoxiao_damage");
			},
			mod: {
				cardUsable(card, player, num) {
					if (card.name == "sha") return Infinity;
				},
			},
			subSkill: {
				damage: {
					trigger: { source: "damageBegin1" },
					forced: true,
					audio: "paoxiao",
					filter(event, player) {
						return event.card && event.card.name == "sha";
					},
					onremove: true,
					content() {
						trigger.num++;
						player.removeSkill("diy_paoxiao_damage");
					},
					intro: { content: "本回合内下一次使用【杀】造成伤害时令伤害值+1" },
				},
			},
		},
		diy_tishen: {
			audio: "retishen",
			skillAnimation: true,
			animationColor: "soil",
			locked: true,
			trigger: { player: "phaseZhunbeiBegin" },
			filter(event, player) {
				return player.isDamaged();
			},
			async content(event, trigger, player) {
				player.recover(player.maxHp - player.hp);
				player.draw(player.maxHp - player.hp);
			},
		},

		//旧神曹
		lmjunkguixin: {
			trigger: { global: "roundStart", player: "phaseEnd" },
			inherit: "junkguixin",
		},

		//神周瑜
		miniqinyin: {
			audio: "qinyin",
			trigger: { player: "phaseDiscardEnd" },
			direct: true,
			logAudio: index => (typeof index === "number" ? "qinyin" + index + ".mp3" : 2),
			logAudio2: {
				mb_zhouyu: index => (typeof index === "number" ? `qinyin_mb_zhouyu${index}.mp3` : 2),
			},
			filter(event, player) {
				var cards = [];
				player.getHistory("lose", function (evt) {
					if (evt.type == "discard" && evt.getParent("phaseDiscard") == event) {
						cards.addArray(evt.cards2);
					}
				});
				return cards.length > 0;
			},
			async content(event, trigger, player) {
				event.forceDie = true;
				let lose = 0,
					recover = 0,
					draw = 0;
				for (const current of game.filterPlayer()) {
					const attitude = get.attitude(player, current);
					if (attitude > 0) {
						draw += 0.5;
					} else if (attitude < 0) {
						draw -= 0.5;
					}
					if (current.hp < current.maxHp) {
						if (attitude > 0) {
							if (current.hp < 2) {
								lose--;
								recover += 0.5;
							}
							lose--;
							recover++;
						} else if (attitude < 0) {
							if (current.hp < 2) {
								lose++;
								recover -= 0.5;
							}
							lose++;
							recover--;
						}
					} else if (attitude > 0) {
						lose--;
					} else if (attitude < 0) {
						lose++;
					}
				}
				const scores = { 回复体力: recover, 失去体力: lose, 摸牌: draw };
				let choice = "cancel2",
					best = 0;
				for (const key in scores) {
					if (scores[key] > best) {
						best = scores[key];
						choice = key;
					}
				}
				const result = await player
					.chooseControl("回复体力", "失去体力", "摸牌", "cancel2")
					.set("prompt", get.prompt2("miniqinyin"))
					.set("choice", choice)
					.set("ai", () => get.event().choice)
					.forResult();
				if (result.control === "cancel2") {
					return;
				}
				player.logSkill("miniqinyin", null, null, null, [result.control === "失去体力" ? 1 : 2]);
				if (result.control === "摸牌") {
					await game.asyncDraw(game.filterPlayer());
				} else {
					const recoverHp = result.control === "回复体力";
					await game.doAsyncInOrder(game.filterPlayer(), async target => {
						await (recoverHp ? target.recover() : target.loseHp());
					});
				}
			},
			ai: {
				expose: 0.1,
				threaten: 2,
			},
		},

		//神貂蝉
		minimeihun: {
			audio: "meihun",
			trigger: { player: "phaseJieshuBegin", target: "useCardToTargeted" },
			filter(event, player) {
				if (event.name != "phaseJieshu") {
					if (!event.card || event.card.name != "sha") return false;
					const turn = event.getParent(e => e.name == "phase", true);
					const evts = game.getGlobalHistory("useCard", e => {
						if (!e.card || e.card.name != "sha" || !e.targets.includes(player)) return false;
						return e.getParent(p => p.name == "phase", true) === turn;
					});
					if (evts[0] !== event.getParent()) return false;
				}
				return game.hasPlayer(current => current != player && current.countCards("he") > 0);
			},
			async content(event, trigger, player) {
				const targetResult = await player
					.chooseTarget(get.prompt2("minimeihun"), (card, player, target) => target != player && target.countCards("he") > 0)
					.set("ai", target => {
						const player = get.player();
						return -get.sgn(get.attitude(player, target)) * target.countCards("he");
					})
					.forResult();
				if (!targetResult.bool) return;
				const target = targetResult.targets[0];
				player.logSkill("minimeihun", target);
				const suitResult = await player
					.chooseControl(lib.suit.slice(0).reverse())
					.set("prompt", "请声明一个花色")
					.set("ai", () => {
						const target = get.event().target;
						const cards = target.getCards("he");
						const suits = lib.suit.slice(0);
						suits.sort((a, b) => cards.filter(card => get.suit(card) == b).length - cards.filter(card => get.suit(card) == a).length);
						return suits[0];
					})
					.set("target", target)
					.forResult();
				const suit = suitResult.control;
				if (!suit) return;
				player.chat(get.translation(suit + 2));
				game.log(player, "选择了", "#y" + get.translation(suit + 2));
				const cards = target.getCards("he", card => get.suit(card, target) == suit);
				if (cards.length) {
					await target.give(cards, player);
				} else if (target.countCards("h") > 0) {
					await player.gainPlayerCard(target, true, "h", "visible");
				}
			},
			ai: { expose: 0.2 },
		},
		minihuoxin: {
			audio: "huoxin",
			enable: "phaseUse",
			usable: 1,
			filter(event, player) {
				return player.countCards("he") > 0 && game.hasPlayer(target => lib.skill.minihuoxin.filterTarget(null, player, target));
			},
			filterTarget(card, player, target) {
				if (!ui.selected.targets.length) {
					return game.hasPlayer(current => current != target && target.canCompare(current));
				}
				return ui.selected.targets[0].canCompare(target);
			},
			selectTarget: 2,
			multitarget: true,
			multiline: true,
			targetprompt: ["发起人", "拼点目标"],
			filterCard: true,
			position: "he",
			check(card) {
				return 1 / (get.value(card) || 0.5);
			},
			async content(event, trigger, player) {
				const targets = event.targets;
				// 选完到结算之间可能因失去手牌变得不能拼点
				if (!targets[0].canCompare(targets[1])) return;
				const compareResult = await targets[0].chooseToCompare(targets[1]).forResult();
				// 平局时两人都没赢（winner 为空），所以按"不等于 winner"取人
				const losers = targets.filter(target => compareResult.winner !== target).sortBySeat();
				if (!losers.length) return;
				const suitResult = await player
					.chooseControl([...lib.suit.slice(0).reverse(), "cancel2"])
					.set("prompt", "是否声明一个花色，令拼点没赢的角色进行选择？")
					.set("ai", () => {
						const cards = [];
						for (const target of get.event().list) cards.addArray(target.getCards("he"));
						const suits = lib.suit.slice(0);
						suits.sort((a, b) => cards.filter(card => get.suit(card) == b).length - cards.filter(card => get.suit(card) == a).length);
						return suits[0];
					})
					.set("list", losers)
					.forResult();
				const suit = suitResult.control;
				if (!suit || suit == "cancel2") return;
				player.chat(get.translation(suit + 2));
				game.log(player, "选择了", "#y" + get.translation(suit + 2));
				for (const target of losers) {
					player.line(target, "green");
					const cards = target.getCards("he", card => get.suit(card, target) == suit);
					// 没有此花色的牌时 ① 是空操作，直接按 ② 结算
					let index = 1;
					if (cards.length) {
						const chooseResult = await target
							.chooseControl()
							.set("choiceList", [`令${get.translation(player)}获得你所有的${get.translation(suit + 2)}牌`, `直到你的下个回合结束，你不能使用或打出${get.translation(suit + 2)}牌`])
							.set("ai", () => 1)
							.forResult();
						index = chooseResult.index;
					}
					if (index == 0) {
						await player.gain(cards, target, "giveAuto", "bySelf");
					} else {
						// 函数式 expire 会被广播到客机：不能引闭包，期限从 storage 读
						target.addTempSkill("minihuoxin_use", function (event, player, name) {
							if (name != "phaseAfter" || event.player !== player) return false;
							const num = player.storage.minihuoxin_use_end;
							return typeof num == "number" && player.phaseNumber > num;
						});
						if (!target.getStorage("minihuoxin_use").includes(suit)) target.markAuto("minihuoxin_use", [suit]);
						target.storage.minihuoxin_use_end = target.phaseNumber;
					}
				}
			},
			ai: {
				order: 12,
				result: {
					target(player, target) {
						return -target.countCards("h");
					},
				},
			},
			subSkill: {
				use: {
					charlotte: true,
					intro: { name: "惑心", content: "不能使用或打出$花色的牌" },
					// 客机的 mod 读本地 storage：清账必须广播，否则客机一直禁用该花色
					onremove(player) {
						game.broadcastAll(function (player) {
							delete player.storage.minihuoxin_use;
							delete player.storage.minihuoxin_use_end;
						}, player);
					},
					mod: {
						cardEnabled2(card, player) {
							if (player.getStorage("minihuoxin_use").includes(get.suit(card))) return false;
						},
					},
				},
			},
		},

		//微信神诸葛亮
		wechatqixing: {
			audio: "qixing",
			trigger: { player: "dying" },
			round: 1,
			async content(event, trigger, player) {
				// 判定"是否成功"看 judge 函数返回值的正负，judge2 只负责播判定成功的动画
				const result = await player
					.judge(result => (result.number > 7 ? 2 : -2))
					.set("judge2", result => result.number > 7)
					.forResult();
				if (result.bool) await player.recover();
			},
		},
		wechatjifeng: {
			audio: "dawu",
			audioname2: {
				wechat_zhiyin_huangyueying: "wechatjifeng_wechat_zhiyin_huangyueying",
			},
			enable: "phaseUse",
			usable: 1,
			position: "h",
			filterCard: true,
			check(card) {
				return 5 - get.value(card);
			},
			init() {
				lib.onwash.push(() => delete _status.wechatjifeng_notrick);
			},
			async content(event, trigger, player) {
				// cardPile2 第二个参数不写就是从牌堆顶找，要"随机"必须传 random；它只翻牌堆，不含弃牌堆
				const card = get.cardPile2(card => get.type2(card) == "trick", "random");
				if (card) await player.gain(card, "gain2");
				else _status.wechatjifeng_notrick = true;
			},
			ai: {
				order: 8,
				player(player) {
					return _status.wechatjifeng_notrick ? 0 : 1;
				},
			},
			subSkill: {
				wechat_zhiyin_huangyueying: { audio: "ext:活动武将/audio/skill:2" },
			},
		},
		wechattianfa: {
			audio: "kuangfeng",
			marktext: "罚",
			intro: { name2: "罚", content: "mark" },
			group: "wechattianfa_damage",
			trigger: { player: "useCard" },
			filter(event, player) {
				if (!player.isPhaseUsing()) return false;
				if (player.countMark("wechattianfa") >= game.countPlayer()) return false;
				const phase = event.getParent("phaseUse", true);
				const history = player.getHistory("useCard", evt => get.type2(evt.card) == "trick" && evt.getParent("phaseUse", true) === phase);
				return history.indexOf(event) % 2 == 1;
			},
			forced: true,
			locked: false,
			async content(event, trigger, player) {
				player.addMark("wechattianfa", 1);
			},
			subSkill: {
				damage: {
					trigger: { player: "phaseEnd" },
					filter(event, player) {
						return player.hasMark("wechattianfa") && game.hasPlayer(current => current != player);
					},
					async cost(event, trigger, player) {
						const num = player.countMark("wechattianfa");
						event.result = await player
							.chooseTarget([1, num], `${get.prompt("wechattianfa")}<br>对至多${get.cnNumber(num)}名其他角色各造成1点伤害`, lib.filter.notMe)
							.set("ai", target => {
								const player = get.player();
								return get.damageEffect(target, player, player);
							})
							.forResult();
					},
					async content(event, trigger, player) {
						const targets = event.targets.sortBySeat();
						for (const target of targets) await target.damage();
					},
				},
			},
		},

		//虎翼徐荣
		xr_huyi: {
			trigger: {
				global: "phaseBefore",
				player: "enterGame",
			},
			forced: true,
			locked: true,
			filter(event, player) {
				if (
					game.hasPlayer(function (current) {
						return current.countCards("hej", "huyi");
					})
				)
					return false;
				return event.name != "phase" || game.phaseNumber == 0;
			},
			async content(event, trigger, player) {
				const card = game.createCard2("huyi", "spade", 11);
				await player.gain([card], "gain2");
			},
		},

		//神武再世
		shenwuzaishi: {
			trigger: {
				global: "phaseBefore",
				player: "enterGame",
			},
			forced: true,
			locked: false,
			filter(event, player) {
				// 卡牌包「神武再世」关闭时，这些武将不再提供该包的牌
				return lib.config.cards.includes("swCard") && (event.name != "phase" || game.phaseNumber == 0) && !player.storage.shenwuzaishi;
			},
			async content(event, trigger, player) {
				let list;
				switch (player.name) {
					case "sw_guanyu":
					case "sw_tw_guanyu":
						list = ["sw_guilongzhanyuedao", "mj_guilongzhanyuedao", "mj_mengyanchitu"];
						break;
					case "sw_lvmeng":
					case "sw_tw_lvmeng":
						list = ["sw_guofengyupao", "mj_shengguangbaiyi"];
						break;
					case "sw_zhugeliang":
					case "sw_wechat_zhugeliang":
						list = ["sw_qimenbagua", "mj_qixingpao"];
						break;
					case "sw_zhouyu":
						list = ["sw_chiyanzhenhunqin", "mj_zhenhunqin"];
						break;
					case "sw_caocao":
						list = ["sw_juechenjinge"];
						break;
					case "sw_lvbu":
						list = ["sw_xiuluolianyuji", "mj_xieshenmianju"];
						break;
					case "sw_zhaoyun":
						list = ["sw_chixueqingfeng", "mj_yinyueqiang"];
						break;
					case "sw_simayi":
					case "sw_xinsimayi":
						list = ["sw_xuwangzhimian"];
						break;
					case "sw_luxun":
						list = ["sw_qicaishenlu"];
						break;
					case "sw_liubei":
						list = ["sw_luanfenghemingjian"];
						break;
					case "sw_zhangliao":
						list = ["sw_xingtianpojunfu"];
						break;
					case "sw_ganning":
						list = ["sw_jinwuluorigong"];
						break;
					case "sw_zhenji":
						list = ["sw_lingsheji"];
						break;
					case "sw_caopi":
						list = ["sw_shanrangzhaoshu"];
						break;
					case "sw_zhangjiao":
						list = ["sw_sanshou"];
						break;
					case "sw_diaochan":
						list = ["mj_baihuaqun"];
						break;
				}
				if (!list) return;
				const result = await player
					.chooseButton(["请选择你的初始神武", [list, "vcard"]], true)
					// ai 也会在客机本地跑，不能引 content 的闭包：优选牌名挂在事件上
					.set("prefer", list[0])
					.set("ai", button => (button.link[2] == get.event().prefer ? 2 : 1))
					.forResult();
				// 原 step 边界有终止检查，合并成单个 async 后要自己补
				if (!result.bool || player.isOut() || player.isDead()) return;
				let card;
				switch (result.links[0][2]) {
					case "sw_guilongzhanyuedao":
						card = game.createCard2("sw_guilongzhanyuedao", "spade", 5);
						lib.inpile.add("sw_guilongzhanyuedao");
						break;
					case "mj_guilongzhanyuedao":
						card = game.createCard2("mj_guilongzhanyuedao", "diamond", 5);
						lib.inpile.add("mj_guilongzhanyuedao");
						break;
					case "mj_mengyanchitu":
						card = game.createCard2("mj_mengyanchitu", "diamond", 13);
						lib.inpile.add("mj_mengyanchitu");
						break;
					case "sw_guofengyupao":
						card = game.createCard2("sw_guofengyupao", "spade", 9);
						lib.inpile.add("sw_guofengyupao");
						break;
					case "mj_shengguangbaiyi":
						card = game.createCard2("mj_shengguangbaiyi", "heart", 6);
						lib.inpile.add("mj_shengguangbaiyi");
						break;
					case "sw_qimenbagua":
						card = game.createCard2("sw_qimenbagua", "club", 2);
						lib.inpile.add("sw_qimenbagua");
						break;
					case "mj_qixingpao":
						card = game.createCard2("mj_qixingpao", "heart", 1);
						lib.inpile.add("mj_qixingpao");
						break;
					case "sw_chiyanzhenhunqin":
						card = game.createCard2("sw_chiyanzhenhunqin", "diamond", 1);
						lib.inpile.add("sw_chiyanzhenhunqin");
						break;
					case "mj_zhenhunqin":
						card = game.createCard2("mj_zhenhunqin", "club", 3);
						lib.inpile.add("mj_zhenhunqin");
						break;
					case "sw_juechenjinge":
						card = game.createCard2("sw_juechenjinge", "spade", 5);
						lib.inpile.add("sw_juechenjinge");
						break;
					case "sw_xiuluolianyuji":
						card = game.createCard2("sw_xiuluolianyuji", "diamond", 12);
						lib.inpile.add("sw_xiuluolianyuji");
						break;
					case "mj_xieshenmianju":
						card = game.createCard2("mj_xieshenmianju", "diamond", 6);
						lib.inpile.add("mj_xieshenmianju");
						break;
					case "sw_chixueqingfeng":
						card = game.createCard2("sw_chixueqingfeng", "spade", 6);
						lib.inpile.add("sw_chixueqingfeng");
						break;
					case "mj_yinyueqiang":
						card = game.createCard2("mj_yinyueqiang", "diamond", 12);
						lib.inpile.add("mj_yinyueqiang");
						break;
					case "sw_xuwangzhimian":
						card = game.createCard2("sw_xuwangzhimian", "club", 4);
						lib.inpile.add("sw_xuwangzhimian");
						break;
					case "sw_qicaishenlu":
						card = game.createCard2("sw_qicaishenlu", "heart", 13);
						lib.inpile.add("sw_qicaishenlu");
						break;
					case "sw_luanfenghemingjian":
						card = game.createCard2("sw_luanfenghemingjian", "spade", 2);
						lib.inpile.add("sw_luanfenghemingjian");
						break;
					case "sw_xingtianpojunfu":
						card = game.createCard2("sw_xingtianpojunfu", "diamond", 5);
						lib.inpile.add("sw_xingtianpojunfu");
						break;
					case "sw_jinwuluorigong":
						card = game.createCard2("sw_jinwuluorigong", "heart", 5);
						lib.inpile.add("sw_jinwuluorigong");
						break;
					case "sw_lingsheji":
						card = game.createCard2("sw_lingsheji", "club", 12);
						lib.inpile.add("sw_lingsheji");
						break;
					case "sw_shanrangzhaoshu":
						card = game.createCard2("sw_shanrangzhaoshu", "spade", 13);
						lib.inpile.add("sw_shanrangzhaoshu");
						break;
					case "sw_sanshou":
						card = game.createCard2("sw_sanshou", "diamond", 12);
						lib.inpile.add("sw_sanshou");
						break;
					case "mj_baihuaqun":
						card = game.createCard2("mj_baihuaqun", "spade", 2);
						lib.inpile.add("mj_baihuaqun");
						break;
				}
				if (!card) return;
				player.storage.shenwuzaishi = card;
				await player.chooseUseTarget(card, "nopopup", true);
			},
			group: "shenwuzaishi_equip",
			subSkill: {
				equip: {
					trigger: { player: "phaseZhunbeiBegin" },
					forced: true,
					filter(event, player) {
						const card = player.storage.shenwuzaishi;
						return card && card.isInPile() && player.hasUseTarget(card) && game.roundNumber <= 3;
					},
					async content(event, trigger, player) {
						await player.chooseUseTarget(player.storage.shenwuzaishi, "nopopup", true);
					},
				},
			},
		},

		hf_zhiti: {
			audio: "drlt_zhiti",
			trigger: {
				player: ["phaseUseBegin", "phaseEnd", "phaseDrawBegin2", "damageEnd"],
				global: ["juedouAfter", "chooseToCompareAfter", "compareMultipleAfter"],
			},
			forced: true,
			filter(event, player, name) {
				if (name == "phaseDrawBegin2") {
					return !event.numFixed;
				}
				if (name == "phaseUseBegin" || name == "phaseEnd") {
					const targets = game.filterPlayer(current => current != player && player.inRange(current));
					if (!targets.length || !targets.every(current => current.isDamaged())) {
						return false;
					}
					if (name == "phaseUseBegin") {
						return !!get.cardPile2(card => get.is.damageCard(card));
					}
					return game.hasPlayer(current => current != player && current.countEnabledSlot() > 0);
				}
				if (!player.hasDisabledSlot()) {
					return false;
				}
				if (name == "damageEnd") {
					return true;
				}
				if (![event.player, event.target].includes(player)) {
					return false;
				}
				if (name == "juedouAfter") {
					return !!event.turn && event.turn !== player;
				}
				if (event.preserve) {
					return false;
				}
				return player === event.player ? event.num1 > event.num2 : event.num1 < event.num2;
			},
			async content(event, trigger, player) {
				if (event.triggername == "phaseDrawBegin2") {
					trigger.num += game.countPlayer(current => current.isDamaged());
					return;
				}
				if (event.triggername == "phaseUseBegin") {
					const card = get.cardPile2(cardx => get.is.damageCard(cardx));
					if (card) {
						game.log(player, "获得了一张牌");
						await player.gain({ cards: [card], animate: "draw" });
					}
					return;
				}
				if (event.triggername == "phaseEnd") {
					const result = await player
						.chooseTarget(
							"止啼：请选择一名其他角色，废除其一个装备栏",
							true,
							(card, player, target) => target != player && target.countEnabledSlot() > 0,
							target => -get.attitude(get.player(), target)
						)
						.forResult();
					const { targets } = result;
					const ai = (event, receiver, list) => {
						const cards = receiver.getCards("e");
						const may = list.filter(slot => cards.some(card => get.subtypes(card).includes(slot)));
						return (may.length ? may : list).randomGet();
					};
					await targets[0].chooseToDisable({ source: player, ai });
					return;
				}
				await player.chooseToEnable();
			},
			mod: {
				maxHandcard(player, num) {
					return num + game.countPlayer(current => current.isDamaged());
				},
				cardUsable(card, player, num) {
					if (card.name == "sha") {
						return num + game.countPlayer(current => current.isDamaged());
					}
				},
			},
			global: "g_hf_zhiti",
		},
		g_hf_zhiti: {
			mod: {
				maxHandcard(player, num) {
					if (player.isDamaged()) {
						return num - game.countPlayer(current => current != player && current.hasSkill("hf_zhiti") && current.inRange(player));
					}
				},
			},
		},
	},
	//翻译
	translate: {
		onlyOL_old: "怀旧·OL专属",
		clan_old: "怀旧·门阀士族",
		sp_old: "怀旧·璀璨星河",

		refresh_old: "怀旧·界限突破",
		huicui_old: "怀旧·群英荟萃",
		sp2_old: "怀旧·系列专属",
		xianding_old: "怀旧·限定专属",

		shiji_old: "怀旧·始计篇",
		mobile_old: "怀旧·移动版",
		sb_old: "怀旧·谋攻篇",
		bingshi_old: "怀旧·兵势篇",

		tw_old: "怀旧·海外",

		collab_old: "怀旧·联动",
		huaijiu_old: "怀旧·怀旧",
		newjiang_old: "怀旧·新一将成名",
		offline_old: "怀旧·线下",

		//OL武将
		//OL专属
		old_dm_sunquan: "旧魔孙权",
		old_dm_sunquan_prefix: "旧|魔",
		old_oltianen: "天恩",
		old_oltianen_info: `锁定技。你使用牌指定唯一目标后：若本轮你与其选择的“权御”效果不同，你随机弃置其一张牌，对其发动一次${get.poptip("olquanyu")}；若与你相同，你从牌堆获得一张不计入手牌上限的【杀】，若其不为你，此技能本回合失效。`,
		old_olqiangang: "乾纲",
		old_olqiangang_info: `出牌阶段，你可${get.poptip("rule_rumo")}，失去${get.poptip("old_oltianen")}，然后本局你使用指定唯一目标的【杀】均执行目标所选择过的所有“权御”效果。`,

		old_ol_sb_zhangrang: "旧OL谋张让",
		old_ol_sb_zhangrang_prefix: "旧|OL谋",
		old_olsblucun: "赂存",
		old_olsblucun_info: "每回合限一次，你可以视为使用一张本轮未以此法使用过的基本牌或普通锦囊牌。此牌结算完毕后，当前回合角色将一张手牌置于你的武将牌上，称为“赂”；本回合结束时，你将一张“赂”置入弃牌堆并摸一张牌（若你本回合因此技能使用的牌名包含你选择移去的“赂”的牌名，则你额外摸一张牌）。",
		old_olsbtuisheng: "蜕生",
		old_olsbtuisheng_info: `限定技。准备阶段或当你进入濒死状态时，你可以重置你本轮${get.poptip("old_olsblucun")}使用过的牌名，然后你选择一项并回复1点体力：①将所有手牌置于你的武将牌上，称为“赂”。②令当前回合角色获得你的所有“赂”且你回复1点体力。`,

		old_ol_sb_yl_luzhi: "旧OL谋卢植",
		old_ol_sb_yl_luzhi_prefix: "旧|OL谋",
		old_olsibing: "司兵",
		old_olsibing_info: "①当你使用伤害牌指定唯一目标时，你可以弃置任意张红色牌令目标弃置等量红色手牌，否则不能响应该牌。②以你为目标的伤害牌结算完成后，若未对你造成伤害，你可以弃置一张黑色牌并视为使用一张【杀】。",
		old_olliance: "敛策",
		old_olliance_info: "每回合限一次，当你的手牌数变化后，若为全场最少，你可将手牌摸至体力上限，然后本回合下一次有角色造成伤害时，此伤害+1。",

		old_ol_sb_dengai: "旧OL谋邓艾",
		old_ol_sb_dengai_prefix: "旧|OL谋",
		old_olsbjiewan: "解腕",
		old_olsbjiewan_info: "①每个准备阶段，你可以减少1点体力上限或移去两张“谷”，然后将一张手牌当无距离限制的【顺手牵羊】使用。②每个结束阶段，若你的手牌数与“谷”的数量相同且你的体力上限不为全场唯一最高，你增加1点体力上限。",

		oldx_ol_sb_dengai: "废OL谋邓艾",
		oldx_ol_sb_dengai_prefix: "废|OL谋",
		oldx_olsbjiewan: "解腕",
		oldx_olsbjiewan_info: "出牌阶段限一次，你可以减1点体力上限以检索一张伤害类锦囊，然后你可令手牌中的一张伤害牌于本回合内造成的伤害+1。",
		old_olsbpixian: "僻险",
		old_olsbpixian_info: "锁定技。出牌阶段结束时，若你的体力值不为全场最高，你加1点体力上限或回复1点体力。",

		old_ol_sb_dongzhuo: "旧OL谋董卓",
		old_ol_sb_dongzhuo_prefix: "旧|OL谋",
		old_olguanbian: "观变",
		old_olguanbian_info: `锁定技。①游戏开始时，你的手牌上限、其他角色计算与你的距离、你计算与其他角色的距离+X（X为游戏人数）。②第二轮游戏开始时，或当你发动${get.poptip("olxiongni")}或${get.poptip("old_olfengshang")}后，你失去〖观变〗。`,
		old_olfengshang: "封赏",
		old_olfengshang_info: "出牌阶段限一次或当一名角色进入濒死状态时，你可以将两张本回合进入弃牌堆中的花色相同的牌分配给等量角色。若你未以此法获得牌，你视为使用一张不计入次数的【酒】。",

		old_ol_madai: "旧OL界马岱",
		old_ol_madai_prefix: "旧|OL界",
		old_olqianxi: "潜袭",
		old_olqianxi_info: "准备阶段，你可以摸一张牌并展示一张牌。若如此做，距离为1的其他角色本回合不能使用或打出与此牌颜色相同的手牌，你本回合使用此牌造成的伤害+1。",

		old_ol_liubiao: "旧OL界刘表",
		old_ol_liubiao_prefix: "旧|OL界",
		old_olzishou: "自守",
		old_olzishou_info: "摸牌阶段，你可以多摸X张牌，你以此法摸牌的结束阶段，若你本回合对其他角色造成过伤害，你弃置X张牌（X为全场势力数）。",
		old_olzongshi: "宗室",
		old_olzongshi_info: "锁定技。①你的手牌上限+X（X为全场势力数）。②每种势力限一次，当其他角色对你造成伤害时，你防止此伤害并令其摸一张牌。",

		old_ol_wangyi: "旧OL界王异",
		old_ol_wangyi_prefix: "旧|OL界",
		old_olzhenlie: "贞烈",
		old_olzhenlie_info: `当你成为其他角色使用的【杀】或非延时锦囊牌的目标后，你可以失去1点体力令此牌对你无效，然后选择一项：1.获得使用者的一张牌；2.发动一次${get.poptip("olmiji")}。`,

		old_ol_chengpu: "旧OL界程普",
		old_ol_chengpu_prefix: "旧|OL界",
		old_olchunlao: "醇醪",
		old_olchunlao_info: [
			"当你或你的上下家的【杀】因弃置进入弃牌堆后，你将位于弃牌堆的这些牌称为“醇”置于武将牌上。",
			"一名角色处于濒死状态时，你可以将一张“醇”置入弃牌堆，然后令其视为使用一张【酒】。",
			"当一名角色失去体力后，你可以获得至多两张“醇”。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_ol_yufan: "旧OL界虞翻",
		old_ol_yufan_prefix: "旧|OL界",
		old_olzongxuan: "纵玄",
		old_olzongxuan_info: "当你或你的上家因弃置而失去牌后，你可以将位于弃牌堆的这些牌中的任意牌以任意顺序置于牌堆顶。",
		old_olzhiyan: "直言",
		old_olzhiyan_info: "你或你的上家的结束阶段，你可以令一名角色正面朝上摸一张牌，然后若此牌：为装备牌，则其使用此牌并回复1点体力；不为装备牌且其体力值不小于你，则其失去1点体力。",

		old_shen_caopi: "旧神曹丕",
		old_shen_caopi_prefix: "旧|神",
		old_chuyuan: "储元",
		old_chuyuan_info: "一名角色受到伤害后，若你武将牌上「储」的数量小于体力上限，你可以令其摸一张牌。然后其将一张手牌置于你的武将牌上，称为「储」。",
		old_dengji: "登极",
		old_dengji_info: `觉醒技。准备阶段，若你武将牌上的「储」数不小于3，则你减1点体力上限并获得所有「储」，然后获得技能${get.poptip("old_tianxing")}和${get.poptip("new_rejianxiong")}。`,
		old_tianxing: "天行",
		old_tianxing_info: `觉醒技。准备阶段，若你武将牌上的「储」数不小于3，则你减1点体力上限并获得所有「储」，然后失去技能${get.poptip("old_chuyuan")}，选择获得以下技能中的一个：${get.poptip("rerende")}/${get.poptip("rezhiheng")}/${get.poptip("olluanji")}/${get.poptip("olfangquan")}。`,

		//门阀士族
		old_clan_xuncai: "旧族荀采",
		old_clan_xuncai_prefix: "旧|族",
		old_clanlieshi: "烈誓",
		old_clanlieshi_info: "出牌阶段，你可以执行其中一项：“受到1点火焰伤害并废除判定区；弃置手牌中的所有【闪】；弃置手牌中的所有【杀】”，然后你令一名其他角色选择执行另一项（不能选择无法执行的选项）。",

		old_clan_xunyu: "旧族荀彧",
		old_clan_xunyu_prefix: "旧|族",
		old_clandingan: "定安",
		old_clandingan_info: "锁定技。你使用牌后，若本回合此前有角色使用过同名牌，你与不为此牌目标的任意其他角色各摸一张牌，然后令因此摸牌的其他角色中手牌最多的角色执行一项：1.受到你造成的1点伤害；2.随机弃置手牌中最多的同名牌。",
		old_clanfuning: "抚宁",
		old_clanfuning_info: "每回合你的体力值首次变化后，可以将至少X张牌交给一名其他角色（X为你已损失体力值且至少为1），若你交出的牌：颜色均相同，你回复1点体力；数量大于本回合受到过伤害的角色数，你将手牌调整至体力上限。",

		old_clan_xunshi: "旧族荀莳",
		old_clan_xunshi_prefix: "旧|族",
		old_clanxsyingxiang: "萦香",
		old_clanxsyingxiang_info: `锁定技。当其他角色获得你的牌后，将此牌称为“萦香”牌。当有角色失去“萦香”牌后，你和手牌中有“萦香”牌的角色各摸一张牌。若不因使用而失去，你发动一次${get.poptip("clanqingjue")}（每轮限一次）。`,

		old_clan_xunshuang: "旧族荀爽",
		old_clan_xunshuang_prefix: "旧|族",
		old_clanyangji: "佯疾",
		old_clanyangji_info: "准备阶段，或你体力值变化过的回合结束时，你可以展示所有手牌，然后依次使用其中的黑色牌，直到你以此法无法使用或造成伤害。然后若以此法使用的最后一张为黑桃牌，你将之作为【乐不思蜀】置于当前回合角色的判定区。",
		old_clandandao: "耽道",
		old_clandandao_info: "锁定技。你判定后，当前回合角色本回合手牌上限+3。",
		old_clanqingli: "清励",
		old_clanqingli_info: "锁定技。每回合结束时，你将手牌摸至手牌上限（至多摸五张）。",

		old_clan_hanrong: "旧族韩融",
		old_clan_hanrong_prefix: "旧|族",
		old_lianhe: "连和",
		old_lianhe_info: "出牌阶段限一次，你可以横置两名未被横置的角色并令其同时选择一项：1.令你摸一张牌；2.令你获得其一张牌并翻面。其下个出牌阶段结束时，其重复进行上述选择，直到其本次选择的选项序号总和大于X（X为其此阶段内获得牌的总数，且至多为5）。",
		old_huanjia: "缓颊",
		old_huanjia_info: "出牌阶段限一次，你可以拼点，赢的男性角色下次发动“出牌阶段限一次”的技能后复原之。",
		old_clanxumin: "恤民",
		old_clanxumin_info: "宗族技，限定技，出牌阶段，你可以视为对任意名其他角色使用一张【五谷丰登】。",

		old_clan_hanshao: "旧族韩韶",
		old_clan_hanshao_prefix: "旧|族",
		old_fangzhen: "放赈",
		old_fangzhen_info: "出牌阶段限一次，你可以横置一名角色，将手牌数摸至X张并交给其任意张牌，然后若本次为你第X次发动此技能，你翻面（X为其座位号）。",
		old_liuju: "留驹",
		old_liuju_info: "出牌阶段限一次，你可以与一名角色A拼点并使用拼点牌中的非基本牌。然后若你没赢或你与A相互之间的距离发生了变化，你复原武将牌或武将牌上的一个技能。",

		old_clan_wangmingshan: "旧族王明山",
		old_clan_wangmingshan_prefix: "旧|族",
		old_clantanque: "弹雀",
		old_clantanque_info: "每回合限一次。当你使用牌结算结束后，你可以对一名体力值为X且不为0的角色造成1点伤害（X为此牌点数与你上一张使用的牌的点数之差）。",
		old_clanshengmo: "剩墨",
		old_clanshengmo_info: "当你需要使用一张未以此法使用过的基本牌时，你可以获得一张于本回合进入弃牌堆且点数不为这些牌中最大且不为这些牌中最小的牌，视为你使用需要使用的牌。",

		old_clan_zhonghui: "旧族钟会",
		old_clan_zhonghui_prefix: "旧|族",
		old_clanyuzhi: "迂志",
		old_clanyuzhi_info: `锁定技。①每轮开始时，你展示一张手牌，然后摸X张牌（X为此牌牌名字数）。②每轮结束时，若你本轮使用的牌数或你上一轮因〖迂志〗摸的牌数小于你本轮因〖迂志〗摸的牌数，你失去1点体力或失去${get.poptip("clanbaozu")}。`,
		old_clanxieshu: "挟术",
		old_clanxieshu_info: "当你使用牌造成伤害后，或受到来自牌造成的伤害后，你可以弃置Y张牌并摸你已损失体力值张牌（Y为此牌牌名字数）。",

		old_clan_yangxiu: "旧族杨修",
		old_clan_yangxiu_prefix: "旧|族",
		old_clanjiewu: "捷悟",
		old_clanjiewu_info: "出牌阶段开始时，你可以令一名角色的手牌此阶段始终对你可见。然后你此阶段使用牌指定目标后，你可以展示「捷悟」角色一张手牌，若：两张牌花色相同，你摸一张牌，若此牌本回合以此法展示过的次数大于1，你将你与其之中手牌较多的角色一张牌置于牌堆顶（若该角色为你，则改为将你的一张牌置于牌堆顶）。",
		old_clangaoshi: "高视",
		old_clangaoshi_info: `结束阶段，你可以亮出牌堆顶X张牌（X为本回合你发动${get.poptip("old_clanjiewu")}的次数），然后你可以使用其中任意张你本回合出牌阶段未使用过的牌名的牌，若你因此使用了所有亮出牌，你摸两张牌。`,

		//璀璨星河
		old_zhangqiying: "旧张琪瑛",
		old_zhangqiying_prefix: "旧",
		old_falu: "法箓",
		old_falu_info: "锁定技。①游戏开始时，你获得「紫薇」「后土」「玉清」「勾陈」标记。②你成为牌的目标或你的牌因弃置而进入弃牌堆后，你根据这些牌的花色获得对应的未拥有的标记：黑桃，「紫薇」；梅花，「后土」；红桃，「玉清」；方块，「勾陈」。",
		old_dianhua: "点化",
		old_dianhua_info: `准备阶段或结束阶段，你可以观看牌堆顶四张牌，然后获得其中一张花色已被${get.poptip("old_falu")}记录的牌，将其余牌以任意顺序放回牌堆顶或牌堆底。`,
		old_zhenyi: "真仪",
		old_zhenyi_info: "你可以在以下时机弃置相应的标记来发动以下效果：一名角色的判定牌生效前，你可以弃置1枚「紫薇」，然后将判定结果改为任意花色且点数为5；你可以弃置1枚「后土」，视为使用一张【桃】；当你造成伤害时，你可以弃置1枚「玉清」，然后令此伤害+1；当你受到伤害后，你可以弃置1枚「勾陈」，然后你从牌堆中随机获得三种类型的牌各一张。",

		old_ol_peixiu: "旧裴秀",

		old_ol_yangfeng: "旧OL杨奉",
		old_ol_yangfeng_prefix: "旧|OL",
		old_olqujia: "驱驾",
		old_olqujia_info: "锁定技。回合结束后，若你本回合未杀死角色，你选择一项：1.执行一个额外回合，若此回合内你未杀死角色，你失去此技能并摸X张牌；2.令你本局游戏使用【杀】的次数+1并获得一张【杀】（X为你执行过的回合数且至多为你的体力上限）。",

		old_kongshu: "旧孔淑",

		old_ol_xuelingyun: "旧OL薛灵芸",
		old_ol_xuelingyun_prefix: "旧|OL",
		old_olsiqi: "思泣",
		old_olsiqi_info: "你的红色牌进入弃牌堆时，将之置于牌堆底。当你受到伤害后，你可以亮出牌堆底至多五张连续的红色牌，使用其中【桃】、【无中生有】与装备牌（可指定其他角色为目标），然后你摸剩余不可使用的牌数张牌。",

		old_ol_nanhualaoxian: "旧OL南华老仙",
		old_ol_nanhualaoxian_prefix: "旧|OL",
		old_olhedao: "合道",
		old_olhedao_info: `锁定技。①游戏开始时，你可至多拥有两册${get.poptip("old_olhedao_faq")}。②你的首次濒死结算后，你可至多拥有三册${get.poptip("old_olhedao_faq")}。`,
		old_olhedao_faq: "“天书”",
		old_olhedao_faq_info: "关于“天书”：<li>“天书”为随机三个时机和三个效果中各选择一个组成的技能，且时机等级越高，效果等级越高。<li>“天书”初始为未翻开状态，发动一次后翻开此“天书”（未翻开的“天书”技能对其他角色不可见）。<li>“天书”至多可发动三次，交给其他角色后至多可发动一次，“天书”次数用尽后失去此“天书”。<li>一名角色可至多拥有一册“天书”。",
		old_olqingshu: "青书",
		old_olqingshu_info: `锁定技。游戏开始时/准备阶段/结束阶段，你书写一册${get.poptip("old_olhedao_faq")}。`,
		old_olshoushu: "授术",
		old_olshoushu_info: `出牌阶段限一次，你可以将一册未翻开的${get.poptip("old_olhedao_faq")}交给一名其他角色。`,

		old_ol_qianzhao: "旧OL牵招",
		old_ol_qianzhao_prefix: "旧|OL",
		old_olkuansai: "款塞",
		old_olkuansai_info: "当一张牌指定第一个目标后，若目标数不小于你的体力值，你可以令其中一个目标选择一项：1.交给你一张牌；2.令你回复1点体力。",

		old_ruiji: "旧OL芮姬",
		old_ruiji_prefix: "旧|OL",
		old_qiaoli: "巧力",
		old_qiaoli_info: "出牌阶段，你可以将一张装备牌当作【决斗】使用。若此牌：为武器，此牌结算后你摸等同于其攻击范围的牌，并可以将这些牌分配给任意角色；不为武器，此【决斗】不可被响应。",
		old_qingliang: "清靓",
		old_qingliang_info: "每回合限一次，当你成为其他角色使用的基本牌或普通锦囊牌的目标时，你可展示所有手牌，然后选择一项：1.你与其各摸一张牌，2.取消此目标，然后弃置你手牌中一种花色的所有牌。",

		old_zhugejin: "旧诸葛瑾",
		old_zhugejin_prefix: "旧",

		old_sp_sunce: "旧SP孙策",
		old_sp_sunce_prefix: "旧|SP",

		old_ol_pengyang: "旧彭羕",
		old_ol_pengyang_prefix: "旧",
		old_oltuishi: "侻失",
		old_oltuishi_info: "锁定技。①你不能使用【无懈可击】。②当你使用点数为字母的牌后，你摸两张牌，且你使用的下一张牌无距离和次数限制。",

		old_ol_feiyi: "旧费祎",
		old_ol_feiyi_prefix: "旧",
		old_hezhong: "和衷",
		old_hezhong_info: "每回合每项限一次，当你的手牌数变为1后，你可以展示此唯一手牌并摸一张牌，然后你选择一项：①本回合使用点数大于此牌的点数的普通锦囊牌额外结算一次。②本回合使用点数小于此牌的点数的普通锦囊牌额外结算一次。",

		old_ol_hujinding: "旧胡金定",
		old_ol_hujinding_prefix: "旧",
		old_olchongshen: "重身",
		old_olchongshen_info: "当你获得牌时，本轮这些牌不计入手牌上限且可以当【闪】使用。",

		old_ol_luyusheng: "旧陆郁生",
		old_ol_luyusheng_prefix: "旧",
		old_olcangxin: "藏心",
		old_olcangxin_info: "锁定技。①当你受到伤害时，你观看牌堆底的三张牌并弃置其中任意张牌，然后此伤害-X。②摸牌阶段开始时，你展示牌堆底的三张牌，然后摸X张牌（X为其中红桃牌的数量）。",

		old_wangyan: "旧王衍",
		old_wangyan_prefix: "旧",
		old_cihuang: "雌黄",
		old_cihuang_info: "当有牌被抵消后，若此牌的目标数为1且此牌的使用者A为当前回合角色，则你可以视为对A使用一张你本轮内未以此法使用过的任意属性的【杀】或单目标锦囊牌（无距离限制且不可被响应）。",
		old_sanku: "三窟",
		old_sanku_info: "锁定技。当你进入濒死状态时，你减1点体力上限并将体力回复至体力上限。",

		old_zhanghua: "旧张华",
		old_zhanghua_prefix: "旧",

		old_tengfanglan: "旧OL滕芳兰",
		old_tengfanglan_prefix: "旧|OL",
		old_luochong: "落宠",
		old_luochong_given: "落宠",
		old_luochong_info: "准备阶段或当你受到伤害后，你可以选择一项：" + [
			"令一名角色回复1点体力",
			"令一名角色失去1点体力",
			"令一名角色弃置两张牌",
			"令一名角色摸两张牌并可以将这些牌分配任意名角色（每轮每项各限一次）",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_aichen: "哀尘",
		old_aichen_info: `锁定技。当你进入濒死状态时，若${get.poptip("old_luochong")}中剩余选项数大于1，你将体力回复至1点，执行并移去其中一项。`,

		//新杀武将
		//界限突破
		old_xin_zhonghui: "旧界钟会",
		old_xin_zhonghui_prefix: "旧|界",
		old_xinquanji: "权计",
		old_xinquanji_info: "①当你受到1点伤害后，或其他角色不因你的赠予而获得你的牌后，你可以摸一张牌，然后将一张手牌置于武将牌上，称为“权”。②你的手牌上限+X（X为“权”的数量）。",
		old_xinzili: "自立",
		old_xinzili_info: `觉醒技。准备阶段，若你的“权”数大于2，则你回复1点体力并摸两张牌，减1点体力上限并获得${get.poptip("old_xinpaiyi")}。`,
		old_xinpaiyi: "排异",
		old_xinpaiyi_backup: "排异",
		old_xinpaiyi_info: "出牌阶段每项各限一次，你可移去一张“权”并选择一项：①令一名角色摸X张牌。②对至多X名角色各造成1点伤害。（X为“权”数）。",

		old_dc_xushu: "旧界徐庶",
		old_dc_xushu_prefix: "旧|界",
		old_rezhuhai: "诛害",
		old_rezhuhai_info: "其他角色的结束阶段，若其本回合造成过伤害，你可以视为对其使用一张【杀】或【过河拆桥】。",

		old_re_caorui: "旧界曹叡",
		old_re_caorui_prefix: "旧|界",

		old_re_zhangchunhua: "旧界张春华",
		old_re_zhangchunhua_prefix: "旧|界",

		//群英荟萃
		old_yinfuren: "旧新杀尹夫人",
		old_yinfuren_prefix: "旧|新杀",
		old_dcyongbi: "拥嬖",
		old_dcyongbi_info: `限定技。出牌阶段，你可以将所有手牌交给一名其他男性角色。你将${get.poptip("dcyingyu")}的发动时机改为“准备阶段和结束阶段开始时”。然后若这些牌中包含的花色数：大于1，则你与其本局游戏的手牌上限+2；大于2，则当你或其于本局游戏内受到大于1的伤害时，此伤害-2。`,

		old_dc_zhangmancheng: "旧新杀张曼成",
		old_dc_zhangmancheng_prefix: "旧|新杀",
		old_dclvecheng: "掠城",
		old_dclvecheng_info: "出牌阶段限一次。你可以选择一名其他角色，你于本回合对其使用【杀】无次数限制。然后回合结束时，其展示所有手牌，若其中有【杀】，其可以选择对你依次使用其中所有的【杀】。",

		old_dc_muludawang: "旧新杀木鹿大王",
		old_dc_muludawang_prefix: "旧|新杀",
		old_dczhoufa: "咒法",
		old_dczhoufa_info: "出牌阶段限一次，你可以将一张非基本牌当无次数限制且不计入次数的伤害牌使用，此牌造成的伤害为雷电伤害。",

		old_dc_weifeng: "旧新杀魏讽",
		old_dc_weifeng_prefix: "旧|新杀",
		old_dczhuguo: "蛀国",
		old_dczhuguo_info: "锁定技。牌堆牌数量增加后，你从牌堆底摸两张牌。",

		old_chengui: "旧陈珪",
		old_chengui_prefix: "旧",
		old_yingtu: "营图",
		old_yingtu_info: "①当你的上家/下家于摸牌阶段外获得牌后，你可以获得其一张牌，然后将一张牌交给你的下家/上家。②当你的上家/下家使用【杀】或【决斗】指定第一个目标时，若目标角色不包含你和你的下家/你和你的上家，则你可以取消此牌的所有目标，然后将此牌目标改为你的下家/上家。",
		old_congshi: "从势",
		old_congshi_info: "锁定技。①体力值最大的角色对你的上家和下家使用牌无距离限制。②有角色使用因〖从势①〗增加距离的牌对你的上家或下家造成伤害后，你回复1点体力。",

		old_dc_zhugejun: "旧新杀诸葛均",
		old_dc_zhugejun_prefix: "旧|新杀",
		old_dcgumai: "孤脉",
		old_dcgumai_info: "每回合限一次，你造成或受到伤害时，若你有手牌，你可以展示所有手牌并令此伤害+1/-1。若展示的牌花色均相同，你可以弃置一张手牌令此技能视为未发动过。",

		old_dc_xiahouxuan: "旧新杀夏侯玄",
		old_dc_xiahouxuan_prefix: "旧|新杀",
		old_dcyizheng: "议政",
		old_dcyizheng_info: "你的回合开始和结束时，你可与任意名其他角色各展示一张手牌，若展示的牌类型均相同，你可将这些牌交给一名角色，否则，你弃置这些牌。",
		old_dcguilin: "归林",
		old_dcguilin_info: `限定技。出牌阶段或你进入濒死状态时，你可以将体力回复至体力上限，然后失去${get.poptip("old_dcyizheng")}并修改${get.poptip("dcboxuan")}。`,

		old_dc_sp_zhurong: "旧SP祝融",
		old_dc_sp_zhurong_prefix: "旧|SP",
		old_dcremanhou: "蛮后",
		old_dcremanhou_info: "出牌阶段限一次，你可以摸至多四张牌并根据摸牌数依次执行以下等量项：" + [
			`失去${get.poptip("old_dcretanluan")}。`,
			"弃置一张手牌。",
			"失去1点体力，获得一名其他角色的一张手牌。",
			`弃置场上的一张牌，获得${get.poptip("old_dcretanluan")}。`,
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_dcretanluan: "探乱",
		old_dcretanluan_info: `出牌阶段限一次，你可以使用本回合弃牌堆中因弃置进入弃牌堆的一张牌，若你因此造成伤害，则你重置${get.poptip("old_dcremanhou")}。`,

		old_yue_miheng: "旧乐祢衡",
		old_yue_miheng_prefix: "旧|乐",
		old_dcjigu: "激鼓",
		old_dcjigu_info: "锁定技。" + [
			"游戏开始时，你将所有手牌标记为“激鼓”。",
			"你的“激鼓”牌不计入手牌上限。",
			"当你造成或受到伤害后，若你的“激鼓”牌数等于你的装备区牌数，则你可以摸X张牌（X为你的空置装备栏数）。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_dc_liuli: "旧刘理",
		old_dc_liuli_prefix: "旧",
		old_dcfuli: "抚黎",
		old_dcfuli_info: "出牌阶段，你可以展示手牌并弃置一种类别的所有手牌（每种类别每回合限一次），然后摸X张牌（X为这些牌的牌名字数和且X至多为场上手牌数最多的角色的手牌数）。若你因此弃置了伤害类卡牌，则你可以选择一名角色，令其攻击范围-1直到你的下个回合开始。",

		old_yuechen: "旧乐綝",
		old_yuechen_prefix: "旧",
		old_dcporui: "破锐",
		old_dcporui_info: "每轮限一次，其他角色的结束阶段，你可以弃置一张牌并选择一名此回合内失去过牌的其他角色，你视为对该角色依次使用X+1张【杀】，然后你交给其X张手牌。（X为你的体力值，手牌不足X张则全给）。",
		old_dcgonghu: "共护",
		old_dcgonghu_info: "锁定技。" + [
			`当你于回合外失去基本牌后，若你本回合内失去基本牌的数量大于1，你将${get.poptip("old_dcporui")}改为每轮限两次。`,
			`当你造成或受到伤害后，若你本回合内造成或受到的总伤害大于1，你删除${get.poptip("old_dcporui")}中的“，然后你交给其X张手牌”。`,
			"当你使用红色基本牌/红色普通锦囊牌时，若你已发动过〖共护①〗和〖共护②〗，则此牌不可被响应/可额外增加一个目标。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		//系列专属
		old_hansong: "旧韩嵩",
		old_hansong_prefix: "旧",
		old_dcshuaiyan: "率言",
		old_dcshuaiyan_info: "锁定技。其他角色手牌数变化后，若与你相等，你弃置其一张牌或摸一张牌。",

		old_star_dingfeng: "旧星丁奉",
		old_star_dingfeng_prefix: "旧|星",
		old_stardangchen: "荡尘",
		old_stardangchen_info: "出牌阶段开始时，你可以令一名角色交给你任意张牌，然后你本回合使用基本牌或普通锦囊牌时，可以进行一次判定，若判定的点数为其他角色此次其交给你牌的数量的倍数，则此牌额外结算一次。",

		old_star_fazheng: "旧星法正",
		old_star_fazheng_prefix: "旧|星",
		old_staranji: "谙计",
		old_staranji_info: "锁定技。一名角色使用牌时，若此花色的牌本轮游戏使用的最少，则你摸一张牌。",

		old_star_zhugejin: "旧星诸葛瑾",
		old_star_zhugejin_prefix: "旧|星",
		old_starzunjian: "尊谏",
		old_starzunjian_info: "出牌阶段每种花色限一次，你可以弃置一种花色的所有手牌并令一名角色摸X张牌（X为你手牌中缺少的花色数），然后若其手牌数为全场唯一最多，其可以交给你至多两张手牌；若其体力值全场唯一最少，你可令其回复1点体力。",
		old_starhongya: "弘雅",
		old_starhongya_info: "每回合限两次，当你成为其他角色使用牌的目标时，你可以重铸一张比其使用的牌点数更大的手牌令其使用的牌对你无效；若你重铸的牌点数为你手牌中点数最大的牌，则你额外摸X张牌（X为你手牌中缺少的花色数）。",

		//限定专属
		old_lizhaoyi: "旧李昭仪",
		old_lizhaoyi_prefix: "旧",
		old_dcxianfu: "娴辅",
		old_dcxianfu_info: "每回合限一次，当你成为牌的目标时，你可以跳过你下回合中的一个阶段，令此牌对你无效。然后你与“明节”角色互相交换手牌。",

		old_caofang: "旧曹芳",
		old_caofang_prefix: "旧",
		old_dczhimin: "置民",
		old_dczhimin_tag: "民",
		old_dczhimin_info: "锁定技。" + [
			"每轮开始时，你选择至多X名其他角色（X为你的体力值上限），获得这些角色各自手牌中的随机一张牌。",
			"当你于你的回合外获得牌后，你将这些牌标记为“民”。",
			"当你失去“民”后，你将手牌补至体力上限。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_liufuren: "旧刘懿君",
		old_liufuren_prefix: "旧",
		old_dcfuji: "缚己",
		old_dcfuji_info: "你的回合结束时，可令一名其他角色观看你的手牌。若如此做，其使用牌指定你为目标时，你可交给其这些牌中的任意张牌并令此牌无效；你的下个回合开始时，若这些牌仍在你手牌中，其获得这些牌并回复1点体力。",

		old_renwan: "牢任婉",
		old_renwan_prefix: "牢",
		old_dcjuanji: "狷急",
		old_dcjuanji_info: "摸牌阶段开始时，你可以摸体力上限张牌；出牌阶段开始时，你可以失去1点体力，然后视为对一名角色使用一张【杀】；弃牌阶段开始时，你可以调整手牌至手牌上限，然后弃置一名角色区域里至多两张牌。",
		old_dcrenshuang: "纫霜",
		old_dcrenshuang_info: "锁定技。①你每轮首次进入濒死时，回复体力至1点并增加1点体力上限（至多以此法增加3点）。②你脱离濒死时，复原武将牌并视为使用一张普通锦囊牌。（每种牌名每轮限一次）。",

		oldx_renwan: "旧任婉",
		oldx_renwan_prefix: "旧",
		oldx_dcjuanji: "狷急",
		oldx_dcjuanji_info: "出牌阶段每项限一次，你可以：" + [
			"令你与一名其他角色各回复X点体力，然后对你与其各造成X点伤害",
			"获得至多X名其他角色各一张牌，然后你翻面",
			"摸X张牌，然后你弃置一张牌（X为本回合此技能发动次数）",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		oldx_dcrenshuang: "纫霜",
		oldx_dcrenshuang_info: "锁定技。你的体力值变为1时，复原武将牌并令其他角色本轮对你使用的下一张牌无效，然后视为使用一张普通锦囊牌（每种牌名每轮限一次）。",

		old_dc_tengfanglan: "旧滕芳兰",
		old_dc_tengfanglan_prefix: "旧",
		old_dcaichen: "哀尘",
		old_dcaichen_info: `锁定技。若牌堆剩余数：大于80，当你每次发动${get.poptip("dcluochong")}弃置你区域内的牌后，你摸两张牌；大于40，你跳过弃牌阶段；小于40，你不能响应♠牌。`,

		old_liujinliupei: "旧刘衿刘佩",
		old_liujinliupei_prefix: "旧",
		old_dcllqixin: "契心",
		old_dcllqixin_info: "当你不因本技能使用基本牌时/摸两张牌后，你可以摸两张牌/使用一张基本牌。",

		old_pangfengyi: "旧庞凤衣",
		old_pangfengyi_prefix: "旧",
		old_dcyitong: "异瞳",
		old_dcyitong_info: "锁定技。①游戏开始时，你记录一个花色。②每回合〖异瞳〗记录花色的牌首次进入弃牌堆后，你从牌堆或弃牌堆获得与此花色不同的牌各一张。",
		old_dcpeiniang: "醅酿",
		old_dcpeiniang_info: [
			`你可以将${get.poptip("old_dcyitong")}记录花色的牌当作【酒】使用（无任何次数限制）。`,
			"其他角色处于濒死状态时，你可以对其使用【酒】（回复效果）。",
			"因你使用【酒】执行的体力回复效果至少令目标角色将体力值回复至1点。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_zhugejing: "旧诸葛京",
		old_zhugejing_prefix: "旧",
		old_dcpijian: "辟剑",
		old_dcpijian_info: "锁定技。结束阶段，若你的“研作”牌数不小于存活人数，你可以弃置这些牌，对一名角色造成2点伤害。",

		old_bailingyun: "旧柏灵筠",
		old_bailingyun_prefix: "旧",
		old_dclinghui: "灵慧",
		old_dclinghui_info: "一名角色的结束阶段，若当前回合角色为你或本回合有角色进入过濒死状态，则你可以观看牌堆顶的三张牌并使用其中一张牌，然后获得剩余的牌。",

		old_ruanyu: "旧阮瑀",
		old_ruanyu_prefix: "旧",
		old_miaoxian: "妙弦",
		old_miaoxian_info: "若你的手牌中仅有一张黑色牌，你可将此牌当作任意一张普通锦囊牌使用（每种牌名每回合限一次）；若你的手牌中仅有一张红色牌，你使用此牌时摸一张牌。",

		old_xurong: "旧徐荣",
		old_xurong_prefix: "旧",
		old_xionghuo: "凶镬",
		old_xionghuo_info: "游戏开始时，你获得3枚“暴戾”标记。出牌阶段，你可以交给一名其他角色1枚“暴戾”标记。当你对有“暴戾”标记的其他角色造成伤害时，此伤害+1。有“暴戾”标记的其他角色的出牌阶段开始时，其移去所有“暴戾”标记并随机执行一项：" + [
			"受到1点火焰伤害且本回合不能对你使用【杀】",
			"失去1点体力且本回合手牌上限-1",
			"你随机获得其两张牌",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_shajue: "杀绝",
		old_shajue_info: "锁定技。其他角色进入濒死状态时，你获得1枚“暴戾”标记。然后若其体力值小于0，你获得令其进入濒死状态的牌。",

		old_yuanji: "旧袁姬",
		old_yuanji_prefix: "旧",

		old_dc_chenzhi: "旧新杀陈祗",
		old_dc_chenzhi_prefix: "旧|新杀",
		old_dcczchouxi: "仇隙",
		old_dcczchouxi_info: "限定技。出牌阶段或受到伤害后，你可视为使用一张牌名字数至多为X的伤害牌（X为本轮此技能使用的次数），此牌可额外选择任意名本轮对你造成过伤害的角色为目标。当你弃置手牌时，若弃置手牌数大于等于当前你剩余手牌数，此技能视为未发动过。",

		old_v_guanyinping: "旧威关银屏",
		old_v_guanyinping_prefix: "旧|威",
		old_dcshaowei: "绍威",
		old_dcshaowei_info: "每回合每项各限一次：1.你失去♦️牌后，你可以摸三张红色牌；2.你失去♥️牌后，你可以回复1点体力并恢复一个装备栏。",

		old_v_machao: "旧威马超",
		old_v_machao_prefix: "旧|威",
		old_dczhongtao: "众讨",
		old_dczhongtao_info: "①出牌阶段限一次，你可以选择至多X+2种花色（X为你已损失的体力值），然后随机获得场上、弃牌堆或牌堆中你选择花色的各一张牌。②当你于回合内使用三种类别的牌后，此技能视为未发动过。",

		old_v_zhangxingcai: "旧威张星彩",
		old_v_zhangxingcai_prefix: "旧|威",
		old_dchuangnu: "煌怒",
		old_dchuangnu_info: "出牌阶段或受到伤害后，你可选择一项执行：" + [
			"弃置一名角色X张手牌",
			"你视为使用一张无距离限制的【杀】",
			"令一名角色本回合下次使用牌无效",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。执行后随机恢复X个装备栏，若恢复数不足对应数量则此技能失效至本回合结束。（X为此技能本回合发动的次数）。",
		old_dcxiankuang: "贤贶",
		old_dcxiankuang_info: "有角色非因使用失去基本牌进入弃牌堆后，你可废除一个装备栏并选择一项发动：1.获得此牌；2.令此角色摸你废除的装备栏数张牌。",

		old_dc_sb_zhugeliang: "旧新杀谋诸葛亮",
		old_dc_sb_zhugeliang_prefix: "旧|新杀谋",
		old_dcsbguyi: "孤熠",
		old_dcsbguyi_info: "锁定技。游戏开始时，你额外摸一张牌，并标记为“熠”；“熠”牌离开手牌区后，你观看牌堆顶X张牌，选择其中一张牌获得并标记为“熠”，然后以任意顺序放回牌堆顶（X为本轮触发此效果的次数且至多为7）；每轮结束时，若你为本轮造成伤害最高者，你摸一张牌并标记为“熠”。",

		old_dc_sb_xunyu: "旧新杀谋荀彧",
		old_dc_sb_xunyu_prefix: "旧|新杀谋",

		old_dc_sb_luxun: "旧新杀谋陆逊",
		old_dc_sb_luxun_prefix: "旧|新杀谋",
		old_dcsbjunmou: "隽谋",
		old_dcsbjunmou_info: "转换技。①游戏开始时，你可以转换此技能状态。②一张牌结算结束后，若此牌的目标包括你，你可以摸一张牌并选择一张手牌，阳：此牌视为无次数限制的火【杀】；阴：重铸此牌并横置一名角色。",
		old_dcsbzhanyan: "绽炎",
		old_dcsbzhanyan_info: "限定技。出牌阶段，你可选择任意名横置的其他角色并摸等量张牌，然后这些角色同时展示一张手牌，你可弃置相同花色牌并对展示对应花色的角色各造成1点火焰伤害，若这些角色均受到伤害则重复此流程，且此技能结算期间你每失去一张牌则摸一张牌。",

		old_dc_sb_hulie: "旧新杀谋胡烈",
		old_dc_sb_hulie_prefix: "旧|新杀谋",
		old_dcsbchuanyu: "传舆",
		old_dcsbchuanyu_tag: "舆",
		old_dcsbchuanyu_info: [
			"每轮开始时，你可摸一张牌然后交给一名角色一张牌，称为「舆」。",
			"每当「舆」因使用进入弃牌堆时，你可将其交给本轮未获得过「舆」的一名角色。",
			"每轮结束时，你可令本轮所有获得过「舆」的角色依次视为对你指定的一名角色使用【杀】（不限距离），然后弃置所有「舆」。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_dcsbyitou: "倚投",
		old_dcsbyitou_info: "其他角色的出牌阶段开始时，若其手牌数为全场最多，你可将所有手牌交给该角色，直到你的下回合开始，该角色造成伤害后，你摸一张牌。",

		old_dc_sb_xuyou: "旧新杀谋许攸",
		old_dc_sb_xuyou_prefix: "旧|新杀谋",
		old_dcsbmoyou: "谟猷",
		old_dcsbmoyou_info: "你每使用两张手牌结算后，可以摸四张牌，并选择一种花色弃置手牌中所有此花色的牌，若你手牌未含有所有类型，本回合下次使用基本牌无次数与距离限制，使用锦囊牌不可响应。",

		old_dc_sb_zhuran: "旧新杀谋朱然",
		old_dc_sb_zhuran_prefix: "旧|新杀谋",
		old_dcsbzhenyu: "镇御",
		old_dcsbzhenyu_info: "当你需要使用基本牌时，你可以横置一名角色，然后视为使用此牌。若如此做，此技能失效直到每轮结束或你从手牌中使用基本牌。",

		old_dc_sb_dengai: "旧新杀谋邓艾",
		old_dc_sb_dengai_prefix: "旧|新杀谋",
		old_dcsbshijin: "恃矜",
		old_dcsbshijin_info: "限定技。出牌阶段，若你本回合造成过伤害，你可以获得每种类型的牌各一张，且直到你的下个回合开始前，你受到伤害时防止之并摸一张牌。你的下个回合开始时，弃置所有【杀】和锦囊牌并失去等量体力，若你未因此失去体力，此技能视为未发动过。",

		old_dc_sb_guanyu: "旧新杀谋关羽",
		old_dc_sb_guanyu_prefix: "旧|新杀谋",
		old_dcsbguanwu: "冠武",
		old_dcsbguanwu_info: "锁定技。①回合开始时，你从场上、牌堆或弃牌堆中获得【青龙偃月刀】。②当你于一轮内每使用两张伤害牌时，本轮你的【杀】伤害+1。",
		old_dcsbweishi: "威势",
		old_dcsbweishi_info: "每回合每项限一次，1.当你成为其他角色使用非伤害牌的目标后，你可以弃置半数手牌（向上取整），令此牌对你无效；2.当其他角色对你使用的伤害牌结算结束后，你可以摸两张伤害牌，然后可以对其使用一张【杀】。",
		old_dcsbjuao: "倨傲",
		old_dcsbjuao_info: "出牌阶段限一次，你可以视为对攻击范围内任意名其他角色使用一张【杀】或普通锦囊牌，若如此做，此牌目标下次使用【杀】或普通锦囊牌必须指定你为目标，且无距离次数限制。",

		old_dc_sb_xusheng: "旧新杀谋徐盛",
		old_dc_sb_xusheng_prefix: "旧|新杀谋",
		old_dcsbqinqiang: "勤强",
		old_dcsbqinqiang_info: "每回合每项限一次，你使用手牌时，可选择一项：1.令此牌伤害+X；2.摸X张牌。（X为你本回合使用与此牌连续同颜色的牌数）。",

		old_wu_huangfusong: "旧武皇甫嵩",
		old_wu_huangfusong_prefix: "旧|武",
		old_dclianjie: "连捷",
		old_dclianjie_info: "你使用手牌指定目标后，若此牌点数不大于你的所有手牌，你可令一名角色将其一张点数最小的手牌置于牌堆底，然后你将手牌摸至体力上限，以此法获得的牌本回合无距离次数限制（每个点数每回合限摸一次，无点数视为0）。",
		old_dcjiangxian: "将贤",
		old_dcjiangxian_info: `限定技。出牌阶段，你可以获得以下效果直到本回合结束：当你使用因${get.poptip("old_dclianjie")}获得的牌造成伤害时，此伤害+X（X为你本回合造成伤害的次数且至多为5）。若如此做，本回合结束后你失去${get.poptip("old_dclianjie")}或${get.poptip("dcchaozhen")}。`,

		old_wu_guanyu: "旧武关羽",
		old_wu_guanyu_prefix: "旧|武",
		old_dcjuewu: "绝武",
		old_dcjuewu_two: "2点",
		old_dcjuewu_info: `你可以将一张点数为2的牌当任意伤害类牌使用（包括${get.poptip("shuiyanqijuny")}）。②当你获得其他角色区域内的牌后，你令这些牌的点数均视为2直到你失去这些牌。`,
		old_dcwuyou: "灵显",
		old_dcwuyou_info: "其他角色的出牌阶段限一次，其可以交给你一张手牌，然后你可以声明一个非装备牌的牌名（包括【水淹七军】）并交给其一张手牌，令此牌的牌名与属性视为与你选择的相同。",
		old_dcyixian: "义贤",
		old_dcyixian_info: "限定技。出牌阶段，你可以获得场上和其他角色手牌中的所有装备牌。然后你依次选择是否令被你以此法获得牌的角色摸X张牌并回复1点体力（X为其以此法失去的牌数）。",

		old_wu_zhugeliang: "旧武诸葛亮",
		old_wu_zhugeliang_prefix: "旧|武",
		old_dcqingshi: "情势",
		old_dcqingshi_info: "当你于出牌阶段使用牌时，若你手牌中有同名牌，你可以选择一项：" + [
			"令此牌对其中一个目标角色造成的伤害+1",
			"令任意名其他角色各摸一张牌",
			"摸X张牌，然后【情势】于本回合失效（X为你的体力值）",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_dczhizhe: "智哲",
		old_dczhizhe_clear: "invisible",
		old_dczhizhe_info: "限定技。出牌阶段，你可以选择一张手牌中的非装备牌并复制之。该复制牌不计入你的手牌上限，且当你使用或打出此牌结算结束后，你获得之，然后你本回合不能再使用或打出此牌。",

		old_wu_lukang: "旧武陆抗",
		old_wu_lukang_prefix: "旧|武",
		oldx_dcshenduan: "审断",
		oldx_dcshenduan_info: "①你发起拼点或成为拼点的目标时，可弃置一张牌，然后用牌堆中点数最大的牌拼点。②有角色拼点后，你与本次用K拼点的角色各摸一张牌堆中点数最小的牌，赢的角色将其拼点牌置于牌堆底。",
		oldx_dckegou: "克构",
		oldx_dckegou_info: "出牌阶段限一次或你使用或打出过牌且不为你的回合结束时，你可与一名其他角色拼点。若你赢，你获得牌堆中X个不同较小点数的牌各一张（X为拼点牌点数的差值且最多为3）；若你没赢，其视为对你使用一张【杀】，然后你可以继续与其拼点并重复上述流程。",

		old_dc_shen_zhangliao: "旧新杀神张辽",
		old_dc_shen_zhangliao_prefix: "旧|新杀|神",
		old_dccuxi: "猝袭",
		old_dccuxi_info: "其他角色回合开始时，你可以弃置两张牌，然后令其选择一项：1.由你代替其执行摸牌阶段；2.受到你造成的1点伤害。",
		old_dcduorui: "夺锐",
		old_dcduorui_effect: "失效技能",
		old_dcduorui_effect_bg: "锐",
		old_dcduorui_info: "你对其他角色造成伤害时，你可以选择一项：1.废除其一个装备栏直到你的下个出牌阶段开始或你死亡；2.令其当前拥有的一个技能失效直到你的下个出牌阶段开始或你死亡（锁定技，觉醒技，主公技，隐匿技等特殊技能除外）。",
		old_dczhiti: "止啼",
		old_dczhiti_info: "锁定技。摸牌阶段你多摸X张牌（X为场上所有被废除的装备栏数）；其他角色弃牌阶段结束时，若其有被废除的装备栏，你弃置其区域内等量张牌。",

		old_dc_shen_sunquan: "旧新杀神孙权",
		old_dc_shen_sunquan_prefix: "旧|新杀|神",
		old_dccangming: "沧溟",
		old_dccangming_info: "锁定技。分发初始手牌后，你令所有角色将手牌置于武将牌上，称为“溟”。有牌进入“溟”时，每包含一个类别，你摸一张牌。一名角色受到伤害后或回合开始时，获得其武将牌上的所有“溟”。",
		old_dcchouxi: "筹汐",
		old_dcchouxi_info: "出牌阶段，你可将一张牌当作“溟”中的一张基本牌或普通锦囊牌使用（每种牌名每回合限一次），以此法使用牌无距离次数限制。",
		old_dcjichao: "激潮",
		old_dcjichao_info: "出牌阶段限一次，你可选择一项：1.令一名其他角色将随机一半数量的手牌（向上取整）和装备区的牌置于武将牌上，称为“溟”；2.令所有其他角色将所有牌置于武将牌上，称为“溟”，然后此选项失效直到你累计造成3点伤害。",

		old_dc_shen_huatuo: "旧神华佗",
		old_dc_shen_huatuo_prefix: "旧|神",
		old_jingyu: "静域",
		old_jingyu_info: "锁定技。每个技能每回合限一次，当一名角色发动不为〖静域〗的技能时，你摸一张牌。",

		//手杀武将
		//始计篇
		old_sp_zhujun: "旧严朱儁",
		old_sp_zhujun_prefix: "旧|严",

		old_xin_zhangzhongjing: "旧张机",
		old_xin_zhangzhongjing_prefix: "旧",

		old_sp_lvfan: "旧严吕范",
		old_sp_lvfan_prefix: "旧|严",

		old_qiaogong: "旧桥公",
		old_qiaogong_prefix: "旧",
		old_yizhu: "遗珠",
		old_yizhu_info: [
			"游戏开始时与结束阶段，你摸X张牌，然后将两张牌随机插入牌堆前2X张牌的位置中，称为“遗珠”（X为场上角色数且至多为4，选择牌的牌名对其他角色可见）。",
			"当有其他角色使用“遗珠”指定唯一目标时，你可以选择一项：1.增加一个目标；2.取消此目标，增加一个目标。然后移除此牌对应的“遗珠”记录并摸一张牌。",
			"当有“遗珠”牌进入弃牌堆后，你摸一张牌并清除对应的“遗珠”标记。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_gonghuan: "共患",
		old_gonghuan_info: "锁定技。每回合限一次，一名其他角色受到伤害时，若其拥有“姻”标记且其体力值小于你，则你将伤害转移给自己。此伤害结算结束后，若你与其体力值相等，则你与其移去“姻”标记。",

		old_sp_xinpi: "旧信辛毗",
		old_sp_xinpi_prefix: "旧|信",
		old_spyinju: "引裾",
		old_spyinju2: "引裾",
		old_spyinju_info: "出牌阶段限一次，你可令一名其他角色选择一项：①对你使用一张【杀】。②跳过其下个回合的出牌阶段和弃牌阶段。",

		old_wujing: "旧吴景",
		old_wujing_prefix: "旧",
		old_liubing: "流兵",
		old_liubing_info: "锁定技。①当你声明使用【杀】后，若此牌是你本回合使用的第一张有唯一对应实体牌的【杀】，则你将此牌的花色改为♦。②其他角色于其出牌阶段内使用的非转化黑色杀结算结束后，若此【杀】未造成伤害，则你获得之。",

		old_sp_wangshuang: "旧勇王双",
		old_sp_wangshuang_prefix: "旧|勇",
		old_shanxie: "擅械",
		old_shanxie_info: "①出牌阶段限一次，你可选择一项：1.从牌堆中获得一张武器牌。2.获得一名其他角色装备区内的一张武器牌并使用，然后其将一张手牌当做【杀】对你使用。②当其他角色使用【闪】响应你使用的【杀】时，若此【闪】没有点数或点数不大于你攻击范围的二倍，则你令此【闪】无效。",

		old_wangling: "旧王凌",
		old_wangling_prefix: "旧",

		old_mb_shen_jiangwei: "牢手杀神姜维",
		old_mb_shen_jiangwei_prefix: "牢|手杀神",
		old_guxuan: "孤悬",
		old_guxuan_info: "当你成为其他角色使用锦囊牌的目标后，你可以弃置自己一个区域内的所有牌，然后选择弃置至多等量名其他角色对应区域内的各一张牌。",
		old_juejin: "绝烬",
		old_juejin_info: `${get.poptip("rule_chihengji")}。限定技。出牌阶段或当你进入濒死状态时，你可以选择X项执行：` + [
			"回复X点体力。",
			"摸X张牌。",
			"手牌上限+X。",
			`对一名其他角色造成X点火焰伤害（X为你脱离濒死状态的次数，至多为4，至少为1）。然后你可以发动一次${get.poptip("old_huitian")}。`,
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_huitian: "回天",
		old_huitian_info: "每轮限一次，结束阶段，若你本回合使用【杀】造成过伤害且当前体力值小于等于2，你可以获得一个额外回合且你于该额外回合内：①摸牌阶段的摸牌数+2。②使用【杀】无次数限制且【杀】造成的伤害+1。每轮开始时，若你发动“回天”的次数大于2，你死亡。",
		old_xingzhen: "星阵",
		old_xingzhen_info: "出牌阶段限一次，你可以观看牌堆顶的Y张牌（Y为你的体力上限且至多为7），你可以用手牌中的任意张牌与其中的任意张牌交换；然后选择一名其他角色，令其选择一项：①展示牌堆顶Y张牌。②展示你的手牌。展示后，你可以将展示牌中的【杀】依次对其使用。",

		oldx_mb_shen_jiangwei: "旧手杀神姜维",
		oldx_mb_shen_jiangwei_prefix: "旧|手杀神",
		oldx_juejin: "绝烬",
		oldx_juejin_info: `${get.poptip("rule_chihengji")}。限定技。出牌阶段或当你进入濒死状态时，你可以选择X项执行：` + [
			"回复X点体力。",
			"摸X张牌。",
			"体力上限+X。",
			`对一名其他角色造成X点雷电伤害（X为你脱离濒死状态的次数，至多为4，至少为1）。然后你可以发动一次${get.poptip("old_huitian")}。若你未使用此技能执行过选项，则你进入濒死状态后减1点体力上限并将体力回复至1点。`,
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		oldx_xingzhen: "星阵",
		oldx_xingzhen_info: "牌堆顶的七张牌始终对你可见，你的回合外，你可以如手牌般使用或打出其中的基本牌，你的回合内，你可以如手牌般使用或打出其中的锦囊牌。",

		//移动版
		old_shichangshi: "旧十常侍",
		old_shichangshi_prefix: "旧",
		old_mbdanggu: "党锢",
		old_mbdanggu_info: "锁定技。" + [
			"游戏开始时，你获得十张“常侍”牌，然后你进行一次结党。",
			"当你修整结束后，你进行一次结党并摸两张牌。",
			"若你有亮出的“常侍”牌，你视为拥有这些牌的技能。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_mbdanggu_faq: "关于结党",
		old_mbdanggu_faq_info: "系统随机选择一张未亮出过的“常侍”牌，然后选择四张未亮出过的“常侍”牌。你观看前者，然后从后者中选择一名认可前者的“常侍”牌。然后若此时不为双将模式，你将这两张武将牌作为你的武将牌（不移除原有技能）；否则你获得这两张武将牌上的技能。",
		old_mbdanggu_faq2: "关于认可",
		old_mbdanggu_faq2_info: "双向不认可常侍为固定组合：<li>郭胜、段珪<li>韩悝、毕岚单向不认可常侍为系统随机分配。每次结党至多存在一张不认可主将的常侍牌，且若此次结党仅有一张常侍牌，则不会存在不认可情况。",
		old_mbmowang: "殁亡",
		old_mbmowang_info: "锁定技。①当你死亡前，若你有未亮出的“常侍”牌且体力上限大于0，你将死亡改为修整至你的下个回合开始前，然后你复原武将牌，且不于此次死亡事件中进行展示身份牌、检测游戏胜利条件与执行奖惩的流程。②回合结束后，你死亡。",
		old_mbmowang_faq: "关于修整",
		old_mbmowang_faq_info: "将武将牌移出游戏（视为你存活）。当该角色修整结束，其移回游戏。",
		old_scs_zhaozhong: "赵忠",
		old_scschiyan: "鸱咽",
		old_scschiyan_info: "①当你使用【杀】指定目标后，你可以将其至多两张牌置于其武将牌上，然后其于当前回合结束时获得这些牌。②当你因执行【杀】的效果对一名角色造成伤害时，若该角色的手牌数和装备区内的牌数均不大于你，此伤害+1。",
		old_scs_xiayun: "夏恽",
		old_scsyaozhuo: "谣诼",
		old_scsyaozhuo_info: "出牌阶段限一次。你可以与一名角色拼点，若你赢，其跳过下一个摸牌阶段；若你没赢，你弃置一张牌。",
		old_scs_hankui: "韩悝",
		old_scsxiaolu: "宵赂",
		old_scsxiaolu_info: "出牌阶段限一次。你可以摸两张牌，然后选择一项：1.弃置三张手牌；2.将三张手牌交给一名其他角色。",
		old_scs_gaowang: "高望",

		old_mb_zerong: "旧手杀笮融",
		old_mb_zerong_prefix: "旧|手杀",
		old_mbfutu: "浮图",
		old_mbfutu_info: "①一名角色的回合结束时，若你本回合造成的伤害值/令任意角色回复的体力值为全场最高，你将牌堆顶首张黑色/红色牌置于武将牌上，称为“业”。②你受到伤害时，可以弃置一张“业”并防止此伤害。",
		old_mbjingtu: "净土",
		old_mbjingtu_info: "限定技。出牌阶段，你可选择一项：" + [
			"获得所有黑色“业”并对一名角色造成等量伤害",
			"获得所有红色“业”，令一名角色增加等量点体力上限并回复等量体力",
			`${get.poptip("rule_beishui")}，两种颜色的“业”数量相同`,
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + `。然后你失去${get.poptip("old_mbfutu")}并获得${get.poptip("old_mbfozong")}。`,
		old_mbjiebian: "劫辩",
		old_mbjiebian_info: "一名角色的出牌阶段结束时，若本阶段没有角色受到过伤害，你可与当前回合角色或体力值最低的角色拼点（你因此拼点时可以使用“业”进行拼点），若你赢，你选择一项：1.对没赢的角色造成1点伤害；2.令没赢的角色回复1点体力并摸一张牌，然后获得其至多两张牌。",
		old_mbfozong: "佛宗",
		old_mbfozong_info: `锁定技。与你因${get.poptip("old_mbjingtu")}获得的牌颜色相同的手牌不计入手牌上限，造成的伤害值和回复值+1。`,

		old_mb_liuhui: "旧数刘徽",
		old_mb_liuhui_prefix: "旧|数",
		old_mbgeyuan: "割圆",
		old_mbgeyuan_info: "当你使用点数为X的牌时（X为圆周率中小数点后第一位的值），你可以摸Y张牌并令X改为后移一位的值（Y为你本技能发动的次数+1）。",
		old_mbchongcha: "重差",
		old_mbchongcha_info: `①你的点数大于等于10的牌不计入手牌上限，且使用时视为满足${get.poptip("old_mbgeyuan")}中的点数0。②出牌阶段限一次，你可以弃置一张牌，令${get.poptip("old_mbgeyuan")}中的X改为后移一位的值。`,

		old_mb_sunquan: "旧SP孙权",
		old_mb_sunquan_prefix: "旧|SP",
		old_mb_chulie: "出猎",
		old_mb_chulie_info: "游戏开始时，你为【雕弓】从黑桃、梅花、红桃、方块中选择一个花色。",
		old_mb_shehu: "射虎",
		old_mb_shehu_info: "准备阶段，你可以令一名角色装备或升级【雕弓】。出牌阶段限一次，你可以视为对一名其他角色使用X张【杀】。（X为【雕引】的升级次数）。",

		old_mb_caomao: "旧手杀曹髦",
		old_mb_caomao_prefix: "旧|手杀",
		old_mbqianlong: "潜龙",
		old_mbqianlong_info: `${get.poptip("rule_chihengji")}。` + [
			"游戏开始时，你获得20枚“道心”标记。",
			"当你获得牌后/受到1点伤害后/造成1点伤害后，你获得5/10/15枚“道心”（上限为99枚）。",
			`若你的“道心”数不小于25/50/75/99，你视为拥有${get.poptip("mbcmqingzheng")}/${get.poptip("mbcmjiushi")}/${get.poptip("old_mbcmfangzhu")}/${get.poptip("old_mbjuejin")}。`,
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_mbcmfangzhu: "放逐",
		old_mbcmfangzhu_info: `${get.poptip("rule_chihengji")}。出牌阶段限一次，你可以选择一名其他角色，选择一项：1.令其不能使用手牌中的非锦囊牌直到其回合结束；2.令其所有非Charlotte技能失效直到其回合结束。`,
		old_mbjuejin: "决进",
		old_mbjuejin_info: `${get.poptip("rule_chihengji")}。限定技。出牌阶段，你可以令所有角色依次将体力调整至1并获得X点护甲（X为一名角色以此法减少的体力值且你以此法获得的护甲数额外+2）。然后你将牌堆、弃牌堆、场上及所有角色手牌中的【闪】、【桃】和【酒】移出游戏且增加全局技能“${get.poptip({
			id: "juejin_xiangsicunwei",
			name: "向死存魏",
			type: "character",
			info: "当有牌进入弃牌堆后，系统将这些牌中的【闪】、【桃】和【酒】移出游戏。",
		})}”。`,
		old_mbweitong: "卫统",
		old_mbweitong_info: `${get.poptip("rule_chihengji")}。主公技。游戏开始时，若你有${get.poptip("old_mbqianlong")}且场上有其他魏势力角色，则你获得X枚“道心”标记（X为其他魏势力角色数*20）。`,

		old_mb_cuilingyi: "旧手杀崔令仪",
		old_mb_cuilingyi_ab: "旧手杀崔芙",
		old_mb_cuilingyi_prefix: "旧|手杀",
		old_mbxishang: "袭裳",
		old_mbxishang_info: `锁定技。①游戏开始时，你选择本局形象并获得${get.poptip("old_mbweizhuang")}。②你不因摸牌而获得牌时，明置之。`,
		old_mbxishang_append: `<span style="font-family:yuanli">明置牌：一名角色装备区和判定区的牌都是明置牌，但是一名角色的明置牌不包括其判定区的牌`,
		faceup_tag: "明置牌",
		old_mbweizhuang: "褽装",
		old_mbweizhuang_info: `此技能效果根据你的形象发生变化：${get.poptip("old_mbweizhuang_guidianx")}${get.poptip("old_mbweizhuang_dongjiaox")}${get.poptip("old_mbweizhuang_xiugex")}。`,
		old_mbweizhuang_guidianx: "桂殿",
		old_mbweizhuang_guidianx_info: `①有明置牌的角色的结束阶段，你可令以下一个数值-1并发动${get.poptip("mbcaiqiu")}：` + [
			"摸牌阶段摸牌数",
			"出【杀】次数",
			"手牌上限",
			"体力值",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。②每局游戏限X+1次，每X+1张牌被明置后，你令以上一项数值+1（X为游戏人数）。",
		old_mbweizhuang_dongjiaox: "东郊",
		old_mbweizhuang_dongjiaox_info: "若你的明置牌包含类型数不小于：" + [
			"你使用基本牌数值+1",
			"你使用锦囊牌指定目标后，可以获得其中一个目标一张牌",
			"每回合每名角色限一次，你使用装备牌结算结束后，可以令一名有明置牌的角色摸两张牌",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_mbweizhuang_xiugex: "绣阁",
		old_mbweizhuang_xiugex_info: "①每回合每项各限一次，你可以弃置一张指定副类别的牌并视为使用一张无次数限制的对应牌，此牌结算结束后获得一张与弃置牌花色相同的牌：" + [
			"武器牌，【杀】",
			"防具牌，【闪】",
			"防御坐骑牌，【桃】",
			"进攻坐骑牌，【酒】",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。②若你的明置牌包含四种花色，将此技能的“弃置”改为“展示”。",

		old_mb_mengda: "旧手杀孟达",
		old_mb_mengda_prefix: "旧|手杀",
		old_mbjili: "积戾",
		old_mbjili_info: "一名其他角色的回合开始时，若其在你的攻击范围内，你可以从0~3中秘密选择一个本轮未选择过的数字X。若如此做，本回合结束阶段，若其本回合使用牌指定你为目标的次数：小于X，你摸4-X张牌；等于X，你交给其X张牌；大于X，你可以视为对其使用一张无距离限制的【杀】。",

		old_mb_caocao: "旧手杀SP曹操",
		old_mb_caocao_prefix: "旧|手杀SP",
		old_mblingfa: "令法",
		old_mblingfa_info: [
			"第一轮开始时，你可令本轮其他角色使用【杀】时，其需弃置一张牌，否则你对其造成1点伤害。",
			"第二轮游戏开始时，你可令本轮其他角色使用【桃】结算结束后，其需交给你一张牌，否则你对其造成1点伤害。",
			`非前两轮游戏开始时，你失去〖令法〗并获得${get.poptip("sbjianxiong")}。`,
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_wuke: "旧吴珂",
		old_wuke_prefix: "旧",
		old_mbzhuguo: "助国",
		old_mbzhuguo_info: "出牌阶段限一次，你可令一名角色将手牌调整至体力上限。然后：若其没有摸牌，则回复1点体力；若其因此成为手牌数最多的角色，你可以选另一名角色，令其选择是否对你指定的另一名角色使用一张无距离限制的【杀】。",
		old_mbanda: "谙达",
		old_mbanda_info: "每回合限一次，当一名角色进入濒死状态时，你可令伤害来源交给其两张颜色不同的牌，否则该角色回复1点体力。",

		old_zhangbu: "旧张布",
		old_zhangbu_prefix: "旧",
		old_mbchengxiong: "惩凶",
		old_mbchengxiong_info: "你使用锦囊牌指定其他角色为目标后，可选择一名牌数不小于X的角色，弃置其一张牌（X为你此阶段使用的牌数）。若此牌颜色与你使用的锦囊牌相同，你对其造成1点伤害。",
		old_mbwangzhuang: "妄专",
		old_mbwangzhuang_info: "一名角色受到非牌造成的伤害后，若你是伤害来源或受伤角色，你可以摸两张牌，令当前回合角色本回合非锁定技失效。",

		old_friend_xushu: "旧友徐庶",
		old_friend_xushu_prefix: "旧|友",
		old_friendxiaxing: "侠行",
		old_friendxiaxing_info: "游戏开始时，你获得并使用【玄剑】；当【玄剑】进入弃牌堆时，你可以移除1枚“启诲”标记并获得之。",

		old_hefei_zhangliao: "旧骥张辽",
		old_hefei_zhangliao_prefix: "旧|骥",
		old_hefeichonglei: "冲垒",
		old_hefeichonglei_info: "锁定技。你的出牌阶段内：①你响应其他角色使用的牌后，或你使用的牌被其他角色响应后，获得其一张牌。②其他角色不处于濒死状态时，所有非【杀】手牌只能当作【闪】使用或打出。",
		old_hefeidangshi: "荡势",
		old_hefeidangshi_info: "当你使用伤害牌结算结束后，你可令一名其他目标角色选择一项：" + [
			"对你使用一张非转化、非虚拟且与此牌牌名相同的伤害牌",
			"弃置X张牌（X为所有角色本轮选择此项的次数且至少为1）",
			"受到你造成的1点伤害",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。若其选择了本阶段未被执行过的选项，你摸一张牌且本阶段出【杀】次数+1。",
		old_hefeiheyuzhangliao: "合御",
		old_hefeiheyuzhangliao_info: `锁定技。①若${get.poptip({
			id: "characterx_hefei_yuejin",
			name: "骥乐进",
			type: "character",
			dialog: "characterDialog",
		})}在场且与你阵营相同，修改${get.poptip("old_hefeichonglei")}中的“非【杀】手牌”为“手牌”。②若${get.poptip({
			id: "characterx_hefei_lidian",
			name: "骥李典",
			type: "character",
			dialog: "characterDialog",
		})}在场且与你阵营相同，将${get.poptip("old_hefeidangshi")}中的X固定为3。`,

		old_sp_jianggan: "旧蒋干",
		old_sp_jianggan_prefix: "旧",
		old_spdaoshu: "盗书",
		old_spdaoshu_info: "每轮限一次。一名其他角色的出牌阶段开始时，若其有手牌，则你可以令其视为使用一张【酒】。其须声明一个基本牌的牌名，然后你判断其手牌区内是否有该牌名的牌。若你判断正确，则你随机获得其五张手牌，否则你不能响应其使用的牌直到回合结束。",

		old_mb_wangjing: "旧王经",
		old_mb_wangjing_prefix: "旧",
		old_mbjiejian: "节谏",
		old_mbjiejian_info: "准备阶段，你可将任意张手牌交给任意名其他角色，并令这些角色获得“节谏”标记。“节谏”角色成为一张非你使用的非装备牌的唯一目标时，你可将此牌转移给你，然后摸一张牌。“节谏”角色的回合结束时，移去其“节谏”标记，若其体力值不小于X（X为你交给其牌时其的体力值），你摸两张牌。",
		old_mbjiejian_tag: "已分配",

		old_mb_sp_guanqiujian: "旧玄毌丘俭",
		old_mb_sp_guanqiujian_prefix: "旧|玄",
		old_mbcuizhen: "摧阵",
		old_mbcuizhen_info: [
			"游戏开始时，你可以废除至多三名其他角色的武器栏。",
			"当你于出牌阶段使用伤害类牌指定其他角色为目标后，若目标角色的手牌数不小于体力值，你可以废除其武器栏。",
			"摸牌阶段，你令额定摸牌数+X（X为所有角色被废除的武器栏数之和+1，至多为4）。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_liwei: "旧李遗",
		old_liwei_prefix: "旧",
		old_jiaohua: "教化",
		old_jiaohua_backup: "教化",
		old_jiaohua_info: "出牌阶段限四次，你可以选择一个未被〖教化〗记录过的牌的类型，令一名角色从牌堆中获得一张此类型的牌，然后记录此类型，若基本、锦囊、装备均已被你发动〖教化〗记录，则你清空〖教化〗记录。",

		old_yangfu: "旧杨阜",
		old_yangfu_prefix: "旧",
		old_jiebing: "借兵",
		old_jiebing_info: "锁定技。当你受到伤害后或当你不因使用而失去手牌后，你须选择一名不为伤害来源的其他角色，随机获得其一张牌并展示之。若此牌为装备牌，则你使用之。",
		old_hannan: "扞难",
		old_hannan_info: "出牌阶段限两次，你可以与一名其他角色拼点，拼点赢的角色对拼点没赢的角色造成1点伤害，然后你获得拼点牌中的伤害牌。",

		old_mb_chengui: "旧手杀陈珪",
		old_mb_chengui_prefix: "旧|手杀",
		old_guimou: "诡谋",
		old_guimou_info: "锁定技。游戏开始时/回合结束时，你随机/须选择以下一项直到你的下个准备阶段：" + [
			"记录场上期间角色使用牌数。",
			"记录期间场上角色弃置牌数。",
			"记录期间场上角色获得牌数。准备阶段，你可以选择一名场上对应记录数值最少的其他角色，观看其手牌并选择其中至多三张牌，然后你可以将其中至多两张牌交给另一名其他角色，然后弃置其余牌。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_mb_guozhao: "旧手杀郭照",
		old_mb_guozhao_prefix: "旧|手杀",
		old_yichong: "易宠",
		old_yichong_info: "①准备阶段，你可以选择一名其他角色并选择一个花色，然后你获得其所有此花色的牌，移除场上的所有“雀”标记，令其获得“雀”标记直到你的下个回合开始。②拥有“雀”标记的角色获得你最后一次发动〖易宠①〗选择的花色的牌后，你获得这些牌（你至多通过每个“雀”获得五张牌）。",
		old_wufei: "诬诽",
		old_wufei_info: "若场上存在拥有“雀”标记的角色A，则：①当你使用【杀】或伤害类锦囊牌指定第一个目标后，你令A成为此牌伤害来源。②当你受到伤害后，若A的体力值大于1且A的体力值大于你，则你可以对A造成1点伤害。",

		old_fuqian: "旧手杀傅佥",
		old_fuqian_prefix: "旧|手杀",
		old_jueyong: "绝勇",
		old_jueyong_info: "锁定技。①当你不因此技能成为唯一牌的目标时，若此牌不为转化牌且对应的实体牌牌数为1且不为【桃】或【酒】，则你将此牌置于你的武将牌上，称为“绝”，且取消此牌的目标。②结束阶段开始时，若你有“绝”，且“绝”的数量不小于你已损失的体力值，则你令所有“绝”的原使用者依次对你使用所有“绝”，将无法使用的“绝”置入弃牌堆。",
		old_poxiang: "破降",
		old_poxiang_info: "出牌阶段限一次。你可以将一张牌交给一名其他角色并摸三张牌，移去所有“绝”并失去1点体力，然后你跳过本回合的弃牌阶段。",

		old_mb_sp_zhenji: "旧手杀SP甄宓",
		old_mb_sp_zhenji_prefix: "旧|手杀SP",
		old_mbbojian: "博鉴",
		old_mbbojian_info: "锁定技。出牌阶段结束时，若你本阶段使用牌数与花色数与上个出牌阶段皆不同，你摸两张牌；否则你将一张弃牌堆中本阶段你因使用而失去的牌交给一名角色。",

		old_mb_zhuzhi: "旧手杀界朱治",
		old_mb_zhuzhi_prefix: "旧|手杀界",
		old_sbanguo: "安国",
		old_sbanguo_info: [
			"游戏开始时，你令一名其他角色获得1枚“安国”标记（有“安国”的角色手牌上限基数等于体力上限）。",
			"出牌阶段开始时，你可以将一名有“安国”的角色的所有“安国”移动给一名本局游戏未获得过“安国”的其他角色。",
			"当你受到伤害时，若有有“安国”的角色且伤害值不小于你的体力值且此伤害没有来源或来源没有“安国”，防止此伤害。",
			"一名角色进入濒死状态时，若其有你因〖安国①〗获得的“安国”，你移去其该“安国”，令其将体力回复至1点。然后你选择一项：1.若你的体力值大于1，你失去体力至1点；2.若你的体力上限大于1，你将体力上限减至1。最后你令其获得X点护甲（X为你以此法失去的体力值或减少的体力上限）。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_mb_shen_lvbu: "旧手杀神吕布",
		old_mb_shen_lvbu_prefix: "旧|手杀神",
		old_mbwuqian: "无前",
		old_mbwuqian_info: [
			`出牌阶段，你可以弃置2枚“暴怒”并选择一名其他角色，直到你下次使用伤害牌但未造成伤害，其防具牌失效且你获得${get.poptip("wushuang")}。`,
			"你使用【杀】的次数上限+X。",
			"结束阶段你随机获得X张伤害牌（X为你〖无前①〗选择的角色数）。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		//谋攻篇
		old_sb_caopi: "牢谋曹丕",
		old_sb_caopi_prefix: "牢|谋",
		old_sbxingshang: "行殇",
		old_sbxingshang_info: "①当一名角色受到伤害后（每回合限一次）或死亡时，你获得2枚“颂”标记（你至多拥有9枚“颂”标记）。②出牌阶段限两次，你可以：" + [
			"移去2枚“颂”标记，令一名角色摸X张牌并复原武将牌（X为场上死亡角色数，且X至少为3）",
			"移去3枚“颂”标记，令一名体力上限小于10的角色回复1点体力，增加1点体力上限，随机恢复一个已废除的装备栏",
			`移去4枚“颂”标记，获得一名阵亡角色武将牌上除主公技外的所有技能，然后你失去${get.poptip("old_sbxingshang")}、${get.poptip("old_sbfangzhu")}和${get.poptip("old_sbsongwei")}`,
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_sbfangzhu: "放逐",
		old_sbfangzhu_info: "出牌阶段限一次，你可以：" + [
			"移去1枚“颂”标记，令一名其他角色于手牌中只能使用基本牌直到其回合结束",
			"移去2枚“颂”标记，令一名其他角色于手牌中只能使用锦囊牌直到其回合结束",
			"移去3枚“颂”标记，令一名其他角色于手牌中只能使用装备牌直到其回合结束",
			"移去2枚“颂”标记，令一名其他角色的非Charlotte技能失效直到其回合结束",
			"移去2枚“颂”标记，令一名其他角色不能响应另一名角色使用的牌直到其回合结束",
			"移去3枚“颂”标记，令一名其他角色将武将牌翻面",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_sbfangzhu_info_doudizhu: "出牌阶段限一次，你可以：" + [
			"移去2个“颂”标记，令一名其他角色于手牌中只能使用锦囊牌直到其回合结束",
			"移去2个“颂”标记，令一名其他角色不能响应另一名角色使用的牌直到其回合结束",
			"移去3个“颂”标记，令一名其他角色将武将牌翻面",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_sbsongwei: "颂威",
		old_sbsongwei_info: "主公技。①出牌阶段开始时，你获得Y枚“颂”标记（Y为场上其他魏势力角色数的两倍）。②每局游戏限一次，你可以令一名其他魏势力角色失去武将牌上的所有技能。",

		old_sb_jiangwei: "旧谋姜维",
		old_sb_jiangwei_prefix: "旧|谋",
		old_sbzhiji: "志继",
		old_sbzhiji_info: `觉醒技。准备阶段，若你的手牌数不大于体力值，你减少1点体力上限，回复1点体力并摸两张牌，获得${get.poptip("old_sbbeifa")}。`,
		old_sbbeifa: "北伐",
		old_sbbeifa_info: "蓄力技（3/9）。" + [
			"出牌阶段，你可以消耗任意点蓄力值，将一张手牌当做等字数且未被记录的仅能对其他角色使用的牌使用或打出，然后记录之。",
			"你于回合内受到伤害或〖北伐〗记录牌名数达到X时，清除所有记录，然后若X大于1，蓄力值上限-1（X为此技能提供的蓄力值上限）。",
			"你的回合内，有转化牌被使用或打出时或有牌被弃置时，你获得对应实体牌数点蓄力值。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_sb_xuhuang: "旧谋徐晃",
		old_sb_xuhuang_prefix: "旧|谋",
		old_sbduanliang: "断粮",
		old_sbduanliang_info: "出牌阶段限两次。你可以与一名其他角色进行谋弈。若你赢，且你选择的选项为：“围城断粮”，若其判定区没有【兵粮寸断】，你将牌堆顶牌当【兵粮寸断】对其使用，否则你获得其一张牌；“擂鼓进军”，你视为对其使用一张【决斗】。",

		old_sb_yuanshao: "旧谋袁绍",
		old_sb_yuanshao_prefix: "旧|谋",
		old_sbluanji: "乱击",
		old_sbluanji_info: "①出牌阶段限一次。你可以将两张手牌当【万箭齐发】使用。②当其他角色因响应你使用的【万箭齐发】而打出【闪】时，你摸一张牌。",
		old_sbxueyi: "血裔",
		old_sbxueyi_info: "主公技，锁定技。①你的手牌上限+2X（X为场上其他群势力角色数）。②当你使用牌指定其他群势力角色为目标后，你摸一张牌。",

		old_sb_handang: "旧谋韩当",
		old_sb_handang_prefix: "旧|谋",
		old_sbjiefan: "解烦",
		old_sbjiefan_info: "出牌阶段限一次。你可以令一名角色选择一项：" + [
			"令所有攻击范围内含有其的角色依次弃置两张牌",
			"其摸等同于攻击范围内含有其的角色数+2的牌",
			`${get.poptip("rule_beishui")}：此技能失效直到你杀死一名角色，然后依次执行上述所有选项`,
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",

		old_sb_huaxiong: "旧谋华雄",
		old_sb_huaxiong_prefix: "旧|谋",

		old_sb_jiaxu: "旧谋贾诩",
		old_sb_jiaxu_prefix: "旧|谋",
		old_sbwansha: "完杀",
		old_sbwansha_info: "①你的回合内，不处于濒死状态的其他角色不能使用【桃】。②一名角色进入濒死状态时，你可以观看其手牌并选择其中零至两张牌（其他人不可见），然后其选择一项：1.你将这些牌分配给任意名不为其的角色；2.其弃置除这些牌以外的牌。",
		old_sbwansha_rewrite: "完杀·改",
		old_sbwansha_rewrite_info: "①你的回合内，不处于濒死状态的其他角色不能使用【桃】。②一名角色进入濒死状态时，你可以观看其手牌并选择其区域内零至三张牌（其他人不可见），然后其选择一项：1.你将这些牌分配给任意名不为其的角色；2.其弃置除这些牌以外的牌。",
		old_sbluanwu: "乱武",
		old_sbluanwu_info: `限定技。出牌阶段，你可令所有其他角色依次选择一项：①对距离最近（或之一）的另一名其他角色使用一张【杀】。②失去1点体力。一名角色因此失去体力后，你可以修改${get.poptip("old_sbwansha")}或者${get.poptip("sbweimu")}。`,

		old_sb_zhugejin: "旧谋诸葛瑾",
		old_sb_zhugejin_prefix: "旧|谋",
		old_sbhuanshi: "缓释",
		old_sbhuanshi_info: "一名角色的判定牌生效前，你可以观看牌堆顶X张牌（X为你的体力值），然后可以用此牌代替之或用一张手牌替换之。",
		old_sbhuanshi_tag: "牌堆顶",
		old_sbhongyuan: "弘援",
		old_sbhongyuan_info: "蓄力技（1/4）。你一次性获得至少两张牌时，可以消耗1点蓄力值并令至多两名角色各摸一张牌；一名其他角色一次性失去至少两张牌时，你可以消耗1点蓄力值令其摸两张牌。",
		old_sbmingzhe: "明哲",
		old_sbmingzhe_info: "锁定技。每轮限三次，你于回合外失去牌时，你选择一名角色：若其有蓄力技，其获得1点蓄力值；若你失去的牌中有非基本牌，其摸一张牌。",

		old_sb_zhangliao: "旧谋张辽",
		old_sb_zhangliao_prefix: "旧|谋",
		old_sbtuxi: "突袭",
		old_sbtuxi_info: "你的回合限三次，当你不因此技能获得牌后，你可以将其中任意张牌置入弃牌堆，然后获得至多X名其他角色各一张手牌（X为你以此法置入弃牌堆的牌数）。",
		old_sbdengfeng: "登锋",
		old_sbdengfeng_info: "准备阶段，你可以选择一名其他角色并选择一项：" + [
			"令其获得其装备区的至多两张牌。",
			"你获得牌堆中的一张【杀】。",
			`${get.poptip("rule_beishui")}：你失去1点体力。`,
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_sb_zhanghe: "旧谋张郃",
		old_sb_zhanghe_prefix: "旧|谋",
		old_sbliaoshi: "料势",
		old_sbliaoshi_info: `每回合限一次，你可以将一张“巧变”牌当任意基本牌使用或打出。`,

		old_sb_guojia: "旧谋郭嘉",
		old_sb_guojia_prefix: "旧|谋",
		old_sbyiji: "遗计",
		old_sbyiji_info: "当你受到1点伤害后或你每轮首次进入濒死状态时，你可以摸三张牌，然后你可以将至多等量张牌交给任意名其他角色。",

		old_sb_gaoshun: "旧谋高顺",
		old_sb_gaoshun_prefix: "旧|谋",
		old_sbxianzhen: "陷阵",
		old_sbxianzhen_info: "出牌阶段限一次。你可以选择一名其他角色，你于本阶段获得如下效果：1.你对其使用牌无距离限制；2.当你使用【杀】指定其为目标后，你可以与其拼点：若你赢，此【杀】无视防具且不计入次数，且若你本回合以此法对其造成的伤害小于2，你对其造成1点伤害；若其拼点牌为【杀】，则你获得之；若其拼点牌为其最后的手牌，则此【杀】对其造成伤害时，此伤害+1。",

		old_sb_xiahouyuan: "旧谋夏侯渊",
		old_sb_xiahouyuan_prefix: "旧|谋",
		old_sbzhengzi: "整辎",
		old_sbzhengzi_info: "回合结束时，若你本回合造成的伤害不少于你的体力值，则你可以复原武将牌并摸两张牌。",

		old_sb_lvbu: "旧谋吕布",
		old_sb_lvbu_prefix: "旧|谋",
		old_sbwushuang: "无双",
		old_sbwushuang_info: "锁定技。你使用的【杀】需两张【闪】才能抵消；与你进行【决斗】的角色每次需要打出两张【杀】。此【杀】或【决斗】造成伤害时，若受伤角色没有使用或打出过【杀】或【闪】响应，此伤害+1。",
		old_sbliyu: "利驭",
		old_sbliyu_info: `当你使用【杀】对一名其他角色造成伤害后，你可获得其区域内至多等同于伤害值张牌，然后其摸等量张牌。若你与其因此获得了全部类型的牌，其选择一项：1.你视为对其指定的另一名其他角色使用一张【决斗】；2.其获得${get.poptip("old_sbwushuang")}直到其下个回合结束。`,

		old_sb_daqiao: "旧谋大乔",
		old_sb_daqiao_prefix: "旧|谋",
		old_sbguose: "国色",
		old_sbguose_info: "出牌阶段限四次，你可以将一张♦牌当【乐不思蜀】使用或弃置场上一张【乐不思蜀】，然后你摸两张牌并弃置一张牌。",

		old_sb_sunce: "旧谋孙策",
		old_sb_sunce_prefix: "旧|谋",
		old_sbjiang: "激昂",
		old_sbjiang_info: [
			"当你使用【决斗】或红色【杀】指定目标后，或当你成为【决斗】或红色【杀】的目标后，你摸一张牌。",
			"当你使用【决斗】时，你可以额外指定一名目标，然后你失去1点体力。",
			"出牌阶段限一次。你可以将所有手牌当【决斗】使用。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_sbhunzi: "魂姿",
		old_sbhunzi_info: `觉醒技。当你脱离濒死状态后，你减1点体力上限，获得2点护甲，摸三张牌。然后你获得${get.poptip("sbyingzi")}和${get.poptip("gzyinghun")}。`,
		old_sbzhiba: "制霸",
		old_sbzhiba_info: "主公技，限定技。当你进入濒死状态时，你可以回复X点体力并修改〖激昂③〗为“出牌阶段限X次”（X为场上吴势力角色数）。然后其他吴势力角色依次受到1点无来源伤害，且当有角色因此死亡后，你摸三张牌。",

		old_sb_sp_zhugeliang: "牢谋诸葛亮",
		old_sb_sp_zhugeliang_prefix: "牢|谋",
		old_sbhuoji: "火计",
		old_sbhuoji_info: "使命技。" + [
			"使命：出牌阶段限一次。你可以对一名其他角色造成1点火焰伤害，然后你对所有与其势力相同的不为其的其他角色各造成1点火焰伤害。",
			`成功：准备阶段，若你本局游戏已对其他角色造成的火焰伤害不小于本局游戏总角色数，则你失去${get.poptip("old_sbhuoji")}和${get.poptip("old_sbkanpo")}，然后获得${get.poptip("old_sbguanxing")}和${get.poptip("old_sbkongcheng")}。`,
			"失败：使命成功前进入濒死状态。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_sbkanpo: "看破",
		old_sbkanpo_info: "①每轮开始时，你清除〖看破①〗记录的牌名，然后你可以依次记录至多3个未于上次发动〖看破①〗记录清除过的非装备牌牌名（对其他角色不可见）。②其他角色使用你〖看破①〗记录过的牌名的牌时，你可以移去一个〖看破①〗中的此牌名的记录令此牌无效，然后你摸一张牌。",
		old_sbguanxing: "观星",
		old_sbguanxing_info: [
			"准备阶段，你将所有“星”置入弃牌堆，将牌堆顶的X张牌置于你的武将牌上，称为“星”（X为你此次移去的“星”数+1且至多为7，若你此前未发动过〖观星①〗则X为7）。然后你可以将任意张“星”置于牌堆顶。",
			"结束阶段，若你未于本回合的准备阶段将“星”置于过牌堆顶，你可以将任意张“星”置于牌堆顶。",
			"你可以如手牌般使用或打出“星”。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_sbkongcheng: "空城",
		old_sbkongcheng_info: `锁定技。当你受到伤害时，若你拥有技能${get.poptip("old_sbguanxing")}，且若你：有“星”，你判定，若结果点数不大于你的“星”数，此伤害-1；没有“星”，此伤害+1。`,

		oldx_sb_sp_zhugeliang: "旧谋诸葛亮",
		oldx_sb_sp_zhugeliang_prefix: "旧|谋",
		oldx_sbhuoji: "火计",
		oldx_sbhuoji_info: "使命技。" + [
			"使命：出牌阶段限一次。你可以对一名其他角色造成1点火焰伤害，然后你对所有与其势力相同的不为其的其他角色各造成1点火焰伤害。",
			`成功：准备阶段，若你本局游戏已对其他角色造成的火焰伤害不小于本局游戏总角色数，则你失去${get.poptip("oldx_sbhuoji")}和${get.poptip("oldx_sbkanpo")}，然后获得${get.poptip("oldx_sbguanxing")}和${get.poptip("oldx_sbkongcheng")}。`,
			"失败：使命成功前进入濒死状态。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		oldx_sbkanpo: "看破",
		oldx_sbkanpo_info: "①每轮开始时，你清除〖看破①〗记录的牌名，然后你可以依次记录任意个未于上次发动〖看破①〗记录清除过的非装备牌牌名（对其他角色不可见，每局游戏至多记录10个牌名）。②其他角色使用你〖看破①〗记录过的牌名的牌时，你可以移去一个〖看破①〗中的此牌名的记录令此牌无效，然后你摸一张牌。",
		oldx_sbguanxing: "观星",
		oldx_sbguanxing_info: [
			"准备阶段，你将所有“星”置入弃牌堆，将牌堆顶的X张牌置于你的武将牌上，称为“星”（X为7-此前发动〖观星①〗次数的两倍，且X至少为0）。然后你可以将任意张“星”置于牌堆顶。",
			"结束阶段，若你未于本回合的准备阶段将“星”置于过牌堆顶，你可以将任意张“星”置于牌堆顶。",
			"你可以如手牌般使用或打出“星”。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		oldx_sbkongcheng: "空城",
		oldx_sbkongcheng_info: `锁定技。当你受到伤害时，若你拥有技能${get.poptip("oldx_sbguanxing")}，且若你：有“星”，你判定，若结果点数不大于你的“星”数，此伤害-1；没有“星”，此伤害+1。`,

		old_sb_menghuo: "旧谋孟获",
		old_sb_menghuo_prefix: "旧|谋",
		old_sbzaiqi: "再起",
		old_sbzaiqi_info: "蓄力技（3/7）。①弃牌阶段结束时，你可以消耗任意点蓄力值并选择等量名角色，然后令这些角色选择一项：1.令你摸一张牌；2.弃置一张牌，然后你回复1点体力。②每回合限一次。当你造成伤害后，你获得1点蓄力值。",

		old_sb_zhurong: "旧谋祝融",
		old_sb_zhurong_prefix: "旧|谋",
		old_sblieren: "烈刃",
		old_sblieren_info: "当你使用【杀】指定唯一目标后，你可以摸一张牌，然后与其拼点。若你赢，此【杀】结算结束后，你可以对另一名其他角色造成1点伤害。",
		old_sbjuxiang: "巨象",
		old_sbjuxiang_info: "锁定技。" + [
			"【南蛮入侵】对你无效。",
			"当其他角色使用【南蛮入侵】结算结束后，你获得此牌对应的所有实体牌。",
			"结束阶段，若你未于本回合使用过【南蛮入侵】，你将一张游戏外的随机【南蛮入侵】（共八张）交给一名角色。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_sb_guanyu: "旧谋关羽",
		old_sb_guanyu_prefix: "旧|谋",
		old_sbwusheng: "武圣",
		old_sbwusheng_wusheng_backup: "武圣",
		old_sbwusheng_info: "你可以将一张手牌当作任意【杀】使用或打出。出牌阶段开始时，你可以选择一名非主公的其他角色，本阶段对其使用【杀】无距离和次数限制，使用【杀】指定其为目标后摸一张牌，对其使用五张【杀】后不能对其使用【杀】。",

		old_sb_zhaoyun: "旧谋赵云",
		old_sb_zhaoyun_prefix: "旧|谋",
		old_sblongdan: "龙胆",
		old_sblongdan_info: "蓄力技（1/4）。①你可以消耗1点蓄力值，将【杀】当做【闪】或将【闪】当做【杀】使用或打出，然后你摸一张牌。②一名角色的回合结束时，你获得1点蓄力值。",
		old_sbjizhu: "积著",
		old_sbjizhu_info: `准备阶段开始时，你可以和一名其他角色进行${get.poptip("rule_xieli")}。其的下个结束阶段开始时，若你与其${get.poptip("rule_xieli")}成功，则你修改${get.poptip("old_sblongdan_shabi")}直到你的下个回合结束后。`,
		old_sblongdan_shabi: "龙胆",
		old_sblongdan_shabi_info: "蓄力技（1/4）。①你可以消耗1点蓄力值，将一张基本牌当做任意基本牌使用或打出，然后你摸一张牌。②一名角色的回合结束时，你获得1点蓄力值。",

		old_sb_fazheng: "旧谋法正",
		old_sb_fazheng_prefix: "旧|谋",
		old_sbxuanhuo: "眩惑",
		old_sbxuanhuo_info: "①出牌阶段限一次。你可以将一张牌交给一名没有“眩”标记的其他角色，然后令其获得“眩”标记。②当有“眩”的其他角色于摸牌阶段外获得牌后，若你以此法于其本次获得“眩”的期间内获得其的牌数小于5，你随机获得其一张手牌。",
		old_sbenyuan: "恩怨",
		old_sbenyuan_info: "锁定技。准备阶段，若场上存在有“眩”的角色，你移去该角色的“眩”，且你于其本次获得“眩”的期间内获得其的牌数：不小于3，你交给其两张牌；小于3，其失去1点体力，你回复1点体力。",

		old_sb_huangzhong: "旧谋黄忠",
		old_sb_huangzhong_prefix: "旧|谋",
		old_sbliegong: "烈弓",
		old_sbliegong_info: [
			"你使用【杀】可以选择你距离不大于此【杀】点数的角色为目标。",
			"当你使用牌时，或成为其他角色使用牌的目标后，你记录此牌的花色。",
			"当你使用【杀】指定唯一目标后，若你〖烈弓②〗的记录不为空，则你可亮出牌堆顶的X张牌（X为你〖烈弓②〗记录过的花色数-1），令此【杀】的伤害值基数+Y（Y为亮出牌中被〖烈弓②〗记录过花色的牌的数量），且目标角色不能使用〖烈弓②〗记录过花色的牌响应此【杀】。此【杀】使用结算结束后，你清除〖烈弓②〗的记录。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_sb_gongsunzan: "旧谋公孙瓒",
		old_sb_gongsunzan_prefix: "旧|谋",
		old_sbqiaomeng: "趫猛",
		old_sbqiaomeng_info: `当你使用【杀】造成伤害后，若你有${get.poptip("sbyicong")}，你可以选择一项：1.弃置受伤角色区域里的一张牌并摸两张牌；2.获得4点蓄力值。`,

		old_sb_huanggai: "旧谋黄盖",
		old_sb_huanggai_prefix: "旧|谋",
		old_sbzhaxiang: "诈降",
		old_sbzhaxiang_info: "锁定技。①摸牌阶段，你多摸X张牌。②你于每个回合使用的前X张牌无距离与次数限制且不能被响应（X为你已损失的体力值）。",

		old_sb_ganning: "旧谋甘宁",
		old_sb_ganning_prefix: "旧|谋",
		old_sbqixi: "奇袭",
		old_sbqixi_info: "你可以将一张黑色牌当作【过河拆桥】使用。你使用非转化非虚拟的【过河拆桥】可以改为：出牌阶段，对一名区域内有牌的角色使用，你弃置其区域内的所有牌。",
		old_sbfenwei: "奋威",
		old_sbfenwei_info: "限定技。当一名角色使用的锦囊牌指定了至少两名角色为目标时，你可以令此牌对其中任意名角色无效，然后你获得牌堆中的X张【过河拆桥】（X为你选择的角色数）。",

		old_sb_xiaoqiao: "旧谋小乔",
		old_sb_xiaoqiao_prefix: "旧|谋",
		old_sbtianxiang: "天香",
		old_sbtianxiang_info: [
			"出牌阶段限三次，你可以交给一名没有“天香”标记的其他角色一张红色牌，然后令其获得此牌花色的“天香”标记。",
			"当你受到伤害时，你可以移去一名角色的“天香”标记，若此“天香”标记为：红桃，你防止此伤害，其受到伤害来源对其造成的1点伤害（若没有伤害来源则改为无来源伤害）；方片，其交给你两张牌。",
			"准备阶段，你移去场上所有的“天香”标记，然后摸X张牌（X为移去的“天香”标记数+3）。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		//兵势篇
		old_pot_chenqun: "旧势陈群",
		old_pot_chenqun_prefix: "旧|势",
		old_potfaen: "法恩",
		old_potfaen_info: "有角色使用牌时，若上一张牌的使用者为你，你可选择：1.令其摸一张牌；2.令其弃置一张牌。若如此做，本回合下一张牌被使用时，使用者将额外执行另一项。",
		old_potdingpin: "定品",
		old_potdingpin_info: "每轮限一次，每回合结束时，你可令本回合失去牌最多的一名角色执行一次额外的摸牌阶段。",

		old_pot_heqi: "旧势贺齐",
		old_pot_heqi_prefix: "旧|势",
		old_potshanxi: "闪袭",
		old_potshanxi_info: `出牌阶段每名角色限一次，若你${get.poptip("potshanxi_yingji")}的数量大于其他手牌数，你可将任意张${get.poptip("potshanxi_yingji")}当【决斗】对其使用，且造成的伤害值改为本次转化牌的数量。`,
		old_potqizhou: "绮胄",
		old_potqizhou_info: `当有牌进入你的场上后，你可将一名角色的至多X张手牌标记为${get.poptip("potshanxi_yingji")}（X为你与此牌使用者场上牌数量的和）。若本次被标记牌中【杀】最多，下次发动此技能后，你摸X张${get.poptip("potshanxi_yingji")}。摸牌阶段，你额外摸两张${get.poptip("potshanxi_yingji")}。`,

		old_pot_lusu: "旧势鲁肃",
		old_pot_lusu_prefix: "旧|势",
		old_pothaoshi: "好施",
		old_pothaoshi_info: "结束阶段，你可以选择一名其他角色：直到你的下个回合开始，其可以如手牌般使用或打出你的手牌。你因此失去最后的手牌时，你将手牌摸至等同于体力上限数张。",

		old_pangxi: "旧势庞羲",
		old_pangxi_prefix: "旧|势",
		old_mbxuye: "蓄业",
		old_mbxuye_info: "当全场手牌数最少的角色受到伤害后，你可以令其摸两张牌，然后若其手牌数因此成为全场最多，你将其区域里的一张牌置于牌堆顶。",
		old_mbkuangxiang: "匡襄",
		old_mbkuangxiang_info: `出牌阶段限一次，你可以与一名手牌数不大于你的其他角色交换手牌，且直到你的下个出牌阶段开始前，你或其失去所有因此获得的手牌后，你可以执行一次${get.poptip("old_mbxuye")}的效果（不受发动次数影响）。`,

		old_mb_zhangyan: "旧势张燕",
		old_mb_zhangyan_prefix: "旧|势",
		old_mbfeijing: "飞径",
		old_mbfeijing_info: "你可以将一张伤害类锦囊牌当做【杀】使用或打出。你使用【杀】指定唯一目标时，可以令你与其中间逆时针或顺时针方向上的所有角色同时展示并依次弃置一张手牌，然后你可以选择一种颜色，令弃置此颜色牌的角色成为此【杀】的额外目标。",
		old_mbxiaoge: "骁戈",
		old_mbxiaoge_info: `锁定技。你使用的【杀】：对因${get.poptip("old_mbfeijing")}成为此【杀】目标的角色造成伤害时，防止之，然后你回复1点体力并获得其因${get.poptip("old_mbfeijing")}弃置的牌；仅指定了一名角色为目标，此【杀】结算后你视为对其使用一张【决斗】。`,

		old_pot_xinxianying: "旧势辛宪英",
		old_pot_xinxianying_prefix: "旧|势",
		old_potjiejie: "诫节",
		old_potjiejie_info: `每名角色的出牌阶段限一次，当前回合角色可以令你观看其手牌，然后你可以选择一种花色，若其手牌：1.包含此花色，其本回合使用此花色的牌无次数限制，然后弃置其余花色的手牌；2.不包含此花色，其获得此花色的一张牌。若其本轮以此法向你展示牌所包含的花色为唯一最多，你对其发动一次${get.poptip("potqingshi")}。`,

		old_guoyuan: "旧势国渊",
		old_guoyuan_prefix: "旧|势",
		old_mbxiugeng: "修耕",
		old_mbxiugeng_info: "回合开始时，你可以记录至多三名角色的手牌数。若如此做，这些角色的下一个摸牌阶段开始时若其手牌数：小于等于记录值，其摸两张牌；大于等于记录值，其手牌上限+1。",
		old_mbchenshe: "陈赦",
		old_mbchenshe_info: "当一名其他角色进入濒死状态时，你可以依次弃置你、该角色、伤害来源的各一张牌，若这些角色以此法弃置了共计三张牌，且这些牌的颜色皆相同，则其回复体力至上限，然后你失去此技能。",

		old_mb_chenzhi: "旧势陈祗",
		old_mb_chenzhi_prefix: "旧|势",
		old_mbrenxing: "任行",
		old_mbrenxing_info: "每回合首次有牌不于弃牌阶段被弃置时，你可选择一项：1.与当前回合角色各摸一张牌；2.弃置一名本回合未使用或打出过【杀】的角色一张牌。",

		old_pot_weiyan: "旧势魏延",
		old_pot_weiyan_prefix: "旧|势",
		old_potzhongao: "忠傲",
		old_potzhongao_info: "使命技。" + [
			`游戏开始时，你获得${get.poptip("potkuanggu")}。`,
			`成功：你杀死一名角色，升级${get.poptip("potkuanggu")}，回复X点体力并摸X张牌，体力值已满则改为摸等量张牌（X为你剩余的“壮誓”次数）。`,
			`失败：你进入濒死，或你未于出牌阶段开始时执行${get.poptip("old_potzhuangshi")}，失去${get.poptip("old_potzhuangshi")}并获得${get.poptip("kunfen")}，然后你回复1点体力并摸两张牌。`,
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_potzhuangshi: "壮誓",
		old_potzhuangshi_info: "出牌阶段开始时，你可以执行任意项：1.失去任意点体力，令你此阶段使用的前等量张牌不计入次数限制；2.弃置任意张手牌，令你此阶段使用的前等量张牌无距离限制且不可被响应。若均不执行，你增加1点体力上限并回复1点体力。",
		old_potzhuangshi_tag: "已选择弃置",

		old_pot_taishici: "旧势太史慈",
		old_pot_taishici_prefix: "旧|势",
		old_pothanzhan: "酣战",
		old_pothanzhan_info: "出牌阶段限一次，你可以选择一名其他角色，你与其将手牌数摸至X张（X为各自体力上限且至多摸三张），然后你视为对其使用一张【决斗】。",
		old_potzhanlie: "战烈",
		old_potzhanlie_info: "①一名角色的回合开始时，你记录X（X为你的攻击范围），本回合中的前X张【杀】进入弃牌堆后，你获得等量“烈”标记（你至多拥有8枚“烈”标记）。②出牌阶段结束时，你可移除全部”烈”标记（没有标记也可发动），视为使用一张无次数限制的【杀】并选择以下选项中的至多Y项（Y为你本次移除的标记数/2，向下取整）：" + [
			"令此【杀】可以额外指定一个目标",
			"令此【杀】基础伤害值+1",
			"令此【杀】需额外弃置一张牌方可响应",
			"此【杀】结算完毕后，你摸两张牌",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",
		old_potzhenfeng: "振锋",
		old_potzhenfeng_info: `限定技。出牌阶段，你可以选择一项：①回复2点体力。②修改${get.poptip("old_pothanzhan")}和${get.poptip("old_potzhanlie")}描述中的“X”为当前体力值、已损失体力值、存活角色数中的一项（拥有对应技能方可选择）。`,

		old_pot_lougui: "旧势娄圭",
		old_pot_lougui_prefix: "旧|势",
		old_potjiyu: "急御",
		old_potjiyu_info: "①出牌阶段限一次，你可以弃置一张手牌，从牌堆中随机获得与此牌类别不同的牌各一张。②当你失去本阶段因〖急御①〗获得的所有牌后，你重置〖急御①〗。",

		old_pot_chendao: "旧势陈到",
		old_pot_chendao_prefix: "旧|势",
		old_pothongyi: "弘毅",
		old_pothongyi_info: "锁定技。①游戏开始时，你获得2枚「毅」标记；当你造成或受到1点伤害后，你获得1枚「毅」标记；你至多拥有4枚「毅」标记。②准备阶段，你选择一项：1.摸X张牌（X为你拥有的「毅」标记数）；2.移去所有「毅」标记，视为使用等量的【杀】。",

		old_pot_yuji: "旧势于吉",
		old_pot_yuji_prefix: "旧|势",
		old_potdaozhuan: "道转",
		old_potdaozhuan_info: "每轮每种牌名限一次，你可以将你与当前回合角色的共X张牌置入弃牌堆（X为本回合所有角色使用牌的类别数，X为0则跳过此步骤），视为使用一张基本牌。若X不为0且当前回合角色因此失去了X张牌，则本轮此技能失效。",
		old_potfuji: "符济",
		old_potfuji_info: "出牌阶段限一次，你可以展示全场至多Y张手牌并令等量角色获得之（Y为场上其他角色数）。因此获得【杀】的角色使用【杀】造成的伤害+1直到你的下个回合开始；因此获得【闪】的角色使用【闪】结算完毕后摸一张牌直到你的下个回合开始。然后若你的手牌数为全场最低，则你摸两张牌，获得这两项效果直到你的下个回合开始。",

		//海外
		old_tw_huojun: "旧TW霍峻",
		old_tw_huojun_prefix: "旧|TW",
		old_twjieyu: "竭御",
		old_twjieyu_info: "结束阶段开始时，或当你于一轮内第一次受到伤害后，你可以弃置所有手牌，然后从弃牌堆中获得不同牌名的基本牌各一张。",

		old_tw_guohuai: "旧TW界郭淮",
		old_tw_guohuai_prefix: "旧|TW|界",
		old_twjingce: "精策",
		old_twjingce_info: "当你于出牌阶段使用第X张牌结算完毕后，你可以摸X张牌（X为你的体力值）。若此阶段你此前已摸过牌或本回合造成过伤害，你获得1枚“策”标记。",
		old_yuzhang: "御嶂",
		old_yuzhang_info: "你可以弃置1枚“策”标记，然后跳过一个阶段。当你受到伤害后，你可弃置1枚“策”标记，然后选择一项：1.令伤害来源弃置X张牌（X为其体力值）；2.令伤害来源本回合不能再使用或打出牌。",

		oldx_quancong: "旧全琮",
		oldx_quancong_prefix: "旧",
		old_zhenshan: "振赡",
		old_zhenshan_info: "当你需要使用或打出一张基本牌时，你可以与一名手牌数少于你的角色交换手牌，视为使用或打出此牌。",

		old_tw_baoxin: "牢鲍信",
		old_tw_baoxin_prefix: "牢",
		old_twmutao: "募讨",
		old_twmutao_info: "出牌阶段限一次。你可以选择一名角色，令其将手牌中所有的【杀】依次交给其下家开始的每一名角色。然后其对最后一名以此法获得【杀】的角色A造成X点伤害（X为A手牌中【杀】的数量且至多为3）。",
		old_twyimou: "毅谋",
		old_twyimou_info: "当与你距离1以内的一名角色受到伤害后，你可以选择一项：" + [
			"令其从牌堆中获得一张【杀】",
			"令其将一张手牌交给另一名角色并摸两张牌",
			`${get.poptip("rule_beishui")}：将所有手牌交给其，然后依次执行上述所有选项`,
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",

		old_tw_zhangmancheng: "旧TW张曼成",
		old_tw_zhangmancheng_prefix: "旧|TW",
		old_twbudao: "布道",
		old_twbudao_info: `限定技。准备阶段，你可减1点体力上限，回复1点体力并选择获得一个${get.poptip("twbudao")}技能池里的技能。然后你可以令一名其他角色也获得此技能并交给你一张牌。`,

		old_tw_guanqiujian: "旧TW毌丘俭",
		old_tw_guanqiujian_prefix: "旧|TW",

		old_tw_niufudongxie: "旧牛辅董翓",
		old_tw_niufudongxie_prefix: "旧",
		old_twjuntun: "军屯",
		old_twjuntun_info: `①游戏开始时或当其他角色死亡后，你可令一名角色获得${get.poptip("old_twxiongjun")}。②当其他角色造成伤害后，若其拥有${get.poptip("old_twxiongjun")}，你获得等同于此次伤害值的暴虐值。`,
		old_twxiongxi: "凶袭",
		old_twxiongxi_info: "每回合每名角色限一次，出牌阶段，你可以弃置X张牌对一名其他角色造成1点伤害（X为你的暴虐值与暴虐值上限之差）。",
		old_twxiongjun: "凶军",
		old_twxiongjun_info: `锁定技。当你造成伤害后，所有拥有${get.poptip("old_twxiongjun")}的角色摸一张牌。`,

		old_xia_zhaoe: "旧赵娥",
		old_xia_zhaoe_prefix: "旧",
		old_twyanshi: "言誓",
		old_twyanshi_info: [
			"游戏开始时，你选择一名其他角色，称为“言誓”角色。",
			"当你或“言誓”角色受到二者之外角色造成的伤害后，你摸一张牌并令伤害来源获得1枚“誓”标记。",
			"你对有“誓”的角色使用牌无距离限制。",
			"当你对有“誓”的角色造成伤害时，此伤害+1，且当你对这些角色造成伤害后，你摸等同于伤害值的牌并移去其1枚“誓”。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_twrenchou: "刃仇",
		old_twrenchou_info: "锁定技。当你或“言誓”角色死亡时，若二者中的另一名角色A存活，A对杀死你或其的角色造成X点伤害（X为A的体力值）。",

		old_xia_guanyu: "旧侠关羽",
		old_xia_guanyu_prefix: "旧|侠",
		old_twzhongyi: "忠义",
		old_twzhongyi_info: "锁定技。①你使用【杀】无距离限制。②当你使用【杀】结算完毕后，你选择一项：" + [
			"摸X张牌",
			"回复X点体力",
			`${get.poptip("rule_beishui")}：失去Y点体力，依次执行以上两项（X为此牌造成的伤害值，Y为你本局游戏此前选择此项的次数+1）`,
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",

		old_huan_zhugeliang: "旧幻诸葛亮",
		old_huan_zhugeliang_prefix: "旧|幻",
		old_twhunyou: "魂游",
		old_twhunyou_info: `限定技。当你处于濒死状态时，你可以将体力值回复至1点，若如此做，本回合当你受到伤害时或失去体力时，取消之；当前回合结束后，你入幻：摸X张牌并进行一个额外的回合（X为${get.poptip("twbeiding")}记录牌名数，且至多为7）。`,
		old_twchanggui: "怅归",
		old_twchanggui_info: "锁定技。结束阶段，若你的体力值为全场最低且不等于体力上限，你须退幻：将体力上限调整为当前体力值。",

		old_huan_weiyan: "旧幻魏延",
		old_huan_weiyan_prefix: "旧|幻",
		old_twpiankuang: "偏狂",
		old_twpiankuang_info: "锁定技。你使用的牌造成的伤害+Y（Y为你本回合使用过的且造成过伤害的相同牌名的牌的数量，且至多为3）。",

		old_huan_zhugeguo: "旧幻诸葛果",
		old_huan_zhugeguo_prefix: "旧|幻",
		old_rexianyuan: "仙援",
		old_rexianyuan_info: [
			"一轮游戏开始时，你获得4枚“仙援”标记（一名角色至多拥有4枚“仙援”标记）。",
			"出牌阶段，你可以将“仙援”标记分配给其他角色。",
			"拥有“仙援”标记的角色的出牌阶段开始时，你选择一项：1.观看其手牌，将其中至多X张牌置于牌堆顶；2.令其摸X张牌（X为其拥有的“仙援”标记数）。然后若当前回合角色不为你，则移去其所有“仙援”标记。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),

		old_huan_caoang: "旧幻曹昂",
		old_huan_caoang_prefix: "旧|幻",
		old_twchihui: "炽灰",
		old_twchihui_info: "其他角色的回合开始时，你可废除一个装备栏并选择一项：1.弃置其区域内的一张牌；2.将牌堆中的一张与此次废除的装备栏相同副类别的装备牌置入其装备区。若如此做，你失去1点体力，然后摸X张牌（X为你已损失的体力值）。",
		old_twfuxi: "赴曦",
		old_twfuxi_info: `${get.poptip("rule_chihengji")}。当你进入濒死状态时或装备栏均废除后，你可选择依次执行一至两项：` + [
			"当前回合结束时，你执行一个额外的回合",
			`保留${get.poptip("old_twchihui")}直到下次退幻`,
			"将手牌数摸至体力上限（至多摸至五张）",
			"若你的装备栏均废除，恢复所有装备栏",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。然后你入幻：将体力值回复至体力上限。",
		old_twhuangzhu: "煌烛",
		old_twhuangzhu_info: "准备阶段，你可选择一个废除的装备栏，从牌堆或弃牌堆中随机获得一张对应副类别的装备牌，并记录其牌名。出牌阶段开始时，你可选择或变更至多两个已记录且与已废除的装备栏相同副类别的装备牌牌名（每种副类别限一个）。你视为拥有选择的牌名的效果直到此装备栏恢复。",
		old_twliyuan: "离渊",
		old_twliyuan_info: "你可将一张与你已废除的装备栏对应副类别的装备牌当【杀】使用或打出（无距离和次数限制），然后你摸两张牌。",
		old_twjifa: "冀筏",
		old_twjifa_info: `锁定技。当你进入濒死状态时，你减X点体力上限（X为你上次发动${get.poptip("old_twfuxi")}选择的项数），保留${get.poptip("old_twhuangzhu")}或${get.poptip("old_twliyuan")}直到下次入幻，然后退幻：将体力值回复至体力上限。`,

		old_tw_gexuan: "旧TW葛玄",
		old_tw_gexuan_prefix: "旧|TW",
		old_twdanfa: "丹法",
		old_twdanfa_info: "当你使用或打出的牌结算结束后，若此牌花色与你拥有的「丹」均不相同，你可以将此牌置于你的武将牌上，称为「丹」，然后摸一张牌。",
		old_twlingbao: "灵宝",
		old_twlingbao_info: "出牌阶段，你可以弃置两张花色不同的「丹」并摸两张牌，然后根据其情况执行如下效果：均为红色，你令一名角色从牌堆中获得两张基本牌；均为黑色，你弃置一名角色至多两个不同区域的共计至多两张牌；颜色不同，你令一名角色摸两张牌，另一名角色弃一张牌。然后若你于本回合弃置过两张相同花色的「丹」，则此技能失效直到回合结束。",

		old_jsrg_huangfusong: "旧TW起皇甫嵩",
		old_jsrg_huangfusong_prefix: "旧|TW|起",
		old_twjuxia: "居下",
		old_twjuxia_info: `①每回合限一次，其他角色使用牌指定你为目标后，若其技能数多于你，则你可以令此牌对你无效，然后你摸两张牌。②准备阶段，若你没有${get.poptip("twguanhuo")}，则你可以获得之。`,

		old_tw_huangfusong: "旧TW皇甫嵩",
		old_tw_huangfusong_prefix: "旧|TW",
		old_twtaoluan: "讨乱",
		old_twtaoluan_info: "每回合限一次，当一名角色的判定结果确认时，你可以弃置一张与判定结果颜色相同的牌，然后终止导致此判定发生的上级事件并获得判定牌。",
		old_twshiji: "势击",
		old_twshiji_info: "准备阶段或当你受到伤害后，你从牌堆或弃牌堆中获得两张颜色不同的牌，然后你可以弃置一张牌，与弃置牌颜色相同的牌于本回合内被展示后，你摸一张牌。你使用【火攻】造成伤害后，可以获得对方【火攻】展示的牌。",
		old_twzhengjun: "整军",
		old_twzhengjun_info: "当你不因使用或打出失去手牌后，你可以选择一项：1.从牌堆或弃牌堆中获得一张【火攻】；2.将手牌补至体力上限。当你一回合内因此技能获得的牌数不小于3时，此技能本回合失效。",

		old_tw_jiangji: "旧TW蒋济",
		old_tw_jiangji_prefix: "旧|TW",
		old_twjilun: "机论",
		old_twjilun_info: `当你受到伤害后，你可以摸X张牌，或视为使用一张未被此技能记录过的基本牌或〖急筹①〗记录过且未被此技能记录过的普通锦囊牌并记录此牌（X为【急筹①】已记录牌名的数量且X至少为1）。`,

		old_tw_zhangzhao: "旧张昭",
		old_tw_zhangzhao_prefix: "旧",
		old_twchungang: "纯刚",
		old_twchungang_info: "锁定技。一名其他角色于摸牌阶段外获得超过一张牌时，你令其弃置一张牌。",

		old_tw_zhanghong: "旧张纮",
		old_tw_zhanghong_prefix: "旧",
		old_twquanqian: "劝迁",
		old_twquanqian_info: `昂扬技。出牌阶段限一次，你可以将至多四张花色各不相同的手牌交给一名其他角色，然后若你交出的牌数大于1，则你从牌堆中获得一张装备牌，然后选择一项：①将手牌数摸至与其相同。②观看其手牌并获得其一种花色的所有牌。${get.poptip("rule_jiang")}：你弃置六张手牌。`,
		old_twrouke: "柔克",
		old_twrouke_info: "锁定技。当你于摸牌阶段外获得超过一张牌时，你摸一张牌。",

		old_tw_shen_lvmeng: "旧TW神吕蒙",
		old_tw_shen_lvmeng_prefix: "旧|TW|神",
		old_twshelie: "涉猎",
		old_twshelie_info: "①摸牌阶段，你可以改为亮出牌堆顶的五张牌，然后选择获得其中花色不同的牌。②每轮限一次。结束阶段，若你本回合使用的花色数不小于你的体力值，你执行一个额外的摸牌阶段或出牌阶段。",
		old_twgongxin: "攻心",
		old_twgongxin2: "攻心",
		old_twgongxin_info: "出牌阶段限一次。你可以观看一名其他角色的手牌，然后你可以展示其中一张牌并选择一项：1.弃置此牌；2.将此牌置于牌堆顶。若该角色手牌中的花色数因此减少，你选择一种颜色，其于本回合不能使用或打出该颜色的牌。",

		//联动卡
		old_strong_caochong: "旧曹冲",
		old_strong_caochong_ab: "旧冲儿",
		old_strong_caochong_prefix: "旧",

		old_jm_yuanshu: "旧集蜜袁术",
		old_jm_yuanshu_ab: "哈基术",
		old_mbmaodie: "冒迭",
		old_mbmaodie_info: "锁定技。你使用牌后，若造成伤害，你本回合下一次使用的伤害牌需大于此牌字数；若未造成伤害，你获得一张目标角色的初始手牌。",

		//怀旧
		old_new_simayi: "旧手杀神司马懿",
		old_new_simayi_prefix: "旧|手杀神",
		old_jilin: "戢鳞",
		old_jilin_info: [
			"游戏开始时，你将牌堆顶三张牌暗置于你的武将牌上，称为“志”。",
			"当你成为其他角色使用牌的目标时，你可以明置一张暗置的“志”令此牌对你无效。",
			"回合开始时，你可用任意张手牌替换等量暗置的“志”。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_yingyou: "英猷",
		old_yingyou_info: "①出牌阶段开始时，你可明置一张“志”然后摸X张牌（X为明置的“志”的数量）。②当你失去与明置的“志”其中一张花色相同的牌时，你摸一张牌。",
		old_yingtian: "应天",
		old_yingtian_info: `觉醒技。一名角色死亡后，若场上势力数不大于2，则你获得${get.poptip("reguicai")}、${get.poptip("rewansha")}、${get.poptip("lianpo")}并失去${get.poptip("old_yingyou")}且你本局游戏使用牌没有距离限制。`,

		//新一将成名
		old_v_sunce: "旧威孙策",
		old_v_sunce_prefix: "旧|威",
		old_dczhifeng: "猘锋",
		old_dczhifeng_info: "每回合限X次（X为游戏人数）。当你的手牌数：大于体力值时，你可将至少一张黑色牌当作不计入次数的【酒】使用；小于体力值时，你可将一张红色牌当作无距离限制的任意【杀】或【闪】使用或打出，然后将手牌摸至体力上限；等于体力值时，你可将任意张牌当作【决斗】使用。",
		old_dcweijing: "威靖",
		old_dcweijing_info: `其他吴势力角色的回合开始时，你可令其执行一项：1.受到你造成的1点伤害；2.交给你一张牌，然后其可发动一次对应条件的${get.poptip("old_dczhifeng")}。`,

		old_wufu: "旧伍孚",
		old_wufu_prefix: "旧",

		old_lukai: "旧陆凯",
		old_lukai_prefix: "旧",
		old_bushi: "卜筮",
		old_bushi_info: [
			"你使用♠牌无次数限制。",
			"当你使用或打出♥牌后，你摸两张牌。",
			"结束阶段或当你成为♣牌的目标后，你从牌堆或弃牌堆获得一张♦牌。",
			"准备阶段，你可调整此技能中四种花色的对应顺序。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
		old_zhongzhuang: "忠壮",
		old_zhongzhuang_info: "锁定技。当你造成伤害时，若你的攻击范围：小于3，你令此伤害+1；大于3，你将此伤害值改为1。",

		old_yj_majun: "旧马钧",
		old_yj_majun_prefix: "旧",
		old_jingyi: "精益",
		old_jingyi_info: "锁定技。当有实体牌进入你的装备区后，你摸X张牌，然后弃置两张牌（X为你装备区内实体牌的数量）。",

		old_xunyuxunyou: "旧荀彧荀攸",
		old_xunyuxunyou_prefix: "旧",
		old_zhinang: "智囊",
		old_zhinang_info: "当你使用锦囊牌后，你可以获得一个技能台词包含“谋”的技能；当你使用装备牌后，你可以获得一个技能名包含“谋”的技能。",
		old_gouzhu: "苟渚",
		old_gouzhu_info: "你发动技能后，若此技能为：锁定技，回复1点体力；觉醒技，获得一张基本牌；限定技，对随机一名其他角色造成1点伤害；转换技，手牌上限+1；主公技，增加1点体力上限。",

		old_v_sunquan: "旧威孙权",
		old_v_sunquan_prefix: "旧|威",
		old_dcwoheng: "斡衡",
		old_dcwoheng_info: "出牌阶段或当你受到伤害后，你可令一名角色摸或弃置X张牌，选择其他角色结算后其手牌数与你不同或选择自己时，此技能失效至本回合结束（X为此技能本轮发动的次数）。",
		old_dcjizheng: "集征",
		old_dcjizheng_info: "威主技，其他吴势力角色出牌阶段限一次，其可交给你一张牌，则其本回合使用牌无距离限制。其他角色出牌阶段限一次，其可交给你一张牌，则其本回合使用的下张牌无距离限制。",

		//线下
		diy_zhujun: "蛇朱儁",
		diy_zhujun_prefix: "蛇",
		diy_juxiang: "拒降",
		diy_juxiang_info: "锁定技。一名其他角色脱离濒死状态时，你可以对其造成1点伤害。",

		diy_liaohua: "蛇廖化",
		diy_liaohua_prefix: "蛇",
		diy_fuli: "伏枥",
		diy_fuli_info: "锁定技。当你处于濒死状态时，你可以将体力回复到X点，然后若你的体力值为场上唯一最高，你翻面。（X为场上势力数）。",

		diy_zhangfei: "蛇张飞",
		diy_zhangfei_prefix: "蛇",
		diy_paoxiao: "咆哮",
		diy_paoxiao_info: "锁定技。你使用【杀】无次数限制；若你使用的【杀】被抵消，本回合你下一次使用【杀】造成的伤害+1。",
		diy_tishen: "替身",
		diy_tishen_info: "锁定技。回合开始时，你可以将体力回复至体力上限，然后摸X张牌（X为你回复的体力值）。",

		//十常侍
		lm_scs: "十常侍单体",
		lm_shichangshi: "真十常侍",
		lm_shichangshi_prefix: "真",
		lm_zhangrang: "张让",
		lm_zhaozhong: "赵忠",
		lm_sunzhang: "孙璋",
		lm_bilan: "毕岚",
		lm_xiayun: "夏恽",
		lm_hankui: "韩悝",
		lm_lisong: "栗嵩",
		lm_duangui: "段珪",
		lm_guosheng: "郭胜",
		lm_gaowang: "高望",

		lmCharacter_diy: "修改",
		lmCharacter_sw: "神武",
		lmCharacter_head: "头像",
		lmCharacter_other: "其他",

		//头像
		aaAronaPurana: "Arona&Purana",
		aaAqua: "阿夸",
		abAqua: "阿库娅",
		aamomo: "桃",
		aamidori: "绿",
		aahikari: "光",
		aanozomi: "望",
		aaNina: "仁菜",
		aaKotone: "琴音",

		wangtaowangyue: "王桃王悦",

		lm_old_caocao: "凌神曹操",
		lm_old_caocao_prefix: "凌|神",
		lmjunkguixin: "归心",
		lmjunkguixin_info: "每轮开始时和你的回合结束时，你可以选择一项：①获得剩余武将牌堆的所有主公技的其中一个技能。②更改一名其他角色的势力。",

		sw_guanyu: "☆神关羽",
		sw_guanyu_prefix: "☆神",
		sw_lvmeng: "☆神吕蒙",
		sw_lvmeng_prefix: "☆神",
		sw_zhugeliang: "☆神诸葛亮",
		sw_zhugeliang_prefix: "☆神",

		sw_zhouyu: "☆神周瑜",
		sw_zhouyu_prefix: "☆神",
		miniqinyin: "琴音",
		miniqinyin_info: "弃牌阶段结束时，若你于此阶段内弃置过牌，则你可以选择一项：" + [
			"令所有角色各回复1点体力",
			"令所有角色各失去1点体力",
			"令所有角色各摸一张牌",
		].map((str, index) => `${index + 1}.${str}`).join("；<br>") + "。",

		sw_simayi: "☆神司马懿",
		sw_simayi_prefix: "☆神",
		sw_zhaoyun: "☆神赵云",
		sw_zhaoyun_prefix: "☆神",
		sw_caocao: "☆神曹操",
		sw_caocao_prefix: "☆神",
		sw_lvbu: "☆神吕布",
		sw_lvbu_prefix: "☆神",
		sw_liubei: "☆神刘备",
		sw_liubei_prefix: "☆神",
		sw_luxun: "☆神陆逊",
		sw_luxun_prefix: "☆神",

		sw_zhangliao: "☆神张辽",
		sw_zhangliao_prefix: "☆神",

		sw_ganning: "☆神甘宁",
		sw_ganning_prefix: "☆神",
		sw_caopi: "☆神曹丕",
		sw_caopi_prefix: "☆神",
		sw_zhenji: "☆神甄宓",
		sw_zhenji_prefix: "☆神",
		sw_zhangjiao: "☆神张角",
		sw_zhangjiao_prefix: "☆神",

		sw_diaochan: "☆神貂蝉",
		sw_diaochan_prefix: "☆神",
		minimeihun: "魅魂",
		minimeihun_info: "结束阶段，或你于每回合首次成为【杀】的目标后，你可以选择一名其他角色，然后声明一个花色，令其交给你所有此花色的牌；若其没有此花色的牌，则你观看其手牌并获得其中一张。",
		minihuoxin: "惑心",
		minihuoxin_info: "出牌阶段限一次，你可以弃置一张牌并令两名角色拼点，然后你可以声明一个花色，拼点没赢的角色选择一项：①令你获得其所有此花色的牌。②直到其下个回合结束，其不能使用或打出此花色的牌。",

		sw_tw_lvmeng: "TW☆神吕蒙",
		sw_tw_lvmeng_prefix: "TW|☆神",
		sw_tw_guanyu: "TW☆神关羽",
		sw_tw_guanyu_prefix: "TW|☆神",

		sw_wechat_zhugeliang: "微信☆神诸葛亮",
		sw_wechat_zhugeliang_prefix: "微信|☆神",
		wechatqixing: "七星",
		wechatqixing_info: "每轮限一次，当你进入濒死状态时，你可以进行一次判定，若判定结果大于7，你回复1点体力。",
		wechatjifeng: "祭风",
		wechatjifeng_info: "出牌阶段限一次，你可以弃置一张手牌，然后从牌堆中随机获得一张锦囊牌。",
		wechattianfa: "天罚",
		wechattianfa_info: "出牌阶段，你每使用两张锦囊牌，你获得1枚“罚”标记；回合结束时，你可以对至多X名其他角色各造成1点伤害（X为你拥有的“罚”标记数）。",

		lm_xurong: "虎翼徐荣",
		lm_xurong_prefix: "虎翼",
		xr_huyi: "虎翼",
		xr_huyi_info: `游戏开始时，你获得${get.poptip("huyi")}。`,

		shenwuzaishi: "神武",
		shenwuzaishi_info: "游戏开始时，你选择一张“神武”置入装备区。准备阶段，若当前游戏轮数不大于3且你以此法选择的神武在牌堆/弃牌堆中，则你使用之。",

		unlock_dongzhao: "OL董昭",

		unlock_dongzhao_prefix: "OL",
		unlock_tianchuan: "田钏",

		dc_zj_a: "乐身",
		dc_zj_b: "养志",

		//前缀修改
		zc26_shen_huangyueying: "神黄月英",
		zc26_shen_huangyueying_prefix: "神",
		zc26_sp_xushi: "SP徐氏",
		zc26_sp_xushi_prefix: "SP",

		"#ext:星之梦/audio/die/old_mb_caomao:die": "司马昭！朕宁舍身一死，以坐汝弑君之名。",
		"#ext:星之梦/audio/die/wangtaowangyue1:die": "落花有意，何人来摘……",
		"#ext:星之梦/audio/die/wangtaowangyue2:die": "这次比试不算，再来……",

		hf_zhiti: "止啼",
		hf_zhiti_info: "锁定技。" + [
			"你攻击范围内已受伤的其他角色手牌上限-1；出牌阶段开始时/回合结束时，若你攻击范围内的其他角色均已受伤，你获得一张伤害牌/废除一名其他角色的一个装备栏。",
			"当你拼点或【决斗】胜利/受到伤害后，你恢复一个装备栏。",
			"你的手牌上限，使用【杀】的次数上限，摸牌阶段的额定摸牌数+X（X为场上已受伤的角色数）。",
		].map((str, index) => `${"①②③④⑤⑥⑦⑧⑨⑩"[index]}${str}`).join("<br>"),
	},
};
if (!_status.postReconnect.extErdai_skill) {
	_status.postReconnect.extErdai_skill = [
		function (skills, info) {
			for (let skill in skills) {
				lib.skill[skill] = skills[skill];
				if (info[skill]) lib.translate[skill] = info[skill];
				if (info[skill + "_info"]) lib.translate[skill + "_info"] = info[skill + "_info"];
				game.finishSkill(skill);
			}
		},
		{},
		{},
	];
}
for (let skill in lmCharacter.skill) {
	_status.postReconnect.extErdai_skill[1][skill] = lmCharacter.skill[skill];
	if (lmCharacter.translate[skill]) _status.postReconnect.extErdai_skill[2][skill] = lmCharacter.translate[skill];
	if (lmCharacter.translate[skill + "_info"]) _status.postReconnect.extErdai_skill[2][skill + "_info"] = lmCharacter.translate[skill + "_info"];
}
export const skill = lmCharacter;
