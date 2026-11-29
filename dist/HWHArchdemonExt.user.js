// ==UserScript==
// @name            HWHArchdemonExt
// @name:en         HWHArchdemonExt
// @name:ru         HWHArchdemonExt
// @namespace       HWHArchdemonExt
// @version         1.53-beta
// @author          NexGen
// @description     Archdemon add-on for HeroWarsHelper: runs the free Abyss chapter until the setup is collected and stops before the Archdemon
// @description:en  Archdemon add-on for HeroWarsHelper: runs the free Abyss chapter until the setup is collected and stops before the Archdemon
// @description:ru  Дополнение к HeroWarsHelper: крутит бесплатную главу Бездны, пока не соберётся связка, и останавливается перед Архидемоном
// @license         Copyright NexGen
// @match           https://www.hero-wars.com/*
// @match           https://www.hero-wars.cn/*
// @match           https://apps-1701433570146040.apps.fbsbx.com/*
// @run-at          document-start
// ==/UserScript==

(function() {
	"use strict";
	var NX_SALE_TALISMAN_ID = 8009;
	var NX_PET_ID_THRESHOLD = 4400;
	var NX_TIMER_SEARCH_MAX_TRIES = 1e3;
	var NX_SMARTFIX_FIRST_ULT_CAP = 15;
	var NX_LOG_TIMER_MAX_TRIES = 500;
	var NX_SMARTFIX_BUDGET_MS = 4e4;
	var NX_STEP0_TIMER_MAX = 120;
	var NX_SMARTFIX_ON = false;
	var NX_TIMER_SEARCH_BUDGET_MS = 6e4;
	var NX_LOSS_TIMER_RANGE = {
		min: 1.3,
		max: 25
	};
	var NX_LOSS_TIMER_STEP = .5;
	var NX_LOSS_SEARCH_BUDGET_MS = 2e4;
	var NX_LOSS_SEARCH_MAX_TRIES = 200;
	var NX_LOSS_MEMORY_BACKOFF = 5;
	var NX_PACE = {
		afterBattle: [670, 870],
		talismanPick: [600, 870],
		stallOpen: [35, 70],
		stallAll: [70, 170],
		firstAction: [330, 600],
		betweenActions: [230, 600],
		beforeBattle: [530, 1e3],
		chapterEnter: [400, 530],
		autoBattle: [1400, 2e3],
		beforeChapter: [3e3, 3e3]
	};
	var NX_SAVE_KEYS = {
		chapterSettings: "savedChapterSettingsForArchdemonNew",
		eventChapter: "savedEventChapterForArchdemonNew",
		presetsFilter: "savedPresetsFilterForArchdemonNew",
		logPosition: "savedRunLogPositionForArchdemonNew",
		logCollapsed: "savedRunLogCollapsedForArchdemonNew",
		riskModes: "savedRiskModesForArchdemonNew"
	};
	var NX_HELPER_POLL_MS = 200;
	var NX_HELPER_WAIT_MS = 6e4;
	var NX_OLD_HELPER_NOTICE_MS = 5e3;
	var NX_PRELOAD_POLL_MS = 2e3;
	var NX_PRELOAD_WAIT_MS = 6e5;
	var NX_PRELOAD_SETTLE_MS = 5e3;
	var NX_PRELOAD_IDLE_MS = 100;
	var NX_EVENT_END_MARGIN_MINUTES = 10;
	var NX_PRESETS_URLS = [
		"https://hwh-archdemon.netlify.app/api/v1/presets",
		"https://cdn.jsdelivr.net/gh/nexgen-hw-dev/hwh-presets-api@main/data/presets.json",
		"https://raw.githubusercontent.com/nexgen-hw-dev/hwh-presets-api/main/data/presets.json"
	];
	var NX_PRESETS_MIRROR_KEY = "HWHArchdemonExt.presets.mirror";
	var NX_PRESETS_STORAGE_KEY = "HWHArchdemonExt.presets.v1";
	var NX_MY_BUILDS_KEY = "HWHArchdemonExt.myBuilds.v1";
	var NX_MY_BUILD_MAX_CHAPTER = 6;
	var NX_MY_BUILD_MAX_BUFF = 500;
	var NX_MY_BUILD_BUFF_STEP = 10;
	var NX_MY_BUILDS_MAX = 300;
	var NX_MY_BUILD_CODE_MAX = 2e5;
	var NX_MY_BUILD_JSON_MAX = 6e5;
	var NX_BUDGET_PART_PRICE = 16;
	var NX_BUDGET_PET_PRICE = 12;
	var NX_PRESETS_TTL_MS = 9e5;
	var NX_UPDATE_URLS = ["https://raw.githubusercontent.com/nexgen-hw-dev/HWHArchdemonExt/main/dist/HWHArchdemonExt.user.js", "https://update.greasyfork.org/scripts/597541/HWHArchdemonExt.meta.js"];
	var NX_UPDATE_TTL_MS = 36e5;
	var NX_UPDATE_RETRY_MS = 36e5;
	var NX_UPDATE_BUST_MS = 3e5;
	var NX_UPDATE_STORAGE_KEY = "HWHArchdemonExt.update.v1";
	var NX_CHANGELOG_URLS = ["https://raw.githubusercontent.com/nexgen-hw-dev/HWHArchdemonExt/main/changelog.json", "https://cdn.jsdelivr.net/gh/nexgen-hw-dev/HWHArchdemonExt@main/changelog.json"];
	var NX_CHANGELOG_STORAGE_KEY = "HWHArchdemonExt.changelog.v1";
	var NX_GREASYFORK_URL = "https://greasyfork.org/scripts/597541";
	var NX_AUTO_INSTALL_URL = "https://raw.githubusercontent.com/nexgen-hw-dev/HWHArchdemonExt/main/dist/HWHArchdemonAuto.user.js";
	var NX_AUTO_PUBLISHED = false;
	var NX_DEV_KEY = "archrankDev";
	var NX_PRESETS_TIMEOUT_MS = 5e3;
	var NX_PRESETS_FORCE_KEY = "HWHArchdemonExt.presets.forcedAt";
	var NX_PRESETS_FORCE_INTERVAL_MS = 6e4;
	var NX_PRESET_VIDEO = { 1: {
		prefix: "https://www.youtube.com/watch?v=",
		id: /^[\w-]{11}$/
	} };
	var NX_PRESET_SITES_MAX = 4;
	var NX_PRESETS_WAIT_LINKS = {
		telegram: {
			en: [{
				name: "HeroWarsUserScript",
				url: "https://t.me/HeroWarsUserScript",
				key: "NX_PRESETS_TG_HELPER"
			}],
			ru: [{
				name: "HeroWarsUserScripts",
				url: "https://t.me/HeroWarsUserScripts",
				key: "NX_PRESETS_TG_HELPER"
			}, {
				name: "HW_Goodwin",
				url: "https://t.me/HW_Goodwin",
				key: "NX_PRESETS_TG_COMMUNITY"
			}]
		},
		youtube: [
			{
				name: "Ganji",
				url: "https://www.youtube.com/@ganji_HW"
			},
			{
				name: "TRADE BOY",
				url: "https://www.youtube.com/@tradeboy1K"
			},
			{
				name: "Deda Hero Wars",
				url: "https://www.youtube.com/@dedaherowars"
			},
			{
				name: "Задонать и Победи",
				url: "https://www.youtube.com/@ChaosTema"
			}
		],
		sites: [{
			name: "HWDaily",
			url: "https://hwdaily.win/",
			key: "NX_PRESETS_SITE_HWDAILY"
		}, {
			name: "HWMAP",
			url: "https://hwmap.online/",
			key: "NX_PRESETS_SITE_HWMAP"
		}]
	};
	var NX_BUILTIN_STRATEGIES = { 3032000034: [{
		buff: [0, 199],
		carry: [
			46,
			1,
			72,
			1
		],
		sacrifice: 46,
		point: 5
	}, {
		buff: [200, 1e3],
		carry: [72, 1],
		sacrifice: 72,
		point: 5
	}] };
	var NX_STRATEGY_MAX_BUFF = 1e3;
	var NX_DEFAULT_SACRIFICE_POINT = 5;
	var NX_DEFAULT_POINT_COUNT = 7;
	var NX_MAX_SACRIFICE_POINT = 20;
	var NX_MAX_CHAPTER = 20;
	var NX_UNKNOWN_CARDS = [
		"none",
		"cheap",
		"any"
	];
	var NX_FULL_BATTLE = {
		subscriptionSpeed: 5,
		freeSpeed: 1.5,
		extraSeconds: 1.5,
		minSeconds: 4,
		fallbackSeconds: 180
	};
	var NX_WEALTH_TALISMAN_ID = 8008;
	var NX_EXCLUDED_TALISMAN_IDS = [8005, 8009];
	var NX_MAX_EMBLEM_REROLLS = 10;
	var NX_TEAM_SIZE = 5;
	var NX_MIN_LOT_COST = 12;
	var NX_STALL_REFRESH_COST = 3;
	var NX_RUN_PAUSE_MIN_SECONDS = 1;
	var NX_RUN_PAUSE_MAX_SECONDS = 2;
	var NX_SERVER_ERROR_CALL_RETRIES = 2;
	var NX_SERVER_ERROR_CALL_PAUSE_MS = 3e3;
	var NX_SERVER_EMPTY_PAUSES_MS = [
		3e3,
		1e4,
		3e4
	];
	var NX_REFUSAL_PAUSE_SECONDS = 120;
	var NX_REFUSAL_STEP_SECONDS = 60;
	var NX_REFUSAL_REPEAT_MS = 3e5;
	var NX_SERVER_ERROR_PAUSE_SECONDS = 15;
	var NX_SERVER_ERROR_ATTEMPTS = 3;
	var NX_FRAGMENT_SELL_PRICE = 8;
	var NX_MIN_COINS_SLACK = 30;
	var NX_SACRIFICE_LOSSES = 2;
	var NX_SACRIFICE_CANDIDATES = 5;
	var NX_SACRIFICE_ROLES = ["support", "melee_tank"];
	var NX_SACRIFICE_MAX_REFRESHES = 30;
	var NX_LOTS_PER_EARNED_REFRESH = 2;
	var NX_POINT1_MAX_REFRESHES = 30;
	var NX_RANDOM_LOT_FRAGMENTS = 2;
	var NX_BATTLE_TIMER_RANGE = {
		min: 1.3,
		max: 25
	};
	var NX_LOG_CASH = `КАССА[${GM_info.script.version}]`;
	var NX_LOG_BATTLE = `БОЙ[${GM_info.script.version}]`;
	var NX_OLD_HELPER_TEXT = "HWHArchdemonExt: HeroWarsHelper устарел, обновите его / HeroWarsHelper is outdated, please update it";
	var NX_TEXTS = {
		en: {
			NX_LANG: "en",
			NX_SETUP_TITLE: "ArchRank",
			NX_SETUP_HINT: "Check the settings and press Start",
			NX_BLOCK_CHAPTER: "Chapter",
			NX_BLOCK_MIN_COINS: "{coin}: minimum, inclusive",
			NX_BLOCK_MIN_COINS_HINT: "How many coins must be left before the Archdemon, this number counts. Empty means any. The final shopping stops as soon as the minimum is out of reach",
			NX_MIN_COINS_PLACEHOLDER: "empty means no condition",
			NX_MIN_COINS_BONUS: "{talisman}: +{percent}% attack",
			NX_STALL_COIN: "Stall coin",
			NX_ANY_TALISMAN: "<span style=\"color: LimeGreen;\">Any emblem</span>",
			NX_ERR_NO_CHAPTER: "Pick a chapter",
			NX_ERR_BLOCKS: "From one to five blocks are needed, like 25/1/6001, 27/3/6002, ...",
			NX_ERR_BLOCK_FORMAT: "Block <span style=\"color: Red;\">{block}</span> is malformed. Expected heroId/rank/petId",
			NX_ERR_HERO: "{hero} is not allowed in this event",
			NX_ERR_HERO_DUP: "{hero} is listed twice",
			NX_ERR_RANK: "Rank in block <span style=\"color: Red;\">{block}</span> must be from 1 to 7",
			NX_ERR_PET: "No such pet in block <span style=\"color: Red;\">{block}</span>",
			NX_ERR_PET_DUP: "You messed up: {pet} is set as patron for two heroes at once",
			NX_ERR_FAVOR: "{pet} does not patronize {hero}",
			NX_ERR_TALISMAN: "Pick an emblem",
			NX_ERR_MIN_COINS: "Minimum coins is a whole number, or leave it empty",
			NX_ATTEMPT: "ArchRank — run <span style=\"color: LimeGreen;\">{attempt}</span>",
			NX_MISSION: "Mission <span style=\"color: LimeGreen;\">{missionNumber}</span>",
			NX_RETRY: "Run {attempt} failed. {reason}<br>Resetting the chapter",
			NX_READY: `<span style="font-size: 25px;">Everything is collected on run <span style="color: LimeGreen;">{attempt}</span></span><br>
          Coins left: <span style="color: LimeGreen;">{coins}</span><br>
          Capital bonus: <span style="color: LimeGreen;">{percent}</span>%<br>
          Every point before the Archdemon is taken, the emblems are on. Go in and attack the Archdemon yourself`,
			NX_STOPPED: "Stopped on run {attempt}",
			NX_REASON_NOT_COLLECTED: "Not collected: {list}",
			NX_REASON_MIN_COINS: "{coins} coins left (bonus {percent}%), at least {min} needed",
			NX_REASON_MIN_COINS_UNREACHABLE: "Minimum is out of reach: {coins} + sale {resale} + margin {slack} = {projected} < {min}",
			NX_REASON_NO_LIVES: "Lives are over",
			NX_REASON_NO_TALISMAN: "The required emblem was not offered",
			NX_REASON_NO_MISSIONS: "No missions left in the chapter",
			NX_REASON_STOPPED: "Stopped by you",
			NX_COOLDOWN: "Restart in {seconds} s",
			NX_BLOCK_CARRY: "Carry heroes, they only walk you through",
			NX_BLOCK_CARRY_HINT: "Topped up to the chosen rank along the chapter. Not set — the script picks them itself",
			NX_BLOCK_SACRIFICE: "Who throws the point",
			NX_BLOCK_SACRIFICE_HINT: "One of them throws, the weakest on hand. Not set — the script picks one itself",
			NX_BLOCK_SACRIFICE_REFRESH: "Stall refreshes on the throw point to find the throwing hero",
			NX_BLOCK_SACRIFICE_REFRESH_HINT: "Needed when none of them is a carry hero: then one is bought on the throw point. Zero means no refreshes, if nobody is there the run restarts",
			NX_ERR_SACRIFICE_REFRESH: "Refreshes for the throwing hero must be a whole number from 0 to {max}",
			NX_SACRIFICE_EDIT_HINT: "Pick up to five heroes",
			NX_SACRIFICE_REFRESH: "Looking for the throwing hero, refresh {refreshes} of {max}",
			NX_ERR_CARRY: "Pick the carry heroes with «Edit»",
			NX_PICK_CARRY_TITLE: "Carry heroes",
			NX_PICK_SACRIFICE_TITLE: "Who throws the point",
			NX_BLOCK_ASCEND: "Whom to ascend: {name}",
			NX_BLOCK_ASCEND_HINT: "When the emblem is taken, the run ascends these heroes before the Archdemon: only heroes collected in full, red rank, {cost} coins each, while the coins stay at or above the minimum for the Capital emblem. Empty — the heroes of the team",
			NX_ASCEND_EDIT_HINT: "Pick up to five heroes; empty — the team",
			NX_PICK_ASCEND_TITLE: "Whom to ascend",
			NX_LIST_EDIT_HINT: "Pick up to five heroes and their ranks",
			NX_ERR_SACRIFICE: "Pick up to {max} heroes to throw the point with «Edit»",
			NX_BLOCK_START_REFRESH: "Spare stall refreshes on point 1",
			NX_BLOCK_START_REFRESH_HINT: "How many refreshes are allowed when the round did not buy enough unknown pairs to earn one. Zero means earned refreshes only",
			NX_ERR_START_REFRESH: "Spare refreshes must be a whole number from 0 to {max}",
			NX_WEALTH_SHOP: "Point {point}, stall. Coins: <span style=\"color: LimeGreen;\">{coins}</span>",
			NX_WEALTH_FINAL: "Selling the carry heroes and collecting the real team",
			NX_SACRIFICE: "Throwing the point on purpose, <span style=\"color: LimeGreen;\">{number}</span> of {total}",
			NX_REASON_SACRIFICE_WON: "The throwing lineup won, which breaks the plan",
			NX_REASON_SACRIFICE_WON_HERO: "Throwing with {name} failed, the battle was won. Next at this point we try {next}",
			NX_REASON_SACRIFICE_WON_POINT: "Throwing with {name} failed, the battle was won; everyone won at point {point}. The next attempt throws at point {next}",
			NX_REASON_SACRIFICE_ALL_WON: "Throw rotation: everyone on hand already won at point {point}",
			NX_SACRIFICE_ROTATE: "Throw rotation at point {point}: {list} already won here, {name} throws now",
			NX_SACRIFICE_NEXT_POINT: "Throw rotation: everyone on hand won at point {point}, throwing at point {next}",
			NX_SACRIFICE_POINTS: "at points {from}–{to}",
			NX_SACRIFICE_POINT_ONE: "at point {point}",
			NX_SACRIFICE_STUCK: "The point cannot be thrown: {where} everyone we tried to throw with ({list}) won the battle, even when the script looked for a loss.<br><br>With this strategy the run would spin the chapter in vain, so it has stopped. Change the strategy: pick a weaker hero to throw with, choose another build, or check \"Do not throw a point on purpose\".",
			NX_REASON_NO_HEROES: "No heroes on hand after the point 1 shopping: nobody to attack with",
			NX_AUTO_START: "No carry heroes set: up to {goal} heroes fight. Runs short of strength so far: {weak}, every {step} adds one more hero",
			NX_REASON_SERVER_ERROR: "The game server answered with an internal error (E_Internal), the chapter starts over after a pause ({tries} of {max} in a row)",
			NX_REASON_SERVER_EMPTY: "The game server sent an empty answer (the connection may have dropped), the chapter starts over after a pause ({tries} of {max} in a row)",
			NX_CARRY_SHORT: "Carry heroes missing: {list}. {have} heroes fight, the missing ones are bought along the way",
			NX_REASON_POINT_LOST: "Point {point} was not taken",
			NX_REASON_POINT_LOST_REMEMBERED: "Point {point} was not taken, this team is remembered",
			NX_EVENT_ENDING: "Less than {minutes} minutes are left until the event ends. No new runs are started",
			NX_BLOCK_SACRIFICE_POINT: "Which point to throw",
			NX_BLOCK_SACRIFICE_POINT_HINT: "Any regular point of the chapter. Not the main boss: lives left by the end are exchanged for coins anyway. On later points the enemy is stronger, so losing on purpose is easier",
			NX_SACRIFICE_POINT_TITLE: "Throw point {point}",
			NX_SPEND_EXTRA: "Spending extra coins: {coins} ({percent}%) → {from}–{to} ({target}%), as the author had",
			NX_SPEND_EXTRA_MIN: "Spending extra coins: {coins} ({percent}%) → {from}–{to} ({target}%), as the minimum gives",
			NX_MANUAL_KEEP_COINS_HINT: "The minimum sets the Emblem of Capital bonus. Checked: coins above the minimum stay and the bonus is higher. Unchecked: the extra is spent on stall refreshes, 3 coins each, until the bonus matches the minimum, never below the minimum itself: 900 gives 270%, 900–903 remain",
			NX_PRESETS_BUTTON: "Ready-made builds",
			NX_PRESETS_BUTTON_HINT: "Builds of other players from open videos: team, pet and emblems. Your settings here stay as they are",
			NX_PRESETS_BUFF: "Your buff: {buff}",
			NX_PRESETS_KEEP_COINS: "Keep extra coins (extra coins can both raise and lower the damage)",
			NX_PRESETS_KEEP_COINS_HINT: "A build is made for as many coins as its author had: they set the Emblem of Capital bonus. Checked: extra coins stay and the bonus is higher than the author had. Unchecked: the extra is spent on stall refreshes, 3 coins each, until the bonus matches the author",
			NX_PRESETS_SITE_HWDAILY: "guides and teams for Hero Wars events. Author Fragator, reachable on the official Hero Wars Discord",
			NX_PRESETS_SITE_HWMAP: "game database and event teams. Author Kircheis",
			NX_PRESETS_HEAD_DAMAGE: "Damage",
			NX_PRESETS_HEAD_BUFF: "Buff",
			NX_PRESETS_HEAD_CHAPTER: "Chapter",
			NX_PRESETS_ANY_CHAPTER: "any",
			NX_PRESETS_HEAD_COINS: "Coins",
			NX_PRESETS_HEAD_TALISMANS: "Emblems",
			NX_PRESETS_HEAD_PET: "Pet",
			NX_PRESETS_HEAD_HEROES: "Heroes",
			NX_PRESETS_HEAD_AUTHOR: "Author",
			NX_PRESETS_BILLION: "{value}B",
			NX_PRESETS_UNKNOWN_AUTHOR: "N/A",
			NX_PRESETS_VIDEO: "Open the video",
			NX_PRESETS_NO_PET: "No main pet",
			NX_PRESETS_GO: "Let's go",
			NX_PRESETS_GO_HINT: "Run chapter {chapter} with this build: carry {carry}, {sacrifice} throws point {point}; unknown cards on point 1: {cards}; spare refreshes: {reserve}, refreshes for the throwing hero: {refreshes} ({source})",
			NX_PRESETS_CARDS_NONE: "not bought",
			NX_PRESETS_CARDS_CHEAP: "only cheaper than their sale",
			NX_PRESETS_CARDS_ANY: "all of them",
			NX_PRESETS_CHAPTER: "chapter {chapter}",
			NX_PRESETS_NO_CHAPTER: "No builds for chapter {chapter} yet. There are builds for chapters: {list}. Pick one above",
			NX_PRESETS_PICK_CHAPTER: "Select chapter:",
			NX_PRESETS_ALL_CHAPTERS: "All",
			NX_PRESETS_STRATEGY_PRESET: "the build's own strategy",
			NX_PRESETS_STRATEGY_EVENT: "the event strategy",
			NX_PRESETS_STRATEGY_BUILTIN: "the built-in strategy",
			NX_PRESETS_GO_HINT_PLAIN: "Run chapter {chapter} with this build",
			NX_PRESETS_GO_ASCEND: "; ascends before the Archdemon: {list}",
			NX_PRESETS_GO_START: "; at point 1 buys {count} more heroes — discounted pairs and random fragments, then discounted final heroes along the way",
			NX_PRESETS_WEAKEST: "the weakest hero on hand",
			NX_PRESETS_GO_ANY_PRICE: "; carry heroes at any price",
			NX_PRESETS_GO_NO_SACRIFICE: "; no point is thrown on purpose",
			NX_PRESETS_GO_BUY_BEFORE: "; before attacking point {point} buys heroes: {count}",
			NX_PRESETS_ASCEND_TEAM: "the team of the build, those collected in full",
			NX_PRESETS_BACK: "Back",
			NX_PRESETS_LOADING: "Loading the builds…",
			NX_PRESETS_TG_HELPER: "the group of HeroWarsHelper and many other useful scripts",
			NX_PRESETS_TG_COMMUNITY: "a friendly player community and lots of useful info",
			NX_PRESETS_WAIT_YOUTUBE: "YouTube — useful game videos and Archdemon builds",
			NX_PRESETS_WAIT_SITES: "Websites",
			NX_PRESETS_STALE: "The server did not answer, showing the saved copy",
			NX_PRESETS_NO_STRATEGY: "No run strategy for chapter {chapter}: it is not known who carries and who throws. A strategy comes with the build or for the whole event from the server; until then set the run up in the setup window",
			NX_PRESETS_REFRESH: "Refresh the builds from the server, at most once a minute",
			NX_PRESETS_REFRESH_WAIT: "You can refresh again in {seconds} s",
			NX_REASON_POINT_KNOWN_LOSS: "Point {point}: this team has already lost it, and there is nobody to buy",
			NX_DEFAULT_FINAL: "Selling the extra heroes and collecting the team",
			NX_BLOCK_STOP_INCOMPLETE: "Stop before the Archdemon even if the team is not complete",
			NX_BLOCK_STOP_INCOMPLETE_HINT: "If hero fragments or pets are still missing after the final shopping, the run stops instead of restarting the chapter. The window lists what is missing",
			NX_INCOMPLETE: `<span style="font-size: 25px;">The team is not complete, run <span style="color: LimeGreen;">{attempt}</span></span><br>
          Missing: <span style="color: #ff6b6b;">{list}</span><br>
          Every point before the Archdemon is taken. Go in and attack the Archdemon yourself`,
			NX_REASON_NO_SACRIFICE: "Nobody to throw the point with, none of these heroes is owned: {list}",
			NX_POINT1_REFRESH: "Point 1, earned refresh <span style=\"color: LimeGreen;\">{refreshes}</span>, unknown lots taken {bought}, coins {coins}",
			NX_BLOCK_PAUSE: "Stop right before the Archdemon",
			NX_BLOCK_PAUSE_HINT: "Shows coins and pinned slots before the final shopping, then lets you continue or stop",
			NX_AFTER_BOSS_REPORT: "<span style=\"font-size: 22px;\">All points before the Archdemon are taken, run {attempt}</span><br>{body}",
			NX_REPORT_COINS: "Coins: {coins}",
			NX_REPORT_BOOKS: "Where the coins went:",
			NX_REPORT_PINNED: "Pinned slots: {count}",
			NX_REPORT_TEAM: "Main team:",
			NX_REPORT_PETS: "Pets:",
			NX_REPORT_CARRY: "Carry heroes:",
			NX_REPORT_OF: "{name}: {have} of {need}",
			NX_REPORT_PET_HAVE: "{name}: got it",
			NX_REPORT_PET_MISSING: "{name}: missing",
			NX_BOOK_START: "run start: {coins}",
			NX_BOOK_MINE: "my moves in total: {coins}",
			NX_BOOK_POINTS: "from the points: +{coins}",
			NX_BOOK_REFRESHES: "stall refreshes",
			NX_BOOK_SPARE_COINS: "spending spare coins",
			NX_BOOK_MAIN_PACK: "main pack",
			NX_BOOK_SALES: "sales",
			NX_BOOK_SALE_PARTS: "selling spare fragments",
			NX_BOOK_SALE_PETS: "selling pets",
			NX_BOOK_CARRY: "carry heroes",
			NX_BOOK_CARRY_RANK: "carry heroes up to rank",
			NX_BOOK_SACRIFICE: "hero to throw the point",
			NX_BOOK_RESALE: "resale",
			NX_BOOK_UNKNOWN: "unknown cards",
			NX_BOOK_PETS_DISCOUNT: "discounted pets",
			NX_BOOK_ANY_HERO: "any hero",
			NX_BOOK_ASCEND: "ascension",
			NX_BOOK_START_HEROES: "start heroes",
			NX_BOOK_MAIN_ALONG: "main pack along the way",
			NX_CONTINUE: "Continue",
			NX_HALT: "Stop here",
			NX_HALTED_SYNC: `Stopped before the Archdemon. The chapter is <span style="color: LimeGreen;">not reset</span>.<br>
          The game data will now be synced so the client sees the real state.
          The page is <span style="color: LimeGreen;">not</span> reloaded.<br>
          After that, go in and look at the coins.`,
			NX_BLOCK_TALISMAN_POINT: "Emblem {rollNumber}, before battle {bossNumber}",
			NX_BLOCK_TALISMAN_ANY_POINT: "Emblem {rollNumber}",
			NX_BLOCK_TALISMAN_POINT_MAYBE: "Emblem {rollNumber}, before battle {bossNumber}, if offered",
			NX_ERR_TALISMAN_DUP: "The same emblem cannot be taken on both points: the worn one is not offered again",
			NX_ERR_NO_FREE_CHAPTER: "This event has no free chapter with the Archdemon",
			NX_ERR_PAID_CHAPTER: "Entering this chapter now costs Abyss Seals. The run is stopped, nothing is spent",
			NX_ERR_HELPER_OLD: "HeroWarsHelper {version} is too old for the add-on, missing: {list}. Update the helper: the add-on works with 2.459 and newer",
			NX_ERR_RESULT_INVALID: "The game server did not accept a battle result and counted an auto-battle instead. The run is stopped",
			NX_WEALTH_ONLY_NOTE: "Capital strategy settings appear when the Emblem of Capital is picked for point 1",
			NX_BLOCK_RANDOM_ANY: "Buy unknown cards at any price",
			NX_CARRY_ANY_PRICE: "Buy carry heroes at any price",
			NX_CARRY_AUTO_NOTE: "No carry heroes set — the script picks them itself",
			NX_WARN_CARRY_POINT1: "Carry hero {list} is not there from the start: neither a starting hero of the chapter nor in the first stall. The run buys the hero as soon as it shows up in the stall, until then heroes on hand fight",
			NX_WARN_CARRY_POINT1_MANY: "Carry heroes {list} are not there from the start: neither starting heroes of the chapter nor in the first stall. The run buys them as soon as they show up in the stall, until then heroes on hand fight",
			NX_CARRY_ANY_PRICE_HINT: "Unchecked: carry heroes and their fragments only from discounted lots. Checked: at full price too",
			NX_NO_SACRIFICE: "Do not throw a point on purpose",
			NX_NO_SACRIFICE_HINT: "Checked: every point is fought to win, no throwing hero is needed",
			NX_BLOCK_RISK: "At your own risk",
			NX_BLOCK_RISK_HINT: "Shared by all chapters and by ready-made builds",
			NX_SELL_PARTS: "Sell all extra hero parts in every shop",
			NX_SELL_PARTS_HINT: "A hero keeps as many parts as the build needs, the rest are sold at once, even if the rank drops. The game itself cannot sell like this",
			NX_SELL_PARTS_TITLE: "Selling extra parts",
			NX_SELL_PARTS_WARNING: "The script will sell extra hero parts right in every shop, keeping exactly as many as your build needs.<br><br>The game itself cannot do this: its interface sells a hero only as a whole. The server accepts such sales, but a regular player has no way to make them.<br><br>Enable at your own risk.",
			NX_NO_PACE: "Remove all delays that imitate a real player",
			NX_NO_PACE_HINT: "No pauses in the shop, before and after battles or between attempts. The main boss battle is still waited for: the game will not accept it earlier",
			NX_NO_PACE_TITLE: "No delays",
			NX_NO_PACE_WARNING: "The script will stop pausing like a live player — in the shop, before and after battles, between attempts — and run at full speed.<br><br>Turning this mode on is your own responsibility.",
			NX_RISK_ENABLE: "Enable",
			NX_NOTICE_SELL_PARTS: "Extra parts selling is on",
			NX_NOTICE_NO_PACE: "Player action imitation is off",
			NX_CHANGELOG_TITLE: "What's new",
			NX_CHANGELOG_HINT: "What's new: changes by version",
			NX_CHANGELOG_INSTALLED: "installed",
			NX_CHANGELOG_NEWER: "not installed yet",
			NX_MY_TITLE: "My builds",
			NX_MY_PRIVATE: "Kept only in this browser and never sent anywhere",
			NX_MY_SERVER_TITLE: "Shared builds",
			NX_MY_EMPTY: "No builds of your own yet. Save your setup with «Save as build» in the setup window or add one by code.",
			NX_MY_NONE_CHAPTER: "No builds of your own for chapter {chapter}",
			NX_MY_ADD: "Add by code",
			NX_MY_ADD_HINT: "Add a build or a whole list by a code someone shared or you exported",
			NX_MY_EXPORT: "Export all",
			NX_MY_EXPORT_HINT: "One code with all your builds: keep it or move it to another browser",
			NX_MY_EDIT: "Edit in the setup window: team, settings, buff and damage, then «Save»",
			NX_MY_DUPLICATE: "Duplicate",
			NX_MY_SHARE: "Share",
			NX_MY_DELETE: "Delete",
			NX_MY_DELETE_TITLE: "Delete the build?",
			NX_MY_DELETE_TEXT: "The chapter {chapter} build will be deleted from this browser. It can only come back from a code, if you shared or exported it.",
			NX_MY_DELETE_OK: "Delete",
			NX_MY_FIELD_BUFF: "Buff (0–500, step 10)",
			NX_MY_FIELD_DAMAGE: "Damage, bn (optional)",
			NX_MY_FIELD_BUY: "Buy before an attack",
			NX_MY_BUY_POINT: "point",
			NX_MY_BUY_COUNT: "how many",
			NX_MY_BUY_WHO: "Whom to buy (optional)",
			NX_MY_BUY_ANY: "not set — by our scheme",
			NX_MY_BUY_HINT: "Empty point — no buying. Heroes you list are bought first and only at a discount; the other slots follow our scheme.",
			NX_MY_RESERVE: "Reserve {reserve}: {verdict}. Ceiling {ceiling} = {final} coins by the final − {price} for the team",
			NX_MY_RESERVE_NO_COINS: "Ceiling {ceiling} = {final} coins by the final − {price} for the team; coins are not set",
			NX_MY_RESERVE_OK: "realistic",
			NX_MY_RESERVE_BAD: "above the ceiling, only with discounts",
			NX_MY_RESERVE_NONE: "No reserve: this event has no chapter {chapter}",
			NX_MY_RESERVE_BROKEN: "No reserve: {problem}",
			NX_MY_RESERVE_HINT: "Reserve = coins by the final shopping − team price − the build coins. Coins by the final: start coins and sold extra start parts, point rewards, with Emblem of Capital +10% on every stall visit after a battle (the main boss too), two losses on the throw point, lives exchanged after the main boss. Team price: a hero part 16, a pet 12, start parts free. Stall refreshes and discounts are not counted: it is an estimate.",
			NX_MY_ERR_CHAPTER: "Chapter is a number from 1 to {max}",
			NX_MY_ERR_BUFF: "Buff is 0 to {max} in steps of 10",
			NX_MY_ERR_BUFF_NOW: "Your buff {buff} is outside 0–{max}: the build cannot be saved",
			NX_MY_ERR_COINS: "Coins is a whole number or empty",
			NX_MY_ERR_DAMAGE: "Damage is a number above zero or empty",
			NX_MY_ERR_BUY: "Buying: point from 1 to {max} and how many from 1 to 5",
			NX_MY_ERR_BUY_WHO: "More heroes listed than «how many»",
			NX_MY_SHARE_TITLE: "Share the build",
			NX_MY_SHARE_COPY: "Copy",
			NX_MY_CLOSE: "Close",
			NX_MY_CODE_HINT: "Any player can add the build with this code: «Add by code» in the ready-made builds window.",
			NX_MY_COPIED: "The code is copied to the clipboard",
			NX_MY_COPY_FAILED: "The browser did not allow copying: select the code below and copy it by hand",
			NX_MY_ADD_TITLE: "Add by code",
			NX_MY_ADD_TEXT: "Paste the code of a build or of a list made with «Export all»",
			NX_MY_ADD_OK: "Add",
			NX_MY_ADD_DONE: "Added: {added}",
			NX_MY_ADD_EXISTS: "This build is already there",
			NX_MY_ADD_SUMMARY: "Added {added}, already there {duplicates}, not suitable {invalid}",
			NX_MY_ADD_BAD: "This is not a build code, or it is damaged",
			NX_MY_ADD_FULL: "The list is full: no more than {max} builds",
			NX_MY_EXPORT_TITLE: "Export all builds",
			NX_MY_EXPORT_TEXT: "One code with all your builds ({count}): keep it or move it to another browser with «Add by code».",
			NX_MY_DONE_TITLE: "Ready-made builds",
			NX_MY_OK: "OK",
			NX_MY_SAVE_AS: "Save as build",
			NX_MY_SAVE_AS_HINT: "Save the current setup to «My builds»: the chosen chapter, your buff",
			NX_MY_EDITING: "Editing the build",
			NX_MY_SAVED_NEW: "The current setup is saved as a ready-made build",
			NX_MY_SAVE_FAILED: "Could not save: the browser storage is unavailable or full",
			NX_MY_SAVE_GONE: "That build is no longer in «My builds»",
			NX_MY_PROBLEM_CHAPTER: "This event has no chapter {chapter}",
			NX_MY_PROBLEM_PET: "Pet {pet} is not in this event",
			NX_MY_PROBLEM_EMBLEM: "Emblem {emblem} is not given in this event",
			NX_BLOCK_RANDOM_ANY_HINT: "Unchecked: only when cheaper than {price}, then resale pays them back. Checked: always, in case needed heroes are inside",
			NX_LOG_STOP: "Stop",
			NX_LOG_COLLAPSE: "Collapse the log to two lines",
			NX_LOG_EXPAND: "Expand the log",
			NX_LOG_POINT: "point {point}",
			NX_LOG_COINS: "<span style=\"font-size: 15px; color: LimeGreen;\">{coins}</span> coins",
			NX_LOG_COINS_PEAK: "<span style=\"font-size: 15px; color: LimeGreen;\">{coins}</span> of <span style=\"color: #a8a8a8;\">{peak}</span> coins",
			NX_LOG_TARGET: "→ {from}–{to}",
			NX_LOG_TARGET_MIN: "→ {from}+",
			NX_LOG_TARGET_HINT: "Coins target before the Archdemon: Emblem of Capital {percent}%",
			NX_POINT_TAKEN: "Point {point} taken",
			NX_BUY_BEFORE: "Before attacking point {point} bought: {list}",
			NX_BUY_BEFORE_NO_LOT: "Before attacking point {point}: no fitting hero in the shop",
			NX_BUY_BEFORE_NO_COINS: "Before attacking point {point}: not enough coins ({coins}) for a hero",
			NX_BATTLE_END_EMPTY: "The game server sent an empty answer to the battle end, checking whether the battle counted",
			NX_BATTLE_END_RECOVERED: "The battle counted, going on",
			NX_START_TEAM: "Start: {have} of {goal} heroes on hand",
			NX_PROGRESS_TEAM: "Team",
			NX_PROGRESS_CARRY: "Carry",
			NX_PROGRESS_SACRIFICE: "To throw",
			NX_PROGRESS_PETS: "Pets",
			NX_PROGRESS_EXTRA: "Extra for sale",
			NX_EVENT_PIN: "Pinned for <span style=\"color: #a8a8a8;\">{coins}</span>",
			NX_UPDATE_SHORT: "{version} is out",
			NX_UPDATE_BUTTON: "Update",
			NX_UPDATE_HINT: "Opens the add-on page on Greasy Fork. Reload the game page after updating",
			NX_SETUP_AUTO_BUTTON: "Auto",
			NX_SETUP_AUTO_HINT: "ArchRank(auto): picks a build by emulating battles",
			NX_SETUP_AUTO_MISSING_HINT: "ArchRank(auto) is not installed or is turned off",
			NX_SETUP_AUTO_MISSING: "ArchRank(auto) is not installed or is turned off. {link}, then reload the page",
			NX_SETUP_AUTO_INSTALL: "Click here for install",
			NX_EVENT_UNPIN: "Unpinned · <span style=\"color: #a8a8a8;\">{coins}</span>",
			NX_UNPIN_CHEAPER: "found a better lot",
			NX_UNPIN_NOT_NEEDED: "no longer needed",
			NX_UNPIN_REFRESH: "before a refresh",
			NX_EVENT_BUY: "Bought for <span style=\"color: LimeGreen;\">{coins}</span>",
			NX_EVENT_SELL: "Sold for <span style=\"color: LimeGreen;\">{coins}</span>",
			NX_LOG_STOPPING: "Stopping…",
			NX_REPLACING: "Stopping the previous run…",
			NX_LOG_LAST_FAIL: "Last failed run {attempt}: {reason}",
			NX_TIMER_SEARCH: "Picking the battle timer {count} of {max}",
			NX_WIN_SENT: "Winning battle sent",
			NX_WIN_NOT_FOUND: "No winning battle found, the plain auto battle goes",
			NX_LOSS_SEARCH: "Looking for a losing battle to throw the point, {count} of {max}",
			NX_LOSS_SENT: "Losing battle sent",
			NX_LOSS_NOT_FOUND: "No losing battle found, the plain auto battle goes",
			NX_RESEED_STOP: "The server turned on battle reseeding for battle {id} (effects.ultReseed): after the first ult such a battle cannot be computed in advance, and the server would not accept a computed end. The run stopped. The battle has started already: finish it in the game by hand and tell the add-on author",
			NX_POINT_BLOCKED: "Battle {id} is the Archdemon: the game data marks it as a rating battle. The run does not fight the Archdemon and stopped",
			NX_FULL_BATTLE_WAIT: "The main boss cannot be skipped: the result goes in {seconds} s, as after watching the battle",
			NX_FULL_BATTLE_SENT: "Main boss battle sent",
			NX_BLOCK_SQUAD: "Goal: collect this team",
			NX_SQUAD_EDIT: "Edit",
			NX_SQUAD_EDIT_HINT: "Pick the heroes, their ranks and patrons, and the main pet",
			NX_PICK_TITLE: "Build the goal team",
			NX_PICK_TAB_HEROES: "Heroes",
			NX_PICK_TAB_PETS: "Pet",
			NX_PICK_HEROES_TITLE: "Pick heroes",
			NX_PICK_SEARCH: "Search by name",
			NX_PICK_PETS_TITLE: "Pick the main pet",
			NX_PICK_SAVE: "Save",
			NX_PICK_NEED: "At least one hero is needed",
			NX_PICK_FULL: "Five heroes are already picked. Remove one first",
			NX_RANK_PURPLE: "Violet, 80",
			NX_RANK_YELLOW: "Orange, 100",
			NX_RANK_RED: "Red, 130",
			NX_PATRON_TITLE: "Pick a patron pet",
			NX_PATRON_ADD: "Pick a patron",
			NX_PATRON_CHOSEN: "Chosen",
			NX_PATRON_FREE: "Free",
			NX_PATRON_BUSY: "Taken: {hero}",
			NX_PATRON_REMOVE: "Remove",
			NX_PATRON_NONE: "No pet in this event patronizes this hero",
			NX_ERR_SQUAD_EMPTY: "The team is not set yet",
			NX_START: "Start",
			NX_SQUAD_REQUIRED: "First pick the goal team with «Edit»",
			NX_MENU_ENTRY: "ArchRank",
			NX_MENU_TITLE: "Adventure chapters run up to the Archdemon",
			NX_NO_EVENT: "No Adventure is running right now",
			NX_NO_ARCHDEMON: "This Adventure has no Archdemon. The add-on works only in Adventures with the Archdemon",
			NX_DEV_NO_RUN: "Developer mode: no Adventure with the Archdemon is running, so the run was not started",
			NX_FAILED: "The run broke down<br>Add-on version {version}",
			NX_FAILED_SERVER: "The game server stopped answering — the run is stopped<br>If the game showed a window about being active too long, reload the page (F5) and start again<br>Add-on version {version}",
			NX_TRACE_HTTP: "Server answered: HTTP {status}{statusText}, {type}, after {sec} s",
			NX_REFUSAL_TITLE: "Pause",
			NX_REFUSAL_TEXT: "The game server rejects requests that come too fast ({reason}).<br>The run is paused for {seconds} s",
			NX_REFUSAL_CONTINUE: "Continue ({left})",
			NX_REFUSAL_STOP: "Stop",
			NX_REFUSAL_LINE: "The server rejected {name} ({reason}): pause {seconds} s",
			NX_REFUSAL_RESUME: "Going on after the pause",
			NX_TRACE_NETWORK: "No answer: the connection dropped after {sec} s",
			NX_TRACE_TIMEOUT: "No answer within {sec} s",
			NX_TRACE_ABORT: "No answer: the request was cancelled after {sec} s",
			NX_TRACE_UNSEEN: "What came back is not visible: the request went past the add-on",
			NX_START_FAILED: "Could not open the setup window<br>Add-on version {version}",
			NX_DETAILS: "Details",
			NX_FAIL_NO_STALL: "The event stall was not found in the game data",
			NX_FAIL_NO_STATE: "The server did not send the chapter state after the battle",
			NX_TALISMAN_TAKEN: "Emblem on: {name}",
			NX_ASCENDED: "Ascended: {name}, −{cost}",
			NX_TALISMAN_REROLL: "Emblem refresh ({number}), refreshes left: {left}",
			NX_CHAPTER: "Chapter",
			NX_CANCEL: "Cancel",
			NX_CLOSE: "Close",
			NX_OK: "OK",
			NX_EXTRA_STRATEGY: "Additional strategy",
			NX_ERR_BUY_SLOTS: "Buying: at most {max} — 5 heroes in a battle, {sacrifice} set to throw the point",
			NX_ERR_BUY_NO_SLOTS: "No free slots: 5 heroes are set to throw the point",
			NX_MY_DAMAGE_ASK: "Approximate damage, bn (optional)",
			NX_ENTERING: "Entering the chapter",
			NX_FREE: "<span style=\"color: LimeGreen;\">free</span>",
			NX_CHAPTER_DAMAGE: "damage to the Archdemon ×{multiplier}",
			NX_RELIC_HAVE_NEED: "<span style=\"color: #ff6b6b;\">Amulet {haveLevel}/{needLevel}</span>",
			NX_DECIMAL_SEPARATOR: ".",
			NX_NEED_RELIC: "<span style=\"color: #ff6b6b;\">{relicName} level {needLevel} is needed, yours is {haveLevel}</span>"
		},
		ru: {
			NX_LANG: "ru",
			NX_SETUP_TITLE: "ArchRank",
			NX_SETUP_HINT: "Проверьте настройки и нажмите Начать",
			NX_BLOCK_CHAPTER: "Глава",
			NX_BLOCK_MIN_COINS: "{coin}: минимум, включительно",
			NX_BLOCK_MIN_COINS_HINT: "Сколько монет должно остаться перед Архидемоном, само число подходит. Пусто значит любой остаток. Финальная закупка прекращается, как только минимум не достижим",
			NX_MIN_COINS_PLACEHOLDER: "пусто — без условия",
			NX_MIN_COINS_BONUS: "{talisman}: +{percent}% к атаке",
			NX_STALL_COIN: "Монета Лавки",
			NX_ANY_TALISMAN: "<span style=\"color: LimeGreen;\">Любая эмблема</span>",
			NX_ERR_NO_CHAPTER: "Выберите главу",
			NX_ERR_BLOCKS: "Нужно от одного до пяти блоков вида 25/1/6001, 27/3/6002, ...",
			NX_ERR_BLOCK_FORMAT: "Блок <span style=\"color: Red;\">{block}</span> кривой. Ожидается IdГероя/ранг/IdПитомца",
			NX_ERR_HERO: "{hero} не допущен к событию",
			NX_ERR_HERO_DUP: "{hero} указан дважды",
			NX_ERR_RANK: "Ранг в блоке <span style=\"color: Red;\">{block}</span> должен быть от 1 до 7",
			NX_ERR_PET: "Нет такого питомца в блоке <span style=\"color: Red;\">{block}</span>",
			NX_ERR_PET_DUP: "Налажали: {pet} поставлен покровителем сразу двум героям",
			NX_ERR_FAVOR: "{pet} не покровительствует герою {hero}",
			NX_ERR_TALISMAN: "Выберите эмблему",
			NX_ERR_MIN_COINS: "Минимум монет — целое число или пусто",
			NX_ATTEMPT: "ArchRank — заход <span style=\"color: LimeGreen;\">{attempt}</span>",
			NX_MISSION: "Миссия <span style=\"color: LimeGreen;\">{missionNumber}</span>",
			NX_RETRY: "Заход {attempt} не сложился. {reason}<br>Сбрасываем главу",
			NX_READY: `<span style="font-size: 25px;">Всё собрано на заходе <span style="color: LimeGreen;">{attempt}</span></span><br>
          Осталось монет: <span style="color: LimeGreen;">{coins}</span><br>
          Бонус капитала: <span style="color: LimeGreen;">{percent}</span>%<br>
          Все точки до Архидемона взяты, эмблемы надеты. Зайдите и атакуйте Архидемона сами`,
			NX_STOPPED: "Остановлено на заходе {attempt}",
			NX_REASON_NOT_COLLECTED: "Не собрано: {list}",
			NX_REASON_MIN_COINS: "Осталось {coins} монет (бонус {percent}%), нужно не меньше {min}",
			NX_REASON_MIN_COINS_UNREACHABLE: "До минимума не дотянуть: {coins} + продажа {resale} + запас {slack} = {projected} < {min}",
			NX_REASON_NO_LIVES: "Закончились жизни",
			NX_REASON_NO_TALISMAN: "Нужная эмблема не выпала",
			NX_REASON_NO_MISSIONS: "В главе не осталось миссий",
			NX_REASON_STOPPED: "Остановлено вами",
			NX_COOLDOWN: "Перезапуск через {seconds} с",
			NX_BLOCK_CARRY: "Проходные герои, ими только идём",
			NX_BLOCK_CARRY_HINT: "До выбранного ранга докупаются по ходу главы. Не указаны — скрипт подберёт их сам",
			NX_BLOCK_SACRIFICE: "Кем проигрываем точку",
			NX_BLOCK_SACRIFICE_HINT: "Проигрывает один, самый слабый из них. Не указаны — скрипт выберет сам",
			NX_BLOCK_SACRIFICE_REFRESH: "Обновлений лавки на точке проигрыша, чтобы найти героя для проигрыша",
			NX_BLOCK_SACRIFICE_REFRESH_HINT: "Нужно, если никого из них нет среди проходных: тогда одного докупают на точке проигрыша. Ноль — без обновлений, никого не нашлось — заход заново",
			NX_ERR_SACRIFICE_REFRESH: "Обновлений для героя проигрыша — целое число от 0 до {max}",
			NX_SACRIFICE_EDIT_HINT: "Выбрать до пяти героев",
			NX_SACRIFICE_REFRESH: "Ищем героя для проигрыша, обновление {refreshes} из {max}",
			NX_ERR_CARRY: "Выберите проходных героев кнопкой «Изменить»",
			NX_PICK_CARRY_TITLE: "Проходные герои",
			NX_PICK_SACRIFICE_TITLE: "Кем проигрываем точку",
			NX_BLOCK_ASCEND: "Кого возвысить: {name}",
			NX_BLOCK_ASCEND_HINT: "Когда эмблема взята, прогон перед Архидемоном возвышает этих героев: только собранных полностью, до красного ранга, по {cost} монет за каждого, пока монет не меньше минимума под капитал. Пусто — герои состава",
			NX_ASCEND_EDIT_HINT: "Выбрать до пяти героев; пусто — состав",
			NX_PICK_ASCEND_TITLE: "Кого возвысить",
			NX_LIST_EDIT_HINT: "Выбрать до пяти героев и их ранги",
			NX_ERR_SACRIFICE: "Героев для проигрыша — не больше {max}, выберите кнопкой «Изменить»",
			NX_BLOCK_START_REFRESH: "Запас обновлений лавки на первой точке",
			NX_BLOCK_START_REFRESH_HINT: "Сколько раз можно обновить, если за круг не набралось нужного числа случайных фрагментов. Ноль значит только заработанные",
			NX_ERR_START_REFRESH: "Запас обновлений это целое число от 0 до {max}",
			NX_WEALTH_SHOP: "Точка {point}, лавка. Монет: <span style=\"color: LimeGreen;\">{coins}</span>",
			NX_WEALTH_FINAL: "Продаём проходных и собираем основной состав",
			NX_SACRIFICE: "Проигрываем точку, <span style=\"color: LimeGreen;\">{number}</span> из {total}",
			NX_REASON_SACRIFICE_WON: "Состав для проигрыша выиграл, это ломает план",
			NX_REASON_SACRIFICE_WON_HERO: "Проиграть героем {name} не вышло — бой выигран. Дальше на этой точке пробуем {next}",
			NX_REASON_SACRIFICE_WON_POINT: "Проиграть героем {name} не вышло — бой выигран, на точке {point} выиграли все. Следующий заход проигрывает на точке {next}",
			NX_REASON_SACRIFICE_ALL_WON: "Перебор героев для проигрыша: на точке {point} уже выигрывали все на руках",
			NX_SACRIFICE_ROTATE: "Перебор на точке {point}: уже выигрывали {list}, проигрывает {name}",
			NX_SACRIFICE_NEXT_POINT: "Перебор: на точке {point} выигрывали все на руках, проигрываем на точке {next}",
			NX_SACRIFICE_POINTS: "на точках {from}–{to}",
			NX_SACRIFICE_POINT_ONE: "на точке {point}",
			NX_SACRIFICE_STUCK: "Проиграть точку не выходит: {where} бой выигрывали все, кем пробовали проиграть ({list}), даже когда скрипт искал проигрыш.<br><br>С такой стратегией прогон крутил бы главу впустую, поэтому он остановлен. Поменяйте стратегию: укажите героя для проигрыша послабее, возьмите другую сборку или поставьте галку «Не проигрывать точку».",
			NX_REASON_NO_HEROES: "После закупки точки 1 на руках ни одного героя: атаковать некем",
			NX_AUTO_START: "Проходные не указаны: в бой идут до {goal} героев. Заходов, где не хватило сил: {weak}, каждые {step} — ещё один герой",
			NX_REASON_SERVER_ERROR: "Сервер игры ответил внутренней ошибкой (E_Internal), после паузы заходим заново ({tries} из {max} подряд)",
			NX_REASON_SERVER_EMPTY: "Сервер игры прислал пустой ответ (могла оборваться связь), после паузы заходим заново ({tries} из {max} подряд)",
			NX_CARRY_SHORT: "Не хватает проходных: {list}. В бою героев: {have}, недостающих докупим по ходу",
			NX_REASON_POINT_LOST: "Точка {point} не взята",
			NX_REASON_POINT_LOST_REMEMBERED: "Точка {point} не взята, состав запомнили",
			NX_EVENT_ENDING: "До конца события меньше {minutes} минут. Новых заходов не начинаем",
			NX_BLOCK_SACRIFICE_POINT: "На какой точке проигрываем",
			NX_BLOCK_SACRIFICE_POINT_HINT: "Любая обычная точка главы. Не главный босс: дожившие до конца жизни игра и так меняет на монеты. Чем дальше точка, тем сильнее противник, и проиграть нарочно проще",
			NX_SACRIFICE_POINT_TITLE: "Проигрываем точку {point}",
			NX_SPEND_EXTRA: "Тратим лишние монеты: {coins} ({percent}%) → {from}–{to} ({target}%), как у автора",
			NX_SPEND_EXTRA_MIN: "Тратим лишние монеты: {coins} ({percent}%) → {from}–{to} ({target}%), как у минимума",
			NX_MANUAL_KEEP_COINS_HINT: "От минимума зависит бонус Эмблемы капитала. С галкой монеты сверх минимума остаются, бонус выше. Без галки лишнее тратится обновлениями лавки по 3 монеты, пока бонус не станет как у минимума, но не ниже самого минимума: 900 — 270%, останется 900–903",
			NX_PRESETS_BUTTON: "Готовые сборки",
			NX_PRESETS_BUTTON_HINT: "Сборки других игроков из открытых видео: команда, питомец и эмблемы. Ваши настройки здесь не меняются",
			NX_PRESETS_BUFF: "Ваше усиление: {buff}",
			NX_PRESETS_KEEP_COINS: "Оставлять лишние монеты (лишние монеты могут как увеличить урон, так и уменьшить)",
			NX_PRESETS_KEEP_COINS_HINT: "Сборка рассчитана на столько монет, сколько было у автора: от них зависит бонус Эмблемы капитала. С галкой лишние монеты остаются, бонус выше, чем у автора. Без галки лишнее тратится обновлениями лавки по 3 монеты, пока бонус не станет как у автора",
			NX_PRESETS_SITE_HWDAILY: "гайды и составы по событиям Hero Wars. Автор Fragator, связь — в официальном Discord Hero Wars",
			NX_PRESETS_SITE_HWMAP: "база игры и команды по событиям. Автор Kircheis",
			NX_PRESETS_HEAD_DAMAGE: "Урон",
			NX_PRESETS_HEAD_BUFF: "Усиление",
			NX_PRESETS_HEAD_CHAPTER: "Глава",
			NX_PRESETS_ANY_CHAPTER: "любая",
			NX_PRESETS_HEAD_COINS: "Монеты",
			NX_PRESETS_HEAD_TALISMANS: "Эмблемы",
			NX_PRESETS_HEAD_PET: "Питомец",
			NX_PRESETS_HEAD_HEROES: "Герои",
			NX_PRESETS_HEAD_AUTHOR: "Автор",
			NX_PRESETS_BILLION: "{value} млрд",
			NX_PRESETS_UNKNOWN_AUTHOR: "н/д",
			NX_PRESETS_VIDEO: "Открыть видео",
			NX_PRESETS_NO_PET: "Без основного питомца",
			NX_PRESETS_GO: "Поехали",
			NX_PRESETS_GO_HINT: "Пройти главу {chapter} по этой сборке: проходные {carry}, точку {point} проигрывает {sacrifice}; случайные фрагменты на точке 1 — {cards}; запас обновлений — {reserve}, обновлений ради героя для проигрыша — {refreshes} ({source})",
			NX_PRESETS_CARDS_NONE: "не берём",
			NX_PRESETS_CARDS_CHEAP: "только дешевле своей продажи",
			NX_PRESETS_CARDS_ANY: "все",
			NX_PRESETS_CHAPTER: "глава {chapter}",
			NX_PRESETS_NO_CHAPTER: "Для главы {chapter} сборок пока нет. Есть для глав: {list}. Выберите выше",
			NX_PRESETS_PICK_CHAPTER: "Выберите главу:",
			NX_PRESETS_ALL_CHAPTERS: "Все",
			NX_PRESETS_STRATEGY_PRESET: "стратегия сборки",
			NX_PRESETS_STRATEGY_EVENT: "общая стратегия события",
			NX_PRESETS_STRATEGY_BUILTIN: "встроенная стратегия",
			NX_PRESETS_GO_HINT_PLAIN: "Пройти главу {chapter} по этой сборке",
			NX_PRESETS_GO_ASCEND: "; перед Архидемоном возвысит: {list}",
			NX_PRESETS_GO_START: "; на точке 1 докупит героев: {count} — пары со скидкой и случайные фрагменты, дальше финальных со скидкой по ходу",
			NX_PRESETS_WEAKEST: "самый слабый на руках",
			NX_PRESETS_GO_ANY_PRICE: "; проходных — по любой цене",
			NX_PRESETS_GO_NO_SACRIFICE: "; точку не проигрываем",
			NX_PRESETS_GO_BUY_BEFORE: "; перед атакой точки {point} докупит героев: {count}",
			NX_PRESETS_ASCEND_TEAM: "состав сборки, кто собран полностью",
			NX_PRESETS_BACK: "Назад",
			NX_PRESETS_LOADING: "Загружаем сборки…",
			NX_PRESETS_TG_HELPER: "группа HeroWarsHelper и множества других полезных скриптов",
			NX_PRESETS_TG_COMMUNITY: "дружное сообщество игроков и много полезной информации",
			NX_PRESETS_WAIT_YOUTUBE: "YouTube — полезные видео по игре и сборки для Архидемона",
			NX_PRESETS_WAIT_SITES: "Сайты",
			NX_PRESETS_STALE: "Сервер не ответил, показана сохранённая копия",
			NX_PRESETS_NO_STRATEGY: "Для главы {chapter} стратегии прогона нет: неизвестно, кто проходные и кто проигрывает. Стратегию дают сборка или общая стратегия события с сервера; пока её нет, настройте прогон в окне настройки",
			NX_PRESETS_REFRESH: "Обновить сборки с сервера, не чаще раза в минуту",
			NX_PRESETS_REFRESH_WAIT: "Обновить можно через {seconds} с",
			NX_REASON_POINT_KNOWN_LOSS: "Точка {point}: этот состав её уже не брал, а докупить некого",
			NX_DEFAULT_FINAL: "Продаём лишних героев и собираем состав",
			NX_BLOCK_STOP_INCOMPLETE: "Остановиться перед Архидемоном, даже если состав не собран полностью",
			NX_BLOCK_STOP_INCOMPLETE_HINT: "Если после финальной закупки не хватает фрагментов героев или карточек питомцев, прогон останавливается, а не начинает главу заново. В окне — чего не хватило",
			NX_INCOMPLETE: `<span style="font-size: 25px;">Состав собран не полностью, заход <span style="color: LimeGreen;">{attempt}</span></span><br>
          Не хватает: <span style="color: #ff6b6b;">{list}</span><br>
          Все точки до Архидемона взяты. Зайдите и атакуйте Архидемона сами`,
			NX_REASON_NO_SACRIFICE: "Нечем проиграть точку, никого из этих героев нет в наличии: {list}",
			NX_POINT1_REFRESH: "Точка 1, заработанное обновление <span style=\"color: LimeGreen;\">{refreshes}</span>, случайных фрагментов взято {bought}, монет {coins}",
			NX_BLOCK_PAUSE: "Остановиться прямо перед Архидемоном",
			NX_BLOCK_PAUSE_HINT: "Покажет монеты и закреплённые лоты до финальной закупки, дальше можно продолжить или остановиться",
			NX_AFTER_BOSS_REPORT: "<span style=\"font-size: 22px;\">Все точки до Архидемона взяты, заход {attempt}</span><br>{body}",
			NX_REPORT_COINS: "Монет: {coins}",
			NX_REPORT_BOOKS: "Куда ушли монеты:",
			NX_REPORT_PINNED: "Закреплено лотов: {count}",
			NX_REPORT_TEAM: "Основной состав:",
			NX_REPORT_PETS: "Питомцы:",
			NX_REPORT_CARRY: "Проходные:",
			NX_REPORT_OF: "{name}: {have} из {need}",
			NX_REPORT_PET_HAVE: "{name}: есть",
			NX_REPORT_PET_MISSING: "{name}: нет",
			NX_BOOK_START: "старт захода: {coins}",
			NX_BOOK_MINE: "итого мои движения: {coins}",
			NX_BOOK_POINTS: "приход с точек: +{coins}",
			NX_BOOK_REFRESHES: "обновления лавки",
			NX_BOOK_SPARE_COINS: "трата лишних монет",
			NX_BOOK_MAIN_PACK: "основной пак",
			NX_BOOK_SALES: "продажи",
			NX_BOOK_SALE_PARTS: "продажа лишних фрагментов",
			NX_BOOK_SALE_PETS: "продажа питомцев",
			NX_BOOK_CARRY: "проходные",
			NX_BOOK_CARRY_RANK: "проходные до ранга",
			NX_BOOK_SACRIFICE: "герой для проигрыша",
			NX_BOOK_RESALE: "перепродажа",
			NX_BOOK_UNKNOWN: "случайные фрагменты",
			NX_BOOK_PETS_DISCOUNT: "питомцы со скидкой",
			NX_BOOK_ANY_HERO: "любой герой",
			NX_BOOK_ASCEND: "возвышение",
			NX_BOOK_START_HEROES: "докупка на старте",
			NX_BOOK_MAIN_ALONG: "основной пак по ходу",
			NX_CONTINUE: "Продолжить",
			NX_HALT: "Остановиться",
			NX_HALTED_SYNC: `Остановились перед Архидемоном. Глава <span style="color: LimeGreen;">не сброшена</span>.<br>
          Сейчас данные игры синхронизируются, чтобы клиент увидел настоящее состояние.
          Страница при этом <span style="color: LimeGreen;">не</span> перезагружается.<br>
          После этого зайдите и посмотрите монеты.`,
			NX_BLOCK_TALISMAN_POINT: "Эмблема {rollNumber}, перед боем {bossNumber}",
			NX_BLOCK_TALISMAN_ANY_POINT: "Эмблема {rollNumber}",
			NX_BLOCK_TALISMAN_POINT_MAYBE: "Эмблема {rollNumber}, перед боем {bossNumber}, если дадут",
			NX_ERR_TALISMAN_DUP: "Одну и ту же эмблему на обе точки не взять: надетую второй раз не предлагают",
			NX_ERR_NO_FREE_CHAPTER: "В этом событии нет бесплатной главы с Архидемоном",
			NX_ERR_PAID_CHAPTER: "Вход в эту главу теперь стоит Печатей Бездны. Прогон остановлен, ничего не потрачено",
			NX_ERR_HELPER_OLD: "HeroWarsHelper {version} слишком старый для дополнения, нет: {list}. Обновите помощника: дополнение работает с 2.459 и новее",
			NX_ERR_RESULT_INVALID: "Сервер игры не принял результат боя и засчитал автобой. Прогон остановлен",
			NX_WEALTH_ONLY_NOTE: "Настройки стратегии капитала появятся, если на первой точке выбрать Эмблему капитала",
			NX_BLOCK_RANDOM_ANY: "Скупать случайные фрагменты по любой цене",
			NX_CARRY_ANY_PRICE: "Покупать проходных за любую цену",
			NX_CARRY_AUTO_NOTE: "Проходные не указаны — скрипт подберёт их сам",
			NX_WARN_CARRY_POINT1: "Проходного {list} нет ни среди стартовых героев главы, ни в первой лавке. Прогон купит этого героя, как только он появится в лавке, а пока воюют герои с рук",
			NX_WARN_CARRY_POINT1_MANY: "Проходных {list} нет ни среди стартовых героев главы, ни в первой лавке. Прогон купит их, как только они появятся в лавке, а пока воюют герои с рук",
			NX_CARRY_ANY_PRICE_HINT: "Без галки: проходных и их части — только из лотов со скидкой. С галкой: и по полной цене",
			NX_NO_SACRIFICE: "Не проигрывать точку",
			NX_NO_SACRIFICE_HINT: "С галкой: все точки проходим на победу, герой для проигрыша не нужен",
			NX_BLOCK_RISK: "На свой риск",
			NX_BLOCK_RISK_HINT: "Общие для всех глав и для готовых сборок",
			NX_SELL_PARTS: "Продавать все лишние части героев в каждой лавке",
			NX_SELL_PARTS_HINT: "У героя остаётся столько частей, сколько нужно по сборке, остальные продаются сразу, даже если ранг упадёт. В самой игре так не продать",
			NX_SELL_PARTS_TITLE: "Продажа лишних частей",
			NX_SELL_PARTS_WARNING: "Скрипт будет продавать лишние части героев прямо в каждой лавке, оставляя ровно столько, сколько нужно по вашей сборке.<br><br>В самой игре так не продать: её интерфейс продаёт героя только целиком. Сервер такие продажи принимает, но обычному игроку они недоступны.<br><br>Включаете на свой страх и риск.",
			NX_NO_PACE: "Убрать все задержки, имитирующие действие реального игрока",
			NX_NO_PACE_HINT: "Без пауз в лавке, до и после боя и между заходами. Бой с главным боссом по-прежнему ждём: раньше игра его не примет",
			NX_NO_PACE_TITLE: "Без задержек",
			NX_NO_PACE_WARNING: "Скрипт перестанет выдерживать паузы живого игрока — в лавке, до и после боя, между заходами — и пойдёт на полной скорости.<br><br>Ответственность за включение этого режима лежит на вас.",
			NX_RISK_ENABLE: "Включить",
			NX_NOTICE_SELL_PARTS: "Включена продажа лишних частей",
			NX_NOTICE_NO_PACE: "Имитация действий игрока отключена",
			NX_CHANGELOG_TITLE: "Что нового",
			NX_CHANGELOG_HINT: "Что нового: изменения по версиям",
			NX_CHANGELOG_INSTALLED: "установлена",
			NX_CHANGELOG_NEWER: "ещё не установлена",
			NX_MY_TITLE: "Мои сборки",
			NX_MY_PRIVATE: "Хранятся только в этом браузере и никуда не отправляются",
			NX_MY_SERVER_TITLE: "Общие сборки",
			NX_MY_EMPTY: "Своих сборок пока нет. Сохраните настройку кнопкой «Сохранить как сборку» в окне настройки или добавьте по коду.",
			NX_MY_NONE_CHAPTER: "Своих сборок для главы {chapter} нет",
			NX_MY_ADD: "Добавить по коду",
			NX_MY_ADD_HINT: "Добавить сборку или целый список по коду, которым поделились или который вы экспортировали",
			NX_MY_EXPORT: "Экспорт всех",
			NX_MY_EXPORT_HINT: "Один код со всеми своими сборками: сохраните его или перенесите в другой браузер",
			NX_MY_EDIT: "Изменить в окне настройки: состав, настройки, усиление и урон, потом «Сохранить»",
			NX_MY_DUPLICATE: "Дублировать",
			NX_MY_SHARE: "Поделиться",
			NX_MY_DELETE: "Удалить",
			NX_MY_DELETE_TITLE: "Удалить сборку?",
			NX_MY_DELETE_TEXT: "Сборка главы {chapter} будет удалена из этого браузера. Вернуть её можно только кодом, если вы ею делились или делали экспорт.",
			NX_MY_DELETE_OK: "Удалить",
			NX_MY_FIELD_BUFF: "Усиление (0–500, шаг 10)",
			NX_MY_FIELD_DAMAGE: "Урон, млрд (необязательно)",
			NX_MY_FIELD_BUY: "Докупка перед атакой",
			NX_MY_BUY_POINT: "точка",
			NX_MY_BUY_COUNT: "сколько",
			NX_MY_BUY_WHO: "Кого докупить (необязательно)",
			NX_MY_BUY_ANY: "не указаны — по нашей схеме",
			NX_MY_BUY_HINT: "Точка пуста — без докупки. Указанных героев докупаем первыми и только со скидкой, остальные слоты — по нашей схеме.",
			NX_MY_RESERVE: "Запас {reserve}: {verdict}. Потолок {ceiling} = {final} монет к финалу − {price} цена пачки",
			NX_MY_RESERVE_NO_COINS: "Потолок {ceiling} = {final} монет к финалу − {price} цена пачки; монеты не заданы",
			NX_MY_RESERVE_OK: "реально",
			NX_MY_RESERVE_BAD: "выше потолка, только при скидках",
			NX_MY_RESERVE_NONE: "Запас не посчитать: в этом событии нет главы {chapter}",
			NX_MY_RESERVE_BROKEN: "Запас не посчитать: {problem}",
			NX_MY_RESERVE_HINT: "Запас = монеты к финальной закупке − цена пачки − монеты сборки. Монеты к финалу: стартовые и продажа лишних стартовых частей, награды точек, с Эмблемой капитала +10% при каждом входе в лавку после боя (и за главного босса), два проигрыша на точке проигрыша, обмен жизней за главного босса. Цена пачки: часть героя 16, питомец 12, стартовые части бесплатно. Обновления лавки и скидки не в счёте — это оценка.",
			NX_MY_ERR_CHAPTER: "Глава — число от 1 до {max}",
			NX_MY_ERR_BUFF: "Усиление — от 0 до {max} с шагом 10",
			NX_MY_ERR_BUFF_NOW: "Ваше усиление {buff} вне 0–{max}: сборку не сохранить",
			NX_MY_ERR_COINS: "Монеты — целое число или пусто",
			NX_MY_ERR_DAMAGE: "Урон — число больше нуля или пусто",
			NX_MY_ERR_BUY: "Докупка: точка от 1 до {max} и сколько от 1 до 5",
			NX_MY_ERR_BUY_WHO: "Героев указано больше, чем «сколько»",
			NX_MY_SHARE_TITLE: "Поделиться сборкой",
			NX_MY_SHARE_COPY: "Скопировать",
			NX_MY_CLOSE: "Закрыть",
			NX_MY_CODE_HINT: "По этому коду сборку добавит любой игрок: «Добавить по коду» в окне готовых сборок.",
			NX_MY_COPIED: "Код скопирован в буфер обмена",
			NX_MY_COPY_FAILED: "Браузер не дал скопировать: выделите код ниже и скопируйте вручную",
			NX_MY_ADD_TITLE: "Добавить по коду",
			NX_MY_ADD_TEXT: "Вставьте код сборки или списка, сделанного «Экспортом всех»",
			NX_MY_ADD_OK: "Добавить",
			NX_MY_ADD_DONE: "Добавлено: {added}",
			NX_MY_ADD_EXISTS: "Такая сборка уже есть",
			NX_MY_ADD_SUMMARY: "Добавлено {added}, уже были {duplicates}, не подошли {invalid}",
			NX_MY_ADD_BAD: "Это не код сборки или он испорчен",
			NX_MY_ADD_FULL: "Список полон: не больше {max} сборок",
			NX_MY_EXPORT_TITLE: "Экспорт всех сборок",
			NX_MY_EXPORT_TEXT: "Один код со всеми своими сборками ({count}): сохраните его или перенесите в другой браузер кнопкой «Добавить по коду».",
			NX_MY_DONE_TITLE: "Готовые сборки",
			NX_MY_OK: "ОК",
			NX_MY_SAVE_AS: "Сохранить как сборку",
			NX_MY_SAVE_AS_HINT: "Сохранить текущую настройку в «Мои сборки»: глава — отмеченная, усиление — ваше",
			NX_MY_EDITING: "Правим сборку",
			NX_MY_SAVED_NEW: "Текущая конфигурация сохранена как готовая сборка",
			NX_MY_SAVE_FAILED: "Не сохранить: хранилище браузера недоступно или переполнено",
			NX_MY_SAVE_GONE: "Этой сборки уже нет в «Моих сборках»",
			NX_MY_PROBLEM_CHAPTER: "В этом событии нет главы {chapter}",
			NX_MY_PROBLEM_PET: "Питомца {pet} нет в этом событии",
			NX_MY_PROBLEM_EMBLEM: "Эмблему {emblem} в этом событии не дают",
			NX_BLOCK_RANDOM_ANY_HINT: "Без галки: только дешевле {price}, тогда их окупает продажа. С галкой: всегда, вдруг там нужные герои",
			NX_LOG_STOP: "Стоп",
			NX_LOG_COLLAPSE: "Свернуть журнал до двух строк",
			NX_LOG_EXPAND: "Развернуть журнал",
			NX_LOG_POINT: "точка {point}",
			NX_LOG_COINS: "монет <span style=\"font-size: 15px; color: LimeGreen;\">{coins}</span>",
			NX_LOG_COINS_PEAK: "монет <span style=\"font-size: 15px; color: LimeGreen;\">{coins}</span> из <span style=\"color: #a8a8a8;\">{peak}</span>",
			NX_LOG_TARGET: "→ {from}–{to}",
			NX_LOG_TARGET_MIN: "→ от {from}",
			NX_LOG_TARGET_HINT: "Цель по монетам перед Архидемоном: Эмблема капитала {percent}%",
			NX_POINT_TAKEN: "Точка {point} взята",
			NX_BUY_BEFORE: "Перед атакой точки {point} докупили: {list}",
			NX_BUY_BEFORE_NO_LOT: "Перед атакой точки {point}: в лавке нет подходящего героя",
			NX_BUY_BEFORE_NO_COINS: "Перед атакой точки {point}: на героя не хватает монет ({coins})",
			NX_BATTLE_END_EMPTY: "Сервер игры прислал пустой ответ на конец боя, проверяем, засчитан ли бой",
			NX_BATTLE_END_RECOVERED: "Бой засчитан, идём дальше",
			NX_START_TEAM: "Старт: героев на руках {have} из {goal}",
			NX_PROGRESS_TEAM: "Состав",
			NX_PROGRESS_CARRY: "Проходные",
			NX_PROGRESS_SACRIFICE: "Для проигрыша",
			NX_PROGRESS_PETS: "Питомцы",
			NX_PROGRESS_EXTRA: "Экстра на продажу",
			NX_EVENT_PIN: "Закрепили за <span style=\"color: #a8a8a8;\">{coins}</span>",
			NX_UPDATE_SHORT: "доступна {version}",
			NX_UPDATE_BUTTON: "Обновить",
			NX_UPDATE_HINT: "Откроется страница дополнения на Greasy Fork. После обновления перезагрузите страницу игры",
			NX_SETUP_AUTO_BUTTON: "Авто",
			NX_SETUP_AUTO_HINT: "ArchRank(auto): подбор сборки эмуляцией боёв",
			NX_SETUP_AUTO_MISSING_HINT: "ArchRank(auto) не установлен или выключен",
			NX_SETUP_AUTO_MISSING: "ArchRank(auto) не установлен или выключен. {link}, потом обновите страницу",
			NX_SETUP_AUTO_INSTALL: "Нажмите для установки",
			NX_EVENT_UNPIN: "Сняли закреп · <span style=\"color: #a8a8a8;\">{coins}</span>",
			NX_UNPIN_CHEAPER: "нашли выгоднее",
			NX_UNPIN_NOT_NEEDED: "уже не нужен",
			NX_UNPIN_REFRESH: "перед обновлением",
			NX_EVENT_BUY: "Купили за <span style=\"color: LimeGreen;\">{coins}</span>",
			NX_EVENT_SELL: "Продали за <span style=\"color: LimeGreen;\">{coins}</span>",
			NX_LOG_STOPPING: "Останавливаем…",
			NX_REPLACING: "Останавливаем прошлый прогон…",
			NX_LOG_LAST_FAIL: "Прошлый неудачный заход {attempt}: {reason}",
			NX_TIMER_SEARCH: "Подбор таймера боя {count} из {max}",
			NX_WIN_SENT: "Победа отправлена",
			NX_WIN_NOT_FOUND: "Победа не найдена, уходит обычный автобой",
			NX_LOSS_SEARCH: "Ищем проигрыш {count} из {max}",
			NX_LOSS_SENT: "Проигрыш отправлен",
			NX_LOSS_NOT_FOUND: "Проигрыш не найден, уходит обычный автобой",
			NX_RESEED_STOP: "Сервер включил пересев боя {id} (effects.ultReseed): после первого ульта такой бой заранее не посчитать, и посчитанный конец боя сервер не примет. Прогон остановлен. Бой уже начат — закончите его в игре вручную и сообщите автору дополнения",
			NX_POINT_BLOCKED: "Бой {id} — Архидемон: по данным игры это бой рейтинга. С Архидемоном прогон не бьётся и остановлен",
			NX_FULL_BATTLE_WAIT: "Главного босса не пропустить: результат уйдёт через {seconds} с, как после просмотра боя",
			NX_FULL_BATTLE_SENT: "Бой с главным боссом отправлен",
			NX_BLOCK_SQUAD: "Цель — собрать этот состав",
			NX_SQUAD_EDIT: "Изменить",
			NX_SQUAD_EDIT_HINT: "Выбрать героев, их ранги и покровителей, основного питомца",
			NX_PICK_TITLE: "Собери целевой состав",
			NX_PICK_TAB_HEROES: "Герои",
			NX_PICK_TAB_PETS: "Питомец",
			NX_PICK_HEROES_TITLE: "Выбери героев",
			NX_PICK_SEARCH: "Поиск по имени",
			NX_PICK_PETS_TITLE: "Выбери основного питомца",
			NX_PICK_SAVE: "Сохранить",
			NX_PICK_NEED: "Нужен хотя бы один герой",
			NX_PICK_FULL: "Уже выбрано пять героев. Сначала уберите одного",
			NX_RANK_PURPLE: "Фиолетовый, 80",
			NX_RANK_YELLOW: "Оранжевый, 100",
			NX_RANK_RED: "Красный, 130",
			NX_PATRON_TITLE: "Выбери питомца-покровителя",
			NX_PATRON_ADD: "Выбрать покровителя",
			NX_PATRON_CHOSEN: "Выбран",
			NX_PATRON_FREE: "Свободен",
			NX_PATRON_BUSY: "Занят: {hero}",
			NX_PATRON_REMOVE: "Убрать",
			NX_PATRON_NONE: "В событии нет питомцев, которые покровительствуют этому герою",
			NX_ERR_SQUAD_EMPTY: "Состав ещё не задан",
			NX_START: "Начать",
			NX_SQUAD_REQUIRED: "Сначала выберите целевой состав кнопкой «Изменить»",
			NX_MENU_ENTRY: "ArchRank",
			NX_MENU_TITLE: "Прогон глав Приключения до Архидемона",
			NX_NO_EVENT: "Сейчас Приключение не идёт",
			NX_NO_ARCHDEMON: "В этом Приключении нет Архидемона. Дополнение работает только в Приключениях с Архидемоном",
			NX_DEV_NO_RUN: "Режим разработки: Приключение с Архидемоном сейчас не идёт, прогон не запущен",
			NX_FAILED: "Прогон сорвался<br>Версия дополнения {version}",
			NX_FAILED_SERVER: "Сервер игры перестал отвечать — прогон остановлен<br>Если игра показала окно о долгой активности, перезагрузите страницу (F5) и запустите снова<br>Версия дополнения {version}",
			NX_TRACE_HTTP: "Сервер ответил: HTTP {status}{statusText}, {type}, через {sec} с",
			NX_REFUSAL_TITLE: "Пауза",
			NX_REFUSAL_TEXT: "Сервер игры отклоняет слишком быстрые запросы ({reason}).<br>Прогон приостановлен на {seconds} с",
			NX_REFUSAL_CONTINUE: "Продолжить ({left})",
			NX_REFUSAL_STOP: "Остановить",
			NX_REFUSAL_LINE: "Сервер отклонил {name} ({reason}): пауза {seconds} с",
			NX_REFUSAL_RESUME: "Пауза кончилась, продолжаем",
			NX_TRACE_NETWORK: "Ответа не было: связь оборвалась через {sec} с",
			NX_TRACE_TIMEOUT: "Ответа не было за {sec} с",
			NX_TRACE_ABORT: "Ответа не было: запрос прерван через {sec} с",
			NX_TRACE_UNSEEN: "Что пришло, не видно: запрос прошёл мимо дополнения",
			NX_START_FAILED: "Не удалось открыть окно настройки<br>Версия дополнения {version}",
			NX_DETAILS: "Подробнее",
			NX_FAIL_NO_STALL: "В данных игры не нашлась лавка события",
			NX_FAIL_NO_STATE: "Сервер не прислал состояние главы после боя",
			NX_TALISMAN_TAKEN: "Надели эмблему: {name}",
			NX_ASCENDED: "Возвышение: {name}, −{cost}",
			NX_TALISMAN_REROLL: "Обновление эмблем ({number}), осталось обновлений: {left}",
			NX_CHAPTER: "Глава",
			NX_CANCEL: "Отмена",
			NX_CLOSE: "Закрыть",
			NX_OK: "OK",
			NX_EXTRA_STRATEGY: "Дополнительная стратегия",
			NX_ERR_BUY_SLOTS: "Докупить можно не больше {max}: героев в бою 5, для проигрыша указано {sacrifice}",
			NX_ERR_BUY_NO_SLOTS: "Мест нет: для проигрыша указано 5 героев",
			NX_MY_DAMAGE_ASK: "Ориентировочный урон, млрд (необязательно)",
			NX_ENTERING: "Входим в главу",
			NX_FREE: "<span style=\"color: LimeGreen;\">бесплатно</span>",
			NX_CHAPTER_DAMAGE: "урон по Архидемону ×{multiplier}",
			NX_RELIC_HAVE_NEED: "<span style=\"color: #ff6b6b;\">Амулет {haveLevel}/{needLevel}</span>",
			NX_DECIMAL_SEPARATOR: ",",
			NX_NEED_RELIC: "<span style=\"color: #ff6b6b;\">нужен {relicName} {needLevel} уровня, у вас {haveLevel}</span>"
		}
	};
	var popup;
	var confShow;
	var setProgress;
	var I18N;
	var getSaveVal;
	var setSaveVal;
	var addExtentionName;
	var setIsCancalBattle;
	var i18nLangData;
	var othersPopupButtons;
	var helperVersion = "?";
	function bindHelper() {
		const funcs = typeof HWHFuncs !== "undefined" && HWHFuncs || {};
		const data = typeof HWHData !== "undefined" && HWHData || {};
		({popup, confShow, setProgress, I18N, getSaveVal, setSaveVal, addExtentionName, setIsCancalBattle} = funcs);
		({i18nLangData, othersPopupButtons} = data);
		helperVersion = typeof scriptInfo !== "undefined" ? String(scriptInfo?.version ?? "?") : "?";
	}
	bindHelper();
	function registerTexts() {
		i18nLangData["en"] = Object.assign(i18nLangData["en"], NX_TEXTS.en);
		i18nLangData["ru"] = Object.assign(i18nLangData["ru"], NX_TEXTS.ru);
	}
	function missingHelperApi() {
		const has = {
			popup: typeof popup?.confirm === "function",
			confShow: typeof confShow === "function",
			setProgress: typeof setProgress === "function",
			I18N: typeof I18N === "function",
			getSaveVal: typeof getSaveVal === "function",
			setSaveVal: typeof setSaveVal === "function",
			addExtentionName: typeof addExtentionName === "function",
			setIsCancalBattle: typeof setIsCancalBattle === "function",
			i18nLangData: Boolean(i18nLangData?.en && i18nLangData?.ru),
			othersPopupButtons: Array.isArray(othersPopupButtons),
			"Caller.result": typeof Caller === "function" && typeof Caller.send === "function" && typeof Caller.prototype?.send === "function" && typeof Caller.prototype?.result === "function" && typeof Caller.prototype?.sideResult === "function",
			lib: typeof lib !== "undefined" && Boolean(lib?.data),
			"cheats.refreshGame": typeof cheats !== "undefined" && typeof cheats?.refreshGame === "function" && typeof cheats?.translate === "function"
		};
		return Object.keys(has).filter((name) => !has[name]);
	}
	function syncWithoutPopup() {
		const classes = typeof selfGame !== "undefined" ? selfGame : null;
		const Manager = classes?.["game.model.user.NextDayUpdatedManager"];
		const Popups = classes?.["game.mediator.gui.popup.GamePopupManager"];
		const manager = Manager?.instance;
		const proto = Manager?.prototype;
		if (!manager || !proto || !Popups) return false;
		const popupSource = Object.values(proto).filter((fn) => typeof fn === "function").map(String).find((source) => source.includes("UI_POPUP_MESSAGE_DAY_RESET"));
		if (!popupSource) return false;
		const close = /^function\s*\(\)\s*\{\s*[\w$]+\.([\w$]+)\(\)/.exec(popupSource)?.[1];
		const buttons = [...new Set([...popupSource.matchAll(/\(this,this\.([\w$]+)\)/g)].map((m) => m[1]))];
		if (!close || typeof Popups[close] !== "function") return false;
		if (buttons.length !== 1 || typeof proto[buttons[0]] !== "function") return false;
		Popups[close]();
		manager[buttons[0]]();
		return true;
	}
	function syncGame() {
		let silent = false;
		try {
			silent = syncWithoutPopup();
		} catch (e) {
			console.error(e);
		}
		if (silent) {
			Promise.resolve().then(() => cheats.refreshInventory?.()).catch((e) => console.error(e));
			return true;
		}
		Promise.resolve().then(() => cheats.refreshGame()).catch((e) => console.error(e));
		return false;
	}
	function unitName(id) {
		return id ? cheats.translate(`LIB_HERO_NAME_${id}`) : "";
	}
	function unitLabel(id) {
		return `${cheats.translate(`LIB_HERO_NAME_${id}`)} (${id})`;
	}
	function heroById(id) {
		return lib.data.hero?.[id];
	}
	function heroRoles(id) {
		return heroById(id)?.roleExtended ?? [];
	}
	function skillById(id) {
		return lib.data.skill?.[id];
	}
	function battleOrder(id) {
		return Number(heroById(id)?.battleOrder ?? 0);
	}
	function getPetLib() {
		return lib.getData("pet") ?? lib.data.pet;
	}
	function statName(stat) {
		const key = `LIB_BATTLESTATDATA_${String(stat).toUpperCase()}`;
		const value = cheats.translate(key);
		return value && value !== key ? value : String(stat);
	}
	var eventId = 0;
	function setCurrentEventId(id) {
		eventId = Number(id) || 0;
	}
	function currentEventId() {
		return eventId;
	}
	function eventById(id) {
		return Object.values(lib.data.invasion.list).find((e) => e.id == id) ?? null;
	}
	function currentEvent() {
		return eventById(eventId);
	}
	function allChapters() {
		return Object.values(lib.data.invasion.chapter);
	}
	function chapterById(id) {
		return lib.data.invasion.chapter[id];
	}
	function allPhases() {
		return Object.values(lib.data.invasion.phase ?? {});
	}
	function phaseBoss(chapterId, missionId) {
		for (const phase of allPhases()) {
			if (Number(phase?.chapterId) !== Number(chapterId)) continue;
			const boss = phase.phaseData?.boss?.[missionId];
			if (boss) return boss;
		}
		return null;
	}
	function chapterBosses(chapterId) {
		const bosses = new Map();
		for (const phase of allPhases()) {
			if (Number(phase?.chapterId) !== Number(chapterId)) continue;
			for (const [id, boss] of Object.entries(phase.phaseData?.boss ?? {})) bosses.set(String(id), boss);
		}
		const next = new Map();
		const heads = [];
		const branches = [];
		for (const [id, boss] of bosses) {
			const prev = String(boss?.prevId ?? "");
			if (prev && bosses.has(prev)) {
				if (!next.has(prev)) next.set(prev, id);
				else branches.push(id);
			} else heads.push(id);
		}
		const chain = [];
		for (let id = heads.length === 1 ? heads[0] : void 0; id !== void 0 && !chain.includes(id); id = next.get(id)) chain.push(id);
		const tailBranches = branches.length > 0 && chain.length + branches.length === bosses.size && branches.every((id) => !next.has(id) && chain.includes(String(bosses.get(id)?.prevId ?? "")));
		const byNumber = (a, b) => Number(a) - Number(b);
		return (chain.length === bosses.size ? chain : tailBranches ? [...chain, ...[...branches].sort(byNumber)] : [...bosses.keys()].sort(byNumber)).map((id) => ({
			id: Number(id),
			boss: bosses.get(id)
		}));
	}
	function chapterDate(value) {
		return Date.parse(String(value).replace(" ", "T") + "Z");
	}
	function openEventAt(now) {
		const chapter = allChapters().find((c) => chapterDate(c.startDate) <= now && !(chapterDate(c.endDate) <= now));
		return chapter ? eventById(chapter.invasionId) : null;
	}
	function getEventUnitPool(event) {
		try {
			return ((event === void 0 ? currentEvent() : event)?.attackUnitsPool?.availableUnits ?? []).map(Number);
		} catch (e) {
			console.error(e);
			return [];
		}
	}
	function getEventPetIds(event) {
		return getEventUnitPool(event).filter((e) => e > 4400);
	}
	function getEventHeroIds(event) {
		return getEventUnitPool(event).filter((e) => e < 1e3);
	}
	function allTalismans() {
		return Object.values(talismanTable());
	}
	function allUnitUpgrades() {
		return Object.values(lib.data.invasion?.unitUpgrades ?? {});
	}
	function talismanById(id) {
		return talismanTable()[id];
	}
	function talismanTable() {
		return lib.data.invasion?.emblems ?? {};
	}
	function emblemName(id) {
		const key = `LIB_EMBLEM_NAME_${id}`;
		const name = cheats.translate(key);
		return name && name !== key ? name : cheats.translate(`LIB_TALISMAN_NAME_${id}`);
	}
	function stallShopId() {
		const bound = allShops().filter((shop) => shop.requirements?.invasion?.id === currentEventId());
		if (bound.length === 1) return bound[0].id;
		const heroChapter = allChapters().find((chapter) => chapter.invasionId === currentEventId() && chapter.settings?.unitType === "hero" && chapter.settings?.stallShopId);
		if (heroChapter) return heroChapter.settings.stallShopId;
		return currentEvent()?.settings?.stallShopId ?? false;
	}
	function allShops() {
		return Object.values(lib.data.shop);
	}
	function shopById(id) {
		return lib.data.shop?.[id];
	}
	function relicById(id) {
		return lib.data.workshop?.relic?.[id];
	}
	function allAdventureBuffs() {
		return Object.values(lib.data.adventure.buff);
	}
	function toRoman(number) {
		const signs = [
			[10, "X"],
			[9, "IX"],
			[5, "V"],
			[4, "IV"],
			[1, "I"]
		];
		let text = "";
		let rest = Number(number) || 0;
		for (const [value, sign] of signs) while (rest >= value) {
			text += sign;
			rest -= value;
		}
		return text;
	}
	function romanHtml(number) {
		return `<span translate="no" class="notranslate">${toRoman(number)}</span>`;
	}
	function bossNumbers(value) {
		return Array.isArray(value) ? value.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
	}
	function emblemPoints(chapterId) {
		const chapter = chapterById(chapterId);
		const settings = chapter?.settings && !Array.isArray(chapter.settings) ? chapter.settings : {};
		const own = bossNumbers(settings.emblemRollBosses);
		const fromEvent = bossNumbers(eventById(Number(chapter?.invasionId))?.settings?.emblemRollBosses);
		const sure = own.length ? own : fromEvent.length ? fromEvent : [0];
		return {
			sure,
			maybe: bossNumbers(settings.talismanRollBosses).filter((n) => !sure.includes(n))
		};
	}
	function getTalismanRollBosses(chapterId) {
		return emblemPoints(chapterId).sure;
	}
	function isRatingBoss(boss) {
		return Boolean(boss?.eventConfig);
	}
	function ratingChapterIds() {
		const ids = new Set();
		for (const phase of allPhases()) for (const boss of Object.values(phase?.phaseData?.boss ?? {})) if (isRatingBoss(boss)) ids.add(Number(phase.chapterId));
		return ids;
	}
	function chapterHasArchdemon(chapter, rating = ratingChapterIds()) {
		return Boolean(chapter.isArchdemon) || rating.has(Number(chapter.id));
	}
	function getArchdemonChaptersOf(eventId) {
		const rating = ratingChapterIds();
		return allChapters().filter((e) => Number(e.invasionId) === Number(eventId) && chapterHasArchdemon(e, rating));
	}
	function getArchdemonChapters() {
		return getArchdemonChaptersOf(currentEventId());
	}
	function eventHasArchdemon(eventId) {
		const rating = ratingChapterIds();
		return allChapters().some((e) => e.invasionId === Number(eventId) && chapterHasArchdemon(e, rating));
	}
	function archdemonDamageMultiplier(chapterId) {
		const archdemon = chapterBosses(chapterId).find((e) => isRatingBoss(e.boss));
		const value = Number(archdemon?.boss.eventConfig?.damageMultiplier);
		return Number.isFinite(value) && value > 0 ? value : null;
	}
	function chapterPoints(chapterId) {
		const bosses = chapterBosses(chapterId);
		if (bosses.length === 0) return null;
		const archdemon = bosses.findIndex((e) => isRatingBoss(e.boss));
		return (archdemon >= 0 ? bosses.slice(0, archdemon) : bosses).map((e, index) => ({
			point: index + 1,
			id: e.id,
			regular: e.boss.isMainBoss !== true && Number(e.boss.skip) === 1
		}));
	}
	function sacrificePointChoices(chapterId) {
		const points = chapterPoints(chapterId);
		if (!points) return Array.from({ length: NX_DEFAULT_POINT_COUNT }, (_, index) => index + 1);
		return points.filter((e) => e.regular).map((e) => e.point);
	}
	function nearestSacrificePoint(wanted, choices) {
		if (choices.length === 0 || choices.includes(wanted)) return wanted;
		const earlier = choices.filter((point) => point < wanted);
		return earlier.length ? Math.max(...earlier) : Math.min(...choices);
	}
	function nextSacrificePoint(point, choices) {
		const later = choices.filter((choice) => choice > point);
		return later.length ? Math.min(...later) : 0;
	}
	function pointCount(chapterId, missionIds) {
		const index = missionIds.findIndex((id) => isRatingBoss(phaseBoss(chapterId, id)));
		if (index >= 0) return index;
		return missionIds.some((id) => phaseBoss(chapterId, id)) ? missionIds.length : Math.max(0, missionIds.length - 1);
	}
	function lastArchdemonEventId() {
		const rating = ratingChapterIds();
		let last = {
			id: 0,
			start: -Infinity
		};
		for (const chapter of allChapters()) {
			if (!chapterHasArchdemon(chapter, rating)) continue;
			const start = chapterDate(chapter.startDate);
			const at = Number.isNaN(start) ? -Infinity : start;
			const id = Number(chapter.invasionId);
			if (at > last.start || at === last.start && id > last.id) last = {
				id,
				start: at
			};
		}
		return last.id;
	}
	function getAbyssRelicName() {
		const relicId = currentEvent()?.settings?.relicId;
		try {
			const relic = relicById(relicId);
			return relic?.nameLocale ? cheats.translate(relic.nameLocale) : "";
		} catch {
			return "";
		}
	}
	function chapterEndsAt(chapterId) {
		return chapterDate(chapterById(chapterId)?.endDate);
	}
	function isPaidChapter(chapterId) {
		return hasCost(chapterById(chapterId)?.startCost);
	}
	function hasCost(cost) {
		if (cost && typeof cost === "object") return Object.values(cost).some(hasCost);
		return Number(cost) > 0;
	}
	function chapterTitle(chapter, number) {
		const numeral = `<span translate="no" class="notranslate" style="font-family: 'Times New Roman';">${toRoman(number)}</span>`;
		const key = chapter.clientData?.titleLocale;
		let name = "";
		try {
			name = key ? cheats.translate(key) : "";
		} catch {
			name = "";
		}
		return name && name !== key ? `${numeral}&nbsp;${name}` : `${I18N("NX_CHAPTER")}&nbsp;${numeral}`;
	}
	function devKeyOn(storage = globalThis.sessionStorage) {
		try {
			return storage?.getItem(NX_DEV_KEY) === "1";
		} catch {
			return false;
		}
	}
	function sleep(ms) {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}
	function nextTask() {
		return new Promise((resolve) => {
			const channel = new MessageChannel();
			channel.port1.onmessage = () => {
				channel.port1.close();
				resolve();
			};
			channel.port2.postMessage(0);
		});
	}
	function idle(ms) {
		return new Promise((resolve) => {
			if (typeof requestIdleCallback === "function") requestIdleCallback(() => resolve(), { timeout: ms });
			else setTimeout(resolve, ms);
		});
	}
	var TRACE_MAX = 40;
	var TRACE_TEXT_MAX = 200;
	var exchanges = [];
	var installed = false;
	function recordExchange(exchange) {
		exchanges.push(exchange);
		if (exchanges.length > TRACE_MAX) exchanges.splice(0, exchanges.length - TRACE_MAX);
	}
	function lastExchange(name) {
		for (let i = exchanges.length - 1; i >= 0; i--) if (exchanges[i].names.includes(name)) return exchanges[i];
		return null;
	}
	async function settledExchange(name) {
		await new Promise((resolve) => setTimeout(resolve, 0));
		return lastExchange(name);
	}
	function textStart(text) {
		const plain = String(text ?? "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
		return plain.length > TRACE_TEXT_MAX ? `${plain.slice(0, TRACE_TEXT_MAX)}…` : plain;
	}
	function callNames(method, body) {
		if (method !== "POST" || typeof body !== "string" || !body.includes("\"calls\"")) return null;
		try {
			const calls = JSON.parse(body).calls;
			if (!Array.isArray(calls) || !calls.length) return null;
			return calls.map((call) => String(call?.name ?? "?"));
		} catch {
			return null;
		}
	}
	function judge(xhr) {
		if (xhr.responseType === "json") return {
			outcome: xhr.response === null || xhr.response === void 0 ? "empty" : "ok",
			text: ""
		};
		if (xhr.responseType !== "" && xhr.responseType !== "text") return {
			outcome: "ok",
			text: ""
		};
		const text = String(xhr.response ?? "");
		const first = text.trimStart()[0];
		return first === "{" || first === "[" ? {
			outcome: "ok",
			text: ""
		} : {
			outcome: "empty",
			text: textStart(text)
		};
	}
	function watch(xhr, names) {
		const started = Date.now();
		let broken = null;
		xhr.addEventListener("error", () => broken = "network");
		xhr.addEventListener("timeout", () => broken = "timeout");
		xhr.addEventListener("abort", () => broken = "abort");
		xhr.addEventListener("loadend", () => {
			try {
				const seen = broken ? {
					outcome: broken,
					text: ""
				} : judge(xhr);
				recordExchange({
					names,
					status: xhr.status,
					statusText: xhr.statusText ?? "",
					contentType: (xhr.getResponseHeader("content-type") ?? "").split(";")[0].trim(),
					ms: Date.now() - started,
					...seen
				});
			} catch (e) {
				console.error(e);
			}
		});
	}
	function installServerTrace(target = globalThis.XMLHttpRequest) {
		if (installed) return true;
		if (!target?.prototype) return false;
		const proto = target.prototype;
		const open = proto.open;
		const send = proto.send;
		const methods = new WeakMap();
		proto.open = function(...args) {
			methods.set(this, String(args[0] ?? "").toUpperCase());
			open.apply(this, args);
		};
		proto.send = function(body) {
			try {
				const names = callNames(methods.get(this), body);
				if (names) watch(this, names);
			} catch (e) {
				console.error(e);
			}
			send.call(this, body);
		};
		installed = true;
		return true;
	}
	function seconds(ms) {
		return (Math.round(ms / 100) / 10).toFixed(1).replace(".", I18N("NX_DECIMAL_SEPARATOR"));
	}
	function describeExchange(exchange) {
		if (!exchange) return I18N("NX_TRACE_UNSEEN");
		const sec = seconds(exchange.ms);
		if (exchange.outcome === "network") return I18N("NX_TRACE_NETWORK", { sec });
		if (exchange.outcome === "timeout") return I18N("NX_TRACE_TIMEOUT", { sec });
		if (exchange.outcome === "abort") return I18N("NX_TRACE_ABORT", { sec });
		const line = I18N("NX_TRACE_HTTP", {
			status: exchange.status,
			statusText: exchange.statusText ? ` ${exchange.statusText}` : "",
			type: exchange.contentType || "—",
			sec
		});
		return exchange.text ? `${line}: «${exchange.text}»` : line;
	}
	var REPEATABLE = new Set([
		"invasion_getInfo",
		"invasion_setActiveChapter",
		"invasion_resetChapter",
		"shopGet",
		"shopGetAll",
		"inventoryGet",
		"subscriptionGetInfo",
		"workshop_getInfo"
	]);
	var READ_ONLY = new Set([
		"invasion_getInfo",
		"shopGet",
		"shopGetAll",
		"inventoryGet",
		"subscriptionGetInfo",
		"workshop_getInfo"
	]);
	function serverRefusal(error) {
		const message = error?.message;
		const text = typeof message === "string" ? message : String(error ?? "");
		const match = /\bNotAvailable\b(?: in [^:\n]+)?\s*[:-]?\s*([^\n]*)/.exec(text);
		return match ? match[1].trim() || "NotAvailable" : null;
	}
	var refusalPause = null;
	function setRefusalPause(pause) {
		const previous = refusalPause;
		refusalPause = pause;
		return () => {
			refusalPause = previous;
		};
	}
	var RefusalStop = class extends Error {};
	async function pauseOnRefusal(call, error) {
		const reason = refusalPause ? serverRefusal(error) : null;
		if (reason === null || !refusalPause) return null;
		return await refusalPause(callName(call), reason);
	}
	function isServerInternal(error) {
		const message = error?.message;
		return /\bE_Internal\b/.test(typeof message === "string" ? message : String(error ?? ""));
	}
	function isEmptyResponse(error) {
		const message = error?.message;
		return /reading 'error'|\bresponse is null\b|evaluating 'response\.error'|missing "results" field/.test(typeof message === "string" ? message : "");
	}
	function serverFailure(error) {
		if (isServerInternal(error)) return "internal";
		if (isEmptyResponse(error)) return "empty";
		return null;
	}
	function callName(call) {
		if (typeof call === "string") return call;
		if (Array.isArray(call)) return call.map(callName).join(" + ");
		return String(call?.name ?? "?");
	}
	function withCallName(error, call) {
		const name = callName(call);
		const err = error instanceof Error || error && typeof error.message === "string" ? error : new Error(String(error));
		if (!err.message.startsWith(`${name}: `) && !err.message.includes(` in ${name}:`)) try {
			err.message = `${name}: ${err.message}`;
		} catch {
			return new Error(`${name}: ${err.message}`);
		}
		return err;
	}
	function withLine(error, line) {
		const [first, ...rest] = error.message.split("\n");
		try {
			error.message = [
				first,
				line,
				...rest
			].join("\n");
			return error;
		} catch {
			return new Error([
				first,
				line,
				...rest
			].join("\n"));
		}
	}
	async function explainEmpty(call, name, error) {
		let line = describeExchange(await settledExchange(name));
		if (READ_ONLY.has(name)) try {
			const result = await Caller.send(call, true);
			console.warn(`Сервер прислал пустой ответ на ${name}, текстом ответ пришёл`);
			return { result };
		} catch {
			line += `\n${describeExchange(await settledExchange(name))}`;
		}
		return withLine(error, line);
	}
	var gameSend = (async (call) => {
		const name = callName(call);
		for (let tries = 0;; tries++) try {
			return await Caller.send(call);
		} catch (e) {
			const choice = await pauseOnRefusal(call, e);
			if (choice === "continue") {
				tries = -1;
				continue;
			}
			if (choice === "stop") throw new RefusalStop(withCallName(e, call).message);
			const failure = serverFailure(e);
			const pauses = failure === "empty" ? NX_SERVER_EMPTY_PAUSES_MS : Array.from({ length: NX_SERVER_ERROR_CALL_RETRIES }, () => NX_SERVER_ERROR_CALL_PAUSE_MS);
			if (failure && REPEATABLE.has(name) && tries < pauses.length) {
				console.warn(`Сервер ${failure === "internal" ? "ответил E_Internal" : "прислал пустой ответ"} на ${name}, повтор ${tries + 1} из ${pauses.length}`);
				await sleep(pauses[tries]);
				continue;
			}
			const error = withCallName(e, call);
			if (failure !== "empty") throw error;
			const explained = await explainEmpty(call, name, error);
			if (explained instanceof Error) throw explained;
			return explained.result;
		}
	});
	var ARCHRANK_ICON = `data:image/svg+xml;charset=utf-8,${encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 96 64\" width=\"96\" height=\"64\"><path d=\"M1 30 H7 M2 36 H9 M1 52 H6\" stroke=\"#ffe7b0\" stroke-width=\"1.6\" stroke-linecap=\"round\" opacity=\"0.7\"/><path d=\"M37 13 Q50 7 60 15\" fill=\"none\" stroke=\"#ffe7b0\" stroke-width=\"2\" stroke-linecap=\"round\" opacity=\"0.85\"/><path d=\"M39 18 Q49 13 56 18.5\" fill=\"none\" stroke=\"#ffe7b0\" stroke-width=\"1.5\" stroke-linecap=\"round\" opacity=\"0.55\"/><path d=\"M19.4 45 Q13.8 48.4 9.8 44.6\" fill=\"none\" stroke=\"#3a1a08\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M19.4 45 Q13.8 48.4 9.8 44.6\" fill=\"none\" stroke=\"#f1c597\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M12.2 46.4 L9.8 44.6\" stroke=\"#ffffff\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"8\" cy=\"43.4\" rx=\"3.7\" ry=\"2.3\" transform=\"rotate(-62 8 43.4)\" fill=\"#5a3416\" stroke=\"#2a1408\" stroke-width=\"1\"/><path d=\"M25.6 45 Q31.2 48.4 31.8 54\" fill=\"none\" stroke=\"#3a1a08\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M25.6 45 Q31.2 48.4 31.8 54\" fill=\"none\" stroke=\"#f1c597\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M31.6 51.8 L31.8 54.2\" stroke=\"#ffffff\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"33.6\" cy=\"55.8\" rx=\"3.9\" ry=\"2.3\" fill=\"#5a3416\" stroke=\"#2a1408\" stroke-width=\"1\"/><g transform=\"rotate(5 22 45)\"><path d=\"M15.6 39.5 Q22.4 41 29.6 39.5 L30.6 47.4 L24 47.6 L22.6 44.6 L21.2 47.6 L14.4 47.4 Z\" fill=\"#e0342b\" stroke=\"#3a1a08\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/><circle cx=\"18\" cy=\"42.6\" r=\"0.9\" fill=\"#fff\"/><circle cx=\"21.8\" cy=\"41.8\" r=\"0.9\" fill=\"#fff\"/><circle cx=\"26.4\" cy=\"42.8\" r=\"0.9\" fill=\"#fff\"/><circle cx=\"16.4\" cy=\"45.6\" r=\"0.9\" fill=\"#fff\"/><circle cx=\"28.6\" cy=\"45.6\" r=\"0.9\" fill=\"#fff\"/><circle cx=\"24.4\" cy=\"45.2\" r=\"0.8\" fill=\"#fff\"/><path d=\"M15.4 40 Q22.4 41.6 29.8 40\" fill=\"none\" stroke=\"#f6f0dc\" stroke-width=\"1.4\"/><path d=\"M16 29 L18.4 26.6 L20.4 29.2 Q22.6 30.2 24.8 29.2 L26.8 26.6 L29.6 29.2 Q32.6 34.4 30 40.2 Q22.4 41.8 15.6 40.2 Q14.2 34.4 16 29 Z\" fill=\"#f6f0dc\" stroke=\"#3a1a08\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><ellipse cx=\"27.6\" cy=\"35.4\" rx=\"1.7\" ry=\"1.3\" fill=\"#d9c27a\" opacity=\"0.8\"/><path d=\"M16.2 16.8 Q12.4 21.4 14.4 27 Q16.6 24.4 17.8 19.6 Z\" fill=\"#7a3e14\" stroke=\"#3a1a08\" stroke-width=\"1.1\" stroke-linejoin=\"round\"/><circle cx=\"23\" cy=\"19.4\" r=\"7\" fill=\"#f1c597\" stroke=\"#3a1a08\" stroke-width=\"1.7\"/><path d=\"M17.6 21 Q18.4 27.6 23.6 27.4 Q29.4 27.2 30 20.4 Q27.6 22.6 25 21.8 Q21 22.2 17.6 21 Z\" fill=\"#7a3e14\" stroke=\"#3a1a08\" stroke-width=\"1.1\" stroke-linejoin=\"round\"/><ellipse cx=\"26.6\" cy=\"23.6\" rx=\"2\" ry=\"1.6\" fill=\"#3a0a06\"/><rect x=\"26.1\" y=\"22.1\" width=\"1\" height=\"1.2\" fill=\"#fff\"/><circle cx=\"26.4\" cy=\"18.8\" r=\"1.1\" fill=\"#1a0a04\"/><path d=\"M24.2 16.4 L28.4 17.6\" stroke=\"#3a1a08\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><path d=\"M15.6 16.6 Q15.8 9 23 9.4 Q30.2 9.8 30.4 16 Z\" fill=\"#f6f0dc\" stroke=\"#3a1a08\" stroke-width=\"1.2\" stroke-linejoin=\"round\"/><path d=\"M18.6 12 L21 15.8 M21 10.4 L23.6 15.6 M16.8 14.2 L18.4 16.2\" stroke=\"#b8b0a0\" stroke-width=\"0.7\"/><path d=\"M22.8 9.5 Q29.8 9.9 30.4 16 L23.6 16 Z\" fill=\"#d23a2a\" stroke=\"#3a1a08\" stroke-width=\"1.2\" stroke-linejoin=\"round\"/><path d=\"M29.6 15.4 L36.4 16.2 Q36.6 18 34.4 18.2 L29.6 17.6 Z\" fill=\"#a82a20\" stroke=\"#3a1a08\" stroke-width=\"1.1\" stroke-linejoin=\"round\"/><path d=\"M32.6 33 L54 23.4\" stroke=\"#3a1a08\" stroke-width=\"6.6\" stroke-linecap=\"round\"/><path d=\"M32.6 33 L54 23.4\" stroke=\"#9a6233\" stroke-width=\"4\" stroke-linecap=\"round\"/><ellipse cx=\"55.4\" cy=\"22.8\" rx=\"5.6\" ry=\"4.3\" transform=\"rotate(-24 55.4 22.8)\" fill=\"#9a6233\" stroke=\"#3a1a08\" stroke-width=\"1.5\"/><path d=\"M52.6 21.4 L56.4 19.8\" stroke=\"#c88a50\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><path d=\"M16.6 30.4 Q22 36.6 32.6 33.4\" fill=\"none\" stroke=\"#3a1a08\" stroke-width=\"4.8\" stroke-linecap=\"round\"/><path d=\"M16.6 30.4 Q22 36.6 32.6 33.4\" fill=\"none\" stroke=\"#f1c597\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M28.4 29.6 Q32.4 31.4 36.2 31.6\" fill=\"none\" stroke=\"#3a1a08\" stroke-width=\"4.8\" stroke-linecap=\"round\"/><path d=\"M28.4 29.6 Q32.4 31.4 36.2 31.6\" fill=\"none\" stroke=\"#f1c597\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><circle cx=\"33.2\" cy=\"33\" r=\"2.7\" fill=\"#f1c597\" stroke=\"#3a1a08\" stroke-width=\"1.3\"/><circle cx=\"36.6\" cy=\"31.4\" r=\"2.7\" fill=\"#f1c597\" stroke=\"#3a1a08\" stroke-width=\"1.3\"/></g><path d=\"M58 16 L60.4 21.4 L66.2 20.6 L62 24.8 L64.4 30.2 L59.2 27.4 L54.4 30.6 L55.6 24.8 L51.2 21 L57 21.4 Z\" fill=\"#ffd23a\" stroke=\"#7a4a00\" stroke-width=\"1.1\" stroke-linejoin=\"round\"/><circle cx=\"58.4\" cy=\"23.6\" r=\"1.8\" fill=\"#fff6c8\"/><path d=\"M65.6 40.4 Q59.6 41.4 57 36.6 Q55.2 33.2 52.4 33.6\" fill=\"none\" stroke=\"#3a1208\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><path d=\"M65.6 40.4 Q59.6 41.4 57 36.6 Q55.2 33.2 52.4 33.6\" fill=\"none\" stroke=\"#d8402c\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M53.6 30.6 L48.8 32.8 L52.6 36.4 Q52.4 33.4 53.6 30.6 Z\" fill=\"#d8402c\" stroke=\"#3a1208\" stroke-width=\"1.1\" stroke-linejoin=\"round\"/><path d=\"M67.6 42.6 Q63.6 48.4 58.8 46.2\" fill=\"none\" stroke=\"#3a1208\" stroke-width=\"6.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M67.6 42.6 Q63.6 48.4 58.8 46.2\" fill=\"none\" stroke=\"#a92a1b\" stroke-width=\"4.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"57.4\" cy=\"45.2\" rx=\"3.2\" ry=\"2.2\" transform=\"rotate(-55 57.4 45.2)\" fill=\"#2a1008\" stroke=\"#3a1208\" stroke-width=\"0.9\"/><path d=\"M65.2 33.6 Q61.6 35.6 60 38.8\" fill=\"none\" stroke=\"#3a1208\" stroke-width=\"5.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M65.2 33.6 Q61.6 35.6 60 38.8\" fill=\"none\" stroke=\"#a92a1b\" stroke-width=\"3.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"70\" cy=\"36.4\" rx=\"7.4\" ry=\"8.6\" transform=\"rotate(24 70 36.4)\" fill=\"#d8402c\" stroke=\"#3a1208\" stroke-width=\"1.9\"/><ellipse cx=\"71.4\" cy=\"38\" rx=\"3.8\" ry=\"5\" transform=\"rotate(24 71.4 38)\" fill=\"#f08a5d\" opacity=\"0.75\"/><path d=\"M72.6 42.4 Q79.4 45.4 79.8 53.6\" fill=\"none\" stroke=\"#3a1208\" stroke-width=\"6.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M72.6 42.4 Q79.4 45.4 79.8 53.6\" fill=\"none\" stroke=\"#d8402c\" stroke-width=\"4.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"81.6\" cy=\"55.4\" rx=\"3.6\" ry=\"2.2\" fill=\"#2a1008\" stroke=\"#3a1208\" stroke-width=\"0.9\"/><path d=\"M61.6 15.6 Q57.4 12 58.4 5.6 Q61 10.4 65.2 12.6 Z\" fill=\"#f4d58a\" stroke=\"#3a1208\" stroke-width=\"1.3\" stroke-linejoin=\"round\"/><path d=\"M71.4 12.8 Q75 9.2 74.8 3.6 Q78.8 8.6 75.4 15 Z\" fill=\"#f4d58a\" stroke=\"#3a1208\" stroke-width=\"1.3\" stroke-linejoin=\"round\"/><path d=\"M75.6 19.6 L81 17.4 L76.6 23.4 Z\" fill=\"#d8402c\" stroke=\"#3a1208\" stroke-width=\"1.2\" stroke-linejoin=\"round\"/><ellipse cx=\"68\" cy=\"21\" rx=\"8.4\" ry=\"7.8\" fill=\"#d8402c\" stroke=\"#3a1208\" stroke-width=\"1.9\"/><ellipse cx=\"71.4\" cy=\"17.2\" rx=\"2.6\" ry=\"1.5\" fill=\"#f2785c\" opacity=\"0.7\"/><ellipse cx=\"63.4\" cy=\"20.6\" rx=\"2.9\" ry=\"3.4\" fill=\"#fff\" stroke=\"#3a1208\" stroke-width=\"1\"/><ellipse cx=\"69.2\" cy=\"20.4\" rx=\"2.8\" ry=\"3.3\" fill=\"#fff\" stroke=\"#3a1208\" stroke-width=\"1\"/><circle cx=\"62.3\" cy=\"21\" r=\"1.35\" fill=\"#1a0a04\"/><circle cx=\"68.1\" cy=\"20.8\" r=\"1.35\" fill=\"#1a0a04\"/><circle cx=\"61.9\" cy=\"20.5\" r=\"0.45\" fill=\"#fff\"/><circle cx=\"67.7\" cy=\"20.3\" r=\"0.45\" fill=\"#fff\"/><path d=\"M60.4 16.4 Q62.4 15.6 64.8 14.2 M67.4 14.2 Q69.6 15 71.6 16\" fill=\"none\" stroke=\"#3a1208\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><ellipse cx=\"64.4\" cy=\"26\" rx=\"2.4\" ry=\"1.9\" fill=\"#3a0a06\" stroke=\"#3a1208\" stroke-width=\"0.9\"/><path d=\"M62.9 24.6 L63.4 25.8 L63.9 24.6 M64.9 24.6 L65.4 25.8 L65.9 24.6\" fill=\"#fff\" stroke=\"#fff\" stroke-width=\"0.5\" stroke-linejoin=\"round\"/><path d=\"M74.6 31.8 Q79 32.6 80.6 28.4\" fill=\"none\" stroke=\"#3a1208\" stroke-width=\"5.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M74.6 31.8 Q79 32.6 80.6 28.4\" fill=\"none\" stroke=\"#d8402c\" stroke-width=\"3.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"81\" cy=\"27.6\" r=\"2.1\" fill=\"#d8402c\" stroke=\"#3a1208\" stroke-width=\"1\"/><path d=\"M80 8.6 Q82.4 12 80 14 Q77.6 12 80 8.6 Z\" fill=\"#7cd3ff\" stroke=\"#1f5f86\" stroke-width=\"0.9\"/><path d=\"M84.6 13.4 Q86.4 16 84.6 17.4 Q82.8 16 84.6 13.4 Z\" fill=\"#7cd3ff\" stroke=\"#1f5f86\" stroke-width=\"0.8\"/><path d=\"M86 32 H92 M88 38 H95 M86 44 H91\" stroke=\"#ffe7b0\" stroke-width=\"1.4\" stroke-linecap=\"round\" opacity=\"0.5\"/></svg>")}`;
	var HEIGHT = 40;
	function archRankIconHtml() {
		return `<img src="${ARCHRANK_ICON}" alt="" style="height: ${HEIGHT}px; width: ${HEIGHT * 1.5}px; margin: ${-27 / 2}px 0; flex: none;">`;
	}
	var STACK_LINES = 8;
	var MESSAGE_CHARS = 600;
	function clip(text, limit) {
		return text.length > limit ? `${text.slice(0, limit)}…` : text;
	}
	function shortenStackLine(line) {
		return line.replace(/[a-z][\w+.-]*:\/\/[^\s()]*?[?&]name=([^&\s():]+)[^\s():]*/gi, (_, name) => {
			try {
				return decodeURIComponent(name);
			} catch {
				return name;
			}
		}).replace(/[a-z][\w+.-]*:\/\/[^\s()]*\/([^/\s():?#]+)(?:[?#][^\s():]*)?/gi, "$1");
	}
	function describeError(error) {
		if (error === null || error === void 0 || error === "") return "";
		if (typeof error === "string") return error;
		const err = error;
		if (typeof err === "object" && typeof err.message === "string") {
			const name = typeof err.name === "string" && err.name ? err.name : "Error";
			const head = clip(`${name}: ${err.message}`.trim(), MESSAGE_CHARS);
			const message = err.message;
			return [head, ...String(err.stack ?? "").split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith(`${name}:`) && !message.includes(line)).slice(0, STACK_LINES).map((line) => `  ${shortenStackLine(line)}`)].join("\n");
		}
		try {
			return clip(JSON.stringify(error) ?? String(error), MESSAGE_CHARS);
		} catch {
			return String(error);
		}
	}
	function escapeAttr(value) {
		return String(value ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}
	function versionLine() {
		const script = typeof GM_info !== "undefined" ? GM_info.script : void 0;
		return `${script?.name || "HWHArchdemonExt"} ${script?.version || "?"} · HeroWarsHelper ${helperVersion}`;
	}
	function failureHtml(text, error) {
		const details = describeError(error);
		if (!details) return text;
		return `${text}<details style="margin-top: 10px;"><summary style="cursor: pointer;">${escapeAttr(I18N("NX_DETAILS"))}</summary><pre style="margin: 6px 0 0; padding: 6px 8px; max-height: 220px; overflow: auto; text-align: left; white-space: pre-wrap; word-break: break-word; font-size: 12px; line-height: 1.35; background: rgba(0, 0, 0, 0.3); border-radius: 4px; user-select: text; -webkit-user-select: text;">${escapeAttr(`${versionLine()}\n${details}`)}</pre></details>`;
	}
	var NAME = "([A-Za-z_$][\\w$]*)";
	var Q = `["']`;
	var KEYWORDS = new Set("function return this var if else for while null true false new typeof instanceof break continue switch case default throw try catch delete in void do let const".split(" "));
	function skipString(s, i) {
		const quote = s[i];
		for (i++; i < s.length; i++) if (s[i] === "\\") i++;
		else if (s[i] === quote) return i + 1;
		return i;
	}
	function shape(text) {
		let out = "";
		for (let i = 0; i < text.length;) {
			const c = text[i];
			if (c === "\"" || c === "'") {
				const end = skipString(text, i);
				out += text.slice(i, end);
				i = end;
			} else if (/[A-Za-z_$]/.test(c)) {
				let j = i;
				while (j < text.length && /[\w$]/.test(text[j])) j++;
				const word = text.slice(i, j);
				out += KEYWORDS.has(word) ? word : "I";
				i = j;
			} else {
				out += c;
				i++;
			}
		}
		return out;
	}
	function placed(view, key) {
		const index = view.entries.findIndex(([k]) => k === key);
		return {
			key,
			index: index < 0 ? null : index
		};
	}
	var isFunctionText = (text) => /^function\b/.test(text);
	var RULES = {
		staticInstanceOf: (view, { valueClass }) => valueClass ? view.staticInstanceOf(valueClass) : null,
		bodyShape: (view, { pattern }) => {
			if (!pattern) return null;
			const found = view.entries.map(([key, text], index) => ({
				key,
				index,
				text
			})).filter(({ text }) => isFunctionText(text) && pattern.test(shape(text)));
			return found.length === 1 ? {
				key: found[0].key,
				index: found[0].index
			} : null;
		},
		getter: (view, { getter }) => {
			const key = Object.entries(view.getters).find(([, name]) => name === getter)?.[0];
			return key ? placed(view, key) : null;
		},
		literalKey: (view, { key }) => {
			const index = view.entries.findIndex(([k]) => k === key);
			return key && index >= 0 ? {
				key,
				index
			} : null;
		},
		disposedAndDispatched: (view) => {
			const dispatched = new Set([...view.chain.join("\n").matchAll(new RegExp(`this\\.${NAME}\\.[\\w$]+\\(this\\)`, "g"))].map((m) => m[1]));
			const field = [...view.dispose.join("\n").matchAll(new RegExp(`this\\.${NAME}\\.[\\w$]+\\(\\)`, "g"))].map((m) => m[1]).find((f) => dispatched.has(f));
			return field ? placed(view, field) : null;
		},
		pushedArray: (view, { excludeGetter }) => {
			const excludedKey = Object.entries(view.getters).find(([, name]) => name === excludeGetter)?.[0];
			const excluded = [...(view.entries.find(([k]) => k === excludedKey)?.[1] ?? "").matchAll(new RegExp(`return this\\.${NAME}`, "g"))].pop()?.[1];
			const pushed = view.entries.map(([, text]) => new RegExp(`^function\\s*\\(\\s*(\\w+)\\s*\\)\\s*\\{\\s*this\\.${NAME}\\.push\\(\\1\\)\\s*;?\\s*\\}$`).exec(text)?.[2]).filter((name) => Boolean(name) && name !== excluded);
			return pushed.length === 1 ? placed(view, pushed[0]) : null;
		},
		sourceMatch: (view, { regex, group = 1 }) => {
			if (!regex) return null;
			for (const text of view.chain) {
				const m = regex.exec(text);
				if (m?.[group]) return placed(view, m[group]);
			}
			return null;
		}
	};
	var ENERGY_LINE = new RegExp(`${Q}E\\s*${Q}\\s*\\+\\s*this\\.${NAME}\\s*\\+\\s*${Q} ${Q}\\s*\\+\\s*this\\.${NAME}\\s*\\+\\s*${Q} add ${Q}\\s*\\+\\s*this\\.${NAME}`);
	var SEMANTICS = [
		{
			id: "DataStorage.battleConfigs",
			class: "game.data.storage.DataStorage",
			rule: "staticInstanceOf",
			args: { valueClass: "game.data.storage.battle.BattleConfigStorage" }
		},
		{
			id: "DataStorage.rules",
			class: "game.data.storage.DataStorage",
			rule: "staticInstanceOf",
			args: { valueClass: "RuleStorage" }
		},
		{
			id: "BattleConfigStorage.byKey",
			class: "game.data.storage.battle.BattleConfigStorage",
			rule: "bodyShape",
			args: { pattern: /^function\(I\)\{return this\.I\.I\[I\]\}$/ }
		},
		{
			id: "BattleInstantPlay.endSignal",
			class: "game.battle.controller.instant.BattleInstantPlay",
			rule: "disposedAndDispatched"
		},
		{
			id: "BattleInstantPlay.reseedSession",
			class: "game.battle.controller.instant.BattleInstantPlay",
			rule: "sourceMatch",
			args: { regex: new RegExp(`this\\.${NAME}=[\\w$]+\\.create\\([^;]*${Q}ultReseed${Q}`) }
		},
		{
			id: "BattleInstantPlay.directionFlag",
			class: "game.battle.controller.instant.BattleInstantPlay",
			rule: "sourceMatch",
			args: { regex: new RegExp(`this\\.${NAME}=0>a\\.direction`) }
		},
		{
			id: "MultiBattleResult.logs",
			class: "game.battle.controller.MultiBattleResult",
			rule: "pushedArray",
			args: { excludeGetter: "get_progress" }
		},
		{
			id: "MultiBattleResult.progress",
			class: "game.battle.controller.MultiBattleResult",
			rule: "getter",
			args: { getter: "get_progress" }
		},
		{
			id: "BattleLogEventHeroEnergy.hero",
			class: "battle.log.BattleLogEventHeroEnergy",
			rule: "sourceMatch",
			args: {
				regex: ENERGY_LINE,
				group: 1
			}
		},
		{
			id: "BattleLogEventHeroEnergy.energy",
			class: "battle.log.BattleLogEventHeroEnergy",
			rule: "sourceMatch",
			args: {
				regex: ENERGY_LINE,
				group: 2
			}
		},
		{
			id: "BattleLogEventHeroEnergy.delta",
			class: "battle.log.BattleLogEventHeroEnergy",
			rule: "sourceMatch",
			args: {
				regex: ENERGY_LINE,
				group: 3
			}
		},
		{
			id: "Timeline.stepCounter",
			class: "battle.timeline.Timeline",
			rule: "sourceMatch",
			args: { regex: new RegExp(`${Q}i${Q}\\s*\\+\\s*this\\.${NAME}\\s*\\+\\s*${Q} ${Q}\\s*\\+\\s*this\\.time`) }
		},
		{
			id: "MovementManager.update",
			class: "battle.logic.MovementManager",
			rule: "literalKey",
			args: { key: "update" }
		}
	];
	function semanticById(id) {
		const found = SEMANTICS.find((s) => s.id === id);
		if (!found) throw new Error(`Карта смыслов: нет смысла ${id}`);
		return found;
	}
	function resolveIn(view, id) {
		const s = semanticById(id);
		try {
			return RULES[s.rule](view, s.args ?? {});
		} catch {
			return null;
		}
	}
	function pageClasses() {
		const g = globalThis;
		return g.nxGame?.classes ?? (typeof g.selfGame === "object" ? g.selfGame : null) ?? null;
	}
	function classByPath(registry, ref) {
		if (!registry) return null;
		const exact = registry[ref];
		if (typeof exact === "function") return exact;
		const key = Object.keys(registry).find((k) => k.endsWith("." + ref));
		const value = key ? registry[key] : null;
		return typeof value === "function" ? value : null;
	}
	function liveView(cls, registry = pageClasses()) {
		const proto = cls.prototype ?? {};
		const entries = Object.keys(proto).map((key) => {
			const value = proto[key];
			return [key, typeof value === "function" ? String(value) : ""];
		});
		const chain = [];
		const dispose = [];
		for (let level = proto; level && level !== Object.prototype; level = Object.getPrototypeOf(level)) {
			const own = level;
			for (const key of Object.keys(own)) if (typeof own[key] === "function") chain.push(String(own[key]));
			const ctor = Object.prototype.hasOwnProperty.call(own, "constructor") ? own.constructor : level === proto ? cls : null;
			if (typeof ctor === "function" && ctor !== Object) chain.push(String(ctor));
			if (Object.prototype.hasOwnProperty.call(own, "dispose") && typeof own.dispose === "function") dispose.push(String(own.dispose));
		}
		const properties = proto.__properties__;
		return {
			entries,
			chain,
			dispose,
			getters: properties && typeof properties === "object" ? Object.fromEntries(Object.entries(properties).filter(([, v]) => typeof v === "string")) : {},
			staticInstanceOf(valueClass) {
				const Value = classByPath(registry, valueClass);
				if (!Value) return null;
				const fields = Object.keys(cls).filter((key) => typeof cls[key] === "object" && cls[key] !== null);
				const index = fields.findIndex((key) => cls[key] instanceof Value);
				return index < 0 ? null : {
					key: fields[index],
					index,
					note: `${fields.length} полей-объектов`
				};
			}
		};
	}
	var liveCache = new WeakMap();
	function liveKey(id, cls, registry = pageClasses()) {
		const target = cls ?? classByPath(registry, semanticById(id).class);
		if (!target) return null;
		let entry = liveCache.get(target);
		if (!entry) {
			entry = new Map();
			liveCache.set(target, entry);
		}
		if (!entry.has(id)) entry.set(id, resolveIn(liveView(target, registry), id)?.key ?? null);
		return entry.get(id) ?? null;
	}
	var CLASS_PATHS = {
		storage: "game.data.storage.DataStorage",
		configs: "game.data.storage.battle.BattleConfigStorage",
		presets: "game.battle.controller.thread.BattlePresets",
		play: "game.battle.controller.instant.BattleInstantPlay",
		multiPlay: "game.battle.controller.instant.MultiBattleInstantReplay",
		result: "game.battle.controller.MultiBattleResult",
		logEncoder: "battle.log.BattleLogEncoder",
		logReader: "battle.log.BattleLogReader",
		movement: "battle.logic.MovementManager",
		timeline: "battle.timeline.Timeline"
	};
	var REQUIRED = [
		"storage",
		"configs",
		"presets",
		"play",
		"result"
	];
	var HIDDEN_LOG_TIME = 168.8;
	var ULT_ENERGY = 1e3;
	function gameClass$1(path) {
		const value = (typeof selfGame !== "undefined" ? selfGame : null)?.[path];
		return typeof value === "function" ? value : null;
	}
	function missingBattleEngine() {
		return REQUIRED.filter((key) => !gameClass$1(CLASS_PATHS[key])).map((key) => CLASS_PATHS[key]);
	}
	function propertyMethod(cls, name) {
		const found = Object.entries(cls.prototype.__properties__ ?? {}).filter(([, value]) => value === name);
		const method = found[found.length - 1]?.[0];
		if (!method) throw new Error(`Расчёт боя: у класса нет свойства ${name}`);
		return method;
	}
	function protoMethod(cls, index) {
		const method = Object.keys(cls.prototype)[index];
		if (!method) throw new Error(`Расчёт боя: у класса нет метода №${index}`);
		return method;
	}
	var featureCache = new WeakMap();
	function cached$1(cls, name, find) {
		const entry = featureCache.get(cls) ?? {};
		if (!(name in entry)) {
			entry[name] = find();
			featureCache.set(cls, entry);
		}
		return entry[name];
	}
	function endSignalField(Play) {
		return cached$1(Play, "endSignal", () => {
			const field = liveKey("BattleInstantPlay.endSignal", Play);
			if (field) return field;
			console.warn("Расчёт боя: сигнал конца боя по виду не нашёлся, беру 9-й ключ прототипа");
			return protoMethod(Play, 9);
		});
	}
	function battleLogsField(Result) {
		return cached$1(Result, "logs", () => {
			const field = liveKey("MultiBattleResult.logs", Result);
			if (field) return field;
			console.warn("Расчёт боя: журналы боёв в итоге по виду не нашлись, беру 3-й ключ прототипа");
			return protoMethod(Result, 2);
		});
	}
	function energyEventFields(hero, energy) {
		return cached$1(energy, "energy", () => {
			const heroId = liveKey("BattleLogEventHeroEnergy.hero", energy);
			const energyField = liveKey("BattleLogEventHeroEnergy.energy", energy);
			const delta = liveKey("BattleLogEventHeroEnergy.delta", energy);
			if (heroId && energyField && delta) return {
				heroId,
				energy: energyField,
				delta
			};
			console.warn("Расчёт боя: поля события энергии по виду не нашлись, беру их по порядку прототипа");
			const firstHero = Object.keys(hero.prototype)[0];
			const [byOrderEnergy, byOrderDelta] = Object.keys(energy.prototype);
			return firstHero && byOrderEnergy && byOrderDelta ? {
				heroId: firstHero,
				energy: byOrderEnergy,
				delta: byOrderDelta
			} : null;
		});
	}
	function stepCounterField(Timeline) {
		return cached$1(Timeline, "steps", () => {
			const field = liveKey("Timeline.stepCounter", Timeline);
			if (field) return field;
			console.warn("Расчёт боя: счётчик шагов Timeline по виду не нашёлся, беру 2-й ключ прототипа");
			return Object.keys(Timeline.prototype)[1];
		});
	}
	function call(target, method, ...args) {
		const fn = target?.[method];
		if (typeof fn !== "function") throw new Error(`Расчёт боя: нет метода ${method}`);
		return fn.apply(target, args);
	}
	function battleConfigGetter(battleType) {
		if (!battleType) return null;
		switch (battleType) {
			case "titan_pvp": return "get_titanPvp";
			case "titan_pvp_manual":
			case "titan_clan_pvp":
			case "clan_pvp_titan":
			case "clan_global_pvp_titan":
			case "brawl_titan":
			case "challenge_titan":
			case "titan_mission":
			case "epic_brawl_titan": return "get_titanPvpManual";
			case "clan_raid":
			case "adventure":
			case "clan_global_pvp":
			case "epic_brawl":
			case "clan_pvp": return "get_clanPvp";
			case "dungeon_titan":
			case "titan_tower": return "get_titan";
			case "tower":
			case "clan_dungeon": return "get_tower";
			case "pve":
			case "mission": return "get_pve";
			case "mission_boss": return "get_missionBoss";
			case "challenge":
			case "pvp_manual": return "get_pvpManual";
			case "grand":
			case "arena":
			case "pvp":
			case "clan_domination": return "get_pvp";
			case "core": return "get_core";
			default:
				if (battleType.includes("invasion")) return battleType.includes("titan") ? "get_invasionTitan" : "get_invasion";
				if (battleType.includes("boss")) return "get_boss";
				if (battleType.includes("titan_arena")) return "get_titanPvpManual";
				return "get_clanPvp";
		}
	}
	var capture = null;
	var stepField = null;
	var hookState = "none";
	var HOOK_MARK = "__nxStepCapture";
	function installStepHook() {
		if (hookState !== "none") return hookState === "installed";
		hookState = "unavailable";
		const Movement = gameClass$1(CLASS_PATHS.movement);
		const Timeline = gameClass$1(CLASS_PATHS.timeline);
		const field = Timeline ? stepCounterField(Timeline) : void 0;
		const original = Movement?.prototype.update;
		if (!Movement || !field || typeof original !== "function" || original.length !== 1) {
			console.warn("Расчёт боя: карту шагов снять не на чем — нет MovementManager.update или поля счётчика Timeline, шаг будет 0");
			return false;
		}
		stepField = field;
		if (!original[HOOK_MARK]) {
			const wrapped = function(timeline) {
				const result = original.call(this, timeline);
				if (capture && timeline && typeof timeline === "object" && stepField) capture.push({
					time: Number(timeline.time),
					step: Number(timeline[stepField])
				});
				return result;
			};
			Object.defineProperty(wrapped, HOOK_MARK, { value: true });
			Movement.prototype.update = wrapped;
		}
		hookState = "installed";
		return true;
	}
	function validSteps(points) {
		if (!points || points.length < 3) return null;
		if (!points.every((p) => Number.isFinite(p.time) && p.time >= 0 && Number.isInteger(p.step) && p.step >= 0)) return null;
		let rising = 0;
		for (let i = 1; i < points.length; i++) if (points[i].step >= points[i - 1].step) rising++;
		if (rising / (points.length - 1) < .98) return null;
		if (new Set(points.map((p) => p.step)).size < 3) return null;
		const byTime = new Map();
		for (const p of points) byTime.set(p.time, p.step);
		return [...byTime].map(([time, step]) => ({
			time,
			step
		})).sort((a, b) => a.time - b.time);
	}
	function stepIndexAt(steps, time) {
		if (!steps?.length) return 0;
		let lo = 0;
		let hi = steps.length - 1;
		let found = 0;
		while (lo <= hi) {
			const mid = lo + hi >> 1;
			if (steps[mid].time <= time) {
				found = mid;
				lo = mid + 1;
			} else hi = mid - 1;
		}
		return steps[found].step + 1;
	}
	var energyInfo;
	function energyEventInfo() {
		if (energyInfo !== void 0) return energyInfo;
		const classes = typeof selfGame !== "undefined" ? selfGame : null;
		if (!classes) return null;
		const find = (name) => {
			const key = Object.keys(classes).find((k) => k === name || k.endsWith("." + name));
			return key ? gameClass$1(key) : null;
		};
		const hero = find("BattleLogEventHero");
		const energy = find("BattleLogEventHeroEnergy");
		const fields = hero && energy ? energyEventFields(hero, energy) : null;
		energyInfo = energy && fields ? {
			proto: energy.prototype,
			...fields
		} : null;
		return energyInfo;
	}
	function firstUltTimeOf(log) {
		const info = energyEventInfo();
		if (!info) return null;
		for (const event of log) {
			if (Object.getPrototypeOf(event) !== info.proto || !(Number(event[info.heroId]) > 0)) continue;
			const energy = Number(event[info.energy]);
			if (energy < ULT_ENERGY && energy + Number(event[info.delta]) >= ULT_ENERGY) return Number(event.time);
		}
		return null;
	}
	function readLog(results, timeLimit) {
		const Encoder = gameClass$1(CLASS_PATHS.logEncoder);
		const Reader = gameClass$1(CLASS_PATHS.logReader);
		const Result = gameClass$1(CLASS_PATHS.result);
		const first = Result ? (results?.[battleLogsField(Result)])?.[0] : void 0;
		if (!Encoder || !Reader || first === void 0 || typeof Encoder.read !== "function") return {
			battleTime: NaN,
			firstUltTime: null,
			times: null
		};
		const log = Encoder.read(new Reader(first));
		let battleTime = 0;
		for (const event of log) {
			const time = Number(event.time);
			if (time < timeLimit && time !== HIDDEN_LOG_TIME && time > battleTime) battleTime = time;
		}
		let firstUltTime = null;
		try {
			firstUltTime = firstUltTimeOf(log);
		} catch (e) {
			console.warn("Расчёт боя: первый готовый ульт найти не удалось", e);
		}
		const times = [...new Set(log.map((event) => Number(event.time)).filter((time) => Number.isFinite(time)))];
		return {
			battleTime,
			firstUltTime,
			times
		};
	}
	function disposeLater(play) {
		const channel = new MessageChannel();
		channel.port1.onmessage = () => {
			channel.port1.close();
			try {
				if (typeof play.dispose === "function") play.dispose.call(play);
			} catch (e) {
				console.error(e);
			}
		};
		channel.port2.postMessage(0);
	}
	var plain = (value) => value == null ? value : JSON.parse(JSON.stringify(value));
	function gameCalc(source, { log = false, steps = false } = {}) {
		const battle = structuredClone(source);
		const missing = missingBattleEngine();
		if (missing.length) return Promise.reject(new Error(`Расчёт боя: нет классов игры ${missing.join(", ")}`));
		const Storage = gameClass$1(CLASS_PATHS.storage);
		const Configs = gameClass$1(CLASS_PATHS.configs);
		const Presets = gameClass$1(CLASS_PATHS.presets);
		const Play = gameClass$1(CLASS_PATHS.play);
		const Result = gameClass$1(CLASS_PATHS.result);
		const getter = battleConfigGetter(battle.effects?.battleConfig ?? battle.type);
		const storage = Object.values(Storage).find((value) => value instanceof Configs);
		if (!getter || !storage) return Promise.reject(new Error(`Расчёт боя: нет настроек боя ${getter ?? battle.type}`));
		const config = call(storage, propertyMethod(Configs, getter));
		const presets = new Presets(battle.progress, false, true, config, false);
		const Multi = (battle.progress?.length ?? 0) > 1 ? gameClass$1(CLASS_PATHS.multiPlay) : null;
		const play = Multi ? new Multi(battle, presets) : new Play(battle, presets);
		const capturing = steps && installStepHook();
		const points = [];
		return new Promise((resolve, reject) => {
			let settled = false;
			const finish = () => {
				if (capture === points) capture = null;
				if (!settled) disposeLater(play);
				settled = true;
			};
			try {
				const signal = play[endSignalField(Play)];
				if (typeof signal?.add !== "function") throw new Error("Расчёт боя: нет сигнала конца боя");
				signal.add.call(signal, (instance) => {
					try {
						const results = call(instance, propertyMethod(Play, "get_result"));
						const timeLimit = Number(call(presets, propertyMethod(Presets, "get_timeLimit")));
						const parsed = log ? readLog(results, timeLimit) : {
							battleTime: NaN,
							firstUltTime: null,
							times: null
						};
						const map = capturing ? validSteps(points) : null;
						const lastStep = points.length ? points[points.length - 1].time : NaN;
						resolve({
							result: plain(call(results, propertyMethod(Result, "get_result"))),
							progress: plain(call(results, propertyMethod(Result, "get_progress"))),
							battleTime: Number.isFinite(parsed.battleTime) ? parsed.battleTime : lastStep,
							firstUltTime: parsed.firstUltTime,
							steps: map,
							logTimes: parsed.times
						});
					} catch (e) {
						reject(e);
					} finally {
						finish();
					}
				});
				if (capturing) capture = points;
				play.start.call(play);
			} catch (e) {
				finish();
				reject(e);
			}
		});
	}
	var battleCalc = { run: gameCalc };
	function calcBattle(battle, options) {
		return battleCalc.run(battle, options);
	}
	function withInput(battle, input) {
		const copy = structuredClone(battle);
		copy.progress = [{ attackers: { input: [...input] } }];
		return copy;
	}
	function rankStep(fragments) {
		if (fragments >= 7) return 7;
		if (fragments >= 3) return 3;
		return 1;
	}
	function rankToFragments(rank) {
		if (rank >= 7) return 7;
		if (rank >= 3) return 3;
		if (rank >= 1) return 1;
		return 0;
	}
	function normalizePetId(raw) {
		const value = String(raw ?? "").trim();
		if (value === "" || value === "-") return 0;
		if (!/^\d+$/.test(value)) return -1;
		let id = Number(value);
		if (id < 100) id = 6e3 + id;
		return getPetLib()[id] ? id : -1;
	}
	function minCoinsForPercent(percent) {
		const target = Number(percent);
		if (!Number.isFinite(target) || target <= 0) return 0;
		let low = 0;
		let high = 1e6;
		while (low < high) {
			const middle = Math.floor((low + high) / 2);
			if (coinsToPercent(middle) >= target) high = middle;
			else low = middle + 1;
		}
		return low;
	}
	function parseMinCoins(raw) {
		const value = String(raw ?? "").replace(/\s+/g, "");
		if (value === "") return { value: null };
		if (!/^\d+$/.test(value)) return null;
		return { value: Number(value) };
	}
	function coinsToPercent(coins) {
		let multiplier = .3;
		try {
			const talisman = allTalismans().find((e) => Number(e.id) === NX_WEALTH_TALISMAN_ID);
			multiplier = Number(talisman?.effectConfig?.attackBonusMultiplier ?? multiplier);
		} catch (e) {
			console.error(e);
		}
		return Math.floor(Number(coins) * multiplier);
	}
	function parseArchdemonNewTeam(raw) {
		const petLib = getPetLib();
		const eventHeroes = getEventHeroIds();
		const blocks = String(raw ?? "").split(",").map((e) => e.trim()).filter((e) => e !== "");
		if (blocks.length < 1 || blocks.length > NX_TEAM_SIZE) return {
			kind: "error",
			error: I18N("NX_ERR_BLOCKS")
		};
		const heroes = [];
		const targets = {};
		const favor = {};
		const favorPets = [];
		for (const block of blocks) {
			const parts = block.split("/").map((e) => e.trim());
			if (parts.length !== 3) return {
				kind: "error",
				error: I18N("NX_ERR_BLOCK_FORMAT", { block })
			};
			const heroId = Number(parts[0]);
			if (!Number.isInteger(heroId) || heroId <= 0) return {
				kind: "error",
				error: I18N("NX_ERR_BLOCK_FORMAT", { block })
			};
			if (heroes.includes(heroId)) return {
				kind: "error",
				error: I18N("NX_ERR_HERO_DUP", { hero: unitName(heroId) })
			};
			if (eventHeroes.length > 0 && !eventHeroes.includes(heroId)) return {
				kind: "error",
				error: I18N("NX_ERR_HERO", { hero: unitName(heroId) })
			};
			const rank = Number(parts[1]);
			if (!Number.isInteger(rank) || rank < 1 || rank > 7) return {
				kind: "error",
				error: I18N("NX_ERR_RANK", { block })
			};
			const petId = normalizePetId(parts[2]);
			if (petId === -1) return {
				kind: "error",
				error: I18N("NX_ERR_PET", { block })
			};
			if (petId > 0) {
				if (favorPets.includes(petId)) return {
					kind: "error",
					error: I18N("NX_ERR_PET_DUP", { pet: unitName(petId) })
				};
				if (!(petLib[petId]?.favorHeroes ?? []).map(Number).includes(heroId)) return {
					kind: "error",
					error: I18N("NX_ERR_FAVOR", {
						pet: unitName(petId),
						hero: unitName(heroId)
					})
				};
				favorPets.push(petId);
				favor[heroId] = petId;
			}
			heroes.push(heroId);
			targets[heroId] = rankToFragments(rank);
		}
		return {
			kind: "team",
			heroes,
			targets,
			favor,
			favorPets
		};
	}
	function parseRankedIdList(raw) {
		const parts = String(raw ?? "").split(",").map((e) => e.trim()).filter((e) => e !== "");
		if (parts.length === 0) return null;
		const list = [];
		for (const part of parts) {
			const [idPart, rankPart] = part.split("/").map((e) => e.trim());
			const id = Number(idPart);
			const rank = rankPart === void 0 ? 1 : Number(rankPart);
			if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(rank) || rank < 1 || rank > 7) return null;
			if (!list.some((e) => e.id === id)) list.push({
				id,
				rank: rankToFragments(rank)
			});
		}
		return list;
	}
	function parseIdList(raw) {
		const ids = String(raw ?? "").split(/[,\s]+/).map((e) => e.trim()).filter((e) => e !== "").map(Number);
		if (ids.length === 0) return null;
		if (ids.some((e) => !Number.isInteger(e) || e <= 0)) return null;
		return [...new Set(ids)];
	}
	function startActive(setup) {
		return Number(setup.startBuy ?? 0) > 0 || setup.autoStart === true;
	}
	var NX_AUTO_START_STEP = 5;
	function autoStartBuy(chapterNumber, starting, weak) {
		return Math.max(0, (chapterNumber >= 5 ? NX_TEAM_SIZE : chapterNumber === 4 ? 3 : 0) - starting) + Math.floor(Math.max(0, weak) / NX_AUTO_START_STEP);
	}
	function teamSlots(setup) {
		if (startActive(setup)) return NX_TEAM_SIZE;
		const extra = (setup.carryExtraHeroes ?? []).length > 0 ? 1 : 0;
		const base = (setup.carryHeroes ?? []).length + extra;
		return base ? Math.min(NX_TEAM_SIZE, base + Math.max(0, Number(setup.buySlots ?? 0))) : 0;
	}
	function handHeroes(fragments) {
		return Object.entries(fragments).filter(([id, count]) => Number(id) > 0 && Number(id) < NX_PET_ID_THRESHOLD && Number(count) > 0).map(([id]) => Number(id));
	}
	function startTeam(carry, fragments, size = NX_TEAM_SIZE) {
		const hand = handHeroes(fragments).sort((a, b) => Number(fragments[b] ?? 0) - Number(fragments[a] ?? 0));
		const first = carry.filter((id) => hand.includes(id));
		return [...first, ...hand.filter((id) => !first.includes(id))].slice(0, size);
	}
	function battleTeam(setup, fragments) {
		if (!teamSlots(setup)) return [];
		const hand = handHeroes(fragments);
		const extra = (setup.carryExtraHeroes ?? []).find((id) => hand.includes(id));
		const carry = [...setup.carryHeroes ?? [], ...extra !== void 0 ? [extra] : []];
		const bodies = new Set(keptBodies(setup, fragments));
		return startTeam(carry, Object.fromEntries(Object.entries(fragments).filter(([id]) => fixedHero(setup, Number(id)) || bodies.has(Number(id)))), NX_TEAM_SIZE);
	}
	function fixedHero(setup, id) {
		return Number(setup.targets?.[id] ?? 0) > 0 || (setup.carryHeroes ?? []).includes(id) || (setup.carryExtraHeroes ?? []).includes(id) || (setup.sacrificeHeroes ?? []).includes(id);
	}
	function startGoal(setup, fragments) {
		if (!startActive(setup)) return 0;
		const hand = handHeroes(fragments);
		const carryMissing = (setup.carryHeroes ?? []).filter((id) => !hand.includes(id)).length;
		return Math.min(NX_TEAM_SIZE, hand.length + carryMissing + Number(setup.startBuy));
	}
	function roleTier(id) {
		const roles = heroRoles(id);
		for (const [at, role] of NX_SACRIFICE_ROLES.entries()) {
			if (roles[0] === role) return at * 2;
			if (roles.includes(role)) return at * 2 + 1;
		}
		return NX_SACRIFICE_ROLES.length * 2;
	}
	function heroStrength(id) {
		return roleTier(id);
	}
	function weakestBody(bodies, hand, fragments) {
		const mainRole = (id) => heroRoles(id)[0] ?? "";
		const twin = (id) => {
			const role = mainRole(id);
			return role !== "" && hand.some((other) => other !== id && mainRole(other) === role);
		};
		let worst = 0;
		for (const id of bodies) {
			if (!worst) {
				worst = id;
				continue;
			}
			const [a, b] = [twin(id), twin(worst)];
			if (a !== b) {
				if (a) worst = id;
				continue;
			}
			const [ta, tb] = [roleTier(id), roleTier(worst)];
			if (ta !== tb) {
				if (ta < tb) worst = id;
				continue;
			}
			if (Number(fragments[id] ?? 0) < Number(fragments[worst] ?? 0)) worst = id;
		}
		return worst;
	}
	function keptBodies(setup, fragments) {
		const slots = teamSlots(setup);
		if (!slots) return [];
		const hand = handHeroes(fragments);
		const fixed = hand.filter((id) => fixedHero(setup, id));
		let bodies = hand.filter((id) => !fixedHero(setup, id));
		const free = Math.max(0, Math.min(slots, NX_TEAM_SIZE) - fixed.length);
		while (bodies.length > free) {
			const worst = weakestBody(bodies, [...fixed, ...bodies], fragments);
			bodies = bodies.filter((id) => id !== worst);
		}
		return bodies;
	}
	function carryPackReady(setup, fragments) {
		const mainReady = setup.carryHeroes.every((id) => Number(fragments[id] ?? 0) > 0);
		const extras = setup.carryExtraHeroes ?? [];
		return mainReady && (extras.length === 0 || carryExtraOwned(setup, fragments));
	}
	function carryExtraOwned(setup, fragments) {
		return (setup.carryExtraHeroes ?? []).some((id) => Number(fragments[id] ?? 0) > 0);
	}
	function carryNeedFor(setup, fragments, heroId) {
		const have = Number(fragments[heroId] ?? 0);
		if (setup.carryHeroes.includes(heroId)) return Math.max(0, 1 - have);
		const extras = setup.carryExtraHeroes ?? [];
		if (extras.length > 0 && extras.includes(heroId) && !carryExtraOwned(setup, fragments)) return Math.max(0, 1 - have);
		return 0;
	}
	function carryRankNeedFor(setup, fragments, heroId) {
		if (!setup.carryHeroes.includes(heroId)) return 0;
		return Math.max(0, Number(setup.carryTargets?.[heroId] ?? 1) - Number(fragments[heroId] ?? 0));
	}
	function sacrificeOwned(setup, fragments) {
		return (setup.sacrificeHeroes ?? []).some((id) => Number(fragments[id] ?? 0) > 0);
	}
	function sacrificeNeeded(setup, fragments) {
		const candidates = setup.sacrificeHeroes ?? [];
		return candidates.length > 0 && !candidates.some((id) => setup.carryHeroes.includes(id)) && !sacrificeOwned(setup, fragments);
	}
	function pickSacrificeHero(setup, fragments) {
		return sacrificeQueue(setup, fragments)[0] ?? 0;
	}
	function sacrificeQueue(setup, fragments) {
		const listed = listedSacrificeHeroes(setup, fragments);
		if (!teamSlots(setup)) return listed;
		const hand = handHeroes(fragments);
		const bodies = keptBodies(setup, fragments).filter((id) => !listed.includes(id));
		const rest = hand.filter((id) => !listed.includes(id) && !bodies.includes(id));
		return [
			...listed,
			...weakestFirst(bodies, hand, fragments),
			...weakestFirst(rest, hand, fragments)
		];
	}
	function weakestFirst(ids, hand, fragments) {
		const order = [];
		let left = [...ids];
		while (left.length) {
			const worst = weakestBody(left, hand, fragments);
			if (!worst) break;
			order.push(worst);
			left = left.filter((id) => id !== worst);
		}
		return order;
	}
	function listedSacrificeHeroes(setup, fragments) {
		const tier = (id) => {
			const roles = heroRoles(id);
			for (const [at, role] of NX_SACRIFICE_ROLES.entries()) {
				if (roles[0] === role) return at * 2;
				if (roles.includes(role)) return at * 2 + 1;
			}
			return NX_SACRIFICE_ROLES.length * 2;
		};
		const have = (id) => Number(fragments[id] ?? 0);
		return (setup.sacrificeHeroes ?? []).filter((id, index, all) => have(id) > 0 && all.indexOf(id) === index).sort((a, b) => tier(a) - tier(b) || have(a) - have(b));
	}
	function collectedState(setup, fragments) {
		const heroesLeft = setup.heroes.filter((heroId) => Number(fragments[heroId] ?? 0) < setup.targets[heroId]);
		const petsLeft = setup.petsToCollect.filter((petId) => Number(fragments[petId] ?? 0) <= 0);
		return {
			heroesLeft,
			petsLeft,
			done: heroesLeft.length === 0 && petsLeft.length === 0
		};
	}
	function fullPricePetsAllowed(setup, fragments) {
		let short = 0;
		for (const heroId of setup.heroes) short += Math.max(0, Number(setup.targets[heroId] ?? 0) - Number(fragments[heroId] ?? 0));
		const petsLeft = setup.petsToCollect.filter((petId) => Number(fragments[petId] ?? 0) <= 0).length;
		return short <= 1 && petsLeft <= 1;
	}
	function checkArchdemonNewConditions(setup, coins, fragments) {
		const state = collectedState(setup, fragments);
		if (!state.done) {
			const list = [...state.heroesLeft, ...state.petsLeft].map(unitName).join(", ");
			return {
				kind: "retry",
				reason: I18N("NX_REASON_NOT_COLLECTED", { list }),
				missing: list
			};
		}
		const percent = coinsToPercent(coins);
		if (setup.talismanId === NX_WEALTH_TALISMAN_ID && setup.minCoins != null && coins < setup.minCoins) return {
			kind: "retry",
			reason: I18N("NX_REASON_MIN_COINS", {
				coins,
				percent,
				min: setup.minCoins
			})
		};
		return {
			kind: "ready",
			coins,
			percent
		};
	}
	function applyReward(fragments, reward) {
		if (!reward) return;
		for (const key of ["invasionFragmentHero", "invasionFragmentPet"]) for (const [id, amount] of Object.entries(reward[key] ?? {})) fragments[Number(id)] = Number(fragments[Number(id)] ?? 0) + Number(amount);
	}
	function keepAmountFor(setup, fragmentId, keepCarry) {
		if (keepCarry) {
			if (setup.carryHeroes.includes(fragmentId)) return Infinity;
			if ((setup.carryExtraHeroes ?? []).includes(fragmentId)) return Infinity;
			if ((setup.sacrificeHeroes ?? []).includes(fragmentId)) return Infinity;
		}
		if (setup.targets[fragmentId]) return setup.targets[fragmentId];
		return 0;
	}
	function spendTarget(setup) {
		if (setup.keepExtraCoins !== false) return null;
		const preset = Number(setup.presetPercent ?? 0);
		const min = Number(setup.minCoins ?? 0);
		const percent = preset > 0 ? preset : min > 0 ? coinsToPercent(min) : 0;
		if (percent <= 0) return null;
		return {
			from: Math.max(minCoinsForPercent(percent), min),
			to: minCoinsForPercent(percent + 1) - 1,
			percent
		};
	}
	function coinTarget(setup) {
		if (setup.talismanId !== NX_WEALTH_TALISMAN_ID) return null;
		const spend = spendTarget(setup);
		if (spend) return spend;
		const min = Number(setup.minCoins ?? 0);
		return min > 0 ? {
			from: min,
			to: null,
			percent: coinsToPercent(min)
		} : null;
	}
	function rankFloor(have) {
		return have >= 7 ? 7 : have >= 3 ? 3 : have >= 1 ? 1 : 0;
	}
	function startNeed(setup, heroId) {
		const team = Number(setup.targets[heroId] ?? 0);
		const carry = setup.carryHeroes.includes(heroId) || (setup.carryExtraHeroes ?? []).includes(heroId) ? Number(setup.carryTargets?.[heroId] ?? 1) : 0;
		const sacrifice = (setup.sacrificeHeroes ?? []).includes(heroId) ? 1 : 0;
		return Math.max(team, carry, sacrifice);
	}
	function startSales(setup, fragments) {
		const sales = [];
		for (const [id, count] of Object.entries(fragments)) {
			const heroId = Number(id);
			const have = Number(count);
			if (!(have > 0) || heroId >= NX_PET_ID_THRESHOLD) continue;
			const need = Math.max(startNeed(setup, heroId), teamSlots(setup) > 0 ? 1 : 0);
			const keep = need > 0 ? setup.sellParts === true ? need : Math.max(need, rankFloor(have)) : 0;
			if (have > keep) sales.push([heroId, have - keep]);
		}
		return sales;
	}
	function extraParts(setup, fragments, final = false, keep = []) {
		const bodies = final ? [] : keptBodies(setup, fragments);
		const sales = [];
		for (const heroId of handHeroes(fragments)) {
			if (keep.includes(heroId)) continue;
			const need = final ? Number(setup.targets[heroId] ?? 0) : Math.max(startNeed(setup, heroId), bodies.includes(heroId) ? 1 : 0);
			const have = Number(fragments[heroId] ?? 0);
			if (need > 0 && have > need) sales.push([heroId, have - need]);
		}
		return sales;
	}
	function rewardUnits(reward) {
		const out = {};
		applyReward(out, reward);
		return out;
	}
	function progressPlan(setup) {
		const fighters = teamSlots(setup) ? NX_TEAM_SIZE : 0;
		const seen = new Set();
		const take = (ids, need, fresh = false) => {
			const units = [];
			const own = new Set();
			for (const id of (ids ?? []).map(Number)) {
				if (!(id > 0) || own.has(id) || !fresh && seen.has(id)) continue;
				own.add(id);
				seen.add(id);
				units.push({
					id,
					need: Math.max(1, Number(need(id)) || 1)
				});
			}
			return units;
		};
		return [
			{
				kind: "team",
				units: take(setup.heroes, (id) => setup.targets?.[id])
			},
			{
				kind: "carry",
				units: take([...setup.carryHeroes ?? [], ...setup.carryExtraHeroes ?? []], (id) => setup.carryTargets?.[id], true),
				...fighters ? { fighters } : {}
			},
			{
				kind: "sacrifice",
				units: take(setup.sacrificeHeroes, () => 1)
			},
			{
				kind: "pets",
				units: take(setup.petsToCollect, () => 1)
			}
		].filter((group) => group.units.length > 0 || Boolean(group.fighters));
	}
	function extraPets(groups, owned) {
		const planned = new Set(groups.flatMap((group) => group.units.map((unit) => unit.id)));
		return Object.entries(owned).map(([id, count]) => ({
			id: Number(id),
			count: Number(count)
		})).filter((unit) => unit.id >= NX_PET_ID_THRESHOLD && unit.count > 0 && !planned.has(unit.id));
	}
	function extraHeroes(groups, owned) {
		if (!groups.some((group) => Boolean(group.fighters))) return [];
		const planned = new Set(groups.flatMap((group) => group.units.map((unit) => unit.id)));
		return Object.entries(owned).map(([id, count]) => ({
			id: Number(id),
			count: Number(count)
		})).filter((unit) => unit.id > 0 && unit.id < NX_PET_ID_THRESHOLD && unit.count > 0 && !planned.has(unit.id));
	}
	function pinnedFragments(slots, pinned) {
		const out = {};
		for (const slot of slots) if (pinned.has(slot.id)) applyReward(out, slot.reward);
		delete out[-1];
		return out;
	}
	function startingHeroes(chapterId) {
		return Object.entries(chapterById(chapterId)?.initialUnitFragments ?? {}).filter(([, fragments]) => Number(fragments) > 0).map(([id]) => Number(id));
	}
	function pointOneHeroes(chapterId) {
		const chapter = chapterById(chapterId);
		const shopId = stallShopId();
		const shop = shopId === false ? void 0 : shopById(shopId);
		if (!chapter?.initialUnitFragments && !shop?.slots) return null;
		const heroes = new Set(startingHeroes(chapterId));
		for (const template of Object.values(shop?.slots ?? {}).flat()) {
			if (Number(template.level) !== 0) continue;
			for (const id of Object.keys(template.reward?.invasionFragmentHero ?? {})) if (Number(id) > 0) heroes.add(Number(id));
		}
		return heroes;
	}
	function carryUnavailable(chapterId, carryHeroes, carryExtraHeroes = []) {
		const heroes = pointOneHeroes(chapterId);
		if (!heroes) return [];
		const main = carryHeroes.filter((id) => !heroes.has(id));
		const extras = carryExtraHeroes.length > 0 && !carryExtraHeroes.some((id) => heroes.has(id)) ? carryExtraHeroes : [];
		return [...main, ...extras];
	}
	function carryPointOneWarning(setup) {
		const missing = carryUnavailable(setup.chapterId, setup.carryHeroes, setup.carryExtraHeroes ?? []);
		if (missing.length === 0) return null;
		return I18N(missing.length === 1 ? "NX_WARN_CARRY_POINT1" : "NX_WARN_CARRY_POINT1_MANY", { list: missing.map(unitName).join(", ") });
	}
	var ENTRY_TEXT = {
		"обновления лавки": () => I18N("NX_BOOK_REFRESHES"),
		"трата лишних монет": () => I18N("NX_BOOK_SPARE_COINS"),
		"основной пак": () => I18N("NX_BOOK_MAIN_PACK"),
		продажи: () => I18N("NX_BOOK_SALES"),
		"продажа лишних частей": () => I18N("NX_BOOK_SALE_PARTS"),
		"продажа питомцев": () => I18N("NX_BOOK_SALE_PETS"),
		проходные: () => I18N("NX_BOOK_CARRY"),
		"проходные до ранга": () => I18N("NX_BOOK_CARRY_RANK"),
		"герой для слива": () => I18N("NX_BOOK_SACRIFICE"),
		перепродажа: () => I18N("NX_BOOK_RESALE"),
		"неизвестные карты": () => I18N("NX_BOOK_UNKNOWN"),
		"питомцы со скидкой": () => I18N("NX_BOOK_PETS_DISCOUNT"),
		"любой герой": () => I18N("NX_BOOK_ANY_HERO"),
		возвышение: () => I18N("NX_BOOK_ASCEND"),
		старт: () => I18N("NX_BOOK_START_HEROES"),
		"основной пак по ходу": () => I18N("NX_BOOK_MAIN_ALONG")
	};
	function ledgerEntryText(category) {
		return ENTRY_TEXT[category]?.() ?? category;
	}
	var Ledger = class {
		startCoins = 0;
		entries = {};
		reset(startCoins) {
			this.startCoins = Number(startCoins) || 0;
			for (const key of Object.keys(this.entries)) delete this.entries[key];
		}
		add(category, delta) {
			const value = Number(delta) || 0;
			if (value === 0) return;
			this.entries[category] = (this.entries[category] ?? 0) + value;
		}
		summary(finalCoins) {
			const entries = Object.entries(this.entries).sort((a, b) => a[1] - b[1]);
			const mine = entries.reduce((sum, e) => sum + e[1], 0);
			return {
				entries,
				mine,
				fromPoints: Number(finalCoins) - this.startCoins - mine,
				start: this.startCoins,
				final: Number(finalCoins)
			};
		}
	};
	function emblemDrops(emblem) {
		return (emblem.weight == null ? 100 : Number(emblem.weight)) > 0;
	}
	function offeredTalismans(answer) {
		if (answer != null && !Array.isArray(answer.emblemIds)) console.warn("Выдача эмблем: нет emblemIds в ответе", answer);
		return (Array.isArray(answer?.emblemIds) ? answer.emblemIds : []).map(Number).filter((id) => Number.isFinite(id) && id > 0 && id !== NX_SALE_TALISMAN_ID);
	}
	function rerollsLeftOf(answer) {
		const left = Math.floor(Number(answer?.rerollsLeft ?? 0));
		return Number.isFinite(left) && left > 0 ? left : 0;
	}
	function pickTalisman(setup, offered, taken) {
		const wanted = Number(setup.talismanIds?.[taken] ?? 0);
		const pick = wanted ? offered.find((id) => id === wanted) : offered[0];
		console.log("Эмблемы на выбор", JSON.stringify(offered), "выдача", taken + 1, "нужен", wanted || "любой", "берём", pick ?? "ничего");
		return pick;
	}
	var STALL_COIN = 1080;
	function coinsOf$1(reward) {
		return Number(reward?.coin?.[STALL_COIN] ?? 0);
	}
	var Wallet = class {
		amount = 0;
		onChange = null;
		get value() {
			return this.amount;
		}
		set value(next) {
			if (next === this.amount) return;
			this.amount = next;
			this.onChange?.();
		}
		addReward(reward) {
			const amount = coinsOf$1(reward);
			this.value += amount;
			return amount;
		}
		async load() {
			this.value = await gameSend("inventoryGet").then((e) => Number(e.coin[STALL_COIN] ?? 0));
			return this.value;
		}
		async onChapterEntry(chapterInfo, afterReset) {
			const start = chapterInfo?.reward?.coin?.[STALL_COIN];
			if (afterReset && start !== void 0) {
				this.value = Number(start);
				return this.value;
			}
			return await this.load();
		}
	};
	var Stall = class {
		shopId;
		wallet;
		session;
		actions = 0;
		view = [];
		slots() {
			return this.view;
		}
		pinnedIds = new Set();
		onChange;
		constructor(shopId, wallet, session, onChange = () => {}) {
			this.shopId = shopId;
			this.wallet = wallet;
			this.session = session;
			this.onChange = onChange;
		}
		pinned() {
			return pinnedFragments(this.view, this.pinnedIds);
		}
		async open(onTalismans) {
			this.actions = 0;
			if (this.session.stopped) return {
				kind: "retry",
				reason: I18N("NX_REASON_STOPPED")
			};
			const roll = await gameSend("invasion_rollEmblems");
			const offered = offeredTalismans(roll);
			if (offered.length > 0) {
				await this.session.pace(NX_PACE.stallAll);
				await gameSend("shopGetAll");
				await this.session.pace(NX_PACE.talismanPick);
				if (this.session.stopped) return {
					kind: "retry",
					reason: I18N("NX_REASON_STOPPED")
				};
				const reason = onTalismans ? await onTalismans(offered, rerollsLeftOf(roll)) : I18N("NX_REASON_NO_TALISMAN");
				if (reason) return {
					kind: "retry",
					reason
				};
				await this.session.pace(NX_PACE.stallOpen);
				return {
					kind: "open",
					slots: await this.get()
				};
			}
			await this.session.pace(NX_PACE.stallOpen);
			const slots = await this.get();
			await this.session.pace(NX_PACE.stallAll);
			await gameSend("shopGetAll");
			return {
				kind: "open",
				slots
			};
		}
		async rerollEmblems() {
			await this.session.pace(NX_PACE.talismanPick);
			const roll = await gameSend("invasion_rollEmblems");
			return {
				offered: offeredTalismans(roll),
				rerollsLeft: rerollsLeftOf(roll)
			};
		}
		async refresh() {
			try {
				await this.beforeAction();
				const answer = await gameSend({
					name: "shopRefresh",
					args: { shopId: this.shopId }
				});
				this.wallet.value -= NX_STALL_REFRESH_COST;
				console.log(`${NX_LOG_CASH} обновили лавку, монет ${this.wallet.value}`);
				return this.see(Object.values(answer.slots));
			} catch (e) {
				console.error(e);
				await this.wallet.load();
				return null;
			}
		}
		async buy(slot) {
			await this.beforeAction();
			const reward = await gameSend({
				name: "shopBuy",
				args: {
					shopId: this.shopId,
					slot: slot.id,
					cost: slot.cost,
					reward: {}
				}
			});
			this.pinnedIds.delete(slot.id);
			const units = rewardUnits(reward);
			this.tell("buy", Object.keys(units).length ? units : rewardUnits(slot.reward), coinsOf$1(slot.cost));
			return reward;
		}
		async pin(slot) {
			await this.beforeAction();
			await gameSend({
				name: "shop_pinSlot",
				args: {
					shopId: this.shopId,
					slotId: slot.id
				}
			});
			slot.pinned = true;
			this.pinnedIds.add(slot.id);
			this.onChange();
			this.tell("pin", rewardUnits(slot.reward), coinsOf$1(slot.cost));
		}
		async unpin(slot, reason) {
			await this.beforeAction();
			await gameSend({
				name: "shop_unpinSlot",
				args: {
					shopId: this.shopId,
					slotId: slot.id
				}
			});
			slot.pinned = false;
			this.pinnedIds.delete(slot.id);
			this.onChange();
			this.tell("unpin", rewardUnits(slot.reward), coinsOf$1(slot.cost), reason);
		}
		async sell(fragments, unitId, amount) {
			await this.beforeAction();
			const answer = await gameSend({
				name: "invasion_fragmentSell",
				args: {
					fragmentId: unitId,
					amount
				}
			});
			fragments[unitId] = Math.max(0, Number(fragments[unitId] ?? 0) - amount);
			this.onChange();
			const income = coinsOf$1(answer);
			this.tell("sell", { [unitId]: amount }, income);
			return income;
		}
		async ascend(unitId, cost) {
			try {
				await this.beforeAction();
				await gameSend({
					name: "invasion_emblemElevationUnlock",
					args: { unitId }
				});
				this.wallet.value -= cost;
				console.log(`${NX_LOG_CASH} -${cost} возвышение ${unitId}, монет ${this.wallet.value}`);
				return true;
			} catch (e) {
				console.error(e);
				await this.wallet.load();
				return false;
			}
		}
		async get() {
			const answer = await gameSend({
				name: "shopGet",
				args: { shopId: this.shopId }
			});
			const bonus = this.wallet.addReward(answer?.bonusReward);
			if (bonus) console.log(`${NX_LOG_CASH} +${bonus} бонус за открытие лавки, монет ${this.wallet.value}`);
			return this.see(Object.values(answer?.slots ?? {}));
		}
		tell(kind, units, coins, reason) {
			this.session.reporter.unitEvent?.(reason ? {
				kind,
				units,
				coins,
				reason
			} : {
				kind,
				units,
				coins
			});
		}
		see(slots) {
			this.view = slots;
			this.pinnedIds.clear();
			for (const slot of slots) if (slot.pinned) this.pinnedIds.add(slot.id);
			this.onChange();
			return slots;
		}
		beforeAction() {
			this.onChange();
			return this.session.pace(this.actions++ === 0 ? NX_PACE.firstAction : NX_PACE.betweenActions);
		}
	};
	function nonZeroFragments(fragments) {
		const next = {};
		for (const [id, amount] of Object.entries(fragments ?? {})) if (Number(amount) !== 0) next[id] = amount;
		return next;
	}
	function ownedUnits(fragments) {
		const byAmount = Object.keys(fragments).map(Number).filter((id) => Number(fragments[id]) > 0).sort((a, b) => Number(fragments[b]) - Number(fragments[a]));
		const heroIds = byAmount.filter((id) => id < NX_PET_ID_THRESHOLD);
		return {
			fragments,
			heroIds,
			bestFive: heroIds.slice(0, NX_TEAM_SIZE),
			pets: byAmount.filter((id) => id > NX_PET_ID_THRESHOLD)
		};
	}
	var Attempt = class {
		wallet = new Wallet();
		ledger = new Ledger();
		talismans = [];
		ascended = [];
		lastTeam = null;
		lastTeamOwned = null;
		session;
		number;
		point = null;
		coinPeak = null;
		live = null;
		eventStall = void 0;
		constructor(session, number) {
			this.session = session;
			this.number = number;
			this.wallet.onChange = () => this.reportStatus();
		}
		reportStatus() {
			this.session.reporter.status?.({
				point: this.point,
				coins: this.wallet.value,
				peak: this.coinPeak
			});
		}
		get stopped() {
			return this.session.stopped;
		}
		get stall() {
			const shopId = stallShopId();
			if (!shopId) return null;
			this.eventStall ??= new Stall(shopId, this.wallet, this.session, () => this.reportUnits());
			this.eventStall.shopId = shopId;
			return this.eventStall;
		}
		progress(text, liveKey = null, important = false) {
			const reporter = this.session.reporter;
			this.reportStatus();
			this.reportUnits();
			reporter.line(text, liveKey, important);
		}
		reportUnits() {
			this.session.reporter.units?.({
				owned: this.live ?? {},
				pinned: this.eventStall?.pinned() ?? {},
				...this.lastTeam ? { team: [...this.lastTeam] } : {},
				...this.lastTeamOwned ? { teamOwned: { ...this.lastTeamOwned } } : {}
			});
		}
		setFragments(fragments) {
			const next = nonZeroFragments(fragments);
			if (!this.live) this.live = next;
			else {
				for (const key of Object.keys(this.live)) delete this.live[key];
				Object.assign(this.live, next);
			}
			this.reportUnits();
			return this.live;
		}
		async units() {
			return ownedUnits(this.live ?? this.setFragments((await gameSend("invasion_getInfo"))?.fragments));
		}
		async takeTalisman(setup, offered, rerollsLeft = 0) {
			let pick = pickTalisman(setup, offered, this.talismans.length);
			let left = rerollsLeft;
			for (let number = 1; !pick && left > 0 && number <= NX_MAX_EMBLEM_REROLLS; number++) {
				const stall = this.stall;
				if (this.stopped || !stall) break;
				let next;
				try {
					next = await stall.rerollEmblems();
				} catch (e) {
					console.error(e);
					break;
				}
				left = Math.min(next.rerollsLeft, left - 1);
				this.progress(I18N("NX_TALISMAN_REROLL", {
					number,
					left
				}), null, true);
				pick = pickTalisman(setup, next.offered, this.talismans.length);
			}
			if (!pick) return I18N("NX_REASON_NO_TALISMAN");
			await gameSend({
				name: "invasion_selectEmblem",
				args: { emblemId: pick }
			});
			this.talismans.push(pick);
			this.progress(I18N("NX_TALISMAN_TAKEN", { name: emblemName(pick) }), null, true);
			return null;
		}
	};
	var END_GAP = .1;
	var MIN_HALF_WIDTH = 1e-4;
	var MIN_FACTOR_GAP = 1e-6;
	var WIDTH_WEIGHT = 1.1;
	var REFILL_SHARE = .6;
	var JITTER = 1e-9;
	function timerInput(stepIndex, timer) {
		return [
			"auto",
			0,
			0,
			"auto",
			stepIndex,
			timer
		];
	}
	async function referenceRun(battle) {
		const ref = await calcBattle(withInput(battle, [
			"auto",
			0,
			0
		]), {
			log: true,
			steps: true
		});
		if (!ref.steps) console.warn("Подбор: карта шагов не снялась, номер шага во вводе будет 0");
		return {
			battleTime: ref.battleTime,
			firstUltTime: ref.firstUltTime,
			steps: ref.steps
		};
	}
	function enemyFactor(battle, progress) {
		const team = battle.defenders?.[0] ?? {};
		const after = progress?.[0]?.defenders?.heroes ?? {};
		let total = 0;
		let left = 0;
		let energy = 0;
		let count = 0;
		for (const key of Object.keys(team)) {
			const unit = team[key];
			const state = unit?.state;
			const maxHp = state && Number(state.maxHp) >= 0 ? Number(state.maxHp) : unit?.type === "pet" ? -1 : Number(unit?.hp ?? 0) + 40 * Number(unit?.strength ?? 0);
			if (!(maxHp > 0)) continue;
			count++;
			total += maxHp;
			left += Number(after[key]?.hp ?? 0);
			energy += Number(after[key]?.energy ?? 0);
		}
		if (!count) return 0;
		return 100 - 100 * left / total - energy / count / 10 / 10;
	}
	function betterProbe(a, b) {
		return Number(a.win) > Number(b.win) || a.win === b.win && a.factor > b.factor;
	}
	var SplitQueue = class {
		buckets = [
			[],
			[],
			[]
		];
		maxRange;
		constructor(range) {
			this.maxRange = range;
		}
		add(left, right, mid) {
			const delta = (right.moment - left.moment) / 2;
			const valid = (a, b) => delta > MIN_HALF_WIDTH && Math.abs(a.factor - b.factor) > MIN_FACTOR_GAP;
			const leftValid = valid(left, mid);
			const rightValid = valid(mid, right);
			const halves = [[
				{
					left,
					right: mid,
					delta,
					damage: (left.factor + mid.factor) / 2,
					value: 0
				},
				leftValid,
				rightValid
			], [
				{
					left: mid,
					right,
					delta,
					damage: (mid.factor + right.factor) / 2,
					value: 0
				},
				rightValid,
				leftValid
			]];
			for (const [split, own, other] of halves) this.buckets[own ? other ? 0 : 1 : 2].push(split);
		}
		next(best, bad) {
			if (this.buckets[0].length === 0) {
				if (this.buckets[1].length > 0) this.refill(1);
				else if (this.buckets[2].length > 0) this.refill(2);
			} else this.maxRange = widest(this.buckets[0]);
			const span = best - bad;
			const weight = WIDTH_WEIGHT / this.maxRange;
			for (const split of this.buckets[0]) split.value = split.delta * weight + (split.damage - bad) / span;
			this.buckets[0].sort((a, b) => a.value - b.value);
			return this.buckets[0].pop() ?? null;
		}
		refill(index) {
			this.maxRange = widest(this.buckets[index]);
			const edge = this.maxRange * REFILL_SHARE;
			this.buckets[0] = this.buckets[index].filter((s) => s.delta > edge);
			this.buckets[index] = this.buckets[index].filter((s) => s.delta <= edge);
		}
	};
	var widest = (list) => Math.max(...list.map((s) => s.delta));
	function jitter(timer) {
		return timer * (.999999999 + Math.random() * 2 * JITTER);
	}
	async function timedRun(battle, steps, timer, counted) {
		const indices = [stepIndexAt(steps, timer)];
		if (indices[0] !== 0) indices.push(0);
		for (const stepIndex of indices) try {
			const outcome = await calcBattle(withInput(battle, timerInput(stepIndex, timer)), { steps: true });
			counted();
			return {
				stepIndex,
				outcome
			};
		} catch (e) {
			counted();
			console.warn(`Подбор: движок не принял «авто» на ${timer.toFixed(2)} с с шагом ${stepIndex}`, e);
		}
		return null;
	}
	function exhausted(control, count, endTime = control.endTime) {
		return control.stopped() || count >= control.maxCount || Date.now() > endTime;
	}
	async function bisect(battle, auto, steps, min, max, endTime, control, tally) {
		const probe = async (moment) => {
			const timer = jitter(moment);
			const run = await timedRun(battle, steps, timer, tally.counted);
			if (!run) return {
				moment: timer,
				stepIndex: 0,
				factor: bad + MIN_FACTOR_GAP,
				win: false,
				outcome: null
			};
			const { stepIndex, outcome } = run;
			return {
				moment: timer,
				stepIndex,
				factor: enemyFactor(battle, outcome.progress),
				win: outcome.result?.win === true,
				outcome
			};
		};
		const left = {
			moment: min,
			stepIndex: 0,
			factor: enemyFactor(battle, auto.progress),
			win: auto.result?.win === true,
			outcome: null
		};
		let best = left;
		let bad = left.factor - MIN_FACTOR_GAP;
		const seen = (p) => {
			if (p.factor - bad < MIN_FACTOR_GAP) bad = p.factor - MIN_FACTOR_GAP;
			if (betterProbe(p, best)) best = p;
		};
		if (exhausted(control, tally.count, endTime)) return best;
		const right = await probe(max);
		seen(right);
		const queue = new SplitQueue(max - min);
		let split = {
			left,
			right
		};
		while (split && !best.win && !exhausted(control, tally.count, endTime)) {
			await nextTask();
			const mid = await probe((split.left.moment + split.right.moment) / 2);
			seen(mid);
			queue.add(split.left, split.right, mid);
			split = queue.next(best.factor, bad);
		}
		return best;
	}
	function logTimerQueue(times) {
		return [...new Set(times.filter((time) => Number.isFinite(time)))].sort(() => Math.random() - .5);
	}
	async function logStage(battle, times, control, tally, steps = null) {
		let tried = 0;
		for (const timer of logTimerQueue(times)) {
			if (tried >= NX_LOG_TIMER_MAX_TRIES || exhausted(control, tally.count)) break;
			tried++;
			await nextTask();
			const stepIndex = steps ? stepIndexAt(steps, timer) : 0;
			let outcome;
			try {
				outcome = await calcBattle(withInput(battle, timerInput(stepIndex, timer)), { log: true });
			} catch (e) {
				tally.counted();
				console.warn(`Подбор: движок не принял «авто» на ${timer} с с шагом ${stepIndex}`, e);
				continue;
			}
			tally.counted();
			if (outcome.result?.win === true) return {
				result: outcome.result,
				progress: outcome.progress,
				timer,
				stepIndex,
				battleTime: outcome.battleTime,
				count: tally.count,
				stage: "log"
			};
		}
		return null;
	}
	async function realStepWin(battle, auto, control, tally, found, none) {
		const ref = await referenceRun(battle);
		tally.count++;
		if (!ref.steps) return {
			...none,
			count: tally.count
		};
		if (auto.logTimes?.length) {
			const byLog = await logStage(battle, auto.logTimes, control, tally, ref.steps);
			if (byLog) return byLog;
		}
		const min = Math.max(NX_BATTLE_TIMER_RANGE.min, Math.min(ref.firstUltTime ?? NX_SMARTFIX_FIRST_ULT_CAP, NX_SMARTFIX_FIRST_ULT_CAP));
		const max = Number.isFinite(ref.battleTime) ? ref.battleTime - END_GAP : NX_BATTLE_TIMER_RANGE.max;
		if (max > min && !exhausted(control, tally.count)) {
			const best = await bisect(battle, auto, ref.steps, min, max, control.endTime, control, tally);
			const smartfix = best.stepIndex > 0 ? found(best, "smartfix") : null;
			if (smartfix) return smartfix;
		}
		return {
			...none,
			count: tally.count
		};
	}
	async function searchWin(battle, auto, control) {
		const tally = {
			count: 0,
			counted: () => {
				tally.count++;
				control.report(tally.count, control.maxCount);
			}
		};
		const found = (best, stage) => best.win && best.outcome ? {
			result: best.outcome.result,
			progress: best.outcome.progress,
			timer: best.moment,
			stepIndex: best.stepIndex,
			battleTime: best.outcome.battleTime,
			count: tally.count,
			stage
		} : null;
		const none = {
			result: null,
			progress: null,
			timer: 0,
			stepIndex: 0,
			battleTime: NaN,
			count: 0,
			stage: null
		};
		if (control.realStep) return realStepWin(battle, auto, control, tally, found, none);
		if (auto.logTimes?.length) {
			const byLog = await logStage(battle, auto.logTimes, control, tally);
			if (byLog) return byLog;
		}
		if (!(control.smartfix ?? NX_SMARTFIX_ON)) return found(await bisect(battle, auto, null, NX_BATTLE_TIMER_RANGE.min, NX_STEP0_TIMER_MAX, control.endTime, control, tally), "step0") ?? {
			...none,
			count: tally.count
		};
		const ref = await referenceRun(battle);
		tally.count++;
		const min = Math.max(NX_BATTLE_TIMER_RANGE.min, Math.min(ref.firstUltTime ?? NX_SMARTFIX_FIRST_ULT_CAP, NX_SMARTFIX_FIRST_ULT_CAP));
		const max = Number.isFinite(ref.battleTime) ? ref.battleTime - END_GAP : NX_BATTLE_TIMER_RANGE.max;
		const stepZeroStage = ref.steps !== null;
		const smartfixEnd = stepZeroStage ? Math.min(control.endTime, control.smartfixEndTime ?? control.endTime) : control.endTime;
		if (max > min) {
			const smartfix = found(await bisect(battle, auto, ref.steps, min, max, smartfixEnd, control, tally), "smartfix");
			if (smartfix) return smartfix;
		}
		if (stepZeroStage && !exhausted(control, tally.count)) {
			const step0 = found(await bisect(battle, auto, null, NX_BATTLE_TIMER_RANGE.min, NX_STEP0_TIMER_MAX, control.endTime, control, tally), "step0");
			if (step0) return step0;
		}
		return {
			...none,
			count: tally.count
		};
	}
	function lossTimerQueue(start, range = NX_LOSS_TIMER_RANGE, step = NX_LOSS_TIMER_STEP) {
		const from = Math.min(range.max, Math.max(range.min, Number(start) || range.min));
		const shift = (t, i) => i === 0 ? t : Math.min(range.max, Math.max(range.min, t + (Math.random() - .5) * step * .5));
		const up = [];
		for (let t = from; t <= range.max + 1e-9; t += step) up.push(t);
		const down = [];
		for (let t = range.min; t < from - 1e-9; t += step) down.push(t);
		return [...up, ...down].map(shift);
	}
	async function searchLoss(battle, start, control, range = NX_LOSS_TIMER_RANGE) {
		let count = 0;
		const ref = await referenceRun(battle);
		count++;
		const counted = () => {
			count++;
			control.report(count, control.maxCount);
		};
		for (const moment of lossTimerQueue(start, range)) {
			if (exhausted(control, count)) break;
			const run = await timedRun(battle, ref.steps, moment, counted);
			if (run && run.outcome.result?.win === false) {
				const { stepIndex, outcome } = run;
				return {
					result: outcome.result,
					progress: outcome.progress,
					timer: moment,
					stepIndex,
					battleTime: outcome.battleTime,
					count,
					stage: null
				};
			}
			await nextTask();
		}
		return {
			result: null,
			progress: null,
			timer: 0,
			stepIndex: 0,
			battleTime: NaN,
			count,
			stage: null
		};
	}
	var battleSearch = {
		win: searchWin,
		loss: searchLoss
	};
	function nextLossStart(found, range = NX_LOSS_TIMER_RANGE) {
		return Math.max(range.min, Number(found) - NX_LOSS_MEMORY_BACKOFF);
	}
	function defendersSnapshot(battle) {
		const team = battle?.defenders?.[0];
		return {
			units: (Array.isArray(team) ? team : Object.values(team ?? {})).map((u) => ({
				id: u?.id,
				hp: u?.hp,
				state: u?.state
			})),
			effects: battle?.effects?.defenders ?? null
		};
	}
	async function waitSkip(attempt, from) {
		if (attempt.session.noPace) return;
		const [min, max] = NX_PACE.autoBattle;
		const left = from + min + Math.random() * (max - min) - Date.now();
		if (left > 0) await sleep(left);
	}
	function pointBattleBlock(chapterId, missionId) {
		const boss = phaseBoss(chapterId, missionId);
		if (!isRatingBoss(boss)) return null;
		console.error(`Бой ${missionId} главы ${chapterId} не начинаем: это бой рейтинга ${boss?.eventConfig?.type ?? ""}, Архидемон`);
		return I18N("NX_POINT_BLOCKED", { id: missionId });
	}
	function reseedBlock(battle, missionId) {
		const reseed = battle?.effects?.ultReseed;
		if (reseed === void 0 || reseed === null) return null;
		console.error(`Бой ${missionId}: сервер включил пересев (effects.ultReseed ${JSON.stringify(reseed)}), прогон остановлен`);
		return I18N("NX_RESEED_STOP", { id: missionId });
	}
	function needsFullBattle(chapterId, missionId) {
		const boss = phaseBoss(chapterId, missionId);
		return boss != null && (boss.isMainBoss === true || Number(boss.skip) !== 1);
	}
	function fullBattleSeconds(battleTime, subscription) {
		const time = Number(battleTime);
		const length = Number.isFinite(time) && time > 0 ? time : NX_FULL_BATTLE.fallbackSeconds;
		const speed = subscription ? NX_FULL_BATTLE.subscriptionSpeed : NX_FULL_BATTLE.freeSpeed;
		return Math.max(Math.ceil(length / speed + NX_FULL_BATTLE.extraSeconds), NX_FULL_BATTLE.minSeconds);
	}
	async function waitFullBattle(attempt, startedAt, battleTime) {
		const seconds = fullBattleSeconds(battleTime, await attempt.session.subscriptionActive());
		let left = startedAt + seconds * 1e3 - Date.now();
		while (left > 0) {
			attempt.progress(I18N("NX_FULL_BATTLE_WAIT", { seconds: Math.ceil(left / 1e3) }), "timer", true);
			const step = Math.min(1e3, left);
			await sleep(step);
			left -= step;
		}
		return seconds;
	}
	function sentBattleTime(found, auto) {
		return Number.isFinite(Number(found)) ? Number(found) : Number(auto);
	}
	function pointRecord(info, missionId) {
		const action = Object.values(info?.actions ?? {}).find((e) => Number(e?.payload?.id) === Number(missionId));
		return {
			wins: Number(action?.payload?.wins ?? 0),
			loses: Number(action?.payload?.loses ?? 0)
		};
	}
	async function recoverBattleEnd(attempt, missionId, recorded, failure) {
		console.warn(`Сервер прислал пустой ответ на конец боя ${missionId}, проверяем состояние главы`, failure);
		attempt.progress(I18N("NX_BATTLE_END_EMPTY"), null, true);
		await sleep(NX_SERVER_ERROR_CALL_PAUSE_MS);
		let info = null;
		try {
			info = await gameSend({
				name: "invasion_getInfo",
				args: {}
			});
		} catch (e) {
			console.error("Состояние главы после пустого ответа на конец боя не прочли", e);
			throw failure;
		}
		if (!info || !recorded(info)) {
			console.warn(`Бой ${missionId} после пустого ответа не засчитан: ${JSON.stringify(pointRecord(info, missionId))}, жизней ${info?.lives}`);
			throw failure;
		}
		if (info.fragments) attempt.setFragments(info.fragments);
		const before = attempt.wallet.value;
		try {
			await attempt.wallet.load();
		} catch (e) {
			console.error("Баланс после пустого ответа на конец боя не прочли", e);
			throw failure;
		}
		console.log(`${NX_LOG_CASH} бой ${missionId} засчитан, несмотря на пустой ответ: монет у игры ${attempt.wallet.value}, по нашему счёту было ${before}`);
		attempt.progress(I18N("NX_BATTLE_END_RECOVERED"), null, true);
		return {
			info,
			invalid: false
		};
	}
	async function sendBattleEnd(attempt, missionId, outcome, recorded) {
		const calls = [{
			name: "invasion_bossEnd",
			args: {
				id: missionId,
				result: outcome.result,
				progress: outcome.progress
			}
		}, {
			name: "invasion_getInfo",
			args: {}
		}];
		let call = new Caller(calls);
		let emptyAnswer = null;
		for (;;) {
			setIsCancalBattle(false);
			try {
				await call.send();
				break;
			} catch (e) {
				const failure = withCallName(e, ["invasion_bossEnd", "invasion_getInfo"]);
				const choice = await pauseOnRefusal(["invasion_bossEnd", "invasion_getInfo"], e);
				if (choice === "continue") {
					call = new Caller(calls);
					continue;
				}
				if (choice === "stop") throw new RefusalStop(failure.message);
				if (!isEmptyResponse(e)) throw failure;
				emptyAnswer = failure;
				break;
			} finally {
				setIsCancalBattle(true);
			}
		}
		if (emptyAnswer) return await recoverBattleEnd(attempt, missionId, recorded, emptyAnswer);
		const end = call.result("invasion_bossEnd");
		const info = call.result("invasion_getInfo");
		const reward = attempt.wallet.addReward(end?.reward);
		if (reward) console.log(`${NX_LOG_CASH} +${reward} награда за бой, монет ${attempt.wallet.value}`);
		const lives = attempt.wallet.addReward(end?.exchangeLivesReward);
		if (lives) console.log(`${NX_LOG_CASH} +${lives} обмен жизней, монет ${attempt.wallet.value}`);
		if (info?.fragments) attempt.setFragments(info.fragments);
		const invalid = Boolean(end?.result?.afterInvalid || call.sideResult("invasion_bossEnd")?.afterInvalid);
		if (invalid) console.error("Сервер не принял результат боя: afterInvalid", end);
		return {
			info,
			invalid
		};
	}
	function secondsText(value) {
		const n = Number(value);
		return Number.isFinite(n) ? n.toFixed(1) : "?";
	}
	async function fightPoint(attempt, missionId, chapterId, heroes, pet, favor, point) {
		try {
			const blocked = pointBattleBlock(chapterId, missionId);
			if (blocked) return {
				error: true,
				failure: new Error(blocked)
			};
			const fullBattle = needsFullBattle(chapterId, missionId);
			const battle = await gameSend({
				name: "invasion_bossStart",
				args: {
					id: missionId,
					chapterId,
					heroes,
					pet,
					favor
				}
			});
			const reseed = reseedBlock(battle, missionId);
			if (reseed) return {
				error: true,
				failure: new Error(reseed)
			};
			const startedAt = Date.now();
			const auto = await calcBattle(battle, { log: true });
			let outcome = auto;
			let sentTime = auto.battleTime;
			let improved = false;
			let skipFrom = startedAt;
			let story = `автобой выиграл, бой ${secondsText(auto.battleTime)} с`;
			if (!auto.result?.win) {
				const searchStart = Date.now();
				const found = await battleSearch.win(battle, auto, {
					endTime: startedAt + NX_TIMER_SEARCH_BUDGET_MS,
					smartfixEndTime: startedAt + NX_SMARTFIX_BUDGET_MS,
					maxCount: NX_TIMER_SEARCH_MAX_TRIES,
					report: (count, max) => attempt.progress(I18N("NX_TIMER_SEARCH", {
						count,
						max
					}), "timer"),
					stopped: () => attempt.stopped
				});
				skipFrom = Date.now();
				const cut = attempt.stopped ? ", прерван «Стоп»" : "";
				const searched = `перебор ${found.count} расчётов за ${secondsText((skipFrom - searchStart) / 1e3)} с${cut}`;
				if (found.result?.win) {
					outcome = {
						result: found.result,
						progress: found.progress
					};
					sentTime = sentBattleTime(found.battleTime, auto.battleTime);
					improved = true;
					story = `улучшен ${found.stage === "log" ? "моментом из журнала боя, как «Улучшить» помощника" : found.stage === "step0" ? "с шагом 0" : "Smartfix"}, победа на таймере ${Number(found.timer).toFixed(2)} с, шаг ${found.stepIndex}, ${searched}, бой ${secondsText(found.battleTime)} с`;
				} else {
					story = `победы не нашлось, ${searched}, уходит автобой, бой ${secondsText(auto.battleTime)} с`;
					attempt.progress(I18N("NX_WIN_NOT_FOUND"), "timer", true);
				}
			}
			let waited = "";
			if (fullBattle) waited = `, без пропуска — ждали длину боя ${await waitFullBattle(attempt, startedAt, sentTime)} с`;
			else await waitSkip(attempt, skipFrom);
			const end = await sendBattleEnd(attempt, missionId, outcome, (info) => pointRecord(info, missionId).wins > 0);
			if (improved) attempt.progress(I18N("NX_WIN_SENT"), "timer", true);
			else if (fullBattle) attempt.progress(I18N("NX_FULL_BATTLE_SENT"), "timer", true);
			const where = point ? `точка ${point}` : `бой ${missionId}`;
			console.log(`${NX_LOG_BATTLE} ${where}: ${story}${waited}, отправлен через ${secondsText((Date.now() - startedAt) / 1e3)} с от старта`);
			return {
				error: false,
				...end
			};
		} catch (e) {
			console.error(e);
			return {
				error: true,
				failure: e
			};
		}
	}
	async function loseBattleOnPurpose(attempt, missionId, chapterId, heroes, lossStart = NX_LOSS_TIMER_RANGE.min, livesBefore = null) {
		try {
			const blocked = pointBattleBlock(chapterId, missionId);
			if (blocked) return { failure: new Error(blocked) };
			const fullBattle = needsFullBattle(chapterId, missionId);
			const battle = await gameSend({
				name: "invasion_bossStart",
				args: {
					id: missionId,
					chapterId,
					heroes,
					favor: {}
				}
			});
			const reseed = reseedBlock(battle, missionId);
			if (reseed) return { failure: new Error(reseed) };
			const startedAt = Date.now();
			console.log(`Слив: противник на старте ${JSON.stringify(defendersSnapshot(battle))}`);
			const auto = await calcBattle(battle);
			let outcome = auto;
			let sentTime = auto.battleTime;
			let lossTimer = null;
			let skipFrom = startedAt;
			if (outcome.result?.win) {
				const searchStart = Date.now();
				const found = await battleSearch.loss(battle, lossStart, {
					endTime: searchStart + NX_LOSS_SEARCH_BUDGET_MS,
					maxCount: NX_LOSS_SEARCH_MAX_TRIES,
					report: (count, max) => attempt.progress(I18N("NX_LOSS_SEARCH", {
						count,
						max
					}), "timer"),
					stopped: () => attempt.stopped
				});
				skipFrom = Date.now();
				const tries = found.count;
				if (found.result && found.result.win === false) {
					outcome = {
						result: found.result,
						progress: found.progress
					};
					sentTime = sentBattleTime(found.battleTime, auto.battleTime);
					lossTimer = found.timer;
					console.log(`Слив: проигрыш найден на таймере ${Number(lossTimer).toFixed(2)} с, шаг ${found.stepIndex}, уходит после поиска и пропуска, перебор ${tries} расчётов за ${Date.now() - searchStart} мс, начало с ${Number(lossStart).toFixed(1)} с`);
				} else {
					console.log(`Слив: проигрыша не нашлось за ${tries} расчётов и ${Date.now() - searchStart} мс, уходит обычный автобой`);
					attempt.progress(I18N("NX_LOSS_NOT_FOUND"), "timer", true);
				}
			}
			if (fullBattle) await waitFullBattle(attempt, startedAt, sentTime);
			else await waitSkip(attempt, skipFrom);
			const end = await sendBattleEnd(attempt, missionId, outcome, (info) => livesBefore !== null && Number(info.lives) < livesBefore || pointRecord(info, missionId).wins > 0);
			if (lossTimer != null) attempt.progress(I18N("NX_LOSS_SENT"), "timer", true);
			console.log("Слив, расчёт вернул", JSON.stringify(outcome.result));
			return {
				calcSaysWin: outcome.result?.win === true,
				lossTimer,
				...end
			};
		} catch (e) {
			console.error(e);
			return { failure: e };
		}
	}
	function pause(range) {
		const [min, max] = range;
		return sleep(min + Math.random() * (max - min));
	}
	var RunSession = class {
		stopped = false;
		replaced = false;
		waitingForPlayer = false;
		lossStart = {};
		pointMemory = {};
		weakAttempts = 0;
		sacrificeWins = {};
		sacrificeAt = 0;
		noPace = false;
		refusalSeconds = 0;
		refusalResumedAt = 0;
		now = () => Date.now();
		reporter;
		holds = new Set();
		subscription = null;
		constructor(reporter) {
			this.reporter = reporter;
		}
		pace(range) {
			return this.noPace ? Promise.resolve() : pause(range);
		}
		subscriptionActive() {
			this.subscription ??= gameSend("subscriptionGetInfo").then((answer) => {
				const active = Number(answer?.subscription?.endTime ?? 0) * 1e3 > Date.now();
				console.log(`Подписка ${active ? "идёт" : "не идёт"}: бой без пропуска ждём со скоростью ${active ? "подписки" : "без подписки"}`);
				return active;
			}, (e) => {
				console.error("Подписку узнать не удалось, ждём бой без пропуска как без неё", e);
				return false;
			});
			return this.subscription;
		}
		async serverPause(name, reason) {
			if (this.stopped) return "stop";
			const now = this.now();
			const seconds = this.refusalResumedAt > 0 && now - this.refusalResumedAt <= NX_REFUSAL_REPEAT_MS ? this.refusalSeconds + NX_REFUSAL_STEP_SECONDS : NX_REFUSAL_PAUSE_SECONDS;
			this.refusalSeconds = seconds;
			console.warn(`Сервер отклонил ${name}: ${reason}. Пауза ${seconds} с`);
			this.reporter.line(I18N("NX_REFUSAL_LINE", {
				name,
				reason,
				seconds
			}), null, true);
			this.waitingForPlayer = true;
			let choice;
			try {
				choice = this.reporter.serverPause ? await this.reporter.serverPause(seconds, reason) : (await sleep(seconds * 1e3), "continue");
			} finally {
				this.waitingForPlayer = false;
			}
			if (this.stopped || this.replaced) return "stop";
			if (choice === "stop") {
				this.stop();
				return "stop";
			}
			this.refusalResumedAt = this.now();
			this.reporter.line(I18N("NX_REFUSAL_RESUME"), null, true);
			return "continue";
		}
		stop() {
			this.stopped = true;
			console.log("%cArchRank: запрошена остановка", "color: red; font-weight: bold;");
		}
		replace() {
			this.replaced = true;
			this.stop();
			const holds = [...this.holds];
			this.holds.clear();
			for (const hold of holds) hold.release();
		}
		holdWindows() {
			let release = () => {};
			const hold = {
				promise: new Promise((resolve) => release = resolve),
				release
			};
			this.holds.add(hold);
			return () => {
				if (this.holds.delete(hold)) hold.release();
			};
		}
		async notice(text, error) {
			if (this.replaced) return false;
			await this.windowsFree();
			if (this.replaced) return false;
			this.waitingForPlayer = true;
			try {
				await this.reporter.notice(text, error);
			} finally {
				this.waitingForPlayer = false;
			}
			return !this.replaced;
		}
		async askAfterBoss(report) {
			if (this.replaced) return "halt";
			await this.windowsFree();
			if (this.replaced) return "halt";
			this.waitingForPlayer = true;
			let decision;
			try {
				decision = await this.reporter.askAfterBoss(report);
			} finally {
				this.waitingForPlayer = false;
			}
			return this.replaced ? "halt" : decision;
		}
		async windowsFree() {
			while (this.holds.size) await Promise.race([...this.holds].map((hold) => hold.promise));
		}
	};
	function stoppedOutcome() {
		return {
			kind: "retry",
			reason: I18N("NX_REASON_STOPPED")
		};
	}
	var ASCENSION_IDENT = "elevation";
	var FULL_HERO_FRAGMENTS = 7;
	function ascensionEmblem() {
		return allTalismans().find((e) => e.ident === ASCENSION_IDENT);
	}
	function ascensionEmblemId() {
		return Number(ascensionEmblem()?.id ?? 0);
	}
	function ascensionCost() {
		const cost = Number(ascensionEmblem()?.effectConfig?.unlockCost?.coin?.[1080] ?? NaN);
		return Number.isFinite(cost) && cost > 0 ? cost : null;
	}
	function fullHeroFragments() {
		const counts = allUnitUpgrades().filter((e) => e.type === "hero").map((e) => Number(e.fragmentCount)).filter((n) => Number.isFinite(n) && n > 0);
		return counts.length ? Math.max(...counts) : FULL_HERO_FRAGMENTS;
	}
	function ascensionQueue(setup, fragments, done = []) {
		const wanted = setup.ascendHeroes?.length ? setup.ascendHeroes : setup.heroes;
		const full = fullHeroFragments();
		const queue = [];
		for (const raw of wanted ?? []) {
			const id = Number(raw);
			if (!Number.isInteger(id) || id <= 0 || queue.includes(id) || done.includes(id)) continue;
			if (Number(fragments[id] ?? 0) >= full) queue.push(id);
		}
		return queue;
	}
	function fragmentSellPrice(kind) {
		const settings = currentEvent()?.settings;
		const price = Number(settings?.fragmentSellReward?.[kind]?.coin?.[1080] ?? 0);
		if (price > 0) return price;
		return kind === "hero" ? NX_FRAGMENT_SELL_PRICE : 0;
	}
	function randomLotResale() {
		return NX_RANDOM_LOT_FRAGMENTS * fragmentSellPrice("hero");
	}
	function petLotBaseCost(shopId) {
		let base = 0;
		for (const list of Object.values(shopById(shopId)?.slots ?? {})) for (const lot of list) {
			if (!lot.reward?.invasionFragmentPet) continue;
			const cost = Number(lot.cost?.coin?.[1080] ?? 0);
			if (cost > 0 && (!base || cost < base)) base = cost;
		}
		return base;
	}
	function heroShape(reward) {
		return Object.values(reward?.invasionFragmentHero ?? {}).map(Number).sort((a, b) => a - b).join(",");
	}
	function heroLotBaseCost(slot, shopId) {
		const shape = heroShape(slot.reward);
		if (!shape) return 0;
		let base = 0;
		for (const list of Object.values(shopById(shopId)?.slots ?? {})) for (const lot of list) {
			if (lot.reward?.invasionFragmentPet || heroShape(lot.reward) !== shape) continue;
			const cost = Number(lot.cost?.coin?.[1080] ?? 0);
			if (cost > 0 && (!base || cost < base)) base = cost;
		}
		if (base) return base;
		return shape.split(",").reduce((sum, count) => sum + Number(count), 0) * 2 * fragmentSellPrice("hero");
	}
	function isDiscountedHeroSlot(slot, shopId) {
		if (!slot.reward?.invasionFragmentHero || slot.reward?.invasionFragmentHeroRand || slot.reward?.invasionFragmentPet) return false;
		const cost = Number(slot.cost?.coin?.[1080] ?? 0);
		const base = heroLotBaseCost(slot, shopId);
		return cost > 0 && base > 0 && cost < base;
	}
	function isDiscountedPetSlot(slot, shopId) {
		if (!slot.reward?.invasionFragmentPet) return false;
		const cost = Number(slot.cost?.coin?.[1080] ?? 0);
		const base = petLotBaseCost(shopId);
		return cost > 0 && base > 0 && cost < base;
	}
	function slotValue(slot, setup, fragments, carryOnly, waitPetDiscount = false) {
		const heroReward = slot.reward?.invasionFragmentHero ?? {};
		const petReward = slot.reward?.invasionFragmentPet ?? {};
		const neededIds = [];
		let useful = 0;
		let resale = 0;
		for (const [id, amount] of Object.entries(heroReward)) {
			const heroId = Number(id);
			const have = Number(fragments[heroId] ?? 0);
			const count = Number(amount);
			if (keepAmountFor(setup, heroId, carryOnly !== false) === 0) resale += count * fragmentSellPrice("hero");
			let need = 0;
			if (carryOnly === "rank") need = carryRankNeedFor(setup, fragments, heroId);
			else if (carryOnly) need = carryNeedFor(setup, fragments, heroId);
			else need = Math.max(0, Number(setup.targets[heroId] ?? 0) - have);
			if (need > 0) neededIds.push(heroId);
			useful += Math.min(count, need);
		}
		if (!carryOnly) for (const [id, amount] of Object.entries(petReward)) {
			const petId = Number(id);
			let need = setup.petsToCollect.includes(petId) && Number(fragments[petId] ?? 0) <= 0 ? 1 : 0;
			if (need > 0 && waitPetDiscount && !isDiscountedPetSlot(slot, stallShopId()) && !fullPricePetsAllowed(setup, fragments)) need = 0;
			if (need > 0) neededIds.push(petId);
			useful += Math.min(Number(amount), need);
		}
		const cost = Number(slot.cost?.coin?.[1080] ?? 0);
		const effectiveCost = cost - resale;
		return {
			cost,
			useful,
			effectiveCost,
			neededIds,
			price: useful > 0 ? effectiveCost / useful : Infinity
		};
	}
	function lotUnits(slot) {
		return [...Object.keys(slot.reward?.invasionFragmentHero ?? {}), ...Object.keys(slot.reward?.invasionFragmentPet ?? {})].join("+");
	}
	function carryLotAllowed(slot, setup, shopId = stallShopId()) {
		return setup.carryAnyPrice === true || shopId !== false && isDiscountedHeroSlot(slot, shopId);
	}
	function usefulSlots(shopSlots, setup, fragments, carryOnly, waitPetDiscount = false) {
		const result = [];
		for (const slot of shopSlots) {
			if (slot.bought) continue;
			if (slot.reward?.invasionFragmentHeroRand) continue;
			if (carryOnly !== false && !carryLotAllowed(slot, setup)) continue;
			const value = slotValue(slot, setup, fragments, carryOnly, waitPetDiscount);
			if (value.useful <= 0 || value.cost <= 0) continue;
			result.push({
				slot,
				...value
			});
		}
		return result;
	}
	function countSources(candidates) {
		const sources = {};
		for (const candidate of candidates) for (const id of candidate.neededIds) sources[id] = (sources[id] ?? 0) + 1;
		return sources;
	}
	function pickBestSlot(shopSlots, setup, fragments, coins, carryOnly, waitPetDiscount = false, cheapestFirst = false) {
		const candidates = usefulSlots(shopSlots, setup, fragments, carryOnly, waitPetDiscount);
		if (candidates.length === 0) return null;
		const sources = countSources(candidates);
		const affordable = candidates.filter((e) => coins.value >= e.cost);
		if (affordable.length === 0) return null;
		const soleSource = cheapestFirst ? [] : affordable.filter((e) => e.neededIds.some((id) => sources[id] === 1));
		const pool = soleSource.length > 0 ? soleSource : affordable;
		let best = null;
		for (const candidate of pool) if (!best || candidate.price < best.price || candidate.price === best.price && candidate.cost < best.cost) best = candidate;
		if (best) best.isSoleSource = soleSource.includes(best);
		return best;
	}
	async function releasePins(attempt, stall, shopSlots) {
		for (const slot of shopSlots) {
			if (attempt.stopped) break;
			if (!slot.pinned || slot.bought) continue;
			await stall.unpin(slot, "refresh");
			console.log(`Сняли закреп с ${lotUnits(slot)}, слот ${slot.id}: закупка без закрепов`);
		}
	}
	async function buyForArchdemonNew(attempt, setup, { discountPets = false, minCoins = null, shopSlots: openedSlots = null, onTalismans = null } = {}) {
		const coins = attempt.wallet;
		const stall = attempt.stall;
		if (!stall) return {
			kind: "done",
			coins: coins.value
		};
		let shopSlots = openedSlots;
		if (!shopSlots) {
			const visit = await stall.open(onTalismans);
			if (visit.kind === "retry") return {
				kind: "retry",
				coins: coins.value,
				reason: visit.reason
			};
			shopSlots = visit.slots;
		}
		const fragments = (await attempt.units()).fragments;
		let guard = 0;
		let petDeposit = discountPets;
		let pinsReleased = false;
		while (guard < 300) {
			guard++;
			if (attempt.stopped) break;
			if (collectedState(setup, fragments).done) break;
			if (minCoins != null) {
				const resale = extrasResale(setup, fragments);
				const projected = coins.value + resale + NX_MIN_COINS_SLACK;
				if (projected < minCoins) {
					const numbers = {
						coins: coins.value,
						resale,
						slack: NX_MIN_COINS_SLACK,
						projected,
						min: minCoins
					};
					console.log(`${NX_LOG_CASH} граница закупки: ${coins.value} + продажа ${resale} + запас ${NX_MIN_COINS_SLACK} = ${projected} < ${minCoins}, заход заново`);
					return {
						kind: "retry",
						coins: coins.value,
						reason: I18N("NX_REASON_MIN_COINS_UNREACHABLE", numbers)
					};
				}
			}
			if (coins.value < NX_MIN_LOT_COST && !petDeposit) break;
			if (await buySlotsForArchdemonNew(attempt, stall, shopSlots, setup, fragments, discountPets)) {
				await sellUnneededFragments(attempt, stall, setup, fragments, false);
				await sellExtraParts(attempt, stall, setup, fragments, true);
				continue;
			}
			if (petDeposit) {
				await buyDiscountedPets(attempt, stall, shopSlots, fragments);
				if (usefulSlots(shopSlots, setup, fragments, false, discountPets).length > 0 || coins.value < NX_MIN_LOT_COST + NX_STALL_REFRESH_COST) {
					petDeposit = false;
					console.log("Монет не хватает, забираем залог: продаём лишних питомцев и дальше их не скупаем");
					if (await sellExtraPets(attempt, stall, setup, fragments) > 0) continue;
				}
			}
			if (coins.value >= NX_MIN_LOT_COST + NX_STALL_REFRESH_COST) {
				if (!pinsReleased) {
					await releasePins(attempt, stall, shopSlots);
					pinsReleased = true;
				}
				const beforeRefresh = coins.value;
				shopSlots = await stall.refresh();
				attempt.ledger.add("обновления лавки", coins.value - beforeRefresh);
				if (!shopSlots) break;
			} else break;
		}
		return {
			kind: "done",
			coins: coins.value
		};
	}
	function extrasResale(setup, fragments) {
		const heroPrice = fragmentSellPrice("hero");
		const petPrice = fragmentSellPrice("pet");
		let resale = 0;
		for (const [id, count] of Object.entries(fragments)) {
			const unitId = Number(id);
			const have = Number(count);
			if (have <= 0) continue;
			if (unitId >= NX_PET_ID_THRESHOLD) {
				if (!setup.petsToCollect.includes(unitId)) resale += have * petPrice;
				continue;
			}
			if (keepAmountFor(setup, unitId, false) === 0) resale += have * heroPrice;
		}
		return resale;
	}
	async function buySlotsForArchdemonNew(attempt, stall, shopSlots, setup, fragments, waitPetDiscount = false) {
		const coins = attempt.wallet;
		let bought = false;
		try {
			let guard = 0;
			while (guard < 60) {
				guard++;
				if (attempt.stopped) break;
				if (collectedState(setup, fragments).done) break;
				const best = pickBestSlot(shopSlots, setup, fragments, coins, false, waitPetDiscount, true);
				if (!best) break;
				await stall.buy(best.slot);
				coins.value -= best.cost;
				attempt.ledger.add("основной пак", -best.cost);
				best.slot.bought = true;
				bought = true;
				applyReward(fragments, best.slot.reward);
				console.log(`${NX_LOG_CASH} -${best.cost} основной пак ${lotUnits(best.slot)}, полезных ${best.useful}, чистая ${best.effectiveCost}, остаток ${coins.value}` + (best.isSoleSource ? ", единственный источник" : ""));
			}
		} catch (e) {
			console.error(e);
			await coins.load();
		}
		return bought;
	}
	async function sellUnneededFragments(attempt, stall, setup, fragments, keepCarry) {
		const coins = attempt.wallet;
		let sold = 0;
		let income = 0;
		const bodies = new Set(keepCarry ? keptBodies(setup, fragments) : []);
		for (const [id, count] of Object.entries(fragments)) {
			if (attempt.stopped) break;
			const fragmentId = Number(id);
			const have = Number(count);
			if (have <= 0) continue;
			if (fragmentId >= NX_PET_ID_THRESHOLD) continue;
			if (keepAmountFor(setup, fragmentId, keepCarry) > 0 || bodies.has(fragmentId)) continue;
			income += await stall.sell(fragments, fragmentId, have);
			sold += have;
			console.log(`Продали героя ${fragmentId} целиком, фрагментов ${have}`);
		}
		if (sold > 0) {
			coins.value += income;
			attempt.ledger.add("продажи", income);
			console.log(`${NX_LOG_CASH} +${income} продажа ${sold} фрагментов, остаток ${coins.value}`);
		}
		return sold;
	}
	async function sellStartSurplus(attempt, stall, setup, fragments) {
		const coins = attempt.wallet;
		let income = 0;
		for (const [heroId, count] of startSales(setup, fragments)) {
			if (attempt.stopped) break;
			const whole = count >= Number(fragments[heroId] ?? 0);
			const got = await stall.sell(fragments, heroId, count);
			coins.value += got;
			income += got;
			console.log(whole ? `Начало главы: продали героя ${heroId} целиком, частей ${count}` : `Начало главы: продали лишние части героя ${heroId}: ${count}, осталось ${fragments[heroId]}`);
		}
		if (!income) return 0;
		attempt.ledger.add("продажи", income);
		console.log(`${NX_LOG_CASH} +${income} продажа в начале главы, остаток ${coins.value}`);
		return income;
	}
	function surplusParts(setup, fragments) {
		return setup.heroes.map((heroId) => [heroId, Number(fragments[heroId] ?? 0) - Number(setup.targets[heroId] ?? 0)]).filter(([, extra]) => extra > 0);
	}
	function surplusPartsNeeded(short, price, available) {
		if (!(short > 0) || !(price > 0)) return 0;
		const need = Math.ceil(short / price);
		return need <= available ? need : 0;
	}
	async function sellSurplusParts(attempt, stall, setup, fragments) {
		if (setup.talismanId !== NX_WEALTH_TALISMAN_ID) return 0;
		const coins = attempt.wallet;
		const target = Number(setup.minCoins) || 0;
		const all = target <= 0 || setup.keepExtraCoins === true && Boolean(setup.preset);
		const parts = surplusParts(setup, fragments);
		const available = parts.reduce((sum, [, extra]) => sum + extra, 0);
		if (!available) return 0;
		if (!all) {
			const short = target - coins.value;
			if (short <= 0) return 0;
			if (!surplusPartsNeeded(short, fragmentSellPrice("hero"), available)) {
				console.log(`${NX_LOG_CASH} до минимума ${target} не хватает ${short}, лишних частей ${available} — не продаём`);
				return 0;
			}
		}
		let income = 0;
		for (const [heroId, extra] of parts) for (let i = 0; i < extra && (all || coins.value < target) && !attempt.stopped; i++) {
			const got = await stall.sell(fragments, heroId, 1);
			coins.value += got;
			income += got;
			console.log(`Продали лишнюю часть героя ${heroId}, осталось ${fragments[heroId]}`);
		}
		if (!income) return 0;
		attempt.ledger.add("продажа лишних частей", income);
		console.log(`${NX_LOG_CASH} +${income} лишние части ${all ? "все" : `до минимума ${target}`}, остаток ${coins.value}`);
		return income;
	}
	async function sellExtraParts(attempt, stall, setup, fragments, final = false) {
		if (setup.sellParts !== true) return 0;
		const coins = attempt.wallet;
		let income = 0;
		for (const [heroId, count] of extraParts(setup, fragments, final, ascensionKeep(attempt, setup, fragments))) {
			if (attempt.stopped) break;
			const got = await stall.sell(fragments, heroId, count);
			coins.value += got;
			income += got;
			console.log(`Продали лишние части героя ${heroId}: ${count}, осталось ${fragments[heroId]}`);
		}
		if (!income) return 0;
		attempt.ledger.add("продажа лишних частей", income);
		console.log(`${NX_LOG_CASH} +${income} лишние части сразу, остаток ${coins.value}`);
		return income;
	}
	function ascensionKeep(attempt, setup, fragments) {
		const emblemId = ascensionEmblemId();
		if (!emblemId) return [];
		if (!(setup.talismanIds ?? []).includes(emblemId) && !attempt.talismans.includes(emblemId)) return [];
		return ascensionQueue(setup, fragments);
	}
	async function sellExtraPets(attempt, stall, setup, fragments) {
		const coins = attempt.wallet;
		const extra = Object.entries(fragments).map(([id, count]) => [Number(id), Number(count)]).filter(([id, count]) => id >= NX_PET_ID_THRESHOLD && count > 0 && !setup.petsToCollect.includes(id));
		if (extra.length === 0) return 0;
		let sold = 0;
		let income = 0;
		for (const [petId, count] of extra) {
			if (attempt.stopped) break;
			income += await stall.sell(fragments, petId, count);
			sold += count;
			console.log(`Продали лишнего питомца ${petId}`);
		}
		coins.value += income;
		attempt.ledger.add("продажа питомцев", income);
		console.log(`${NX_LOG_CASH} +${income} продажа ${sold} питомцев, остаток ${coins.value}`);
		return sold;
	}
	async function buyCarryHeroes(attempt, stall, shopSlots, setup, fragments) {
		const coins = attempt.wallet;
		let guard = 0;
		while (guard < 20) {
			guard++;
			if (attempt.stopped) break;
			if (carryPackReady(setup, fragments)) break;
			const best = pickBestSlot(shopSlots, setup, fragments, coins, true);
			if (!best) break;
			await stall.buy(best.slot);
			coins.value -= best.cost;
			attempt.ledger.add("проходные", -best.cost);
			best.slot.bought = true;
			applyReward(fragments, best.slot.reward);
			console.log(`${NX_LOG_CASH} -${best.cost} проходной лот ${Object.keys(best.slot.reward?.invasionFragmentHero ?? {}).join("+")}, полезных ${best.useful}, чистая ${best.effectiveCost}, остаток ${coins.value}`);
		}
	}
	async function buyCarryRanks(attempt, stall, shopSlots, setup, fragments) {
		const coins = attempt.wallet;
		let guard = 0;
		while (guard < 20) {
			guard++;
			if (attempt.stopped) break;
			const best = pickBestSlot(shopSlots, setup, fragments, coins, "rank");
			if (!best) break;
			await stall.buy(best.slot);
			coins.value -= best.cost;
			attempt.ledger.add("проходные до ранга", -best.cost);
			best.slot.bought = true;
			applyReward(fragments, best.slot.reward);
			console.log(`${NX_LOG_CASH} -${best.cost} проходной до ранга ${Object.keys(best.slot.reward?.invasionFragmentHero ?? {}).join("+")}, полезных ${best.useful}, чистая ${best.effectiveCost}, остаток ${coins.value}`);
		}
	}
	async function buySacrificeHero(attempt, stall, shopSlots, setup, fragments) {
		const coins = attempt.wallet;
		if (sacrificeOwned(setup, fragments)) return false;
		let best = null;
		for (const slot of shopSlots) {
			if (slot.bought || slot.reward?.invasionFragmentHeroRand) continue;
			const heroes = slot.reward?.invasionFragmentHero ?? {};
			const heroId = setup.sacrificeHeroes.find((id) => heroes[id]);
			if (!heroId) continue;
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			if (!cost || coins.value < cost) continue;
			const effective = cost - Object.entries(heroes).reduce((sum, [id, amount]) => sum + (keepAmountFor(setup, Number(id), true) > 0 ? 0 : Number(amount)), 0) * fragmentSellPrice("hero");
			if (!best || effective < best.effective) best = {
				slot,
				heroId,
				cost,
				effective
			};
		}
		if (!best) return false;
		await stall.buy(best.slot);
		coins.value -= best.cost;
		best.slot.bought = true;
		applyReward(fragments, best.slot.reward);
		attempt.ledger.add("герой для слива", -best.cost);
		console.log(`${NX_LOG_CASH} -${best.cost} герой для слива ${best.heroId}, чистая ${best.effective}, остаток ${coins.value}`);
		return true;
	}
	async function buyCheapLots(attempt, stall, shopSlots, setup, fragments) {
		const coins = attempt.wallet;
		for (const slot of shopSlots) {
			if (attempt.stopped) break;
			if (slot.bought) continue;
			const heroes = slot.reward?.invasionFragmentHero;
			if (!heroes || slot.reward?.invasionFragmentPet) continue;
			const resale = Object.entries(heroes).reduce((sum, [id, amount]) => sum + (keepAmountFor(setup, Number(id), true) > 0 ? 0 : Number(amount)), 0) * fragmentSellPrice("hero");
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			if (!cost || cost >= resale || coins.value < cost) continue;
			await stall.buy(slot);
			coins.value -= cost;
			slot.bought = true;
			applyReward(fragments, slot.reward);
			attempt.ledger.add("перепродажа", -cost);
			console.log(`${NX_LOG_CASH} -${cost} на перепродажу ${Object.keys(heroes).join("+")}, вернёт от ${resale}, остаток ${coins.value}`);
		}
	}
	async function buyAllRandomLots(attempt, stall, shopSlots, fragments, buyAny = false) {
		const coins = attempt.wallet;
		const resale = randomLotResale();
		let bought = 0;
		let cheap = 0;
		for (const slot of shopSlots) {
			if (attempt.stopped) break;
			if (slot.bought) continue;
			if (!slot.reward?.invasionFragmentHeroRand) continue;
			const cost = slot.cost?.coin?.[1080];
			if (!cost) continue;
			if (!buyAny && cost >= resale) {
				console.log(`Неизвестная карта за ${cost} пропущена: продажа вернёт ${resale}, это минус`);
				continue;
			}
			if (coins.value < cost) continue;
			const result = await stall.buy(slot);
			coins.value -= cost;
			slot.bought = true;
			bought++;
			if (cost < resale) cheap++;
			attempt.ledger.add("неизвестные карты", -cost);
			applyReward(fragments, result);
			console.log(`${NX_LOG_CASH} -${cost} неизвестная карта ${Object.keys(result?.invasionFragmentHero ?? {}).join("+")}, остаток ${coins.value}`);
		}
		return {
			bought,
			cheap
		};
	}
	function pickStartSlot(shopSlots, setup, fragments, coins, shopId) {
		const hand = new Set(handHeroes(fragments));
		let best = null;
		for (const slot of shopSlots) {
			if (slot.bought || slot.reward?.invasionFragmentPet) continue;
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			if (!cost || coins < cost) continue;
			const random = Boolean(slot.reward?.invasionFragmentHeroRand);
			let fresh = 0;
			let useful = 0;
			if (random) fresh = slot.reward.invasionFragmentHeroRand.length || 1;
			else {
				if (!isDiscountedHeroSlot(slot, shopId)) continue;
				const ids = Object.keys(slot.reward?.invasionFragmentHero ?? {}).map(Number).filter((id) => id > 0);
				fresh = ids.filter((id) => !hand.has(id)).length;
				useful = ids.filter((id) => Number(setup.targets[id] ?? 0) > Number(fragments[id] ?? 0)).length;
			}
			if (fresh <= 0) continue;
			if (!best || fresh > best.fresh || fresh === best.fresh && (Number(!random) > Number(!best.random) || random === best.random && (useful > best.useful || useful === best.useful && cost < best.cost))) best = {
				slot,
				cost,
				random,
				fresh,
				useful
			};
		}
		return best;
	}
	async function buyStartHeroes(attempt, stall, shopSlots, setup, fragments, goal) {
		const coins = attempt.wallet;
		let bought = 0;
		for (let guard = 0; guard < 20; guard++) {
			if (attempt.stopped) break;
			if (handHeroes(fragments).length >= goal) break;
			const pick = pickStartSlot(shopSlots, setup, fragments, coins.value, stall.shopId);
			if (!pick) break;
			const result = await stall.buy(pick.slot);
			coins.value -= pick.cost;
			pick.slot.bought = true;
			applyReward(fragments, pick.random ? result : pick.slot.reward);
			attempt.ledger.add("старт", -pick.cost);
			bought++;
			const got = pick.random ? result?.invasionFragmentHero : pick.slot.reward?.invasionFragmentHero;
			console.log(`${NX_LOG_CASH} -${pick.cost} старт ${pick.random ? "случайные фрагменты" : "пара со скидкой"} ${Object.keys(got ?? {}).join("+")}, героев на руках ${handHeroes(fragments).length} из ${goal}, остаток ${coins.value}`);
		}
		return bought;
	}
	function pickAlongSlot(shopSlots, setup, fragments, coins, shopId) {
		let best = null;
		for (const slot of shopSlots) {
			if (slot.bought || slot.reward?.invasionFragmentHeroRand || slot.reward?.invasionFragmentPet) continue;
			const heroes = Object.entries(slot.reward?.invasionFragmentHero ?? {}).map(([id, amount]) => [Number(id), Number(amount)]);
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			if (!heroes.length || !cost || coins < cost) continue;
			const useful = heroes.reduce((sum, [id, amount]) => sum + Math.min(amount, Math.max(0, Number(setup.targets[id] ?? 0) - Number(fragments[id] ?? 0))), 0);
			if (useful <= 0 || !isDiscountedHeroSlot(slot, shopId)) continue;
			const price = cost / useful;
			if (!best || price < best.price || price === best.price && cost < best.cost) best = {
				slot,
				cost,
				useful,
				price
			};
		}
		return best ? {
			slot: best.slot,
			cost: best.cost,
			useful: best.useful
		} : null;
	}
	async function buyStartAlong(attempt, stall, shopSlots, setup, fragments) {
		if (!startActive(setup)) return 0;
		const coins = attempt.wallet;
		let bought = 0;
		for (let guard = 0; guard < 20; guard++) {
			if (attempt.stopped) break;
			const pick = pickAlongSlot(shopSlots, setup, fragments, coins.value, stall.shopId);
			if (!pick) break;
			await stall.buy(pick.slot);
			coins.value -= pick.cost;
			pick.slot.bought = true;
			applyReward(fragments, pick.slot.reward);
			attempt.ledger.add("основной пак по ходу", -pick.cost);
			bought++;
			console.log(`${NX_LOG_CASH} -${pick.cost} по ходу со скидкой ${lotUnits(pick.slot)}, нужных частей ${pick.useful}, остаток ${coins.value}`);
		}
		return bought;
	}
	function preFinalNeed(setup, fragments, heroId) {
		const carryTarget = setup.carryHeroes?.includes(heroId) ? Number(setup.carryTargets?.[heroId] ?? 1) : 0;
		const need = Math.max(Number(setup.targets[heroId] ?? 0), carryTarget);
		return Math.max(0, need - Number(fragments[heroId] ?? 0));
	}
	function mainNeed(setup, fragments, heroId) {
		return Math.max(0, Number(setup.targets[heroId] ?? 0) - Number(fragments[heroId] ?? 0));
	}
	function planStallPins(shopSlots, setup, fragments) {
		const remaining = {};
		const mainLeft = {};
		const allowed = new Map();
		const open = (slot, id) => allowed.get(slot) ? remaining[id] ?? 0 : Math.min(remaining[id] ?? 0, mainLeft[id] ?? 0);
		let sacrificeOpen = sacrificeNeeded(setup, fragments);
		const forSacrifice = (id) => sacrificeOpen && setup.sacrificeHeroes.includes(id);
		const candidates = [];
		for (const slot of shopSlots) {
			if (slot.bought || slot.reward?.invasionFragmentHeroRand) continue;
			const heroes = slot.reward?.invasionFragmentHero;
			if (!heroes) continue;
			const ids = Object.keys(heroes).map(Number);
			for (const id of ids) {
				if (remaining[id] !== void 0) continue;
				remaining[id] = preFinalNeed(setup, fragments, id);
				mainLeft[id] = mainNeed(setup, fragments, id);
			}
			allowed.set(slot, carryLotAllowed(slot, setup));
			if (ids.some((id) => open(slot, id) > 0 || forSacrifice(id))) candidates.push(slot);
		}
		const heroPrice = fragmentSellPrice("hero");
		const score = (slot) => {
			const heroes = Object.entries(slot.reward.invasionFragmentHero).map(([id, amount]) => [Number(id), Number(amount)]);
			let sacrificePart = heroes.some(([id]) => forSacrifice(id)) && !heroes.some(([id]) => forSacrifice(id) && open(slot, id) > 0) ? 1 : 0;
			let useful = 0;
			let resale = 0;
			for (const [heroId, count] of heroes) {
				let part = Math.min(count, open(slot, heroId));
				if (sacrificePart && forSacrifice(heroId)) {
					part = 1;
					sacrificePart = 0;
				}
				useful += part;
				if (keepAmountFor(setup, heroId, false) === 0) resale += (count - part) * heroPrice;
			}
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			return {
				useful,
				cost,
				price: useful > 0 ? (cost - resale) / useful : Infinity
			};
		};
		const chosen = [];
		for (;;) {
			let best = null;
			for (const slot of candidates) {
				if (chosen.includes(slot)) continue;
				const value = score(slot);
				if (value.useful <= 0) continue;
				const rank = value.useful >= 2 ? 0 : 1;
				if (!best || rank < best.rank || rank === best.rank && (value.price < best.price || value.price === best.price && (value.cost < best.cost || value.cost === best.cost && slot.pinned && !best.slot.pinned))) best = {
					slot,
					rank,
					...value
				};
			}
			if (!best) break;
			chosen.push(best.slot);
			for (const [id, amount] of Object.entries(best.slot.reward.invasionFragmentHero)) {
				const heroId = Number(id);
				remaining[heroId] = Math.max(0, (remaining[heroId] ?? 0) - Number(amount));
				mainLeft[heroId] = Math.max(0, (mainLeft[heroId] ?? 0) - Number(amount));
				if (setup.sacrificeHeroes.includes(heroId)) sacrificeOpen = false;
			}
		}
		return chosen;
	}
	async function applyStallPins(attempt, stall, shopSlots, setup, fragments) {
		const keep = new Set(planStallPins(shopSlots, setup, fragments));
		const petsOf = (slot) => Object.keys(slot.reward?.invasionFragmentPet ?? {}).map(Number);
		const neededPet = (id) => setup.petsToCollect.includes(id) && !(Number(fragments[id] ?? 0) > 0);
		for (const slot of shopSlots) {
			if (attempt.stopped) return;
			if (!slot.pinned || slot.bought) continue;
			const pets = petsOf(slot);
			const isPetSlot = pets.length > 0 && !slot.reward?.invasionFragmentHero;
			if (isPetSlot ? pets.some(neededPet) : keep.has(slot)) continue;
			const heroes = Object.keys(slot.reward?.invasionFragmentHero ?? {}).map(Number);
			const stillNeeded = !isPetSlot && heroes.some((id) => preFinalNeed(setup, fragments, id) > 0 || sacrificeNeeded(setup, fragments) && setup.sacrificeHeroes.includes(id));
			await stall.unpin(slot, stillNeeded ? "cheaper" : "notNeeded");
			console.log(`Сняли закреп с ${lotUnits(slot)}, слот ${slot.id}: ${isPetSlot ? "питомец не нужен" : "не нужен или есть дешевле"}`);
		}
		for (const slot of keep) {
			if (attempt.stopped) return;
			if (slot.pinned) continue;
			await stall.pin(slot);
			console.log(`Закрепили ${lotUnits(slot)} за ${slot.cost?.coin?.[1080]}, слот ${slot.id}`);
		}
		const pledgedPets = new Set(shopSlots.filter((slot) => slot.pinned && !slot.bought).flatMap(petsOf));
		for (const slot of shopSlots) {
			if (attempt.stopped) return;
			if (slot.bought || slot.pinned || !isDiscountedPetSlot(slot, stall.shopId)) continue;
			const pets = petsOf(slot).filter((id) => neededPet(id) && !pledgedPets.has(id));
			if (pets.length === 0) continue;
			try {
				await stall.pin(slot);
			} catch (e) {
				console.error(e);
				return;
			}
			pets.forEach((id) => pledgedPets.add(id));
			console.log(`Закрепили нужного питомца со скидкой ${pets.join("+")}, слот ${slot.id}`);
		}
	}
	async function buyDiscountedPets(attempt, stall, shopSlots, fragments) {
		const coins = attempt.wallet;
		const sellPrice = fragmentSellPrice("pet");
		let bought = 0;
		for (const slot of shopSlots) {
			if (attempt.stopped) break;
			if (slot.bought || !isDiscountedPetSlot(slot, stall.shopId)) continue;
			const pets = slot.reward.invasionFragmentPet;
			if (Object.keys(pets).every((id) => Number(fragments[Number(id)] ?? 0) > 0)) continue;
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			if (coins.value < cost) continue;
			await stall.buy(slot);
			coins.value -= cost;
			slot.bought = true;
			applyReward(fragments, slot.reward);
			attempt.ledger.add("питомцы со скидкой", -cost);
			bought++;
			const count = Object.values(pets).reduce((sum, amount) => sum + Number(amount), 0);
			console.log(`${NX_LOG_CASH} -${cost} питомец со скидкой ${Object.keys(pets).join("+")}, продажа вернёт ${count * sellPrice}, остаток ${coins.value}`);
		}
		return bought;
	}
	async function defaultPointPurchases(attempt, stall, shopSlots, setup, fragments, point) {
		await buyDiscountedPets(attempt, stall, shopSlots, fragments);
		const neededBought = await buySlotsForArchdemonNew(attempt, stall, shopSlots, setup, fragments, false);
		if (point === 1) await buyAllRandomLots(attempt, stall, shopSlots, fragments, true);
		return neededBought;
	}
	async function buyAnyHero(attempt, stall, shopSlots, fragments) {
		const coins = attempt.wallet;
		const heroPrice = fragmentSellPrice("hero");
		let best = null;
		for (const slot of shopSlots) {
			if (slot.bought || slot.reward?.invasionFragmentHeroRand || slot.reward?.invasionFragmentPet) continue;
			const heroes = slot.reward?.invasionFragmentHero;
			if (!heroes) continue;
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			if (!cost || coins.value < cost) continue;
			const count = Object.values(heroes).reduce((sum, amount) => sum + Number(amount), 0);
			const net = cost - count * heroPrice;
			if (!best || net < best.net || net === best.net && (count > best.count || count === best.count && cost < best.cost)) best = {
				slot,
				cost,
				count,
				net
			};
		}
		if (!best) return false;
		await stall.buy(best.slot);
		coins.value -= best.cost;
		best.slot.bought = true;
		applyReward(fragments, best.slot.reward);
		attempt.ledger.add("любой герой", -best.cost);
		console.log(`${NX_LOG_CASH} -${best.cost} любой герой ${lotUnits(best.slot)}, чистая ${best.net}, остаток ${coins.value}`);
		return true;
	}
	var BUY_BEFORE_ORDER = {
		listed: 0,
		rank: 1,
		carry: 2,
		discount: 3,
		pinned: 4,
		any: 5,
		random: 6
	};
	function pickBuyBeforeSlot(shopSlots, setup, fragments, coins, shopId) {
		const hand = new Set(handHeroes(fragments));
		const listed = setup.buyBeforeHeroes ?? [];
		const have = (id) => Number(fragments[id] ?? 0);
		const keptAfter = (id, amount) => setup.sellParts === true ? Math.min(have(id) + amount, Math.max(have(id), startNeed(setup, id))) : have(id) + amount;
		const better = (a, b) => (BUY_BEFORE_ORDER[a.kind] - BUY_BEFORE_ORDER[b.kind] || b.strength - a.strength || a.cost - b.cost) < 0;
		let best = null;
		for (const slot of shopSlots) {
			if (slot.bought || slot.reward?.invasionFragmentPet) continue;
			const cost = Number(slot.cost?.coin?.[1080] ?? 0);
			if (!cost || coins < cost) continue;
			const random = Boolean(slot.reward?.invasionFragmentHeroRand);
			const heroes = Object.entries(slot.reward?.invasionFragmentHero ?? {}).map(([id, amount]) => [Number(id), Number(amount)]);
			if (!random && !heroes.length) continue;
			const fresh = heroes.filter(([id]) => !hand.has(id)).map(([id]) => id);
			const wanted = fresh.filter((id) => listed.includes(id));
			if (!random && wanted.length && isDiscountedHeroSlot(slot, shopId)) {
				const pick = {
					slot,
					cost,
					kind: "listed",
					strength: -Math.min(...wanted.map((id) => listed.indexOf(id)))
				};
				if (!best || better(pick, best)) best = pick;
				continue;
			}
			const kind = random ? "random" : heroes.some(([id, amount]) => setup.carryHeroes.includes(id) && hand.has(id) && rankStep(keptAfter(id, amount)) > rankStep(have(id))) ? "rank" : !fresh.length ? null : fresh.some((id) => setup.carryHeroes.includes(id)) ? "carry" : isDiscountedHeroSlot(slot, shopId) ? "discount" : slot.pinned ? "pinned" : "any";
			if (!kind) continue;
			const pick = {
				slot,
				cost,
				kind,
				strength: Math.max(-1, ...fresh.map(heroStrength))
			};
			if (!best || better(pick, best)) best = pick;
		}
		return best;
	}
	function buyBeforeShortage(shopSlots, setup, fragments, shopId) {
		return pickBuyBeforeSlot(shopSlots, setup, fragments, Infinity, shopId) ? "coins" : "lot";
	}
	async function buyBeforeAttack(attempt, stall, setup, fragments, count) {
		const coins = attempt.wallet;
		const bought = [];
		for (let i = 0; i < count; i++) {
			if (attempt.stopped) break;
			const pick = pickBuyBeforeSlot(stall.slots(), setup, fragments, coins.value, stall.shopId);
			if (!pick) break;
			const result = await stall.buy(pick.slot);
			coins.value -= pick.cost;
			pick.slot.bought = true;
			const reward = pick.kind === "random" ? result : pick.slot.reward;
			applyReward(fragments, reward);
			attempt.ledger.add("перед атакой", -pick.cost);
			bought.push(Object.keys(reward?.invasionFragmentHero ?? {}).map((id) => unitName(Number(id))).join(" + "));
			console.log(`${NX_LOG_CASH} -${pick.cost} перед атакой (${pick.kind}) ${lotUnits(pick.slot)}, остаток ${coins.value}`);
		}
		return bought;
	}
	function extraPetsResale(setup, fragments) {
		let count = 0;
		for (const [id, amount] of Object.entries(fragments)) {
			const petId = Number(id);
			if (petId >= NX_PET_ID_THRESHOLD && Number(amount) > 0 && !setup.petsToCollect.includes(petId)) count += Number(amount);
		}
		return count * fragmentSellPrice("pet");
	}
	async function sellOneExtraPet(attempt, stall, setup, fragments) {
		const coins = attempt.wallet;
		const extra = Object.entries(fragments).map(([id, count]) => [Number(id), Number(count)]).find(([id, count]) => id >= NX_PET_ID_THRESHOLD && count > 0 && !setup.petsToCollect.includes(id));
		if (!extra) return 0;
		const [petId, count] = extra;
		const income = await stall.sell(fragments, petId, count);
		coins.value += income;
		attempt.ledger.add("продажа питомцев", income);
		console.log(`${NX_LOG_CASH} +${income} продали лишнего питомца ${petId}, остаток ${coins.value}`);
		return income;
	}
	async function buyFinalDefault(attempt, stall, shopSlots, setup, fragments) {
		const coins = attempt.wallet;
		let slots = shopSlots;
		await sellUnneededFragments(attempt, stall, setup, fragments, false);
		attempt.coinPeak = coins.value;
		attempt.reportStatus();
		let guard = 0;
		while (guard < 300) {
			guard++;
			if (attempt.stopped) break;
			if (collectedState(setup, fragments).done) break;
			if (await buySlotsForArchdemonNew(attempt, stall, slots, setup, fragments, false)) {
				await sellUnneededFragments(attempt, stall, setup, fragments, false);
				await sellExtraParts(attempt, stall, setup, fragments, true);
				continue;
			}
			const needed = usefulSlots(slots, setup, fragments, false).sort((a, b) => a.cost - b.cost)[0];
			if (needed && coins.value + extraPetsResale(setup, fragments) >= needed.cost) {
				while (coins.value < needed.cost && await sellOneExtraPet(attempt, stall, setup, fragments) > 0) if (attempt.stopped) break;
				continue;
			}
			if (coins.value < NX_STALL_REFRESH_COST) {
				if (await sellOneExtraPet(attempt, stall, setup, fragments) > 0) continue;
				console.log(`Финал: монет ${coins.value}, на обновление не хватает и продавать некого. Закупка закончена`);
				break;
			}
			const beforeRefresh = coins.value;
			slots = await stall.refresh();
			attempt.ledger.add("обновления лавки", coins.value - beforeRefresh);
			if (!slots) break;
		}
		await sellExtraParts(attempt, stall, setup, fragments, true);
		return { coins: coins.value };
	}
	async function ascendHeroes(attempt, setup) {
		const emblemId = ascensionEmblemId();
		if (!emblemId || !attempt.talismans.includes(emblemId)) return [];
		const cost = ascensionCost();
		const stall = attempt.stall;
		if (!cost || !stall) {
			console.warn("Возвышение: нет цены в данных эмблемы или лавки события", {
				cost,
				stall: Boolean(stall)
			});
			return [];
		}
		const fragments = (await attempt.units()).fragments;
		const queue = ascensionQueue(setup, fragments, attempt.ascended);
		const floor = Math.max(0, Number(setup.minCoins ?? 0) || 0);
		const done = [];
		for (const heroId of queue) {
			if (attempt.stopped) break;
			if (attempt.wallet.value - cost < floor) {
				console.log(`Возвышение: монет ${attempt.wallet.value}, после ${cost} стало бы меньше ${floor} — дальше не возвышаем`);
				break;
			}
			if (!await stall.ascend(heroId, cost)) break;
			attempt.ascended.push(heroId);
			attempt.ledger.add("возвышение", -cost);
			attempt.progress(I18N("NX_ASCENDED", {
				name: unitName(heroId),
				cost
			}), null, true);
			done.push(heroId);
		}
		if (queue.length) console.log(`Возвышение: в очереди ${queue.join(", ")}, возвышены ${done.join(", ") || "никто"}`);
		return done;
	}
	function packOwned(setup, heroIds) {
		return setup.heroes.every((id) => heroIds.includes(id));
	}
	async function buildDefaultTeam(attempt, setup) {
		const have = await attempt.units();
		const heroes = packOwned(setup, have.heroIds) ? setup.heroes : have.bestFive;
		const havePets = have.pets;
		let pet;
		if (havePets.length > 0) pet = havePets.includes(setup.mainPet) ? setup.mainPet : havePets[0];
		const favor = {};
		for (const heroId of heroes) {
			const petId = Number(setup.favor[heroId] ?? 0);
			if (petId > 0 && havePets.includes(petId)) favor[heroId] = petId;
		}
		return {
			heroes,
			pet,
			favor,
			packOwned: packOwned(setup, have.heroIds),
			fragments: have.fragments
		};
	}
	function pointMemoryKey(missionId, team) {
		const heroes = [...team.heroes].sort((a, b) => a - b).map((id) => `${id}:${rankStep(Number(team.fragments[id] ?? 0))}`).join(",");
		const favor = Object.entries(team.favor).sort(([a], [b]) => Number(a) - Number(b)).map(([heroId, petId]) => `${heroId}>${petId}`).join(",");
		return `${missionId}|${heroes}|${team.pet ?? 0}|${favor}`;
	}
	async function defaultShopPhase(attempt, setup, point, missionId) {
		attempt.point = point;
		const stall = attempt.stall;
		if (!stall) return {
			kind: "fatal",
			error: I18N("NX_FAIL_NO_STALL")
		};
		try {
			const opened = await stall.open((offered, rerollsLeft) => attempt.takeTalisman(setup, offered, rerollsLeft));
			if (opened.kind === "retry") return {
				kind: "retry",
				reason: opened.reason
			};
			let shopSlots = opened.slots;
			const coins = attempt.wallet;
			const fragments = (await attempt.units()).fragments;
			attempt.progress(I18N("NX_WEALTH_SHOP", {
				attempt: attempt.number,
				point,
				coins: coins.value
			}));
			if (!await defaultPointPurchases(attempt, stall, shopSlots, setup, fragments, point) && !collectedState(setup, fragments).done) {
				const team = await buildDefaultTeam(attempt, setup);
				if (attempt.session.pointMemory[pointMemoryKey(missionId, team)] === "won") console.log(`Точка ${point}: этот состав её уже брал, нужных в лавке нет — без обновления`);
				else if (coins.value >= NX_STALL_REFRESH_COST + NX_MIN_LOT_COST) {
					const beforeRefresh = coins.value;
					const refreshed = await stall.refresh();
					attempt.ledger.add("обновления лавки", coins.value - beforeRefresh);
					if (refreshed) {
						shopSlots = refreshed;
						await defaultPointPurchases(attempt, stall, shopSlots, setup, fragments, point);
					}
				}
			}
			await sellExtraParts(attempt, stall, setup, fragments);
			return {
				kind: "open",
				stall,
				shopSlots
			};
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
	}
	async function runArchdemonNewChapterDefault(attempt, setup) {
		attempt.progress(I18N("NX_ENTERING", { attempt: attempt.number }));
		await attempt.session.pace(NX_PACE.beforeChapter);
		if (attempt.stopped) return stoppedOutcome();
		let chapterInfo;
		try {
			chapterInfo = await gameSend({
				name: "invasion_setActiveChapter",
				args: { chapterId: setup.chapterId }
			});
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
		attempt.setFragments(chapterInfo.invasion.fragments);
		await attempt.wallet.onChapterEntry(chapterInfo, attempt.number > 1);
		attempt.ledger.reset(attempt.wallet.value);
		const actions = Object.values(chapterInfo.invasion.actions);
		const lastPoint = pointCount(setup.chapterId, actions.map((action) => Number(action.payload.id)));
		await attempt.session.pace(NX_PACE.chapterEnter);
		for (let point = 1; point <= lastPoint; point++) {
			attempt.point = point;
			if (attempt.stopped) return stoppedOutcome();
			const missionId = actions[point - 1]?.payload?.id;
			if (!missionId) return {
				kind: "retry",
				reason: I18N("NX_REASON_NO_MISSIONS")
			};
			if (point > 1) await attempt.session.pace(NX_PACE.afterBattle);
			const visit = await defaultShopPhase(attempt, setup, point, missionId);
			if (visit.kind === "fatal") return {
				kind: "fatal",
				error: visit.error
			};
			if (visit.kind === "retry") return {
				kind: "retry",
				reason: visit.reason
			};
			if (attempt.stopped) return stoppedOutcome();
			let team = await buildDefaultTeam(attempt, setup);
			let key = pointMemoryKey(missionId, team);
			if (attempt.session.pointMemory[key] === "lost") {
				if (!(!team.packOwned && await buyAnyHero(attempt, visit.stall, visit.shopSlots, team.fragments))) {
					console.log(`Точка ${point}: этот состав её уже не брал, поменять его нечем — новый заход без боя`);
					return {
						kind: "retry",
						reason: I18N("NX_REASON_POINT_KNOWN_LOSS", { point })
					};
				}
				await sellExtraParts(attempt, visit.stall, setup, team.fragments);
				team = await buildDefaultTeam(attempt, setup);
				key = pointMemoryKey(missionId, team);
			}
			if (team.packOwned) await sellUnneededFragments(attempt, visit.stall, setup, team.fragments, false);
			attempt.progress(I18N("NX_MISSION", {
				attempt: attempt.number,
				missionNumber: point
			}), null, true);
			await attempt.session.pace(NX_PACE.beforeBattle);
			const fight = await fightPoint(attempt, missionId, setup.chapterId, team.heroes, team.pet, team.favor, point);
			if (fight.error) return {
				kind: "fatal",
				error: fight.failure
			};
			if (!fight.info) return {
				kind: "fatal",
				error: I18N("NX_FAIL_NO_STATE")
			};
			if (fight.invalid) return {
				kind: "fatal",
				message: I18N("NX_ERR_RESULT_INVALID")
			};
			const passed = Object.values(fight.info.actions ?? {}).find((e) => e.payload.id === missionId);
			if (!passed || Number(passed.payload.wins ?? 0) === 0) {
				attempt.session.pointMemory[key] = "lost";
				console.log(`%c${NX_LOG_BATTLE} точка ${point} ПРОИГРАНА, запомнили состав`, "color: red; font-weight: bold;", "\n  герои: " + team.heroes.map((id) => `${unitLabel(id)} ${Number(team.fragments[id] ?? 0)}`).join(", "), "\n  питомец: " + (team.pet ? unitLabel(team.pet) : "нет"));
				return {
					kind: "retry",
					reason: I18N("NX_REASON_POINT_LOST_REMEMBERED", { point })
				};
			}
			attempt.session.pointMemory[key] = "won";
			attempt.progress(I18N("NX_POINT_TAKEN", { point }), null, true);
			if (attempt.stopped) return stoppedOutcome();
		}
		await attempt.session.pace(NX_PACE.afterBattle);
		if (attempt.stopped) return stoppedOutcome();
		attempt.point = lastPoint + 1;
		const stall = attempt.stall;
		if (!stall) return {
			kind: "fatal",
			error: I18N("NX_FAIL_NO_STALL")
		};
		try {
			const finalVisit = await stall.open((offered, rerollsLeft) => attempt.takeTalisman(setup, offered, rerollsLeft));
			if (finalVisit.kind === "retry") return {
				kind: "retry",
				reason: finalVisit.reason
			};
			attempt.progress(I18N("NX_DEFAULT_FINAL", { attempt: attempt.number }), null, true);
			const fragments = (await attempt.units()).fragments;
			await buyFinalDefault(attempt, stall, finalVisit.slots, setup, fragments);
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
		if (attempt.stopped) return stoppedOutcome();
		await ascendHeroes(attempt, setup);
		if (attempt.stopped) return stoppedOutcome();
		const result = checkArchdemonNewConditions(setup, attempt.wallet.value, (await attempt.units()).fragments);
		if (result.kind === "retry" && result.missing && setup.stopIfIncomplete) return {
			kind: "incomplete",
			missing: result.missing
		};
		return result;
	}
	async function wealthShopPhase(attempt, setup, point, sacrificePoint = 0) {
		attempt.point = point;
		const stall = attempt.stall;
		if (!stall) return {
			kind: "fatal",
			error: I18N("NX_FAIL_NO_STALL")
		};
		try {
			const opened = await stall.open((offered, rerollsLeft) => attempt.takeTalisman(setup, offered, rerollsLeft));
			if (opened.kind === "retry") return {
				kind: "retry",
				reason: opened.reason
			};
			let shopSlots = opened.slots;
			const coins = attempt.wallet;
			const coinsOnEntry = coins.value;
			const fragments = (await attempt.units()).fragments;
			const won = sacrificePoint ? attempt.session.sacrificeWins[sacrificePoint] ?? [] : [];
			const sacrificeSetup = won.length ? {
				...setup,
				sacrificeHeroes: setup.sacrificeHeroes.filter((id) => !won.includes(id))
			} : setup;
			attempt.progress(I18N("NX_WEALTH_SHOP", {
				attempt: attempt.number,
				point,
				coins: coins.value
			}));
			if (point !== 1) {
				if (!carryPackReady(setup, fragments)) await buyCarryHeroes(attempt, stall, shopSlots, setup, fragments);
				await buyCarryRanks(attempt, stall, shopSlots, setup, fragments);
				await buyStartAlong(attempt, stall, shopSlots, setup, fragments);
				await buyCheapLots(attempt, stall, shopSlots, setup, fragments);
				await sellUnneededFragments(attempt, stall, setup, fragments, true);
				await sellExtraParts(attempt, stall, setup, fragments);
				await applyStallPins(attempt, stall, shopSlots, sacrificeSetup, fragments);
				if (point === sacrificePoint) {
					const found = await ensureSacrificeHero(attempt, stall, setup, sacrificeSetup, shopSlots, fragments);
					if (found.kind !== "done") return found;
				}
				return {
					kind: "done",
					coins: coins.value,
					coinsOnEntry
				};
			}
			await sellStartSurplus(attempt, stall, setup, fragments);
			const missingMain = () => setup.carryHeroes.filter((id) => Number(fragments[id] ?? 0) <= 0);
			const needExtra = () => (setup.carryExtraHeroes ?? []).length > 0 && !carryExtraOwned(setup, fragments);
			let refreshes = 0;
			let budgetLeft = Number(setup.startRefreshes ?? 0);
			const goal = startGoal(setup, fragments);
			const startShort = () => goal - handHeroes(fragments).length;
			console.log(`Точка 1: старт, монет ${coins.value}, ищем проходных ${setup.carryHeroes.join(", ")}` + (goal ? `, героев на руках ${handHeroes(fragments).length}, нужно ${goal}` : ""));
			if (setup.autoStart) attempt.progress(I18N("NX_AUTO_START", {
				goal,
				weak: attempt.session.weakAttempts,
				step: NX_AUTO_START_STEP
			}), null, true);
			while (refreshes <= NX_POINT1_MAX_REFRESHES) {
				if (attempt.stopped) break;
				const passStartCoins = coins.value;
				await buyCarryHeroes(attempt, stall, shopSlots, setup, fragments);
				if (carryPackReady(setup, fragments)) await buyCarryRanks(attempt, stall, shopSlots, setup, fragments);
				if (goal) await buyStartHeroes(attempt, stall, shopSlots, setup, fragments, goal);
				await buyCheapLots(attempt, stall, shopSlots, setup, fragments);
				const random = setup.skipRandomLots ? {
					bought: 0,
					cheap: 0
				} : await buyAllRandomLots(attempt, stall, shopSlots, fragments, setup.buyAnyRandomLots === true);
				await sellUnneededFragments(attempt, stall, setup, fragments, true);
				await sellExtraParts(attempt, stall, setup, fragments);
				await applyStallPins(attempt, stall, shopSlots, sacrificeSetup, fragments);
				console.log(`${NX_LOG_CASH} ИТОГ круга ${refreshes + 1}: было ${passStartCoins}, стало ${coins.value}, разница ${coins.value - passStartCoins}, неизвестных взято ${random.bought}, из них дешевле ${randomLotResale()}: ${random.cheap}`);
				if (carryPackReady(setup, fragments) && startShort() <= 0) break;
				let fromBudget = false;
				if (random.cheap < NX_LOTS_PER_EARNED_REFRESH) {
					if (budgetLeft <= 0) {
						console.log(`Точка 1: за круг взято неизвестных карт дешевле ${randomLotResale()}: ${random.cheap}, для обновления нужно ${NX_LOTS_PER_EARNED_REFRESH}, запас пуст. Круг закончен, монет ${coins.value}`);
						break;
					}
					budgetLeft--;
					fromBudget = true;
				}
				if (coins.value < NX_STALL_REFRESH_COST + NX_MIN_LOT_COST) {
					console.log(`Точка 1: монет ${coins.value}, на обновление и лот не хватает. Круг закончен`);
					break;
				}
				refreshes++;
				console.log(`Точка 1: обновление ${refreshes} ${fromBudget ? "из запаса, осталось " + budgetLeft : "заработано"}`);
				attempt.progress(I18N("NX_POINT1_REFRESH", {
					attempt: attempt.number,
					refreshes,
					bought: random.cheap,
					coins: coins.value
				}), null, true);
				const beforeRefresh = coins.value;
				const refreshed = await stall.refresh();
				attempt.ledger.add("обновления лавки", coins.value - beforeRefresh);
				if (!refreshed) break;
				shopSlots = refreshed;
			}
			if (handHeroes(fragments).length === 0) return {
				kind: "retry",
				reason: I18N("NX_REASON_NO_HEROES"),
				weak: true
			};
			const short = [...missingMain(), ...needExtra() ? setup.carryExtraHeroes ?? [] : []];
			if (short.length) {
				const team = battleTeam(setup, fragments);
				console.log(`Точка 1: проходных не хватает — ${short.join(", ")}; идём составом ${team.join(", ")}, обновлений потрачено ${refreshes}`);
				attempt.progress(I18N("NX_CARRY_SHORT", {
					list: short.map(unitName).join(", "),
					have: team.length
				}), null, true);
			} else console.log(`Точка 1: проходные собраны, обновлений потрачено ${refreshes}`);
			if (goal) {
				const have = handHeroes(fragments).length;
				console.log(`Точка 1: старт — героев на руках ${have} из ${goal}${have < goal ? ", идём теми, кто есть" : ""}`);
				attempt.progress(I18N("NX_START_TEAM", {
					have,
					goal
				}), null, true);
			}
			if (sacrificePoint === 1) {
				const found = await ensureSacrificeHero(attempt, stall, setup, sacrificeSetup, shopSlots, fragments);
				if (found.kind !== "done") return found;
			}
			return {
				kind: "done",
				coins: coins.value,
				coinsOnEntry
			};
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
	}
	async function ensureSacrificeHero(attempt, stall, setup, wanted, visibleSlots, fragments) {
		const coins = attempt.wallet;
		if (wanted.sacrificeHeroes.length === 0 || sacrificeOwned(wanted, fragments)) return { kind: "done" };
		let shopSlots = visibleSlots;
		try {
			const limit = Number(setup.sacrificeRefreshes ?? 0);
			let refreshes = 0;
			for (;;) {
				if (attempt.stopped) return { kind: "done" };
				if (await buySacrificeHero(attempt, stall, shopSlots, wanted, fragments)) {
					await sellUnneededFragments(attempt, stall, setup, fragments, true);
					await sellExtraParts(attempt, stall, setup, fragments);
					console.log(`Герой для слива куплен, обновлений потрачено ${refreshes}`);
					return { kind: "done" };
				}
				if (refreshes >= limit || coins.value < NX_STALL_REFRESH_COST + NX_MIN_LOT_COST) break;
				refreshes++;
				attempt.progress(I18N("NX_SACRIFICE_REFRESH", {
					attempt: attempt.number,
					refreshes,
					max: limit
				}), null, true);
				await applyStallPins(attempt, stall, shopSlots, wanted, fragments);
				const beforeRefresh = coins.value;
				const refreshed = await stall.refresh();
				attempt.ledger.add("обновления лавки", coins.value - beforeRefresh);
				if (!refreshed) break;
				shopSlots = refreshed;
			}
			console.log(`Героя для слива ${wanted.sacrificeHeroes.join(", ")} нет в лавке, обновлений потрачено ${refreshes} из ${limit}`);
			const fallback = pickSacrificeHero(setup, fragments);
			if (fallback) {
				console.log(`Сливает самый слабый на руках: ${fallback}`);
				return { kind: "done" };
			}
			return {
				kind: "retry",
				reason: I18N("NX_REASON_NO_SACRIFICE", { list: wanted.sacrificeHeroes.map(unitName).join(", ") })
			};
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
	}
	async function wealthFinalShopping(attempt, stall, setup, shopSlots) {
		try {
			const fragments = (await attempt.units()).fragments;
			attempt.progress(I18N("NX_WEALTH_FINAL", { attempt: attempt.number }), null, true);
			await sellUnneededFragments(attempt, stall, setup, fragments, false);
			attempt.coinPeak = attempt.wallet.value;
			attempt.reportStatus();
			const shopping = await buyForArchdemonNew(attempt, setup, {
				discountPets: true,
				minCoins: setup.minCoins ?? null,
				shopSlots
			});
			if (shopping.kind === "retry") return {
				kind: "retry",
				reason: shopping.reason
			};
			await sellUnneededFragments(attempt, stall, setup, fragments, false);
			await sellExtraParts(attempt, stall, setup, fragments, true);
			await sellExtraPets(attempt, stall, setup, fragments);
			await sellSurplusParts(attempt, stall, setup, fragments);
			console.log(`Финальная закупка закончена, монет осталось ${attempt.wallet.value}`);
			return { kind: "done" };
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
	}
	async function spendExtraCoins(attempt, setup) {
		const goal = spendTarget(setup);
		if (!goal) return { kind: "done" };
		const { from, to, percent: target } = goal;
		const fragments = (await attempt.units()).fragments;
		if (!collectedState(setup, fragments).done) return { kind: "done" };
		const stall = attempt.stall;
		if (!stall) return {
			kind: "fatal",
			error: I18N("NX_FAIL_NO_STALL")
		};
		const wallet = attempt.wallet;
		const startCoins = wallet.value;
		let refreshes = 0;
		const textKey = Number(setup.presetPercent ?? 0) > 0 ? "NX_SPEND_EXTRA" : "NX_SPEND_EXTRA_MIN";
		const spendLine = () => I18N(textKey, {
			attempt: attempt.number,
			coins: wallet.value,
			percent: coinsToPercent(wallet.value),
			target,
			from,
			to
		});
		let shown = false;
		try {
			while (coinsToPercent(wallet.value) > target && wallet.value >= NX_STALL_REFRESH_COST) {
				if (attempt.stopped) break;
				if (wallet.value - NX_STALL_REFRESH_COST < from) break;
				attempt.progress(spendLine(), "spend", true);
				shown = true;
				const before = wallet.value;
				const refreshed = await stall.refresh();
				attempt.ledger.add("трата лишних монет", wallet.value - before);
				if (!refreshed) break;
				refreshes++;
			}
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
		if (shown && !attempt.stopped) attempt.progress(spendLine(), "spend", true);
		if (refreshes) console.log(`${NX_LOG_CASH} лишние монеты: было ${startCoins} (${coinsToPercent(startCoins)}%), обновлений ${refreshes}, стало ${wallet.value} (${coinsToPercent(wallet.value)}%), цель ${target}% (${from}–${to})`);
		return { kind: "done" };
	}
	async function buildCarryTeam(attempt, setup) {
		const have = await attempt.units();
		let heroes = setup.carryHeroes.filter((id) => have.heroIds.includes(id));
		const extra = (setup.carryExtraHeroes ?? []).find((id) => have.heroIds.includes(id));
		if (extra !== void 0) heroes = [...heroes, extra];
		if (teamSlots(setup)) heroes = battleTeam(setup, have.fragments);
		if (heroes.length === 0) heroes = have.bestFive;
		const havePets = have.pets;
		let pet;
		if (havePets.length > 0) pet = havePets.includes(setup.mainPet) ? setup.mainPet : havePets[0];
		const favor = {};
		for (const heroId of heroes) {
			const petId = Number(setup.favor[heroId] ?? 0);
			if (petId > 0 && havePets.includes(petId)) favor[heroId] = petId;
		}
		return {
			heroes,
			pet,
			favor
		};
	}
	async function showAfterBossReport(attempt, setup, slots) {
		const coins = attempt.wallet.value;
		console.log(`${NX_LOG_CASH} баланс, отчёт перед Архидемоном: ${coins}`);
		const pinnedLines = [];
		for (const slot of slots ?? []) {
			if (!slot.pinned) continue;
			const ids = Object.keys(slot.reward?.invasionFragmentHero ?? {}).map(Number);
			const cost = slot.cost?.coin?.[1080] ?? "?";
			pinnedLines.push(`${ids.map(unitName).join(" + ")} — ${cost}`);
		}
		const fragments = (await attempt.units()).fragments;
		const heroLines = setup.heroes.map((id) => I18N("NX_REPORT_OF", {
			name: unitName(id),
			have: Number(fragments[id] ?? 0),
			need: setup.targets[id]
		}));
		const petLines = setup.petsToCollect.map((id) => Number(fragments[id] ?? 0) > 0 ? I18N("NX_REPORT_PET_HAVE", { name: unitName(id) }) : I18N("NX_REPORT_PET_MISSING", { name: unitName(id) }));
		const carryLines = setup.carryHeroes.map((id) => I18N("NX_REPORT_OF", {
			name: unitName(id),
			have: Number(fragments[id] ?? 0),
			need: Number(setup.carryTargets?.[id] ?? 1)
		}));
		const books = attempt.ledger.summary(coins);
		const signed = (value) => `${value > 0 ? "+" : ""}${value}`;
		const bookLines = [
			I18N("NX_BOOK_START", { coins: books.start }),
			...books.entries.map(([name, value]) => `${ledgerEntryText(name)}: ${signed(value)}`),
			I18N("NX_BOOK_MINE", { coins: signed(books.mine) }),
			I18N("NX_BOOK_POINTS", { coins: books.fromPoints })
		];
		console.log(`${NX_LOG_CASH} СВОД`, books);
		console.log("Отчёт перед Архидемоном", {
			coins,
			pinned: pinnedLines,
			heroLines,
			petLines,
			carryLines
		});
		return { decision: await attempt.session.askAfterBoss({
			attempt: attempt.number,
			coins,
			bookLines,
			pinnedLines,
			heroLines,
			petLines,
			carryLines
		}) };
	}
	function currentSacrificePoint(setup, lastPoint, choices = []) {
		if (setup.noSacrifice === true) return 0;
		return nearestSacrificePoint(Math.min(lastPoint, Math.max(1, Number(setup.sacrificePoint ?? lastPoint) || lastPoint)), choices.filter((point) => point <= lastPoint));
	}
	async function sacrificeWon(attempt, setup, point, hero, choices) {
		const session = attempt.session;
		const won = session.sacrificeWins[point] ??= [];
		if (!won.includes(hero)) won.push(hero);
		const left = sacrificeQueue(setup, (await attempt.units()).fragments).filter((id) => !won.includes(id));
		console.log(`Перебор слива: на точке ${point} бой выиграл ${hero}; выигрывали ${won.join(", ")}, не пробовали ${left.join(", ") || "никто"}`);
		if (left.length) return {
			kind: "retry",
			reason: I18N("NX_REASON_SACRIFICE_WON_HERO", {
				name: unitName(hero),
				next: unitName(left[0])
			})
		};
		const next = nextSacrificePoint(point, choices);
		if (!next) return sacrificeGiveUp(attempt, point, I18N("NX_REASON_SACRIFICE_WON"));
		session.sacrificeAt = Math.max(session.sacrificeAt, next);
		return {
			kind: "retry",
			reason: I18N("NX_REASON_SACRIFICE_WON_POINT", {
				name: unitName(hero),
				point,
				next
			})
		};
	}
	function sacrificeGiveUp(attempt, point, reason) {
		const wins = attempt.session.sacrificeWins;
		const tried = Object.keys(wins).map(Number).filter((at) => (wins[at] ?? []).length > 0);
		const from = Math.min(point, ...tried);
		const heroes = [...new Set(Object.values(wins).flat())];
		const where = from < point ? I18N("NX_SACRIFICE_POINTS", {
			from,
			to: point
		}) : I18N("NX_SACRIFICE_POINT_ONE", { point });
		console.log(`Перебор слива: ${from}–${point}, выигрывали все (${heroes.join(", ")}), прогон встаёт`);
		return {
			kind: "retry",
			reason,
			giveUp: I18N("NX_SACRIFICE_STUCK", {
				where,
				list: heroes.map(unitName).join(", ")
			})
		};
	}
	async function runArchdemonNewChapterWealth(attempt, setup) {
		attempt.progress(I18N("NX_ENTERING", { attempt: attempt.number }));
		await attempt.session.pace(NX_PACE.beforeChapter);
		if (attempt.stopped) return stoppedOutcome();
		let chapterInfo;
		try {
			chapterInfo = await gameSend({
				name: "invasion_setActiveChapter",
				args: { chapterId: setup.chapterId }
			});
			attempt.setFragments(chapterInfo.invasion.fragments);
			await attempt.wallet.onChapterEntry(chapterInfo, attempt.number > 1);
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
		const actions = Object.values(chapterInfo.invasion.actions);
		let lives = chapterInfo.invasion.lives;
		attempt.ledger.reset(attempt.wallet.value);
		console.log(`${NX_LOG_CASH} СТАРТ захода ${attempt.number}: ${attempt.ledger.startCoins} монет, жизней ${lives}, сборка расширения ${GM_info.script.version}`);
		const lastPoint = pointCount(setup.chapterId, actions.map((action) => Number(action.payload.id)));
		const sacrificeChoices = sacrificePointChoices(setup.chapterId).filter((point) => point <= lastPoint);
		let sacrificePoint = currentSacrificePoint(setup, lastPoint, sacrificeChoices);
		const shifted = attempt.session.sacrificeAt;
		if (sacrificePoint > 0 && shifted > sacrificePoint && sacrificeChoices.includes(shifted)) sacrificePoint = shifted;
		await attempt.session.pace(NX_PACE.chapterEnter);
		let visit = await wealthShopPhase(attempt, setup, 1, sacrificePoint);
		if (visit.kind === "fatal") return {
			kind: "fatal",
			error: visit.error
		};
		if (visit.kind === "retry") return {
			kind: "retry",
			reason: visit.reason,
			weak: visit.weak
		};
		for (let point = 1; point <= lastPoint; point++) {
			attempt.point = point;
			if (attempt.stopped) return stoppedOutcome();
			const action = actions[point - 1];
			if (!action) return {
				kind: "retry",
				reason: I18N("NX_REASON_NO_MISSIONS")
			};
			const missionId = action.payload.id;
			if (point === sacrificePoint) for (let number = 1; number <= NX_SACRIFICE_LOSSES; number++) {
				if (attempt.stopped) return stoppedOutcome();
				const queue = sacrificeQueue(setup, (await attempt.units()).fragments);
				const won = attempt.session.sacrificeWins[point] ?? [];
				let sacrificeHero = queue.find((id) => !won.includes(id)) ?? 0;
				if (!sacrificeHero && queue.length) {
					if (number > 1) sacrificeHero = queue[0];
					else {
						const next = nextSacrificePoint(point, sacrificeChoices);
						if (!next) return sacrificeGiveUp(attempt, point, I18N("NX_REASON_SACRIFICE_ALL_WON", { point }));
						console.log(`Перебор слива: на точке ${point} выигрывали все на руках (${queue.join(", ")}), сливаем на ${next}`);
						attempt.progress(I18N("NX_SACRIFICE_NEXT_POINT", {
							point,
							next
						}), null, true);
						attempt.session.sacrificeAt = Math.max(attempt.session.sacrificeAt, next);
						sacrificePoint = next;
						break;
					}
				}
				if (!sacrificeHero) return {
					kind: "retry",
					reason: I18N("NX_REASON_NO_SACRIFICE", { list: setup.sacrificeHeroes.map(unitName).join(", ") })
				};
				if (number === 1 && won.length) attempt.progress(I18N("NX_SACRIFICE_ROTATE", {
					point,
					name: unitName(sacrificeHero),
					list: won.map(unitName).join(", ")
				}), null, true);
				const sacrificeTeam = [sacrificeHero];
				console.log(`Слив ${number}: сливаем точку составом ${sacrificeTeam.join(", ")}`);
				attempt.progress(I18N("NX_SACRIFICE", {
					attempt: attempt.number,
					number,
					total: NX_SACRIFICE_LOSSES
				}), null, true);
				await attempt.session.pace(NX_PACE.beforeBattle);
				const coinsBeforeLoss = visit.coins;
				const teamKey = sacrificeTeam.join("+");
				const loss = await loseBattleOnPurpose(attempt, missionId, setup.chapterId, sacrificeTeam, attempt.session.lossStart[teamKey], lives);
				if (loss.lossTimer != null) attempt.session.lossStart[teamKey] = nextLossStart(loss.lossTimer);
				if (!loss.info) return {
					kind: "fatal",
					error: "failure" in loss ? loss.failure : I18N("NX_FAIL_NO_STATE")
				};
				if (loss.invalid) return {
					kind: "fatal",
					message: I18N("NX_ERR_RESULT_INVALID")
				};
				const calcSaysWin = loss.calcSaysWin;
				const afterLoss = loss.info;
				lives = afterLoss.lives;
				const pointState = Object.values(afterLoss.actions).find((e) => e.payload.id === missionId);
				const pointTaken = pointState ? Number(pointState.payload.wins ?? 0) > 0 : false;
				console.log(`Слив ${number} из ${NX_SACRIFICE_LOSSES}: расчёт ${calcSaysWin ? "победа" : "поражение"}, точка ${pointTaken ? "ВЗЯТА" : "не взята"}, жизней ${lives}`);
				if (pointTaken) return await sacrificeWon(attempt, setup, point, sacrificeHero, sacrificeChoices);
				if (lives === 0) return {
					kind: "retry",
					reason: I18N("NX_REASON_NO_LIVES")
				};
				await attempt.session.pace(NX_PACE.afterBattle);
				visit = await wealthShopPhase(attempt, setup, point, sacrificePoint);
				if (visit.kind === "fatal") return {
					kind: "fatal",
					error: visit.error
				};
				if (visit.kind === "retry") return {
					kind: "retry",
					reason: visit.reason,
					weak: visit.weak
				};
				console.log(`${NX_LOG_CASH} слив ${number}: было ${coinsBeforeLoss}, на входе в лавку ${visit.coinsOnEntry}, прирост ${visit.coinsOnEntry - coinsBeforeLoss}`);
			}
			const buyCount = Number(setup.buyBeforeCount ?? 0);
			if (buyCount > 0 && point === setup.buyBeforePoint) {
				const stall = attempt.stall;
				if (!stall) return {
					kind: "fatal",
					error: I18N("NX_FAIL_NO_STALL")
				};
				setup = {
					...setup,
					buySlots: buyCount
				};
				try {
					const fragments = (await attempt.units()).fragments;
					const bought = await buyBeforeAttack(attempt, stall, setup, fragments, buyCount);
					const ranked = (setup.buyBeforeHeroes ?? []).filter((id) => Number(setup.buyBeforeRanks?.[id] ?? 1) > 1 && Number(fragments[id] ?? 0) > 0 && !setup.carryHeroes.includes(id));
					if (ranked.length) setup = {
						...setup,
						carryHeroes: [...setup.carryHeroes, ...ranked],
						carryTargets: {
							...setup.carryTargets,
							...Object.fromEntries(ranked.map((id) => [id, Number(setup.buyBeforeRanks[id])]))
						},
						buySlots: Math.max(0, buyCount - ranked.length)
					};
					const short = bought.length ? null : buyBeforeShortage(stall.slots(), setup, fragments, stall.shopId);
					const line = !short ? I18N("NX_BUY_BEFORE", {
						point,
						list: bought.join(", ")
					}) : I18N(short === "coins" ? "NX_BUY_BEFORE_NO_COINS" : "NX_BUY_BEFORE_NO_LOT", {
						point,
						coins: attempt.wallet.value
					});
					attempt.progress(line, null, true);
					await sellUnneededFragments(attempt, stall, setup, fragments, true);
					await sellExtraParts(attempt, stall, setup, fragments);
				} catch (e) {
					console.error(e);
					return {
						kind: "fatal",
						error: e
					};
				}
				visit = {
					...visit,
					coins: attempt.wallet.value
				};
				if (attempt.stopped) return stoppedOutcome();
			}
			attempt.progress(I18N("NX_MISSION", {
				attempt: attempt.number,
				missionNumber: point
			}), null, true);
			await attempt.session.pace(NX_PACE.beforeBattle);
			const team = await buildCarryTeam(attempt, setup);
			attempt.lastTeam = [...team.heroes];
			attempt.lastTeamOwned = { ...(await attempt.units()).fragments };
			attempt.reportUnits();
			const fragmentsOwned = { ...(await attempt.units()).fragments };
			const coinsBeforePoint = visit.coins;
			const fight = await fightPoint(attempt, missionId, setup.chapterId, team.heroes, team.pet, team.favor, point);
			if (fight.error) return {
				kind: "fatal",
				error: fight.failure
			};
			if (!fight.info) return {
				kind: "fatal",
				error: I18N("NX_FAIL_NO_STATE")
			};
			if (fight.invalid) return {
				kind: "fatal",
				message: I18N("NX_ERR_RESULT_INVALID")
			};
			const info = fight.info;
			lives = info.lives;
			const passed = Object.values(info.actions).find((e) => e.payload.id === missionId);
			console.log(`Точка ${point}, состояние от сервера:`, JSON.stringify(passed?.payload ?? null));
			if (passed && Number(passed.payload.wins ?? 0) === 0) {
				console.log(`%c${NX_LOG_BATTLE} точка ${point} ПРОИГРАНА`, "color: red; font-weight: bold;", "\n  герои: " + (team.heroes.length ? team.heroes.map(unitLabel).join(", ") : "пусто"), "\n  питомец: " + (team.pet ? unitLabel(team.pet) : "нет"), "\n  покровительство: " + (Object.keys(team.favor).length ? Object.entries(team.favor).map(([heroId, petId]) => `${unitLabel(heroId)} -> ${unitLabel(petId)}`).join("; ") : "нет"), "\n  фрагменты состава: " + team.heroes.map((id) => `${unitLabel(id)} ${Number(fragmentsOwned[id] ?? 0)}`).join(", "));
				return {
					kind: "retry",
					reason: I18N("NX_REASON_POINT_LOST", { point }),
					weak: true
				};
			}
			if (passed) attempt.progress(I18N("NX_POINT_TAKEN", { point }), null, true);
			if (lives === 0) return {
				kind: "retry",
				reason: I18N("NX_REASON_NO_LIVES")
			};
			if (attempt.stopped) return stoppedOutcome();
			if (point < lastPoint) {
				await attempt.session.pace(NX_PACE.afterBattle);
				visit = await wealthShopPhase(attempt, setup, point + 1, sacrificePoint);
				if (visit.kind === "fatal") return {
					kind: "fatal",
					error: visit.error
				};
				if (visit.kind === "retry") return {
					kind: "retry",
					reason: visit.reason,
					weak: visit.weak
				};
				console.log(`${NX_LOG_CASH} точка ${point}: было ${coinsBeforePoint}, на входе в лавку ${visit.coinsOnEntry}, прирост ${visit.coinsOnEntry - coinsBeforePoint}`);
			}
		}
		await attempt.session.pace(NX_PACE.afterBattle);
		if (attempt.stopped) return stoppedOutcome();
		attempt.point = lastPoint + 1;
		const stall = attempt.stall;
		if (!stall) return {
			kind: "fatal",
			error: I18N("NX_FAIL_NO_STALL")
		};
		let finalVisit;
		try {
			finalVisit = await stall.open((offered, rerollsLeft) => attempt.takeTalisman(setup, offered, rerollsLeft));
		} catch (e) {
			console.error(e);
			return {
				kind: "fatal",
				error: e
			};
		}
		if (finalVisit.kind === "retry") return {
			kind: "retry",
			reason: finalVisit.reason
		};
		if (setup.pauseAfterBoss) {
			if ((await showAfterBossReport(attempt, setup, finalVisit.slots)).decision !== "continue") {
				attempt.session.stop();
				return {
					kind: "halted",
					reason: I18N("NX_REASON_STOPPED")
				};
			}
		}
		const finalOutcome = await wealthFinalShopping(attempt, stall, setup, finalVisit.slots);
		if (finalOutcome.kind === "fatal") return {
			kind: "fatal",
			error: finalOutcome.error
		};
		if (finalOutcome.kind === "retry") return {
			kind: "retry",
			reason: finalOutcome.reason
		};
		if (attempt.stopped) return stoppedOutcome();
		await ascendHeroes(attempt, setup);
		if (attempt.stopped) return stoppedOutcome();
		const spent = await spendExtraCoins(attempt, setup);
		if (spent.kind === "fatal") return {
			kind: "fatal",
			error: spent.error
		};
		if (attempt.stopped) return stoppedOutcome();
		return checkArchdemonNewConditions(setup, attempt.wallet.value, (await attempt.units()).fragments);
	}
	function attemptSetup(setup, session) {
		if (!setup.autoStart) return setup;
		const startBuy = autoStartBuy(setup.chapterNumber, startingHeroes(setup.chapterId).length, session.weakAttempts);
		return {
			...setup,
			startBuy
		};
	}
	async function runArchdemonNewChapter(attempt, setup) {
		if (setup.talismanId === NX_WEALTH_TALISMAN_ID) return await runArchdemonNewChapterWealth(attempt, setup);
		return await runArchdemonNewChapterDefault(attempt, setup);
	}
	async function runArchdemonNewLoop(session, setup) {
		const reporter = session.reporter;
		session.noPace = setup.noPace === true;
		reporter.open(() => session.stop());
		reporter.plan?.(progressPlan(setup));
		reporter.target?.(coinTarget(setup));
		const releasePause = setRefusalPause((name, reason) => session.serverPause(name, reason));
		try {
			return await runLoopAttempts(session, setup);
		} finally {
			releasePause();
			reporter.close();
		}
	}
	function failedText(failure) {
		return I18N(failure === "empty" ? "NX_FAILED_SERVER" : "NX_FAILED", { version: GM_info.script.version });
	}
	async function runLoopAttempts(session, setup) {
		const reporter = session.reporter;
		let attempt = 0;
		let lastFailure = null;
		let serverErrors = 0;
		while (!session.stopped) {
			attempt++;
			if (chapterEndsAt(setup.chapterId) - Date.now() < NX_EVENT_END_MARGIN_MINUTES * 6e4) {
				if (await session.notice(I18N("NX_EVENT_ENDING", { minutes: NX_EVENT_END_MARGIN_MINUTES }))) syncGame();
				return;
			}
			if (isPaidChapter(setup.chapterId)) {
				if (await session.notice(I18N("NX_ERR_PAID_CHAPTER"))) syncGame();
				return;
			}
			reporter.attemptStart(attempt, lastFailure);
			const outcome = await runArchdemonNewChapter(new Attempt(session, attempt), attemptSetup(setup, session));
			if (outcome.kind === "retry" && outcome.weak) session.weakAttempts++;
			if (outcome.kind === "halted") {
				if (await session.notice(I18N("NX_HALTED_SYNC"))) syncGame();
				return;
			}
			if (outcome.kind === "fatal" && session.stopped) break;
			const failure = outcome.kind === "fatal" ? serverFailure(outcome.error) : null;
			const serverError = failure !== null && serverErrors < NX_SERVER_ERROR_ATTEMPTS;
			serverErrors = serverError ? serverErrors + 1 : 0;
			if (outcome.kind === "fatal" && !serverError) {
				if (await session.notice(outcome.message ?? failedText(failure), outcome.error)) syncGame();
				return;
			}
			if (outcome.kind === "ready") {
				if (await session.notice(I18N("NX_READY", {
					attempt,
					coins: outcome.coins,
					percent: outcome.percent
				}))) syncGame();
				return;
			}
			if (outcome.kind === "incomplete") {
				if (await session.notice(I18N("NX_INCOMPLETE", {
					attempt,
					list: outcome.missing
				}))) syncGame();
				return;
			}
			if (session.stopped) break;
			const reason = outcome.kind === "fatal" ? I18N(failure === "empty" ? "NX_REASON_SERVER_EMPTY" : "NX_REASON_SERVER_ERROR", {
				tries: serverErrors,
				max: NX_SERVER_ERROR_ATTEMPTS
			}) : outcome.reason;
			if (outcome.kind === "fatal") console.warn("Сбой сервера, заход заново", outcome.error);
			reporter.fail(I18N("NX_RETRY", {
				attempt,
				reason
			}));
			lastFailure = {
				attempt,
				reason
			};
			if (serverErrors) await sleep(NX_SERVER_ERROR_PAUSE_SECONDS * 1e3);
			else if (!session.noPace) await sleep(2500);
			if (session.stopped) break;
			try {
				await gameSend("invasion_resetChapter");
				if (outcome.kind === "retry" && outcome.giveUp) {
					if (await session.notice(outcome.giveUp)) syncGame();
					return;
				}
				if (session.noPace) {
					if (session.stopped) break;
					continue;
				}
				const pause = NX_RUN_PAUSE_MIN_SECONDS + Math.random() * (NX_RUN_PAUSE_MAX_SECONDS - NX_RUN_PAUSE_MIN_SECONDS);
				if (!await reporter.countdown(pause, () => session.stopped)) break;
			} catch (e) {
				console.error(e);
				if (await session.notice(failedText(serverFailure(e)), e)) syncGame();
				return;
			}
		}
		if (await session.notice(I18N("NX_STOPPED", { attempt }))) syncGame();
	}
	function openCache() {
		return new Promise((resolve) => {
			let request;
			try {
				request = indexedDB.open("hw_cache");
			} catch {
				resolve(null);
				return;
			}
			request.onupgradeneeded = () => request.transaction.abort();
			request.onerror = () => resolve(null);
			request.onsuccess = () => resolve(request.result);
		});
	}
	async function readCacheRecords(keys) {
		const db = await openCache();
		if (!db) return keys.map(() => null);
		return new Promise((resolve) => {
			try {
				const store = db.transaction("cache", "readonly").objectStore("cache");
				const found = new Array(keys.length).fill(null);
				let left = keys.length;
				if (!left) {
					db.close();
					resolve(found);
					return;
				}
				keys.forEach((key, index) => {
					const get = store.get(key);
					const done = () => {
						left--;
						if (left === 0) {
							db.close();
							resolve(found);
						}
					};
					get.onsuccess = () => {
						found[index] = get.result ?? null;
						done();
					};
					get.onerror = done;
				});
			} catch {
				db.close();
				resolve(keys.map(() => null));
			}
		});
	}
	async function listCacheKeys(prefix) {
		const db = await openCache();
		if (!db) return [];
		return new Promise((resolve) => {
			const keys = [];
			try {
				const range = IDBKeyRange.bound(prefix, prefix + "￿");
				const cursor = db.transaction("cache", "readonly").objectStore("cache").openKeyCursor(range);
				cursor.onsuccess = () => {
					const c = cursor.result;
					if (c) {
						keys.push(String(c.key));
						c.continue();
					} else {
						db.close();
						resolve(keys);
					}
				};
				cursor.onerror = () => {
					db.close();
					resolve(keys);
				};
			} catch {
				db.close();
				resolve(keys);
			}
		});
	}
	var hashedPaths = null;
	var HASHED = /^(.+)\.[0-9a-f]{16,}(\.[A-Za-z0-9]+)$/;
	function gameIndex() {
		return (typeof selfGame !== "undefined" && selfGame ? selfGame["game.assets.storage.AssetStorage"] : null)?.instance?.index ?? null;
	}
	function buildHashedPaths() {
		const found = new Map();
		const index = gameIndex();
		if (!index) return found;
		const seen = new Set();
		const walk = (node, depth) => {
			if (!node || typeof node !== "object" || seen.has(node) || depth > 6) return;
			seen.add(node);
			for (const value of Object.values(node)) if (typeof value === "string") {
				const m = HASHED.exec(value);
				if (m) found.set(m[1] + m[2], value);
			} else if (value && typeof value === "object") walk(value, depth + 1);
		};
		try {
			walk(index, 0);
		} catch (e) {
			console.error(e);
		}
		return found;
	}
	async function readDownloadBase() {
		const db = await openCache();
		if (!db) return null;
		return new Promise((resolve) => {
			try {
				const cursor = db.transaction("cache", "readonly").objectStore("cache").openCursor();
				cursor.onsuccess = () => {
					const record = cursor.result;
					if (!record) {
						db.close();
						resolve(null);
						return;
					}
					const url = String(record.value?.fullUrl ?? "");
					const key = String(record.key ?? "");
					const folder = key.includes("/") ? key.slice(0, key.indexOf("/") + 1) : "";
					const at = folder ? url.indexOf(`/${folder}`) + 1 : 0;
					if (at <= 0) {
						record.continue();
						return;
					}
					db.close();
					const query = url.includes("?") ? url.slice(url.indexOf("?")) : "";
					resolve({
						base: url.slice(0, at),
						query
					});
				};
				cursor.onerror = () => {
					db.close();
					resolve(null);
				};
			} catch {
				db.close();
				resolve(null);
			}
		});
	}
	var fileNames;
	function findFileNames() {
		const index = gameIndex();
		if (!index) return void 0;
		const isName = (key) => /^[\w.-]+\.[A-Za-z0-9]+$/.test(key);
		const seen = new Set();
		const find = (node, depth) => {
			if (!node || typeof node !== "object" || seen.has(node) || depth > 4) return null;
			seen.add(node);
			const keys = Object.keys(node);
			if (keys.length > 1e3 && keys.slice(0, 200).filter(isName).length > 100) return node;
			for (const key of keys.slice(0, 50)) {
				const found = find(node[key], depth + 1);
				if (found) return found;
			}
			return null;
		};
		try {
			return find(index, 0);
		} catch (e) {
			console.error(e);
			return null;
		}
	}
	function hashedPathFor(plainPath) {
		if (fileNames === void 0) fileNames = findFileNames();
		const entry = fileNames?.[plainPath.slice(plainPath.lastIndexOf("/") + 1)];
		if (entry && typeof entry === "object") for (const value of Object.values(entry)) {
			if (typeof value !== "string") continue;
			const m = HASHED.exec(value);
			if (m && m[1] + m[2] === plainPath) return value;
		}
		hashedPaths ??= buildHashedPaths();
		return hashedPaths.get(plainPath);
	}
	var downloadBase;
	async function downloadUrlFor(plainPath) {
		if (downloadBase === void 0) downloadBase = await readDownloadBase();
		const hashed = hashedPathFor(plainPath);
		return hashed && downloadBase ? downloadBase.base + hashed + downloadBase.query : "";
	}
	async function listCachedFiles(prefix) {
		return listCacheKeys(prefix);
	}
	async function listGameFiles(prefix) {
		hashedPaths ??= buildHashedPaths();
		const all = new Set(await listCacheKeys(prefix));
		for (const path of hashedPaths.keys()) if (path.startsWith(prefix)) all.add(path);
		return [...all];
	}
	async function readGameFile(plainPath) {
		const [record] = await readCacheRecords([plainPath]);
		if (record?.data) return new Uint8Array(record.data);
		const url = await downloadUrlFor(plainPath);
		if (!url) return null;
		try {
			const response = await fetch(url);
			return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
		} catch (e) {
			console.error(e);
			return null;
		}
	}
	var Reader = class {
		constructor(bytes, littleEndian) {
			this.bytes = bytes;
			this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
			this.le = littleEndian;
			this.pos = 0;
		}
		u8() {
			return this.view.getUint8(this.pos++);
		}
		u16() {
			const v = this.view.getUint16(this.pos, this.le);
			this.pos += 2;
			return v;
		}
		i16() {
			const v = this.view.getInt16(this.pos, this.le);
			this.pos += 2;
			return v;
		}
		u32() {
			const v = this.view.getUint32(this.pos, this.le);
			this.pos += 4;
			return v;
		}
		f32() {
			const v = this.view.getFloat32(this.pos, this.le);
			this.pos += 4;
			return v;
		}
		take(n) {
			const out = this.bytes.subarray(this.pos, this.pos + n);
			this.pos += n;
			return out;
		}
		str() {
			return new TextDecoder().decode(this.take(this.u16()));
		}
	};
	async function inflate(bytes) {
		const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
		return new Uint8Array(await new Response(stream).arrayBuffer());
	}
	var RSX_FLOAT_PIVOT_VERSION = 538183465;
	var RSX_LONG_COLOR_VERSION = 538186016;
	async function parseRsx(bytes) {
		const reader = new Reader(bytes, bytes[0] === 4);
		if (reader.str() !== "RE$X") throw new Error("rsx: нет заголовка RE$X");
		const asset = {
			version: reader.u32(),
			images: [],
			frames: [],
			clips: [],
			states: [],
			scale9: new Map(),
			text: new Map()
		};
		const readState = (r, id) => {
			const clip = r.u16();
			r.u16();
			const name = r.str();
			const blend = r.u8();
			const colorMode = r.u8();
			r.u16();
			let alpha = 1;
			if (colorMode === 1) alpha = r.f32();
			else if (colorMode === 2) r.u32();
			else if (colorMode === 3) r.take(4 * (asset.version < RSX_LONG_COLOR_VERSION ? 8 : 20));
			let matrix = null;
			if (r.u8() === 33) matrix = [
				r.f32(),
				r.f32(),
				r.f32(),
				r.f32(),
				r.f32(),
				r.f32()
			];
			asset.states[id] = {
				clip,
				name: name.startsWith("instance") ? "" : name,
				blend,
				alpha,
				matrix
			};
		};
		const readExtensions = (r) => {
			const types = {};
			const typeCount = r.u16();
			for (let i = 0; i < typeCount; i++) {
				const key = r.u16();
				types[key] = r.str();
			}
			const count = r.u16();
			for (let i = 0; i < count; i++) {
				const type = types[r.u16()];
				const size = r.u32();
				const end = r.pos + size;
				if (type === "scale9") {
					const n = r.u16();
					for (let j = 0; j < n; j++) {
						const clip = r.u16();
						asset.scale9.set(clip, {
							x: r.u16(),
							y: r.u16(),
							w: r.u16(),
							h: r.u16()
						});
					}
				} else if (type === "textfield") {
					const n = r.u16();
					for (let j = 0; j < n; j++) {
						const clip = r.u16();
						const field = r.str();
						const font = r.str();
						const size = r.u16() / 100;
						const color = "#" + (r.u32() & 16777215).toString(16).padStart(6, "0");
						const align = r.u8();
						r.u8();
						asset.text.set(clip, {
							field,
							font,
							size,
							color,
							align
						});
					}
				}
				r.pos = end;
			}
		};
		const readChunks = async (r, end) => {
			while (r.pos < end) {
				const type = r.u16();
				const length = r.u32();
				const stop = r.pos + length;
				switch (type) {
					case 2: {
						const raw = await inflate(r.take(length));
						const inner = new Reader(raw, r.le);
						await readChunks(inner, raw.length);
						break;
					}
					case 256: {
						const id = r.u16();
						const kind = r.u8();
						const data = new Reader(r.take(length - 3), r.le);
						asset.images[id] = { file: kind === 9 ? data.str() : "" };
						break;
					}
					case 512:
					case 513: {
						const id = r.u16();
						const image = r.u16();
						const rect = {
							x: r.i16(),
							y: r.i16(),
							w: r.i16(),
							h: r.i16()
						};
						const pivotX = asset.version === RSX_FLOAT_PIVOT_VERSION ? Math.trunc(2 * r.f32()) : r.i16();
						const pivotY = asset.version === RSX_FLOAT_PIVOT_VERSION ? Math.trunc(2 * r.f32()) : r.i16();
						const frame = {
							image,
							rect,
							dx: 0,
							dy: 0,
							fullW: rect.w,
							fullH: rect.h,
							ax: 0,
							ay: 0
						};
						if (type === 513) {
							frame.dx = -r.i16();
							frame.dy = -r.i16();
							frame.fullW = r.i16();
							frame.fullH = r.i16();
						}
						frame.ax = (pivotX + rect.w) / 2 + frame.dx;
						frame.ay = (pivotY + rect.h) / 2 + frame.dy;
						asset.frames[id] = frame;
						break;
					}
					case 768: {
						const id = r.u16();
						const className = r.str();
						r.u8();
						const flags = r.u8();
						const n = r.u16();
						if (flags & 1) r.str();
						if (flags & 2) r.str();
						const frames = [];
						for (let i = 0; i < n; i++) {
							const t = r.u8();
							if (t === 17) frames.push({ piece: r.u16() });
							else if (t === 18 || t === 19) {
								const k = r.u16();
								const states = [];
								for (let j = 0; j < k; j++) states.push(t === 18 ? r.u16() : r.u32());
								frames.push({ states });
							}
						}
						asset.clips[id] = {
							id,
							className,
							frames
						};
						break;
					}
					case 1024:
						readState(r, r.u16());
						break;
					case 4352:
						readState(r, r.u32());
						break;
					case 4096: readExtensions(r);
				}
				r.pos = stop;
			}
		};
		await readChunks(reader, bytes.length - 4);
		return asset;
	}
	var GUI_FILES$1 = ["dialog_basic"];
	var RENDER_SCALE = 2;
	var MAX_DEPTH = 16;
	var GUI_FPS = 60;
	var BLEND_MODES = [
		"source-over",
		"source-over",
		"source-over",
		"screen",
		"overlay",
		"multiply",
		"lighten",
		"source-over",
		"source-over",
		"hard-light",
		"destination-out",
		"difference",
		"darken",
		"destination-in",
		"lighter"
	];
	var assets = new Map();
	var rendered = new Map();
	var fullFrames = new Map();
	async function loadGameGui(extra = []) {
		const files = [...new Set([...GUI_FILES$1, ...extra])];
		const list = (await Promise.all(files.map((file) => {
			let asset = assets.get(file);
			if (!asset) {
				asset = loadAsset(file).catch((e) => (console.error(e), null));
				assets.set(file, asset);
			}
			return asset;
		}))).filter(Boolean);
		return list.length ? { assets: list } : null;
	}
	async function loadAsset(file) {
		const base = file.includes("/") ? file : `js/gui/${file}`;
		const bytes = await readGameFile(`${base}.rsx`);
		if (!bytes) return null;
		const asset = await parseRsx(bytes);
		asset.file = base.split("/").pop();
		const pattern = new RegExp(`^${base}(\\d+)\\.(png|avif|webp|jpg)$`);
		const sheetsOf = (paths) => paths.map((path) => pattern.exec(path)).filter(Boolean).sort((a, b) => Number(a[1]) - Number(b[1]));
		const cached = sheetsOf(await listCachedFiles(base));
		const sheets = asset.images.every((_, i) => Number(cached[i]?.[1]) === i) ? cached : sheetsOf(await listGameFiles(base));
		asset.sheets = [];
		for (let i = 0; i < asset.images.length; i++) {
			const match = sheets[i];
			const data = match ? await readGameFile(match[0]) : null;
			asset.sheets[i] = data ? await createImageBitmap(new Blob([data], { type: `image/${match[2]}` })) : null;
		}
		asset.byName = new Map();
		for (const clip of asset.clips) if (clip && clip.frames.length && !asset.byName.has(clip.className)) asset.byName.set(clip.className, clip);
		return asset;
	}
	function findClip(library, name, prefer) {
		const first = typeof prefer === "string" ? library.assets.find((a) => a.file === prefer) : prefer;
		for (const asset of first ? [first, ...library.assets] : library.assets) {
			const clip = asset.byName.get(name);
			if (clip) return {
				asset,
				clip
			};
		}
		return null;
	}
	var IDENTITY = [
		1,
		0,
		0,
		1,
		0,
		0
	];
	var mul = (m, n) => [
		m[0] * n[0] + m[2] * n[1],
		m[1] * n[0] + m[3] * n[1],
		m[0] * n[2] + m[2] * n[3],
		m[1] * n[2] + m[3] * n[3],
		m[0] * n[4] + m[2] * n[5] + m[4],
		m[1] * n[4] + m[3] * n[5] + m[5]
	];
	function walk(ctx, asset, clip, matrix, alpha, blend, depth) {
		if (!clip || depth > MAX_DEPTH || ctx.exclude?.includes(clip.className)) return;
		const first = clip.frames.length ? clip.frames[ctx.frame % clip.frames.length] : null;
		if (!first) {
			if (/^(text_|marker_)/.test(clip.className)) return;
			const ref = findClip(ctx.library, clip.className, asset);
			if (ref && ref.clip !== clip) walk(ctx, ref.asset, ref.clip, matrix, alpha, blend, depth + 1);
			return;
		}
		if (first.piece !== void 0) {
			const frame = asset.frames[first.piece];
			if (frame && alpha > 0) ctx.visit(asset, frame, asset.scale9.get(clip.id), matrix, alpha, blend);
			return;
		}
		for (const id of first.states ?? []) {
			const state = asset.states[id];
			if (!state || depth === 0 && ctx.pick && !ctx.pick(state.name)) continue;
			const child = state.matrix ? mul(matrix, state.matrix) : matrix;
			walk(ctx, asset, asset.clips[state.clip], child, alpha * state.alpha, state.blend || blend, depth + 1);
		}
	}
	var stretched = (grid, m, scale) => grid && Math.abs(m[1]) + Math.abs(m[2]) < .001 && (Math.abs(m[0] - scale) > .001 || Math.abs(m[3] - scale) > .001);
	function frameBox(frame, m) {
		const xs = [];
		const ys = [];
		const x0 = -frame.ax;
		const y0 = -frame.ay;
		for (const [x, y] of [
			[x0, y0],
			[x0 + frame.fullW, y0],
			[x0, y0 + frame.fullH],
			[x0 + frame.fullW, y0 + frame.fullH]
		]) {
			xs.push(m[0] * x + m[2] * y + m[4]);
			ys.push(m[1] * x + m[3] * y + m[5]);
		}
		return [
			Math.min(...xs),
			Math.min(...ys),
			Math.max(...xs),
			Math.max(...ys)
		];
	}
	function fullFrame(asset, frame) {
		const key = `${asset.file}:${asset.frames.indexOf(frame)}`;
		if (!fullFrames.has(key)) {
			const canvas = document.createElement("canvas");
			canvas.width = frame.fullW;
			canvas.height = frame.fullH;
			const sheet = asset.sheets[frame.image];
			if (sheet) {
				const r = frame.rect;
				canvas.getContext("2d").drawImage(sheet, r.x, r.y, r.w, r.h, frame.dx, frame.dy, r.w, r.h);
			}
			fullFrames.set(key, canvas);
		}
		return fullFrames.get(key);
	}
	function drawFrame(g, asset, frame, grid, m, alpha, blend, scale) {
		const sheet = asset.sheets[frame.image];
		if (!sheet) return;
		g.globalAlpha = Math.min(1, alpha);
		g.globalCompositeOperation = BLEND_MODES[blend] ?? "source-over";
		const r = frame.rect;
		if (!stretched(grid, m, scale)) {
			g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
			g.drawImage(sheet, r.x, r.y, r.w, r.h, frame.dx - frame.ax, frame.dy - frame.ay, r.w, r.h);
			return;
		}
		const src = fullFrame(asset, frame);
		const W = frame.fullW * m[0];
		const H = frame.fullH * m[3];
		let left = grid.x * scale;
		let right = (frame.fullW - grid.x - grid.w) * scale;
		let top = grid.y * scale;
		let bottom = (frame.fullH - grid.y - grid.h) * scale;
		if (left + right > W) {
			const k = W / (left + right);
			left *= k;
			right *= k;
		}
		if (top + bottom > H) {
			const k = H / (top + bottom);
			top *= k;
			bottom *= k;
		}
		const sx = [
			0,
			grid.x,
			grid.x + grid.w,
			frame.fullW
		];
		const sy = [
			0,
			grid.y,
			grid.y + grid.h,
			frame.fullH
		];
		const dx = [
			0,
			left,
			W - right,
			W
		];
		const dy = [
			0,
			top,
			H - bottom,
			H
		];
		g.setTransform(1, 0, 0, 1, m[4] - m[0] * frame.ax - m[2] * frame.ay, m[5] - m[1] * frame.ax - m[3] * frame.ay);
		for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
			const sw = sx[i + 1] - sx[i];
			const sh = sy[j + 1] - sy[j];
			const dw = dx[i + 1] - dx[i];
			const dh = dy[j + 1] - dy[j];
			if (sw > 0 && sh > 0 && dw > 0 && dh > 0) g.drawImage(src, sx[i], sy[j], sw, sh, dx[i], dy[j], dw, dh);
		}
	}
	function renderFrames(library, name, frames, opts) {
		const { width = 0, height = 0, scale = 1, only = null, hide = null, exclude = null, file = null, renderScale = RENDER_SCALE, format = "png" } = opts;
		const hit = findClip(library, name, file);
		if (!hit) return null;
		const pick = only ? (n) => only.includes(n) : hide ? (n) => !hide.includes(n) : null;
		const box = [
			Infinity,
			Infinity,
			-Infinity,
			-Infinity
		];
		const grow = (asset, frame, grid, m) => {
			const b = frameBox(frame, m);
			box[0] = Math.min(box[0], b[0]);
			box[1] = Math.min(box[1], b[1]);
			box[2] = Math.max(box[2], b[2]);
			box[3] = Math.max(box[3], b[3]);
		};
		for (const frame of frames) walk({
			library,
			frame,
			pick,
			exclude,
			visit: grow
		}, hit.asset, hit.clip, IDENTITY, 1, 0, 0);
		if (!(box[0] < box[2] && box[1] < box[3])) return null;
		const naturalW = box[2] - box[0];
		const naturalH = box[3] - box[1];
		const kx = width ? width / naturalW : scale;
		const ky = height ? height / naturalH : scale;
		const W = naturalW * kx;
		const H = naturalH * ky;
		const cellW = Math.max(1, Math.ceil(W * renderScale));
		const cellH = Math.max(1, Math.ceil(H * renderScale));
		const canvas = document.createElement("canvas");
		canvas.width = cellW * frames.length;
		canvas.height = cellH;
		const g = canvas.getContext("2d");
		frames.forEach((frame, index) => {
			const base = [
				kx * renderScale,
				0,
				0,
				ky * renderScale,
				index * cellW - box[0] * kx * renderScale,
				-box[1] * ky * renderScale
			];
			const visit = (asset, piece, grid, m, alpha, blend) => drawFrame(g, asset, piece, grid, m, alpha, blend, renderScale);
			walk({
				library,
				frame,
				pick,
				exclude,
				visit
			}, hit.asset, hit.clip, base, 1, 0, 0);
		});
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.globalAlpha = 1;
		g.globalCompositeOperation = "source-over";
		return {
			url: format === "jpeg" ? canvas.toDataURL("image/jpeg", .85) : canvas.toDataURL("image/png"),
			width: W,
			height: H,
			x: box[0] * kx,
			y: box[1] * ky,
			count: frames.length
		};
	}
	function renderGui(library, name, opts = {}) {
		if (!library) return null;
		const key = JSON.stringify([name, opts]);
		if (!rendered.has(key)) rendered.set(key, renderFrames(library, name, [0], opts));
		return rendered.get(key);
	}
	function renderGuiAnimation(library, name, opts = {}) {
		if (!library) return null;
		const key = JSON.stringify([
			"anim",
			name,
			opts
		]);
		if (!rendered.has(key)) {
			const hit = findClip(library, name, opts.file ?? null);
			const total = opts.frames || hit?.clip.frames.length || 1;
			const every = Math.max(1, opts.every ?? 1);
			const list = [];
			for (let f = 0; f < total; f += every) list.push(f);
			const result = hit ? renderFrames(library, name, list, opts) : null;
			rendered.set(key, result ? {
				...result,
				duration: total / GUI_FPS
			} : null);
		}
		return rendered.get(key);
	}
	var SHADOW_DY = 2;
	var SHADOW_ALPHA = .5;
	var DROP_DY = 2;
	var DROP_ALPHA = .3;
	var CAP_HEIGHT = .711;
	var isObj = (v) => typeof v === "object" && v !== null;
	var gameClass = (name) => {
		const value = typeof selfGame !== "undefined" && selfGame ? selfGame[name] : void 0;
		return typeof value === "function" ? value : null;
	};
	var numbersOf = (o) => Object.values(o).filter((v) => typeof v === "number");
	var fieldOf = (o, test) => Object.values(o).find(test);
	var cached = new Map();
	function gameFont(size, multiline = false, name = "Roboto Condensed") {
		const key = `${name}:${size}:${multiline}`;
		const known = cached.get(key);
		if (known) return known;
		try {
			const found = findFont(name, size, multiline);
			if (found) cached.set(key, found);
			return found;
		} catch (e) {
			console.error(e);
			return null;
		}
	}
	function findFont(name, size, multiline) {
		const AssetStorage = gameClass("game.assets.storage.AssetStorage");
		const FontAssetStorage = gameClass("game.assets.storage.FontAssetStorage");
		const BitmapFont = gameClass("starling.text.BitmapFont");
		const SubTexture = gameClass("starling.textures.SubTexture");
		const ConcreteTexture = gameClass("starling.textures.ConcreteTexture");
		const BitmapData = gameClass("openfl.display.BitmapData");
		const Rectangle = gameClass("openfl.geom.Rectangle");
		if (!AssetStorage || !FontAssetStorage || !BitmapFont || !SubTexture || !ConcreteTexture || !BitmapData || !Rectangle) return null;
		const storage = Object.values(AssetStorage).find((v) => v instanceof FontAssetStorage);
		if (!isObj(storage)) return null;
		const isFont = (v) => v instanceof BitmapFont && Object.values(v).includes(name);
		const copy = Object.values(storage).filter(isFont).map((font) => {
			const [, native = 0, lineHeight = 0, own = 0] = numbersOf(font);
			return {
				font,
				native,
				lineHeight,
				own
			};
		}).filter((c) => c.own === size).sort((a, b) => multiline ? a.lineHeight - b.lineHeight : b.lineHeight - a.lineHeight)[0];
		if (!copy) return null;
		const { font, native, lineHeight } = copy;
		const isSub = (v) => v instanceof SubTexture;
		const isRect = (v) => v instanceof Rectangle;
		const placeOf = (sub) => {
			const region = fieldOf(sub, isRect);
			if (!region) return null;
			let x = region.x;
			let y = region.y;
			let parent = Object.values(sub).find((v) => isSub(v) || v instanceof ConcreteTexture);
			while (isSub(parent)) {
				const r = fieldOf(parent, isRect);
				if (!r) return null;
				x += r.x;
				y += r.y;
				parent = Object.values(parent).find((v) => (isSub(v) || v instanceof ConcreteTexture) && v !== parent);
			}
			return isObj(parent) && parent instanceof ConcreteTexture ? {
				x,
				y,
				w: region.width,
				h: region.height,
				root: parent
			} : null;
		};
		const fontTexture = fieldOf(font, isSub);
		const fontPlace = fontTexture ? placeOf(fontTexture) : null;
		if (!fontTexture || !fontPlace) return null;
		const atlas = findImage(fontPlace.root, BitmapData);
		if (!atlas) return null;
		const charStore = Object.values(font).filter(isObj).flatMap((m) => [m, ...Object.values(m).filter(isObj)]).find((s) => {
			const sample = s[72] ?? s[65];
			return isObj(sample) && Object.values(sample).some(isSub);
		});
		if (!charStore) return null;
		const glyphs = new Map();
		for (const [key, entry] of Object.entries(charStore)) {
			const code = Number(key);
			if (!Number.isInteger(code) || !isObj(entry)) continue;
			const nums = numbersOf(entry);
			const sub = fieldOf(entry, isSub);
			if (!sub || nums.length < 4 || nums[0] !== code) continue;
			const sx = fieldOf(sub, isRect);
			if (!sx) continue;
			const kerning = new Map();
			const kernMap = Object.values(entry).find((v) => isObj(v) && !isSub(v));
			if (isObj(kernMap)) {
				const store = [kernMap, ...Object.values(kernMap).filter(isObj)].find((s) => Object.keys(s).some((k) => Number.isInteger(Number(k))));
				if (store) {
					for (const [k, v] of Object.entries(store)) if (typeof v === "number") kerning.set(Number(k), v);
				}
			}
			glyphs.set(code, {
				sx: fontPlace.x + sx.x,
				sy: fontPlace.y + sx.y,
				sw: sx.width,
				sh: sx.height,
				xOffset: nums[1],
				yOffset: nums[2],
				xAdvance: nums[3],
				kerning
			});
		}
		const H = glyphs.get(72);
		const ink = H ? inkRows(atlas, H) : null;
		if (!ink || !native || lineHeight < native * .75 || lineHeight > native * 1.5) return null;
		if (Math.abs(native - (ink.bottom - ink.top) / CAP_HEIGHT) > 3) return null;
		return {
			atlas,
			size: native,
			lineHeight,
			glyphs
		};
	}
	function findImage(root, BitmapData) {
		const data = Object.values(root).find((v) => v instanceof BitmapData);
		const sizes = numbersOf(root);
		const visit = (o, depth) => {
			if (!isObj(o) || depth > 3) return null;
			for (const v of Object.values(o)) {
				if ((v instanceof HTMLCanvasElement || v instanceof HTMLImageElement) && sizes.includes(v.width) && sizes.includes(v.height)) return v;
				const deeper = isObj(v) && !(v instanceof Node) ? visit(v, depth + 1) : null;
				if (deeper) return deeper;
			}
			return null;
		};
		return visit(data, 0);
	}
	function inkRows(atlas, g) {
		const probe = document.createElement("canvas");
		probe.width = Math.ceil(g.sw);
		probe.height = Math.ceil(g.sh);
		const ctx = probe.getContext("2d", { willReadFrequently: true });
		if (!ctx) return null;
		ctx.drawImage(atlas, g.sx, g.sy, g.sw, g.sh, 0, 0, g.sw, g.sh);
		const { data, width, height } = ctx.getImageData(0, 0, probe.width, probe.height);
		let top = -1;
		let bottom = -1;
		for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 128) {
			if (top < 0) top = y;
			bottom = y + 1;
			break;
		}
		return top < 0 ? null : {
			top: g.yOffset + top,
			bottom: g.yOffset + bottom
		};
	}
	function gameFontHas(font, text) {
		for (const ch of text) if (!font.glyphs.has(ch.codePointAt(0))) return false;
		return true;
	}
	var SHEET_WIDTH = 2048;
	function paintGameTexts(items) {
		const lines = items.map(lineOf);
		const ready = lines.filter((line) => line !== null);
		if (!ready.length) return lines.map(Boolean);
		const gap = Math.ceil(Math.max(SHADOW_DY, DROP_DY) * Math.max(1, ...ready.map((line) => line.opts.scale))) + 2;
		const placed = [];
		let x = 0;
		let y = 0;
		let rowH = 0;
		let width = 1;
		for (const line of ready) {
			if (x && x + line.W > SHEET_WIDTH) {
				x = 0;
				y += rowH + gap;
				rowH = 0;
			}
			placed.push({
				line,
				rx: x,
				ry: y
			});
			x += line.W + gap;
			rowH = Math.max(rowH, line.H);
			width = Math.max(width, x);
		}
		const height = y + rowH;
		const sheet = () => {
			const c = document.createElement("canvas");
			c.width = width;
			c.height = height;
			return c.getContext("2d");
		};
		const black = sheet();
		const colored = sheet();
		for (const { line, rx, ry } of placed) {
			drawGlyphs(black, line, rx, ry);
			drawGlyphs(colored, line, rx, ry);
		}
		black.globalCompositeOperation = "source-in";
		black.fillStyle = "#000";
		black.fillRect(0, 0, width, height);
		colored.globalCompositeOperation = "source-in";
		const byColor = new Map();
		for (const item of placed) byColor.set(item.line.opts.color, [...byColor.get(item.line.opts.color) ?? [], item]);
		for (const [color, group] of byColor) {
			colored.save();
			colored.beginPath();
			for (const { line, rx, ry } of group) colored.rect(rx, ry, line.W, line.H);
			colored.clip();
			colored.fillStyle = color;
			colored.fillRect(0, 0, width, height);
			colored.restore();
		}
		const drops = placed.filter(({ line }) => line.opts.drop);
		let silhouette = null;
		if (drops.length) {
			silhouette = sheet();
			for (const { line, rx, ry } of drops) {
				silhouette.save();
				silhouette.setTransform(1, 0, 0, 1, rx, ry);
				silhouette.beginPath();
				silhouette.rect(0, 0, line.W, line.H);
				silhouette.clip();
				withShadow(silhouette, black.canvas, black.canvas, line, rx, ry);
				silhouette.restore();
			}
		}
		for (const { line, rx, ry } of placed) {
			const { canvas, W, H, opts } = line;
			canvas.width = W;
			canvas.height = H;
			const ctx = canvas.getContext("2d");
			withShadow(ctx, black.canvas, colored.canvas, line, rx, ry);
			if (opts.drop && silhouette) {
				ctx.globalCompositeOperation = "destination-over";
				ctx.globalAlpha = DROP_ALPHA;
				ctx.drawImage(silhouette.canvas, rx, ry, W, H, 0, DROP_DY * opts.scale, W, H);
				ctx.globalCompositeOperation = "source-over";
				ctx.globalAlpha = 1;
			}
		}
		for (const ctx of [
			black,
			colored,
			silhouette
		]) {
			if (!ctx) continue;
			ctx.canvas.width = 0;
			ctx.canvas.height = 0;
		}
		return lines.map(Boolean);
	}
	function drawGlyphs(ctx, line, rx, ry) {
		const { font, k, left, top, quads, W, H } = line;
		const { scale } = line.opts;
		ctx.save();
		ctx.setTransform(1, 0, 0, 1, rx, ry);
		ctx.beginPath();
		ctx.rect(0, 0, W, H);
		ctx.clip();
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = "low";
		for (const { g, x } of quads) ctx.drawImage(font.atlas, g.sx, g.sy, g.sw, g.sh, left + (x + g.xOffset) * k * scale, top + g.yOffset * k * scale, g.sw * k * scale, g.sh * k * scale);
		ctx.restore();
	}
	function withShadow(ctx, black, colored, line, rx, ry) {
		const { W, H, opts } = line;
		ctx.globalAlpha = SHADOW_ALPHA;
		ctx.drawImage(black, rx, ry, W, H, 0, SHADOW_DY * opts.scale, W, H);
		ctx.globalAlpha = 1;
		ctx.drawImage(colored, rx, ry, W, H, 0, 0, W, H);
	}
	function lineOf({ canvas, font, text, opts }) {
		const { size, scale, boxX, boxY, boxW, boxH, width, height, place = "center" } = opts;
		const k = size / font.size;
		const layout = (value) => {
			const quads = [];
			let x = 0;
			let prev = 0;
			for (const ch of value) {
				const code = ch.codePointAt(0);
				const g = font.glyphs.get(code);
				if (!g) return null;
				x += g.kerning.get(prev) ?? 0;
				quads.push({
					g,
					x
				});
				x += g.xAdvance;
				prev = code;
			}
			return {
				quads,
				width: x * k
			};
		};
		let line = layout(text);
		if (!line) return null;
		for (let cut = text.length - 1; line.width > boxW && cut > 0; cut--) {
			const shorter = layout(text.slice(0, cut).trimEnd() + "...");
			if (!shorter) return null;
			line = shorter;
		}
		const lineBox = font.lineHeight * k;
		const free = boxW - line.width;
		const dx = place === "anchor" ? boxW / 2 - Math.round(Math.ceil(line.width) / 2) : place === "top" ? Math.round(free / 2) : place === "left" ? 0 : free / 2;
		const dy = place === "anchor" ? boxH / 2 - Math.round(lineBox / 2) : place === "top" ? 0 : (boxH - lineBox) / 2;
		return {
			canvas,
			font,
			opts,
			k,
			W: Math.max(1, Math.round(width)),
			H: Math.max(1, Math.round(height)),
			left: boxX + dx * scale,
			top: boxY + dy * scale,
			quads: line.quads
		};
	}
	var OVERLAY_SYMBOL = "popup_overlay";
	var GAME_STAGE = {
		w: 1400,
		h: 640
	};
	var TEXT_MARGIN = 4;
	var SCROLL_TRACK = "slider_bg_10_10_1";
	var SCROLL_THUMB = "slider_but_10_10_1";
	var SCROLL_W = 17;
	var THUMB_MIN = 21;
	function scrollThumb(track, view, content, top) {
		const range = content - view;
		if (!(range > 1) || !(track > 0) || !(view > 0)) return null;
		const height = Math.min(track, Math.max(THUMB_MIN, Math.round(track * view / content)));
		return {
			top: Math.round((track - height) * Math.min(Math.max(top, 0), range) / range),
			height
		};
	}
	function decodeHtml(value) {
		const area = document.createElement("textarea");
		area.innerHTML = value;
		return area.value;
	}
	var fallbackText = (size, color) => `font-family: 'Roboto Condensed', 'Arial Narrow', sans-serif; font-weight: 700; font-size: ${size}px; color: ${color}; text-shadow: 0 1px 1px rgba(0, 0, 0, 0.75), 0 2px 4px rgba(0, 0, 0, 0.5);`;
	var baseCss = (id, zIndex, stageW, stageH) => `
#${id} { position: fixed; inset: 0; z-index: ${zIndex}; background: radial-gradient(ellipse at 50% 35%, #3a2414 0%, #190e08 55%, #0c0704 100%); display: flex; align-items: center; justify-content: center; user-select: none; }
#${id} .nxStage { position: relative; width: ${stageW}px; height: ${stageH}px; flex: none; transform-origin: 0 0; }
#${id} .nxP, #${id} .nxT, #${id} .nxBox, #${id} .nxList { position: absolute; box-sizing: border-box; }
#${id} .nxP { background-size: 100% 100%; background-repeat: no-repeat; }
#${id} .nxT { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
#${id} .nxBox { cursor: pointer; }
#${id} .nxNoHit { pointer-events: none; }
#${id} .nxList { overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; scrollbar-color: #c49359 #190e08; }
#${id} .nxList.nxOwnScroll { scrollbar-width: none; }
#${id} .nxList.nxOwnScroll::-webkit-scrollbar { display: none; }
#${id} .nxScroll { position: absolute; width: ${SCROLL_W}px; cursor: pointer; touch-action: none; }
#${id} .nxItem .nxHover { opacity: 0; }
#${id} .nxItem:hover .nxHover { opacity: 1; }
#${id} .nxItem:hover .nxIdle { opacity: 0; }
#${id} .nxAnim { background-repeat: no-repeat; animation-name: nxStrip; animation-iteration-count: infinite; }
#${id} .nxBackdrop { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; pointer-events: none; }
#${id}.nxHidden { visibility: hidden; }
@keyframes nxStrip { from { background-position-x: 0%; } to { background-position-x: 100%; } }
`;
	var openWindows = new Map();
	function openGameWindow({ id, zIndex, stageW: initialW, stageH: initialH, maxScale, library }) {
		let stageW = initialW;
		let stageH = initialH;
		openWindows.get(id)?.();
		const root = document.createElement("div");
		root.id = id;
		const baseStyle = document.createElement("style");
		baseStyle.textContent = baseCss(id, zIndex, stageW, stageH);
		const artStyle = document.createElement("style");
		const holder = document.createElement("div");
		const stage = document.createElement("div");
		stage.className = "nxStage";
		holder.append(stage);
		const backdrop = document.createElement("canvas");
		backdrop.className = "nxBackdrop";
		root.append(baseStyle, artStyle, backdrop, holder);
		document.body.append(root);
		const renderHooks = [];
		const closeHooks = [];
		let scale = 1;
		const classes = new Map();
		const addRule = (rule) => {
			const sheet = artStyle.sheet;
			if (sheet) sheet.insertRule(rule, sheet.cssRules.length);
			else artStyle.append(rule);
		};
		const addClass = (key, url) => {
			if (!classes.has(key)) {
				const cls = `nxC${classes.size}`;
				classes.set(key, cls);
				addRule(`#${id} .${cls} { background-image: url("${url}"); }`);
			}
			return classes.get(key);
		};
		const art = (symbol, opts = {}) => {
			const r = renderGui(library, symbol, opts);
			return r ? {
				...r,
				cls: addClass(JSON.stringify([symbol, opts]), r.url)
			} : null;
		};
		const pic = (key, url) => url ? addClass(key, url) : "";
		const animClass = (symbol, opts) => {
			const r = renderGuiAnimation(library, symbol, opts);
			if (!r || r.count < 2) return null;
			const key = JSON.stringify([
				"anim",
				symbol,
				opts
			]);
			if (!classes.has(key)) {
				const cls = `nxC${classes.size}`;
				classes.set(key, cls);
				addRule(`#${id} .${cls} { background-image: url("${r.url}"); background-size: ${r.count * 100}% 100%; animation-duration: ${r.duration}s; animation-timing-function: steps(${r.count}, jump-none); }`);
			}
			return {
				...r,
				cls: classes.get(key)
			};
		};
		const anim = ([symbol, opts], x, y, { center = false, cls = "", style = "" } = {}) => {
			const a = animClass(symbol, opts);
			if (!a) return "";
			const left = center ? x - a.width / 2 : x + a.x;
			const top = center ? y - a.height : y + a.y;
			const phase = performance.now() / 1e3 % a.duration;
			return `<div class="nxP nxAnim ${a.cls} ${cls}" style="left: ${left}px; top: ${top}px; width: ${a.width}px; height: ${a.height}px; animation-delay: -${phase.toFixed(3)}s; ${style}"></div>`;
		};
		const piece = (symbol, x, y, { render = {}, size = null, fallback = "", inner = "", attrs = "", cls = "", style = "" } = {}) => {
			const a = art(symbol, render);
			if (a) return `<div ${attrs} class="nxP ${a.cls} ${cls}" style="left: ${x + a.x}px; top: ${y + a.y}px; width: ${a.width}px; height: ${a.height}px; ${style}"></div>`;
			if (!fallback || !size) return "";
			return `<div ${attrs} class="nxP ${cls}" style="left: ${x}px; top: ${y}px; width: ${size[0]}px; height: ${size[1]}px; ${fallback} ${style}">${inner}</div>`;
		};
		const cover = (symbol, fallback, attrs = "") => {
			const a = art(symbol, { renderScale: 1 });
			return `<div ${attrs} data-cover="1" class="nxP ${a?.cls ?? ""}" style="${a ? "" : `inset: 0; ${fallback}`}"></div>`;
		};
		const fonts = new Map();
		const fontOf = (size) => {
			if (!fonts.has(size)) fonts.set(size, gameFont(size));
			return fonts.get(size) ?? null;
		};
		const label = (value, x, y, w, h, size, color, extra = "", { place = "center", drop = false } = {}) => {
			const raw = value.includes("<") ? null : decodeHtml(value);
			const font = fontOf(size);
			if (font && raw !== null && gameFontHas(font, raw)) return `<canvas class="nxT nxText" data-text="${escapeAttr(raw)}" data-size="${size}" data-color="${color}" data-place="${place}"${drop ? " data-drop" : ""} data-box="${x},${y},${w},${h}" style="left: ${x}px; top: ${y}px; width: ${w}px; height: ${h}px; ${extra}"></canvas>`;
			const lh = Math.max(h, Math.round(size * 1.4));
			return `<div class="nxT" style="left: ${x}px; top: ${y - (lh - h) / 2}px; width: ${w}px; height: ${lh}px; line-height: ${lh}px; text-align: center; ${fallbackText(size, color)} ${extra}">${value}</div>`;
		};
		const paintTexts = (container = stage) => {
			const canvases = (Array.isArray(container) ? container : [container]).flatMap((part) => [...part.querySelectorAll("canvas.nxText")]);
			const boxes = canvases.map((el) => {
				const [x = 0, y = 0, w = 0, h = 0] = (el.dataset.box ?? "").split(",").map(Number);
				el.style.left = `${x}px`;
				el.style.top = `${y}px`;
				el.style.width = `${w}px`;
				el.style.height = `${h}px`;
				return {
					x,
					y,
					w,
					h
				};
			});
			const rects = canvases.map((el) => el.getBoundingClientRect());
			const margin = Math.ceil(TEXT_MARGIN * scale);
			const items = [];
			const places = [];
			canvases.forEach((el, index) => {
				const size = Number(el.dataset.size);
				const font = fontOf(size);
				if (!font) return;
				const box = boxes[index];
				const rect = rects[index];
				const below = margin + Math.ceil(Math.max(0, font.lineHeight * size / font.size - box.h) * scale);
				const x0 = Math.floor(rect.left) - margin;
				const y0 = Math.floor(rect.top) - margin;
				const width = Math.ceil(rect.right) + margin - x0;
				const height = Math.ceil(rect.bottom) + below - y0;
				items.push({
					canvas: el,
					font,
					text: el.dataset.text ?? "",
					opts: {
						size,
						color: el.dataset.color ?? "#fff",
						scale,
						boxX: rect.left - x0,
						boxY: rect.top - y0,
						boxW: box.w,
						boxH: box.h,
						width,
						height,
						place: el.dataset.place ?? "center",
						drop: el.dataset.drop !== void 0
					}
				});
				places.push(() => {
					el.style.left = `${box.x + (x0 - rect.left) / scale}px`;
					el.style.top = `${box.y + (y0 - rect.top) / scale}px`;
					el.style.width = `${width / scale}px`;
					el.style.height = `${height / scale}px`;
				});
			});
			paintGameTexts(items);
			for (const place of places) place();
			paintInputTexts((Array.isArray(container) ? container : [container]).flatMap((part) => [...part.querySelectorAll("canvas.nxInputText")]));
		};
		const paintInputTexts = (canvases) => {
			const boxes = canvases.map((el) => {
				const [x = 0, y = 0, w = 0, h = 0] = (el.dataset.box ?? "").split(",").map(Number);
				el.style.left = `${x}px`;
				el.style.top = `${y}px`;
				el.style.width = `${w}px`;
				el.style.height = `${h}px`;
				return {
					x,
					y
				};
			});
			const rects = canvases.map((el) => el.getBoundingClientRect());
			canvases.forEach((el, index) => {
				const box = boxes[index];
				const rect = rects[index];
				const x0 = Math.floor(rect.left);
				const y0 = Math.floor(rect.top);
				const width = Math.max(1, Math.ceil(rect.right) - x0);
				const height = Math.max(1, Math.ceil(rect.bottom) - y0);
				el.width = width;
				el.height = height;
				el.style.left = `${box.x + (x0 - rect.left) / scale}px`;
				el.style.top = `${box.y + (y0 - rect.top) / scale}px`;
				el.style.width = `${width / scale}px`;
				el.style.height = `${height / scale}px`;
				const ctx = el.getContext("2d");
				const input = el.previousElementSibling;
				const text = input instanceof HTMLInputElement ? input.value : "";
				if (!ctx || !text) return;
				const [padLeft = 0, padRight = 0] = (el.dataset.pad ?? "").split(",").map((v) => Number(v) * scale);
				ctx.font = `400 ${Number(el.dataset.size) * scale}px ${el.dataset.font ?? "sans-serif"}`;
				ctx.fillStyle = el.dataset.color ?? "#fff";
				const metrics = ctx.measureText(text);
				const left = rect.left - x0;
				ctx.beginPath();
				ctx.rect(left + padLeft, 0, rect.width - padLeft - padRight, height);
				ctx.clip();
				const baseline = rect.top - y0 + (rect.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
				ctx.fillText(text, left + padLeft - input.scrollLeft * scale, baseline);
			});
		};
		const overlay = renderGui(library, OVERLAY_SYMBOL, { renderScale: 1 });
		const overlayImage = new Image();
		const gameStageRect = () => {
			const k = Math.max(window.innerWidth / GAME_STAGE.w, window.innerHeight / GAME_STAGE.h);
			return {
				x: (window.innerWidth - GAME_STAGE.w * k) / 2,
				y: (window.innerHeight - GAME_STAGE.h * k) / 2,
				w: GAME_STAGE.w * k,
				h: GAME_STAGE.h * k
			};
		};
		const drawBackdrop = () => {
			if (!overlay || !overlayImage.complete || !overlayImage.naturalWidth) return;
			backdrop.width = window.innerWidth;
			backdrop.height = window.innerHeight;
			const ctx = backdrop.getContext("2d");
			if (!ctx) return;
			const r = gameStageRect();
			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = "low";
			ctx.drawImage(overlayImage, r.x, r.y, r.w, r.h);
		};
		if (overlay) {
			overlayImage.src = overlay.url;
			overlayImage.decode().then(drawBackdrop, () => {});
		}
		const placeCovers = (root = stage) => {
			const covers = [...root.querySelectorAll("[data-cover]")].filter((el) => !el.style.inset);
			if (!covers.length) return;
			const r = gameStageRect();
			const at = holder.getBoundingClientRect();
			for (const el of covers) {
				el.style.left = `${(r.x - at.left) / scale}px`;
				el.style.top = `${(r.y - at.top) / scale}px`;
				el.style.width = `${r.w / scale}px`;
				el.style.height = `${r.h / scale}px`;
			}
		};
		let hidden = false;
		let fitPending = false;
		const fit = () => {
			if (hidden) {
				fitPending = true;
				return;
			}
			scale = Math.min(maxScale, (window.innerWidth - 32) / stageW, (window.innerHeight - 32) / stageH);
			stage.style.transform = `scale(${scale})`;
			holder.style.width = `${stageW * scale}px`;
			holder.style.height = `${stageH * scale}px`;
			drawBackdrop();
			placeCovers();
			paintTexts();
		};
		fit();
		window.addEventListener("resize", fit);
		const ownScroll = Boolean(renderGui(library, SCROLL_TRACK) && renderGui(library, SCROLL_THUMB));
		const scrollBars = new Map();
		const paintBarPart = (el, symbol, height, top) => {
			const a = art(symbol, { height });
			if (!a) return;
			const cls = `nxP ${a.cls}`;
			if (el.className !== cls) el.className = cls;
			el.style.cssText = `left: ${a.x}px; top: ${top + a.y}px; width: ${a.width}px; height: ${a.height}px;`;
		};
		const wireScroll = (list) => {
			if (!ownScroll || scrollBars.has(list)) return;
			list.classList.add("nxOwnScroll");
			const bar = document.createElement("div");
			bar.className = "nxScroll";
			const track = document.createElement("div");
			const thumb = document.createElement("div");
			bar.append(track, thumb);
			list.after(bar);
			let frame = 0;
			const update = () => {
				frame = 0;
				if (!list.isConnected) return stop();
				const view = list.clientHeight;
				const at = scrollThumb(view, view, list.scrollHeight, list.scrollTop);
				bar.style.display = at ? "" : "none";
				if (!at) return;
				bar.style.left = `${list.offsetLeft + list.offsetWidth - SCROLL_W}px`;
				bar.style.top = `${list.offsetTop}px`;
				bar.style.height = `${view}px`;
				paintBarPart(track, SCROLL_TRACK, view, 0);
				paintBarPart(thumb, SCROLL_THUMB, at.height, at.top);
			};
			const schedule = () => {
				if (!frame) frame = requestAnimationFrame(update);
			};
			const mutations = new MutationObserver(schedule);
			mutations.observe(list, {
				childList: true,
				subtree: true,
				attributes: true,
				characterData: true
			});
			const sizes = new ResizeObserver(schedule);
			sizes.observe(list);
			const stop = () => {
				if (frame) cancelAnimationFrame(frame);
				frame = 0;
				mutations.disconnect();
				sizes.disconnect();
				list.removeEventListener("scroll", schedule);
				bar.remove();
				scrollBars.delete(list);
			};
			scrollBars.set(list, stop);
			list.addEventListener("scroll", schedule, { passive: true });
			thumb.addEventListener("pointerdown", (event) => {
				event.preventDefault();
				event.stopPropagation();
				const view = list.clientHeight;
				const at = scrollThumb(view, view, list.scrollHeight, list.scrollTop);
				if (!at || view <= at.height) return;
				const perPoint = (list.scrollHeight - view) / (view - at.height);
				const startY = event.clientY;
				const startTop = list.scrollTop;
				thumb.setPointerCapture(event.pointerId);
				const move = (e) => {
					list.scrollTop = startTop + (e.clientY - startY) / scale * perPoint;
				};
				const up = () => {
					thumb.removeEventListener("pointermove", move);
					thumb.removeEventListener("pointerup", up);
					thumb.removeEventListener("pointercancel", up);
				};
				thumb.addEventListener("pointermove", move);
				thumb.addEventListener("pointerup", up);
				thumb.addEventListener("pointercancel", up);
			});
			bar.addEventListener("pointerdown", (event) => {
				if (event.target === thumb) return;
				event.preventDefault();
				list.scrollTop += (event.clientY < thumb.getBoundingClientRect().top ? -1 : 1) * list.clientHeight;
			});
			bar.addEventListener("wheel", (event) => {
				event.preventDefault();
				list.scrollTop += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
			}, { passive: false });
			update();
		};
		const wireScrolls = (container) => {
			for (const [list, stop] of scrollBars) if (list !== container && !list.isConnected) stop();
			if (container instanceof HTMLElement && container.classList.contains("nxList")) wireScroll(container);
			for (const list of container.querySelectorAll(".nxList")) wireScroll(list);
		};
		let closed = false;
		const close = () => {
			if (closed) return;
			closed = true;
			if (openWindows.get(id) === close) openWindows.delete(id);
			window.removeEventListener("resize", fit);
			for (const stop of scrollBars.values()) stop();
			for (const hook of closeHooks) hook();
			root.remove();
		};
		openWindows.set(id, close);
		const hideHooks = [];
		const showHooks = [];
		const hide = () => {
			if (hidden || closed) return;
			hidden = true;
			root.classList.add("nxHidden");
			backdrop.width = 0;
			backdrop.height = 0;
			for (const hook of hideHooks) hook();
		};
		const show = () => {
			if (!hidden || closed) return;
			hidden = false;
			root.classList.remove("nxHidden");
			if (fitPending) {
				fitPending = false;
				fit();
			} else drawBackdrop();
			for (const hook of showHooks) hook();
		};
		return {
			root,
			stage,
			scale: () => scale,
			art,
			pic,
			piece,
			animClass,
			anim,
			cover,
			fontOf,
			label,
			part: (attrs, html) => `<div ${attrs} style="display: contents;">${html}</div>`,
			paintTexts,
			render: (html, container = stage) => {
				container.innerHTML = html;
				wireScrolls(container);
				for (const hook of renderHooks) hook(container);
				placeCovers(container);
			},
			onRender: (hook) => {
				renderHooks.push(hook);
			},
			onClose: (hook) => {
				closeHooks.push(hook);
			},
			close,
			hide,
			show,
			resize: (width, height) => {
				stageW = width;
				stageH = height;
				baseStyle.textContent = baseCss(id, zIndex, width, height);
				fit();
			},
			onHide: (hook) => {
				hideHooks.push(hook);
			},
			onShow: (hook) => {
				showHooks.push(hook);
			}
		};
	}
	var MEDIUM = {
		green: {
			symbol: "green_labeled_button_140",
			field: [
				14,
				13,
				113,
				25
			],
			color: "#e4ff4c",
			fallback: "background: linear-gradient(180deg, #5cc234, #2f7d18); border-radius: 8px;"
		},
		boring: {
			symbol: "boring_buttonClip_140",
			field: [
				12,
				12,
				115,
				25
			],
			color: "#fce5b7",
			fallback: "background: linear-gradient(180deg, #8a6a44, #4a3018); border-radius: 8px;"
		}
	};
	function mediumButton(win, kind, x, y, text, attrs = "") {
		const { symbol, field, color, fallback } = MEDIUM[kind];
		const [fx, fy, fw, fh] = field;
		return win.piece(symbol, x, y, {
			size: [140, 48],
			fallback,
			attrs,
			cls: "nxBox"
		}) + win.label(text, x + fx, y + fy, fw, fh, 18, color, "", { place: "top" });
	}
	var WIN_ID$2 = "nxConfirmWindow";
	var Z$1 = 10060;
	var STAGE_W$4 = 640;
	var STAGE_H$3 = 360;
	var MAX_SCALE$3 = 1;
	var FRAME = {
		x: 7,
		y: 41,
		w: 626,
		h: 312
	};
	var HEADER_W$3 = 360;
	var C$3 = {
		title: "#ffcf84",
		text: "#f8e8c1"
	};
	var CLICK_GUARD_MS$1 = 400;
	async function confirmWindow(options) {
		const win = openGameWindow({
			id: WIN_ID$2,
			zIndex: Z$1,
			stageW: STAGE_W$4,
			stageH: STAGE_H$3,
			maxScale: MAX_SCALE$3,
			library: options.library
		});
		const okLabel = (left) => options.countdown && left !== void 0 ? options.countdown.label(left) : options.okText;
		const { piece, label } = win;
		const headerX = FRAME.x + FRAME.w / 2 - HEADER_W$3 / 2;
		const buttonsY = FRAME.y + FRAME.h - 72;
		win.render(piece("PopupBG_12_12_12_12", FRAME.x + 13, FRAME.y + 14, {
			render: {
				width: FRAME.w - 26,
				height: FRAME.h - 22
			},
			size: [FRAME.w - 26, FRAME.h - 22],
			fallback: "background: #190e08; border-radius: 10px;"
		}) + piece("mainframeSep_64_64_2_2", FRAME.x, FRAME.y, {
			render: {
				width: FRAME.w,
				height: FRAME.h
			},
			size: [FRAME.w, FRAME.h],
			fallback: "border: 3px solid #ce9767; border-radius: 12px;",
			cls: "nxNoHit"
		}) + piece("header_178_178_2", headerX, 14, {
			render: { width: HEADER_W$3 },
			size: [HEADER_W$3, 56],
			fallback: "background: linear-gradient(180deg, #8a5a2a, #4a2a10); border-radius: 10px;",
			cls: "nxNoHit"
		}) + label(options.title, headerX + 50, 14, 260, 56, 22, C$3.title) + piece("closeButton_32", FRAME.x + FRAME.w - 43, 26, {
			size: [46, 46],
			fallback: "background: #8a1c12; border: 2px solid #ce9767; border-radius: 50%; color: #fff; font: 700 20px/42px sans-serif; text-align: center;",
			inner: "✕",
			attrs: "data-cancel=\"1\"",
			cls: "nxBox"
		}) + `<div data-slot="text" style="position: absolute; left: ${FRAME.x + 40}px; top: ${FRAME.y + 44}px; width: ${FRAME.w - 80}px; height: ${buttonsY - FRAME.y - 56}px; display: flex; align-items: center; justify-content: center; text-align: center; font: 16px/1.45 sans-serif; color: ${C$3.text}; user-select: text;"><div>${options.text}</div></div>` + win.part("data-part=\"ok\"", mediumButton(win, "green", STAGE_W$4 / 2 - 150, buttonsY, okLabel(options.countdown?.seconds), "data-ok=\"1\"")) + mediumButton(win, "boring", 330, buttonsY, options.cancelText, "data-cancel=\"1\""));
		win.paintTexts();
		return await new Promise((resolve) => {
			let done = false;
			let timer = null;
			const answer = (value) => {
				if (done) return;
				done = true;
				if (timer) clearInterval(timer);
				window.removeEventListener("keydown", onKey, true);
				window.removeEventListener("keyup", onKey, true);
				win.close();
				resolve(value);
			};
			const onKey = (event) => {
				if (event.key !== "Escape") return;
				event.stopPropagation();
				event.preventDefault();
				if (event.type === "keyup") answer(false);
			};
			window.addEventListener("keydown", onKey, true);
			window.addEventListener("keyup", onKey, true);
			const openedAt = performance.now();
			win.root.addEventListener("click", (event) => {
				if (event.detail > 1 || performance.now() - openedAt < CLICK_GUARD_MS$1) return;
				const at = (selector) => event.target.closest(selector);
				if (at("[data-ok]")) answer(true);
				else if (at("[data-cancel]")) answer(false);
			});
			win.onClose(() => answer(false));
			if (options.countdown) {
				let left = options.countdown.seconds;
				timer = setInterval(() => {
					left--;
					if (left <= 0) {
						answer(true);
						return;
					}
					const ok = win.stage.querySelector("[data-part=\"ok\"]");
					if (!ok) return;
					win.render(mediumButton(win, "green", STAGE_W$4 / 2 - 150, buttonsY, okLabel(left), "data-ok=\"1\""), ok);
					win.paintTexts([ok]);
				}, 1e3);
			}
		});
	}
	var confirmDialog = { run: confirmWindow };
	var iconUrls = new Map();
	function toBlobUrl(data) {
		return URL.createObjectURL(new Blob([data], { type: "image/png" }));
	}
	function pngBytes(canvas) {
		const url = canvas.toDataURL("image/png");
		const bin = atob(url.slice(url.indexOf(",") + 1));
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
		return bytes;
	}
	async function loadUnitIcons(ids) {
		const missing = [...new Set(ids.map(Number))].filter((id) => !iconUrls.has(id));
		if (missing.length) {
			const records = await readCacheRecords(missing.map((id) => `hero_icons/${id}.png`));
			for (let i = 0; i < missing.length; i++) {
				const data = records[i]?.data;
				iconUrls.set(missing[i], data ? toBlobUrl(data) : await downloadUrlFor(`hero_icons/${missing[i]}.png`));
			}
		}
		return Object.fromEntries(ids.map((id) => [Number(id), iconUrls.get(Number(id)) ?? ""]));
	}
	async function loadFavorSkillIcons(petIds) {
		const out = {};
		for (const raw of petIds) {
			const id = Number(raw);
			const key = `skill:${id}`;
			if (!iconUrls.has(key)) {
				const skillId = heroById(id)?.skill?.[4];
				const texture = skillId ? skillById(skillId)?.icon_assetTexture : "";
				let url = "";
				if (texture) {
					const path = `skill_icons/${texture}.png`;
					const [record] = await readCacheRecords([path]);
					url = record?.data ? toBlobUrl(record.data) : await downloadUrlFor(path);
				}
				iconUrls.set(key, url);
			}
			out[id] = iconUrls.get(key);
		}
		return out;
	}
	var heroAtlas = null;
	var ATLAS_XML = "hero_icons_only/hero_icons_only.xml";
	var ATLAS_IMAGE = "hero_icons_only/hero_icons_only.avif";
	async function gameFileBytes(path, cached) {
		if (cached?.data) return cached.data;
		try {
			const url = await downloadUrlFor(path);
			if (!url) return null;
			const answer = await fetch(url);
			return answer.ok ? await answer.arrayBuffer() : null;
		} catch (e) {
			console.error(e);
			return null;
		}
	}
	async function loadHeroAtlas() {
		const [xmlRecord, imageRecord] = await readCacheRecords([ATLAS_XML, ATLAS_IMAGE]);
		const [xml, image] = await Promise.all([gameFileBytes(ATLAS_XML, xmlRecord), gameFileBytes(ATLAS_IMAGE, imageRecord)]);
		if (!xml || !image) return null;
		const text = new TextDecoder().decode(new Uint8Array(xml));
		const frames = new Map();
		for (const m of text.matchAll(/<SubTexture name="([^"]+)" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/g)) frames.set(m[1], {
			x: Number(m[2]),
			y: Number(m[3]),
			w: Number(m[4]),
			h: Number(m[5])
		});
		return {
			bitmap: await createImageBitmap(new Blob([image], { type: "image/avif" })),
			frames
		};
	}
	async function loadHeroIcons(ids, size = 112) {
		heroAtlas ??= loadHeroAtlas().catch((e) => {
			console.error(e);
			return null;
		});
		const atlas = await heroAtlas;
		if (!atlas) heroAtlas = null;
		const out = {};
		for (const raw of ids) {
			const id = Number(raw);
			const key = `hero:${id}:${size}`;
			if (!iconUrls.has(key)) {
				const name = heroById(id)?.iconAssetTexture ?? String(id).padStart(4, "0");
				const frame = atlas?.frames.get(String(name));
				let url = "";
				if (frame) {
					const canvas = document.createElement("canvas");
					canvas.width = size;
					canvas.height = size;
					canvas.getContext("2d").drawImage(atlas.bitmap, frame.x, frame.y, frame.w, frame.h, 0, 0, size, size);
					url = toBlobUrl(pngBytes(canvas));
				}
				if (url) iconUrls.set(key, url);
			}
			out[id] = iconUrls.get(key) ?? "";
		}
		return out;
	}
	var ICON$1 = 40;
	var PROGRESS_PER_ROW = 5;
	var TILE = 44;
	var GAP = 4;
	var PROGRESS_WIDTH = 236;
	var PIN_SVG = "<svg width=\"15\" height=\"15\" viewBox=\"0 0 16 16\" style=\"position: absolute; right: -1px; top: -5px;\"><path d=\"M10.5 1.5l4 4-1.6.6-2.7 2.7.5 3.3-1.4 1.4-2.8-2.8-3.6 3.6-.9-.9 3.6-3.6-2.8-2.8 1.4-1.4 3.3.5 2.7-2.7z\" fill=\"#e5533d\" stroke=\"#3a1a0e\" stroke-width=\"0.8\" stroke-linejoin=\"round\"/></svg>";
	function groupTitle(kind) {
		switch (kind) {
			case "team": return I18N("NX_PROGRESS_TEAM");
			case "carry": return I18N("NX_PROGRESS_CARRY");
			case "sacrifice": return I18N("NX_PROGRESS_SACRIFICE");
			case "pets": return I18N("NX_PROGRESS_PETS");
		}
	}
	function tileHtml(id, icon, label, color, dim, pin) {
		const filter = dim ? "filter: grayscale(0.8) brightness(0.6);" : "";
		const picture = icon ? `<img src="${escapeAttr(icon)}" alt="" style="display: block; width: ${ICON$1}px; height: ${ICON$1}px; border-radius: 6px; ${filter}">` : `<div style="width: ${ICON$1}px; height: ${ICON$1}px; border-radius: 6px; background: #3a2414; ${filter}"></div>`;
		return `<div data-unit="${id}" title="${escapeAttr(unitName(id))}" style="width: ${TILE}px; text-align: center;"><div style="position: relative; width: ${ICON$1}px; height: ${ICON$1}px; margin: 0 auto; border: 1px solid #ce976799; border-radius: 7px;">${picture}${pin ? PIN_SVG : ""}</div><div style="font-size: 11px; line-height: 14px; color: ${color};">${label}</div></div>`;
	}
	function progressTileHtml(id, need, state, icon) {
		const owned = Number(state.owned[id] ?? 0);
		const pinned = Number(state.pinned[id] ?? 0);
		const isPinned = pinned > 0;
		const have = isPinned ? owned + pinned : owned;
		const color = isPinned ? "#c9b18a" : have >= need ? "LimeGreen" : "#fbe0ac";
		return tileHtml(id, icon, `${have}/${need}`, color, isPinned || owned <= 0, isPinned);
	}
	function extraTileHtml(id, count, icon) {
		return tileHtml(id, icon, `×${count}`, "#fbe0ac", false, false);
	}
	function smallIconHtml(id, icon) {
		const box = "display: inline-block; width: 22px; height: 22px; border-radius: 4px; vertical-align: middle;";
		if (id <= 0) return `<span style="${box} background: #3a2414; text-align: center; line-height: 22px;">?</span>`;
		if (!icon) return `<span data-icon="${id}" style="${box} background: #3a2414;"></span>`;
		return `<img data-icon="${id}" src="${escapeAttr(icon)}" alt="" title="${escapeAttr(unitName(id))}" style="${box}">`;
	}
	function unitEventHtml(event, icons) {
		return `${Object.entries(event.units).map(([raw, count]) => {
			const id = Number(raw);
			const many = Number(count) > 1 ? `<span style="font-size: 11px; vertical-align: middle;">×${Number(count)}</span>` : "";
			return smallIconHtml(id, icons[id] ?? "") + many;
		}).join(" ")} ${eventText(event)}`;
	}
	function unpinReasonText(reason) {
		switch (reason) {
			case "cheaper": return I18N("NX_UNPIN_CHEAPER");
			case "notNeeded": return I18N("NX_UNPIN_NOT_NEEDED");
			case "refresh": return I18N("NX_UNPIN_REFRESH");
			default: return "";
		}
	}
	function eventText(event) {
		const coins = event.coins;
		switch (event.kind) {
			case "pin": return I18N("NX_EVENT_PIN", { coins });
			case "unpin": {
				const reason = unpinReasonText(event.reason);
				return I18N("NX_EVENT_UNPIN", { coins }) + (reason ? ` — ${reason}` : "");
			}
			case "buy": return I18N("NX_EVENT_BUY", { coins });
			case "sell": return I18N("NX_EVENT_SELL", { coins });
		}
	}
	function carryOwned(state) {
		const out = { ...state.owned };
		for (const [id, count] of Object.entries(state.teamOwned ?? {})) out[id] = Math.max(Number(out[id] ?? 0), Number(count));
		return out;
	}
	function groupHtml(title, tiles) {
		return `<div style="margin-bottom: 6px;"><div style="font-size: 11px; color: #e8c9a0; margin-bottom: 3px;">${title}</div><div style="display: grid; grid-template-columns: repeat(${PROGRESS_PER_ROW}, ${TILE}px); gap: ${GAP}px;">${tiles}</div></div>`;
	}
	function progressColumnHtml(groups, state, icons) {
		const plan = groups.map((group) => {
			const own = group.units.map((unit) => unit.id);
			const fighters = group.fighters ? (state.team?.length ? state.team : startTeam(own, state.owned, group.fighters)).filter((id) => !own.includes(id)).map((id) => ({
				id,
				need: 1
			})) : [];
			const units = [...group.units, ...fighters];
			if (!units.length) return "";
			return groupHtml(groupTitle(group.kind), units.map((unit) => progressTileHtml(unit.id, unit.need, group.kind === "carry" ? {
				owned: carryOwned(state),
				pinned: {}
			} : state, icons[unit.id] ?? "")).join(""));
		}).join("");
		const extra = extraPets(groups, state.owned);
		if (extra.length === 0) return plan;
		return plan + groupHtml(I18N("NX_PROGRESS_EXTRA"), extra.map((unit) => extraTileHtml(unit.id, unit.count, icons[unit.id] ?? "")).join(""));
	}
	var NX_RUN_LOG_ID = "nxRunLog";
	var WIDTH = 420;
	var CHROME = 24;
	var BODY_GAP = 18;
	var WIDTH_WITH_PROGRESS = CHROME + PROGRESS_WIDTH + BODY_GAP + 320;
	var BRIEF_HEIGHT = 24;
	var EDGE = 4;
	var BOTTOM_SLACK = 2;
	function clampToViewport(position, width, height, viewWidth, viewHeight) {
		const fit = (value, size, view) => {
			const max = Math.max(EDGE, (Number.isFinite(view) ? view : 0) - (Number.isFinite(size) ? size : 0) - EDGE);
			return Math.round(Math.min(max, Math.max(EDGE, Number.isFinite(value) ? value : EDGE)));
		};
		return {
			left: fit(position.left, width, viewWidth),
			top: fit(position.top, height, viewHeight)
		};
	}
	function oneLine(html) {
		return html.replace(/\s*<br\s*\/?>\s*/gi, " · ");
	}
	function savedPosition() {
		const saved = typeof getSaveVal === "function" ? getSaveVal(NX_SAVE_KEYS.logPosition, null) : null;
		if (!saved || !Number.isFinite(saved.left) || !Number.isFinite(saved.top)) return null;
		return {
			left: Number(saved.left),
			top: Number(saved.top)
		};
	}
	var PANEL_STYLE = [
		"position: fixed",
		"right: 110px",
		"top: 60px",
		`width: ${WIDTH}px`,
		"max-height: calc(100vh * 2 / 3)",
		"display: flex",
		"flex-direction: column",
		"box-sizing: border-box",
		"padding: 8px 10px",
		"background: #190e08e6",
		"border: 2px solid #ce9767",
		"border-radius: 8px",
		"color: #fbe0ac",
		"font: 600 13px sans-serif",
		"letter-spacing: 0.5px",
		"z-index: 9999"
	].join("; ");
	var BUTTON_STYLE = [
		"background: #3a2414",
		"color: #fbe0ac",
		"border: 1px solid #ce9767",
		"border-radius: 5px",
		"padding: 2px 12px",
		"font: inherit",
		"cursor: pointer"
	].join("; ");
	var RunLog = class {
		box = null;
		live = null;
		titleHtml = "";
		coinTarget = null;
		briefHtml = "";
		lastHtml = "";
		collapsed = false;
		position = null;
		detach = [];
		groups = [];
		state = {
			owned: {},
			pinned: {}
		};
		icons = {};
		drawn = "";
		open(onStop) {
			document.getElementById(NX_RUN_LOG_ID)?.remove();
			const root = document.createElement("div");
			root.id = NX_RUN_LOG_ID;
			root.setAttribute("style", PANEL_STYLE);
			root.innerHTML = `<div data-part="head" style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px; cursor: move; user-select: none; touch-action: none;"><div data-part="title" style="flex: 1; min-width: 0; font-size: 15px; color: #ffcf84; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"></div><button data-part="collapse" type="button" style="${BUTTON_STYLE}; padding: 2px 8px;"></button><button data-part="stop" type="button" style="${BUTTON_STYLE}"></button></div><div data-part="brief" style="display: none; height: ${BRIEF_HEIGHT}px; line-height: ${BRIEF_HEIGHT}px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"></div><div data-part="last" style="display: none; font-size: 12px; color: #e0a0a0; margin-bottom: 6px;"></div><div data-part="body" style="flex: 1; min-height: 0; display: flex; gap: ${BODY_GAP}px; margin-top: 8px;"><div data-part="progress" style="display: none; flex: none; width: ${PROGRESS_WIDTH}px; overflow-x: hidden; overflow-y: auto; scrollbar-width: thin; scrollbar-color: #c49359 #190e08;"></div><div style="flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column;"><div data-part="list" style="flex: 1; overflow-y: auto; min-height: 40px; scrollbar-width: thin; scrollbar-color: #c49359 #190e08;"></div><div data-part="footer" style="display: none; margin-top: 6px; padding-top: 6px; border-top: 1px solid #ce976766;"></div></div></div>`;
			document.body.append(root);
			const part = (name) => root.querySelector(`[data-part="${name}"]`);
			const box = {
				root,
				head: part("head"),
				title: part("title"),
				collapse: part("collapse"),
				stop: part("stop"),
				brief: part("brief"),
				last: part("last"),
				body: part("body"),
				progress: part("progress"),
				list: part("list"),
				footer: part("footer")
			};
			this.box = box;
			this.live = null;
			this.titleHtml = "";
			this.briefHtml = "";
			box.stop.textContent = I18N("NX_LOG_STOP");
			box.stop.addEventListener("click", () => {
				this.stopping();
				onStop();
			});
			box.collapse.addEventListener("click", () => this.setCollapsed(!this.collapsed, true));
			this.setCollapsed(typeof getSaveVal === "function" && getSaveVal(NX_SAVE_KEYS.logCollapsed, false) === true, false);
			this.enableDrag(box);
			const saved = savedPosition();
			if (saved) this.place(saved);
			this.keepOnScreen(box);
		}
		stopping() {
			if (!this.box) return;
			this.box.stop.textContent = I18N("NX_LOG_STOPPING");
			this.box.stop.disabled = true;
		}
		isOpen() {
			return this.box !== null;
		}
		startAttempt(attempt, lastFailure) {
			const box = this.box;
			if (!box) return;
			this.titleHtml = I18N("NX_ATTEMPT", { attempt });
			box.title.innerHTML = this.titleHtml + this.targetHtml();
			box.list.innerHTML = "";
			box.footer.innerHTML = "";
			box.footer.style.display = "none";
			this.live = null;
			this.lastHtml = "";
			this.setBrief("");
			this.units({
				owned: {},
				pinned: {}
			});
			if (lastFailure) {
				box.last.innerHTML = I18N("NX_LOG_LAST_FAIL", lastFailure);
				box.last.style.display = this.collapsed ? "none" : "";
			} else {
				box.last.innerHTML = "";
				box.last.style.display = "none";
			}
		}
		plan(groups) {
			const box = this.box;
			if (!box) return;
			this.groups = groups;
			const shown = groups.length > 0;
			box.progress.style.display = shown ? "" : "none";
			box.root.style.width = `${shown ? WIDTH_WITH_PROGRESS : WIDTH}px`;
			this.drawn = "";
			this.drawProgress();
			if (this.position) this.place(this.position);
			if (!shown) return;
			this.loadIcons(groups.flatMap((group) => group.units.map((unit) => unit.id))).catch((e) => console.error(e));
		}
		async loadIcons(ids) {
			const missing = [...new Set(ids)].filter((id) => id > 0 && !(id in this.icons));
			if (!missing.length) return;
			const heroes = missing.filter((id) => id < NX_PET_ID_THRESHOLD);
			const pets = missing.filter((id) => id > NX_PET_ID_THRESHOLD);
			const [heroIcons, petIcons] = await Promise.all([loadHeroIcons(heroes, 80), loadUnitIcons(pets)]);
			this.icons = {
				...this.icons,
				...heroIcons,
				...petIcons
			};
			this.drawn = "";
			this.drawProgress();
		}
		unitEvent(event) {
			const box = this.box;
			if (!box) return;
			const html = unitEventHtml(event, this.icons);
			const element = this.addLine(box, html);
			this.lastHtml = html;
			this.setBrief(html);
			const ids = Object.keys(event.units).map(Number);
			if (ids.every((id) => id <= 0 || id in this.icons)) return;
			this.loadIcons(ids).then(() => {
				const fresh = unitEventHtml(event, this.icons);
				element.innerHTML = fresh;
				if (this.briefHtml === html) this.setBrief(fresh);
			}).catch((e) => console.error(e));
		}
		units(state) {
			this.state = {
				owned: { ...state.owned },
				pinned: { ...state.pinned },
				...state.team ? { team: [...state.team] } : {},
				...state.teamOwned ? { teamOwned: { ...state.teamOwned } } : {}
			};
			this.drawProgress();
			if (this.groups.length === 0) return;
			const missing = [...extraPets(this.groups, this.state.owned), ...extraHeroes(this.groups, this.state.owned)].map((unit) => unit.id).filter((id) => !(id in this.icons));
			if (missing.length) this.loadIcons(missing).catch((e) => console.error(e));
		}
		drawProgress() {
			const box = this.box;
			if (!box || this.groups.length === 0) return;
			const html = progressColumnHtml(this.groups, this.state, this.icons);
			if (html === this.drawn) return;
			this.drawn = html;
			box.progress.innerHTML = html;
		}
		status(point, coins, peak = null) {
			const box = this.box;
			if (!box || !this.titleHtml) return;
			if (!point) {
				box.title.innerHTML = this.titleHtml + this.targetHtml();
				return;
			}
			const money = peak == null ? I18N("NX_LOG_COINS", { coins }) : I18N("NX_LOG_COINS_PEAK", {
				coins,
				peak
			});
			const parts = [I18N("NX_LOG_POINT", { point }), money];
			box.title.innerHTML = `${this.titleHtml}<span style="font-size: 12px; color: #e8c9a0;"> · ${parts.join(" · ")}</span>${this.targetHtml()}`;
		}
		target(target) {
			this.coinTarget = target;
		}
		targetHtml() {
			const target = this.coinTarget;
			if (!target) return "";
			const text = target.to == null ? I18N("NX_LOG_TARGET_MIN", { from: target.from }) : I18N("NX_LOG_TARGET", {
				from: target.from,
				to: target.to
			});
			return `<span title="${escapeAttr(I18N("NX_LOG_TARGET_HINT", { percent: target.percent }))}" style="font-size: 12px; color: #e8c9a0;"> ${text}</span>`;
		}
		addLine(box, html) {
			const line = document.createElement("div");
			line.style.margin = "2px 0";
			line.innerHTML = html;
			box.list.append(line);
			box.list.scrollTop = box.list.scrollHeight;
			return line;
		}
		line(html, liveKey = null, important = false) {
			const box = this.box;
			if (!box) return;
			this.lastHtml = oneLine(html);
			if (important) this.setBrief(html);
			else if (!this.briefHtml) box.brief.innerHTML = this.lastHtml;
			if (liveKey) {
				const live = this.live;
				if (live && live.key === liveKey && live.element.isConnected) {
					this.keepBottom(box, () => {
						live.element.innerHTML = html;
					});
					return;
				}
				this.live = {
					key: liveKey,
					element: this.addLine(box, html)
				};
				return;
			}
			this.live = null;
			this.addLine(box, html);
		}
		keepBottom(box, change) {
			const list = box.list;
			const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight <= BOTTOM_SLACK;
			change();
			if (atBottom) list.scrollTop = list.scrollHeight;
		}
		fail(html) {
			const box = this.box;
			if (!box) return;
			this.live = null;
			box.footer.innerHTML = `<div style="color: #ff6b6b;">${html}</div><div data-part="timer" style="margin-top: 4px;"></div>`;
			box.footer.style.display = "";
			this.setBrief(`<span style="color: #ff6b6b;">${html}</span>`);
		}
		async countdown(seconds, stopped) {
			const finish = Date.now() + seconds * 1e3;
			const timer = this.box?.footer.querySelector("[data-part=\"timer\"]") ?? null;
			const reason = this.briefHtml;
			while (Date.now() < finish) {
				if (stopped()) return false;
				const text = I18N("NX_COOLDOWN", { seconds: ((finish - Date.now()) / 1e3).toFixed(1) });
				if (timer) timer.textContent = text;
				if (this.collapsed && this.box) this.box.brief.innerHTML = reason ? `${reason} · ${text}` : text;
				await sleep(100);
			}
			if (timer) timer.textContent = "";
			if (this.box) this.box.brief.innerHTML = this.briefHtml || this.lastHtml;
			return !stopped();
		}
		close() {
			for (const undo of this.detach.splice(0)) undo();
			this.box?.root.remove();
			this.box = null;
			this.live = null;
		}
		setBrief(html) {
			this.briefHtml = oneLine(html);
			if (this.box) this.box.brief.innerHTML = this.briefHtml || this.lastHtml;
		}
		setCollapsed(collapsed, save) {
			const box = this.box;
			if (!box) return;
			this.collapsed = collapsed;
			const shown = (element, visible) => {
				element.style.display = visible ? "" : "none";
			};
			shown(box.brief, collapsed);
			box.body.style.display = collapsed ? "none" : "flex";
			shown(box.last, !collapsed && Boolean(box.last.innerHTML));
			if (!collapsed) box.list.scrollTop = box.list.scrollHeight;
			box.collapse.textContent = collapsed ? "+" : "−";
			box.collapse.title = I18N(collapsed ? "NX_LOG_EXPAND" : "NX_LOG_COLLAPSE");
			if (save && typeof setSaveVal === "function") setSaveVal(NX_SAVE_KEYS.logCollapsed, collapsed);
			if (this.position) this.place(this.position);
		}
		place(position) {
			const box = this.box;
			if (!box || typeof window === "undefined") return;
			const next = clampToViewport(position, box.root.offsetWidth, box.root.offsetHeight, window.innerWidth, window.innerHeight);
			box.root.style.right = "auto";
			box.root.style.left = `${next.left}px`;
			box.root.style.top = `${next.top}px`;
			this.position = next;
		}
		enableDrag(box) {
			box.head.addEventListener("pointerdown", (event) => {
				if (event.button !== 0 || event.target?.closest?.("button")) return;
				const rect = box.root.getBoundingClientRect();
				const dx = event.clientX - rect.left;
				const dy = event.clientY - rect.top;
				try {
					box.head.setPointerCapture?.(event.pointerId);
				} catch {}
				event.preventDefault();
				const move = (e) => this.place({
					left: e.clientX - dx,
					top: e.clientY - dy
				});
				const end = () => {
					box.head.removeEventListener("pointermove", move);
					box.head.removeEventListener("pointerup", end);
					box.head.removeEventListener("pointercancel", end);
					if (this.position && typeof setSaveVal === "function") setSaveVal(NX_SAVE_KEYS.logPosition, this.position);
				};
				box.head.addEventListener("pointermove", move);
				box.head.addEventListener("pointerup", end);
				box.head.addEventListener("pointercancel", end);
			});
		}
		keepOnScreen(box) {
			if (typeof window === "undefined") return;
			const refit = () => {
				if (!box.root.isConnected) {
					for (const undo of this.detach.splice(0)) undo();
					return;
				}
				if (this.position && this.box === box) this.place(this.position);
			};
			window.addEventListener("resize", refit);
			this.detach.push(() => window.removeEventListener("resize", refit));
			if (typeof ResizeObserver === "function") {
				const observer = new ResizeObserver(refit);
				observer.observe(box.root);
				this.detach.push(() => observer.disconnect());
			}
		}
	};
	function afterBossReportHtml(report) {
		const small = (lines) => lines.map((e) => `<div style="font-size: 13px;">${e}</div>`).join("");
		const green = (value) => `<span style="color: LimeGreen;">${value}</span>`;
		return `<div style="text-align: left;"><div style="font-size: 20px;">${I18N("NX_REPORT_COINS", { coins: green(report.coins) })}</div><div style="margin-top: 10px;">${I18N("NX_REPORT_BOOKS")}</div>` + small(report.bookLines) + `<div style="margin-top: 10px;">${I18N("NX_REPORT_PINNED", { count: green(report.pinnedLines.length) })}</div>` + small(report.pinnedLines) + `<div style="margin-top: 10px;">${I18N("NX_REPORT_TEAM")}</div>` + small(report.heroLines) + `<div style="margin-top: 10px;">${I18N("NX_REPORT_PETS")}</div>` + small(report.petLines) + `<div style="margin-top: 10px;">${I18N("NX_REPORT_CARRY")}</div>` + small(report.carryLines) + "</div>";
	}
	var RunWindows = class {
		log = new RunLog();
		onStop = () => {};
		open(onStop) {
			this.onStop = onStop;
			this.log.open(onStop);
		}
		attemptStart(attempt, lastFailure) {
			this.log.startAttempt(attempt, lastFailure);
		}
		line(text, liveKey, important = false) {
			if (this.log.isOpen()) {
				this.log.line(text, liveKey, important);
				return;
			}
			setProgress(text, false, this.onStop);
		}
		status(status) {
			this.log.status(status.point, status.coins, status.peak ?? null);
		}
		plan(groups) {
			this.log.plan(groups);
		}
		target(target) {
			this.log.target(target);
		}
		units(state) {
			this.log.units(state);
		}
		unitEvent(event) {
			this.log.unitEvent(event);
		}
		fail(text) {
			this.log.fail(text);
		}
		countdown(seconds, stopped) {
			return this.log.countdown(seconds, stopped);
		}
		async notice(text, error) {
			setProgress("", true);
			await popup.confirm(failureHtml(text, error));
		}
		async askAfterBoss(report) {
			setProgress("", true);
			return await popup.confirm(I18N("NX_AFTER_BOSS_REPORT", {
				attempt: report.attempt,
				body: afterBossReportHtml(report)
			}), [{
				msg: I18N("NX_CONTINUE"),
				result: "continue",
				color: "green"
			}, {
				msg: I18N("NX_HALT"),
				result: "halt",
				isCancel: true,
				color: "red"
			}]) === "continue" ? "continue" : "halt";
		}
		async serverPause(seconds, reason) {
			setProgress("", true);
			const library = await loadGameGui();
			return await confirmDialog.run({
				library,
				title: I18N("NX_REFUSAL_TITLE"),
				text: I18N("NX_REFUSAL_TEXT", {
					reason: escapeAttr(reason),
					seconds
				}),
				okText: I18N("NX_REFUSAL_CONTINUE", { left: seconds }),
				cancelText: I18N("NX_REFUSAL_STOP"),
				countdown: {
					seconds,
					label: (left) => I18N("NX_REFUSAL_CONTINUE", { left })
				}
			}) ? "continue" : "stop";
		}
		close() {
			this.log.close();
		}
		replacing() {
			this.log.stopping();
			this.log.line(I18N("NX_REPLACING"), null);
		}
	};
	var CARD = 96;
	var OCTAGON = "polygon(22% 0, 78% 0, 100% 22%, 100% 78%, 78% 100%, 22% 100%, 0 78%, 0 22%)";
	var EMPTY_SLOT_FALLBACK = "linear-gradient(180deg, #4a3a5c 0%, #2a2038 100%)";
	var PET_HEAD_FILE = "js/pet_icons/pet_icons";
	var petHeadSymbol = (petId) => `pet_50_${petId}`;
	var PICKED_DIM = .55;
	var STAR_ANIM = ["epic_star_icon_mid_animated", {
		frames: 100,
		every: 2,
		scale: .9,
		renderScale: 1.5
	}];
	var STAR_PERIOD = 6e3;
	function gameCards(win) {
		const { piece, pic, label, animClass } = win;
		const plate = (symbol, value, fallbackBg, x, y) => piece(symbol, x, y, {
			size: [40, 28],
			fallback: `background: ${fallbackBg}; border-radius: 5px; border: 1px solid #000;`,
			cls: "nxNoHit"
		}) + label(value, x + 1, y - 2, 40, 28, 20, "#fff", "", {
			place: "anchor",
			drop: true
		});
		const check = (x, y) => piece("iconV", x, y, {
			size: [44, 40],
			fallback: "color: #5fe02a; font: 700 34px/40px sans-serif; text-align: center;",
			inner: "✔",
			cls: "nxNoHit"
		});
		const star = (key, count = 6) => {
			if (count >= 1 && count < 6) return starRow(count);
			const a = animClass(STAR_ANIM[0], STAR_ANIM[1]);
			if (!a) return piece("epic_star_icon_small", 29, 78, { cls: "nxNoHit" });
			return `<div class="nxP nxNoHit ${a.cls}" data-star="${key}" data-count="${a.count}" data-duration="${a.duration}" style="left: ${CARD / 2 - a.width / 2}px; top: ${102 - a.height}px; width: ${a.width}px; height: ${a.height}px; background-repeat: no-repeat;"></div>`;
		};
		const starRow = (count) => {
			const a = win.art("starIcon");
			const overlap = count === 5 ? 5 : 3;
			if (!a) return `<div class="nxP nxNoHit" style="left: 0; top: 82px; width: ${CARD}px; text-align: center; color: #ffd84a; font: 700 14px/18px sans-serif; text-shadow: 0 0 2px #000;">${"★".repeat(count)}</div>`;
			const width = count * a.width - (count - 1) * overlap;
			const left = CARD / 2 - width / 2;
			return Array.from({ length: count }, (_, i) => piece("starIcon", left + i * (a.width - overlap) - a.x, 102 - a.height - a.y, { cls: "nxNoHit" })).join("");
		};
		const starTimes = new Map();
		let starAnimations = [];
		const stopStars = () => {
			for (const animation of starAnimations) animation.cancel();
			starAnimations = [];
		};
		const startStars = (container) => {
			starAnimations = starAnimations.filter((animation) => {
				if (animation.effect?.target?.isConnected) return true;
				animation.cancel();
				return false;
			});
			const now = performance.now();
			for (const el of container.querySelectorAll("[data-star]")) {
				const key = el.dataset.star ?? "";
				let time = starTimes.get(key);
				if (!time) {
					time = {
						start: now,
						period: Math.floor(.3 * STAR_PERIOD + Math.random() * STAR_PERIOD * .7)
					};
					starTimes.set(key, time);
				}
				const share = Math.min(1, Number(el.dataset.duration) * 1e3 / time.period);
				if (!(share > 0)) continue;
				const animation = el.animate([
					{
						backgroundPositionX: "0%",
						offset: 0,
						easing: `steps(${el.dataset.count}, jump-none)`
					},
					{
						backgroundPositionX: "100%",
						offset: share
					},
					{
						backgroundPositionX: "100%",
						offset: 1
					}
				], {
					duration: time.period,
					iterations: Infinity
				});
				animation.currentTime = (now - time.start) % time.period;
				starAnimations.push(animation);
			}
		};
		win.onRender(startStars);
		win.onClose(stopStars);
		win.onHide(() => {
			for (const animation of starAnimations) animation.pause();
		});
		win.onShow(() => {
			const now = performance.now();
			for (const time of starTimes.values()) time.start = now;
			for (const animation of starAnimations) {
				animation.currentTime = 0;
				animation.play();
			}
		});
		const heroCard = (x, y, { icon, title, art, checked = false, attrs = "", starKey = "", stars }) => {
			const bg = piece(art.bg, 8, 8, {
				render: {
					width: 80,
					height: 80
				},
				cls: "nxNoHit"
			});
			return `<div ${attrs} class="nxBox" title="${escapeAttr(title)}" style="left: ${x}px; top: ${y}px; width: ${CARD}px; height: ${CARD}px;"><div class="nxNoHit" style="position: absolute; inset: 0; ${checked ? `filter: brightness(${PICKED_DIM});` : ""}">` + bg + `<div class="nxP ${pic(icon.key, icon.url)}" style="left: 8px; top: 8px; width: 80px; height: 80px; ${bg ? "" : "background-color: #1b1f45;"} border-radius: 4px;"></div>` + piece(art.frame, 0, 0, {
				size: [CARD, CARD],
				fallback: art.frameFallback
			}) + star(starKey, stars) + (art.level ? plate(art.plate, art.level, art.plateFallback, 28, -10) : "") + "</div>" + (checked ? check(52, 50) : "") + "</div>";
		};
		const petCard = (x, y, { icon, title, art, checked = false, attrs = "", starKey = "", stars }) => {
			const bg = piece(art.bg, 6, 6, {
				render: {
					width: 84,
					height: 84
				},
				cls: "nxNoHit",
				style: `clip-path: ${OCTAGON};`
			});
			return `<div ${attrs} class="nxBox" title="${escapeAttr(title)}" style="left: ${x}px; top: ${y}px; width: ${CARD}px; height: ${CARD}px;"><div class="nxNoHit" style="position: absolute; inset: 0; ${checked ? `filter: brightness(${PICKED_DIM});` : ""}">` + bg + `<div class="nxP ${pic(icon.key, icon.url)}" style="left: 6px; top: 6px; width: 84px; height: 84px; ${bg ? "" : "background-color: #1b1f45;"} clip-path: ${OCTAGON};"></div>` + piece(art.frame, 0, 0, {
				size: [CARD, CARD],
				fallback: art.frameFallback
			}) + star(starKey, stars) + (art.level ? plate(art.plate, art.level, art.plateFallback, 28, -10) : "") + "</div>" + (checked ? check(52, 50) : "") + "</div>";
		};
		const slotBase = (x, y, octagon = false) => piece(octagon ? "petEmptySlot" : "emptySlot", x, y, {
			size: [CARD, CARD],
			fallback: `background: ${EMPTY_SLOT_FALLBACK}; opacity: 0.4; ${octagon ? `clip-path: ${OCTAGON};` : "border-radius: 6px;"}`,
			cls: "nxNoHit"
		});
		const emptySlot = (x, y, attrs = "", octagon = false) => `<div ${attrs} class="nxBox" style="left: ${x}px; top: ${y}px; width: ${CARD}px; height: ${CARD}px;">` + slotBase(0, 0, octagon) + "</div>";
		return {
			heroCard,
			petCard,
			plate,
			star,
			check,
			slotBase,
			emptySlot
		};
	}
	var SQUAD_FRAMES = {
		purple: "linear-gradient(180deg, #E151D2 0%, #DA4BD2 8%, #CC42CE 19%, #C840CB 31%, #C135CE 42%, #B82BCE 53%, #AC21CF 64%, #A418D8 75%, #9A0ED2 86%, #770AB4 100%)",
		orange: "linear-gradient(180deg, #FDA42B 0%, #FBC170 11%, #FB9E1E 19%, #FD9E1C 28%, #FBAE3C 36%, #FFC069 44%, #DB8A09 53%, #C47602 61%, #9F5802 69%, #864203 78%, #A95403 86%, #DB8906 100%)",
		red: "linear-gradient(180deg, #F2532E 0%, #E74F2C 11%, #E14925 19%, #D54021 36%, #C9331D 53%, #B72618 69%, #AF1E10 86%, #A41515 100%)",
		empty: EMPTY_SLOT_FALLBACK
	};
	var RANKS$1 = [
		{
			rank: 1,
			label: "80",
			frame: SQUAD_FRAMES.purple,
			plate: "linear-gradient(180deg, #d562e0, #7d1aae)",
			dot: "#b82bce",
			key: "NX_RANK_PURPLE",
			gameFrame: "border_hero_purple4",
			gamePlate: "level_purple",
			gameBg: "bg_hero_purple"
		},
		{
			rank: 3,
			label: "100",
			frame: SQUAD_FRAMES.orange,
			plate: "linear-gradient(180deg, #ffc15a, #c06a05)",
			dot: "#f0a020",
			key: "NX_RANK_YELLOW",
			gameFrame: "border_hero_gold3",
			gamePlate: "level_gold",
			gameBg: "bg_hero_orange"
		},
		{
			rank: 7,
			label: "130",
			frame: SQUAD_FRAMES.red,
			plate: "linear-gradient(180deg, #ff6a48, #a81a12)",
			dot: "#d63a22",
			key: "NX_RANK_RED",
			gameFrame: "border_hero_red3",
			gamePlate: "level_red",
			gameBg: "bg_hero_red"
		}
	];
	var PET_GAME_ART = {
		frame: "border_pet_purple4",
		bg: "bg_pet_purple"
	};
	function rankCardArt(r) {
		return {
			bg: r.gameBg,
			frame: r.gameFrame,
			plate: r.gamePlate,
			level: r.label,
			frameFallback: `border: 5px solid; border-image: ${r.frame} 1;`,
			plateFallback: r.plate
		};
	}
	var EVENT_PET_ART = {
		bg: PET_GAME_ART.bg,
		frame: PET_GAME_ART.frame,
		plate: "level_purple",
		level: "130",
		frameFallback: `background: ${SQUAD_FRAMES.purple}; clip-path: ${OCTAGON}; opacity: 0.35;`,
		plateFallback: RANKS$1[0].plate
	};
	function rankOf(fragments) {
		const step = rankStep(fragments);
		return RANKS$1.find((r) => r.rank === step);
	}
	function frameFor(fragments) {
		return rankOf(fragments).frame;
	}
	function handleAsync(handler) {
		return (...args) => {
			handler(...args).catch((e) => console.error(e));
		};
	}
	function emptyChapterSettings() {
		return {
			team: "",
			mainPet: 0,
			talismans: [],
			minCoins: "",
			carry: "",
			sacrifice: "",
			startRefreshes: "",
			sacrificeRefreshes: "",
			sacrificePoint: NX_DEFAULT_SACRIFICE_POINT,
			pauseAfterBoss: false,
			buyAnyRandomLots: false,
			stopIfIncomplete: false,
			keepExtraCoins: false,
			manualKeepExtraCoins: true,
			ascend: "",
			carryAnyPrice: false,
			noSacrifice: false,
			buyPoint: "",
			buyCount: "",
			buyHeroes: ""
		};
	}
	function chapterSettingsKey(eventId, chapterId) {
		return `${NX_SAVE_KEYS.chapterSettings}@${Number(eventId)}/${Number(chapterId)}`;
	}
	function eventChapterKey(eventId) {
		return `${NX_SAVE_KEYS.eventChapter}@${Number(eventId)}`;
	}
	function isTrue(value) {
		return value === true || value === "true";
	}
	function text(value, fallback) {
		if (typeof value === "string") return value;
		return typeof value === "number" && Number.isFinite(value) ? String(value) : fallback;
	}
	function loadChapterSettings(eventId, chapterId) {
		const empty = emptyChapterSettings();
		if (!eventId || !chapterId) return empty;
		const raw = getSaveVal(chapterSettingsKey(eventId, chapterId), null);
		if (!raw || typeof raw !== "object" || Array.isArray(raw)) return empty;
		const saved = raw;
		const point = Number(saved.sacrificePoint);
		return {
			team: text(saved.team, empty.team),
			mainPet: Number(saved.mainPet) || 0,
			talismans: Array.isArray(saved.talismans) ? saved.talismans.map((id) => Number(id) || 0) : empty.talismans,
			minCoins: text(saved.minCoins, empty.minCoins),
			carry: text(saved.carry, empty.carry),
			sacrifice: text(saved.sacrifice, empty.sacrifice),
			startRefreshes: text(saved.startRefreshes, empty.startRefreshes),
			sacrificeRefreshes: text(saved.sacrificeRefreshes, empty.sacrificeRefreshes),
			sacrificePoint: Number.isInteger(point) && point > 0 ? point : empty.sacrificePoint,
			pauseAfterBoss: isTrue(saved.pauseAfterBoss),
			buyAnyRandomLots: isTrue(saved.buyAnyRandomLots),
			stopIfIncomplete: isTrue(saved.stopIfIncomplete),
			keepExtraCoins: isTrue(saved.keepExtraCoins),
			manualKeepExtraCoins: saved.manualKeepExtraCoins === void 0 ? empty.manualKeepExtraCoins : isTrue(saved.manualKeepExtraCoins),
			ascend: text(saved.ascend, empty.ascend),
			carryAnyPrice: isTrue(saved.carryAnyPrice),
			noSacrifice: isTrue(saved.noSacrifice),
			buyPoint: text(saved.buyPoint, empty.buyPoint),
			buyCount: text(saved.buyCount, empty.buyCount),
			buyHeroes: text(saved.buyHeroes, empty.buyHeroes)
		};
	}
	function saveChapterSettings(eventId, chapterId, settings) {
		if (!eventId || !chapterId) return;
		setSaveVal(chapterSettingsKey(eventId, chapterId), {
			...settings,
			talismans: [...settings.talismans]
		});
	}
	function updateChapterSettings(eventId, chapterId, change) {
		const next = {
			...loadChapterSettings(eventId, chapterId),
			...change
		};
		saveChapterSettings(eventId, chapterId, next);
		return next;
	}
	function savedEventChapter(eventId) {
		if (!eventId) return 0;
		return Number(getSaveVal(eventChapterKey(eventId), 0)) || 0;
	}
	function saveEventChapter(eventId, chapterId) {
		if (eventId && chapterId) setSaveVal(eventChapterKey(eventId), Number(chapterId));
	}
	function presetsFilterKey(eventId) {
		return `${NX_SAVE_KEYS.presetsFilter}@${Number(eventId)}`;
	}
	function savedPresetsFilter(eventId) {
		if (!eventId) return null;
		const value = Number(getSaveVal(presetsFilterKey(eventId), null) ?? NaN);
		return Number.isInteger(value) && value >= 0 ? value : null;
	}
	function savePresetsFilter(eventId, chapter) {
		if (eventId && Number.isInteger(chapter) && chapter >= 0) setSaveVal(presetsFilterKey(eventId), chapter);
	}
	var TEAM_SIZE = 5;
	function emptyTeamMessage(size, allowEmpty, texts) {
		return size === 0 && !allowEmpty ? texts.needOne : "";
	}
	function gameSearchHint() {
		const key = "UI_DIALOG_COMMAND_HUB_HEROES_FILTER";
		try {
			const value = cheats.translate(key);
			return value && value !== key ? value : "";
		} catch {
			return "";
		}
	}
	function nameMatches(name, query) {
		const needle = query.trim().toLocaleLowerCase();
		return !needle || name.toLocaleLowerCase().includes(needle);
	}
	var PICKER_Z = 10050;
	var STAGE_W$3 = 940;
	var STAGE_H$2 = 680;
	var OX = 140;
	var MAX_SCALE$2 = 1.4;
	var GRID = {
		x: 46,
		y: 104,
		w: 555,
		h: 390,
		step: 110,
		rowStep: 112,
		cols: 5,
		padX: 9,
		padY: 12
	};
	var ROW$1 = {
		y: 536,
		petX: 21,
		heroX: 123,
		step: 102.5
	};
	var BUTTON_STEP = 58;
	var ITEM = {
		w: 421,
		h: 112,
		gap: 5,
		left: 24,
		top: 67,
		bottom: 26
	};
	var TEXT_COLORS = {
		title: "#ffcf84",
		tabActive: "#b7f26b",
		tabIdle: "#fbe0ac",
		subHeader: "#fce5b7",
		patronHeader: "#f8dfb2",
		petName: "#fff",
		stats: "#fce5b7",
		free: "#f8e8c1",
		busy: "#f2e947",
		chosen: "#e4ff4c"
	};
	var FAVOR_GUI_FILE = "button_team_gather_hero_favor";
	var SEARCH_GUI_FILE$1 = "dialog_heroes_hub";
	var PICKER_GUI_FILES = [
		PET_HEAD_FILE,
		FAVOR_GUI_FILE,
		SEARCH_GUI_FILE$1
	];
	var PORTRAIT = 160;
	var PRELOAD_IDLE_MS = 100;
	var SCROLL_SETTLE_MS = 150;
	var PAW_ANIM = ["icon_pet_favor_bouncing", { every: 2 }];
	var PAW_GLOW_ANIM = ["button_team_gather_hero_favor", {
		only: ["animation_glow"],
		exclude: ["icon_pet_favor_bouncing"],
		frames: 360,
		every: 6,
		renderScale: .75
	}];
	async function preloadUnitPicker(heroes, pets = []) {
		await loadGameGui(PICKER_GUI_FILES);
		for (const id of heroes) {
			await new Promise((resolve) => {
				if (typeof requestIdleCallback === "function") requestIdleCallback(() => resolve(), { timeout: PRELOAD_IDLE_MS });
				else setTimeout(resolve, PRELOAD_IDLE_MS);
			});
			await loadHeroIcons([id], PORTRAIT);
		}
		await Promise.all([loadUnitIcons(pets), loadFavorSkillIcons(pets)]);
	}
	var keptPickers = new Map();
	var activeSession = null;
	var pickerSignature = ({ id, heroes, pets, limit, ranks, showRanks, petArt, texts, unitArt, unitStars }) => JSON.stringify([
		id,
		heroes,
		pets ?? null,
		limit,
		ranks,
		showRanks,
		petArt,
		texts,
		unitArt ?? null,
		unitStars ?? null
	]);
	async function openUnitPicker(options) {
		if (!options.ranks.length) throw new Error("openUnitPicker: нужен хотя бы один ранг");
		const signature = pickerSignature(options);
		const kept = keptPickers.get(options.id);
		if (kept && kept.signature === signature && kept.alive()) return kept.open(options);
		const picker = await buildUnitPicker(options, signature);
		if (!picker.alive()) return null;
		keptPickers.set(options.id, picker);
		return picker.open(options);
	}
	async function buildUnitPicker({ id: windowId, heroes, pets: petList, limit: wanted, ranks, showRanks, petArt, texts: firstTexts, validate: firstValidate, allowEmpty: firstAllowEmpty, unitArt = {}, unitStars = {} }, signature) {
		const limit = Math.max(1, Math.min(TEAM_SIZE, Math.floor(wanted) || 1));
		const withPets = Array.isArray(petList);
		const pets = petList ?? [];
		const petLib = getPetLib();
		const [library, heroIcons, petIcons, skillIcons] = await Promise.all([
			loadGameGui(PICKER_GUI_FILES),
			loadHeroIcons(heroes, PORTRAIT),
			loadUnitIcons(pets),
			loadFavorSkillIcons(pets)
		]);
		const win = openGameWindow({
			id: windowId,
			zIndex: PICKER_Z,
			stageW: STAGE_W$3,
			stageH: STAGE_H$2,
			maxScale: MAX_SCALE$2,
			library
		});
		const { stage, pic, piece, anim, label } = win;
		const cards = gameCards(win);
		const { slotBase, emptySlot } = cards;
		const firstRank = ranks[0];
		const rankArt = (rank) => (ranks.find((r) => r.rank === rank) ?? firstRank).art;
		const heroCard = (id, rank, x, y, { checked = false, attrs = "", starKey = "" } = {}) => cards.heroCard(x, y, {
			icon: {
				key: `h${id}`,
				url: heroIcons[id]
			},
			title: unitName(id),
			art: unitArt[id] ?? rankArt(rank),
			checked,
			attrs,
			starKey,
			stars: unitStars[id]
		});
		const petCard = (id, x, y, { checked = false, attrs = "", starKey = "" } = {}) => cards.petCard(x, y, {
			icon: {
				key: `p${id}`,
				url: petIcons[id]
			},
			title: unitName(id),
			art: unitArt[id] ?? petArt,
			checked,
			attrs,
			starKey,
			stars: unitStars[id]
		});
		const team = new Map();
		let chosenMainPet = 0;
		let tab = "heroes";
		let message = "";
		let patronFor = 0;
		let texts = firstTexts;
		let validate = firstValidate;
		let allowEmpty = firstAllowEmpty;
		let searchText = "";
		const pawHtml = () => {
			const paw = anim(PAW_ANIM, 3, 3, { cls: "nxNoHit" });
			if (!paw) return piece("icon_pet_favor_not_set", 2, 2, {
				render: {
					width: 36,
					height: 36
				},
				size: [36, 36],
				fallback: "color: #5fe02a; font: 700 26px/36px sans-serif; text-align: center;",
				inner: "+"
			});
			return anim(PAW_GLOW_ANIM, 20, 20, { cls: "nxNoHit" }) + paw;
		};
		const patronBadge = (heroId, petId, x, y) => {
			const head = petId ? piece(petHeadSymbol(petId), -1, -3, {
				render: {
					file: "pet_icons",
					width: 42,
					height: 42
				},
				cls: "nxNoHit"
			}) : "";
			const inner = petId ? head || `<div class="nxP ${pic(`p${petId}`, petIcons[petId])}" style="left: 5px; top: 5px; width: 30px; height: 30px; border-radius: 50%; background-color: #1b1f45;"></div>` + piece("item_round_border_purple", 0, 0, {
				render: {
					width: 40,
					height: 40
				},
				size: [40, 40],
				fallback: "border: 3px solid #b82bce; border-radius: 50%;"
			}) : pawHtml();
			return `<div data-patron="${heroId}" class="nxBox" title="${escapeAttr(petId ? unitName(petId) : texts.patronAdd)}" style="left: ${x}px; top: ${y}px; width: 40px; height: 40px; z-index: 3;">${inner}</div>`;
		};
		const tabHtml = (id, value, y) => {
			const active = tab === id;
			const bg = piece("dialog_side_tab", 0, 0, {
				render: { hide: [active ? "bg_up" : "bg_selected"] },
				size: [174, 56],
				fallback: `background: ${active ? "linear-gradient(180deg, #5cc234, #2f7d18)" : "linear-gradient(180deg, #6a4526, #3a2414)"}; clip-path: polygon(0 0, 88% 0, 100% 50%, 88% 100%, 0 100%, 7% 50%);`
			});
			return `<div data-tab="${id}" class="nxBox" style="left: 8px; top: ${y}px; width: 174px; height: 64px;">` + bg + label(value, 21, 14, 132, 36, 18, active ? TEXT_COLORS.tabActive : TEXT_COLORS.tabIdle) + "</div>";
		};
		const sortedTeam = () => [...team.keys()].sort((a, b) => battleOrder(a) - battleOrder(b));
		const rowTeam = () => sortedTeam().reverse();
		const ownerOf = (petId) => [...team.entries()].find(([, v]) => v.pet === petId)?.[0] ?? 0;
		const grids = [{
			tab: "heroes",
			ids: heroes,
			title: texts.heroesTitle,
			checked: (id) => team.has(id),
			card: (id, x, y, checked) => heroCard(id, firstRank.rank, x, y, {
				checked,
				attrs: `data-hero-card="${id}"`,
				starKey: `grid-h${id}`
			})
		}];
		if (withPets) grids.push({
			tab: "pets",
			ids: pets,
			title: texts.petsTitle,
			checked: (id) => id === chosenMainPet,
			card: (id, x, y, checked) => petCard(id, x, y, {
				checked,
				attrs: `data-pet-card="${id}"`,
				starKey: `grid-p${id}`
			})
		});
		const slotX = (index) => GRID.padX + index % GRID.cols * GRID.step;
		const slotY = (index) => GRID.padY + Math.floor(index / GRID.cols) * GRID.rowStep;
		const cellHtml = (grid, id, index) => grid.card(id, slotX(index), slotY(index), grid.checked(id));
		const shownIds = (grid) => grid.tab === "heroes" && searchText.trim() ? grid.ids.filter((id) => nameMatches(unitName(id), searchText)) : grid.ids;
		const positionOf = (grid, id) => {
			const shown = shownIds(grid).indexOf(id);
			return shown >= 0 ? shown : grid.ids.indexOf(id);
		};
		const SEARCH = {
			w: 210,
			h: 28,
			y: 69,
			icon: 33,
			pad: 9
		};
		const SEARCH_FONT = "'Roboto Condensed', 'Arial Narrow', sans-serif";
		const searchLeft = OX + GRID.x + slotX(GRID.cols - 1) + CARD - SEARCH.w;
		const hasSearch = (gridTab) => Boolean(texts.search) && gridTab === "heroes";
		const titleWidth = (gridTab) => hasSearch(gridTab) ? searchLeft - (OX + GRID.x) - 10 : GRID.w;
		const gridHtml = (grid) => {
			const cells = grid.ids.map((id, index) => win.part(`data-cell="${id}"`, cellHtml(grid, id, index))).join("");
			const rows = Math.ceil(grid.ids.length / GRID.cols);
			return label(grid.title, OX + GRID.x, 68, titleWidth(grid.tab), 30, 20, TEXT_COLORS.subHeader) + `<div class="nxList" style="left: ${OX + GRID.x}px; top: ${GRID.y}px; width: ${GRID.w + 12}px; height: ${GRID.h}px;"><div style="position: relative; height: ${GRID.padY + rows * GRID.rowStep}px;">${cells}</div></div>` + piece("gradientTop", OX + GRID.x, GRID.y - 2, {
				render: { width: GRID.w },
				cls: "nxNoHit",
				attrs: "data-fade=\"top\"",
				style: "opacity: 0;"
			}) + piece("gradientBot", OX + GRID.x, GRID.y + GRID.h - 56, {
				render: { width: GRID.w },
				cls: "nxNoHit",
				style: "opacity: 0.6;"
			});
		};
		const rowHtml = () => {
			let html = !withPets ? "" : chosenMainPet ? slotBase(OX + ROW$1.petX, ROW$1.y, true) + petCard(chosenMainPet, OX + ROW$1.petX, ROW$1.y, {
				attrs: "data-remove-mainpet=\"1\"",
				starKey: `row-p${chosenMainPet}`
			}) : emptySlot(OX + ROW$1.petX, ROW$1.y, "", true);
			const ids = rowTeam();
			const offset = TEAM_SIZE - ids.length;
			for (let index = 0; index < TEAM_SIZE; index++) {
				const x = OX + ROW$1.heroX + index * ROW$1.step;
				const id = index >= offset ? ids[index - offset] : 0;
				if (!id && index < TEAM_SIZE - limit) continue;
				if (!id) {
					html += emptySlot(x, ROW$1.y);
					continue;
				}
				const entry = team.get(id);
				html += slotBase(x, ROW$1.y) + heroCard(id, entry.rank, x, ROW$1.y, {
					attrs: `data-remove-hero="${id}"`,
					starKey: `row-${index}-${id}`
				});
				if (withPets) html += patronBadge(id, entry.pet, x + 66, ROW$1.y - 14);
				if (!showRanks) continue;
				ranks.forEach((r, k) => {
					const on = r.rank === entry.rank;
					html += `<div data-rank="${r.rank}" data-rank-hero="${id}" class="nxBox" title="${escapeAttr(r.title)}" style="left: ${x + 22 + k * 20}px; top: ${ROW$1.y + CARD + 6}px; width: 14px; height: 14px; border-radius: 50%; background: ${r.dot}; border: 2px solid ${on ? "#fff" : "rgba(0, 0, 0, 0.6)"}; box-shadow: ${on ? "0 0 5px #fff" : "none"};"></div>`;
				});
			}
			return html;
		};
		const buttonsHtml = () => mediumButton(win, "green", 792, ROW$1.y, texts.save, "data-save=\"1\"") + mediumButton(win, "boring", 792, ROW$1.y + BUTTON_STEP, texts.cancel, "data-close=\"1\"");
		const frameHtml = () => {
			const headerW = 440;
			const headerX = 465 - headerW / 2;
			return piece("underBGglow", 134, -84, {
				render: {
					scale: 2,
					renderScale: .5
				},
				cls: "nxNoHit"
			}) + piece("PopupBG_12_12_12_12", 160, 55, {
				render: {
					width: 610,
					height: 469
				},
				size: [610, 469],
				fallback: "background: #190e08; border-radius: 10px;"
			}) + piece("mainframeSep_64_64_2_2", 147, 41, {
				render: {
					width: 636,
					height: 491
				},
				size: [636, 491],
				fallback: "border: 3px solid #ce9767; border-radius: 12px;",
				cls: "nxNoHit"
			}) + piece("header_178_178_2", headerX, 14, {
				render: { width: headerW },
				size: [headerW, 56],
				fallback: "background: linear-gradient(180deg, #8a5a2a, #4a2a10); border-radius: 10px;",
				cls: "nxNoHit"
			}) + label(texts.title, 325, 14, 280, 56, 24, TEXT_COLORS.title) + piece("closeButton_32", 740, 26, {
				size: [46, 46],
				fallback: "background: #8a1c12; border: 2px solid #ce9767; border-radius: 50%; color: #fff; font: 700 20px/42px sans-serif; text-align: center;",
				inner: "✕",
				attrs: "data-close=\"1\"",
				cls: "nxBox"
			});
		};
		const statsHtml = (stats) => {
			const font = gameFont(16, true);
			const step = font ? font.lineHeight * 16 / font.size : 15;
			const top = 50 - Math.round(stats.length * step / 2);
			return stats.map((stat, index) => label(stat, 101, top + index * step, 226, step, 16, TEXT_COLORS.stats, "", { place: "top" })).join("");
		};
		const patronHtml = () => {
			if (!patronFor) return "";
			const heroId = patronFor;
			const own = team.get(heroId)?.pet ?? 0;
			const fitting = pets.filter((petId) => (petLib[petId]?.favorHeroes ?? []).map(Number).includes(heroId));
			const cols = fitting.length >= 4 ? 2 : 1;
			const rows = Math.max(1, Math.ceil(fitting.length / cols));
			const W = ITEM.left * 2 + cols * ITEM.w + (cols - 1) * ITEM.gap;
			const H = ITEM.top + rows * ITEM.h + (rows - 1) * ITEM.gap + ITEM.bottom;
			const ids = rowTeam();
			const slot = TEAM_SIZE - ids.length + Math.max(0, ids.indexOf(heroId));
			const heroCenter = OX + ROW$1.heroX + slot * ROW$1.step + CARD / 2;
			const px = Math.round(Math.min(Math.max(heroCenter - W / 2, 8), STAGE_W$3 - W - 8));
			const py = Math.round(ROW$1.y - 18 - H);
			let items = "";
			fitting.forEach((petId, k) => {
				const ix = ITEM.left + k % cols * (ITEM.w + ITEM.gap);
				const iy = ITEM.top + Math.floor(k / cols) * (ITEM.h + ITEM.gap);
				const owner = ownerOf(petId);
				const stats = (petLib[petId]?.favorStats ?? []).map((s) => escapeAttr(statName(s.stat)));
				let status;
				if (petId === own) status = piece("iconvsmall", 122, 76, {
					render: {
						width: 25,
						height: 23
					},
					size: [25, 23],
					fallback: "color: #5fe02a; font: 700 20px/23px sans-serif;",
					inner: "✔",
					cls: "nxNoHit"
				}) + label(texts.patronChosen, 101, 72, 219, 28, 20, TEXT_COLORS.chosen) + piece("clan_member_dismiss_button", 290, 72, {
					size: [31, 31],
					fallback: "background: #6a4526; border-radius: 50%;",
					attrs: `data-patron-remove="1" title="${escapeAttr(texts.patronRemove)}"`,
					cls: "nxBox"
				});
				else if (owner) status = piece("team_gather_select_favor_label_busy", 95, 70, { cls: "nxNoHit" }) + label(escapeAttr(texts.patronBusy(unitName(owner))), 102.95, 74, 226, 19, 20, TEXT_COLORS.busy, "", { place: "top" });
				else status = label(texts.patronFree, 100, 74, 226, 19, 20, TEXT_COLORS.free, "", { place: "top" });
				items += `<div data-patron-pick="${petId}" class="nxBox nxItem" style="left: ${ix}px; top: ${iy}px; width: ${ITEM.w}px; height: ${ITEM.h}px;">` + piece("cutePanel_BG_12_12_12_12", 0, 0, {
					render: {
						width: ITEM.w,
						height: ITEM.h
					},
					size: [ITEM.w, ITEM.h],
					fallback: "background: #2a1a10; border: 1px solid #ce976766; border-radius: 10px;",
					cls: "nxIdle"
				}) + piece("cutePanelActive_BG_12_12_12_12", 0, 0, {
					render: {
						width: ITEM.w,
						height: ITEM.h
					},
					size: [ITEM.w, ITEM.h],
					fallback: "background: #3a2414; border: 1px solid #ce9767; border-radius: 10px;",
					cls: "nxHover"
				}) + petCard(petId, 7, 9, { starKey: `patron-${petId}` }) + label(escapeAttr(unitName(petId)), 101, 9, 226, 19, 20, TEXT_COLORS.petName, "", { place: "top" }) + statsHtml(stats) + status + `<div class="nxP ${pic(`s${petId}`, skillIcons[petId])}" style="left: 333px; top: 21px; width: 72px; height: 72px; background-color: #1b1f45; border-radius: 3px;"></div>` + piece("border_item_purple", 327, 15, { cls: "nxNoHit" }) + "</div>";
			});
			if (!fitting.length) items = label(texts.patronNone, ITEM.left, ITEM.top + 40, ITEM.w, 30, 18, TEXT_COLORS.free);
			const headerW = Math.min(W - 60, 515);
			return "<div style=\"position: absolute; inset: 0; z-index: 20;\">" + win.cover("popup_bg_bitmap", "background: rgba(0, 0, 0, 0.45);", "data-patron-dim=\"1\"") + `<div data-patron-box="1" style="position: absolute; left: ${px}px; top: ${py}px; width: ${W}px; height: ${H}px;">` + piece("titan_tooltip_bg", 0, 0, {
				render: {
					width: W,
					height: H
				},
				size: [W, H],
				fallback: "background: #190e08; border: 3px solid #ce9767; border-radius: 10px;"
			}) + piece("titan_toolip_pointer", heroCenter - px - 16, H - 7, { cls: "nxNoHit" }) + piece("team_gather_select_favor_header_back", (W - headerW) / 2, 36, {
				render: { width: headerW },
				cls: "nxNoHit"
			}) + label(texts.patronTitle, 40, 12, W - 80, 36, 24, TEXT_COLORS.patronHeader) + piece("closeButton_32", W - 35, -15, {
				size: [46, 46],
				fallback: "background: #8a1c12; border: 2px solid #ce9767; border-radius: 50%; color: #fff; font: 700 20px/42px sans-serif; text-align: center;",
				inner: "✕",
				attrs: "data-patron-close=\"1\"",
				cls: "nxBox"
			}) + items + "</div></div>";
		};
		const tabsHtml = () => tabHtml("heroes", texts.tabHeroes, 181) + (withPets ? tabHtml("pets", texts.tabPets, 229) : "");
		const searchHtml = () => {
			if (!texts.search || !hasSearch(tab)) return "";
			const left = searchLeft;
			const hintW = SEARCH.w - SEARCH.pad - SEARCH.icon;
			return piece("bg_search_9_9_9_9", left, SEARCH.y, {
				render: {
					file: SEARCH_GUI_FILE$1,
					width: SEARCH.w,
					height: SEARCH.h
				},
				size: [SEARCH.w, SEARCH.h],
				fallback: "border: 2px solid #ce9767; border-radius: 14px; background: rgba(25, 14, 8, 0.92);",
				cls: "nxNoHit"
			}) + piece("search_icon", left + SEARCH.w - SEARCH.icon, SEARCH.y + 2, {
				render: { file: SEARCH_GUI_FILE$1 },
				cls: "nxNoHit"
			}) + win.part("data-search-hint=\"1\"", label(texts.search, left + SEARCH.pad, SEARCH.y, hintW, SEARCH.h, 16, "#807353", searchText ? "visibility: hidden;" : "", { place: "left" })) + `<input data-search type="text" class="nxSearchInput" value="${escapeAttr(searchText)}" aria-label="${escapeAttr(texts.search)}" autocomplete="off" spellcheck="false" style="position: absolute; left: ${left}px; top: ${SEARCH.y}px; width: ${SEARCH.w}px; height: ${SEARCH.h}px; box-sizing: border-box; padding: 0 ${SEARCH.icon + 22}px 0 ${SEARCH.pad}px; border: none; background: transparent; color: transparent; caret-color: #fee4b3; font: 400 16px ${SEARCH_FONT}; outline: none; z-index: 2;"><canvas class="nxT nxInputText" data-box="${left},${SEARCH.y},${SEARCH.w},${SEARCH.h}" data-size="16" data-color="#fee4b3" data-font="${escapeAttr(SEARCH_FONT)}" data-pad="${SEARCH.pad},${SEARCH.icon + 22}" style="z-index: 1;"></canvas><div data-search-clear class="nxBox" style="left: ${left + SEARCH.w - SEARCH.icon - 22}px; top: ${SEARCH.y + 4}px; width: 20px; height: 20px; display: ${searchText ? "block" : "none"}; color: #fee4b3; font: 700 18px/20px 'Roboto Condensed', sans-serif; text-align: center; cursor: pointer; z-index: 3;">×</div>`;
		};
		const messageHtml = () => label(message, OX + GRID.x, 496, GRID.w, 26, 16, "#ffb347");
		const teamKey = () => JSON.stringify([[...team], chosenMainPet]);
		const built = new Set();
		const gridReady = (grid) => built.has(grid.tab) || grid.tab === tab;
		const gridShown = (grid) => {
			if (!gridReady(grid) || built.has(grid.tab)) return;
			built.add(grid.tab);
			for (const id of grid.ids) shownChecks.set(id, grid.checked(id));
			watchGrid(grid);
		};
		const parts = [
			{
				name: "frame",
				key: () => "",
				html: frameHtml
			},
			{
				name: "tabs",
				key: () => tab,
				html: tabsHtml
			},
			{
				name: "search",
				key: () => texts.search && tab === "heroes" ? texts.search : "",
				html: searchHtml,
				after: () => bindSearch()
			},
			...grids.map((grid) => ({
				name: `grid-${grid.tab}`,
				key: () => gridReady(grid) ? "ready" : "",
				html: () => gridReady(grid) ? gridHtml(grid) : "",
				after: () => gridShown(grid)
			})),
			{
				name: "message",
				key: () => message,
				html: messageHtml
			},
			{
				name: "row",
				key: teamKey,
				html: rowHtml
			},
			{
				name: "buttons",
				key: () => "",
				html: buttonsHtml
			},
			{
				name: "patron",
				key: () => patronFor ? `${patronFor}:${teamKey()}` : "",
				html: patronHtml
			}
		];
		const shownKeys = new Map();
		const shownChecks = new Map();
		const gridPart = (grid) => stage.querySelector(`[data-part="grid-${grid.tab}"]`);
		const showTab = () => {
			for (const grid of grids) {
				const el = gridPart(grid);
				if (el) el.style.visibility = grid.tab === tab ? "" : "hidden";
			}
		};
		const visibleCells = (grid, list) => {
			const top = list.scrollTop - GRID.padY;
			const first = Math.max(0, Math.floor((top - 22) / GRID.rowStep) + 1);
			const last = Math.ceil((top + GRID.h + 18) / GRID.rowStep) - 1;
			return shownIds(grid).slice(first * GRID.cols, (last + 1) * GRID.cols).map((id) => stage.querySelector(`[data-cell="${id}"]`)).filter((cell) => cell !== null);
		};
		const quietScroll = new WeakSet();
		const watchGrid = (grid) => {
			const el = gridPart(grid);
			const list = el?.querySelector(".nxList");
			if (!el || !list) return;
			const fade = el.querySelector("[data-fade=\"top\"]");
			const syncFade = () => {
				if (fade) fade.style.opacity = list.scrollTop > 0 ? "0.6" : "0";
			};
			let frame = false;
			let timer = 0;
			let queue = [];
			const paintNext = () => {
				let row = [];
				while (!row.length && queue.length) row = queue.splice(0, GRID.cols).filter((cell) => cell.isConnected);
				if (!row.length) return;
				win.paintTexts(row);
				timer = window.setTimeout(paintNext, 0);
			};
			list.addEventListener("scroll", () => {
				if (!frame) {
					frame = true;
					requestAnimationFrame(() => {
						frame = false;
						syncFade();
					});
				}
				if (quietScroll.delete(list)) return;
				clearTimeout(timer);
				queue = [];
				timer = window.setTimeout(() => {
					queue = visibleCells(grid, list);
					paintNext();
				}, SCROLL_SETTLE_MS);
			}, { passive: true });
			win.onClose(() => clearTimeout(timer));
			syncFade();
		};
		const renderAll = () => {
			let html = "";
			for (const part of parts) {
				shownKeys.set(part.name, part.key());
				html += win.part(`data-part="${part.name}"`, part.html());
			}
			win.render(html);
			for (const part of parts) part.after?.();
			showTab();
			win.paintTexts();
		};
		const update = () => {
			const changed = [];
			for (const part of parts) {
				const key = part.key();
				if (shownKeys.get(part.name) === key) continue;
				const el = stage.querySelector(`[data-part="${part.name}"]`);
				if (!el) continue;
				win.render(part.html(), el);
				shownKeys.set(part.name, key);
				changed.push(el);
				part.after?.();
			}
			for (const grid of grids) grid.ids.forEach((id) => {
				const checked = grid.checked(id);
				if (shownChecks.get(id) === checked) return;
				const cell = stage.querySelector(`[data-cell="${id}"]`);
				if (!cell) return;
				win.render(cellHtml(grid, id, positionOf(grid, id)), cell);
				shownChecks.set(id, checked);
				changed.push(cell);
			});
			showTab();
			if (changed.length) win.paintTexts(changed);
		};
		const paintSearchText = () => {
			const part = stage.querySelector("[data-part=\"search\"]");
			if (part) win.paintTexts(part);
		};
		const applySearch = () => {
			paintSearchText();
			const clear = stage.querySelector("[data-search-clear]");
			if (clear) clear.style.display = searchText ? "block" : "none";
			const hint = stage.querySelector("[data-search-hint] > *");
			if (hint) hint.style.visibility = searchText ? "hidden" : "";
			const grid = grids[0];
			const list = gridPart(grid)?.querySelector(".nxList");
			if (!list) return;
			const shown = shownIds(grid);
			const place = new Map(shown.map((id, index) => [id, index]));
			for (const id of grid.ids) {
				const cell = stage.querySelector(`[data-cell="${id}"]`);
				if (!cell) continue;
				const index = place.get(id);
				cell.style.display = index === void 0 ? "none" : "contents";
				const card = cell.firstElementChild;
				if (index === void 0 || !card) continue;
				card.style.left = `${slotX(index)}px`;
				card.style.top = `${slotY(index)}px`;
			}
			const body = list.firstElementChild;
			if (body) body.style.height = `${GRID.padY + Math.ceil(shown.length / GRID.cols) * GRID.rowStep}px`;
			if (list.scrollTop) {
				quietScroll.add(list);
				list.scrollTop = 0;
			}
			win.paintTexts(visibleCells(grid, list));
		};
		const bindSearch = () => {
			const input = stage.querySelector("[data-search]");
			if (!input) return;
			input.addEventListener("input", () => {
				searchText = input.value;
				applySearch();
			});
			input.addEventListener("scroll", paintSearchText);
			for (const type of [
				"keydown",
				"keyup",
				"keypress"
			]) input.addEventListener(type, (event) => event.stopPropagation());
		};
		const resetScroll = () => {
			for (const grid of grids) {
				const list = gridPart(grid)?.querySelector(".nxList");
				if (!list?.scrollTop) continue;
				quietScroll.add(list);
				list.scrollTop = 0;
				win.paintTexts(visibleCells(grid, list));
			}
		};
		let session = null;
		let closed = false;
		win.onClose(() => {
			closed = true;
			session?.(null);
		});
		const onKey = (event) => {
			if (event.key !== "Escape") return;
			event.stopPropagation();
			event.preventDefault();
			if (event.type !== "keyup") return;
			const input = stage.querySelector("[data-search]");
			if (input && event.target === input && searchText) {
				searchText = "";
				input.value = "";
				applySearch();
				return;
			}
			if (patronFor) {
				patronFor = 0;
				update();
			} else session?.(null);
		};
		win.root.addEventListener("click", (event) => {
			const finish = (value) => session?.(value);
			const at = (selector) => event.target.closest(selector);
			let el;
			if (patronFor) {
				if (el = at("[data-patron-remove]")) {
					const entry = team.get(patronFor);
					if (entry) entry.pet = 0;
					patronFor = 0;
					update();
					return;
				}
				if (el = at("[data-patron-pick]")) {
					const petId = Number(el.dataset.patronPick);
					for (const entry of team.values()) if (entry.pet === petId) entry.pet = 0;
					const entry = team.get(patronFor);
					if (entry) entry.pet = petId;
					patronFor = 0;
					update();
					return;
				}
				if (at("[data-patron-close]") || !at("[data-patron-box]")) {
					patronFor = 0;
					update();
				}
				return;
			}
			if (el = at("[data-search-clear]")) {
				const input = stage.querySelector("[data-search]");
				searchText = "";
				if (input) {
					input.value = "";
					input.focus();
				}
				applySearch();
				return;
			}
			if (el = at("[data-patron]")) {
				patronFor = Number(el.dataset.patron);
				update();
				return;
			}
			if (el = at("[data-rank]")) {
				const entry = team.get(Number(el.dataset.rankHero));
				if (entry) entry.rank = Number(el.dataset.rank);
				update();
				return;
			}
			if (el = at("[data-close]")) {
				finish(null);
				return;
			}
			if (el = at("[data-save]")) {
				const empty = emptyTeamMessage(team.size, allowEmpty, texts);
				if (empty) {
					message = empty;
					update();
					return;
				}
				const picked = sortedTeam().map((id) => ({
					id,
					rank: team.get(id).rank,
					pet: team.get(id).pet
				}));
				const error = validate?.(picked, chosenMainPet) ?? null;
				if (error) {
					message = error;
					update();
					return;
				}
				finish({
					team: picked,
					mainPet: chosenMainPet
				});
				return;
			}
			if (el = at("[data-tab]")) {
				tab = el.dataset.tab;
				message = "";
				update();
				return;
			}
			if (el = at("[data-remove-mainpet]")) {
				chosenMainPet = 0;
				message = "";
				update();
				return;
			}
			if (el = at("[data-remove-hero]")) {
				team.delete(Number(el.dataset.removeHero));
				message = "";
				update();
				return;
			}
			if (el = at("[data-hero-card]")) {
				const id = Number(el.dataset.heroCard);
				if (team.has(id)) {
					team.delete(id);
					message = "";
				} else if (team.size >= limit && limit === 1) {
					team.clear();
					team.set(id, {
						rank: firstRank.rank,
						pet: 0
					});
					message = "";
				} else if (team.size >= limit) message = texts.full;
				else {
					team.set(id, {
						rank: firstRank.rank,
						pet: 0
					});
					message = "";
				}
				update();
				return;
			}
			if (el = at("[data-pet-card]")) {
				const id = Number(el.dataset.petCard);
				chosenMainPet = id === chosenMainPet ? 0 : id;
				message = "";
				update();
			}
		});
		let rendered = false;
		const open = ({ team: initial, mainPet = 0, texts: openTexts, validate: openValidate, allowEmpty: openAllowEmpty }) => {
			activeSession?.(null);
			team.clear();
			for (const entry of initial) team.set(entry.id, {
				rank: entry.rank,
				pet: entry.pet
			});
			chosenMainPet = withPets ? Number(mainPet) || 0 : 0;
			tab = "heroes";
			message = "";
			patronFor = 0;
			texts = openTexts;
			validate = openValidate;
			allowEmpty = openAllowEmpty;
			const hadSearch = Boolean(searchText);
			searchText = "";
			const input = stage.querySelector("[data-search]");
			if (input) input.value = "";
			return new Promise((resolve) => {
				let done = false;
				const finish = (value) => {
					if (done) return;
					done = true;
					window.removeEventListener("keydown", onKey, true);
					window.removeEventListener("keyup", onKey, true);
					if (session === finish) session = null;
					if (activeSession === finish) activeSession = null;
					win.hide();
					resolve(value);
				};
				session = finish;
				activeSession = finish;
				window.addEventListener("keydown", onKey, true);
				window.addEventListener("keyup", onKey, true);
				if (!rendered) {
					rendered = true;
					renderAll();
				} else {
					win.show();
					update();
					if (hadSearch) applySearch();
					resetScroll();
				}
			});
		};
		return {
			signature,
			open,
			alive: () => !closed
		};
	}
	var SQUAD_PICKER_ID = "nxSquadPicker";
	var LIST_PICKER_ID = "nxListPicker";
	function eventHeroes() {
		return getEventHeroIds().filter((id) => heroById(id)).sort((a, b) => unitName(a).localeCompare(unitName(b)));
	}
	function eventPets() {
		const petLib = getPetLib();
		return getEventPetIds().filter((id) => petLib[id]).sort((a, b) => unitName(a).localeCompare(unitName(b)));
	}
	function pickerRanks() {
		return RANKS$1.map((r) => ({
			rank: r.rank,
			art: rankCardArt(r),
			dot: r.dot,
			title: I18N(r.key)
		}));
	}
	function pickerTexts(title) {
		return {
			title,
			tabHeroes: I18N("NX_PICK_TAB_HEROES"),
			tabPets: I18N("NX_PICK_TAB_PETS"),
			heroesTitle: I18N("NX_PICK_HEROES_TITLE"),
			search: gameSearchHint() || I18N("NX_PICK_SEARCH"),
			petsTitle: I18N("NX_PICK_PETS_TITLE"),
			save: I18N("NX_PICK_SAVE"),
			cancel: I18N("NX_CANCEL"),
			needOne: I18N("NX_PICK_NEED"),
			full: I18N("NX_PICK_FULL"),
			patronAdd: I18N("NX_PATRON_ADD"),
			patronTitle: I18N("NX_PATRON_TITLE"),
			patronChosen: I18N("NX_PATRON_CHOSEN"),
			patronRemove: I18N("NX_PATRON_REMOVE"),
			patronBusy: (hero) => I18N("NX_PATRON_BUSY", { hero }),
			patronFree: I18N("NX_PATRON_FREE"),
			patronNone: I18N("NX_PATRON_NONE")
		};
	}
	var teamString = (team) => team.map((e) => `${e.id}/${e.rank}/${e.pet || "-"}`).join(", ");
	async function openHeroListPicker(heroes, title, max = NX_TEAM_SIZE, withRanks = false, windowId = LIST_PICKER_ID) {
		const ids = eventHeroes();
		const limit = Math.max(1, Math.min(NX_TEAM_SIZE, max));
		const team = new Map();
		for (const item of heroes) {
			const id = Number(item.id);
			const rank = withRanks ? rankOf(Number(item.rank ?? 1)).rank : RANKS$1[0].rank;
			if (ids.includes(id) && team.size < limit) team.set(id, {
				id,
				rank,
				pet: 0
			});
		}
		const result = await openUnitPicker({
			id: windowId,
			heroes: ids,
			limit,
			ranks: pickerRanks(),
			showRanks: withRanks,
			petArt: EVENT_PET_ART,
			team: [...team.values()],
			texts: pickerTexts(title),
			allowEmpty: true
		});
		if (!result) return null;
		return {
			heroIds: result.team.map((e) => e.id),
			ranks: Object.fromEntries(result.team.map((e) => [e.id, e.rank]))
		};
	}
	async function openSquadPicker(teamRaw, mainPet) {
		const parsed = String(teamRaw ?? "").trim() ? parseArchdemonNewTeam(teamRaw) : null;
		const team = parsed?.kind === "team" ? parsed.heroes.map((id) => ({
			id,
			rank: rankOf(parsed.targets[id]).rank,
			pet: Number(parsed.favor[id] ?? 0)
		})) : [];
		const result = await openUnitPicker({
			id: SQUAD_PICKER_ID,
			heroes: eventHeroes(),
			pets: eventPets(),
			limit: NX_TEAM_SIZE,
			ranks: pickerRanks(),
			showRanks: true,
			petArt: EVENT_PET_ART,
			team,
			mainPet: Number(mainPet) || 0,
			texts: pickerTexts(I18N("NX_PICK_TITLE")),
			validate: (picked) => {
				const verdict = parseArchdemonNewTeam(teamString(picked));
				return verdict.kind === "error" ? verdict.error : null;
			}
		});
		if (!result) return null;
		return {
			teamRaw: teamString(result.team),
			mainPet: result.mainPet
		};
	}
	var petId = (n) => n > 0 && n < 100 ? 6e3 + n : n;
	function readCache$2(storage) {
		try {
			const cached = JSON.parse(storage.getItem(NX_PRESETS_STORAGE_KEY) ?? "null");
			return cached && Array.isArray(cached.data) ? cached : null;
		} catch {
			return null;
		}
	}
	function writeCache$2(storage, data, now) {
		try {
			storage.setItem(NX_PRESETS_STORAGE_KEY, JSON.stringify({
				exp: now + NX_PRESETS_TTL_MS,
				data
			}));
		} catch (e) {
			console.error(e);
		}
	}
	var PresetsClient = class {
		options;
		constructor(options = {}) {
			this.options = options;
		}
		async loadRows({ force = false } = {}) {
			const { storage = globalThis.localStorage, clock = Date.now, fetchImpl = globalThis.fetch, urls = NX_PRESETS_URLS } = this.options;
			const now = clock();
			const cached = storage ? readCache$2(storage) : null;
			if (cached && cached.exp > now && !force) return {
				rows: cached.data,
				source: "cache"
			};
			const errors = [];
			for (const url of mirrorOrder(storage, urls)) try {
				const data = await fetchRows(fetchImpl, url);
				if (storage) {
					writeCache$2(storage, data, now);
					rememberMirror(storage, url);
				}
				return {
					rows: data,
					source: "network",
					url
				};
			} catch (e) {
				console.error(`Сборки: зеркало ${url} не ответило`, e);
				errors.push(`${new URL(url).hostname}: ${String(e?.message ?? e)}`);
			}
			const error = errors.join("; ") || "нет зеркал";
			if (cached) return {
				rows: cached.data,
				source: "stale",
				error
			};
			return {
				rows: [],
				source: "none",
				error
			};
		}
		forceWait() {
			const { storage = globalThis.localStorage, clock = Date.now } = this.options;
			const now = clock();
			let last = null;
			try {
				const raw = storage?.getItem(NX_PRESETS_FORCE_KEY);
				last = raw == null ? null : Number(raw);
			} catch {
				last = null;
			}
			if (last == null || !Number.isFinite(last)) return 0;
			return Math.max(0, last + NX_PRESETS_FORCE_INTERVAL_MS - now);
		}
		markForced() {
			const { storage = globalThis.localStorage, clock = Date.now } = this.options;
			const now = clock();
			try {
				storage?.setItem(NX_PRESETS_FORCE_KEY, String(now));
			} catch (e) {
				console.error(e);
			}
		}
		async load(buff, { force = false, eventId = currentEventId() } = {}) {
			const loaded = await this.loadRows({ force });
			const presets = [];
			let dropped = 0;
			let otherEvent = 0;
			for (const row of loaded.rows) {
				if (isEventRow(row)) continue;
				const preset = decodePresetRow(row);
				if (preset && preset.event && preset.event !== eventId) {
					otherEvent++;
					continue;
				}
				const parsed = preset && validatePreset(preset);
				if (!parsed) {
					dropped++;
					continue;
				}
				presets.push({
					...preset,
					parsed
				});
			}
			if (otherEvent) console.log(`Сборки: другого события ${otherEvent} из ${loaded.rows.length}`);
			if (dropped) console.log(`Сборки: не подошли текущему событию или испорчены ${dropped} из ${loaded.rows.length}`);
			const strategy = eventInfo(loaded.rows, eventId, "strategy");
			const sites = eventInfo(loaded.rows, eventId, "sites");
			return {
				presets: sortPresets(presets, buff),
				strategies: decodeStrategyList(strategy?.strategy),
				sites: sites ? decodeSites(sites.sites) : null,
				source: loaded.source,
				error: loaded.error,
				dropped
			};
		}
	};
	async function fetchRows(fetchImpl, url) {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), NX_PRESETS_TIMEOUT_MS);
		let response;
		try {
			response = await fetchImpl(url, {
				signal: controller.signal,
				cache: "no-cache"
			});
		} finally {
			clearTimeout(timer);
		}
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		const data = await response.json();
		if (!Array.isArray(data)) throw new Error("ответ не массив");
		return data;
	}
	function mirrorOrder(storage, urls = NX_PRESETS_URLS) {
		let last = null;
		try {
			last = storage?.getItem(NX_PRESETS_MIRROR_KEY) ?? null;
		} catch {
			last = null;
		}
		return urls.includes(last) ? [last, ...urls.filter((u) => u !== last)] : [...urls];
	}
	function rememberMirror(storage, url) {
		try {
			storage.setItem(NX_PRESETS_MIRROR_KEY, url);
		} catch (e) {
			console.error(e);
		}
	}
	function decodePresetRow(row) {
		if (!Array.isArray(row) || row.length < 9) return null;
		const [author, videoType, videoId, damage, buff, coins, talismans, mainPet, heroes, strategy, chapter, event] = row;
		if (typeof author !== "string") return null;
		if (!Array.isArray(talismans) || talismans.length !== 2 || !talismans.every(Number.isInteger)) return null;
		if (!Array.isArray(heroes) || !heroes.length || heroes.length % 3 || heroes.length > 15 || !heroes.every(Number.isInteger)) return null;
		const blocks = [];
		for (let i = 0; i < heroes.length; i += 3) {
			const [hero, rank, patron] = heroes.slice(i, i + 3);
			if (![
				1,
				3,
				7
			].includes(rank)) return null;
			blocks.push(`${hero}/${rank}/${patron ? petId(patron) : "-"}`);
		}
		const video = NX_PRESET_VIDEO[videoType];
		return {
			author: author.trim().slice(0, 40),
			videoUrl: video && typeof videoId === "string" && video.id.test(videoId) ? video.prefix + videoId : null,
			damage: Number.isFinite(damage) && damage > 0 ? damage : 0,
			buff: Number.isInteger(buff) && buff >= 0 ? buff : 0,
			coins: Number.isInteger(coins) && coins > 0 ? coins : 0,
			talismanIds: talismans.map(Number),
			mainPet: Number.isInteger(mainPet) && mainPet > 0 ? petId(mainPet) : 0,
			teamRaw: blocks.join(", "),
			strategy: strategy == null ? null : decodeStrategy(strategy),
			chapter: Number.isInteger(chapter) && chapter >= 1 && chapter <= NX_MAX_CHAPTER ? chapter : 0,
			event: Number.isInteger(event) && event > 0 ? event : 0
		};
	}
	function isEventRow(row) {
		return Boolean(row) && typeof row === "object" && !Array.isArray(row);
	}
	function eventInfo(rows, eventId, field) {
		const infos = rows.filter(isEventRow).filter((row) => field in row);
		return (eventId > 0 ? infos.find((row) => Number(row.event) === eventId) : void 0) ?? infos.find((row) => row.event === void 0 || row.event === null || row.event === 0);
	}
	function decodeSites(raw) {
		if (!Array.isArray(raw)) return [];
		const sites = [];
		for (const item of raw) {
			if (!item || typeof item !== "object" || Array.isArray(item)) continue;
			const { name, url } = item;
			if (typeof name !== "string" || !name.trim() || name.length > 40) continue;
			if (typeof url !== "string" || url.length > 300 || !isHttpsUrl(url)) continue;
			sites.push({
				name: name.trim(),
				url
			});
			if (sites.length === NX_PRESET_SITES_MAX) break;
		}
		return sites;
	}
	function isHttpsUrl(value) {
		try {
			const url = new URL(value);
			return url.protocol === "https:" && Boolean(url.hostname);
		} catch {
			return false;
		}
	}
	function intIn(value, min, max) {
		return Number.isInteger(value) && value >= min && value <= max ? value : null;
	}
	function decodeStrategy(raw) {
		if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
		const { buff = [0, NX_STRATEGY_MAX_BUFF], carry, sacrifice, point, chapters, cards, reserve, refreshes, ascend, start, carryAnyPrice, noSacrifice, buyBefore, manual } = raw;
		const startCount = start === void 0 ? 0 : intIn(start, 0, NX_TEAM_SIZE);
		if (startCount === null) return null;
		const flag = (value) => value === void 0 ? false : typeof value === "boolean" ? value : null;
		const anyPrice = flag(carryAnyPrice);
		const noLoss = flag(noSacrifice);
		const own = flag(manual);
		if (anyPrice === null || noLoss === null || own === null) return null;
		const isId = (v) => Number.isInteger(v) && v > 0;
		if (!Array.isArray(buff) || buff.length !== 2) return null;
		const [buffMin, buffMax] = buff;
		if (!Number.isInteger(buffMin) || !Number.isInteger(buffMax) || buffMin < 0 || buffMin > buffMax || buffMax > NX_STRATEGY_MAX_BUFF) return null;
		if (!Array.isArray(carry) || !carry.length && !startCount && !own || carry.length % 2 || carry.length > NX_TEAM_SIZE * 2) return null;
		const carryHeroes = [];
		const carryTargets = {};
		for (let i = 0; i < carry.length; i += 2) {
			const [hero, rank] = carry.slice(i, i + 2);
			if (!isId(hero) || ![
				1,
				3,
				7
			].includes(rank) || carryHeroes.includes(hero)) return null;
			carryHeroes.push(hero);
			carryTargets[hero] = rank;
		}
		const sacrificeHeroes = Array.isArray(sacrifice) ? sacrifice : sacrifice === void 0 && (startCount || noLoss || own) ? [] : [sacrifice];
		if (!sacrificeHeroes.length && !startCount && !noLoss && !own || sacrificeHeroes.length > NX_SACRIFICE_CANDIDATES || !sacrificeHeroes.every(isId)) return null;
		if (new Set(sacrificeHeroes).size !== sacrificeHeroes.length) return null;
		const sacrificePoint = point === void 0 && noLoss ? NX_DEFAULT_SACRIFICE_POINT : intIn(point, 1, NX_MAX_SACRIFICE_POINT);
		if (sacrificePoint === null) return null;
		const chapterList = chapters === void 0 ? [] : chapters;
		if (!Array.isArray(chapterList) || !chapterList.every((n) => intIn(n, 1, NX_MAX_CHAPTER) !== null)) return null;
		if (new Set(chapterList).size !== chapterList.length) return null;
		const cardsRule = cards === void 0 ? "none" : cards;
		if (!NX_UNKNOWN_CARDS.includes(cardsRule)) return null;
		const reserveCount = reserve === void 0 ? 0 : intIn(reserve, 0, NX_POINT1_MAX_REFRESHES);
		const refreshCount = refreshes === void 0 ? 0 : intIn(refreshes, 0, NX_SACRIFICE_MAX_REFRESHES);
		if (reserveCount === null || refreshCount === null) return null;
		const ascendList = ascend === void 0 ? [] : ascend;
		if (!Array.isArray(ascendList) || ascendList.length > NX_TEAM_SIZE || !ascendList.every(isId)) return null;
		if (new Set(ascendList).size !== ascendList.length) return null;
		let buyBeforeRule = null;
		if (buyBefore !== void 0) {
			if (!Array.isArray(buyBefore) || buyBefore.length !== 2 && buyBefore.length !== 3) return null;
			const buyPoint = intIn(buyBefore[0], 1, NX_MAX_SACRIFICE_POINT);
			const buyCount = intIn(buyBefore[1], 1, NX_TEAM_SIZE);
			if (buyPoint === null || buyCount === null) return null;
			const buyList = buyBefore.length === 3 ? buyBefore[2] : [];
			if (!Array.isArray(buyList) || buyList.length > buyCount) return null;
			const buyHeroes = [];
			const buyRanks = {};
			for (const item of buyList) {
				const [hero, rank] = Array.isArray(item) && item.length === 2 ? item : [item, 1];
				if (!isId(hero) || ![
					1,
					3,
					7
				].includes(rank) || buyHeroes.includes(hero)) return null;
				buyHeroes.push(hero);
				if (rank > 1) buyRanks[hero] = rank;
			}
			buyBeforeRule = {
				point: buyPoint,
				count: buyCount,
				heroes: buyHeroes,
				...Object.keys(buyRanks).length ? { ranks: buyRanks } : {}
			};
		}
		return {
			buffMin,
			buffMax,
			carryHeroes,
			carryTargets,
			sacrificeHeroes: [...sacrificeHeroes],
			sacrificePoint,
			chapters: chapterList.map(Number),
			cards: cardsRule,
			reserve: reserveCount,
			refreshes: refreshCount,
			ascend: [...ascendList],
			start: startCount,
			carryAnyPrice: anyPrice,
			noSacrifice: noLoss,
			buyBefore: buyBeforeRule,
			manual: own
		};
	}
	function encodeStrategy(strategy) {
		const raw = {
			carry: strategy.carryHeroes.flatMap((id) => [id, Number(strategy.carryTargets[id] ?? 1)]),
			point: strategy.sacrificePoint
		};
		if (strategy.sacrificeHeroes.length) raw.sacrifice = [...strategy.sacrificeHeroes];
		if (strategy.chapters.length) raw.chapters = [...strategy.chapters];
		if (strategy.cards !== "none") raw.cards = strategy.cards;
		if (strategy.reserve) raw.reserve = strategy.reserve;
		if (strategy.refreshes) raw.refreshes = strategy.refreshes;
		if (strategy.ascend.length) raw.ascend = [...strategy.ascend];
		if (strategy.start) raw.start = strategy.start;
		if (strategy.carryAnyPrice) raw.carryAnyPrice = true;
		if (strategy.noSacrifice) raw.noSacrifice = true;
		if (strategy.buyBefore) {
			const { point, count, heroes, ranks = {} } = strategy.buyBefore;
			const list = heroes.map((id) => Number(ranks[id] ?? 1) > 1 ? [id, Number(ranks[id])] : id);
			raw.buyBefore = list.length ? [
				point,
				count,
				list
			] : [point, count];
		}
		if (strategy.manual) raw.manual = true;
		return raw;
	}
	function decodeStrategyList(raw) {
		if (!Array.isArray(raw)) return [];
		const list = raw.map(decodeStrategy).filter((s) => s !== null);
		if (list.length !== raw.length) console.log(`Стратегии: испорчены ${raw.length - list.length} из ${raw.length}`);
		return list;
	}
	var coversChapter = (strategy, chapter) => strategy.chapters.length === 0 || strategy.chapters.includes(chapter);
	var coversBuff = (strategy, buff) => buff >= strategy.buffMin && buff <= strategy.buffMax;
	function builtinStrategies(eventId) {
		return decodeStrategyList(NX_BUILTIN_STRATEGIES[eventId] ?? []);
	}
	function strategyCandidates(preset, buff, eventStrategies = [], chapter = 0, eventId = currentEventId()) {
		const list = [];
		if (preset.strategy && coversChapter(preset.strategy, chapter)) list.push({
			strategy: preset.strategy,
			source: "preset"
		});
		const event = eventStrategies.find((s) => coversChapter(s, chapter));
		if (event) list.push({
			strategy: event,
			source: "event"
		});
		const builtin = builtinStrategies(eventId).find((s) => coversBuff(s, buff) && coversChapter(s, chapter));
		if (builtin) list.push({
			strategy: builtin,
			source: "builtin"
		});
		return list;
	}
	function chooseStrategy(preset, buff, eventStrategies, chapterId, chapterNumber = 0, eventId = currentEventId()) {
		const list = strategyCandidates(preset, buff, eventStrategies, chapterNumber, eventId);
		return (list[0]?.source === "preset" && list[0].strategy.manual ? list[0] : void 0) ?? list.find((c) => carryUnavailable(chapterId, c.strategy.carryHeroes).length === 0) ?? list[0] ?? null;
	}
	function presetsForChapter(presets, chapter) {
		return presets.filter((preset) => preset.chapter === 0 || preset.chapter === chapter);
	}
	function validatePreset(preset) {
		const parsed = parseArchdemonNewTeam(preset.teamRaw);
		if (parsed.kind === "error") return null;
		const pets = getEventPetIds();
		if (preset.mainPet && pets.length && !pets.includes(preset.mainPet)) return null;
		const all = talismanTable();
		const [first, second] = preset.talismanIds;
		const usable = (id, roll) => {
			const talisman = Object.values(all).find((e) => Number(e.id) === id);
			return Boolean(talisman) && emblemDrops(talisman) && !NX_EXCLUDED_TALISMAN_IDS.includes(id) && (roll === 1 || !talisman.firstChoiceOnly);
		};
		if (first === second || !usable(first, 1) || !usable(second, 2)) return null;
		return parsed;
	}
	function ownBuildCheck(preset, chapterCount) {
		if (chapterCount > 0 && preset.chapter > chapterCount) return { problem: I18N("NX_MY_PROBLEM_CHAPTER", { chapter: preset.chapter }) };
		const parsed = parseArchdemonNewTeam(preset.teamRaw);
		if (parsed.kind === "error") return { problem: parsed.error.replace(/<[^>]+>/g, "") };
		const pets = getEventPetIds();
		if (preset.mainPet && pets.length && !pets.includes(preset.mainPet)) return { problem: I18N("NX_MY_PROBLEM_PET", { pet: unitName(preset.mainPet) }) };
		const all = Object.values(talismanTable());
		for (const [index, id] of preset.talismanIds.entries()) {
			if (!id) continue;
			const talisman = all.find((e) => Number(e.id) === id);
			if (!talisman || !emblemDrops(talisman) || NX_EXCLUDED_TALISMAN_IDS.includes(id) || index > 0 && talisman.firstChoiceOnly) return { problem: I18N("NX_MY_PROBLEM_EMBLEM", { emblem: emblemName(id) }) };
		}
		if (preset.talismanIds[0] && preset.talismanIds[0] === preset.talismanIds[1]) return { problem: I18N("NX_ERR_TALISMAN_DUP") };
		return { parsed };
	}
	function sortPresets(list, buff) {
		return [...list].sort((a, b) => {
			return (a.buff === buff ? 0 : 1) - (b.buff === buff ? 0 : 1) || a.buff - b.buff || b.damage - a.damage;
		});
	}
	function presetSetup(preset, { chapterId, chapterNumber = 0, keepExtraCoins = false, buff = preset.buff, eventStrategies = [], eventId = currentEventId() }) {
		const choice = preset.talismanIds[0] === NX_WEALTH_TALISMAN_ID ? chooseStrategy(preset, buff, eventStrategies, chapterId, chapterNumber, eventId) : null;
		const cards = choice?.strategy.cards ?? "none";
		const carry = choice?.strategy.carryHeroes ?? [];
		const parsed = preset.parsed ?? parseArchdemonNewTeam(preset.teamRaw);
		const targetPercent = preset.coins ? coinsToPercent(preset.coins) : 0;
		return {
			chapterId,
			chapterNumber,
			heroes: parsed.heroes,
			targets: parsed.targets,
			favor: parsed.favor,
			favorPets: parsed.favorPets,
			mainPet: preset.mainPet,
			petsToCollect: [...new Set([...parsed.favorPets, preset.mainPet].filter(Boolean))],
			talismanId: preset.talismanIds[0],
			talismanIds: [...preset.talismanIds],
			minCoins: targetPercent ? minCoinsForPercent(targetPercent) : null,
			presetPercent: targetPercent || null,
			keepExtraCoins,
			carryHeroes: [...carry],
			carryTargets: { ...choice?.strategy.carryTargets },
			carryExtraHeroes: [],
			autoStart: choice?.strategy.manual === true && carry.length === 0,
			startRefreshes: choice?.strategy.reserve ?? 0,
			sacrificeHeroes: choice?.strategy.noSacrifice ? [] : [...choice?.strategy.sacrificeHeroes ?? []],
			sacrificeRefreshes: choice?.strategy.refreshes ?? 0,
			carryAnyPrice: choice?.strategy.carryAnyPrice === true,
			noSacrifice: choice?.strategy.noSacrifice === true,
			sacrificePoint: choice?.strategy.sacrificePoint ?? NX_DEFAULT_SACRIFICE_POINT,
			ascendHeroes: [...choice?.strategy.ascend ?? (preset.strategy?.manual ? preset.strategy.ascend : [])],
			startBuy: choice?.strategy.start ?? 0,
			buyBeforePoint: choice?.strategy.buyBefore?.point ?? 0,
			buyBeforeCount: choice?.strategy.buyBefore?.count ?? 0,
			buyBeforeHeroes: [...choice?.strategy.buyBefore?.heroes ?? []],
			buyBeforeRanks: { ...choice?.strategy.buyBefore?.ranks },
			pauseAfterBoss: false,
			buyAnyRandomLots: cards === "any",
			skipRandomLots: cards === "none",
			stopIfIncomplete: false,
			preset: {
				author: preset.author,
				damage: preset.damage,
				buff: preset.buff,
				coins: preset.coins,
				strategy: choice?.source
			}
		};
	}
	var STAGES = {
		alpha: 0,
		beta: 1,
		rc: 2
	};
	function parseVersion(version) {
		const m = /^\s*(\d+)\.(\d+)(?:\.(\d+))?(?:-([a-z]+))?/i.exec(String(version ?? ""));
		if (!m) return null;
		const stage = m[4] ? STAGES[m[4].toLowerCase()] ?? 0 : 3;
		return [
			Number(m[1]),
			Number(m[2]),
			Number(m[3] ?? 0),
			stage
		];
	}
	function isNewer(candidate, current) {
		const a = parseVersion(candidate);
		const b = parseVersion(current);
		if (!a || !b) return false;
		for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
		return false;
	}
	function versionFromHeader(text) {
		return /\/\/\s*@version\s+(\S+)/.exec(text)?.[1] ?? null;
	}
	function readCache$1(storage) {
		try {
			const cached = JSON.parse(storage?.getItem(NX_UPDATE_STORAGE_KEY) ?? "null");
			return cached && Number.isFinite(cached.exp) ? cached : null;
		} catch {
			return null;
		}
	}
	function writeCache$1(storage, cache) {
		try {
			storage?.setItem(NX_UPDATE_STORAGE_KEY, JSON.stringify(cache));
		} catch (e) {
			console.error(e);
		}
	}
	function cacheBustedUrl(url, now) {
		return `${url}${url.includes("?") ? "&" : "?"}t=${Math.floor(now / NX_UPDATE_BUST_MS)}`;
	}
	async function fetchVersion(fetchImpl, url) {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), NX_PRESETS_TIMEOUT_MS);
		try {
			const response = await fetchImpl(url, {
				headers: { Range: `bytes=0-1023` },
				cache: "no-store",
				signal: controller.signal
			});
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const version = versionFromHeader(await response.text());
			if (!version) throw new Error("нет @version в шапке");
			return version;
		} finally {
			clearTimeout(timer);
		}
	}
	async function checkForUpdate(options = {}) {
		const { storage = globalThis.localStorage, clock = Date.now, fetchImpl = globalThis.fetch, urls = NX_UPDATE_URLS } = options;
		const now = clock();
		const cached = readCache$1(storage);
		if (cached && cached.exp > now && cached.exp - now <= Math.max(NX_UPDATE_TTL_MS, NX_UPDATE_RETRY_MS)) return cached.version;
		for (const url of urls) try {
			const version = await fetchVersion(fetchImpl, cacheBustedUrl(url, now));
			writeCache$1(storage, {
				exp: now + NX_UPDATE_TTL_MS,
				version
			});
			return version;
		} catch (e) {
			console.log(`Проверка версии: ${new URL(url).hostname} не ответил`, e);
		}
		writeCache$1(storage, {
			exp: now + NX_UPDATE_RETRY_MS,
			version: null
		});
		return null;
	}
	function availableUpdate(current, storage = globalThis.localStorage) {
		const version = readCache$1(storage)?.version ?? null;
		return isNewer(version, current) ? version : null;
	}
	function onGamePage() {
		return typeof location !== "undefined" && typeof fetch === "function" && /(^|\.)(hero-wars\.com|hero-wars\.cn|fbsbx\.com)$/.test(location.hostname);
	}
	var ROW = {
		author: 0,
		damage: 3,
		buff: 4,
		coins: 5,
		talismans: 6,
		mainPet: 7,
		heroes: 8,
		strategy: 9,
		chapter: 10,
		event: 11
	};
	function storageOf(options) {
		return options.storage === void 0 ? globalThis.localStorage ?? null : options.storage;
	}
	function newBuildId() {
		return (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`).replace(/-/g, "").slice(0, 16);
	}
	function decodeBuildRow(row) {
		const preset = decodePresetRow(row);
		if (!preset) return null;
		const raw = row;
		if (!Number.isInteger(raw[ROW.chapter]) || preset.chapter < 1 || preset.chapter > NX_MY_BUILD_MAX_CHAPTER) return null;
		if (!buffOk(raw[ROW.buff])) return null;
		if (preset.talismanIds[0] === NX_WEALTH_TALISMAN_ID && !preset.strategy) return null;
		if (raw[ROW.strategy] != null && !preset.strategy) return null;
		return preset;
	}
	function buffOk(value) {
		return Number.isInteger(value) && value >= 0 && value <= NX_MY_BUILD_MAX_BUFF && value % NX_MY_BUILD_BUFF_STEP === 0;
	}
	function buildContentKey(row) {
		const preset = decodeBuildRow(row);
		if (!preset) return "";
		const heroes = preset.teamRaw.split(",").map((e) => e.trim()).sort();
		const strategy = preset.strategy ? encodeStrategy(preset.strategy) : null;
		return JSON.stringify([
			preset.chapter,
			preset.buff,
			preset.coins,
			preset.talismanIds,
			preset.mainPet,
			heroes,
			sortKeys(strategy)
		]);
	}
	function sortKeys(value) {
		if (Array.isArray(value)) return value.map(sortKeys);
		if (!value || typeof value !== "object") return value;
		return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]));
	}
	function loadMyBuilds(options = {}) {
		const storage = storageOf(options);
		let data;
		try {
			data = JSON.parse(storage?.getItem(NX_MY_BUILDS_KEY) ?? "null");
		} catch {
			data = null;
		}
		const list = Array.isArray(data?.builds) ? data.builds : [];
		const builds = list.filter((e) => !!e && typeof e.id === "string" && Array.isArray(e.row) && decodeBuildRow(e.row) !== null);
		if (builds.length !== list.length) console.log(`Свои сборки: испорчены ${list.length - builds.length} из ${list.length}`);
		return builds.map((e) => ({
			id: e.id,
			row: withAuthor(e.row, ""),
			at: Number(e.at) || 0
		}));
	}
	function saveMyBuilds(builds, options = {}) {
		try {
			storageOf(options)?.setItem(NX_MY_BUILDS_KEY, JSON.stringify({ builds }));
			return true;
		} catch (e) {
			console.error(e);
			return false;
		}
	}
	function teamTriples(teamRaw) {
		return teamRaw.split(",").map((block) => block.trim()).filter(Boolean).flatMap((block) => {
			const [hero, rank, patron] = block.split("/");
			return [
				Number(hero),
				Number(rank),
				patron && patron !== "-" ? Number(patron) : 0
			];
		});
	}
	function normalizeBuildRow(row) {
		const preset = decodeBuildRow(row);
		if (!preset) return null;
		return [
			"",
			0,
			"",
			preset.damage,
			preset.buff,
			preset.coins,
			[...preset.talismanIds],
			preset.mainPet,
			teamTriples(preset.teamRaw),
			preset.strategy ? encodeStrategy(preset.strategy) : null,
			preset.chapter,
			0
		];
	}
	function addBuilds(rows, options = {}) {
		const clock = options.clock ?? Date.now;
		const builds = loadMyBuilds(options);
		const keys = new Set(builds.map((e) => buildContentKey(e.row)));
		const result = {
			added: 0,
			duplicates: 0,
			invalid: 0,
			full: 0
		};
		for (const row of rows) {
			const key = buildContentKey(row);
			if (!key) {
				result.invalid++;
				continue;
			}
			if (keys.has(key)) {
				result.duplicates++;
				continue;
			}
			if (builds.length >= NX_MY_BUILDS_MAX) {
				result.full++;
				continue;
			}
			keys.add(key);
			builds.push({
				id: newBuildId(),
				row: normalizeBuildRow(row),
				at: clock()
			});
			result.added++;
		}
		if (result.added && !saveMyBuilds(builds, options)) return {
			...result,
			added: 0,
			failed: true
		};
		return result;
	}
	function updateBuild(id, row, options = {}) {
		if (!decodeBuildRow(row)) return false;
		const builds = loadMyBuilds(options);
		const build = builds.find((e) => e.id === id);
		if (!build) return false;
		build.row = withAuthor(row, "");
		build.at = (options.clock ?? Date.now)();
		return saveMyBuilds(builds, options);
	}
	function deleteBuild(id, options = {}) {
		const builds = loadMyBuilds(options);
		const left = builds.filter((e) => e.id !== id);
		return left.length !== builds.length && saveMyBuilds(left, options);
	}
	function duplicateBuild(id, options = {}) {
		const builds = loadMyBuilds(options);
		const index = builds.findIndex((e) => e.id === id);
		if (index < 0 || builds.length >= NX_MY_BUILDS_MAX) return null;
		const copy = {
			id: newBuildId(),
			row: [...builds[index].row],
			at: (options.clock ?? Date.now)()
		};
		builds.splice(index + 1, 0, copy);
		return saveMyBuilds(builds, options) ? copy.id : null;
	}
	function buildRowFromForm(value, meta) {
		const talismans = [Number(value.talismanIds[0] ?? 0), Number(value.talismanIds[1] ?? 0)];
		const wealth = talismans[0] === NX_WEALTH_TALISMAN_ID;
		const heroes = value.heroes.flatMap((id) => [
			id,
			Number(value.targets[id]),
			Number(value.favor[id] ?? 0)
		]);
		const strategy = wealth ? {
			buffMin: 0,
			buffMax: NX_STRATEGY_MAX_BUFF,
			carryHeroes: [...value.carryHeroes],
			carryTargets: { ...value.carryTargets },
			sacrificeHeroes: value.noSacrifice ? [] : [...value.sacrificeHeroes],
			sacrificePoint: value.sacrificePoint,
			chapters: [],
			cards: value.buyAnyRandomLots ? "any" : "cheap",
			reserve: Number(value.startRefreshes) || 0,
			refreshes: Number(value.sacrificeRefreshes) || 0,
			ascend: [...value.ascendHeroes ?? []],
			start: 0,
			carryAnyPrice: value.carryAnyPrice === true,
			noSacrifice: value.noSacrifice === true,
			buyBefore: meta.buyBefore,
			manual: true
		} : value.ascendHeroes?.length ? {
			buffMin: 0,
			buffMax: NX_STRATEGY_MAX_BUFF,
			carryHeroes: [],
			carryTargets: {},
			sacrificeHeroes: [],
			sacrificePoint: value.sacrificePoint,
			chapters: [],
			cards: "none",
			reserve: 0,
			refreshes: 0,
			ascend: [...value.ascendHeroes],
			start: 0,
			carryAnyPrice: false,
			noSacrifice: false,
			buyBefore: null,
			manual: true
		} : null;
		return [
			"",
			0,
			"",
			meta.damage > 0 ? meta.damage : 0,
			meta.buff,
			wealth ? meta.coins : 0,
			talismans,
			Number(value.mainPet) || 0,
			heroes,
			strategy ? encodeStrategy(strategy) : null,
			meta.chapter,
			0
		];
	}
	function withAuthor(row, author) {
		const next = [...row];
		next[ROW.author] = String(author ?? "").trim().slice(0, 40);
		return next;
	}
	function settingsFromBuild(preset, base) {
		const strategy = preset.strategy;
		return {
			...base,
			team: preset.teamRaw,
			mainPet: preset.mainPet,
			talismans: [...preset.talismanIds],
			minCoins: preset.coins > 0 ? String(preset.coins) : "",
			carry: strategy ? strategy.carryHeroes.map((id) => `${id}/${strategy.carryTargets[id] ?? 1}`).join(", ") : "",
			sacrifice: strategy ? strategy.sacrificeHeroes.join(", ") : "",
			startRefreshes: strategy?.reserve ? String(strategy.reserve) : "",
			sacrificeRefreshes: strategy?.refreshes ? String(strategy.refreshes) : "",
			sacrificePoint: strategy?.sacrificePoint ?? base.sacrificePoint,
			buyAnyRandomLots: strategy?.cards === "any",
			ascend: strategy ? strategy.ascend.join(", ") : "",
			carryAnyPrice: strategy?.carryAnyPrice === true,
			noSacrifice: strategy?.noSacrifice === true,
			buyPoint: strategy?.buyBefore ? String(strategy.buyBefore.point) : "",
			buyCount: strategy?.buyBefore ? String(strategy.buyBefore.count) : "",
			buyHeroes: strategy?.buyBefore ? strategy.buyBefore.heroes.map((id) => `${id}/${strategy.buyBefore.ranks?.[id] ?? 1}`).join(", ") : ""
		};
	}
	var CODE_MAGIC = 167;
	var CODE_VERSION = 1;
	var FLAG_DEFLATE = 1;
	var CRC_TABLE = (() => {
		const table = new Uint32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
			table[n] = c >>> 0;
		}
		return table;
	})();
	function crc32(bytes) {
		let crc = 4294967295;
		for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ crc >>> 8;
		return (crc ^ 4294967295) >>> 0;
	}
	function toBase64Url(bytes) {
		let binary = "";
		for (const byte of bytes) binary += String.fromCharCode(byte);
		return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
	}
	function fromBase64Url(text) {
		if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
		try {
			const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - text.length % 4) % 4));
			return Uint8Array.from(binary, (char) => char.charCodeAt(0));
		} catch {
			return null;
		}
	}
	async function pipe(bytes, stream) {
		const copy = new Uint8Array(bytes.length);
		copy.set(bytes);
		const out = await new Response(new Blob([copy]).stream().pipeThrough(stream)).arrayBuffer();
		return new Uint8Array(out);
	}
	async function inflateLimited(body, limit) {
		const copy = new Uint8Array(body.length);
		copy.set(body);
		const reader = new Blob([copy]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
		const chunks = [];
		let size = 0;
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			size += value.length;
			if (size > limit) {
				await reader.cancel();
				return null;
			}
			chunks.push(value);
		}
		const out = new Uint8Array(size);
		let offset = 0;
		for (const chunk of chunks) {
			out.set(chunk, offset);
			offset += chunk.length;
		}
		return out;
	}
	var CODE_COMPACT = 178;
	var CODE_COMPACT_DEFLATE = 179;
	var PET_BASE = 6e3;
	var EMBLEM_BASE = 8e3;
	var RANKS = [
		1,
		3,
		7
	];
	function crc16(bytes) {
		let crc = 65535;
		for (const byte of bytes) {
			crc ^= byte << 8;
			for (let k = 0; k < 8; k++) crc = crc & 32768 ? (crc << 1 ^ 4129) & 65535 : crc << 1 & 65535;
		}
		return crc;
	}
	var NotCompact = class extends Error {};
	var Packer = class {
		bytes = [];
		num(value) {
			if (!Number.isInteger(value) || value < 0 || value > 268435455) throw new NotCompact();
			let v = value;
			while (v >= 128) {
				this.bytes.push(v & 127 | 128);
				v = Math.floor(v / 128);
			}
			this.bytes.push(v);
		}
		small(id, base) {
			if (id !== 0 && !(id > base && id < base + 100)) throw new NotCompact();
			this.num(id === 0 ? 0 : id - base);
		}
		rankPet(rank, pet = 0) {
			const code = RANKS.indexOf(rank);
			if (code < 0 || pet !== 0 && !(pet > PET_BASE && pet < 6064)) throw new NotCompact();
			this.bytes.push(code | (pet === 0 ? 0 : pet - PET_BASE) << 2);
		}
		list(ids) {
			this.num(ids.length);
			ids.forEach((id) => this.num(id));
		}
	};
	var Unpacker = class {
		at = 0;
		bytes;
		constructor(bytes) {
			this.bytes = bytes;
		}
		get done() {
			return this.at === this.bytes.length;
		}
		num() {
			let value = 0;
			for (let shift = 0; shift <= 21; shift += 7) {
				if (this.at >= this.bytes.length) throw new Error("конец кода");
				const byte = this.bytes[this.at++];
				value += (byte & 127) * 2 ** shift;
				if (!(byte & 128)) return value;
			}
			throw new Error("число длиннее 4 байт");
		}
		small(base) {
			const n = this.num();
			if (n > 99) throw new Error("номер не в своей сотне");
			return n === 0 ? 0 : base + n;
		}
		byte() {
			if (this.at >= this.bytes.length) throw new Error("конец кода");
			return this.bytes[this.at++];
		}
		rankPet() {
			const byte = this.byte();
			const rank = RANKS[byte & 3];
			if (rank === void 0) throw new Error("ранг не 1/3/7");
			return [rank, byte >> 2 ? PET_BASE + (byte >> 2) : 0];
		}
		list() {
			const n = this.num();
			if (n > 50) throw new Error("список длиннее 50");
			return Array.from({ length: n }, () => this.num());
		}
	};
	var SF = {
		manual: 1,
		carry: 2,
		sacrifice: 4,
		buyBefore: 8,
		cardsShift: 4,
		noSacrifice: 64,
		chapters: 128,
		reserve: 256,
		refreshes: 512,
		ascend: 1024,
		start: 2048,
		carryAnyPrice: 4096
	};
	function packStrategy(p, s) {
		if (s.buffMin !== 0 || s.buffMax !== NX_STRATEGY_MAX_BUFF) throw new NotCompact();
		const cards = NX_UNKNOWN_CARDS.indexOf(s.cards);
		if (cards < 0) throw new NotCompact();
		const flags = (s.carryHeroes.length ? SF.carry : 0) | (s.sacrificeHeroes.length ? SF.sacrifice : 0) | (s.chapters.length ? SF.chapters : 0) | (s.reserve ? SF.reserve : 0) | (s.refreshes ? SF.refreshes : 0) | (s.ascend.length ? SF.ascend : 0) | (s.start ? SF.start : 0) | (s.buyBefore ? SF.buyBefore : 0) | (s.carryAnyPrice ? SF.carryAnyPrice : 0) | (s.noSacrifice ? SF.noSacrifice : 0) | (s.manual ? SF.manual : 0) | cards << SF.cardsShift;
		p.num(flags);
		p.num(s.sacrificePoint);
		if (s.carryHeroes.length) {
			p.num(s.carryHeroes.length);
			for (const id of s.carryHeroes) {
				p.num(id);
				p.rankPet(Number(s.carryTargets[id] ?? 1));
			}
		}
		if (s.sacrificeHeroes.length) p.list(s.sacrificeHeroes);
		if (s.chapters.length) p.list(s.chapters);
		if (s.reserve) p.num(s.reserve);
		if (s.refreshes) p.num(s.refreshes);
		if (s.ascend.length) p.list(s.ascend);
		if (s.start) p.num(s.start);
		if (s.buyBefore) {
			const { point, count, heroes, ranks = {} } = s.buyBefore;
			p.num(point);
			p.num(count);
			p.num(heroes.length);
			for (const id of heroes) {
				p.num(id);
				p.rankPet(Number(ranks[id] ?? 1));
			}
		}
	}
	function unpackStrategy(u) {
		const flags = u.num();
		const has = (flag) => (flags & flag) !== 0;
		const sacrificePoint = u.num();
		const carryHeroes = [];
		const carryTargets = {};
		if (has(SF.carry)) {
			const n = u.num();
			for (let i = 0; i < n; i++) {
				const id = u.num();
				carryHeroes.push(id);
				carryTargets[id] = u.rankPet()[0];
			}
		}
		const sacrificeHeroes = has(SF.sacrifice) ? u.list() : [];
		const chapters = has(SF.chapters) ? u.list() : [];
		const reserve = has(SF.reserve) ? u.num() : 0;
		const refreshes = has(SF.refreshes) ? u.num() : 0;
		const ascend = has(SF.ascend) ? u.list() : [];
		const start = has(SF.start) ? u.num() : 0;
		let buyBefore = null;
		if (has(SF.buyBefore)) {
			const point = u.num();
			const count = u.num();
			const n = u.num();
			const heroes = [];
			const ranks = {};
			for (let i = 0; i < n; i++) {
				const id = u.num();
				heroes.push(id);
				const rank = u.rankPet()[0];
				if (rank > 1) ranks[id] = rank;
			}
			buyBefore = {
				point,
				count,
				heroes,
				...Object.keys(ranks).length ? { ranks } : {}
			};
		}
		const cards = NX_UNKNOWN_CARDS[flags >> SF.cardsShift & 3];
		if (!cards) throw new Error("карты не те");
		return {
			buffMin: 0,
			buffMax: NX_STRATEGY_MAX_BUFF,
			carryHeroes,
			carryTargets,
			sacrificeHeroes,
			sacrificePoint,
			chapters,
			cards,
			reserve,
			refreshes,
			ascend,
			start,
			carryAnyPrice: has(SF.carryAnyPrice),
			noSacrifice: has(SF.noSacrifice),
			buyBefore,
			manual: has(SF.manual)
		};
	}
	function packRows(rows) {
		const p = new Packer();
		p.num(rows.length);
		for (const row of rows) {
			const preset = decodeBuildRow(row);
			if (!preset || preset.event || preset.talismanIds.length !== 2 || preset.buff % NX_MY_BUILD_BUFF_STEP) throw new NotCompact();
			const damage = Math.round(preset.damage * 100);
			if (Math.abs(damage - preset.damage * 100) > 1e-6) throw new NotCompact();
			const triples = teamTriples(preset.teamRaw);
			const heroCount = triples.length / 3;
			if (preset.chapter < 1 || preset.chapter > 7 || heroCount > 5) throw new NotCompact();
			p.bytes.push(preset.chapter | (preset.strategy ? 8 : 0) | (damage > 0 ? 16 : 0) | heroCount << 5);
			p.num(preset.buff / NX_MY_BUILD_BUFF_STEP);
			p.num(preset.coins);
			if (damage > 0) p.num(damage);
			const [first = 0, second = 0] = preset.talismanIds.map((id) => id === 0 ? 0 : id - EMBLEM_BASE);
			if (!(first >= 0 && first <= 15 && second >= 0 && second <= 15)) throw new NotCompact();
			p.bytes.push(first << 4 | second);
			p.small(preset.mainPet, PET_BASE);
			for (let i = 0; i < triples.length; i += 3) {
				p.num(Number(triples[i]));
				p.rankPet(Number(triples[i + 1]), Number(triples[i + 2]));
			}
			if (preset.strategy) packStrategy(p, preset.strategy);
		}
		return Uint8Array.from(p.bytes);
	}
	function unpackRows(bytes) {
		const u = new Unpacker(bytes);
		const count = u.num();
		if (count < 1 || count > NX_MY_BUILDS_MAX) throw new Error("число сборок не то");
		const rows = [];
		for (let r = 0; r < count; r++) {
			const head = u.byte();
			const buff = u.num() * NX_MY_BUILD_BUFF_STEP;
			const coins = u.num();
			const damage = head & 16 ? u.num() / 100 : 0;
			const emblems = u.byte();
			const talismans = [emblems >> 4, emblems & 15].map((n) => n === 0 ? 0 : EMBLEM_BASE + n);
			const mainPet = u.small(PET_BASE);
			const heroCount = head >> 5;
			if (heroCount > 5) throw new Error("героев больше пяти");
			const heroes = [];
			for (let i = 0; i < heroCount; i++) {
				const id = u.num();
				const [rank, pet] = u.rankPet();
				heroes.push(id, rank, pet);
			}
			const strategy = head & 8 ? encodeStrategy(unpackStrategy(u)) : null;
			rows.push([
				"",
				0,
				"",
				damage,
				buff,
				coins,
				talismans,
				mainPet,
				heroes,
				strategy,
				head & 7,
				0
			]);
		}
		if (!u.done) throw new Error("лишнее в конце кода");
		return rows;
	}
	async function encodeBuildCode(rows) {
		const normal = rows.map(normalizeBuildRow);
		if (normal.length && normal.every((row) => row !== null)) try {
			const packed = packRows(normal);
			if (JSON.stringify(unpackRows(packed)) === JSON.stringify(normal)) {
				const deflated = normal.length > 1 && typeof CompressionStream === "function" ? await pipe(packed, new CompressionStream("deflate-raw")) : null;
				const body = deflated && deflated.length < packed.length ? deflated : packed;
				const bytes = new Uint8Array(1 + body.length + 2);
				bytes[0] = body === packed ? CODE_COMPACT : CODE_COMPACT_DEFLATE;
				bytes.set(body, 1);
				new DataView(bytes.buffer).setUint16(1 + body.length, crc16(bytes.subarray(0, 1 + body.length)));
				return toBase64Url(bytes);
			}
		} catch (e) {
			if (!(e instanceof NotCompact)) console.error(e);
		}
		const json = new TextEncoder().encode(JSON.stringify(rows));
		const deflate = typeof CompressionStream === "function";
		const body = deflate ? await pipe(json, new CompressionStream("deflate-raw")) : json;
		const bytes = new Uint8Array(3 + body.length + 4);
		bytes.set([
			CODE_MAGIC,
			CODE_VERSION,
			deflate ? FLAG_DEFLATE : 0
		], 0);
		bytes.set(body, 3);
		new DataView(bytes.buffer).setUint32(3 + body.length, crc32(bytes.subarray(0, 3 + body.length)));
		return toBase64Url(bytes);
	}
	async function decodeBuildCode(text) {
		const code = String(text ?? "").replace(/\s+/g, "");
		if (!code || code.length > NX_MY_BUILD_CODE_MAX) return { error: "format" };
		const bytes = fromBase64Url(code);
		if (!bytes || bytes.length < 4) return { error: "format" };
		if (bytes[0] === CODE_COMPACT || bytes[0] === CODE_COMPACT_DEFLATE) {
			const end = bytes.length - 2;
			if (new DataView(bytes.buffer, bytes.byteOffset).getUint16(end) !== crc16(bytes.subarray(0, end))) return { error: "format" };
			try {
				const body = bytes.subarray(1, end);
				const packed = bytes[0] === CODE_COMPACT_DEFLATE ? await inflateLimited(body, NX_MY_BUILD_JSON_MAX) : body;
				if (!packed) return { error: "format" };
				return { rows: unpackRows(packed) };
			} catch {
				return { error: "format" };
			}
		}
		if (bytes.length < 8 || bytes[0] !== CODE_MAGIC || bytes[1] !== CODE_VERSION) return { error: "format" };
		const end = bytes.length - 4;
		if (new DataView(bytes.buffer, bytes.byteOffset).getUint32(end) !== crc32(bytes.subarray(0, end))) return { error: "format" };
		try {
			const body = bytes.subarray(3, end);
			const json = bytes[2] & FLAG_DEFLATE ? await inflateLimited(body, NX_MY_BUILD_JSON_MAX) : body;
			if (!json) return { error: "format" };
			const rows = JSON.parse(new TextDecoder().decode(json));
			if (!Array.isArray(rows) || rows.length === 0 || rows.length > NX_MY_BUILDS_MAX) return { error: "format" };
			return { rows };
		} catch {
			return { error: "format" };
		}
	}
	function coinsOf(reward) {
		const coin = reward?.coin;
		return Number(coin?.[1080] ?? 0) || 0;
	}
	function capitalBonusPercent() {
		const emblem = Object.values(talismanTable()).find((e) => Number(e.id) === NX_WEALTH_TALISMAN_ID);
		const value = Number(emblem?.effectConfig?.shopCoinBonusPercent);
		return Number.isFinite(value) && value > 0 ? value : 10;
	}
	function coinBudget(chapterId, setup, coins) {
		const chapter = chapterById(chapterId);
		const points = chapterPoints(chapterId);
		if (!chapter || !points?.length) return null;
		const settings = currentEvent()?.settings ?? null;
		const bosses = new Map(chapterBosses(chapterId).map((e) => [e.id, e.boss]));
		const fragments = {};
		for (const [id, count] of Object.entries(chapter.initialUnitFragments ?? {})) if (Number(count) > 0) fragments[id] = Number(count);
		const sales = startSales(setup, fragments);
		for (const [heroId, count] of sales) fragments[heroId] = Number(fragments[heroId] ?? 0) - count;
		let money = Number(settings?.initialStallShopCurrencyAmount ?? 0) + sales.reduce((sum, [, count]) => sum + count, 0) * fragmentSellPrice("hero");
		const start = money;
		const capital = setup.talismanIds[0] === NX_WEALTH_TALISMAN_ID;
		const percent = capitalBonusPercent();
		const rollAt = getTalismanRollBosses(chapterId).find((n) => n > 0) ?? 2;
		const enter = (amount, before) => capital && before >= rollAt ? amount + Math.ceil(amount * percent / 100) : amount;
		const throwAt = capital && !setup.noSacrifice ? nearestSacrificePoint(setup.sacrificePoint, sacrificePointChoices(chapterId)) : 0;
		let lives = Number(settings?.initialLives ?? 3) || 3;
		const exchange = coinsOf(settings?.exchangeLivesReward);
		points.forEach((point, index) => {
			const boss = bosses.get(point.id);
			if (point.point === throwAt) for (let loss = 0; loss < NX_SACRIFICE_LOSSES; loss++) {
				lives--;
				money = enter(money + coinsOf(boss?.loseReward), point.point);
			}
			const last = index === points.length - 1;
			money = enter(money + coinsOf(boss?.reward) + (last ? Math.max(0, lives - 1) * exchange : 0), point.point + 1);
		});
		let price = 0;
		for (const heroId of setup.heroes) {
			const free = Math.min(Number(fragments[heroId] ?? 0), Number(setup.targets[heroId] ?? 0));
			price += Math.max(0, Number(setup.targets[heroId] ?? 0) - free) * NX_BUDGET_PART_PRICE;
		}
		price += setup.petsToCollect.length * NX_BUDGET_PET_PRICE;
		const ceiling = money - price;
		return {
			start,
			final: money,
			price,
			ceiling,
			reserve: coins > 0 ? ceiling - coins : null
		};
	}
	function loadRiskModes() {
		const raw = getSaveVal(NX_SAVE_KEYS.riskModes, null);
		const saved = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
		return {
			sellParts: saved.sellParts === true,
			noPace: saved.noPace === true
		};
	}
	function saveRiskModes(modes) {
		setSaveVal(NX_SAVE_KEYS.riskModes, {
			sellParts: modes.sellParts === true,
			noPace: modes.noPace === true
		});
	}
	function withRiskModes(setup, modes = loadRiskModes()) {
		return {
			...setup,
			sellParts: modes.sellParts,
			noPace: modes.noPace
		};
	}
	var WIN_ID$1 = "nxDialogWindow";
	var STAGE_W$2 = 640;
	var FRAME_X$2 = 7;
	var FRAME_Y$2 = 41;
	var HEADER_W$2 = 380;
	var C$2 = {
		title: "#ffcf84",
		text: "#f8e8c1",
		error: "#ff6b6b",
		ok: "LimeGreen"
	};
	var CLICK_GUARD_MS = 400;
	function windowAbove(root, zIndex) {
		return [...document.body.children].some((el) => el !== root && !el.classList.contains("nxHidden") && el.querySelector(":scope > div > .nxStage") !== null && Number(getComputedStyle(el).zIndex || 0) > zIndex);
	}
	async function dialogWindow(options) {
		const stageH = Math.max(240, Math.min(options.height ?? 360, window.innerHeight - 32));
		const zIndex = options.zIndex ?? 10060;
		const frameW = 626;
		const frameH = stageH - FRAME_Y$2 - 7;
		const buttonsY = FRAME_Y$2 + frameH - 72;
		const replyY = buttonsY - 30;
		const bodyTop = 81;
		const win = openGameWindow({
			id: WIN_ID$1,
			zIndex,
			stageW: STAGE_W$2,
			stageH,
			maxScale: 1,
			library: options.library
		});
		const { piece, label } = win;
		const headerX = 320 - HEADER_W$2 / 2;
		const single = !options.cancelText;
		win.render(piece("PopupBG_12_12_12_12", 20, 55, {
			render: {
				width: 600,
				height: frameH - 22
			},
			size: [600, frameH - 22],
			fallback: "background: #190e08; border-radius: 10px;"
		}) + piece("mainframeSep_64_64_2_2", FRAME_X$2, FRAME_Y$2, {
			render: {
				width: frameW,
				height: frameH
			},
			size: [frameW, frameH],
			fallback: "border: 3px solid #ce9767; border-radius: 12px;",
			cls: "nxNoHit"
		}) + piece("header_178_178_2", headerX, 14, {
			render: { width: HEADER_W$2 },
			size: [HEADER_W$2, 56],
			fallback: "background: linear-gradient(180deg, #8a5a2a, #4a2a10); border-radius: 10px;",
			cls: "nxNoHit"
		}) + label(options.title, 180, 14, 280, 56, 22, C$2.title) + piece("closeButton_32", 590, 26, {
			size: [46, 46],
			fallback: "background: #8a1c12; border: 2px solid #ce9767; border-radius: 50%; color: #fff; font: 700 20px/42px sans-serif; text-align: center;",
			inner: "✕",
			attrs: "data-cancel=\"1\"",
			cls: "nxBox"
		}) + `<div class="nxList" data-slot="body" style="left: 43px; top: ${bodyTop}px; width: 554px; height: ${replyY - bodyTop - 6}px; font: 15px/1.45 sans-serif; color: ${C$2.text}; user-select: text; text-align: left;">${options.html}</div><div data-slot="reply" style="position: absolute; left: 43px; top: ${replyY}px; width: 554px; height: 24px; font: 600 14px/24px sans-serif; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"></div>` + (single ? mediumButton(win, "green", STAGE_W$2 / 2 - 70, buttonsY, options.okText, "data-ok=\"1\"") : mediumButton(win, "green", STAGE_W$2 / 2 - 150, buttonsY, options.okText, "data-ok=\"1\"") + mediumButton(win, "boring", 330, buttonsY, options.cancelText, "data-cancel=\"1\"")));
		win.paintTexts();
		const body = win.stage.querySelector("[data-slot=\"body\"]");
		const replyBox = win.stage.querySelector("[data-slot=\"reply\"]");
		const reply = (message, tone = "error") => {
			replyBox.textContent = message;
			replyBox.title = message;
			replyBox.style.color = tone === "ok" ? C$2.ok : C$2.error;
		};
		return await new Promise((resolve) => {
			let done = false;
			let busy = false;
			const answer = (value) => {
				if (done) return;
				done = true;
				window.removeEventListener("keydown", onKey, true);
				window.removeEventListener("keyup", onKey, true);
				win.close();
				resolve(value);
			};
			const onKey = (event) => {
				if (event.key !== "Escape" || windowAbove(win.root, zIndex)) return;
				event.stopPropagation();
				event.preventDefault();
				if (event.type === "keyup") answer(false);
			};
			window.addEventListener("keydown", onKey, true);
			window.addEventListener("keyup", onKey, true);
			const openedAt = performance.now();
			win.root.addEventListener("click", (event) => {
				if (event.detail > 1 || performance.now() - openedAt < CLICK_GUARD_MS) return;
				const at = (selector) => event.target.closest(selector);
				if (at("[data-cancel]")) {
					answer(false);
					return;
				}
				if (!at("[data-ok]") || busy) return;
				if (!options.onOk) {
					answer(true);
					return;
				}
				busy = true;
				Promise.resolve(options.onOk(body)).then((result) => {
					if (result.message !== void 0) reply(result.message, result.tone);
					if (result.close) answer(true);
				}).catch((e) => {
					console.error(e);
					reply(String(e?.message ?? e));
				}).finally(() => {
					busy = false;
				});
			});
			win.onClose(() => answer(false));
			try {
				options.onOpen?.(body, reply);
			} catch (e) {
				console.error(e);
				reply(String(e?.message ?? e));
			}
		});
	}
	var dialogBox = { run: dialogWindow };
	function talismanIconUrl(library, talismanId, size) {
		const icon = talismanById(talismanId)?.clientData?.icon;
		return icon ? renderGui(library, icon, {
			file: "emblem_icons",
			width: size,
			height: size
		})?.url ?? "" : "";
	}
	function slotHtml(url, name, frame, size, border) {
		const inner = url ? `<img src="${url}" alt="" style="width: 100%; height: 100%; display: block; border-radius: 2px; background: #1b1f45; box-shadow: 0 0 0 1px rgba(20, 8, 30, 0.6);">` : "<div style=\"width: 100%; height: 100%; background: #1b1f45; border-radius: 2px;\"></div>";
		return `<div title="${escapeAttr(name)}" style="position: relative; width: ${size}px; height: ${size}px; padding: ${border}px; box-sizing: border-box; border-radius: 4px; background: ${frame}; box-shadow: 0 0 1px rgba(0, 0, 0, 0.7);">${inner}`;
	}
	function gameSlotHtml(library, url, name, frameSymbol, size, { octagon = false, round = false, empty = false, bg = "" } = {}) {
		const frame = renderGui(library, frameSymbol, round ? {
			width: size,
			height: size
		} : {});
		if (!frame) return null;
		const k = round ? 1 : size / 96;
		const inset = Math.round(round ? size * .14 : (octagon ? 6 : 8) * k);
		const clip = octagon ? `clip-path: ${OCTAGON};` : round ? "border-radius: 50%;" : "border-radius: 3px;";
		const back = bg ? renderGui(library, bg, {
			width: size - 2 * inset,
			height: size - 2 * inset
		}) : null;
		const backHtml = back ? `<img src="${back.url}" alt="" style="position: absolute; left: ${inset}px; top: ${inset}px; width: ${size - 2 * inset}px; height: ${size - 2 * inset}px; ${clip}">` : "";
		const inner = url ? backHtml + `<img src="${url}" alt="" style="position: absolute; left: ${inset}px; top: ${inset}px; width: ${size - 2 * inset}px; height: ${size - 2 * inset}px;${back ? "" : " background: #1b1f45;"} ${clip}">` : empty ? "" : `<div style="position: absolute; left: ${inset}px; top: ${inset}px; width: ${size - 2 * inset}px; height: ${size - 2 * inset}px; background: #190e08; ${clip}"></div>`;
		return `<div title="${escapeAttr(name)}" style="position: relative; width: ${size}px; height: ${size}px; flex: none;">${inner}<img src="${frame.url}" alt="" style="position: absolute; left: ${frame.x * k}px; top: ${frame.y * k}px; width: ${frame.width * k}px; height: ${frame.height * k}px;">`;
	}
	function framedSlotHtml(library, url, name, frameSymbol, cssFrame, size, border, opts) {
		return gameSlotHtml(library, url, name, frameSymbol, size, opts) ?? slotHtml(url, name, cssFrame, size, border);
	}
	function editButtonHtml(id, hint, label = I18N("NX_SQUAD_EDIT"), color = "green") {
		return `<div id="${id}" class="PopUp_btnSocket" title="${escapeAttr(hint)}" style="margin-left: auto; flex: none;"><div class="PopUp_btnRow"><div class="PopUp_btnGap ${color}"><div class="PopUp_btnPlate">` + label + "</div></div></div></div>";
	}
	var FIELD_CLASS = "nxField";
	var SEARCH_GUI_FILE = "dialog_heroes_hub";
	var FRAME_SYMBOL = "bg_search_9_9_9_9";
	var FRAME_EDGE = 9;
	var FRAME_W = 60;
	var FRAME_H = 28;
	var FRAME_SLICE = 18;
	var STYLE_ID = "nxFieldStyle";
	var TEXT_COLOR = "#fee4b3";
	var HINT_COLOR = "#8f8160";
	function fieldCss(frameUrl) {
		const c = `.${FIELD_CLASS}`;
		return `${c} { ${frameUrl ? `border: 2px solid transparent !important; border-radius: 0 !important; background: transparent !important; border-image: url("${frameUrl}") ${FRAME_SLICE} fill / ${FRAME_EDGE}px stretch !important;` : "border: 2px solid #ce9767 !important; border-radius: 9px !important; background: #2a1a0f !important;"} color: ${TEXT_COLOR} !important; caret-color: ${TEXT_COLOR}; outline: none; } ${c}::placeholder { color: ${HINT_COLOR} !important; } ${c}:focus { filter: brightness(1.25); }`;
	}
	function putStyle(css) {
		if (typeof document === "undefined" || !document.head) return;
		let style = document.getElementById(STYLE_ID);
		if (!style) {
			style = document.createElement("style");
			style.id = STYLE_ID;
			document.head.append(style);
		}
		style.textContent = css;
	}
	var framed = null;
	function ensureFieldStyle() {
		if (framed) return framed;
		putStyle(fieldCss(null));
		framed = (async () => {
			const frame = renderGui(await loadGameGui([SEARCH_GUI_FILE]), FRAME_SYMBOL, {
				file: SEARCH_GUI_FILE,
				width: FRAME_W,
				height: FRAME_H
			});
			if (frame) putStyle(fieldCss(frame.url));
		})().catch((e) => console.error(e));
		return framed;
	}
	var ICON = {
		go: "<path d=\"M6 4 L15 10 L6 16 Z\" fill=\"#f4ffd6\"/>",
		edit: "<path d=\"M4 15.5 L4.6 12.6 L12.8 4.4 L15.6 7.2 L7.4 15.4 Z\" fill=\"none\" stroke=\"#fbe0ac\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><path d=\"M11.4 5.8 L14.2 8.6\" stroke=\"#fbe0ac\" stroke-width=\"1.6\"/>",
		duplicate: "<rect x=\"3.5\" y=\"6.5\" width=\"9\" height=\"9\" rx=\"1.5\" fill=\"none\" stroke=\"#fbe0ac\" stroke-width=\"1.6\"/><rect x=\"7.5\" y=\"3.5\" width=\"9\" height=\"9\" rx=\"1.5\" fill=\"#3a2414\" stroke=\"#fbe0ac\" stroke-width=\"1.6\"/>",
		share: "<path d=\"M10 3.5 V12 M6.8 6.6 L10 3.4 L13.2 6.6\" fill=\"none\" stroke=\"#fbe0ac\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M5 10 V15.5 H15 V10\" fill=\"none\" stroke=\"#fbe0ac\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/>",
		delete: "<path d=\"M5 6.5 H15 M8 6.5 V4.5 H12 V6.5 M6.4 6.5 L7.2 15.5 H12.8 L13.6 6.5\" fill=\"none\" stroke=\"#ff9a8a\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/>"
	};
	var ICON_HINT = {
		go: () => I18N("NX_PRESETS_GO"),
		edit: () => I18N("NX_MY_EDIT"),
		duplicate: () => I18N("NX_MY_DUPLICATE"),
		share: () => I18N("NX_MY_SHARE"),
		delete: () => I18N("NX_MY_DELETE")
	};
	var ICON_BUTTON_SIZE = 34;
	var ICON_SIZE = 22;
	function iconButtonHtml(action, index, hint = ICON_HINT[action](), disabled = false) {
		const green = action === "share";
		const style = `display: inline-flex; align-items: center; justify-content: center; width: ${ICON_BUTTON_SIZE}px; height: ${ICON_BUTTON_SIZE}px; flex: none; box-sizing: border-box;` + (green ? " border: 1px solid #88cb13; background: hsl(120, 60%, 26%);" : " border: 1px solid #ce9767; background: #3a2414;") + " border-radius: 6px; cursor: pointer;" + (disabled ? " filter: grayscale(1); opacity: 0.55;" : "");
		const picture = green ? ICON[action].replaceAll("#fbe0ac", "#f4ffd6") : ICON[action];
		return `<span role="button" data-my="${action}" data-index="${index}"${disabled ? " data-disabled=\"1\"" : ""} title="${escapeAttr(hint)}" style="${style}"><svg width="${ICON_SIZE}" height="${ICON_SIZE}" viewBox="0 0 20 20" aria-hidden="true">${picture}</svg></span>`;
	}
	var GO_LOCKED_STYLE = "flex: none; filter: grayscale(1); opacity: 0.6;";
	function goButtonHtml$1(index, hint, blocked) {
		const id = `nxMyGo${index}`;
		const attrs = `data-my="go" data-index="${index}"${blocked !== null ? " data-disabled=\"1\"" : ""}`;
		return editButtonHtml(id, blocked ?? hint, I18N("NX_PRESETS_GO")).replace(" style=\"margin-left: auto; flex: none;\"", "").replace(`id="${id}"`, `id="${id}" ${attrs} style="${blocked !== null ? GO_LOCKED_STYLE : "flex: none;"}"`);
	}
	function myActionsHtml(index, goHint, goBlocked) {
		return "<span style=\"display: inline-flex; align-items: center; gap: 4px; margin-left: auto;\">" + [
			"edit",
			"duplicate",
			"share",
			"delete"
		].map((action) => iconButtonHtml(action, index)).join("") + goButtonHtml$1(index, goHint, goBlocked) + "</span>";
	}
	function intField(raw, empty) {
		const text = String(raw ?? "").trim();
		if (text === "") return empty;
		return /^\d+$/.test(text) ? Number(text) : NaN;
	}
	function damageField(raw) {
		const text = String(raw ?? "").trim().replace(",", ".");
		if (text === "") return 0;
		const value = Number(text);
		return Number.isFinite(value) && value > 0 && value < 1e4 ? Math.round(value * 100) / 100 : NaN;
	}
	function chapterIdOf(number) {
		const chapters = getArchdemonChapters().filter((e) => !isPaidChapter(e.id));
		return Number(chapters[number - 1]?.id ?? 0);
	}
	function reserveText(row) {
		const preset = decodeBuildRow(row);
		if (!preset) return "";
		const chapterId = chapterIdOf(preset.chapter);
		if (!chapterId) return I18N("NX_MY_RESERVE_NONE", { chapter: preset.chapter });
		const check = ownBuildCheck(preset, 0);
		if ("problem" in check) return I18N("NX_MY_RESERVE_BROKEN", { problem: escapeAttr(check.problem) });
		const budget = coinBudget(chapterId, {
			...presetSetup({
				...preset,
				parsed: check.parsed
			}, {
				chapterId,
				chapterNumber: preset.chapter
			}),
			sellParts: loadRiskModes().sellParts
		}, preset.coins);
		if (!budget) return I18N("NX_MY_RESERVE_NONE", { chapter: preset.chapter });
		const parts = {
			final: budget.final,
			price: budget.price,
			ceiling: budget.ceiling
		};
		if (budget.reserve === null) return I18N("NX_MY_RESERVE_NO_COINS", parts);
		const verdict = budget.reserve >= 0 ? I18N("NX_MY_RESERVE_OK") : I18N("NX_MY_RESERVE_BAD");
		const color = budget.reserve >= 0 ? "LimeGreen" : "#ff8a5c";
		return I18N("NX_MY_RESERVE", {
			...parts,
			reserve: `<span style="color: ${color}; font-weight: bold;">${budget.reserve > 0 ? "+" : ""}${budget.reserve}</span>`,
			verdict
		});
	}
	async function copyText(text) {
		try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch {
			try {
				const area = document.createElement("textarea");
				area.value = text;
				area.setAttribute("style", "position: fixed; left: -9999px; top: 0; opacity: 0;");
				document.body.append(area);
				area.select();
				const ok = document.execCommand("copy");
				area.remove();
				return ok;
			} catch {
				return false;
			}
		}
	}
	var codeBox = (code) => `<textarea id="nxMyCode" readonly class="PopUp_input nxField" style="width: 100%; height: 70px; box-sizing: border-box; resize: none; font: 12px monospace; word-break: break-all;">${escapeAttr(code)}</textarea>`;
	async function openShareDialog(library, row) {
		const html = `<div style="font-size: 13px; color: #c9b89c; margin: 4px 0 8px;">${I18N("NX_MY_CODE_HINT")}</div><div id="nxMyCodeBox"></div>`;
		ensureFieldStyle();
		await dialogBox.run({
			library,
			title: I18N("NX_MY_SHARE_TITLE"),
			html,
			okText: I18N("NX_MY_SHARE_COPY"),
			cancelText: I18N("NX_MY_CLOSE"),
			height: 400,
			onOk: async (body) => {
				const code = await encodeBuildCode([withAuthor(row, "")]);
				const box = body.querySelector("#nxMyCodeBox");
				if (box) box.innerHTML = codeBox(code);
				return await copyText(code) ? {
					close: false,
					message: I18N("NX_MY_COPIED"),
					tone: "ok"
				} : {
					close: false,
					message: I18N("NX_MY_COPY_FAILED")
				};
			}
		});
	}
	function addResultText(result) {
		const { added, duplicates, invalid, full } = result;
		if (result.failed) return {
			text: I18N("NX_MY_SAVE_FAILED"),
			tone: "error"
		};
		if (added === 0 && duplicates > 0 && invalid === 0 && full === 0) return {
			text: I18N("NX_MY_ADD_EXISTS"),
			tone: "error"
		};
		if (added === 0 && full > 0) return {
			text: I18N("NX_MY_ADD_FULL", { max: NX_MY_BUILDS_MAX }),
			tone: "error"
		};
		if (added === 0) return {
			text: I18N("NX_MY_ADD_BAD"),
			tone: "error"
		};
		if (duplicates === 0 && invalid === 0 && full === 0) return {
			text: I18N("NX_MY_ADD_DONE", { added }),
			tone: "ok"
		};
		return {
			text: I18N("NX_MY_ADD_SUMMARY", {
				added,
				duplicates,
				invalid: invalid + full
			}),
			tone: "ok"
		};
	}
	async function openAddDialog(library) {
		let done = null;
		const html = `<div style="margin-bottom: 8px;">${I18N("NX_MY_ADD_TEXT")}</div><textarea id="nxMyPaste" class="PopUp_input nxField" style="width: 100%; height: 110px; box-sizing: border-box; resize: none; font: 12px monospace; word-break: break-all;"></textarea>`;
		ensureFieldStyle();
		await dialogBox.run({
			library,
			title: I18N("NX_MY_ADD_TITLE"),
			html,
			okText: I18N("NX_MY_ADD_OK"),
			cancelText: I18N("NX_CANCEL"),
			height: 380,
			onOk: async (body) => {
				const decoded = await decodeBuildCode(body.querySelector("#nxMyPaste")?.value ?? "");
				if ("error" in decoded) return {
					close: false,
					message: I18N("NX_MY_ADD_BAD")
				};
				const result = addBuilds(decoded.rows);
				const { text, tone } = addResultText(result);
				if (result.added > 0) done = {
					text,
					tone
				};
				return {
					close: result.added > 0,
					message: text,
					tone
				};
			}
		});
		return done;
	}
	async function openExportDialog(library, rows) {
		const code = await encodeBuildCode(rows);
		ensureFieldStyle();
		await dialogBox.run({
			library,
			title: I18N("NX_MY_EXPORT_TITLE"),
			html: `<div style="margin-bottom: 8px;">${I18N("NX_MY_EXPORT_TEXT", { count: rows.length })}</div>${codeBox(code)}`,
			okText: I18N("NX_MY_SHARE_COPY"),
			cancelText: I18N("NX_MY_CLOSE"),
			height: 380,
			onOk: async () => await copyText(code) ? {
				close: false,
				message: I18N("NX_MY_COPIED"),
				tone: "ok"
			} : {
				close: false,
				message: I18N("NX_MY_COPY_FAILED")
			}
		});
	}
	async function askBuildDamage(library) {
		let damage = null;
		ensureFieldStyle();
		return await dialogBox.run({
			library,
			title: I18N("NX_MY_SAVE_AS"),
			html: `<div style="display: flex; align-items: center; justify-content: center; gap: 12px; margin-top: 34px;"><span style="color: #ffcf84;">${I18N("NX_MY_DAMAGE_ASK")}</span><input type="text" id="nxMyDamage" class="PopUp_input nxField" style="width: 100px; box-sizing: border-box;"></div>`,
			okText: I18N("NX_OK"),
			cancelText: I18N("NX_CANCEL"),
			height: 300,
			onOk: (body) => {
				const value = damageField(body.querySelector("#nxMyDamage")?.value ?? "");
				if (Number.isNaN(value)) return {
					close: false,
					message: I18N("NX_MY_ERR_DAMAGE")
				};
				damage = value;
				return { close: true };
			}
		}) ? damage : null;
	}
	async function showNotice(library, text) {
		ensureFieldStyle();
		await dialogBox.run({
			library,
			title: I18N("NX_MY_DONE_TITLE"),
			html: `<div style="text-align: center; margin-top: 30px;">${text}</div>`,
			okText: I18N("NX_MY_OK"),
			height: 300
		});
	}
	var GUI_FILES = [PET_HEAD_FILE, "emblem_icons"];
	var SIZE = 36;
	var TALISMAN = 30;
	var TABLE_STYLE = "display: grid; grid-template-columns: repeat(7, max-content) minmax(0, 1fr) max-content; margin-top: 8px;";
	var OWN_TABLE_STYLE = "display: grid; grid-template-columns: repeat(7, max-content) minmax(0, 1fr); margin-top: 8px;";
	var CELL = "display: flex; align-items: center; padding: 5px; border-top: 1px solid rgba(206, 151, 103, 0.25);";
	var PLAY_ICON = "<svg width=\"32\" height=\"23\" viewBox=\"0 0 24 17\" aria-hidden=\"true\" style=\"display: block;\"><rect width=\"24\" height=\"17\" rx=\"4\" fill=\"#e53935\"/><path d=\"M9.5 4.5v8l7-4z\" fill=\"#fff\"/></svg>";
	var muted = (text) => `<span style="opacity: 0.6;">${text}</span>`;
	var link = (url, name) => `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" style="color: #ffcf84;">${escapeAttr(name)}</a>`;
	var linkItem = (url, name, about) => `<div style="margin-left: 10px;">• ${link(url, name)} — ${about}</div>`;
	var REFRESH_BUTTON = "<div id=\"nxPresetsRefresh\" role=\"button\" style=\"flex: none; width: 30px; height: 30px; border-radius: 50%; border: 2px solid #88cb13; color: #88cb13; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 18px; line-height: 1; user-select: none;\">↻</div>";
	var green = (value) => `<span style="color: LimeGreen;">${value}</span>`;
	function chapterTitleHtml(chapter) {
		return chapter > 0 ? ` · ${I18N("NX_PRESETS_CHAPTER", { chapter: green(romanHtml(chapter)) })}` : "";
	}
	function headerHtml(buff, chapter = 0) {
		return `<div style="font-size: 22px; color: #ffcf84; margin: 16px 0 8px;">${I18N("NX_PRESETS_BUFF", { buff: green(Number(buff) || 0) })}<span data-part="chapter">${chapterTitleHtml(chapter)}</span></div>`;
	}
	function presetsLinksHtml(tr, top = false) {
		const lang = tr("NX_LANG") === "ru" ? "ru" : "en";
		const { telegram, youtube, sites } = NX_PRESETS_WAIT_LINKS;
		const heading = (text, first = false) => `<div style="margin-top: ${first && top ? 2 : 14}px; font-size: 14px; color: #c9b89c;">${text}</div>`;
		return "<div style=\"line-height: 1.5;\">" + heading("Telegram", true) + telegram[lang].map((group) => linkItem(group.url, group.name, tr(group.key))).join("") + heading(tr("NX_PRESETS_WAIT_YOUTUBE")) + `<div style="margin-left: 10px;">${youtube.map((channel) => link(channel.url, channel.name)).join(" · ")}</div>` + heading(tr("NX_PRESETS_WAIT_SITES")) + sites.map((site) => linkItem(site.url, site.name, tr(site.key))).join("") + "</div>";
	}
	function keepCoinsHtml(checked) {
		return `<div class="PopUp_ContCheckbox" style="margin-top: 14px;"><input type="checkbox" class="PopUp_checkbox" id="nxKeepExtraCoins"${checked ? " checked" : ""}><label for="nxKeepExtraCoins" title="${escapeAttr(I18N("NX_PRESETS_KEEP_COINS_HINT"))}">${I18N("NX_PRESETS_KEEP_COINS")}</label></div>`;
	}
	function chapterFilterOptions(count, presets) {
		const chapters = new Set(Array.from({ length: Math.max(0, count) }, (_, i) => i + 1));
		presets.forEach((p) => {
			if (p.chapter > 0) chapters.add(p.chapter);
		});
		return [...chapters].sort((a, b) => a - b);
	}
	function presetsForFilter(presets, chapter) {
		return chapter > 0 ? presetsForChapter(presets, chapter) : [...presets];
	}
	function presetRunChapter(preset, setupChapter) {
		return preset.chapter > 0 ? preset.chapter : setupChapter;
	}
	function chapterFilterHtml(options, selected) {
		const item = (value, label) => {
			const id = `nxPresetsChapter_${value}`;
			return `<div class="PopUp_ContCheckbox" style="margin: 0;"><input type="checkbox" class="PopUp_checkbox radio_nxPresetsChapter" data-group="presetsChapter" data-value="${value}" id="${id}"${value === selected ? " checked" : ""}><label for="${id}">${label}</label></div>`;
		};
		return `<div style="display: flex; align-items: center; flex-wrap: wrap; column-gap: 14px; row-gap: 4px; margin-top: 10px; white-space: nowrap;"><span style="color: #c9b89c;">${I18N("NX_PRESETS_PICK_CHAPTER")}</span>` + item(0, I18N("NX_PRESETS_ALL_CHAPTERS")) + options.map((chapter) => item(chapter, romanHtml(chapter))).join("") + "</div>";
	}
	function columnsHtml(withAuthor = true) {
		const cell = (key, align = "center") => `<div style="padding: 0 5px 4px; align-self: end; text-align: ${align}; white-space: nowrap; font-size: 13px; color: #c9b89c;">${I18N(key)}</div>`;
		return cell("NX_PRESETS_HEAD_DAMAGE", "right") + cell("NX_PRESETS_HEAD_BUFF") + cell("NX_PRESETS_HEAD_CHAPTER") + cell("NX_PRESETS_HEAD_COINS") + cell("NX_PRESETS_HEAD_TALISMANS") + cell("NX_PRESETS_HEAD_PET") + cell("NX_PRESETS_HEAD_HEROES") + (withAuthor ? cell("NX_PRESETS_HEAD_AUTHOR", "left") : "") + "<div></div>";
	}
	function presetsTableHtml(presets, ctx) {
		return `<div style="${TABLE_STYLE}">${columnsHtml()}${presets.map((preset, index) => presetRowHtml(preset, index, ctx)).join("")}</div>`;
	}
	function ownTableHtml(rows, ctx, actions) {
		const body = rows.map((row, index) => row.parsed ? presetRowHtml({
			...row.preset,
			parsed: row.parsed
		}, index, ctx, actions(row, index), false) : brokenRowHtml(row, actions(row, index))).join("");
		return `<div style="${OWN_TABLE_STYLE}">${columnsHtml(false)}${body}</div>`;
	}
	function brokenRowHtml(row, actions) {
		const { preset, problem } = row;
		return `<div style="${CELL} justify-content: flex-end; font-size: 18px; font-weight: bold; white-space: nowrap; opacity: 0.6;">${preset.damage ? I18N("NX_PRESETS_BILLION", { value: preset.damage }) : "—"}</div><div style="${CELL} justify-content: center; font-size: 13px;">${preset.buff}</div><div style="${CELL} justify-content: center; font-size: 13px;">${romanHtml(preset.chapter)}</div><div style="${CELL} justify-content: center; font-size: 13px;">${preset.coins || "—"}</div><div style="${CELL} grid-column: span 3; color: #ff8a5c; font-size: 13px;">${escapeAttr(problem ?? "")}</div><div style="${CELL}">${actions}</div>`;
	}
	function presetRowHtml(preset, index, ctx, actions, withAuthor = true) {
		const { library, heroIcons, petIcons, buff, strategies = [], chapter = 0, eventId = currentEventId(), locked = () => null } = ctx;
		const slot = (...args) => framedSlotHtml(library, ...args) + "</div>";
		const heroes = preset.parsed.heroes.map((id) => ({
			id,
			fragments: preset.parsed.targets[id],
			pet: Number(preset.parsed.favor[id] ?? 0)
		})).sort((a, b) => battleOrder(b.id) - battleOrder(a.id)).map((hero) => {
			const rank = rankOf(hero.fragments);
			const head = hero.pet ? renderGui(library, petHeadSymbol(hero.pet), {
				file: "pet_icons",
				width: 17,
				height: 17
			}) : null;
			const patron = head ? `<img src="${head.url}" alt="" title="${escapeAttr(unitName(hero.pet))}" style="position: absolute; top: -6px; right: -4px; width: 17px; height: 17px;">` : "";
			return framedSlotHtml(library, heroIcons[hero.id], unitName(hero.id), rank.gameFrame, frameFor(hero.fragments), SIZE, 3, { bg: rank.gameBg }) + patron + "</div>";
		}).join("");
		const pet = preset.mainPet ? slot(petIcons[preset.mainPet], unitName(preset.mainPet), PET_GAME_ART.frame, SQUAD_FRAMES.purple, SIZE, 3, {
			octagon: true,
			bg: PET_GAME_ART.bg
		}) : `<div title="${escapeAttr(I18N("NX_PRESETS_NO_PET"))}" style="width: ${SIZE}px; height: ${SIZE}px; flex: none; text-align: center; line-height: ${SIZE}px; opacity: 0.5;">—</div>`;
		const talismans = preset.talismanIds.map((id) => {
			const url = talismanIconUrl(library, id, TALISMAN);
			const title = escapeAttr(emblemName(id));
			return url ? `<img src="${url}" alt="" title="${title}" style="width: ${TALISMAN}px; height: ${TALISMAN}px; margin: 0 1px; flex: none;">` : `<div title="${title}" style="width: ${TALISMAN}px; margin: 0 1px; flex: none; text-align: center;">?</div>`;
		}).join("");
		const authorText = preset.author ? escapeAttr(preset.author) : muted(I18N("NX_PRESETS_UNKNOWN_AUTHOR"));
		const author = preset.videoUrl ? `<a href="${escapeAttr(preset.videoUrl)}" target="_blank" rel="noopener noreferrer" style="color: #ffcf84;">${authorText}</a>` : authorText;
		const video = preset.videoUrl ? `<a href="${escapeAttr(preset.videoUrl)}" target="_blank" rel="noopener noreferrer" title="${escapeAttr(I18N("NX_PRESETS_VIDEO"))}" style="flex: none;">${PLAY_ICON}</a>` : "";
		const matched = preset.buff === Number(buff);
		return `<div style="${CELL} justify-content: flex-end; font-size: 18px; font-weight: bold; white-space: nowrap;">${preset.damage ? I18N("NX_PRESETS_BILLION", { value: preset.damage }) : muted("—")}</div><div style="${CELL} justify-content: center; font-size: 13px;${matched ? " color: LimeGreen; font-weight: bold;" : ""}">${preset.buff}</div><div style="${CELL} justify-content: center; font-size: 13px;">${preset.chapter > 0 ? romanHtml(preset.chapter) : muted(I18N("NX_PRESETS_ANY_CHAPTER"))}</div><div style="${CELL} justify-content: center; font-size: 13px;">${preset.coins || "—"}</div><div style="${CELL} justify-content: center;">${talismans}</div><div style="${CELL} justify-content: center;">${pet}</div><div style="${CELL} gap: 3px;">${heroes}</div>` + (withAuthor ? `<div style="${CELL} gap: 6px; min-width: 0;"><span style="min-width: 0; overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;" title="${escapeAttr(preset.author)}">${author}</span>${video}</div>` : "") + `<div style="${CELL}">${actions ?? goButtonHtml(preset, index, buff, strategies, presetRunChapter(preset, chapter), eventId, locked)}</div>`;
	}
	var LOCKED_STYLE = "margin-left: auto; flex: none; filter: grayscale(1); opacity: 0.6;";
	function goButtonHtml(preset, index, buff, strategies, run, eventId, locked) {
		const id = `nxPresetGo${index}`;
		const reason = locked(run);
		if (!reason) return editButtonHtml(id, goHint(preset, buff, strategies, run, eventId), I18N("NX_PRESETS_GO"));
		return editButtonHtml(id, reason.replace(/<[^>]+>/g, ""), I18N("NX_PRESETS_GO")).replace(" style=\"margin-left: auto; flex: none;\"", "").replace(`id="${id}"`, `id="${id}" data-locked="${run}" style="${LOCKED_STYLE}"`);
	}
	var STRATEGY_SOURCE_TEXT = {
		preset: () => I18N("NX_PRESETS_STRATEGY_PRESET"),
		event: () => I18N("NX_PRESETS_STRATEGY_EVENT"),
		builtin: () => I18N("NX_PRESETS_STRATEGY_BUILTIN")
	};
	var UNKNOWN_CARDS_TEXT = {
		none: () => I18N("NX_PRESETS_CARDS_NONE"),
		cheap: () => I18N("NX_PRESETS_CARDS_CHEAP"),
		any: () => I18N("NX_PRESETS_CARDS_ANY")
	};
	function goHint(preset, buff, strategies, chapter = 0, eventId = currentEventId()) {
		const chapterText = chapter > 0 ? toRoman(chapter) : "?";
		if (preset.talismanIds[0] !== NX_WEALTH_TALISMAN_ID) return I18N("NX_PRESETS_GO_HINT_PLAIN", { chapter: chapterText }) + ascendHint(preset, null);
		const choice = strategyCandidates(preset, buff, strategies, chapter, eventId)[0];
		if (!choice) return I18N("NX_PRESETS_NO_STRATEGY", { chapter: toRoman(chapter) });
		const { strategy, source } = choice;
		const names = (ids) => ids.length ? ids.map(unitName).join(", ") : "—";
		return I18N("NX_PRESETS_GO_HINT", {
			chapter: chapterText,
			carry: names(strategy.carryHeroes),
			sacrifice: strategy.noSacrifice ? "—" : strategy.sacrificeHeroes.length ? names(strategy.sacrificeHeroes) : I18N("NX_PRESETS_WEAKEST"),
			point: strategy.noSacrifice ? "—" : strategy.sacrificePoint,
			cards: UNKNOWN_CARDS_TEXT[strategy.cards](),
			reserve: strategy.reserve,
			refreshes: strategy.refreshes,
			source: STRATEGY_SOURCE_TEXT[source]()
		}) + (strategy.start > 0 ? I18N("NX_PRESETS_GO_START", { count: strategy.start }) : "") + (strategy.carryAnyPrice ? I18N("NX_PRESETS_GO_ANY_PRICE") : "") + (strategy.noSacrifice ? I18N("NX_PRESETS_GO_NO_SACRIFICE") : "") + (strategy.buyBefore ? I18N("NX_PRESETS_GO_BUY_BEFORE", {
			point: strategy.buyBefore.point,
			count: strategy.buyBefore.count
		}) : "") + ascendHint(preset, strategy);
	}
	function ascendHint(preset, strategy) {
		const emblemId = ascensionEmblemId();
		if (!emblemId || !preset.talismanIds.includes(emblemId)) return "";
		const list = strategy?.ascend.length ? strategy.ascend.map(unitName).join(", ") : I18N("NX_PRESETS_ASCEND_TEAM");
		return I18N("NX_PRESETS_GO_ASCEND", { list });
	}
	function presetsBackHtml() {
		return editButtonHtml("nxPresetsBack", "", I18N("NX_PRESETS_BACK")).replace("id=\"nxPresetsBack\"", "id=\"nxPresetsBack\" data-escape=\"back\"");
	}
	async function openPresetsView({ root, form, buff, setButtonsVisible, setWide = () => {}, onGo, keepExtraCoins = false, onKeepExtraCoins = () => {}, chapterNumber = 0, chapterCount = 0, chapterLocked = () => null, eventId = currentEventId(), client = new PresetsClient(), onEditBuild, initialChapter }) {
		const remembered = savedPresetsFilter(eventId);
		let shown = initialChapter ?? (remembered !== null && (remembered === 0 || !(chapterCount > 0) || remembered <= chapterCount) ? remembered : chapterNumber > 0 ? chapterNumber : 0);
		if (initialChapter !== void 0) savePresetsFilter(eventId, shown);
		root.querySelector("#nxPresetsView")?.remove();
		const view = document.createElement("div");
		view.id = "nxPresetsView";
		view.className = "PopUp_text";
		view.setAttribute("style", "text-align: left; font-size: 16px;");
		view.innerHTML = `<div data-part="links">${presetsLinksHtml(I18N, true)}</div><div data-part="top" style="display: none;">${headerHtml(buff, shown)}<div data-part="chapters"></div>${keepCoinsHtml(keepExtraCoins)}</div><div data-part="own" style="display: none;"></div><div data-part="shared" style="display: none;"><div style="font-size: 18px; color: #ffcf84; margin-top: 16px;">${I18N("NX_MY_SERVER_TITLE")}</div><div data-part="list" style="margin-top: 6px;"></div></div><div data-part="error" style="color: #ff6b6b; margin-top: 10px; min-height: 1px;"></div><div style="display: flex; align-items: center; gap: 10px; margin-top: 12px;">` + REFRESH_BUTTON.replace("role=\"button\"", `role="button" title="${escapeAttr(I18N("NX_PRESETS_REFRESH"))}"`) + "<span data-part=\"refresh-note\" style=\"font-size: 13px; opacity: 0.8;\"></span>" + presetsBackHtml() + "</div>";
		form.style.display = "none";
		setButtonsVisible(false);
		setWide(true);
		root.append(view);
		const close = () => {
			view.remove();
			setWide(false);
			form.style.display = "";
			setButtonsVisible(true);
		};
		view.querySelector("#nxPresetsBack")?.addEventListener("click", close);
		const keep = view.querySelector("#nxKeepExtraCoins");
		keep?.addEventListener("change", () => onKeepExtraCoins(keep.checked));
		const list = view.querySelector("[data-part=\"list\"]");
		const error = view.querySelector("[data-part=\"error\"]");
		const note = view.querySelector("[data-part=\"refresh-note\"]");
		const top = view.querySelector("[data-part=\"top\"]");
		const refresh = view.querySelector("#nxPresetsRefresh");
		const chaptersPart = view.querySelector("[data-part=\"chapters\"]");
		const chapterTitle = view.querySelector("[data-part=\"chapter\"]");
		const sharedPart = view.querySelector("[data-part=\"shared\"]");
		let drawn = null;
		chaptersPart?.addEventListener("change", (event) => {
			const input = event.target;
			if (input.dataset.group !== "presetsChapter") return;
			if (!input.checked) {
				input.checked = true;
				return;
			}
			chaptersPart.querySelectorAll("input[data-group=\"presetsChapter\"]").forEach((other) => {
				if (other !== input) other.checked = false;
			});
			shown = Number(input.dataset.value) || 0;
			savePresetsFilter(eventId, shown);
			if (chapterTitle) chapterTitle.innerHTML = chapterTitleHtml(shown);
			if (error) error.innerHTML = "";
			drawTable();
		});
		const ownPart = view.querySelector("[data-part=\"own\"]");
		let own = loadMyBuilds();
		let shownOwn = [];
		const ownRows = () => own.flatMap((build) => {
			const preset = decodeBuildRow(build.row);
			if (!preset) return [];
			const check = ownBuildCheck(preset, chapterCount);
			return [{
				build,
				preset,
				parsed: "parsed" in check ? check.parsed : null,
				problem: "problem" in check ? check.problem : null
			}];
		});
		const ownIcons = async (ctx) => {
			const rows = ownRows().filter((row) => row.parsed);
			const heroIds = [...new Set(rows.flatMap((row) => row.parsed.heroes))].filter((id) => !ctx.heroIcons[id]);
			const petIds = [...new Set(rows.flatMap((row) => [row.preset.mainPet, ...row.parsed.favorPets]).filter(Boolean))].filter((id) => !ctx.petIcons[id]);
			if (!heroIds.length && !petIds.length) return;
			const [heroIcons, petIcons] = await Promise.all([loadHeroIcons(heroIds), loadUnitIcons(petIds)]);
			Object.assign(ctx.heroIcons, heroIcons);
			Object.assign(ctx.petIcons, petIcons);
		};
		function drawOwn() {
			if (!ownPart || !drawn) return;
			const { ctx, loaded } = drawn;
			const rows = ownRows();
			shownOwn = shown > 0 ? rows.filter((row) => row.preset.chapter === shown) : rows;
			const header = `<div style="display: flex; align-items: center; gap: 10px; margin-top: 14px;"><div style="flex: 1;"><div style="font-size: 18px; color: #ffcf84;">${I18N("NX_MY_TITLE")}</div><div style="font-size: 13px; color: #c9b89c;">${I18N("NX_MY_PRIVATE")}</div></div>` + editButtonHtml("nxMyAdd", I18N("NX_MY_ADD_HINT"), I18N("NX_MY_ADD")) + (own.length ? editButtonHtml("nxMyExport", I18N("NX_MY_EXPORT_HINT"), I18N("NX_MY_EXPORT")).replace("margin-left: auto; ", "") : "") + "</div>";
			const goFor = (row) => {
				const run = presetRunChapter(row.preset, chapterNumber);
				return row.parsed ? goHint({
					...row.preset,
					parsed: row.parsed
				}, buff, loaded.strategies, run, eventId) : "";
			};
			const blockedFor = (row) => row.problem ?? chapterLocked(presetRunChapter(row.preset, chapterNumber))?.replace(/<[^>]+>/g, "") ?? null;
			const body = !own.length ? `<div style="margin-top: 6px; color: #c9b89c;">${I18N("NX_MY_EMPTY")}</div>` : !shownOwn.length ? `<div style="margin-top: 6px; color: #c9b89c;">${I18N("NX_MY_NONE_CHAPTER", { chapter: romanHtml(shown) })}</div>` : ownTableHtml(shownOwn, ctx, (row, index) => myActionsHtml(index, goFor(row), blockedFor(row)));
			ownPart.innerHTML = header + body;
			ownPart.style.display = "";
		}
		const reloadOwn = async () => {
			own = loadMyBuilds();
			if (!drawn) return;
			await ownIcons(drawn.ctx);
			if (chaptersPart) chaptersPart.innerHTML = chapterFilterHtml(chapterFilterOptions(chapterCount, [...drawn.loaded.presets, ...ownRows().map((row) => row.preset)]), shown);
			drawOwn();
		};
		ownPart?.addEventListener("click", handleAsync(async (event) => {
			const target = event.target;
			const library = drawn?.ctx.library ?? null;
			if (error) error.innerHTML = "";
			if (target.closest("#nxMyAdd")) {
				const added = await openAddDialog(library);
				if (!added) return;
				await reloadOwn();
				if (error) error.innerHTML = `<span style="color: ${added.tone === "ok" ? "LimeGreen" : "#ff6b6b"};">${escapeAttr(added.text)}</span>`;
				return;
			}
			if (target.closest("#nxMyExport")) {
				if (own.length) await openExportDialog(library, own.map((build) => build.row));
				return;
			}
			const button = target.closest("[data-my]");
			const item = button ? shownOwn[Number(button.dataset.index)] : void 0;
			if (!button || !item) return;
			const action = button.dataset.my;
			if (action === "go") {
				if (button.dataset.disabled) {
					if (error) error.innerHTML = escapeAttr(button.title);
					return;
				}
				const problem = onGo({
					...item.preset,
					parsed: item.parsed
				}, keep ? keep.checked : keepExtraCoins, drawn?.loaded.strategies ?? []);
				if (problem && error) error.innerHTML = problem;
			} else if (action === "edit") {
				if (!onEditBuild) return;
				const problem = onEditBuild(item.build.row, item.build.id, shown);
				if (problem) {
					if (error) error.innerHTML = problem;
				} else close();
			} else if (action === "duplicate") {
				if (duplicateBuild(item.build.id)) await reloadOwn();
				else if (error) error.innerHTML = own.length >= NX_MY_BUILDS_MAX ? I18N("NX_MY_ADD_FULL", { max: NX_MY_BUILDS_MAX }) : I18N("NX_MY_SAVE_FAILED");
			} else if (action === "share") await openShareDialog(library, item.build.row);
			else if (action === "delete") {
				if (!await confirmDialog.run({
					library,
					title: I18N("NX_MY_DELETE_TITLE"),
					text: I18N("NX_MY_DELETE_TEXT", { chapter: toRoman(item.preset.chapter) }),
					okText: I18N("NX_MY_DELETE_OK"),
					cancelText: I18N("NX_CANCEL")
				})) return;
				if (deleteBuild(item.build.id)) await reloadOwn();
				else if (error) error.innerHTML = I18N("NX_MY_SAVE_FAILED");
			}
		}));
		const showTable = (visible) => {
			if (top) top.style.display = visible ? "" : "none";
		};
		const showShared = (visible) => {
			if (sharedPart) sharedPart.style.display = visible ? "" : "none";
			if (refresh) refresh.style.display = visible ? "flex" : "none";
			if (note) note.style.display = visible ? "" : "none";
		};
		showTable(false);
		showShared(false);
		let busy = false;
		view.querySelector("#nxPresetsRefresh")?.addEventListener("click", handleAsync(async () => {
			if (busy) return;
			const wait = client.forceWait();
			if (wait > 0) {
				if (note) note.textContent = I18N("NX_PRESETS_REFRESH_WAIT", { seconds: Math.ceil(wait / 1e3) });
				return;
			}
			client.markForced();
			if (note) note.textContent = "";
			busy = true;
			try {
				await renderList(true);
			} finally {
				busy = false;
			}
		}));
		let serverDrawn = false;
		(async () => {
			const ctx = {
				library: await loadGameGui(GUI_FILES),
				heroIcons: {},
				petIcons: {},
				buff,
				strategies: [],
				chapter: chapterNumber,
				eventId,
				locked: chapterLocked
			};
			await ownIcons(ctx);
			if (serverDrawn || !view.isConnected) return;
			drawn = {
				loaded: {
					presets: [],
					strategies: [],
					sites: null,
					source: "cache",
					dropped: 0
				},
				ctx
			};
			if (chaptersPart) chaptersPart.innerHTML = chapterFilterHtml(chapterFilterOptions(chapterCount, ownRows().map((row) => row.preset)), shown);
			showTable(true);
			drawOwn();
		})().catch((e) => console.error(e));
		await renderList(false);
		return close;
		async function renderList(force) {
			if (list) list.innerHTML = I18N("NX_PRESETS_LOADING");
			if (error) error.innerHTML = "";
			const loaded = await client.load(Number(buff) || 0, {
				force,
				eventId
			});
			serverDrawn = true;
			if (!view.isConnected) return;
			const visible = loaded.presets;
			const heroIds = [...new Set(visible.flatMap((p) => p.parsed.heroes))];
			const petIds = [...new Set(visible.flatMap((p) => [p.mainPet, ...p.parsed.favorPets]).filter(Boolean))];
			const [library, heroIcons, petIcons] = await Promise.all([
				loadGameGui(GUI_FILES),
				loadHeroIcons(heroIds),
				loadUnitIcons(petIds)
			]);
			if (!view.isConnected) return;
			drawn = {
				loaded,
				ctx: {
					library,
					heroIcons,
					petIcons,
					buff,
					strategies: loaded.strategies,
					chapter: chapterNumber,
					eventId,
					locked: chapterLocked
				}
			};
			own = loadMyBuilds();
			await ownIcons(drawn.ctx);
			if (!view.isConnected) return;
			if (chaptersPart) chaptersPart.innerHTML = chapterFilterHtml(chapterFilterOptions(chapterCount, [...visible, ...ownRows().map((row) => row.preset)]), shown);
			showTable(true);
			showShared(visible.length > 0);
			drawTable();
		}
		function drawTable() {
			if (!drawn) return;
			const { loaded, ctx } = drawn;
			drawOwn();
			if (!list || !loaded.presets.length) return;
			const presets = presetsForFilter(loaded.presets, shown);
			if (!presets.length) {
				const chapters = [...new Set(loaded.presets.map((p) => p.chapter))].sort((a, b) => a - b).map(romanHtml);
				list.innerHTML = `<div style="color: #ffb347;">${I18N("NX_PRESETS_NO_CHAPTER", {
					chapter: romanHtml(shown),
					list: chapters.join(", ")
				})}</div>`;
				return;
			}
			list.innerHTML = (loaded.source === "stale" ? `<div style="font-size: 13px; color: #ffb347;">${I18N("NX_PRESETS_STALE")}</div>` : "") + presetsTableHtml(presets, ctx);
			presets.forEach((preset, index) => {
				view.querySelector(`#nxPresetGo${index}`)?.addEventListener("click", () => {
					const reason = chapterLocked(presetRunChapter(preset, chapterNumber));
					if (reason) {
						if (error) error.innerHTML = reason;
						return;
					}
					const problem = onGo(preset, keep ? keep.checked : keepExtraCoins, loaded.strategies);
					if (problem && error) error.innerHTML = problem;
				});
			});
		}
	}
	var NX_AUTO_GLOBAL = "HWHArchdemonAuto";
	function findAutoScript(host = globalThis) {
		const api = host[NX_AUTO_GLOBAL];
		if (!api || typeof api !== "object" || typeof api.open !== "function" || typeof api.version !== "string") return null;
		return api;
	}
	var AUTO_BUTTON_ID = "nxAutoButton";
	var AUTO_NOTE_ID = "nxAutoNote";
	var NOTE_COLOR = "#ff6b6b";
	var BUTTON_ZOOM = .75;
	function autoButtonHtml(found, published = NX_AUTO_PUBLISHED) {
		if (!published) return "";
		return `<div id="${AUTO_BUTTON_ID}" class="PopUp_btnSocket" title="${escapeAttr(found ? I18N("NX_SETUP_AUTO_HINT") : I18N("NX_SETUP_AUTO_MISSING_HINT"))}" style="zoom: ${BUTTON_ZOOM}; cursor: pointer;"><div class="PopUp_btnRow"><div class="PopUp_btnGap ${found ? "green" : "red"}"><div class="PopUp_btnPlate" style="font-size: 17px; padding: 8px 9px; min-width: auto;">${I18N("NX_SETUP_AUTO_BUTTON")}</div></div></div></div>`;
	}
	function autoNoteHtml(url = NX_AUTO_INSTALL_URL) {
		const link = `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" style="color: #88cb13;">${I18N("NX_SETUP_AUTO_INSTALL")}</a>`;
		return `<div id="${AUTO_NOTE_ID}" style="display: none; margin: 0 0 8px; font-size: 14px; color: ${NOTE_COLOR}; text-align: right;">${I18N("NX_SETUP_AUTO_MISSING", { link })}</div>`;
	}
	function onAutoButtonClick(doc, host = globalThis) {
		const auto = findAutoScript(host);
		if (auto) {
			doc.getElementById(AUTO_BUTTON_ID)?.querySelector(".PopUp_btnGap")?.classList.replace("red", "green");
			doc.getElementById(AUTO_NOTE_ID)?.style.setProperty("display", "none");
			try {
				auto.open();
			} catch (e) {
				console.error(e);
			}
			return;
		}
		const note = doc.getElementById(AUTO_NOTE_ID);
		if (note) note.style.setProperty("display", note.style.display === "none" ? "" : "none");
	}
	function wireAutoButton(page) {
		const doc = page ?? (typeof document === "undefined" ? null : document);
		doc?.getElementById(AUTO_BUTTON_ID)?.addEventListener("click", (event) => {
			event.stopPropagation();
			onAutoButtonClick(doc);
		});
	}
	var SETUP_WINDOW_ID = "nxSetupWindow";
	var SETUP_Z = 10040;
	var STAGE_W$1 = 800;
	var WIDE_STAGE_W = 1e3;
	var STAGE_H$1 = 816;
	var MIN_STAGE_H$1 = 560;
	var MAX_SCALE$1 = 1;
	var SCREEN_MARGIN$1 = 32;
	var FRAME_X$1 = 7;
	var FRAME_Y$1 = 41;
	var frameWidth = (stageW) => stageW - 14;
	var HEADER_W$1 = 360;
	var TOP_ROW = 75;
	var CONTENT_TOP = 121;
	var CONTENT_X = 33;
	var contentWidth = (stageW) => stageW - 66;
	var C$1 = {
		title: "#ffcf84",
		hint: "#fce5b7"
	};
	var NOTICE_H = 26;
	var NOTICE_ABOVE_BUTTONS = 8;
	var NOTICE_BELOW_FORM = 6;
	async function runSetupDialog(options, build) {
		const stageH = Math.max(MIN_STAGE_H$1, Math.min(STAGE_H$1, window.innerHeight - SCREEN_MARGIN$1));
		const frameH = stageH - FRAME_Y$1 - 7;
		const buttonsY = FRAME_Y$1 + frameH - 66;
		const contentH = buttonsY - 12 - CONTENT_TOP;
		const noticeTop = buttonsY - NOTICE_ABOVE_BUTTONS - NOTICE_H;
		const contentWithNoticeH = noticeTop - NOTICE_BELOW_FORM - CONTENT_TOP;
		const win = openGameWindow({
			id: SETUP_WINDOW_ID,
			zIndex: SETUP_Z,
			stageW: STAGE_W$1,
			stageH,
			maxScale: MAX_SCALE$1,
			library: options.library
		});
		const { piece, label } = win;
		const frameHtml = (stageW) => {
			const frameW = frameWidth(stageW);
			const headerX = FRAME_X$1 + frameW / 2 - HEADER_W$1 / 2;
			return piece("PopupBG_12_12_12_12", 20, 55, {
				render: {
					width: frameW - 26,
					height: frameH - 22
				},
				size: [frameW - 26, frameH - 22],
				fallback: "background: #190e08; border-radius: 10px;"
			}) + piece("mainframeSep_64_64_2_2", FRAME_X$1, FRAME_Y$1, {
				render: {
					width: frameW,
					height: frameH
				},
				size: [frameW, frameH],
				fallback: "border: 3px solid #ce9767; border-radius: 12px;",
				cls: "nxNoHit"
			}) + piece("header_178_178_2", headerX, 14, {
				render: { width: HEADER_W$1 },
				size: [HEADER_W$1, 56],
				fallback: "background: linear-gradient(180deg, #8a5a2a, #4a2a10); border-radius: 10px;",
				cls: "nxNoHit"
			}) + label(options.title, headerX + 60, 14, 240, 56, 24, C$1.title) + label(options.hint, 157, TOP_ROW, frameW - 300, 24, 16, C$1.hint) + piece("closeButton_32", FRAME_X$1 + frameW - 43, 26, {
				size: [46, 46],
				fallback: "background: #8a1c12; border: 2px solid #ce9767; border-radius: 50%; color: #fff; font: 700 20px/42px sans-serif; text-align: center;",
				inner: "✕",
				attrs: "data-cancel=\"1\"",
				cls: "nxBox"
			});
		};
		win.render(win.part("data-part=\"frame\"", frameHtml(STAGE_W$1)) + `<div data-slot="version" style="position: absolute; left: 37px; top: 78px; font-family: sans-serif; font-weight: 600; font-stretch: condensed; letter-spacing: 1px; color: #FDE5B6;"></div><div data-slot="auto" style="position: absolute; right: 67px; top: 71px;"></div><div data-slot="notice" style="position: absolute; left: 50%; transform: translateX(-50%); top: ${noticeTop}px; height: ${NOTICE_H}px; width: max-content; display: none; align-items: center; justify-content: center; gap: 26px; white-space: nowrap; font-family: sans-serif; font-size: 17px; font-weight: 700; line-height: 22px;"></div><div class="nxList" data-slot="content" style="left: ${CONTENT_X}px; top: ${CONTENT_TOP}px; width: ${contentWidth(STAGE_W$1)}px; height: ${contentH}px; user-select: text; padding-top: 6px; mask-image: linear-gradient(to bottom, transparent 0, #000 10px, #000 calc(100% - 10px), transparent 100%);"></div>` + win.part("data-part=\"start\"", mediumButton(win, "green", 250, buttonsY, options.startText, "data-start=\"1\"")) + win.part("data-part=\"cancel\"", mediumButton(win, "boring", 410, buttonsY, options.cancelText, "data-cancel=\"1\"")));
		win.paintTexts();
		const slot = (name) => win.stage.querySelector(`[data-slot="${name}"]`);
		const part = (name) => win.stage.querySelector(`[data-part="${name}"]`);
		const applyNotice = (notice) => {
			const box = slot("notice");
			box.innerHTML = notice;
			box.style.display = notice ? "flex" : "none";
			slot("content").style.height = `${notice ? contentWithNoticeH : contentH}px`;
		};
		return await new Promise((resolve) => {
			let done = false;
			const onKey = (event) => {
				if (event.key !== "Escape" || otherWindowOnTop(win.root)) return;
				event.stopPropagation();
				event.preventDefault();
				if (event.type === "keyup") pressEscape(win.root, handlers.onCancel);
			};
			const answer = (value) => {
				if (done) return;
				done = true;
				window.removeEventListener("keydown", onKey, true);
				window.removeEventListener("keyup", onKey, true);
				win.close();
				resolve(value);
			};
			const handlers = build({
				root: slot("content"),
				version: slot("version"),
				auto: slot("auto"),
				setStartEnabled: (enabled, hint) => {
					const start = part("start");
					if (!start) return;
					for (const child of start.children) {
						const el = child;
						el.style.opacity = enabled ? "" : "0.45";
						el.style.pointerEvents = enabled ? "" : "none";
						el.title = hint;
					}
				},
				setButtonsVisible: (visible) => {
					const shown = [];
					for (const name of ["start", "cancel"]) {
						const el = part(name);
						if (!el) continue;
						el.style.display = visible ? "contents" : "none";
						shown.push(el);
					}
					if (visible && shown.length) win.paintTexts(shown);
				},
				setButtonTexts: (startText, cancelText) => {
					const start = part("start");
					const cancel = part("cancel");
					if (start) win.render(mediumButton(win, "green", 250, buttonsY, startText, "data-start=\"1\""), start);
					if (cancel) win.render(mediumButton(win, "boring", 410, buttonsY, cancelText, "data-cancel=\"1\""), cancel);
					const parts = [start, cancel].filter((el) => el !== null && el.style.display !== "none");
					if (parts.length) win.paintTexts(parts);
				},
				setWide: (wide) => {
					const stageW = wide ? WIDE_STAGE_W : STAGE_W$1;
					if (win.stage.offsetWidth === stageW) return;
					const frame = part("frame");
					if (frame) win.render(frameHtml(stageW), frame);
					slot("content").style.width = `${contentWidth(stageW)}px`;
					win.resize(stageW, stageH);
				},
				setNotice: (html) => applyNotice(html)
			}, answer);
			window.addEventListener("keydown", onKey, true);
			window.addEventListener("keyup", onKey, true);
			win.root.addEventListener("click", (event) => {
				const at = (selector) => event.target.closest(selector);
				if (at("[data-start]")) handlers.onStart();
				else if (at("[data-cancel]")) handlers.onCancel();
			});
			win.onClose(() => {
				if (!done) handlers.onCancel();
			});
		});
	}
	function pressEscape(root, onCancel) {
		const back = root.querySelector("[data-escape=\"back\"]");
		if (back) back.click();
		else onCancel();
	}
	function otherWindowOnTop(own) {
		return [...document.body.children].some((el) => el !== own && !el.classList.contains("nxHidden") && el.querySelector(":scope > div > .nxStage") !== null);
	}
	var setupDialog = { run: runSetupDialog };
	var changelog_default = JSON.parse("[{\"version\":\"1.53-beta\",\"date\":\"2026-11-28\",\"ru\":[\"Если сервер игры отклоняет запросы («too many tries», «abnormal speed» и другие отказы), прогон больше не срывается: он встаёт на паузу на 120 секунд с окном — «Продолжить» с таймером или «Остановить». По таймеру прогон сам продолжается с того же места. Если сервер снова отказал в течение 5 минут, следующая пауза на минуту дольше.\",\"Окно готовых сборок открывается на главе, которую вы выбрали в нём в прошлый раз, а после правки своей сборки — на её главе (или на «Все», если стояло «Все»).\"],\"en\":[\"If the game server rejects requests («too many tries», «abnormal speed» and other refusals), the run no longer fails: it pauses for 120 seconds with a window — «Continue» with a countdown or «Stop». When the countdown ends, the run goes on by itself from the same place. If the server refuses again within 5 minutes, the next pause is a minute longer.\",\"The ready-made builds window opens on the chapter you picked in it last time, and after editing your own build — on that build's chapter (or on \\\"All\\\" if \\\"All\\\" was picked).\"]},{\"version\":\"1.52-beta\",\"date\":\"2026-11-28\",\"ru\":[\"Свои готовые сборки. Кнопка «Сохранить как сборку» рядом с «Готовыми сборками» в окне настройки сохраняет текущую настройку: глава — отмеченная, усиление — ваше, монеты — минимум из окна; урон можно указать по желанию. Сборки хранятся только в этом браузере, никуда не отправляются и переживают смену события.\",\"В окне готовых сборок — раздел «Мои сборки». У каждой своей: правка, дубль, «Поделиться», удаление и «Поехали».\",\"Правка своей сборки — прямо в окне настройки: меняете состав, настройки, главу, усиление и урон и жмёте «Сохранить» — сборка сохраняется, и вы снова в списке сборок. «Отмена» возвращает в список без изменений. Ваши настройки глав правка не трогает.\",\"Под минимумом монет — запас: сколько монет будет к финалу минус цена пачки и монеты сборки, — видно, реально ли её собрать.\",\"Новый блок «Дополнительная стратегия»: докупка героев перед атакой нужной точки — сколько и кого, с рангами. Указанных героев прогон берёт первыми и только со скидкой и дальше докупает их до ранга, остальные слоты — по обычной схеме. Работает и для ручной настройки, и для своих сборок.\",\"«Поделиться» даёт код сборки. Код вставляется кнопкой «Добавить по коду»; «Экспорт всех» — один код со всеми своими сборками. Повтор своей сборки не добавляется: «Такая сборка уже есть».\",\"В окне готовых сборок сверху — где посмотреть сборки и много полезного по игре: Telegram, YouTube, сайты. Общие сборки с сервера появляются ниже, когда они есть для идущего события.\",\"Если сервер игры перестаёт отвечать, дополнение дольше ждёт и повторяет запросы, а окно сбоя пишет, что пришло на самом деле, и советует перезагрузить страницу (F5) — например, когда игра закрыла сессию из-за долгой активности.\"],\"en\":[\"Your own ready-made builds. «Save as build» next to «Ready-made builds» in the setup window saves the current setup: the chosen chapter, your buff, the window minimum as coins; damage is optional. Builds are kept only in this browser, never sent anywhere and survive an event change.\",\"The ready-made builds window has a «My builds» section. Each of yours has edit, duplicate, share, delete and «Let's go».\",\"You edit your build right in the setup window: change the team, settings, chapter, buff and damage and press «Save» — the build is saved and you are back in the builds list. «Cancel» goes back to the list without changes. Editing does not touch your chapter settings.\",\"Under the coin minimum there is the reserve: coins by the final minus the team price and the build coins, so you see whether the build is realistic.\",\"New «Additional strategy» block: buying heroes before the attack of a chosen point — how many and whom, with ranks. The script buys the heroes you list first and only at a discount and then tops them up to the rank; the other slots follow the usual scheme. Works both for manual setup and for your own builds.\",\"«Share» gives a build code. Add a code with «Add by code»; «Export all» makes one code with all your builds. A repeat of your own build is not added: «This build is already there».\",\"The ready-made builds window starts with where to find builds and lots of useful game info: Telegram, YouTube, websites. Shared builds from the server show up below when there are any for the current event.\",\"If the game server stops answering, the add-on waits longer and repeats requests, and the failure window shows what actually came back and suggests reloading the page (F5) — for example, when the game closed the session after being active too long.\"]},{\"version\":\"1.51-beta\",\"date\":\"2026-11-25\",\"ru\":[\"Новый блок «На свой риск» внизу окна настройки: две галки, общие для всех глав, для ручной настройки и для готовых сборок. Включить их можно только через окно подтверждения, снять — сразу.\",\"«Продавать все лишние части героев в каждой лавке»: у героя остаётся ровно столько частей, сколько нужно по сборке, остальное продаётся сразу — со старта главы и после каждой покупки, даже если ранг героя падает. В самой игре так продать нельзя. Героев, которых прогон возвысит, галка не трогает.\",\"«Убрать все задержки, имитирующие действие реального игрока»: прогон идёт без пауз в лавке, перед боем и после, без паузы пропуска боя и без пауз между заходами. Ожидание главного босса и паузы после сбоев сервера остаются.\",\"Перебор героев для проигрыша: если герой для проигрыша выиграл точку, следующий заход проигрывает следующим по слабости героем. Выиграли все — проигрыш переходит на следующую точку, до последней точки проигрыша в главе. Если и там не проиграл никто, прогон сбрасывает главу и останавливается с окном «стратегия не работает» вместо многочасового кружения. Так же и при указанном герое для проигрыша.\",\"Исправлены мелкие ошибки интерфейса и неточности в описаниях.\"],\"en\":[\"New \\\"At your own risk\\\" block at the bottom of the setup window: two checkboxes shared by all chapters, by manual setup and by ready-made builds. They can be turned on only through a confirmation window; turning them off is instant.\",\"\\\"Sell all extra hero parts in every shop\\\": a hero keeps exactly as many parts as the build needs, the rest is sold at once — at the chapter start and after every purchase, even if the hero's rank drops. The game itself can't sell that way. Heroes the script will ascend are left alone.\",\"\\\"Remove all delays that imitate a real player\\\": the script runs with no pauses in the stall, before and after battles, no battle-skip pause and no pauses between runs. The main boss wait and the pauses after server errors stay.\",\"Throw rotation: if the throwing hero wins the point, the next run throws with the next weakest hero. Once all of them have won, throwing moves to the next point, up to the chapter's last throw point. If nobody loses there either, the script resets the chapter and stops with a \\\"strategy does not work\\\" window instead of spinning for hours. The same applies when a throwing hero is set.\",\"Fixed minor interface bugs and inaccuracies in descriptions.\"]},{\"version\":\"1.50-beta\",\"date\":\"2026-11-22\",\"ru\":[\"Докупка перед атакой больше не ограничена скидками. Порядок: часть проходного, если поднимет его ранг; проходной, которого нет на руках; новый герой со скидкой; закреплённый лот по любой цене; сильнейший новый герой по полной цене; случайная карта — последней.\",\"Лот берётся только ради героя, которого нет на руках: часть уже имеющегося героя лишнего бойца в бой не добавит.\",\"Слоты в бою сначала получают проходные, герои сборки и герой для проигрыша. Лишние герои сверх слотов не воюют и продаются в ближайшей лавке, самый слабый первым. Героев сборки прогон не продаёт: купил четвёртым героя сборки — идёт вчетвером.\",\"Журнал вместо «докупить не на что» пишет точнее: «в лавке нет подходящего героя» или «на героя не хватает монет».\"],\"en\":[\"Buying before an attack is no longer limited to discounts. Order: a carry hero's part if it raises the rank; a carry hero not on hand; a new hero at a discount; a pinned lot at any price; the strongest new hero at full price; a random card last.\",\"A lot is bought only for a hero who is not on hand: a part of a hero you already have adds no extra fighter.\",\"Battle slots go first to carry heroes, build heroes and the throwing hero. Extra heroes beyond the slots don't fight and are sold at the next stall, weakest first. Build heroes are never sold: if the fourth hero bought is from the build, the script fights with four.\",\"The run log says more precisely what went wrong instead of \\\"nothing to buy\\\": \\\"no suitable hero in the stall\\\" or \\\"not enough coins for a hero\\\".\"]},{\"version\":\"1.49-beta\",\"date\":\"2026-11-22\",\"ru\":[\"Герой, докупленный перед атакой, теперь действительно идёт в бой: с точки докупки и до конца главы мест в бою больше на число докупленных. В 1.48 купленный мог остаться в запасе, и точку били вдвоём.\",\"Пустой ответ сервера на конец боя больше не останавливает прогон: через несколько секунд он проверяет состояние главы и, если точка засчитана, идёт дальше, иначе начинает заход заново. Конец боя второй раз не отправляется.\"],\"en\":[\"A hero bought before an attack now really goes into battle: from the buying point to the end of the chapter there are as many extra battle slots as heroes bought. In 1.48 the bought hero could stay in reserve, and the point was fought by two heroes.\",\"An empty server answer to a battle end no longer stops the script: a few seconds later it checks the chapter state and goes on if the point was counted, otherwise it starts the run again. The battle end is never sent twice.\"]},{\"version\":\"1.48-beta\",\"date\":\"2026-11-22\",\"ru\":[\"Окно готовых сборок: над списком выбор главы — «Все» или I…VI, при открытии отмечена глава из окна настройки. На время сборок окно шире, таблица и «Поехали» больше не обрезаются. Строка про автора сборки в шапке убрана.\",\"«Поехали» запускает прогон в той главе, под которую сделана сборка. Не хватает Амулета на эту главу — кнопка серая, подсказка говорит, какой уровень нужен.\",\"Стратегия прогона теперь зависит только от главы, а не от усиления: сборки главы I при любом усилении больше не говорят «стратегии прогона нет».\",\"Стратегия сборки может просить докупку перед атакой на нужной точке: часть проходного, если поднимет ранг; проходной не на руках; любой герой со скидкой.\",\"Окно выбора героев: заголовок больше не наезжает на поле поиска, набранный текст выглядит как в игре.\",\"В окне сбоя первой строкой «Подробнее» — версии дополнения и помощника. Пустой ответ сервера при начале боя — заход заново вместо остановки прогона.\"],\"en\":[\"Ready-made builds window: a chapter choice above the list — \\\"All\\\" or I…VI, with the setup window's chapter marked on opening. The window is wider while builds are shown, so the table and \\\"Let's go\\\" are no longer cut off. The line about the build author in the header is gone.\",\"\\\"Let's go\\\" starts the script in the chapter the build was made for. If your Amulet is too low for that chapter, the button is grey and its hint says which level is needed.\",\"The run strategy now depends only on the chapter, not on the buff: chapter I builds no longer say \\\"no run strategy\\\" at any buff.\",\"A build's strategy can ask to buy heroes before an attack at a given point: a carry hero's part if it raises the rank; a carry hero not on hand; any hero at a discount.\",\"Hero selection window: the title no longer overlaps the search field, and the typed text looks like in the game.\",\"The failure window's \\\"Details\\\" now start with the add-on and helper versions. An empty server answer at a battle start restarts the run instead of stopping the script.\"]},{\"version\":\"1.47-beta\",\"date\":\"2026-11-21\",\"ru\":[\"Внутренняя переработка: расчёт боя ищет нужные поля в клиенте игры по одной общей карте и стал устойчивее к новым сборкам клиента. Для игрока ничего не меняется.\"],\"en\":[\"Internal rework: the battle calculation finds the game client fields through one shared map and copes better with new client builds. Nothing changes for players.\"]},{\"version\":\"1.46-beta\",\"date\":\"2026-11-20\",\"ru\":[\"Поддержка Приключения 23–30 ноября после его переделки игрой: 6 глав, две эмблемы — перед боями 2 и 8, новая лавка события, со старта в каждой главе К'арх и Водрин по 3 части, множители урона по Архидемону ×1…×1,9.\",\"Глава VI, где после главного босса два Архидемона, в окне показывается правильно: 8 точек и все точки проигрыша.\",\"Бирну к точке 1 в этом событии взять нельзя — её нет в новой лавке; Марту можно.\"],\"en\":[\"Support for the November 23–30 Adventure after the game reworked it: 6 chapters, two emblems — before battles 2 and 8, a new event stall, K'arkh and Wodryn with 3 parts each at the start of every chapter, Archdemon damage multipliers ×1…×1.9.\",\"Chapter VI, which has two Archdemons after the main boss, now shows correctly in the window: 8 points and all throw points.\",\"Birna can't be taken to point 1 in this event — she is not in the new stall; Martha can.\"]},{\"version\":\"1.45-beta\",\"date\":\"2026-11-20\",\"ru\":[\"Если сервер включит пересев боя (новое зерно на ультах), заранее посчитанный бой он не примет. На таком бою прогон останавливается с понятной причиной и не отправляет конец боя — бой нужно закончить в игре вручную. Пока сервер так не делает, для игрока ничего не меняется.\"],\"en\":[\"If the server turns on battle reseeding (a new seed on ultimates), it will not accept a battle computed in advance. On such a battle the script stops with a clear reason and does not send the battle end — finish that battle in the game by hand. Until the server does this, nothing changes for players.\"]},{\"version\":\"1.44-beta\",\"date\":\"2026-11-20\",\"ru\":[\"Расчёт боя снова работает на сборке клиента игры от 20 ноября: игра сдвинула внутреннее поле, и расчёт падал с ошибкой «нет сигнала конца боя». Теперь нужные поля ищутся по их смыслу, а не по номеру.\",\"Английские тексты приведены к английской игре: ранги Violet, Orange, Red; части героев — fragments, как в лавке; buff вместо boost; смена эмблем — Emblem refresh.\"],\"en\":[\"The battle calculation works again on the November 20 game client build: the game moved an internal field and the calculation failed with \\\"no battle end signal\\\". The needed fields are now found by what they do, not by their position.\",\"English texts now match the English game: ranks Violet, Orange, Red; hero parts are fragments, as in the stall; buff instead of boost; emblem change is Emblem refresh.\"]},{\"version\":\"1.43-beta\",\"date\":\"2026-11-19\",\"ru\":[\"Окна выбора проходных, героев для проигрыша и «Кого возвысить» снова сохраняют пустой список: проходных скрипт подберёт сам, проигрывает самый слабый на руках, возвышается основной состав. Окно целевого состава по-прежнему просит хотя бы одного героя.\"],\"en\":[\"The carry heroes, throwing heroes and \\\"Whom to ascend\\\" windows can save an empty list again: the script picks carry heroes itself, the weakest hero on hand throws, and the main team is ascended. The target team window still needs at least one hero.\"]},{\"version\":\"1.42-beta\",\"date\":\"2026-11-19\",\"ru\":[\"Короткие подсказки в окне настройки. У проходных: «До выбранного ранга докупаются по ходу главы. Не указаны — скрипт подберёт их сам». У героев для проигрыша: «Проигрывает один, самый слабый из них. Не указаны — скрипт выберет сам».\"],\"en\":[\"Short hints in the setup window. Carry heroes: \\\"Topped up to the chosen rank along the chapter. Not set — the script picks them itself\\\". Throwing: \\\"One of them throws, the weakest on hand. Not set — the script picks one itself\\\".\"]},{\"version\":\"1.41-beta\",\"date\":\"2026-11-19\",\"ru\":[\"Проходных можно не указывать: скрипт берёт героев с рук и каждые 5 заходов, где не хватило сил, добавляет в бой ещё одного, до пяти.\",\"Кнопка в меню помощника теперь «ArchRank» с картинкой; имена героев в журнале без номеров; Escape в окне сборок — «Назад».\"],\"en\":[\"Carry heroes are now optional: the script uses heroes at hand and adds one more to battle every 5 runs where the team was too weak, up to five.\",\"The helper menu button is now \\\"ArchRank\\\" with a picture; hero names in the run log have no numbers; Escape in ready-made builds goes Back.\"]},{\"version\":\"1.40-beta\",\"date\":\"2026-11-19\",\"ru\":[\"Внутренняя ошибка сервера игры (E_Internal) больше не останавливает прогон: запрос повторяется или заход начинается заново.\",\"Переводчик Chrome больше не портит номера глав; исправлены пустые портреты в окне выбора героев.\"],\"en\":[\"The game server's internal error (E_Internal) no longer stops the script: the request is retried or the run restarts.\",\"Chrome's translator no longer mangles chapter numbers; fixed empty portraits in the hero selection window.\"]},{\"version\":\"1.39-beta\",\"date\":\"2026-11-19\",\"ru\":[\"Не все проходные обязательны: в бой идут те, кого удалось взять, недостающих скрипт докупает по ходу главы.\",\"Новые галки: «Покупать проходных за любую цену» (без неё — только со скидкой) и «Не проигрывать точку».\"],\"en\":[\"Not all carry heroes are required: the script attacks with those it got and buys the missing ones later in the chapter.\",\"New options: \\\"Buy carry heroes at any price\\\" (otherwise only at a discount) and \\\"Do not throw on purpose\\\".\"]},{\"version\":\"1.38-beta\",\"date\":\"2026-11-18\",\"ru\":[\"Готовые сборки могут задавать «старт»: на точке 1 скрипт докупает героев со скидкой, чтобы в бой шли до пяти.\",\"По ходу главы докупаются герои основной пачки со скидкой, самый слабый лишний герой продаётся.\"],\"en\":[\"Ready-made builds can set a \\\"start\\\": at point 1 the script buys discounted heroes so that up to five go into battle.\",\"During the chapter, discounted main-team heroes are bought and the weakest extra hero is sold.\"]},{\"version\":\"1.37-beta\",\"date\":\"2026-11-18\",\"ru\":[\"Русские тексты сверены с игрой: «случайные фрагменты», «Оранжевый, 100», «Обновление эмблем», «фрагменты героев», «лоты».\"],\"en\":[\"Russian texts now use the game's own terms (random fragments, rank names, emblem refresh, lots).\"]},{\"version\":\"1.36-beta\",\"date\":\"2026-11-18\",\"ru\":[\"Галка «Оставлять лишние монеты» появилась и в ручной настройке, своя у каждой главы, по умолчанию включена.\",\"Если её снять, лишние монеты после сбора пака тратятся на обновления лавки до заданного минимума.\"],\"en\":[\"The \\\"Keep extra coins\\\" option is now in manual setup too, separate for each chapter and on by default.\",\"With it off, extra coins after the team is complete are spent on stall refreshes down to the set minimum.\"]},{\"version\":\"1.35-beta\",\"date\":\"2026-11-18\",\"ru\":[\"В шапке журнала видна цель по монетам (например, «→ 860–863»), если монеты заданы в настройке или в сборке.\"],\"en\":[\"The run log header shows the coin target (e.g. \\\"→ 860–863\\\") when coins are set in the setup or in the build.\"]},{\"version\":\"1.34-beta\",\"date\":\"2026-11-18\",\"ru\":[\"Иконки эмблем в окне готовых сборок и в окне настройки больше не наезжают друг на друга.\"],\"en\":[\"Emblem icons in the ready-made builds and setup windows no longer overlap.\"]},{\"version\":\"1.33-beta\",\"date\":\"2026-11-18\",\"ru\":[\"Журнал: проходные всегда в своей группе колонки прогресса и не тускнеют от закрепов.\",\"Окно сборок: столбец «Глава» (I–VI или «любая»), усиление 0 показывается как «0».\"],\"en\":[\"Run log: carry heroes always stay in their own group in the progress column and no longer dim because of pins.\",\"Ready-made builds window: a \\\"Chapter\\\" column (I–VI or \\\"any\\\"); buff 0 is shown as \\\"0\\\".\"]},{\"version\":\"1.32-beta\",\"date\":\"2026-11-18\",\"ru\":[\"В начале главы под капитал ненужные фрагменты стартовых героев продаются сразу, до первой покупки на точке 1.\"],\"en\":[\"At the start of a chapter played for capital, unneeded fragments of starting heroes are sold before the first purchase at point 1.\"]},{\"version\":\"1.31-beta\",\"date\":\"2026-11-18\",\"ru\":[\"Окно настройки шире, каждая глава в одну строку с множителем урона по Архидемону.\",\"Главы, закрытые по Амулету, неактивны и показывают уровень Амулета красным (например, «Амулет 1/5»).\"],\"en\":[\"The setup window is wider; each chapter fits on one line with its Archdemon damage multiplier.\",\"Chapters locked by Amulet are greyed out and show the Amulet level in red (e.g. \\\"Amulet 1/5\\\").\"]},{\"version\":\"1.30-beta\",\"date\":\"2026-11-16\",\"ru\":[\"Подбор победы на точке: выключен режим, не давший ни одной победы; все расчёты идут на способ, который выигрывает.\"],\"en\":[\"Win search at a point: the mode that gave no wins is turned off; all attempts now go to the method that does win.\"]},{\"version\":\"1.29-beta\",\"date\":\"2026-11-16\",\"ru\":[\"Подбор победы на точке сначала пробует способ «Улучшить» помощника: короткие бои Приключения больше не проигрываются заход за заходом.\"],\"en\":[\"Win search at a point first tries the helper's \\\"Improve\\\" method: short Adventure battles are no longer lost run after run.\"]},{\"version\":\"1.28-beta\",\"date\":\"2026-11-14\",\"ru\":[\"Если нужной эмблемы нет, скрипт использует бесплатные перебросы эмблем главы, а не сбрасывает главу.\"],\"en\":[\"If the needed emblem is not offered, the script uses the chapter's free emblem rerolls instead of resetting the chapter.\"]},{\"version\":\"1.27-beta\",\"date\":\"2026-11-14\",\"ru\":[\"Эмблема возвышения: скрипт возвышает полностью собранных героев перед Архидемоном (30 монет, +20% ко всем характеристикам).\",\"В окне настройки — блок «Кого возвысить», в стратегии готовой сборки — список героев для возвышения.\"],\"en\":[\"Emblem of Ascension: the script ascends fully collected heroes before the Archdemon (30 coins, +20% to all stats).\",\"The setup window has a \\\"Who to ascend\\\" block; ready-made build strategies can list heroes to ascend.\"]},{\"version\":\"1.26-beta\",\"date\":\"2026-11-11\",\"ru\":[\"Готовые сборки привязаны к событию: окно показывает сборки идущего события и сборки без события.\",\"Сборка под капитал без стратегии для главы и усиления больше не запускается — «Поехали» объясняет почему.\"],\"en\":[\"Ready-made builds are tied to an event: the window shows builds for the current event and builds with no event.\",\"A capital build with no strategy for the chapter and buff no longer starts; \\\"Let's go\\\" explains why.\"]},{\"version\":\"1.25-beta\",\"date\":\"2026-11-06\",\"ru\":[\"Готовые сборки по главам: окно показывает сборки выбранной главы и сборки без главы.\",\"Стратегия сборки может задавать случайные фрагменты на точке 1, запас обновлений лавки и обновления ради героя для проигрыша.\"],\"en\":[\"Ready-made builds by chapter: the window shows builds for the selected chapter and builds with no chapter.\",\"A build strategy can set random fragments at point 1, a stall refresh reserve and refreshes to find the throwing hero.\"]},{\"version\":\"1.24-beta\",\"date\":\"2026-11-06\",\"ru\":[\"Настройки окна сохраняются отдельно для каждой главы и только в рамках события; новое событие начинается с пустых.\",\"Окно открывается на главе, выбранной в этом событии раньше; любое изменение сохраняется сразу.\"],\"en\":[\"Setup window settings are saved per chapter and per event; a new event starts with empty settings.\",\"The window opens on the chapter chosen earlier in this event; every change is saved immediately.\"]},{\"version\":\"1.23-beta\",\"date\":\"2026-11-06\",\"ru\":[\"Поддержка Приключений, где Архидемон снова в конце каждой главы: 8 точек, 8-я — главный босс, затем Архидемон.\",\"В окне у глав — множитель урона по Архидемону; проигрывать можно на любой обычной точке главы.\"],\"en\":[\"Support for Adventures with the Archdemon at the end of every chapter again: 8 points, the 8th is the main boss, then the Archdemon.\",\"The window shows each chapter's Archdemon damage multiplier; you can throw at any regular point of the chapter.\"]},{\"version\":\"1.22-beta\",\"date\":\"2026-11-03\",\"ru\":[\"Полоса прокрутки в окне настройки и окне выбора героев и поле поиска героев — как в игре.\"],\"en\":[\"The scrollbar in the setup and hero selection windows and the hero search field now look like the game's.\"]},{\"version\":\"1.21-beta\",\"date\":\"2026-11-03\",\"ru\":[\"Скрытый режим разработки для просмотра окна настройки без идущего события; для игрока без изменений.\"],\"en\":[\"Hidden developer mode to view the setup window without a running event; nothing changes for players.\"]},{\"version\":\"1.20-beta\",\"date\":\"2026-11-03\",\"ru\":[\"Окно настройки ArchRank — в рамке игры, с кнопками «Начать» и «Отмена» и номером версии в шапке.\",\"Окна помощника больше не закрывают окно настройки; крестик и Escape работают как «Отмена».\"],\"en\":[\"The ArchRank setup window now uses the game's frame, with Start and Cancel buttons and the version number in the header.\",\"Helper windows no longer close the setup window; the close button and Escape act as Cancel.\"]},{\"version\":\"1.19-beta\",\"date\":\"2026-11-03\",\"ru\":[\"Окно перед Архидемоном в английской игре теперь полностью по-английски.\",\"Подбор сборки эмуляцией боёв (ArchRank auto) вынесен в отдельный скрипт; пока не выпущен.\"],\"en\":[\"The window before the Archdemon is now fully in English in the English game.\",\"Build search by battle simulation (ArchRank auto) moved to a separate script; not released yet.\"]},{\"version\":\"1.18-beta\",\"date\":\"2026-11-02\",\"ru\":[\"Готовые сборки несут стратегию прогона: проходные, кем и на какой точке проигрывать — для своего диапазона усиления.\",\"Бой рассчитывается самим скриптом на движке игры; подбор победы на точке переписан.\"],\"en\":[\"Ready-made builds carry a run strategy: carry heroes, who throws and at which point, for their buff range.\",\"Battles are calculated by the script itself on the game engine; the win search at a point was rewritten.\"]},{\"version\":\"1.17-beta\",\"date\":\"2026-11-01\",\"ru\":[\"Без заданного минимума монет финальная закупка продаёт все лишние части героев; монеты в шапке журнала меняются сразу после покупки.\",\"У закрепа в журнале — цена и причина снятия; новая версия проверяется раз в час, готовые сборки обновляются каждые 15 минут.\"],\"en\":[\"Without a set coin minimum, the final purchase sells all surplus hero parts; coins in the run log header update right after each purchase.\",\"Pin lines show the price and why a pin was removed; update check once an hour, ready-made builds refresh every 15 minutes.\"]},{\"version\":\"1.16-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Новая версия замечается за 5 минут, а «Обновить» появляется, когда обновление уже можно установить с Greasy Fork.\"],\"en\":[\"A new version is noticed within 5 minutes, and Update appears only once the update can be installed from Greasy Fork.\"]},{\"version\":\"1.15-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Если в конце финальной закупки монет чуть меньше минимума, лишние части героев продаются по одной, пока не хватит; иначе не продаётся ничего.\"],\"en\":[\"If coins are just below the minimum at the end of the final purchase, surplus hero parts are sold one by one to reach it; otherwise none are sold.\"]},{\"version\":\"1.14-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Бой на точке отправляется так же, как с «Исправить» помощника; «Стоп» сразу прерывает подбор победы и поиск проигрыша.\",\"Прогон не начинает бой с главным боссом или без пропуска и встаёт с окном сбоя.\"],\"en\":[\"Point battles are sent the same way as with the helper's Fix; Stop now interrupts the win search and the loss search at once.\",\"The script will not start a main boss battle or a battle without skip; it stops with an error window instead.\"]},{\"version\":\"1.13-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Подбор победы на точке ищет по всей длине боя, а не только до 25-й секунды: меньше проигранных точек и лишних заходов.\"],\"en\":[\"The win search on a point now covers the whole battle, not just the first 25 seconds: fewer lost points and repeated runs.\"]},{\"version\":\"1.12-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Улучшенная победа на точке и найденный проигрыш отправляются через 1–2 с; раньше победа ждала длину боя, 40–60 с.\"],\"en\":[\"An improved win on a point and a found throw loss are sent after 1–2 s; before, the win waited 40–60 s for the battle length.\"]},{\"version\":\"1.11-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Таблица готовых сборок без пустот: колонки по ширине содержимого, ники авторов помещаются, длинный переносится, а не обрезается.\"],\"en\":[\"The ready-made builds table has no empty gaps: columns fit their content, author names fit, long ones wrap instead of being cut.\"]},{\"version\":\"1.10-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Ссылки в окне готовых сборок ведут на страницы текущего события.\",\"Сборка без Эмблемы капитала первой идёт без проходных и без проигрыша точки.\"],\"en\":[\"Links in the ready-made builds window lead to the current event's pages.\",\"A build whose first emblem is not Emblem of Capital runs without carry heroes and without a throw.\"]},{\"version\":\"1.09-beta\",\"date\":\"2026-10-31\",\"ru\":[\"О новой версии дополнение узнаёт за полчаса, а окно настройки показывает «Обновить», не закрываясь.\",\"Колонка прогресса в журнале больше не прокручивается вбок, булавка закрепа — внутри иконки.\"],\"en\":[\"A new version is noticed within half an hour, and the setup window shows Update without being reopened.\",\"The progress column in the run log no longer scrolls sideways; the pin icon stays inside the tile.\"]},{\"version\":\"1.08-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Окно «Остановлено» и другие итоговые окна помощника больше не прячутся под журналом.\",\"В колонке прогресса — группа лишних питомцев на продажу; журнал уже, монеты в шапке крупнее и зелёные.\"],\"en\":[\"The Stopped window and other result windows of the helper no longer hide under the run log.\",\"The progress column shows a group of extra pets to sell; the run log is narrower, header coins are larger and green.\"]},{\"version\":\"1.07-beta\",\"date\":\"2026-10-31\",\"ru\":[\"В окне выбора героев — поиск по части имени на языке игры.\",\"Кнопка «Обновить» теперь выглядит как зелёная кнопка помощника.\"],\"en\":[\"The hero picker has a search field: type part of a name in the game's language.\",\"The Update button now looks like the helper's green button.\"]},{\"version\":\"1.06-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Окно настройки по умолчанию без проходных и героя для проигрыша, точка проигрыша — 5; сохранённый выбор не меняется.\",\"Готовые сборки подбирают проходных и героя для проигрыша по усилению игрока; подсказка на «Поехали» их называет.\"],\"en\":[\"The setup window defaults to no carry heroes and no throwing hero, throw point 5; saved choices are kept.\",\"Ready-made builds pick carry heroes and the throwing hero by your buff; the Let's go tooltip names them.\"]},{\"version\":\"1.05-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Подменю убрано: пункт «Приключение (Arch)» в «Разном» сразу открывает окно настройки.\",\"Номер версии и кнопка «Обновить» — в левом верхнем углу окна настройки; после прогона ничего само не открывается.\"],\"en\":[\"No submenu: the Adventure (Arch) item in the helper's Others menu opens the setup window directly.\",\"The version number and the Update button are in the top left of the setup window; nothing opens by itself after a run.\"]},{\"version\":\"1.04-beta\",\"date\":\"2026-10-31\",\"ru\":[\"При загрузке игры дополнение проверяет новую версию; если она вышла — меню показывает её номер и кнопку «Обновить».\"],\"en\":[\"On game load the add-on checks for a new version; if there is one, the menu shows its number and an Update button.\"]},{\"version\":\"1.03-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Колонка прогресса в журнале — по пять иконок в ряд, состав из пяти героев помещается одним рядом.\"],\"en\":[\"The progress column in the run log shows five icons per row, so a five-hero team fits in one row.\"]},{\"version\":\"1.02-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Журнал пишет действия в лавке — закреп, снятие закрепа, покупку и продажу — с иконками героев и питомцев; у покупки и продажи — цена.\"],\"en\":[\"The run log shows stall actions (pin, unpin, buy, sell) with hero and pet icons; buys and sells show the price.\"]},{\"version\":\"1.01-beta\",\"date\":\"2026-10-31\",\"ru\":[\"В журнале слева — колонка прогресса: иконки героев и питомцев сборки, под каждой «есть/нужно», закреплённые — с булавкой.\",\"Исправлен журнал: свёрнутая строка не переносится, после разворачивания видны последние строки, бой на точке виден свёрнутым.\"],\"en\":[\"The run log has a progress column on the left: build heroes and pets with have/need under each icon; pinned ones show a pin.\",\"Run log fixes: the collapsed line no longer wraps, expanding shows the latest lines, point battles are visible when collapsed.\"]},{\"version\":\"1.00-beta\",\"date\":\"2026-10-31\",\"ru\":[\"Журнал можно таскать за шапку и сворачивать до двух строк; место и свёрнутость запоминаются.\",\"Новая строка «Точка N взята» после подтверждённой победы; номера версий теперь с 1.00 и пометкой beta.\"],\"en\":[\"The run log can be dragged by its header and collapsed to two lines; its position and state are remembered.\",\"New run log line \\\"Point N taken\\\" after a confirmed win; versions are now numbered from 1.00 with a beta tag.\"]},{\"version\":\"0.99-alpha\",\"date\":\"2026-10-27\",\"ru\":[\"Окна сбоя показывают версию дополнения и свёрнутое «Подробнее» с текстом ошибки, который можно скопировать.\",\"Журнал пишет, найдена ли улучшенная победа и когда она уйдёт; после каждого боя на точке — строка в консоли.\"],\"en\":[\"Error windows show the add-on version and a collapsible Details section with the error text you can copy.\",\"The run log says whether an improved win was found and when it will be sent; each point battle adds a console line.\"]},{\"version\":\"0.98-alpha\",\"date\":\"2026-10-26\",\"ru\":[\"С Эмблемой капитала окно настройки не даёт выбрать проходных, которых не взять к точке 1, и говорит, кого дают на старте.\",\"Если проходного 60 заходов подряд нет ни на руках, ни в лавке на точке 1, прогон встаёт, а не сбрасывает главу без конца.\"],\"en\":[\"With Emblem of Capital, the setup window rejects carry heroes that cannot be obtained by point 1 and lists the starting heroes.\",\"If a carry hero is neither owned nor in the stall at point 1 for 60 runs in a row, the script stops instead of resetting the chapter.\"]},{\"version\":\"0.97-alpha\",\"date\":\"2026-10-26\",\"ru\":[\"Дополнение снова работает: в игре талисманы стали эмблемами, окно настройки больше не срывается.\",\"Эмблемы, которые в игре не выпадают, в окне настройки не показываются; в текстах — «эмблема» и «Эмблема капитала».\"],\"en\":[\"The add-on works again: the game renamed talismans to emblems, and the setup window no longer fails to open.\",\"Emblems the game never offers are hidden in the setup window; texts now say emblem and Emblem of Capital.\"]},{\"version\":\"0.96-alpha\",\"date\":\"2026-10-19\",\"ru\":[\"В Приключении без Бездны пункт меню сообщает, что дополнение работает только с Бездной, и ничего не грузит заранее.\"],\"en\":[\"In an Adventure without the Abyss, the menu item says the add-on only works with the Abyss and preloads nothing.\"]},{\"version\":\"0.95-alpha\",\"date\":\"2026-10-19\",\"ru\":[\"Пока готовых сборок нет, окно показывает, когда они появятся, и ссылки на группы Telegram, каналы YouTube и сайты.\",\"Пустой список сборок не хранится: новые сборки видны сразу при следующем открытии окна.\"],\"en\":[\"While there are no ready-made builds, the window says when they will appear and links Telegram groups, YouTube channels and sites.\",\"An empty builds list is not cached: new builds show up the next time the window is opened.\"]},{\"version\":\"0.94-alpha\",\"date\":\"2026-10-06\",\"ru\":[\"Внутренние изменения, для игрока без изменений.\"],\"en\":[\"Internal changes, nothing changes for players.\"]},{\"version\":\"0.93-alpha\",\"date\":\"2026-10-06\",\"ru\":[\"Для игроков без изменений. У окна выбора героев отдельным файлом — лицензия MIT и примеры в описании.\"],\"en\":[\"Nothing changes for players. The standalone hero picker file gets an MIT license and usage examples.\"]},{\"version\":\"0.92-alpha\",\"date\":\"2026-10-06\",\"ru\":[\"Для игроков без изменений. Окно выбора отдельным файлом умеет открываться с героями и питомцами события и рангами 80/100/130.\"],\"en\":[\"Nothing changes for players. The standalone picker file can open with the event's heroes, pets and ranks 80/100/130.\"]},{\"version\":\"0.91-alpha\",\"date\":\"2026-10-06\",\"ru\":[\"Для игроков без изменений. Окно выбора героев и питомцев собрано и отдельным файлом, чтобы его мог взять помощник.\"],\"en\":[\"Nothing changes for players. The hero and pet picker is also built as a standalone file the helper can use.\"]},{\"version\":\"0.90-alpha\",\"date\":\"2026-10-06\",\"ru\":[\"Для игроков без изменений. Проверена работа с новой сборкой игры и помощником 2.463.\"],\"en\":[\"Nothing changes for players. Checked against the new game build and helper 2.463.\"]},{\"version\":\"0.89-alpha\",\"date\":\"2026-10-04\",\"ru\":[\"Внутренние описания запросов к серверу дополнены, для игрока без изменений.\"],\"en\":[\"Internal descriptions of server requests extended, nothing changes for players.\"]},{\"version\":\"0.88-alpha\",\"date\":\"2026-10-04\",\"ru\":[\"Внутреннее описание запросов игры к серверу, для игрока без изменений.\"],\"en\":[\"Internal description of the game's server requests, nothing changes for players.\"]},{\"version\":\"0.87-alpha\",\"date\":\"2026-10-04\",\"ru\":[\"Внутреннее описание данных игры, для игрока без изменений.\"],\"en\":[\"Internal description of the game data, nothing changes for players.\"]},{\"version\":\"0.86-alpha\",\"date\":\"2026-10-04\",\"ru\":[\"Окно настройки готовится заранее в фоне: первое открытие — около 0,2 с вместо 0,5–1,1 с, игра не замирает.\"],\"en\":[\"The setup window is prepared in the background: the first open takes about 0.2 s instead of 0.5–1.1 s, the game does not stall.\"]},{\"version\":\"0.85-alpha\",\"date\":\"2026-10-04\",\"ru\":[\"Первое за сессию открытие окна больше не подвешивает игру на 0,4 с.\"],\"en\":[\"The first window opened in a session no longer freezes the game for 0.4 s.\"]},{\"version\":\"0.84-alpha\",\"date\":\"2026-10-04\",\"ru\":[\"Окно настройки больше не меняет ширину при выборе талисмана.\"],\"en\":[\"The setup window no longer changes width when you pick a talisman.\"]},{\"version\":\"0.83-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Повторное «Изменить» открывает окно выбора сразу: около 18 мс вместо 140.\"],\"en\":[\"Pressing Edit again opens the picker at once: about 18 ms instead of 140.\"]},{\"version\":\"0.82-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Окна открываются быстрее: надписи рисуются разом, окно выбора — около 0,14 с вместо 0,2 с.\"],\"en\":[\"Windows open faster: texts are drawn in one pass, the picker opens in about 0.14 s instead of 0.2 s.\"]},{\"version\":\"0.81-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Прокрутка списка героев в окне выбора плавная, вкладки переключаются сразу.\",\"Список героев помнит прокрутку после перехода на вкладку питомцев.\"],\"en\":[\"Scrolling the hero list in the picker is smooth, tabs switch instantly.\",\"The hero list keeps its scroll position after visiting the pets tab.\"]},{\"version\":\"0.80-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Во время события окна загружают нужное заранее: первое открытие окна выбора — около 0,75 с вместо 2,2–2,6 с.\"],\"en\":[\"During an event, windows preload what they need: the first picker open takes about 0.75 s instead of 2.2–2.6 s.\"]},{\"version\":\"0.79-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Окно выбора отвечает на щелчок сразу: щелчок по герою — около 30 мс вместо 350.\"],\"en\":[\"The picker reacts to clicks at once: selecting a hero takes about 30 ms instead of 350.\"]},{\"version\":\"0.78-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Портреты в окнах легче, первое открытие окна выбора — около 2,7 с вместо 3,9 с.\"],\"en\":[\"Lighter portraits in windows; the first picker open takes about 2.7 s instead of 3.9 s.\"]},{\"version\":\"0.77-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Внутренняя перестройка окна выбора, для игрока без изменений.\"],\"en\":[\"Internal rework of the picker, nothing changes for players.\"]},{\"version\":\"0.76-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Исправлено: двойной щелчок по «Изменить» при первом открытии открывал два окна выбора, и состав мог сохраниться старым.\"],\"en\":[\"Fixed: double-clicking Edit on the first open opened two pickers, and the team could be saved with the old picks.\"]},{\"version\":\"0.75-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Внутренние изменения окон, для игрока без изменений.\"],\"en\":[\"Internal changes to windows, nothing changes for players.\"]},{\"version\":\"0.74-alpha\",\"date\":\"2026-10-03\",\"ru\":[\"Окно выбора состава выглядит как окно игры «Собери команду»: шрифт, кнопки, пустые места, фон и звёзды как в игре.\",\"Пустые места в окне настройки — тоже как в игре.\"],\"en\":[\"The team picker now looks like the game's own team window: game font, buttons, empty slots, background and stars.\",\"Empty slots in the setup window also match the game.\"]},{\"version\":\"0.73-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Почти одинаковые оттенки в окнах и журнале сведены в один, на вид всё как прежде.\"],\"en\":[\"Nearly identical shades in windows and the run log are unified; everything looks the same.\"]},{\"version\":\"0.72-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Со старым помощником дополнение не запускается, но пишет «HeroWarsHelper устарел, обновите его». Раньше молча не вставало.\"],\"en\":[\"With an outdated helper the add-on does not start but shows \\\"HeroWarsHelper is outdated, please update it\\\"; before, it failed silently.\"]},{\"version\":\"0.71-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Строка «Тратим лишние монеты» в журнале по окончании траты показывает итог: монеты и бонус, как в окне «Готово».\"],\"en\":[\"The \\\"Spending extra coins\\\" run log line shows the result when spending ends: coins and bonus, as in the Done window.\"]},{\"version\":\"0.70-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Герой для проигрыша: сначала основная роль «Поддержка», потом она же среди дополнительных, затем так же «Танк», потом любой.\",\"Внутри каждой ступени — у кого меньше фрагментов.\"],\"en\":[\"Throwing hero: main Support role first, then Support as a secondary role, then the same for Tank, then anyone.\",\"Within each step, the hero with the fewest fragments goes first.\"]},{\"version\":\"0.69-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Убран неиспользуемый код. «Старт» больше не требует от помощника таймера обратного отсчёта: у журнала свой отсчёт.\"],\"en\":[\"Unused code removed. Start no longer needs the helper's countdown timer: the run log has its own countdown.\"]},{\"version\":\"0.68-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"В окне настройки до пяти героев для проигрыша; точку проигрывает один — самый слабый из тех, что на руках (поддержка, затем танк).\",\"Хватает одного героя из списка: остальных не докупаем и не закрепляем.\"],\"en\":[\"Setup window: up to five throwing heroes; one hero throws the point, the weakest one on hand (support first, then tank).\",\"One hero from the list is enough: the others are not bought or pinned.\"]},{\"version\":\"0.67-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Строка закупки в журнале показывает итог — монеты и чего не хватает после последней покупки, а не числа с начала закупки.\"],\"en\":[\"The purchase line in the run log now shows the result: coins and what is missing after the last purchase, not the numbers from the start.\"]},{\"version\":\"0.66-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Только тесты, для игрока без изменений.\"],\"en\":[\"Tests only, nothing changes for players.\"]},{\"version\":\"0.65-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Сбой кнопок «Изменить» в окне настройки, «Обновить» в окне сборок и возврата в меню теперь пишется в консоль.\"],\"en\":[\"Failures of the Edit button in the setup window, Refresh in the ready-made builds window and the return to the menu are now logged to the console.\"]},{\"version\":\"0.64-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Форматирование кода, для игрока без изменений.\"],\"en\":[\"Code formatting, nothing changes for players.\"]},{\"version\":\"0.63-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Если окно настройки закрыло другое окно помощника (например, «Ошибка»), это считается «Отменой»: идущий прогон больше не встаёт молча.\",\"Исправлены зависания прежнего прогона при двух окнах настройки подряд и при сбое нового «Старт».\"],\"en\":[\"If another helper window (e.g. Error) closes the setup window, it counts as Cancel: the auto-run in progress no longer stalls silently.\",\"Fixed the previous auto-run hanging with two setup windows in a row or when a new Start fails.\"]},{\"version\":\"0.62-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Только тесты, для игрока без изменений.\"],\"en\":[\"Tests only, nothing changes for players.\"]},{\"version\":\"0.61-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Только тесты, для игрока без изменений.\"],\"en\":[\"Tests only, nothing changes for players.\"]},{\"version\":\"0.60-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Исправлено: при нескольких запусках подряд прогоны шли одновременно; теперь начинается только последний.\"],\"en\":[\"Fixed: several starts in a row ran auto-runs at the same time; now only the last one starts.\"]},{\"version\":\"0.59-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"На странице один прогон: новый «Старт» останавливает идущий — тот доводит бой и действие в лавке, затем начинается новый.\",\"Раньше два прогона шли рядом, а «Стоп» останавливал только второй.\"],\"en\":[\"One auto-run per page: a new Start stops the running one; it finishes the battle and the stall action, then the new one begins.\",\"Before, two auto-runs ran side by side and Stop only stopped the second one.\"]},{\"version\":\"0.58-alpha\",\"date\":\"2026-10-02\",\"ru\":[\"Внутренние исправления после переделки 0.57, для игрока без изменений.\"],\"en\":[\"Internal fixes after the 0.57 rework, nothing changes for players.\"]},{\"version\":\"0.57-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Внутренняя переделка прогона, для игрока без изменений.\"],\"en\":[\"Internal rework of the auto-run, nothing changes for players.\"]},{\"version\":\"0.56-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Внутренняя переделка кода монет лавки и сборок, для игрока без изменений.\"],\"en\":[\"Internal rework of the stall coins and ready-made builds code, nothing changes for players.\"]},{\"version\":\"0.55-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Данные игры читаются в одном месте, для игрока без изменений.\"],\"en\":[\"Game data is read in one place, nothing changes for players.\"]},{\"version\":\"0.54-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Внутренние изменения, для игрока без изменений.\"],\"en\":[\"Internal changes, nothing changes for players.\"]},{\"version\":\"0.53-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Внутренний стенд проверки поведения, для игрока без изменений.\"],\"en\":[\"Internal behaviour test bench, nothing changes for players.\"]},{\"version\":\"0.52-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Уточнены внутренние описания, для игрока без изменений.\"],\"en\":[\"Internal descriptions refined, nothing changes for players.\"]},{\"version\":\"0.51-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Весь код дополнения переведён на TypeScript, для игрока без изменений.\"],\"en\":[\"All add-on code is now TypeScript, nothing changes for players.\"]},{\"version\":\"0.50-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Перевод на TypeScript продолжен, для игрока без изменений.\"],\"en\":[\"TypeScript migration continued, nothing changes for players.\"]},{\"version\":\"0.49-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Перевод на TypeScript продолжен, для игрока без изменений.\"],\"en\":[\"TypeScript migration continued, nothing changes for players.\"]},{\"version\":\"0.48-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Перевод на TypeScript продолжен, для игрока без изменений.\"],\"en\":[\"TypeScript migration continued, nothing changes for players.\"]},{\"version\":\"0.47-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Глава считается платной по цене входа: выбрать можно только бесплатную, а если глава стала платной, прогон останавливается.\",\"Лавка события находится и там, где у события несколько лавок (например, ещё фестивальная).\"],\"en\":[\"A chapter counts as paid by its entry price: only a free one can be chosen, and if a chapter becomes paid the script stops.\",\"The event stall is now found in events with several stalls (e.g. an extra festival stall).\"]},{\"version\":\"0.46-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Начат перевод кода на TypeScript, для игрока без изменений.\"],\"en\":[\"Started moving the code to TypeScript, nothing changes for players.\"]},{\"version\":\"0.45-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Внутренняя перестройка кода, для игрока без изменений.\"],\"en\":[\"Internal code cleanup, nothing changes for players.\"]},{\"version\":\"0.44-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Код разложен по папкам, для игрока без изменений.\"],\"en\":[\"Code reorganized into folders, nothing changes for players.\"]},{\"version\":\"0.43-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Новая сборка скрипта: один несжатый файл. Для игрока без изменений.\"],\"en\":[\"New build process: a single uncompressed file. Nothing changes for players.\"]},{\"version\":\"0.42-alpha\",\"date\":\"2026-10-01\",\"ru\":[\"Окно готовых сборок: подписи столбцов больше не наезжают друг на друга.\"],\"en\":[\"Ready-made builds window: column headers no longer overlap.\"]},{\"version\":\"0.41-alpha\",\"date\":\"2026-09-30\",\"ru\":[\"Галка «Оставлять лишние монеты» по умолчанию снята: лишнее после финальной лавки тратится до бонуса автора сборки.\",\"Уже сохранённый выбор не меняется.\"],\"en\":[\"“Keep extra coins” is now off by default: extra coins after the final stall are spent up to the build author's bonus.\",\"An already saved choice stays as it was.\"]},{\"version\":\"0.40-alpha\",\"date\":\"2026-09-30\",\"ru\":[\"Готовые сборки других игроков: кнопка в окне настройки, список и запуск прогона по выбранной сборке одной кнопкой.\",\"В прогоне под Талисман капитала можно выбрать точку проигрыша: 5 или 7, по умолчанию 7.\"],\"en\":[\"Ready-made builds from other players: a button in the setup window, a list and one-click start of the chosen build.\",\"In a Talisman of Capital run you can choose which point to throw: 5 or 7, default 7.\"]},{\"version\":\"0.39-alpha\",\"date\":\"2026-09-30\",\"ru\":[\"Прогон без Талисмана капитала меньше тратит на обновления лавки; проигрыш точки — сразу новый заход.\",\"Галка «Остановиться перед Архидемоном» при несобранном составе; пункт в «Разном» не пропадает; за 10 мин до конца события заход не начинается.\"],\"en\":[\"Runs without the Talisman of Capital spend less on stall refreshes; losing a point starts a new run right away.\",\"Option to stop before the Archdemon with an incomplete team; menu item no longer disappears; no new run within 10 min of the event end.\"]},{\"version\":\"0.38-alpha\",\"date\":\"2026-09-28\",\"ru\":[\"Синхронизация после прогона больше не показывает окно обновления игры, меню ArchRank снова открывается.\",\"Тонкая полоса прокрутки журнала в цветах игры.\"],\"en\":[\"Sync after the script ends no longer shows the game's update window, and the ArchRank menu opens again.\",\"Thin run log scrollbar in game colors.\"]},{\"version\":\"0.37-alpha\",\"date\":\"2026-09-28\",\"ru\":[\"После остановки или сбоя меню ArchRank больше не открывается поверх кнопки обновления игры; остаются итог и синхронизация.\"],\"en\":[\"After a stop or failure the ArchRank menu no longer opens over the game's update button; the summary and sync remain.\"]},{\"version\":\"0.36-alpha\",\"date\":\"2026-09-28\",\"ru\":[\"Найденный проигрыш больше не ждёт весь бой: пауза как у игрока, который пропустил бой.\",\"Строка поиска проигрыша в журнале показывает итог и отсчёт до отправки.\"],\"en\":[\"Throwing a point with a found loss no longer waits for the whole battle: the pause is like a player skipping it.\",\"The loss search line in the run log shows the result and a countdown to sending.\"]},{\"version\":\"0.35-alpha\",\"date\":\"2026-09-28\",\"ru\":[\"При «Старт» проверяется помощник: если чего-то не хватает, прогон не запускается и пишет, чего именно. Нужен HeroWarsHelper 2.459+.\",\"После «Стоп», сбоя и платной главы игра синхронизируется с сервером.\"],\"en\":[\"On Start the script checks the helper: if something is missing, it does not start and lists what. Requires HeroWarsHelper 2.459+.\",\"After Stop, a failure or a paid chapter the game syncs with the server.\"]},{\"version\":\"0.34-alpha\",\"date\":\"2026-09-28\",\"ru\":[\"Поиск проигрыша: если автобой героем для проигрыша выигрывает точку, скрипт подбирает момент «авто» с проигрышем.\",\"Проигрывать можно проходным героем, который уже есть, без покупки героя для проигрыша.\"],\"en\":[\"Loss search for throwing: if auto-battle with the throwing hero wins the point, the script finds an auto moment that loses.\",\"A carry hero you already have can throw the point, no need to buy a throwing hero.\"]},{\"version\":\"0.33-alpha\",\"date\":\"2026-09-28\",\"ru\":[\"Закрепы переделаны: пересчитываются по всей лавке и снимаются, когда герой набрал цель; в финальной лавке закрепов нет.\",\"Нужный питомец за полную цену — только последний недостающий; без Талисмана капитала закрепов нет.\"],\"en\":[\"Pins reworked: recalculated over the whole stall and removed once a hero reaches the target; no pins in the final stall.\",\"A needed pet at full price only as the last missing one; no pins in runs without the Talisman of Capital.\"]},{\"version\":\"0.32-alpha\",\"date\":\"2026-09-27\",\"ru\":[\"Учитываются монеты за обмен жизней на последней точке перед Архидемоном: скрипт больше не перестаёт покупать раньше времени.\"],\"en\":[\"Coins from the lives exchange on the last point before the Archdemon are now counted; the script no longer stops buying too early.\"]},{\"version\":\"0.31-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Запросы к игре, их порядок и темп как у клиента игры: паузы, время боя, открытие лавки.\",\"Сервер не принял бой — прогон останавливается; «Стоп» в паузе перед сбросом главы её больше не сбрасывает.\"],\"en\":[\"Requests to the game, their order and pace now match the game client: pauses, battle timing, stall opening.\",\"If the server rejects a battle, the script stops; Stop during the pause before a chapter reset no longer resets it.\"]},{\"version\":\"0.30-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"В шапку скрипта добавлена лицензия для публикации на Greasy Fork, код не менялся.\"],\"en\":[\"Added a license line to the script header for Greasy Fork publishing; code unchanged.\"]},{\"version\":\"0.29-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Вместо бонуса талисмана в % — поле «Монета Лавки: минимум»; перед Архидемоном проверяется, что монет не меньше.\",\"Нужные питомцы без скидки покупаются, только когда героям не хватает не больше одного фрагмента.\"],\"en\":[\"The talisman bonus % field is replaced by “Stall coins: minimum”; before the Archdemon the script checks coins are not below it.\",\"Needed pets without a discount are bought only when heroes lack at most one fragment.\"]},{\"version\":\"0.28-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Прогон под Талисман капитала закрепляет и скупает питомцев со скидкой, потом продаёт лишних.\",\"Номер версии в окне настройки.\"],\"en\":[\"Talisman of Capital runs pin and buy discounted pets, then sell the extra ones.\",\"Version number in the setup window.\"]},{\"version\":\"0.27-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Порядок героев в ряду как в игре; у проходных героев выбирается ранг.\",\"На точке 1 нужен только фиолетовый ранг, до выбранного проходные докупаются по ходу.\"],\"en\":[\"Hero order in rows matches the game; carry heroes now have a rank.\",\"Point 1 needs only purple rank; carry heroes are topped up to the chosen rank along the way.\"]},{\"version\":\"0.26-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Проигрываем последнюю точку перед Архидемоном, а не шестую; герой для проигрыша один и может быть не из проходных.\",\"Новое поле: число обновлений лавки на последней точке, чтобы найти героя для проигрыша.\"],\"en\":[\"The last point before the Archdemon is thrown instead of the sixth; one throwing hero, may be outside the carry heroes.\",\"New field: number of stall refreshes on the last point to find the throwing hero.\"]},{\"version\":\"0.25-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"В окне настройки у проходных героев и героя для проигрыша мест столько, сколько выбрано героев.\"],\"en\":[\"The setup window shows as many slots for carry and throwing heroes as are chosen.\"]},{\"version\":\"0.24-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Проходные герои и герой для проигрыша выбираются в окне выбора героев, а не вводом номеров.\",\"Поле «Дополнительный проходной» убрано.\"],\"en\":[\"Carry heroes and the throwing hero are picked in a hero selection window instead of typing numbers.\",\"The “Extra carry hero” field is removed.\"]},{\"version\":\"0.23-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Иконки талисманов из игры, выбранные видны в блоке цели; целевой состав — от одного до пяти героев, питомец не обязателен.\",\"Фон окна выбора неподвижный, экран больше не тормозит.\"],\"en\":[\"Talisman icons from the game, chosen ones shown in the target block; the target team is 1 to 5 heroes, pet optional.\",\"The selection window background is static, so the screen no longer lags.\"]},{\"version\":\"0.22-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Рамки героев и питомцев как в окне «Собери команду» события, под портретом анимированная звезда.\"],\"en\":[\"Hero and pet frames match the event's team-building window, with an animated star under the portrait.\"]},{\"version\":\"0.21-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Окно выбора состава ближе к игровому: текст, вкладки, размытый фон; кнопка «Изменить» выглядит как «Начать».\",\"Основного питомца можно снять щелчком по нему в нижнем ряду или повторным щелчком в сетке.\"],\"en\":[\"The team selection window looks closer to the game: text, tabs and blurred background; the Edit button looks like Start.\",\"The main pet is removed by clicking it in the bottom row or clicking it again in the grid.\"]},{\"version\":\"0.20-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Окно выбора состава собрано из элементов интерфейса самой игры: рамки, вкладки, плашки рангов, кнопки.\",\"Окно покровителя и блок цели в окне настройки тоже в игровом виде.\"],\"en\":[\"The team selection window is built from the game's own interface: frames, tabs, rank badges, buttons.\",\"The patron window and the target block in the setup window also look like the game.\"]},{\"version\":\"0.19-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Кнопка «Изменить» открывает окно выбора целевого состава: герои с рангом 80/100/130, основной питомец, покровители.\",\"«Сохранить» записывает состав и включает «Начать»; «Отмена» и крестик больше не оставляют под окном подменю.\"],\"en\":[\"The Edit button opens the target team window: heroes with rank 80/100/130, the main pet and patrons.\",\"Save stores the team and enables Start; Cancel and the close button no longer leave the submenu open behind.\"]},{\"version\":\"0.18-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"В подменю вместо «Id питомцев» неактивный пункт «ArchRank(auto)», он появится позже; окно «Id питомцев» убрано.\"],\"en\":[\"In the submenu, “Pet IDs” is replaced by an inactive “ArchRank(auto)” item, coming later; the Pet IDs window is removed.\"]},{\"version\":\"0.17-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Убрана подсказка под вторым талисманом: уже выбранный талисман и так серый.\"],\"en\":[\"Removed the hint under the second talisman: an already chosen talisman is greyed out anyway.\"]},{\"version\":\"0.16-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Кнопка «Дальше» в окне настройки стала «Начать».\",\"Без целевого состава «Начать» неактивна, под блоком цели подсказка.\"],\"en\":[\"The Next button in the setup window is now Start.\",\"Start stays inactive until a target team is chosen, with a hint under the target block.\"]},{\"version\":\"0.15-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Иконки питомцев, которых нет в кеше игры, подгружаются из файлов игры.\",\"Рамки в блоке цели чуть толще.\"],\"en\":[\"Pet icons missing from the game cache are loaded from the game's files.\",\"Frames in the target block are slightly thicker.\"]},{\"version\":\"0.14-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Промежуточная версия, в игру не ставилась.\",\"Блок «Цель — собрать этот состав» показывает сохранённый состав; строка ввода состава убрана из окна настройки.\"],\"en\":[\"Intermediate version, not meant for installing.\",\"The “Goal — build this team” block shows the saved team; the team input line is removed from the setup window.\"]},{\"version\":\"0.13-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"В блоке основного состава слот без картинки остаётся пустым, без буквы имени.\"],\"en\":[\"In the main team block, a slot without a picture stays empty instead of showing a name letter.\"]},{\"version\":\"0.12-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Лишние герои из купленных лотов продаются сразу при любом талисмане, а не только при богатстве.\",\"В окне настройки появился блок «Основной состав», пока только вид: состав по-прежнему задаётся строкой.\"],\"en\":[\"Extra heroes from bought lots are sold right away with any talisman, not only with wealth.\",\"The setup window gets a “Main team” block, appearance only for now: the team is still set by the input line.\"]},{\"version\":\"0.11-alpha\",\"date\":\"2026-09-26\",\"ru\":[\"Журнал захода сдвинут левее, чтобы не закрывать крестики окон игры.\"],\"en\":[\"The run log is moved left so it no longer covers the close buttons of game windows.\"]},{\"version\":\"0.10-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Вместо мигающей строки прогресса — журнал захода справа: шаги по строкам, причина провала, таймер перезапуска, кнопка «Стоп».\"],\"en\":[\"A run log replaces the blinking progress line: steps line by line on the right, failure reason, restart timer, Stop button.\"]},{\"version\":\"0.09-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Пункт в «Разном» называется «Приключение (Arch)», по имени события в игре.\"],\"en\":[\"The item in Others is now called “Adventure (Arch)”, after the event name in the game.\"]},{\"version\":\"0.08-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Проигрыш шестой точки уходит обычным автобоем: настройка помощника «Исправить» больше не превращает его в победу.\"],\"en\":[\"Throwing the sixth point goes as a plain auto-battle: the helper's “Fix it” setting no longer turns it into a win.\"]},{\"version\":\"0.07-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Обновление лавки на первой точке засчитывают только неизвестные карты дешевле 16; купленные по галке дороже — нет.\"],\"en\":[\"On the first point only unknown cards cheaper than 16 count towards the stall refresh; pricier ones bought via the checkbox don't.\"]},{\"version\":\"0.06-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Известная карта покупается, только если дешевле базовой продажи: пара дешевле 16, одиночка дешевле 8; лишнее продаётся сразу.\",\"Неизвестные карты — только дешевле 16; галка «Скупать неизвестные карты по любой цене» снимает ограничение.\"],\"en\":[\"A known card is bought only below its base sell price: a pair under 16, a single under 8; extras are sold at once.\",\"Unknown cards are bought only under 16; the “Buy unknown cards at any price” checkbox lifts this limit.\"]},{\"version\":\"0.05-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Пункт в «Разном» называется «New Hero(Arch)», внутри подменю «ArchRank» и «Id питомцев».\",\"Пауза между заходами случайная, 1–2 секунды вместо 15.\"],\"en\":[\"The item in Others is called “New Hero(Arch)”, with a submenu “ArchRank” and “Pet IDs”.\",\"The pause between runs is now random, 1–2 seconds instead of 15.\"]},{\"version\":\"0.04-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Окно настройки компактнее: питомцы и талисманы в два столбика, ширина ограничена.\",\"Поля стратегии богатства снова скрыты, если на первой точке не богатство.\"],\"en\":[\"The setup window is more compact: pets and talismans in two columns, limited width.\",\"Wealth strategy fields are hidden again when the first point is not wealth.\"]},{\"version\":\"0.03-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"В окне настройки появились иконки питомцев.\",\"Талисман, выбранный в одном блоке, в другом серый; выбор серого переводит соседний блок на «любой».\"],\"en\":[\"Pet icons appear in the setup window.\",\"A talisman chosen in one block is greyed out in the other; picking a greyed one switches the other block to “any”.\"]},{\"version\":\"0.02-alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Исправлен запуск в Tampermonkey: раньше дополнение там молча не запускалось.\"],\"en\":[\"Fixed startup in Tampermonkey: the add-on used to silently fail to start there.\"]},{\"version\":\"0.01alpha\",\"date\":\"2026-09-25\",\"ru\":[\"Первая версия: отдельное дополнение к HeroWarsHelper с кнопкой ArchRank для прогона Архидемона.\",\"Умеет: бесплатная Бездна I, два талисмана перед боями 2 и 8, остановка перед Архидемоном, путь богатства и обычный путь.\"],\"en\":[\"First release: a separate add-on for HeroWarsHelper with an ArchRank button for the Archdemon auto-run.\",\"It handles a free Abyss I, two talismans before battles 2 and 8, a stop before the Archdemon, the wealth path and the normal path.\"]}]");
	var isLines = (value) => Array.isArray(value) && value.length > 0 && value.every((line) => typeof line === "string" && line.trim() !== "");
	function isChangeEntry(value) {
		const entry = value;
		return !!entry && typeof entry === "object" && typeof entry.version === "string" && parseVersion(entry.version) !== null && typeof entry.date === "string" && isLines(entry.ru) && isLines(entry.en);
	}
	function bundledChanges() {
		return changelog_default.filter(isChangeEntry);
	}
	function mergeChanges(own, remote) {
		const byVersion = new Map();
		for (const entry of own) byVersion.set(entry.version, entry);
		for (const entry of remote ?? []) if (isChangeEntry(entry)) byVersion.set(entry.version, entry);
		return [...byVersion.values()].sort((a, b) => isNewer(a.version, b.version) ? -1 : isNewer(b.version, a.version) ? 1 : 0);
	}
	function readCache(storage) {
		try {
			const cached = JSON.parse(storage?.getItem(NX_CHANGELOG_STORAGE_KEY) ?? "null");
			return cached && Number.isFinite(cached.exp) ? cached : null;
		} catch {
			return null;
		}
	}
	function writeCache(storage, cache) {
		try {
			storage?.setItem(NX_CHANGELOG_STORAGE_KEY, JSON.stringify(cache));
		} catch (e) {
			console.error(e);
		}
	}
	async function fetchChanges(fetchImpl, url) {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), NX_PRESETS_TIMEOUT_MS);
		try {
			const response = await fetchImpl(url, {
				cache: "no-store",
				signal: controller.signal
			});
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			const data = await response.json();
			const entries = Array.isArray(data) ? data.filter(isChangeEntry) : [];
			if (!entries.length) throw new Error("в журнале нет записей");
			return entries;
		} finally {
			clearTimeout(timer);
		}
	}
	async function loadRemoteChanges(options = {}) {
		const { storage = globalThis.localStorage, clock = Date.now, fetchImpl = globalThis.fetch, urls = NX_CHANGELOG_URLS } = options;
		const now = clock();
		const cached = readCache(storage);
		if (cached && cached.exp > now && cached.exp - now <= Math.max(NX_UPDATE_TTL_MS, NX_UPDATE_RETRY_MS)) return cached.entries;
		for (const url of urls) try {
			const entries = await fetchChanges(fetchImpl, cacheBustedUrl(url, now));
			writeCache(storage, {
				exp: now + NX_UPDATE_TTL_MS,
				entries
			});
			return entries;
		} catch (e) {
			console.log(`Журнал изменений: ${new URL(url).hostname} не ответил`, e);
		}
		writeCache(storage, {
			exp: now + NX_UPDATE_RETRY_MS,
			entries: null
		});
		return null;
	}
	var WIN_ID = "nxChangelogWindow";
	var Z = 10050;
	var STAGE_W = 720;
	var STAGE_H = 760;
	var MIN_STAGE_H = 480;
	var MAX_SCALE = 1;
	var SCREEN_MARGIN = 32;
	var FRAME_X = 7;
	var FRAME_Y = 41;
	var HEADER_W = 360;
	var LIST_X = 33;
	var LIST_TOP = 81;
	var C = {
		title: "#ffcf84",
		version: "#ffcf84",
		date: "#c9a57a",
		text: "#f8e8c1",
		installed: "LimeGreen",
		newer: "#ffa63d"
	};
	var MONTHS_EN = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec"
	];
	function changeDate(date, lang) {
		const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
		if (!m) return date;
		return lang === "ru" ? `${m[3]}.${m[2]}.${m[1]}` : `${MONTHS_EN[Number(m[2]) - 1] ?? m[2]} ${Number(m[3])}, ${m[1]}`;
	}
	function changelogLang() {
		return I18N("NX_LANG") === "ru" ? "ru" : "en";
	}
	function changesHtml(entries, lang, installed) {
		const badge = (text, color) => `<span style="font: 700 12px sans-serif; color: ${color}; border: 1px solid ${color}; border-radius: 4px; padding: 0 5px;">${escapeAttr(text)}</span>`;
		return entries.map((entry) => {
			const mark = entry.version === installed ? badge(I18N("NX_CHANGELOG_INSTALLED"), C.installed) : isNewer(entry.version, installed) ? badge(I18N("NX_CHANGELOG_NEWER"), C.newer) : "";
			const lines = (lang === "ru" ? entry.ru : entry.en).map((line) => `<li style="margin: 3px 0;">${escapeAttr(line)}</li>`).join("");
			return `<div data-version="${escapeAttr(entry.version)}" style="margin: 0 0 14px;"><div style="display: flex; align-items: baseline; gap: 8px; font: 700 16px/20px sans-serif; color: ${C.version};">v${escapeAttr(entry.version)}<span style="font: 600 12px sans-serif; color: ${C.date};">${escapeAttr(changeDate(entry.date, lang))}</span>${mark}</div><ul style="margin: 4px 0 0; padding-left: 20px; font: 14px/1.45 sans-serif; color: ${C.text};">${lines}</ul></div>`;
		}).join("");
	}
	async function changelogWindow(library, installed) {
		const stageH = Math.max(MIN_STAGE_H, Math.min(STAGE_H, window.innerHeight - SCREEN_MARGIN));
		const frameW = 706;
		const frameH = stageH - FRAME_Y - 7;
		const listH = FRAME_Y + frameH - 26 - LIST_TOP;
		const headerX = 360 - HEADER_W / 2;
		const lang = changelogLang();
		const own = bundledChanges();
		let shown = changesHtml(own, lang, installed);
		const win = openGameWindow({
			id: WIN_ID,
			zIndex: Z,
			stageW: STAGE_W,
			stageH,
			maxScale: MAX_SCALE,
			library
		});
		const { piece, label } = win;
		win.render(piece("PopupBG_12_12_12_12", 20, 55, {
			render: {
				width: 680,
				height: frameH - 22
			},
			size: [680, frameH - 22],
			fallback: "background: #190e08; border-radius: 10px;"
		}) + piece("mainframeSep_64_64_2_2", FRAME_X, FRAME_Y, {
			render: {
				width: frameW,
				height: frameH
			},
			size: [frameW, frameH],
			fallback: "border: 3px solid #ce9767; border-radius: 12px;",
			cls: "nxNoHit"
		}) + piece("header_178_178_2", headerX, 14, {
			render: { width: HEADER_W },
			size: [HEADER_W, 56],
			fallback: "background: linear-gradient(180deg, #8a5a2a, #4a2a10); border-radius: 10px;",
			cls: "nxNoHit"
		}) + label(I18N("NX_CHANGELOG_TITLE"), 230, 14, 260, 56, 22, C.title) + piece("closeButton_32", 670, 26, {
			size: [46, 46],
			fallback: "background: #8a1c12; border: 2px solid #ce9767; border-radius: 50%; color: #fff; font: 700 20px/42px sans-serif; text-align: center;",
			inner: "✕",
			attrs: "data-close=\"1\"",
			cls: "nxBox"
		}) + `<div class="nxList" data-slot="list" style="left: ${LIST_X}px; top: ${LIST_TOP}px; width: 654px; height: ${listH}px; padding: 8px 16px 8px 0; user-select: text; mask-image: linear-gradient(to bottom, transparent 0, #000 10px, #000 calc(100% - 10px), transparent 100%);">${shown}</div>`);
		win.paintTexts();
		let closed = false;
		const onKey = (event) => {
			if (event.key !== "Escape") return;
			event.stopPropagation();
			event.preventDefault();
			if (event.type === "keyup") win.close();
		};
		window.addEventListener("keydown", onKey, true);
		window.addEventListener("keyup", onKey, true);
		win.onClose(() => {
			closed = true;
			window.removeEventListener("keydown", onKey, true);
			window.removeEventListener("keyup", onKey, true);
		});
		win.root.addEventListener("click", (event) => {
			if (event.target.closest("[data-close]")) win.close();
		});
		if (!onGamePage()) return;
		const remote = await loadRemoteChanges().catch(() => null);
		if (closed || !remote) return;
		const fresh = changesHtml(mergeChanges(own, remote), lang, installed);
		const list = win.stage.querySelector("[data-slot=\"list\"]");
		if (!list || fresh === shown) return;
		const top = list.scrollTop;
		shown = fresh;
		win.render(fresh, list);
		list.scrollTop = top;
	}
	var changelogDialog = { run: changelogWindow };
	var SETUP_GUI_FILES = [PET_HEAD_FILE, "emblem_icons"];
	var NO_PACE = () => Promise.resolve();
	var RISK_COLORS = {
		noPace: "#ff5b4f",
		sellParts: "#ffa63d"
	};
	var WARNING_TRIANGLE = "<svg width=\"21\" height=\"19\" viewBox=\"0 0 18 16\" aria-hidden=\"true\" style=\"flex: none;\"><path d=\"M9 1.2 L17 15 H1 Z\" fill=\"#ff9f1a\" stroke=\"#5a2a00\" stroke-width=\"1.2\" stroke-linejoin=\"round\"/><path d=\"M9 5.6 V10\" stroke=\"#2a1200\" stroke-width=\"2\" stroke-linecap=\"round\"/><circle cx=\"9\" cy=\"12.5\" r=\"1.1\" fill=\"#2a1200\"/></svg>";
	function riskNoticeHtml(modes) {
		const line = (text, color) => `<div style="display: flex; align-items: center; gap: 7px; color: ${color};">${WARNING_TRIANGLE}<span>${text}</span></div>`;
		return (modes.sellParts ? line(I18N("NX_NOTICE_SELL_PARTS"), RISK_COLORS.sellParts) : "") + (modes.noPace ? line(I18N("NX_NOTICE_NO_PACE"), RISK_COLORS.noPace) : "");
	}
	function section(title, hint) {
		return `<div style="text-align: left; margin: 14px 0 4px; font-size: 19px; color: #ffcf84;">${title}` + (hint ? `<div style="font-size: 13px; color: #d8cbb8; opacity: 0.85;">${hint}</div>` : "") + "</div>";
	}
	function multiplierText(multiplier) {
		return String(Number(multiplier.toFixed(2))).replace(".", I18N("NX_DECIMAL_SEPARATOR"));
	}
	function sacrificeText(raw) {
		return (parseIdList(String(raw ?? "")) ?? []).slice(0, NX_SACRIFICE_CANDIDATES).join(", ");
	}
	function extraFilled(settings) {
		return [
			settings.buyPoint,
			settings.buyCount,
			settings.buyHeroes
		].some((value) => String(value ?? "").trim() !== "");
	}
	function ascendItems(raw) {
		return (parseIdList(String(raw ?? "")) ?? []).slice(0, NX_TEAM_SIZE).map((id) => ({
			id,
			rank: 7
		}));
	}
	function initialChapter(eventId, chapters, available = () => true) {
		const saved = savedEventChapter(eventId);
		const pick = chapters.find((c) => Number(c.id) === saved && available(Number(c.id))) ?? chapters.find((c) => available(Number(c.id))) ?? chapters[0];
		return Number(pick?.id ?? 0);
	}
	function filterAfterEdit(before, buildChapter) {
		if (before === 0) return 0;
		return buildChapter !== null && buildChapter > 0 ? buildChapter : before;
	}
	function savedChoice(eventId, chapterId) {
		const settings = loadChapterSettings(eventId, chapterId);
		return {
			team: settings.team,
			mainPet: settings.mainPet,
			talismans: settings.talismans,
			carry: settings.carry,
			sacrifice: sacrificeText(settings.sacrifice),
			sacrificePoint: settings.sacrificePoint,
			ascend: settings.ascend
		};
	}
	function setupTalismans() {
		return allTalismans().filter((e) => !NX_EXCLUDED_TALISMAN_IDS.includes(Number(e.id)) && emblemDrops(e));
	}
	function rowIconUrl(library, talismanId) {
		return talismanIconUrl(library, talismanId, 30);
	}
	async function heroIconsPaced(ids, pace) {
		const icons = {};
		for (const id of ids) {
			await pace();
			Object.assign(icons, await loadHeroIcons([id]));
		}
		return icons;
	}
	async function prepareSetupWindow(pace, eventId = currentEventId()) {
		const library = await loadGameGui(SETUP_GUI_FILES);
		for (const talisman of setupTalismans()) {
			await pace();
			rowIconUrl(library, Number(talisman.id));
		}
		const saved = savedChoice(eventId, initialChapter(eventId, getArchdemonChaptersOf(eventId).filter((c) => !isPaidChapter(c.id))));
		await squadHtml(saved.team, saved.mainPet, saved.talismans, pace);
		await heroListHtml(parseRankedIdList(saved.carry) ?? [], "nxCarryEdit", "", pace);
		await heroListHtml(parseRankedIdList(saved.sacrifice) ?? [], "nxSacrificeEdit", "", pace);
		if (ascensionEmblemId()) await heroListHtml(ascendItems(saved.ascend), "nxAscendEdit", "", pace);
	}
	function talismanSlotsHtml(library, talismanIds) {
		return talismanIds.map((id) => {
			const url = id ? talismanIconUrl(library, id, 58) : "";
			return url ? `<img src="${url}" alt="" title="${escapeAttr(emblemName(id))}" style="width: 58px; height: 58px; margin: 0 1px; flex: none;">` : `<div title="${escapeAttr(I18N("NX_ANY_TALISMAN"))}" style="width: 40px; height: 40px; margin: 9px 10px; flex: none; border-radius: 50%; box-sizing: border-box; border: 2px dashed rgba(206, 151, 103, 0.45);"></div>`;
		}).join("");
	}
	var VERSION_LABEL_ID = "nxVersionLabel";
	var INFO_ICON = "<svg width=\"18\" height=\"18\" viewBox=\"0 0 20 20\" aria-hidden=\"true\"><defs><radialGradient id=\"nxInfoGold\" cx=\"38%\" cy=\"32%\" r=\"72%\"><stop offset=\"0\" stop-color=\"#fff4c8\"/><stop offset=\"0.55\" stop-color=\"#eab450\"/><stop offset=\"1\" stop-color=\"#8e5a1a\"/></radialGradient></defs><circle cx=\"10\" cy=\"10\" r=\"8.8\" fill=\"url(#nxInfoGold)\" stroke=\"#3a1c06\" stroke-width=\"1.4\"/><circle cx=\"10\" cy=\"10\" r=\"6.9\" fill=\"none\" stroke=\"#fff0c0\" stroke-opacity=\"0.45\" stroke-width=\"0.8\"/><circle cx=\"10\" cy=\"5.9\" r=\"1.45\" fill=\"#3a1c06\"/><rect x=\"8.65\" y=\"8.3\" width=\"2.7\" height=\"6.9\" rx=\"1.1\" fill=\"#3a1c06\"/></svg>";
	function versionLabelHtml(version, update) {
		const current = `<span style="display: flex; align-items: center; gap: 6px;"><span style="opacity: 0.6;">v${escapeAttr(version)}</span><span data-changelog="1" role="button" title="${escapeAttr(I18N("NX_CHANGELOG_HINT"))}" style="display: inline-flex; cursor: pointer; filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.8));">${INFO_ICON}</span></span>`;
		const button = `<a href="${NX_GREASYFORK_URL}" target="_blank" rel="noopener" title="${escapeAttr(I18N("NX_UPDATE_HINT"))}" style="display: inline-flex; padding: 0 1px 3px; border-radius: 4px; text-decoration: none; cursor: pointer; background: hsl(120, 60%, 10%); box-shadow: 0 0 2px 0 hsl(36, 88%, 7%), 0 -1px 2px 0 hsl(36, 88%, 7%), 0 1px 1px 0 hsl(120, 60%, 12%);"><span style="display: flex; align-items: center; justify-content: center; height: 16px; padding: 0 9px; border-radius: 3px; background: hsl(120, 60%, 50%); color: hsl(120, 60%, 90%); font: 700 11px Arial, sans-serif; letter-spacing: 0.3px; text-shadow: 0 1px 0 rgba(0, 0, 0, 0.92);">${escapeAttr(I18N("NX_UPDATE_BUTTON"))}</span></a>`;
		return `<span id="${VERSION_LABEL_ID}" style="display: flex; flex-direction: column; align-items: flex-start; gap: 4px; font-size: 11px; line-height: 14px; white-space: nowrap;">${current}${update ? `<span style="display: flex; align-items: center; gap: 6px;"><span style="color: LimeGreen;">${escapeAttr(I18N("NX_UPDATE_SHORT", { version: update }))}</span>${button}</span>` : ""}</span>`;
	}
	function refreshVersionLabel(version, shown) {
		if (!onGamePage()) return;
		checkForUpdate().then(() => {
			const update = availableUpdate(version);
			const label = document.getElementById(VERSION_LABEL_ID);
			if (update !== shown && label) label.outerHTML = versionLabelHtml(version, update);
		}).catch((e) => console.error(e));
	}
	async function archdemonNewSetup(chapters, buffAmount, relicLevel) {
		ensureFieldStyle();
		const library = await loadGameGui(SETUP_GUI_FILES);
		const eventId = currentEventId();
		const abyssOrder = getArchdemonChapters().map((e) => Number(e.id));
		const chapterAvailable = {};
		const chapterNumbers = {};
		const chapterNeedLevel = {};
		chapters.forEach((chapter) => {
			chapterNeedLevel[chapter.id] = Number(chapter.requirements?.invasionRelic ?? 0);
			chapterAvailable[chapter.id] = buffAmount >= chapterNeedLevel[chapter.id] * 10;
			chapterNumbers[chapter.id] = abyssOrder.indexOf(Number(chapter.id)) + 1;
		});
		let activeChapter = initialChapter(eventId, chapters, (id) => chapterAvailable[id] === true);
		let state = loadChapterSettings(eventId, activeChapter);
		let currentTeam = state.team;
		let currentMainPet = state.mainPet;
		const emblemRolls = emblemPoints(chapters[0]?.id ?? 0);
		const rollBosses = [...emblemRolls.sure, ...emblemRolls.maybe];
		let currentCarry = state.carry;
		let currentSacrifice = sacrificeText(state.sacrifice);
		let currentAscend = state.ascend;
		let currentBuy = state.buyHeroes;
		const ascensionId = ascensionEmblemId();
		const talismanRowsFor = (rollNumber) => setupTalismans().filter((e) => rollNumber === 1 || !e.firstChoiceOnly).map((e) => {
			let description = "";
			try {
				const buff = allAdventureBuffs().find((b) => b.id === e.effectConfig.buffId);
				description = buff ? cheats.translate(`${buff.localeId}_DESC`) : "";
			} catch (err) {
				console.error(err);
			}
			return {
				id: Number(e.id),
				name: emblemName(e.id),
				description,
				icon: rowIconUrl(library, Number(e.id))
			};
		}).sort((a, b) => a.name.localeCompare(b.name));
		const radioRow = (group, value, label, checked, title, disabled = false) => `<div class="PopUp_ContCheckbox"${disabled ? " style=\"opacity: 0.45; pointer-events: none;\"" : ""}><input type="checkbox" class="PopUp_checkbox hwhNewRadio radio_hwhNew_${group}" data-group="${group}" data-value="${escapeAttr(value)}" id="hwhNew_${group}_${escapeAttr(value)}"${checked ? " checked" : ""}${disabled ? " disabled" : ""}><label for="hwhNew_${group}_${escapeAttr(value)}" title="${escapeAttr(title)}">${label}</label></div>`;
		let html = "<div id=\"nxSetupForm\" class=\"PopUp_text\" style=\"text-align: left; width: 680px; max-width: 100%;\">" + autoNoteHtml();
		const columns = (count, rows, fill = "row") => `<div style="display: grid; grid-template-columns: repeat(${count}, minmax(0, 1fr)); column-gap: 18px; align-items: start;` + (fill === "column" ? ` grid-auto-flow: column; grid-template-rows: repeat(${rows}, auto);` : "") + "\">";
		const preselected = chapterAvailable[activeChapter] ? chapters.find((e) => Number(e.id) === activeChapter) : void 0;
		html += section(I18N("NX_BLOCK_CHAPTER"), "");
		chapters.forEach((chapter) => {
			const parts = [];
			if (chapter.isArchdemon) parts.push(I18N("NX_FREE"));
			const multiplier = archdemonDamageMultiplier(Number(chapter.id));
			if (multiplier !== null) parts.push(escapeAttr(I18N("NX_CHAPTER_DAMAGE", { multiplier: multiplierText(multiplier) })));
			if (!chapterAvailable[chapter.id]) parts.push(I18N("NX_RELIC_HAVE_NEED", {
				haveLevel: relicLevel,
				needLevel: chapterNeedLevel[chapter.id]
			}));
			const label = chapterTitle(chapter, chapterNumbers[chapter.id]) + (parts.length ? `&nbsp;&mdash;&nbsp;<span>${parts.join(" · ")}</span>` : "");
			html += radioRow("chapter", chapter.id, label, chapter === preselected, "", !chapterAvailable[chapter.id]);
		});
		const talismansFor = (settings) => rollBosses.map((bossNumber, index) => {
			const saved = Number(settings.talismans[index] ?? 0);
			return saved !== 0 && !talismanRowsFor(index + 1).some((e) => e.id === saved) ? 0 : saved;
		});
		const initialTalismans = talismansFor(state);
		html += "<div id=\"nxSquadBlock\">" + await squadHtml(currentTeam, currentMainPet, initialTalismans) + "</div>";
		html += "<div id=\"nxBuildsRow\" style=\"display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 10px;\">" + editButtonHtml("nxMySaveAs", I18N("NX_MY_SAVE_AS_HINT"), I18N("NX_MY_SAVE_AS"), "blue").replace("margin-left: auto; ", "") + editButtonHtml("nxPresetsOpen", I18N("NX_PRESETS_BUTTON_HINT"), I18N("NX_PRESETS_BUTTON")).replace("margin-left: auto; ", "") + `</div><div id="nxEditRow" style="display: none; align-items: center; flex-wrap: wrap; column-gap: 18px; row-gap: 6px; margin-top: 12px;"><div style="font-size: 19px; color: #ffcf84;">${I18N("NX_MY_EDITING")}</div><label style="display: flex; align-items: center; gap: 8px;">${I18N("NX_MY_FIELD_BUFF")}<input type="text" id="nxEditBuff" class="PopUp_input nxField" style="width: 70px; box-sizing: border-box;"></label><label style="display: flex; align-items: center; gap: 8px;">${I18N("NX_MY_FIELD_DAMAGE")}<input type="text" id="nxEditDamage" class="PopUp_input nxField" style="width: 80px; box-sizing: border-box;"></label></div>`;
		html += columns(rollBosses.length);
		rollBosses.forEach((bossNumber, index) => {
			const rollNumber = index + 1;
			const rows = talismanRowsFor(rollNumber);
			const saved = initialTalismans[index];
			const title = index >= emblemRolls.sure.length ? I18N("NX_BLOCK_TALISMAN_POINT_MAYBE", {
				rollNumber,
				bossNumber
			}) : bossNumber > 0 ? I18N("NX_BLOCK_TALISMAN_POINT", {
				rollNumber,
				bossNumber
			}) : I18N("NX_BLOCK_TALISMAN_ANY_POINT", { rollNumber });
			html += "<div>";
			html += section(title, "");
			const group = `talisman${rollNumber}`;
			const iconSpace = (url) => url ? `<img src="${url}" alt="" style="width: 30px; height: 30px; vertical-align: middle; margin: -8px 5px -8px 0;">` : "<span style=\"display: inline-block; width: 35px;\"></span>";
			html += radioRow(group, 0, iconSpace("") + I18N("NX_ANY_TALISMAN"), saved === 0, "");
			rows.forEach((talisman) => {
				html += radioRow(group, talisman.id, iconSpace(talisman.icon) + talisman.name, talisman.id === saved, talisman.description);
			});
			html += "</div>";
		});
		html += "</div>";
		if (ascensionId) {
			html += "<div id=\"nxAscendRow\">";
			html += section(I18N("NX_BLOCK_ASCEND", { name: escapeAttr(emblemName(ascensionId)) }), I18N("NX_BLOCK_ASCEND_HINT", { cost: ascensionCost() ?? "?" }));
			html += `<div id="nxAscendBlock">${await heroListHtml(ascendItems(currentAscend), "nxAscendEdit", I18N("NX_ASCEND_EDIT_HINT"))}</div>`;
			html += "</div>";
		}
		html += "<div id=\"hwhNewWealthNote\" style=\"text-align: left; margin: 16px 0 0; font-size: 14px; color: #ffcf84;\">" + I18N("NX_WEALTH_ONLY_NOTE") + "</div>";
		html += `<div id="hwhNewDefaultBlock" class="PopUp_ContCheckbox" style="margin-top: 12px;"><input type="checkbox" class="PopUp_checkbox" id="hwhNewStopIncompleteInput"${state.stopIfIncomplete ? " checked" : ""}><label for="hwhNewStopIncompleteInput" title="${escapeAttr(I18N("NX_BLOCK_STOP_INCOMPLETE_HINT"))}">${I18N("NX_BLOCK_STOP_INCOMPLETE")}</label></div>`;
		html += "<div id=\"hwhNewWealthBlock\">";
		html += section(I18N("NX_BLOCK_CARRY"), I18N("NX_BLOCK_CARRY_HINT"));
		html += `<div id="nxCarryBlock">${await heroListHtml(parseRankedIdList(currentCarry) ?? [], "nxCarryEdit", I18N("NX_LIST_EDIT_HINT"))}</div>`;
		html += `<div id="nxCarryAutoNote" style="margin-top: 4px; font-size: 13px; color: #ffcf84;${String(currentCarry).trim() ? " display: none;" : ""}" title="${escapeAttr(I18N("NX_BLOCK_CARRY_HINT"))}">${I18N("NX_CARRY_AUTO_NOTE")}</div>`;
		const carryWarning = carryPointOneWarning({
			chapterId: activeChapter,
			carryHeroes: (parseRankedIdList(currentCarry) ?? []).map((e) => e.id)
		});
		html += `<div id="nxCarryWarn" style="margin-top: 4px; font-size: 13px; color: #ffb347;${carryWarning ? "" : " display: none;"}">${carryWarning ?? ""}</div>`;
		html += `<div class="PopUp_ContCheckbox" style="margin-top: 6px;"><input type="checkbox" class="PopUp_checkbox" id="nxCarryAnyPrice"${state.carryAnyPrice ? " checked" : ""}><label for="nxCarryAnyPrice" title="${escapeAttr(I18N("NX_CARRY_ANY_PRICE_HINT"))}">${I18N("NX_CARRY_ANY_PRICE")}</label></div>`;
		html += section(I18N("NX_BLOCK_START_REFRESH"), I18N("NX_BLOCK_START_REFRESH_HINT"));
		html += `<input type="text" id="hwhNewStartRefreshInput" class="PopUp_input nxField" style="width: 100%; box-sizing: border-box;" title="${escapeAttr(I18N("NX_BLOCK_START_REFRESH_HINT"))}" placeholder="0" value="${escapeAttr(state.startRefreshes)}">`;
		html += `<div class="PopUp_ContCheckbox" style="margin-top: 12px;"><input type="checkbox" class="PopUp_checkbox" id="nxNoSacrifice"${state.noSacrifice ? " checked" : ""}><label for="nxNoSacrifice" title="${escapeAttr(I18N("NX_NO_SACRIFICE_HINT"))}">${I18N("NX_NO_SACRIFICE")}</label></div>`;
		html += "<div id=\"nxSacrificeRows\">";
		html += section(I18N("NX_BLOCK_SACRIFICE"), I18N("NX_BLOCK_SACRIFICE_HINT"));
		html += `<div id="nxSacrificeBlock">${await heroListHtml(parseRankedIdList(currentSacrifice) ?? [], "nxSacrificeEdit", I18N("NX_SACRIFICE_EDIT_HINT"))}</div>`;
		html += "<div id=\"nxSacrificeRefreshRow\">";
		html += section(I18N("NX_BLOCK_SACRIFICE_REFRESH"), I18N("NX_BLOCK_SACRIFICE_REFRESH_HINT"));
		html += `<input type="text" id="hwhNewSacrificeRefreshInput" class="PopUp_input nxField" style="width: 100%; box-sizing: border-box;" title="${escapeAttr(I18N("NX_BLOCK_SACRIFICE_REFRESH_HINT"))}" placeholder="0" value="${escapeAttr(state.sacrificeRefreshes)}">`;
		html += "</div>";
		const sacrificePointHtml = (chapterId, wanted) => {
			const choices = sacrificePointChoices(chapterId);
			const checked = nearestSacrificePoint(wanted, choices);
			return "<div style=\"display: flex; flex-wrap: wrap; column-gap: 18px;\">" + choices.map((point) => radioRow("sacrificePoint", point, String(point), point === checked, I18N("NX_SACRIFICE_POINT_TITLE", { point }))).join("") + "</div>";
		};
		html += section(I18N("NX_BLOCK_SACRIFICE_POINT"), I18N("NX_BLOCK_SACRIFICE_POINT_HINT"));
		html += `<div id="nxSacrificePointBlock">${sacrificePointHtml(activeChapter, state.sacrificePoint)}</div>`;
		html += "</div>";
		const extraOpen = extraFilled(state);
		html += `<div id="nxExtraToggle" role="button" style="margin: 14px 0 4px; font-size: 19px; color: #ffcf84; cursor: pointer; user-select: none;"><span id="nxExtraArrow" style="display: inline-block; width: 16px; transition: transform 0.1s;${extraOpen ? " transform: rotate(90deg);" : ""}">›</span>${I18N("NX_EXTRA_STRATEGY")}</div><div id="nxExtraBlock" style="${extraOpen ? "" : "display: none;"}">` + section(I18N("NX_MY_FIELD_BUY"), "") + `<div style="display: flex; align-items: center; gap: 10px;"><span>${I18N("NX_MY_BUY_POINT")}</span><input type="text" id="nxBuyPoint" class="PopUp_input nxField" style="width: 60px; box-sizing: border-box;" value="${escapeAttr(state.buyPoint)}"><span>${I18N("NX_MY_BUY_COUNT")}</span><input type="text" id="nxBuyCount" class="PopUp_input nxField" style="width: 60px; box-sizing: border-box;" value="${escapeAttr(state.buyCount)}"></div>` + section(I18N("NX_MY_BUY_WHO"), "") + `<div id="nxBuyBlock">${await heroListHtml(parseRankedIdList(currentBuy) ?? [], "nxBuyEdit", I18N("NX_LIST_EDIT_HINT"))}</div><div id="nxBuyAnyNote" style="margin-top: 4px; font-size: 13px; color: #ffcf84;${String(currentBuy).trim() ? " display: none;" : ""}">${I18N("NX_MY_BUY_ANY")}</div><div style="margin-top: 4px; font-size: 13px; color: #c9b89c;">${I18N("NX_MY_BUY_HINT")}</div></div>`;
		html += section(I18N("NX_BLOCK_MIN_COINS", { coin: stallCoinName() }), I18N("NX_BLOCK_MIN_COINS_HINT"));
		html += `<div style="display: flex; align-items: center; gap: 12px;"><input type="text" id="hwhNewMinCoinsInput" class="PopUp_input nxField" style="flex: 1; min-width: 0; box-sizing: border-box;" title="${escapeAttr(I18N("NX_BLOCK_MIN_COINS_HINT"))}" placeholder="${escapeAttr(I18N("NX_MIN_COINS_PLACEHOLDER"))}" value="${escapeAttr(state.minCoins)}"><span id="nxMinCoinsBonus" style="flex: none; font-size: 14px; color: #ffcf84;">${minCoinsBonusText(state.minCoins)}</span></div>`;
		html += `<div id="nxReserve" title="${escapeAttr(I18N("NX_MY_RESERVE_HINT"))}" style="margin-top: 4px; font-size: 14px; cursor: help;"></div>`;
		html += `<div class="PopUp_ContCheckbox" style="margin-top: 12px;"><input type="checkbox" class="PopUp_checkbox" id="nxManualKeepCoins"${state.manualKeepExtraCoins ? " checked" : ""}><label for="nxManualKeepCoins" title="${escapeAttr(I18N("NX_MANUAL_KEEP_COINS_HINT"))}">${I18N("NX_PRESETS_KEEP_COINS")}</label></div>`;
		html += `<div class="PopUp_ContCheckbox" style="margin-top: 6px;"><input type="checkbox" class="PopUp_checkbox" id="hwhNewRandomAnyInput"${state.buyAnyRandomLots ? " checked" : ""}><label for="hwhNewRandomAnyInput" title="${escapeAttr(I18N("NX_BLOCK_RANDOM_ANY_HINT", { price: randomLotResale() }))}">${I18N("NX_BLOCK_RANDOM_ANY")}</label></div>`;
		html += `<div class="PopUp_ContCheckbox" style="margin-top: 6px;"><input type="checkbox" class="PopUp_checkbox" id="hwhNewPauseInput"${state.pauseAfterBoss ? " checked" : ""}><label for="hwhNewPauseInput" title="${escapeAttr(I18N("NX_BLOCK_PAUSE_HINT"))}">${I18N("NX_BLOCK_PAUSE")}</label></div>`;
		html += "</div>";
		const risk = loadRiskModes();
		const riskRow = (id, checked, text, hint, color) => `<div class="PopUp_ContCheckbox" style="margin-top: 6px;"><input type="checkbox" class="PopUp_checkbox" id="${id}"${checked ? " checked" : ""}><label for="${id}" title="${escapeAttr(hint)}"${checked ? ` style="color: ${color};"` : ""}>${text}</label></div>`;
		html += section(I18N("NX_BLOCK_RISK"), I18N("NX_BLOCK_RISK_HINT"));
		html += riskRow("nxSellParts", risk.sellParts, I18N("NX_SELL_PARTS"), I18N("NX_SELL_PARTS_HINT"), RISK_COLORS.sellParts);
		html += riskRow("nxNoPace", risk.noPace, I18N("NX_NO_PACE"), I18N("NX_NO_PACE_HINT"), RISK_COLORS.noPace);
		html += "<div id=\"hwhNewError\" style=\"color: #ff6b6b; text-align: left; margin: 12px 0 16px; min-height: 1px;\"></div>";
		html += "</div>";
		let root;
		const readRadio = (group) => {
			const checked = root.querySelector(`input[data-group="${group}"]:checked`);
			return checked ? checked.dataset.value : null;
		};
		const syncWealthBlock = () => {
			const block = root.querySelector("#hwhNewWealthBlock");
			if (!block) return;
			const wealth = Number(readRadio("talisman1")) === NX_WEALTH_TALISMAN_ID;
			block.style.display = wealth ? "" : "none";
			const note = root.querySelector("#hwhNewWealthNote");
			if (note) note.style.display = wealth ? "none" : "";
			const defaultBlock = root.querySelector("#hwhNewDefaultBlock");
			if (defaultBlock) defaultBlock.style.display = wealth ? "none" : "";
		};
		const syncAscendRow = () => {
			const row = root.querySelector("#nxAscendRow");
			if (!row) return;
			const chosen = rollBosses.some((bossNumber, index) => Number(readRadio(`talisman${index + 1}`)) === ascensionId);
			row.style.display = chosen ? "" : "none";
		};
		const repaintTalismans = () => {
			const chosen = {};
			root.querySelectorAll("input.hwhNewRadio[data-group^=\"talisman\"]:checked").forEach((cb) => {
				chosen[cb.dataset.group] = Number(cb.dataset.value);
			});
			root.querySelectorAll("input.hwhNewRadio[data-group^=\"talisman\"]").forEach((cb) => {
				const value = Number(cb.dataset.value);
				const takenNextDoor = value !== 0 && Object.entries(chosen).some(([group, id]) => group !== cb.dataset.group && id === value);
				const label = cb.nextElementSibling;
				if (label) label.style.opacity = takenNextDoor && !cb.checked ? "0.35" : "";
			});
		};
		const showError = (text) => {
			const box = root.querySelector("#hwhNewError");
			if (box) box.innerHTML = text;
		};
		const validate = (forBuild = false, loose = false) => {
			const chapterValue = readRadio("chapter");
			if (chapterValue === null) return {
				kind: "error",
				error: I18N("NX_ERR_NO_CHAPTER")
			};
			if (!forBuild && !chapterAvailable[Number(chapterValue)]) return {
				kind: "error",
				error: I18N("NX_NEED_RELIC", {
					relicName: getAbyssRelicName(),
					needLevel: chapterNeedLevel[Number(chapterValue)] ?? 0,
					haveLevel: relicLevel
				})
			};
			const teamRaw = currentTeam;
			if (!String(teamRaw).trim()) return {
				kind: "error",
				error: I18N("NX_ERR_SQUAD_EMPTY")
			};
			const parsed = parseArchdemonNewTeam(teamRaw);
			if (parsed.kind === "error") return {
				kind: "error",
				error: parsed.error
			};
			const mainPetValue = currentMainPet || 0;
			const talismanIds = [];
			for (let rollNumber = 1; rollNumber <= rollBosses.length; rollNumber++) {
				const value = readRadio(`talisman${rollNumber}`);
				if (value === null) return {
					kind: "error",
					error: I18N("NX_ERR_TALISMAN")
				};
				talismanIds.push(Number(value));
			}
			const picked = talismanIds.filter((e) => e !== 0);
			if (new Set(picked).size !== picked.length) return {
				kind: "error",
				error: I18N("NX_ERR_TALISMAN_DUP")
			};
			const talismanId = talismanIds[0];
			const minCoinsRaw = root.querySelector("#hwhNewMinCoinsInput").value;
			const carryRaw = currentCarry;
			const sacrificeRaw = currentSacrifice;
			const startRefreshesRaw = root.querySelector("#hwhNewStartRefreshInput").value;
			let minCoins = null;
			let carryHeroes = [];
			let sacrificeHeroes = [];
			let carryTargets = {};
			let sacrificeRefreshes = 0;
			const sacrificeRefreshesRaw = root.querySelector("#hwhNewSacrificeRefreshInput")?.value ?? "";
			const carryExtraHeroes = [];
			let startRefreshes = 0;
			const carryAnyPrice = root.querySelector("#nxCarryAnyPrice")?.checked === true;
			const noSacrifice = root.querySelector("#nxNoSacrifice")?.checked === true;
			const buyPointRaw = root.querySelector("#nxBuyPoint")?.value ?? "";
			const buyCountRaw = root.querySelector("#nxBuyCount")?.value ?? "";
			const buyHeroesRaw = currentBuy;
			let buyBeforePoint = 0;
			let buyBeforeCount = 0;
			let buyBeforeHeroes = [];
			let buyBeforeRanks = {};
			if (talismanId === NX_WEALTH_TALISMAN_ID) {
				const parsedMinCoins = parseMinCoins(minCoinsRaw);
				if (!parsedMinCoins && !loose) return {
					kind: "error",
					error: I18N("NX_ERR_MIN_COINS")
				};
				minCoins = parsedMinCoins?.value ?? null;
				const carryList = String(carryRaw).trim() ? parseRankedIdList(carryRaw) : [];
				if (!carryList || carryList.length > NX_TEAM_SIZE) return {
					kind: "error",
					error: I18N("NX_ERR_CARRY")
				};
				carryHeroes = carryList.map((e) => e.id);
				carryTargets = Object.fromEntries(carryList.map((e) => [e.id, e.rank]));
				sacrificeHeroes = noSacrifice || !String(sacrificeRaw).trim() ? [] : parseIdList(sacrificeRaw);
				if (!sacrificeHeroes || sacrificeHeroes.length > NX_SACRIFICE_CANDIDATES) return {
					kind: "error",
					error: I18N("NX_ERR_SACRIFICE", { max: NX_SACRIFICE_CANDIDATES })
				};
				if (!noSacrifice && !sacrificeHeroes.some((id) => carryHeroes.includes(id)) && String(sacrificeRefreshesRaw).trim() !== "") {
					const parsedRefreshes = Number(String(sacrificeRefreshesRaw).trim());
					if (!Number.isInteger(parsedRefreshes) || parsedRefreshes < 0 || parsedRefreshes > NX_SACRIFICE_MAX_REFRESHES) return {
						kind: "error",
						error: I18N("NX_ERR_SACRIFICE_REFRESH", { max: NX_SACRIFICE_MAX_REFRESHES })
					};
					sacrificeRefreshes = parsedRefreshes;
				}
				if (String(startRefreshesRaw).trim() !== "") {
					const parsed = Number(String(startRefreshesRaw).trim());
					if (!Number.isInteger(parsed) || parsed < 0 || parsed > NX_POINT1_MAX_REFRESHES) return {
						kind: "error",
						error: I18N("NX_ERR_START_REFRESH", { max: NX_POINT1_MAX_REFRESHES })
					};
					startRefreshes = parsed;
				}
				const buyList = String(buyHeroesRaw).trim() ? parseRankedIdList(buyHeroesRaw) : [];
				const point = intField(buyPointRaw, 0);
				const count = intField(buyCountRaw, 0);
				if (!loose && (!buyList || Number.isNaN(point) || Number.isNaN(count) || point || count || buyList.length)) {
					const points = chapterPoints(Number(chapterValue))?.length ?? NX_MAX_SACRIFICE_POINT;
					if (!buyList || !(point >= 1 && point <= points) || !(count >= 1 && count <= NX_TEAM_SIZE)) return {
						kind: "error",
						error: I18N("NX_MY_ERR_BUY", { max: points })
					};
					const sacrifice = noSacrifice ? 0 : (sacrificeHeroes ?? []).length;
					if (count > NX_TEAM_SIZE - sacrifice) return {
						kind: "error",
						error: I18N("NX_ERR_BUY_SLOTS", {
							max: Math.max(0, NX_TEAM_SIZE - sacrifice),
							sacrifice
						})
					};
					if (buyList.length > count) return {
						kind: "error",
						error: I18N("NX_MY_ERR_BUY_WHO")
					};
					buyBeforePoint = point;
					buyBeforeCount = count;
					buyBeforeHeroes = buyList.map((e) => e.id);
					buyBeforeRanks = Object.fromEntries(buyList.filter((e) => e.rank > 1).map((e) => [e.id, e.rank]));
				}
			}
			const pauseAfterBoss = root.querySelector("#hwhNewPauseInput")?.checked === true;
			const buyAnyRandomLots = root.querySelector("#hwhNewRandomAnyInput")?.checked === true;
			const stopIfIncompleteRaw = root.querySelector("#hwhNewStopIncompleteInput")?.checked === true;
			const keepExtraCoins = root.querySelector("#nxManualKeepCoins")?.checked !== false;
			const mainPet = Number(mainPetValue);
			const chapterId = Number(chapterValue);
			const ascendHeroes = ascensionId && talismanIds.includes(ascensionId) ? ascendItems(currentAscend).map((e) => e.id) : [];
			return {
				kind: "setup",
				value: {
					chapterId,
					chapterNumber: chapterNumbers[chapterId] ?? 0,
					heroes: parsed.heroes,
					targets: parsed.targets,
					favor: parsed.favor,
					favorPets: parsed.favorPets,
					mainPet,
					petsToCollect: [...new Set([...parsed.favorPets, mainPet].filter(Boolean))],
					talismanId,
					talismanIds,
					minCoins,
					keepExtraCoins,
					carryHeroes,
					carryTargets,
					carryExtraHeroes,
					carryAnyPrice: talismanId === NX_WEALTH_TALISMAN_ID && carryAnyPrice,
					autoStart: talismanId === NX_WEALTH_TALISMAN_ID && carryHeroes.length === 0,
					noSacrifice: talismanId === NX_WEALTH_TALISMAN_ID && noSacrifice,
					startRefreshes,
					sacrificeHeroes,
					sacrificeRefreshes,
					pauseAfterBoss,
					buyAnyRandomLots,
					stopIfIncomplete: talismanId !== NX_WEALTH_TALISMAN_ID && stopIfIncompleteRaw,
					stopIfIncompleteRaw,
					sacrificePoint: Number(readRadio("sacrificePoint") ?? state.sacrificePoint),
					ascendHeroes,
					buyBeforePoint,
					buyBeforeCount,
					buyBeforeHeroes,
					buyBeforeRanks,
					teamRaw: String(teamRaw).trim(),
					minCoinsRaw: String(minCoinsRaw).replace(/\s+/g, ""),
					carryRaw: String(carryRaw).trim(),
					startRefreshesRaw: String(startRefreshesRaw).trim(),
					sacrificeRaw: String(sacrificeRaw).trim(),
					sacrificeRefreshesRaw: String(sacrificeRefreshesRaw).trim(),
					buyPointRaw: String(buyPointRaw).trim(),
					buyCountRaw: String(buyCountRaw).trim(),
					buyHeroesRaw: String(buyHeroesRaw).trim()
				}
			};
		};
		const dialogOptions = {
			library,
			title: I18N("NX_SETUP_TITLE"),
			hint: I18N("NX_SETUP_HINT"),
			startText: I18N("NX_START"),
			cancelText: I18N("NX_CLOSE")
		};
		return await setupDialog.run(dialogOptions, (host, answer) => {
			root = host.root;
			let answered = false;
			const complete = (value) => {
				if (answered) return;
				answered = true;
				answer(value);
			};
			root.insertAdjacentHTML("beforeend", html);
			const version = GM_info.script.version;
			const update = availableUpdate(version);
			host.version.innerHTML = versionLabelHtml(version, update);
			host.version.addEventListener("click", (event) => {
				if (!event.target?.closest?.("[data-changelog]")) return;
				changelogDialog.run(library, version).catch((e) => console.error(e));
			});
			host.auto.innerHTML = autoButtonHtml(findAutoScript() !== null);
			wireAutoButton();
			refreshVersionLabel(version, update);
			const renderSacrificePoints = () => {
				const block = root.querySelector("#nxSacrificePointBlock");
				if (!block) return;
				block.innerHTML = sacrificePointHtml(activeChapter, state.sacrificePoint);
				bindRadios(block);
			};
			function onRadioChange() {
				if (!this.checked) {
					this.checked = true;
					return;
				}
				root.querySelectorAll(`input.hwhNewRadio[data-group="${this.dataset.group}"]`).forEach((other) => {
					if (other !== this) other.checked = false;
				});
				if (this.dataset.group === "chapter") {
					switchChapter(Number(this.dataset.value));
					return;
				}
				if (this.dataset.group.startsWith("talisman")) {
					const value = Number(this.dataset.value);
					if (value !== 0) root.querySelectorAll("input.hwhNewRadio[data-group^=\"talisman\"]:checked").forEach((other) => {
						if (other === this || Number(other.dataset.value) !== value) return;
						other.checked = false;
						const any = root.querySelector(`input.hwhNewRadio[data-group="${other.dataset.group}"][data-value="0"]`);
						if (any) any.checked = true;
					});
					syncWealthBlock();
					syncAscendRow();
					repaintTalismans();
					refreshTalismanSlots();
				}
				persist();
			}
			function bindRadios(scope) {
				scope.querySelectorAll("input.hwhNewRadio").forEach((checkbox) => checkbox.addEventListener("change", onRadioChange));
			}
			bindRadios(root);
			syncWealthBlock();
			syncAscendRow();
			repaintTalismans();
			root.querySelector("#hwhNewMinCoinsInput")?.addEventListener("input", function() {
				const bonus = root.querySelector("#nxMinCoinsBonus");
				if (bonus) bonus.innerHTML = minCoinsBonusText(this.value);
			});
			for (const id of [
				"#hwhNewMinCoinsInput",
				"#hwhNewStartRefreshInput",
				"#hwhNewSacrificeRefreshInput",
				"#nxBuyPoint",
				"#nxBuyCount"
			]) root.querySelector(id)?.addEventListener("input", () => persist());
			for (const id of [
				"#hwhNewPauseInput",
				"#hwhNewRandomAnyInput",
				"#hwhNewStopIncompleteInput",
				"#nxManualKeepCoins",
				"#nxCarryAnyPrice"
			]) root.querySelector(id)?.addEventListener("change", () => persist());
			const syncSacrificeRows = () => {
				const rows = root.querySelector("#nxSacrificeRows");
				if (rows) rows.style.display = root.querySelector("#nxNoSacrifice")?.checked ? "none" : "";
			};
			syncSacrificeRows();
			root.querySelector("#nxNoSacrifice")?.addEventListener("change", () => {
				syncSacrificeRows();
				showError("");
				persist();
			});
			let riskModes = loadRiskModes();
			const showRiskNotice = () => host.setNotice?.(riskNoticeHtml(riskModes));
			const wireRisk = (id, mode, ask, color) => {
				const input = root.querySelector(`#${id}`);
				if (!input) return;
				input.addEventListener("change", handleAsync(async () => {
					if (input.checked) {
						input.checked = false;
						if (!await confirmDialog.run({
							library,
							title: ask.title,
							text: ask.text,
							okText: I18N("NX_RISK_ENABLE"),
							cancelText: I18N("NX_CANCEL")
						})) return;
						input.checked = true;
					}
					riskModes = {
						...riskModes,
						[mode]: input.checked
					};
					saveRiskModes(riskModes);
					const label = input.nextElementSibling;
					if (label) label.style.color = input.checked ? color : "";
					showRiskNotice();
				}));
			};
			wireRisk("nxSellParts", "sellParts", {
				title: I18N("NX_SELL_PARTS_TITLE"),
				text: I18N("NX_SELL_PARTS_WARNING")
			}, RISK_COLORS.sellParts);
			wireRisk("nxNoPace", "noPace", {
				title: I18N("NX_NO_PACE_TITLE"),
				text: I18N("NX_NO_PACE_WARNING")
			}, RISK_COLORS.noPace);
			showRiskNotice();
			refreshReserve();
			const onStart = () => {
				if (editing) {
					saveEdit();
					return;
				}
				const result = validate();
				if (result.kind === "error") {
					showError(result.error);
					return;
				}
				const value = result.value;
				state = {
					team: value.teamRaw,
					mainPet: value.mainPet,
					talismans: [...value.talismanIds],
					minCoins: value.minCoinsRaw,
					carry: value.carryRaw,
					sacrifice: value.sacrificeRaw,
					startRefreshes: value.startRefreshesRaw,
					sacrificeRefreshes: value.sacrificeRefreshesRaw,
					sacrificePoint: value.sacrificePoint,
					pauseAfterBoss: value.pauseAfterBoss,
					buyAnyRandomLots: value.buyAnyRandomLots,
					stopIfIncomplete: value.stopIfIncompleteRaw,
					keepExtraCoins: loadChapterSettings(eventId, value.chapterId).keepExtraCoins,
					manualKeepExtraCoins: value.keepExtraCoins !== false,
					ascend: currentAscend,
					carryAnyPrice: isChecked("#nxCarryAnyPrice"),
					noSacrifice: isChecked("#nxNoSacrifice"),
					buyPoint: value.buyPointRaw,
					buyCount: value.buyCountRaw,
					buyHeroes: value.buyHeroesRaw
				};
				saveChapterSettings(eventId, value.chapterId, state);
				saveEventChapter(eventId, value.chapterId);
				complete(value);
			};
			function readTalismanIds() {
				return rollBosses.map((bossNumber, index) => Number(readRadio(`talisman${index + 1}`) ?? 0));
			}
			function refreshTalismanSlots() {
				const box = root.querySelector("#nxTalismanSlots");
				if (box) box.innerHTML = talismanSlotsHtml(library, readTalismanIds());
			}
			const setStartEnabled = (enabled) => host.setStartEnabled(enabled, enabled ? "" : I18N("NX_SQUAD_REQUIRED"));
			setStartEnabled(isSquadReady(currentTeam));
			function refreshReserve() {
				const box = root.querySelector("#nxReserve");
				if (!box) return;
				const result = validate(true, true);
				const chapter = result.kind === "setup" ? chapterNumbers[result.value.chapterId] ?? 0 : 0;
				if (result.kind === "error" || result.value.talismanId !== NX_WEALTH_TALISMAN_ID || !(chapter >= 1 && chapter <= NX_MY_BUILD_MAX_CHAPTER)) {
					box.innerHTML = "";
					return;
				}
				const value = result.value;
				box.innerHTML = reserveText(buildRowFromForm(value, {
					chapter,
					buff: 0,
					coins: Number(value.minCoins ?? 0),
					damage: 0,
					buyBefore: null
				}));
			}
			root.addEventListener("input", () => refreshReserve());
			root.addEventListener("change", () => refreshReserve());
			const bindSquadEdit = () => {
				root.querySelector("#nxSquadEdit")?.addEventListener("click", handleAsync(async () => {
					const picked = await openSquadPicker(currentTeam, currentMainPet);
					if (!picked) return;
					currentTeam = picked.teamRaw;
					currentMainPet = picked.mainPet;
					persist();
					const block = root.querySelector("#nxSquadBlock");
					if (block) block.innerHTML = await squadHtml(currentTeam, currentMainPet, readTalismanIds());
					bindSquadEdit();
					setStartEnabled(isSquadReady(currentTeam));
					refreshReserve();
					showError("");
				}));
			};
			bindSquadEdit();
			const syncCarryNote = () => {
				const note = root.querySelector("#nxCarryAutoNote");
				if (note) note.style.display = String(currentCarry).trim() ? "none" : "";
				const warn = root.querySelector("#nxCarryWarn");
				if (warn) {
					const text = carryPointOneWarning({
						chapterId: activeChapter,
						carryHeroes: (parseRankedIdList(currentCarry) ?? []).map((e) => e.id)
					});
					warn.textContent = text ?? "";
					warn.style.display = text ? "" : "none";
				}
			};
			const syncSacrificeRefreshRow = () => {
				const row = root.querySelector("#nxSacrificeRefreshRow");
				if (!row) return;
				const sacrifice = parseIdList(currentSacrifice) ?? [];
				const carry = (parseRankedIdList(currentCarry) ?? []).map((e) => e.id);
				row.style.display = sacrifice.length > 0 && !sacrifice.some((id) => carry.includes(id)) ? "" : "none";
			};
			syncSacrificeRefreshRow();
			const bindListEdit = (buttonId, pickerId, blockId, title, getRaw, setRaw, max, hint, withRanks, toItems = (raw) => parseRankedIdList(raw) ?? []) => {
				root.querySelector(`#${buttonId}`)?.addEventListener("click", handleAsync(async () => {
					const limit = typeof max === "function" ? max() : max;
					if (limit < 1) {
						showError(I18N("NX_ERR_BUY_NO_SLOTS"));
						return;
					}
					const picked = await openHeroListPicker(parseRankedIdList(getRaw()) ?? [], title, limit, withRanks, pickerId);
					if (!picked) return;
					setRaw(picked.heroIds.map((id) => withRanks ? `${id}/${picked.ranks[id]}` : id).join(", "));
					persist();
					const block = root.querySelector(`#${blockId}`);
					if (block) block.innerHTML = await heroListHtml(toItems(getRaw()), buttonId, hint);
					bindListEdit(buttonId, pickerId, blockId, title, getRaw, setRaw, max, hint, withRanks, toItems);
					syncSacrificeRefreshRow();
					syncCarryNote();
					syncBuyNote();
					refreshReserve();
					showError("");
				}));
			};
			const bindCarryEdit = () => bindListEdit("nxCarryEdit", "nxCarryPicker", "nxCarryBlock", I18N("NX_PICK_CARRY_TITLE"), () => currentCarry, (v) => currentCarry = v, NX_TEAM_SIZE, I18N("NX_LIST_EDIT_HINT"), true);
			const bindSacrificeEdit = () => bindListEdit("nxSacrificeEdit", "nxSacrificePicker", "nxSacrificeBlock", I18N("NX_PICK_SACRIFICE_TITLE"), () => currentSacrifice, (v) => currentSacrifice = v, NX_SACRIFICE_CANDIDATES, I18N("NX_SACRIFICE_EDIT_HINT"), false);
			const bindAscendEdit = () => bindListEdit("nxAscendEdit", "nxAscendPicker", "nxAscendBlock", I18N("NX_PICK_ASCEND_TITLE"), () => currentAscend, (v) => currentAscend = v, NX_TEAM_SIZE, I18N("NX_ASCEND_EDIT_HINT"), false, ascendItems);
			const buyLimit = () => {
				const free = NX_TEAM_SIZE - (isChecked("#nxNoSacrifice") ? 0 : (parseIdList(currentSacrifice) ?? []).length);
				const count = intField(inputValue("#nxBuyCount"), 0);
				return count > 0 ? Math.min(count, free) : free;
			};
			const bindBuyEdit = () => bindListEdit("nxBuyEdit", "nxBuyPicker", "nxBuyBlock", I18N("NX_MY_BUY_WHO"), () => currentBuy, (v) => currentBuy = v, buyLimit, I18N("NX_LIST_EDIT_HINT"), true);
			function syncBuyNote() {
				const note = root.querySelector("#nxBuyAnyNote");
				if (note) note.style.display = String(currentBuy).trim() ? "none" : "";
			}
			bindCarryEdit();
			bindSacrificeEdit();
			bindAscendEdit();
			bindBuyEdit();
			const showExtra = (open) => {
				const block = root.querySelector("#nxExtraBlock");
				const arrow = root.querySelector("#nxExtraArrow");
				if (block) block.style.display = open ? "" : "none";
				if (arrow) arrow.style.transform = open ? "rotate(90deg)" : "";
			};
			function syncExtra(settings) {
				showExtra(extraFilled(settings));
			}
			root.querySelector("#nxExtraToggle")?.addEventListener("click", () => {
				showExtra(root.querySelector("#nxExtraBlock")?.style.display === "none");
			});
			const inputValue = (selector) => root.querySelector(selector)?.value ?? "";
			const isChecked = (selector) => root.querySelector(selector)?.checked === true;
			const setValue = (selector, value) => {
				const input = root.querySelector(selector);
				if (input) input.value = value;
			};
			const setChecked = (selector, checked) => {
				const input = root.querySelector(selector);
				if (input) input.checked = checked;
			};
			const checkRadio = (group, value) => {
				root.querySelectorAll(`input.hwhNewRadio[data-group="${group}"]`).forEach((input) => {
					input.checked = Number(input.dataset.value) === value;
				});
			};
			const readState = () => ({
				team: currentTeam,
				mainPet: currentMainPet,
				talismans: readTalismanIds(),
				minCoins: inputValue("#hwhNewMinCoinsInput"),
				carry: currentCarry,
				sacrifice: currentSacrifice,
				startRefreshes: inputValue("#hwhNewStartRefreshInput"),
				sacrificeRefreshes: inputValue("#hwhNewSacrificeRefreshInput"),
				sacrificePoint: Number(readRadio("sacrificePoint") ?? state.sacrificePoint),
				pauseAfterBoss: isChecked("#hwhNewPauseInput"),
				buyAnyRandomLots: isChecked("#hwhNewRandomAnyInput"),
				stopIfIncomplete: isChecked("#hwhNewStopIncompleteInput"),
				keepExtraCoins: loadChapterSettings(eventId, activeChapter).keepExtraCoins,
				manualKeepExtraCoins: isChecked("#nxManualKeepCoins"),
				ascend: currentAscend,
				carryAnyPrice: isChecked("#nxCarryAnyPrice"),
				noSacrifice: isChecked("#nxNoSacrifice"),
				buyPoint: inputValue("#nxBuyPoint"),
				buyCount: inputValue("#nxBuyCount"),
				buyHeroes: currentBuy
			});
			function persist() {
				state = readState();
				if (editing) return;
				saveChapterSettings(eventId, activeChapter, state);
			}
			const applyState = async (next, current) => {
				state = next;
				currentTeam = next.team;
				currentMainPet = next.mainPet;
				currentCarry = next.carry;
				currentSacrifice = sacrificeText(next.sacrifice);
				currentAscend = next.ascend;
				currentBuy = next.buyHeroes;
				talismansFor(next).forEach((id, index) => checkRadio(`talisman${index + 1}`, id));
				setValue("#hwhNewMinCoinsInput", next.minCoins);
				const bonus = root.querySelector("#nxMinCoinsBonus");
				if (bonus) bonus.innerHTML = minCoinsBonusText(next.minCoins);
				setValue("#hwhNewStartRefreshInput", next.startRefreshes);
				setValue("#hwhNewSacrificeRefreshInput", next.sacrificeRefreshes);
				setChecked("#hwhNewPauseInput", next.pauseAfterBoss);
				setChecked("#hwhNewRandomAnyInput", next.buyAnyRandomLots);
				setChecked("#hwhNewStopIncompleteInput", next.stopIfIncomplete);
				setChecked("#nxManualKeepCoins", next.manualKeepExtraCoins);
				setChecked("#nxCarryAnyPrice", next.carryAnyPrice);
				setChecked("#nxNoSacrifice", next.noSacrifice);
				setValue("#nxBuyPoint", next.buyPoint);
				setValue("#nxBuyCount", next.buyCount);
				syncBuyNote();
				syncExtra(next);
				syncSacrificeRows();
				syncCarryNote();
				renderSacrificePoints();
				syncWealthBlock();
				syncAscendRow();
				repaintTalismans();
				syncSacrificeRefreshRow();
				setStartEnabled(isSquadReady(currentTeam));
				showError("");
				const [squad, carry, sacrifice, ascend, buy] = await Promise.all([
					squadHtml(currentTeam, currentMainPet, readTalismanIds()),
					heroListHtml(parseRankedIdList(currentCarry) ?? [], "nxCarryEdit", I18N("NX_LIST_EDIT_HINT")),
					heroListHtml(parseRankedIdList(currentSacrifice) ?? [], "nxSacrificeEdit", I18N("NX_SACRIFICE_EDIT_HINT")),
					heroListHtml(ascendItems(currentAscend), "nxAscendEdit", I18N("NX_ASCEND_EDIT_HINT")),
					heroListHtml(parseRankedIdList(currentBuy) ?? [], "nxBuyEdit", I18N("NX_LIST_EDIT_HINT"))
				]);
				if (!current()) return;
				const blocks = [
					[
						"#nxSquadBlock",
						squad,
						bindSquadEdit
					],
					[
						"#nxCarryBlock",
						carry,
						bindCarryEdit
					],
					[
						"#nxSacrificeBlock",
						sacrifice,
						bindSacrificeEdit
					],
					[
						"#nxAscendBlock",
						ascend,
						bindAscendEdit
					],
					[
						"#nxBuyBlock",
						buy,
						bindBuyEdit
					]
				];
				for (const [selector, markup, bind] of blocks) {
					const block = root.querySelector(selector);
					if (!block) continue;
					block.innerHTML = markup;
					bind();
				}
				refreshReserve();
			};
			let switches = 0;
			function switchChapter(chapterId) {
				if (!chapterId || chapterId === activeChapter) return;
				if (editing) {
					state = readState();
					activeChapter = chapterId;
					renderSacrificePoints();
					syncCarryNote();
					refreshReserve();
					return;
				}
				persist();
				activeChapter = chapterId;
				saveEventChapter(eventId, chapterId);
				const turn = ++switches;
				applyState(loadChapterSettings(eventId, chapterId), () => turn === switches).catch((e) => console.error(e));
			}
			const setButtonsVisible = (visible) => host.setButtonsVisible(visible);
			const presetChapterId = (preset) => {
				if (preset.chapter > 0) return abyssOrder[preset.chapter - 1] ?? null;
				const chapterValue = readRadio("chapter");
				return chapterValue === null ? null : Number(chapterValue);
			};
			const lockedChapter = (chapterId) => chapterAvailable[chapterId] ? null : I18N("NX_NEED_RELIC", {
				relicName: getAbyssRelicName(),
				needLevel: chapterNeedLevel[chapterId] ?? 0,
				haveLevel: relicLevel
			});
			const lockedChapterNumber = (number) => {
				const chapterId = number > 0 ? abyssOrder[number - 1] : Number(readRadio("chapter"));
				return chapterId ? lockedChapter(chapterId) : null;
			};
			const goWithPreset = (preset, keepExtraCoins, strategies = []) => {
				const chapterId = presetChapterId(preset);
				if (chapterId === null) return I18N("NX_ERR_NO_CHAPTER");
				const locked = lockedChapter(chapterId);
				if (locked) return locked;
				const chapterNumber = chapterNumbers[chapterId] ?? 0;
				const value = presetSetup(preset, {
					chapterId,
					chapterNumber,
					keepExtraCoins,
					buff: buffAmount,
					eventStrategies: strategies,
					eventId
				});
				if (value.talismanId === NX_WEALTH_TALISMAN_ID && !value.preset?.strategy) return I18N("NX_PRESETS_NO_STRATEGY", { chapter: romanHtml(chapterNumber) });
				if (value.preset?.strategy) console.log(`Сборки: стратегия ${value.preset.strategy}, усиление ${buffAmount}, проходные ${value.carryHeroes.join(", ")}, слив ${value.sacrificeHeroes.join(", ")} на точке ${value.sacrificePoint}`);
				complete(value);
				return null;
			};
			const openBuilds = (filter) => {
				const form = root.querySelector("#nxSetupForm");
				if (!form) return;
				openPresetsView({
					root,
					form,
					buff: buffAmount,
					setButtonsVisible,
					setWide: (wide) => host.setWide?.(wide),
					onGo: goWithPreset,
					keepExtraCoins: loadChapterSettings(eventId, activeChapter).keepExtraCoins,
					chapterNumber: chapterNumbers[activeChapter] ?? 0,
					chapterCount: abyssOrder.length,
					chapterLocked: lockedChapterNumber,
					eventId,
					onKeepExtraCoins: (keepExtraCoins) => {
						state = updateChapterSettings(eventId, activeChapter, { keepExtraCoins });
					},
					onEditBuild: enterEdit,
					initialChapter: filter
				}).catch((e) => console.error(e));
			};
			root.querySelector("#nxPresetsOpen")?.addEventListener("click", () => openBuilds());
			let editing = null;
			const setEditMode = (on) => {
				const buildsRow = root.querySelector("#nxBuildsRow");
				const editRow = root.querySelector("#nxEditRow");
				if (buildsRow) buildsRow.style.display = on ? "none" : "flex";
				if (editRow) editRow.style.display = on ? "flex" : "none";
				host.setButtonTexts?.(I18N(on ? "NX_PICK_SAVE" : "NX_START"), I18N(on ? "NX_CANCEL" : "NX_CLOSE"));
				setStartEnabled(isSquadReady(currentTeam));
				showError("");
			};
			function enterEdit(row, id, filter) {
				const preset = decodeBuildRow(row);
				const chapterId = preset ? abyssOrder[preset.chapter - 1] : void 0;
				if (!preset || !chapterId) return I18N("NX_MY_PROBLEM_CHAPTER", { chapter: preset?.chapter ?? "?" });
				if (!editing) persist();
				editing = {
					id,
					filter,
					back: editing?.back ?? activeChapter
				};
				activeChapter = chapterId;
				checkRadio("chapter", chapterId);
				const turn = ++switches;
				applyState(settingsFromBuild(preset, loadChapterSettings(eventId, chapterId)), () => turn === switches).catch((e) => console.error(e));
				setValue("#nxEditBuff", String(preset.buff));
				setValue("#nxEditDamage", preset.damage > 0 ? String(preset.damage) : "");
				setEditMode(true);
				return null;
			}
			function leaveEdit(reopen) {
				const was = editing;
				if (!was) return;
				editing = null;
				activeChapter = was.back;
				checkRadio("chapter", was.back);
				const turn = ++switches;
				applyState(loadChapterSettings(eventId, was.back), () => turn === switches).catch((e) => console.error(e));
				setEditMode(false);
				if (!reopen) return;
				const build = loadMyBuilds().find((e) => e.id === was.id);
				openBuilds(filterAfterEdit(was.filter, build ? decodeBuildRow(build.row)?.chapter ?? null : null));
			}
			const formForBuild = () => {
				const result = validate(true);
				if (result.kind === "error") {
					showError(result.error);
					return null;
				}
				showError("");
				return result.value;
			};
			const buildChapter = (value) => {
				const chapter = chapterNumbers[value.chapterId] ?? 0;
				if (chapter >= 1 && chapter <= NX_MY_BUILD_MAX_CHAPTER) return chapter;
				showError(I18N("NX_MY_ERR_CHAPTER", { max: NX_MY_BUILD_MAX_CHAPTER }));
				return null;
			};
			const buyBeforeOf = (value) => value.buyBeforeCount ? {
				point: Number(value.buyBeforePoint),
				count: value.buyBeforeCount,
				heroes: [...value.buyBeforeHeroes ?? []],
				...Object.keys(value.buyBeforeRanks ?? {}).length ? { ranks: { ...value.buyBeforeRanks } } : {}
			} : null;
			function saveEdit() {
				const was = editing;
				if (!was) return;
				if (!loadMyBuilds().some((e) => e.id === was.id)) {
					showError(I18N("NX_MY_SAVE_GONE"));
					return;
				}
				const value = formForBuild();
				if (!value) return;
				const chapter = buildChapter(value);
				if (chapter === null) return;
				const buff = intField(inputValue("#nxEditBuff"), NaN);
				if (!buffOk(buff)) {
					showError(I18N("NX_MY_ERR_BUFF", { max: NX_MY_BUILD_MAX_BUFF }));
					return;
				}
				const damage = damageField(inputValue("#nxEditDamage"));
				if (Number.isNaN(damage)) {
					showError(I18N("NX_MY_ERR_DAMAGE"));
					return;
				}
				const row = buildRowFromForm(value, {
					chapter,
					buff,
					coins: Number(value.minCoins ?? 0),
					damage,
					buyBefore: buyBeforeOf(value)
				});
				if (!updateBuild(was.id, row)) {
					showError(I18N("NX_MY_SAVE_FAILED"));
					return;
				}
				leaveEdit(true);
			}
			root.querySelector("#nxMySaveAs")?.addEventListener("click", handleAsync(async () => {
				const value = formForBuild();
				if (!value) return;
				const chapter = buildChapter(value);
				if (chapter === null) return;
				if (!buffOk(buffAmount)) {
					showError(I18N("NX_MY_ERR_BUFF_NOW", {
						buff: buffAmount,
						max: NX_MY_BUILD_MAX_BUFF
					}));
					return;
				}
				const meta = {
					chapter,
					buff: buffAmount,
					coins: Number(value.minCoins ?? 0),
					damage: 0,
					buyBefore: buyBeforeOf(value)
				};
				const key = buildContentKey(buildRowFromForm(value, meta));
				if (loadMyBuilds().some((e) => buildContentKey(e.row) === key)) {
					await showNotice(library, I18N("NX_MY_ADD_EXISTS"));
					return;
				}
				const damage = await askBuildDamage(library);
				if (damage === null) return;
				const added = addBuilds([buildRowFromForm(value, {
					...meta,
					damage
				})]);
				if (added.added) {
					showError(`<span style="color: LimeGreen;">${I18N("NX_MY_SAVED_NEW")}</span>`);
					return;
				}
				await showNotice(library, added.duplicates ? I18N("NX_MY_ADD_EXISTS") : added.full ? I18N("NX_MY_ADD_FULL", { max: NX_MY_BUILDS_MAX }) : I18N("NX_MY_SAVE_FAILED"));
			}));
			return {
				onStart,
				onCancel: () => editing ? leaveEdit(true) : complete("cancel")
			};
		});
	}
	async function squadHtml(teamRaw, mainPet, talismanIds, pace = NO_PACE) {
		const parsed = String(teamRaw ?? "").trim() ? parseArchdemonNewTeam(teamRaw) : {
			kind: "error",
			error: ""
		};
		const team = parsed.kind === "error" ? [] : parsed.heroes.map((id) => ({
			id,
			fragments: parsed.targets[id],
			pet: Number(parsed.favor[id] ?? 0)
		})).sort((a, b) => battleOrder(b.id) - battleOrder(a.id));
		const heroIds = team.map((e) => e.id);
		const [library, heroIcons, petIcons] = await Promise.all([
			loadGameGui(SETUP_GUI_FILES),
			heroIconsPaced(heroIds, pace),
			loadUnitIcons([mainPet, ...team.map((e) => e.pet)].filter(Boolean))
		]);
		const slot = (...args) => framedSlotHtml(library, ...args);
		await pace();
		let row = mainPet ? slot(petIcons[mainPet], unitName(mainPet), PET_GAME_ART.frame, SQUAD_FRAMES.purple, 58, 4, {
			octagon: true,
			bg: PET_GAME_ART.bg
		}) : slot("", "", "petEmptySlot", SQUAD_FRAMES.empty, 58, 4, { empty: true });
		row = `<div style="margin-right: 6px;">${row}</div></div>`;
		const offset = NX_TEAM_SIZE - team.length;
		for (let index = 0; index < NX_TEAM_SIZE; index++) {
			await pace();
			const hero = index >= offset ? team[index - offset] : null;
			if (!hero) {
				row += slot("", "", "emptySlot", SQUAD_FRAMES.empty, 58, 4, { empty: true }) + "</div>";
				continue;
			}
			const head = hero.pet ? renderGui(library, petHeadSymbol(hero.pet), {
				file: "pet_icons",
				width: 28,
				height: 28
			}) : null;
			const patron = !hero.pet ? "" : head ? `<img src="${head.url}" alt="" title="${escapeAttr(unitName(hero.pet))}" style="position: absolute; top: -9px; right: -5px; width: 28px; height: 28px;">` : `<div style="position: absolute; top: -8px; right: -8px;">` + slot(petIcons[hero.pet], unitName(hero.pet), "item_round_border_purple", SQUAD_FRAMES.purple, 26, 3, { round: true }) + "</div></div>";
			const rank = rankOf(hero.fragments);
			row += slot(heroIcons[hero.id], unitName(hero.id), rank.gameFrame, frameFor(hero.fragments), 58, 4, { bg: rank.gameBg }) + patron + "</div>";
		}
		const button = editButtonHtml("nxSquadEdit", I18N("NX_SQUAD_EDIT_HINT"));
		await pace();
		const talismans = `<div id="nxTalismanSlots" style="display: flex; gap: 2px; margin-left: 6px;">${talismanSlotsHtml(library, talismanIds)}</div>`;
		const hint = team.length > 0 ? "" : `<div style="margin-top: 8px; font-size: 14px; color: #ffb347;">${I18N("NX_SQUAD_REQUIRED")}</div>`;
		return section(I18N("NX_BLOCK_SQUAD"), "") + "<div style=\"display: flex; align-items: center; gap: 4px; padding-top: 8px;\">" + row + talismans + button + "</div>" + hint;
	}
	async function heroListHtml(items, buttonId, hint, pace = NO_PACE) {
		const list = [...items].slice(0, NX_TEAM_SIZE).sort((a, b) => battleOrder(b.id) - battleOrder(a.id));
		const heroIds = list.map((e) => e.id);
		const [library, heroIcons] = await Promise.all([loadGameGui(SETUP_GUI_FILES), heroIconsPaced(heroIds, pace)]);
		let row = "";
		for (const item of list.length ? list : [null]) {
			await pace();
			const id = item?.id ?? 0;
			const rank = rankOf(Number(item?.rank ?? 1));
			row += id ? framedSlotHtml(library, heroIcons[id], unitName(id), rank.gameFrame, rank.frame, 58, 4, { bg: rank.gameBg }) : framedSlotHtml(library, "", "", "emptySlot", SQUAD_FRAMES.empty, 58, 4, { empty: true });
			row += "</div>";
		}
		return "<div style=\"display: flex; align-items: center; gap: 8px; padding-top: 4px;\">" + row + editButtonHtml(buttonId, hint) + "</div>";
	}
	function stallCoinName() {
		const key = "LIB_COIN_NAME_1080";
		const name = cheats.translate(key);
		return name && name !== key ? name : I18N("NX_STALL_COIN");
	}
	function minCoinsBonusText(raw) {
		const value = parseMinCoins(raw)?.value;
		if (value == null) return "";
		return escapeAttr(I18N("NX_MIN_COINS_BONUS", {
			talisman: emblemName(NX_WEALTH_TALISMAN_ID),
			percent: coinsToPercent(value)
		}));
	}
	function isSquadReady(teamRaw) {
		if (!String(teamRaw ?? "").trim()) return false;
		return parseArchdemonNewTeam(teamRaw).kind === "team";
	}
	var running = null;
	async function attackArchdemonNew(options = {}) {
		const release = running?.session.holdWindows();
		try {
			await chooseAndStart(options.dryRun === true);
		} catch (e) {
			console.error(e);
			setProgress("", true);
			await popup.confirm(failureHtml(I18N("NX_START_FAILED", { version: GM_info.script.version }), e));
			syncGame();
		} finally {
			release?.();
		}
	}
	async function chooseAndStart(dryRun) {
		const missing = [...missingHelperApi(), ...missingBattleEngine()];
		if (missing.length) {
			await popup.confirm(I18N("NX_ERR_HELPER_OLD", {
				version: helperVersion,
				list: missing.join(", ")
			}));
			return;
		}
		const relicId = currentEvent()?.settings?.relicId;
		const relic = (await gameSend("workshop_getInfo")).relics.find((e) => e.id == relicId);
		const relicLevel = Number(relic?.level ?? 0);
		const buffAmount = relicLevel <= 1 ? 0 : relicLevel * 10;
		const chapters = getArchdemonChapters().filter((e) => !isPaidChapter(e.id));
		if (chapters.length === 0) {
			await popup.confirm(I18N("NX_ERR_NO_FREE_CHAPTER"));
			return;
		}
		const answer = await archdemonNewSetup(chapters, buffAmount, relicLevel);
		if (answer === "cancel" || !answer) return;
		const setup = withRiskModes(answer);
		console.log("archdemonNewSetup ", JSON.stringify(setup));
		if (dryRun) {
			confShow(I18N("NX_DEV_NO_RUN"));
			return;
		}
		await startRun(setup);
	}
	async function replaceRunning(old) {
		old.windows.replacing();
		old.session.replace();
		if (!old.session.waitingForPlayer) await old.done;
	}
	async function startRun(setup) {
		const previous = running;
		const windows = new RunWindows();
		const session = new RunSession(windows);
		let finished = () => {};
		const current = {
			session,
			windows,
			done: new Promise((resolve) => finished = resolve)
		};
		running = current;
		try {
			if (previous) await replaceRunning(previous);
			if (session.replaced) return;
			await runArchdemonNewLoop(session, setup);
		} catch (e) {
			console.error(e);
			if (await session.notice(I18N("NX_FAILED", { version: GM_info.script.version }), e)) syncGame();
		} finally {
			finished();
			if (running === current) running = null;
		}
	}
	function addMenuEntry() {
		othersPopupButtons.push({
			get msg() {
				return archRankIconHtml() + I18N("NX_MENU_ENTRY");
			},
			get title() {
				return I18N("NX_MENU_TITLE");
			},
			result: async function() {
				try {
					await onClickArchdemonNewButton();
				} catch (e) {
					console.error(e);
					setProgress("", true);
					await popup.confirm(failureHtml(I18N("NX_START_FAILED", { version: GM_info.script.version }), e));
				}
			},
			color: "green"
		});
	}
	async function onClickArchdemonNewButton() {
		setCurrentEventId((await gameSend("invasion_getInfo"))?.id ?? 0);
		const now = Date.now();
		const opened = allChapters().some((chapter) => chapter.invasionId === currentEventId() && chapterDate(chapter.startDate) <= now && !(chapterDate(chapter.endDate) <= now));
		const running = Boolean(currentEventId()) && opened;
		if (!(running && eventHasArchdemon(currentEventId())) && devKeyOn()) {
			const last = lastArchdemonEventId();
			if (last) {
				setCurrentEventId(last);
				await attackArchdemonNew({ dryRun: true });
				return;
			}
		}
		if (!running) {
			confShow(I18N("NX_NO_EVENT"));
			return;
		}
		if (!eventHasArchdemon(currentEventId())) {
			confShow(I18N("NX_NO_ARCHDEMON"));
			return;
		}
		await attackArchdemonNew();
	}
	function gameReady() {
		if (typeof lib === "undefined" || typeof selfGame === "undefined" || !selfGame) return false;
		return Boolean(lib?.data?.invasion?.chapter && selfGame["game.assets.storage.AssetStorage"]?.instance?.index);
	}
	function preloadEvent(now) {
		const event = openEventAt(now);
		return event && eventHasArchdemon(Number(event.id)) ? event : null;
	}
	async function preloadWindows(now = Date.now) {
		for (let waited = 0; !gameReady(); waited += NX_PRELOAD_POLL_MS) {
			if (waited >= NX_PRELOAD_WAIT_MS) return;
			await sleep(NX_PRELOAD_POLL_MS);
		}
		await sleep(NX_PRELOAD_SETTLE_MS);
		const event = preloadEvent(now());
		if (!event) return;
		await prepareSetupWindow(() => idle(NX_PRELOAD_IDLE_MS), Number(event.id)).catch((e) => console.error(e));
		const petLib = getPetLib();
		await preloadUnitPicker(getEventHeroIds(event).filter((id) => heroById(id)), getEventPetIds(event).filter((id) => petLib[id]));
	}
	var NX_STARTUP_API = [
		"addExtentionName",
		"i18nLangData",
		"othersPopupButtons"
	];
	function startAddon() {
		bindHelper();
		installServerTrace();
		const missing = missingHelperApi().filter((name) => name !== "lib");
		const cannotStart = missing.some((name) => NX_STARTUP_API.includes(name));
		if (missing.length) console.log(`%cHWHArchdemonExt: HeroWarsHelper ${helperVersion} слишком старый, нет: ${missing.join(", ")}${cannotStart ? ". Дополнение не запущено" : ""}`, "color: red");
		if (cannotStart) {
			try {
				if (typeof setProgress === "function") setProgress(NX_OLD_HELPER_TEXT, NX_OLD_HELPER_NOTICE_MS);
			} catch (e) {
				console.error(e);
			}
			return;
		}
		addExtentionName(GM_info.script.name, GM_info.script.version, GM_info.script.author);
		registerTexts();
		addMenuEntry();
		preloadWindows().catch((e) => console.error(e));
		if (onGamePage()) checkForUpdate().catch((e) => console.error(e));
	}
	var helperReady = () => typeof HWHClasses !== "undefined" && typeof HWHFuncs !== "undefined" && typeof HWHData !== "undefined";
	async function waitForHelper() {
		const tries = Math.ceil(NX_HELPER_WAIT_MS / NX_HELPER_POLL_MS);
		for (let i = 0; i < tries; i++) {
			if (helperReady()) return true;
			await sleep(NX_HELPER_POLL_MS);
		}
		return helperReady();
	}
	waitForHelper().then((found) => {
		if (!found) {
			console.log(`%cHWHArchdemonExt: HeroWarsHelper не найден за ${NX_HELPER_WAIT_MS / 1e3} с, дополнение не запущено`, "color: red");
			return;
		}
		startAddon();
	}).catch((e) => console.error(e));
})();
