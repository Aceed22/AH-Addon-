dofile("mock.lua"); local DIR = "../addon/AuctionTiming"; local OUT = os.getenv("OUT") or "."
local n = 0; local function eq(a, b, m) n = n + 1; if a ~= b then error((m or "") .. ": got " .. tostring(a) .. ", want " .. tostring(b), 2) end end
local auct = { [765] = 9000, [13468] = 72000 }
Auctionator = { API = { v1 = { GetAuctionPriceByItemID = function(c, id) assert(type(c) == "string" and type(id) == "number"); return auct[id] end, GetAuctionAgeByItemID = function() return 0 end, RegisterForDBUpdate = function(_, f) dbupdate = f end, MultiSearchAdvanced = function(c, t) assert(type(c) == 'string'); searched = t end, MultiSearchExact = function(_, t) searched = t end } } }
known = { [17187] = true, [17635] = true, [25146] = true }; cds = { [17187] = 7200 }
local ns = load_addon(DIR)
local function app() return { v = 1, made = NOW - 1800, house = "Alliance", zone = "Melbourne time", cut = .05,
  items = { [13468] = { n = "Black Lotus", p = 71000, b = "Sat 9 AM", s = "Thu 6 PM", lo = 70000, hi = 82000 }, [13463] = { n = "Dreamfoil", p = 3281 }, [13511] = { n = "Flask of Distilled Wisdom", p = 157000, b = "Sunday around 11 PM", s = "Thursday around 6 PM", lo = 165300, hi = 181600 }, [12360] = { n = "Arcanite Bar", p = 246300 }, [12359] = { n = "Thorium Bar", p = 2200 }, [12363] = { n = "Arcane Crystal", p = 144900 }, [765] = { n = "Silverleaf", p = 100 } },
  recipes = { [17187] = { p = 12360, q = 1, r = { 12359, 1, 12363, 1 }, c = 47, n = "Transmute: Arcanite", f = "alchemy" }, [17635] = { p = 13511, q = 1, r = { 13463, 20, 13468, 1 }, n = "Flask of Distilled Wisdom", f = "alchemy" } },
  best = { { s = 17187, p = 85000, n = 6, b = "Saturday", t = "any day" }, { s = 17635, p = 15000, n = 10, v = 98.4, b = "Sunday", t = "Thursday" } }, watch = { 13511, 12360 },
  plan = { id = "p1", title = "Buy and craft with 500g", type = "craft", made = NOW - 3600, spend = 4990000, profit = 1550000, where = "On Alliance",
    buy = { { key = "1", id = 13468, n = 10, max = 72700, when = "Sat, Jan 2, 6 PM to 11 PM", from = NOW - 5, own = 2 }, { key = "2", id = 13463, n = 200, max = 3300, when = "Sun, Jan 3, 6 PM to 11 PM", from = NOW + 86400 }, { key = "3", id = 13468, n = 5, max = 74000, when = "Sun, Jan 3, 6 PM to 11 PM", from = NOW + 86400 } },
    craft = { { id = 13511, n = 10, who = "Brewina" }, { id = 12360, n = 6, who = "Brewina 3, Leafalt 3" } }, sell = { { id = 13511, n = 10, price = 181600, v = 98.4, when = "Thu, Jan 7, 6 PM to 11 PM", from = NOW + 5 * 86400 } } } } end
