import { lib, game, ui, get, ai, _status } from "../../../noname.js";
const characterSubstitute = {
	//切换皮肤
	//内部大致按照OL，新杀，手杀，外服，线下，DIY，怀旧的顺序排列。（同服按标，界，谋，sp）

	//OL武将
	old_ol_sb_dongzhuo: [
		["ol_sb_dongzhuo_shadow1", ["tempname:ol_sb_dongzhuo", "die:ol_sb_dongzhuo"]],
		["ol_sb_dongzhuo_shadow2", ["tempname:ol_sb_dongzhuo", "die:ol_sb_dongzhuo"]],
	],
	old_ol_sb_zhangrang: [["ol_sb_zhangrang_shadow", ["tempname:ol_sb_zhangrang_shadow"]]],

	//新杀
	old_dc_sb_zhugeliang: [["dc_sb_zhugeliang_shadow", ["tempname:dc_sb_zhugeliang_shadow"]]],
	old_dc_sb_xunyu: [["dc_sb_xunyu_shadow", ["tempname:dc_sb_xunyu_shadow"]]],
	old_dc_sb_luxun: [["dc_sb_luxun_shadow", ["tempname:dc_sb_luxun_shadow"]]],

	old_v_zhangxingcai: [["v_zhangxingcai_shadow", ["tempname:v_zhangxingcai_shadow"]]],
	old_v_guanyinping: [["v_guanyinping_shadow", ["tempname:v_guanyinping_shadow"]]],

	//手杀
	old_mb_caomao: [
		["old_mb_caomao_shadow", ["ext:星之梦/image/character/old_mb_caomao_shadow.jpg", "die:old_mb_caomao"]],
		["mb_caomao_dead", ["die:old_mb_caomao"]],
	],
	old_mb_zerong: [
		["mb_zerong_red", ["die:mb_zerong"]],
		["mb_zerong_black", ["die:mb_zerong"]],
		["mb_zerong_all", ["die:mb_zerong"]],
	],
	old_mb_cuilingyi: [
		["mb_cuilingyi_guidian1", ["character:mb_cuilingyi", "die:mb_cuilingyi"]],
		["mb_cuilingyi_guidian2", ["die:mb_cuilingyi"]],
		["mb_cuilingyi_guidian3", ["die:mb_cuilingyi"]],
		["mb_cuilingyi_dongjiao1", ["die:mb_cuilingyi"]],
		["mb_cuilingyi_dongjiao2", ["die:mb_cuilingyi"]],
		["mb_cuilingyi_dongjiao3", ["die:mb_cuilingyi"]],
		["mb_cuilingyi_xiuge1", ["die:mb_cuilingyi"]],
		["mb_cuilingyi_xiuge2", ["die:mb_cuilingyi"]],
		["mb_cuilingyi_xiuge3", ["die:mb_cuilingyi"]],
	],

	old_sb_sp_zhugeliang: [["sb_zhugeliang", ["tempname:sb_zhugeliang"]]],
	oldx_sb_sp_zhugeliang: [["sb_zhugeliang", ["tempname:sb_zhugeliang"]]],

	old_pot_yuji: [["pot_yuji_shadow", ["tempname:pot_yuji_shadow"]]],
	old_pot_taishici: [
		["pot_taishici_shadow1", ["die:pot_taishici"]],
		["pot_taishici_shadow2", ["die:pot_taishici"]],
		["pot_taishici_shadow3", ["die:pot_taishici"]],
		["pot_taishici_shadow4", ["die:pot_taishici"]],
	],
	old_pot_weiyan: [
		["pot_weiyan_achieve", ["tempname:pot_weiyan_achieve"]],
		["pot_weiyan_fail", ["tempname:pot_weiyan_fail"]],
	],

	//海外武将
	old_huan_zhugeliang: [["huan_zhugeliang_shadow", ["tempname:huan_zhugeliang_shadow"]]],
	old_huan_caoang: [["huan_caoang_shadow", ["tempname:huan_caoang_shadow"]]],
};
export default characterSubstitute;