AuctionTimingData = app()
AuctionTimingDB = { chars = { ["Leafalt-Realm12"] = { name = "Leafalt", realm = "Realm 12", faction = "Alliance", class = "DRUID", level = 60, cd = { [17187] = NOW - 100 }, profs = { alchemy = { n = 1, recipes = { [17187] = true } } }, bags = { [13468] = 3 } } } }
bags = { [0] = { { 13468, 2 }, { 765, 20 } }, [6] = { { 13468, 4 } } }
fire("ADDON_LOADED", "AuctionTiming"); fire("PLAYER_LOGIN"); run()
eq(chat[1]:find("Transmute: Arcanite is ready on Leafalt", 1, true) ~= nil, true, "cooldown message"); eq(chat[2]:find("1 to buy, 0 to sell", 1, true) ~= nil, true, "due today")
fire("TRADE_SKILL_SHOW"); run(); local c = AuctionTimingDB.chars["Brewina-Realm12"]
eq(c.profs.alchemy.n, 3, "recipes"); eq(c.profs.alchemy.recipes[999], nil, "unlearned left out"); eq(c.cd[17187], NOW + 7200, "cooldown"); eq(c.cd[17635], nil, "no cooldown")
fire("BANKFRAME_OPENED"); run(); eq((ns.Owned(13468)), 9, "owned across characters"); eq(c.bank[13468], 4, "bank")
-- buying ticks the first line first, then spills to the next
C_AuctionHouse.ConfirmCommoditiesPurchase(13468, 12); fire("COMMODITY_PURCHASE_SUCCEEDED"); run()
local P = ns.Progress(); eq(P.bought["1"], 10); eq(P.bought["3"], 2); eq(ns.LeftToBuy(ns.data.plan.buy[3]), 3)
C_AuctionHouse.ConfirmCommoditiesPurchase(13463, 50); fire("COMMODITY_PURCHASE_FAILED"); fire("COMMODITY_PURCHASE_SUCCEEDED"); eq(P.bought["2"], nil, "failed purchase not counted")
-- mail: each counted once however often the box is read, also two equal sales
inbox = { { kind = "seller", name = "Flask of Distilled Wisdom", bid = 180000, cut = 9000, n = 1, left = 29.9 }, { kind = "seller", name = "Flask of Distilled Wisdom", bid = 180000, cut = 9000, n = 1, left = 29.9 }, { kind = "buyer", name = "Black Lotus", id = 13468, bid = 700000, n = 10, left = 29 }, { kind = "seller_temp_invoice", name = "x", bid = 5, left = 30 } }
fire("MAIL_SHOW"); run(); fire("MAIL_INBOX_UPDATE"); run(); eq(#AuctionTimingDB.sales, 2, "sales"); eq(#AuctionTimingDB.buys, 1, "buys")
table.remove(inbox, 1); NOW = NOW + 600; for _, m in ipairs(inbox) do m.left = m.left - 600 / 86400 end; fire("MAIL_INBOX_UPDATE"); run(); eq(#AuctionTimingDB.sales, 2, "still two")
fire("UNIT_SPELLCAST_SUCCEEDED", "player", "g", 17635); run(); eq(P.made[13511], 1, "craft counted")
local rows, sum = ns.Profit(NOW - 7 * 86400); eq(sum.sales, 360000); eq(sum.cut, 18000); eq(rows[1].cost, 2 * (20 * 3281 + 70000), "craft cost: paid for lotus, today's price for dreamfoil"); eq(sum.profit, 342000 - rows[1].cost)
-- what the profession window says about a recipe
eq(AuctionTimingDB.craftInfo[17635].s, "Alchemy Laboratory", "station"); eq(AuctionTimingDB.craftInfo[17635].t, 25, "craft time"); eq(AuctionTimingDB.craftInfo[17187].s, "", "no station")
-- a Salt Shaker: needs the tool and 250 leatherworking, and each use is counted when its cooldown starts
ns.data.recipes[19566] = { p = 15409, q = 1, r = { 8150, 1 }, c = 71, t = 15846, k = 250, n = "Refined Deeprock Salt", f = "leatherworking" }
ns.data.recipes[19047] = { p = 15407, q = 2, r = { 8171, 1, 15409, 1 }, n = "Cured Rugged Hide", f = "leatherworking", st = "Tanning Rack", tb = 1, g = 30 }
ns.data.recipes[22922] = { p = 18506, q = 1, r = { 15407, 2, 8170, 12 }, n = "Mongoose Boots", f = "leatherworking", st = "Sewing Machine", tb = 1, g = 2000 }
for id, d in pairs({ [15409] = { "Refined Deeprock Salt", 117600 }, [8150] = { "Deeprock Salt", 292 }, [8171] = { "Rugged Hide", 513 }, [15407] = { "Cured Rugged Hide", 90000 }, [8170] = { "Rugged Leather", 1573 }, [18506] = { "Mongoose Boots", 320500 }, [279945] = { "Sewing Machine", 24497 } }) do ns.data.items[id] = { n = d[1], p = d[2] } end; ns.byProduct = nil
tools[15846] = 1; fire("BAG_UPDATE_DELAYED"); run(); eq(c.tools[15846], true, "shaker found"); eq(ns.Knows(c, 19566), false, "not a leatherworker")
eq((ns.Cost(15407)), 90000, "no one can make the hide"); c.profs.leatherworking = { n = 2, skill = 240, recipes = { [19047] = true, [22922] = true } }; eq(ns.Knows(c, 19566), false, "skill too low"); c.profs.leatherworking.skill = 260; eq(ns.Knows(c, 19566), true)
local hide, made = ns.Cost(15407); eq(hide, 30 + (513 + 117600) / 2, "hide made, not bought"); eq(made, true); eq((ns.Cost(15409)), 117600, "a cooldown craft is not counted as unlimited")
eq(ns.CraftProfit(ns.data.recipes[22922]), 320500 * .95 - 2 * hide - 12 * 1573 - 2000, "boots from home-made hides, table included")
eq(c.cd[19566], 0, "ready"); table.insert(ns.data.plan.craft, { id = 15409, n = 1 }); toolcd[15846] = 255590; fire("BAG_UPDATE_COOLDOWN"); run(); eq(c.cd[19566], NOW + 255590, "shaker cooldown"); eq(P.made[15409], 1, "use counted"); fire("BAG_UPDATE_COOLDOWN"); run(); eq(P.made[15409], 1, "only once"); eq(AuctionTimingDB.crafted[19566], 1); table.remove(ns.data.plan.craft)
ns.data.plan.buy[4] = { key = "4", id = 279945, n = 1, max = 24497, when = "Any day, from now", from = 0, table = 1 }
table.insert(ns.data.plan.craft, { id = 15409, n = 1, who = "Brewina", fo = "Cured Rugged Hide", sub = 1 }); table.insert(ns.data.plan.craft, { id = 15407, n = 2, who = "Brewina", fo = "Mongoose Boots", st = "Tanning Rack", tn = 1, sub = 1 }); table.insert(ns.data.plan.craft, { id = 18506, n = 1, who = "Brewina", st = "Sewing Machine", tn = 2 })
ns.data.best[3] = { s = 22922, p = 140000, n = 1, v = 1.7, b = "Saturday", t = "any day", m = { 15407 } }
ns.Show("plan"); run(); local steps = texts(); eq(steps:find("Brewina · for Mongoose Boots · needs a Tanning Rack", 1, true) ~= nil, true, "step line"); dump(OUT .. "/ui-chain.json"); ns.Show("craft"); run(); dump(OUT .. "/ui-craft2.json"); ns.Show("plan")
GameTooltip.lines = {}; tooltip(GameTooltip, { id = 18506 }); eq(table.concat(GameTooltip.lines):find("Made at = Sewing Machine", 1, true) ~= nil, true, "tooltip station")
ns.data.plan.buy[4] = nil; AuctionTimingWindow:Hide()
-- tooltip and its switches
GameTooltip.lines = {}; tooltip(GameTooltip, { id = 13511 }); print(table.concat(GameTooltip.lines, "\n")); eq(#GameTooltip.lines > 6, true)
GameTooltip.lines = {}; ns.db.settings.tooltips = false; tooltip(GameTooltip, { id = 13511 }); eq(#GameTooltip.lines, 0, "tooltips off"); ns.db.settings.tooltips = true
ns.db.settings.tipDays = false; tooltip(GameTooltip, { id = 13511 }); eq(table.concat(GameTooltip.lines):find("Best time"), nil); ns.db.settings.tipDays = true
eq(select(2, ns.Price(13468)), true, "uses the scan"); local A = Auctionator; Auctionator = nil; eq((ns.Price(13468)), 71000, "works without Auctionator"); 
for _, k in ipairs({ "plan", "shop", "craft", "learn", "cd", "items", "profit", "settings" }) do ns.Show(k); run() end; Auctionator = A
-- auction house opens the list
AuctionTimingWindow:Hide(); fire("AUCTION_HOUSE_SHOW"); eq(AuctionTimingWindow:IsShown(), false, "nothing due"); ns.data.plan.buy[2].from = 0; fire("AUCTION_HOUSE_SHOW"); eq(AuctionTimingWindow:IsShown(), true, "opens at the auction house"); run()
for _, k in ipairs({ "plan", "shop", "craft", "learn", "cd", "items", "profit", "settings" }) do ns.Show(k); run(); dump(OUT .. "/ui-" .. k .. ".json") end
-- recipes to learn: no one who knows it already, and a search for the ones at the auction house
ns.data.learn = { { s = 17635, n = "Recipe: Flask of the Titans", i = 13518, c = 700000, h = "ah", u = 30000, k = 24, m = 2500000, l = { "Brewina", "Leafalt" } }, { s = 17187, n = "Recipe: Transmute Arcanite", i = 12958, c = 50000, h = "vendor", w = "Alchemist Pestlezugg", u = 80000, k = 1, m = 900000, l = { "Brewina", "Leafalt" } }, { s = 5, n = "Arcanite Rod", c = 20000, h = "trainer", u = 10000, k = 2, m = 60000, l = {} },
  { s = 6, n = "Recipe: Elixir of Cunning", i = 250364, c = 0, h = "favor", f = 180, w = "Nina Surefire", u = 9000, k = 1, m = 500000, l = { "Brewina" } }, { s = 7, n = "Recipe: Flask of Distilled Wisdom", i = 13520, c = 0, h = "find", d = "Drops from Balnazzar in Stratholme, about 1 in 8", b = 1, u = 20000, k = 1, m = 800000, l = { "Brewina" } } }
ns.Show("learn"); run(); local shown = texts(); eq(shown:find("Transmute Arcanite", 1, true), nil, "known by both"); eq(shown:find("Flask of the Titans", 1, true) ~= nil, true); eq(shown:find("Leafalt", 1, true) ~= nil, true); eq(shown:find("from a trainer", 1, true) ~= nil, true); eq(shown:find("Costs 180 Merchant’s Favor from Nina Surefire", 1, true) ~= nil, true); eq(shown:find("Balnazzar in Stratholme, about 1 in 8. Binds when picked up", 1, true) ~= nil, true); dump(OUT .. "/ui-learn.json")
click("Recipe: Flask of the Titans"); eq(#searched, 1); eq(searched[1].searchString, "Recipe: Flask of the Titans"); eq(searched[1].quantity, 1)
-- amounts: sent to Auctionator, one line per item, and editable in the list
ns.Show("shop"); run(); click("Search for all of these"); eq(#searched, 2, "one search per item"); eq(searched[1].searchString, "Dreamfoil"); eq(searched[1].quantity, 200); eq(searched[1].isExact, true); eq(searched[2].quantity, 3, "only what is left")
local e = box("200"); e:SetFocus(); e:Type("45"); run(); eq(e:GetText(), "45"); click("Search for all of these"); eq(searched[1].quantity, 45, "typed amount, without pressing Enter"); e:ClearFocus(); run(); dump(OUT .. "/ui-amount.json")
C_AuctionHouse.ConfirmCommoditiesPurchase(13463, 5); fire("COMMODITY_PURCHASE_SUCCEEDED"); run(); eq(box("40") == e, true, "counts down as you buy")
e:SetFocus(); e:Type(""); e:ClearFocus(); run(); eq(e:GetText(), "195", "empty goes back to the plan"); click("Dreamfoil"); eq(#searched, 1); eq(searched[1].quantity, 195, "one item")
e = box("195"); e:SetFocus(); ns.Show("plan"); run(); eq(e.focus, nil, "leaving the page ends typing"); eq(P.want["2"], nil)
ns.data.plan.buy[3].n = 15; ns.Progress().done["b1"] = nil; ns.SetLeft(ns.data.plan.buy[1], 4); ns.Show("shop"); run(); click("Search for all of these"); eq(searched[1].quantity, 17, "same item on two days is added up")
Auctionator.API.v1.MultiSearchAdvanced = nil; click("Search for all of these"); eq(searched[1], "Black Lotus", "older Auctionator")
fire("AUCTION_HOUSE_CLOSED"); fire("PLAYER_LOGOUT"); eq(AuctionTimingDB.scan.Alliance.prices[13468][1], 72000, "scan saved")
-- deposits, and auctions that ran out: read from the mail once, with what they cost
C_AuctionHouse.PostCommodity({ id = 13511 }, 3, 2); eq(AuctionTimingDB.deposit[13511], 750, "deposit for one")
inbox = { { subject = "Auction expired: Flask of Distilled Wisdom (2)", id = 13511, n = 2, left = 29 }, { subject = "Auction canceled: Dreamfoil", id = 13463, n = 5, left = 29 }, { subject = "Hello", left = 3 } }
fire("MAIL_SHOW"); run(); fire("MAIL_INBOX_UPDATE"); run(); eq(#AuctionTimingDB.expired, 2, "returned auctions"); eq(AuctionTimingDB.expired[1].id == 13511 or AuctionTimingDB.expired[2].id == 13511, true)
local _, after = ns.Profit(NOW - 7 * 86400); eq(after.lost, 1500, "lost deposit")
-- the auction check: what is undercut, what ran out, and what to do
local D = ns.data.items; D[13511].v = 90; D[13463].v = 600; D[12360].v = 150
local function at(id, price, n, left) return { status = 0, itemKey = { itemID = id }, buyoutAmount = price, quantity = n, timeLeftSeconds = left or 40000 } end
mine = { at(13463, 3300, 40), at(13463, 3300, 20), at(12360, 260000, 2), at(18506, 320000, 1), at(765, 90, 20), { status = 1, itemKey = { itemID = 5 }, buyoutAmount = 1, quantity = 1 } }
market = { [13463] = { { unitPrice = 3200, quantity = 30 }, { unitPrice = 3300, quantity = 60, containsOwnerItem = true, numOwnerItems = 60 } }, [12360] = { { unitPrice = 255000, quantity = 90 }, { unitPrice = 260000, quantity = 2, containsOwnerItem = true, numOwnerItems = 2 } }, [18506] = { item = true, { buyoutAmount = 320000, quantity = 1, containsOwnerItem = true }, { buyoutAmount = 350000, quantity = 1 } }, [765] = { silent = true } }
ns.char.bags[13511] = 2; D[13511].lo = nil; searches = {}; fire("AUCTION_HOUSE_SHOW"); run(); local M = ns.mine; eq(M.state, "done"); eq(#searches, 4, "one search an item"); eq(#M.rows, 5)
local adv = {}; for _, r in ipairs(M.rows) do adv[r.id] = { ns.Advice(r) } end
eq(M.rows[1].n, 60, "same price adds up"); eq(adv[13463][1], "wait", "30 cheaper of 600 a day"); eq(adv[12360][1], "relist"); eq(M.rows[2].low, 255000); eq(adv[18506][1], "ok", "cheapest"); eq(adv[765][2], "Not checked yet"); eq(adv[13511][1], "relist", "ran out")
eq(chat[#chat]:find("2 of your auctions undercut, 1 ran out", 1, true) ~= nil, true, "message"); ns.Show("mine"); run(); dump(OUT .. "/ui-mine.json")
fire("AUCTION_HOUSE_CLOSED"); ns.db.settings.auctionCheck = false; M.state = "none"; searches = {}; fire("AUCTION_HOUSE_SHOW"); run(); eq(#searches, 0, "switched off"); ns.Show("mine"); run(); click("Check my auctions now"); run(); eq(#searches, 4, "still works by hand"); ns.db.settings.auctionCheck = true
-- clicking a craft: one click with the window open, two without
do
  local plan, row = ns.data.plan, { id = 13511, s = 17635, n = 12 }; plan.craft = { row, { id = 12360, s = 17187, n = 1 }, { id = 15409, s = 19566, n = 1 }, { id = 18506, s = 999999, n = 1 } }
  P.made, P.done = {}, {}; local was = open; open = nil; tools[13463], tools[13468] = 205, 30; local said = function(t) return chat[#chat]:find(t, 1, true) ~= nil end
  ns.Show("plan"); run(); click("12 × Flask of Distilled Wisdom"); eq(opened[1], 171, "opens alchemy"); eq(#crafted, 0, "nothing made before the window is open"); eq(AuctionTimingWindow:IsShown(), false, "out of the way"); eq(AuctionTimingCraftBar:IsShown(), true)
  open = { professionID = 164, parentProfessionID = 164 }; fire("TRADE_SKILL_SHOW"); eq(recipeShown, nil, "another profession"); open = was; fire("TRADE_SKILL_SHOW"); eq(recipeShown, 17635, "recipe shown"); run()
  click("Craft"); eq(crafted[1][1], 17635); eq(crafted[1][2], 10, "as many as the bags hold"); eq(said("enough for 10 of the 12"), true)
  for _ = 1, 12 do fire("UNIT_SPELLCAST_SUCCEEDED", "player", "g", 17635) end; run(); local bar = AuctionTimingCraftBar; eq(bar.title.text, "1 × Arcanite Bar", "moves on to the next one"); c.cd[17187] = NOW + 3600; click("Craft"); eq(#crafted, 1); eq(said("is ready in 1h"), true, "cooldown")
  c.cd[17187] = 0; tools[12359] = 5; click("Craft"); eq(#crafted, 1); eq(said("1 more Arcane Crystal"), true, "short of a material"); tools[12363] = 5; click("Craft"); eq(crafted[2][2], 1, "one use of a cooldown")
  P.made = {}; unmet = true; ns.OpenCraft(row, true); eq(#crafted, 2); eq(said("Alchemy Laboratory"), true, "needs the table"); unmet = nil
  ns.OpenCraft(plan.craft[3], true); eq(said("from your bags"), true, "a tool is used by hand"); ns.OpenCraft({ id = 12345 }, true); eq(said("doesn’t know how to make"), true)
  ns.OpenCraft({ id = 13511, s = 17635 }); eq(#crafted, 2, "only looking"); ns.OpenCraft(row, true); eq(#crafted, 3, "one click with the window open"); ns.Show("mine"); run(); ns.craft = { row = row, craft = true, spell = 17635 }; ns.CraftBar(); AuctionTimingWindow:Hide(); local w = AuctionTimingWindow; AuctionTimingWindow = bar; dump(OUT .. "/ui-bar.json"); AuctionTimingWindow = w
  fire("TRADE_SKILL_CLOSE"); eq(bar:IsShown(), false, "closes with the profession window")
  open = nil; ns.OpenCraft(row, true); run(); eq(said("Open Alchemy yourself"), true, "window never came"); open = was; tools[13463], tools[13468] = nil, nil
end
-- what to do with what you own, by what is in the bags now
ns.data.own = { { i = 13463, a = "craft", s = 3000, c = 3600, p = 13511, k = 10, q = 20, w = "Thursday", d = 200 }, { i = 765, a = "sell", s = 90, w = "any day", d = 5 }, { i = 12359, a = "vendor", s = 600, w = "any time", d = 5 } }; ns.char.bags[13463] = 50; ns.char.bags[765] = 20
ns.Show("own"); run(); local o = texts(); eq(o:find("Make 2 × Flask of Distilled Wisdom, using 40", 1, true) ~= nil, true, "craft with what is there"); eq(o:find("Thorium Bar", 1, true), nil, "none owned"); dump(OUT .. "/ui-own.json")
D[765].u = 1; vendor[765] = 12; ns.ReadVendorPrices(); run(); eq(AuctionTimingDB.vendor[765], 12, "vendor price")
fire("AUCTION_HOUSE_CLOSED")
-- turning bag scan off forgets what was saved; a new plan starts clean; no data at all still opens
ns.data.plan.id = "p2"; eq(next(ns.Progress().bought), nil, "new plan")
-- two plans at once: each has its own progress, and the shopping list holds both
do
  local function buy(id, n) C_AuctionHouse.ConfirmCommoditiesPurchase(id, n); fire("COMMODITY_PURCHASE_SUCCEEDED"); run() end
  Auctionator.API.v1.MultiSearchAdvanced = function(_, t) searched = t end
  local d = app(); local week = d.plan; week.id = "w"; week.craft[1].s = 17635
  local today = { id = "t", goal = "today", title = "Make gold today, Sat, Jan 2", type = "craft", made = NOW, till = NOW + 9 * 3600, spend = 100000, profit = 90000, where = "On Alliance", buy = { { key = "1", id = 13468, n = 3, max = 71000, when = "Today", from = 0 } }, craft = { { id = 13511, s = 17635, n = 3, who = "Brewina" } }, sell = { { id = 13511, n = 3, price = 157000, when = "Today, as soon as you have them", from = 0 } } }
  d.plans = { today, week }; d.plan = today; for k, v in pairs(d) do ns.data[k] = v end; ns.craft = {}
  eq(ns.Plan(), today, "today's plan first"); buy(13468, 5); eq(ns.Progress(today).bought["1"], 3, "the plan you look at first"); eq(ns.Progress(week).bought["1"], 2, "then the other")
  fire("AUCTION_HOUSE_SHOW"); ns.Show("shop"); run(); dump(OUT .. "/ui-shop1.json"); local f = io.open(OUT .. "/ui-shop1.json"); local t = f:read("*a"); f:close(); eq(t:find("Buy and craft with 500g", 1, true) ~= nil, true, "grouped by plan"); eq(t:find("Make gold today", 1, true), nil, "nothing left for today")
  today.buy[1].n = 7; ns.Show("shop"); run(); click("Search for all of these"); eq(searched[1].quantity, 4 + 8 + 5, "added up over the plans"); dump(OUT .. "/ui-shop2.json")
  ns.Show("plan"); run(); dump(OUT .. "/ui-plans.json"); click("Buy and craft with 500g"); run(); eq(ns.Plan(), week, "click to switch"); eq(ns.db.planId, "w")
  ns.craft = { row = today.craft[1], spell = 17635, craft = true }; for _ = 1, 4 do fire("UNIT_SPELLCAST_SUCCEEDED", "player", "g", 17635) end; run()
  eq(ns.Progress(today).made[13511], 3, "counts for the plan you clicked"); eq(ns.Progress(week).made[13511], 1, "the rest goes to the other"); ns.craft = {}
  today.till = NOW - 1; buy(13468, 1); eq(ns.Progress(today).bought["1"], 3, "an ended plan takes nothing"); eq(#ns.Going(), 1); ns.db.planId = "t"; ns.Show("plan"); run(); eq(texts():find("Ended", 1, true) ~= nil, true)
  week.bad = 1; week.craft[1].bad = 1; ns.db.planId = "w"; ns.Show("plan"); run(); eq(texts():find("No longer makes money", 1, true) ~= nil, true, "check-up row"); dump(OUT .. "/ui-bad.json"); local bf = io.open(OUT .. "/ui-bad.json"); local bt = bf:read("*a"); bf:close(); eq(bt:find("One item no longer makes money", 1, true) ~= nil, true, "check-up note")
  ns.db.planId = "gone"; eq(ns.Plan(), today, "falls back"); fire("AUCTION_HOUSE_CLOSED")
end
-- reminders: a bell for each item, one message when the buying time starts, again at the next login, and quiet once it is bought
do
  local d = app(); local plan = d.plan; plan.id = "r"; plan.buy = { { key = "1", id = 13468, n = 2, max = 72700, when = "Sun", from = NOW - 100, at = NOW + 3600, to = NOW + 7200 }, { key = "2", id = 13463, n = 50, max = 3300, when = "Any day", from = 0 } }
  for k, v in pairs(d) do ns.data[k] = v end; ns.data.plans = nil; ns.db.planId = nil; chat = {}
  local function toast() return AuctionTimingReminder and AuctionTimingReminder:IsShown() or false end
  local function bell(id) for _, r in ipairs(every()) do if r.bell and r.bell.shown and r.shown and r.icon and r.icon.id == id then return r.bell end end error("no bell for " .. id) end
  ns.Show("shop"); run(); tick(); eq(toast(), false, "off until you switch one on"); bell(13468).scripts.OnClick(); run(); eq(ns.Reminded(plan.buy[1]), true); eq(ns.Reminded(plan.buy[2]), false); tick(); eq(toast(), false, "not before your play hours")
  dump(OUT .. "/ui-bell.json"); NOW = NOW + 3700; tick(); eq(toast(), true, "time to buy"); eq(chat[#chat]:find("time to buy Black Lotus", 1, true) ~= nil, true); dumpframe(OUT .. "/ui-toast.json", AuctionTimingReminder); AuctionTimingReminder:Hide(); tick(); eq(toast(), false, "told once")
  ns.CheckReminders(true); eq(toast(), true, "again at the next login"); AuctionTimingReminder:Hide(); incombat = true; ns.CheckReminders(true); eq(toast(), false, "not in combat"); incombat = false; tick(); eq(toast(), true, "after the fight"); AuctionTimingReminder:Hide()
  C_AuctionHouse.ConfirmCommoditiesPurchase(13468, 2); fire("COMMODITY_PURCHASE_SUCCEEDED"); run(); ns.CheckReminders(true); eq(toast(), false, "bought")
  ns.Show("shop"); run(); click("Remind me about all of these"); run(); eq(ns.Reminded(plan.buy[2]), true); tick(); eq(toast(), false, "already time: waits for the next login"); ns.CheckReminders(true); eq(toast(), true); AuctionTimingReminder:Hide()
  click("Stop all reminders"); run(); ns.CheckReminders(true); eq(toast(), false, "switched off"); ns.data.house = "Horde"; ns.SetReminder({ plan.buy[2] }, true); ns.CheckReminders(true); eq(toast(), false, "other faction's auction house")
end
ns.data = { items = {}, recipes = {}, best = {}, watch = {} }; for _, k in ipairs({ "plan", "shop", "mine", "own", "craft", "learn", "cd", "items", "profit" }) do ns.Show(k); run() end
-- write a saved file the way the game does, for the app's reader
local function ser(v, t) if type(v) ~= "table" then return type(v) == "string" and ("%q"):format(v) or tostring(v) end; local o = {}; for i, x in ipairs(v) do o[#o + 1] = ser(x) .. ", -- [" .. i .. "]\n" end; for k, x in pairs(v) do if not (type(k) == "number" and k >= 1 and k <= #v and k % 1 == 0) then o[#o + 1] = "[" .. (type(k) == "string" and ("%q"):format(k) or k) .. "] = " .. ser(x) .. ",\n" end end; return "{\n" .. table.concat(o) .. "}" end
local h = io.open(OUT .. "/saved.lua", "w"); h:write("\nAuctionTimingDB = " .. ser(AuctionTimingDB) .. "\n"); h:close()
-- Merchant's Favor vendors: prices come from the open window
C_CurrencyInfo = { GetCurrencyInfo = function(id) return id == 3402 and { name = "Merchant's Favor" } or nil end }
LE_LOOT_FILTER_ALL = 1; local filter, stock = 1, {}
GetMerchantFilter = function() return filter end UnitName = function(u) return u == "npc" and "Nina Surefire" or nil end
GetMerchantNumItems = function() return #stock end GetMerchantItemID = function(i) return stock[i].id end
GetMerchantItemCostInfo = function(i) return stock[i].m and 1 or 0 end GetMerchantItemCostItem = function(i) return 1, stock[i].m, nil, stock[i].cur or "Merchant's Favor" end
C_MerchantFrame = { GetItemInfo = function(i) return { name = "x", price = stock[i].g or 0 } end }
C_Item.GetItemInfoInstant = function(id) return id, "", "", "", 1, id == 50 and 15 or 9, 0 end
local function visit(s, f) stock, filter = s, f or 1; chat = {}; fire("MERCHANT_SHOW"); fire("MERCHANT_UPDATE"); run() end
local function L(i, name, f) return { s = 90000 + i, n = name, i = i, c = 0, h = "favor", f = f, w = "Nina Surefire", u = 1, k = 1, m = 50000, l = {} } end
ns.data = { v = 1, items = {}, recipes = {}, best = {}, watch = {}, made = NOW, learn = { L(61, "Alpha", 180), L(62, "Beta", 90), L(63, "Gamma", 70) } }
visit({ { id = 50, m = 6000 }, { id = 70, g = 500 }, { id = 71, m = 5, cur = "Honor" } }); eq(next(ns.db.favor), nil, "nothing for Favor"); eq(#chat, 0)
visit({ { id = 61, m = 200, g = 50000 }, { id = 62, m = 90 }, { id = 50, m = 6000 }, { id = 64, m = 300 } })
local F = AuctionTimingDB.favor["Nina Surefire"]; eq(F.r[61], 200, "price"); eq(F.g[61], 50000, "gold on top"); eq(F.r[50], nil, "a mount isn't a recipe"); eq(F.all, true, "whole list"); eq(F.f, "Alliance"); eq(#chat, 1, "says so once"); eq(chat[1]:find("3 recipes", 1, true) ~= nil, true)
ns.Show("learn"); run(); local V = texts(); eq(V:find("Costs 200 Merchant’s Favor and 5", 1, true) ~= nil, true, "new price"); eq(V:find("Costs 180", 1, true), nil, "old price"); eq(V:find("Beta", 1, true) ~= nil, true); eq(V:find("Gamma", 1, true), nil, "no longer sold"); dump(OUT .. "/ui-favor.json")
visit({ { id = 62, m = 95 } }, 2); F = AuctionTimingDB.favor["Nina Surefire"]; eq(F.r[62], 95, "filtered window updates"); eq(F.r[61], 200, "and keeps the rest"); eq(F.g[61], 50000)
visit({ { id = 62, m = 95 } }); F = AuctionTimingDB.favor["Nina Surefire"]; eq(F.r[61], nil, "gone from the whole list"); visit({ { id = 62, m = 95 } }); eq(#chat, 0, "quiet when nothing changed")
ns.db.settings.readFavor = false; visit({ { id = 62, m = 1 } }); eq(AuctionTimingDB.favor["Nina Surefire"].r[62], 95, "switched off"); ns.db.settings.readFavor = true
print("addon ok, " .. n .. " checks")
