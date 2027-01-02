-- The in-game window: plan, shopping, crafts, cooldowns, item look-up, profit and settings.
local ADDON, ns = ...
local W = ns.W
local C = W.C
local win, list, tabs, page, extra = nil, nil, {}, nil, {}
local DAY = 86400

local function classColour(c)
  local k = c.class and (RAID_CLASS_COLORS or {})[c.class]
  return k and ("|cff%02x%02x%02x%s|r"):format(k.r * 255, k.g * 255, k.b * 255, c.name) or c.name
end
local function num(n) return BreakUpLargeNumbers(math.floor(n + .5)) end
-- v: how many sell a day; 0 means the app has no sales figures for that auction house
local function sold(v) return not v and "" or v == 0 and " · sales there aren’t known" or " · about " .. (v < 10 and ("%.1f"):format(v):gsub("%.0$", "") or num(v)) .. " sold a day" end
local function toggleDone(key, row) return function() local p = ns.Progress(row); p.done[key] = not p.done[key] or nil; ns.Changed() end end
local function noData()
  if ns.data.made then return end
  list:Note("No prices here yet. Open the Auction Timing app on your computer, then press Sync at the top of this window.", C.ink)
  return true
end

local function an(s) return (s:find("^[AEIOU]") and "an " or "a ") .. s end
-- who makes a step, what it is for and where
local function stepLine(r)
  local s = {}
  if r.who and r.who ~= "" then s[#s + 1] = r.who end
  if r.fo then s[#s + 1] = "for " .. r.fo end
  if r.st then s[#s + 1] = "needs " .. an(r.st) end
  return table.concat(s, " · ")
end
-- Makes a row open its recipe. craft: also make what the plan still needs of it.
local function craftable(o, row, craft)
  o.onClick = function() ns.OpenCraft(row, craft) end
  o.hint = o.hint or ns.CraftHint(row, craft)
  return o
end
local PAGES = {}
-- plan -----------------------------------------------------------------------
PAGES.plan = { "My plans", "Interface\\Icons\\INV_Misc_Note_01", function()
  if noData() then return end
  local plan, all = ns.Plan(), ns.Plans()
  if not plan then list:Note("You haven’t sent a plan yet. In the app, open Generate plan, pick a plan or make your own, and press “Use this plan in the game”. Then press Sync here.", C.ink) return end
  local p = ns.Progress(plan)
  if #all > 1 then
    list:Head("Your plans", "Click one to see it")
    for _, q in ipairs(all) do
      local b, c, s = ns.Open(q); local o = {}
      if b > 0 then o[#o + 1] = b .. " to buy" end; if c > 0 then o[#o + 1] = c .. " to craft" end; if s > 0 then o[#o + 1] = s .. " to sell" end
      list:Row({ icon = q.goal == "today" and "Interface\\Icons\\INV_Misc_PocketWatch_02" or "Interface\\Icons\\INV_Misc_Note_01", title = q.title, titleColour = q == plan and C.sand or nil, sub = ns.Ended(q) and "Ended" or #o > 0 and table.concat(o, ", ") or "All done",
        a = ns.Money(q.profit), b = q == plan and "showing below" or "profit", onClick = q ~= plan and function() ns.db.planId = q.id; ns.Changed() end or nil })
    end
  end
  list:Head(plan.title, "Made " .. date("%a %d %b", plan.made))
  if ns.Ended(plan) then list:Note("This plan’s time is over, so its prices are out of date. Make a new one in the app.", C.hi) end
  list:Row({ icon = "Interface\\Icons\\INV_Misc_Coin_01", title = "Expected profit, after the auction cut", sub = "You spend " .. ns.Money(plan.spend), a = ns.Money(plan.profit), aColour = C.good })
  if plan.bad and not ns.Ended(plan) then list:Note((plan.bad == 1 and "One item no longer makes" or num(plan.bad) .. " items no longer make") .. " money at the app’s latest prices. Open your plan in the app to swap or skip it.", C.hi) end
  list:Head("1. Buy", plan.craft and #plan.craft > 0 and "Materials" or "")
  for _, r in ipairs(plan.buy) do
    local left, want = ns.LeftToBuy(r), ns.Want(r)
    list:Row({ item = r.id, title = num(want) .. " × " .. ns.Name(r.id), sub = (r.table and "Crafting table · " or "") .. r.when, more = r.bad and "No longer makes money" or nil, a = ns.Money(r.max) .. " or less", b = left == 0 and "Done" or left < want and num(left) .. " left" or "each",
      frac = (want - left) / want, done = left == 0, onCheck = toggleDone("b" .. r.key, r) })
  end
  if #plan.buy == 0 then list:Note("You already own all the materials.") end
  if plan.craft and #plan.craft > 0 then
    list:Head("2. Craft", "In this order. Click one to make it")
    local camp = false
    for _, r in ipairs(plan.craft) do
      local made = p.made[r.id] or 0
      list:Row(craftable({ item = r.id, title = num(r.n) .. " × " .. ns.Name(r.id), sub = stepLine(r), more = r.bad and "No longer makes money" or r.tn and "Place " .. (r.tn == 1 and an(r.st) or num(r.tn) .. " × " .. r.st) .. " first" or nil, a = made > 0 and num(math.min(made, r.n)) .. " made" or "", frac = made / r.n, done = p.done["c" .. r.id] or made >= r.n, onCheck = toggleDone("c" .. r.id, r) }, r, true))
      camp = camp or r.tn
    end
    if camp then list:Note("A crafting table stands for 15 minutes and everyone in your camp can use it. Put it next to a lit campfire, outside cities. Each character can place one camp item an hour.") end
  end
  list:Head((plan.craft and #plan.craft > 0 and "3" or "2") .. ". Sell", plan.where)
  for _, r in ipairs(plan.sell) do
    list:Row({ item = r.id, title = num(r.n) .. " × " .. ns.Name(r.id), sub = r.when .. sold(r.v), a = ns.Money(r.price), b = "each", done = p.done["s" .. r.id], onCheck = toggleDone("s" .. r.id, r) })
  end
end }

-- shopping -------------------------------------------------------------------
local function searchable() return ns.atAuction and Auctionator and Auctionator.API and Auctionator.API.v1 and Auctionator.API.v1.MultiSearchExact end
-- rows: what to search for, from the plan, or with their own name and amount (want). Each item goes once, with the amount still to buy as its quantity.
local function search(rows)
  local terms, names, seen = {}, {}, {}
  for _, r in ipairs(rows) do
    local left = r.want or ns.LeftToBuy(r)
    if seen[r.id] then seen[r.id].quantity = seen[r.id].quantity + left
    elseif left > 0 then
      local t = { searchString = r.name or ns.Name(r.id), isExact = true, quantity = left }
      seen[r.id], terms[#terms + 1], names[#names + 1] = t, t, t.searchString
    end
  end
  if #terms == 0 then return end
  local api, ok = Auctionator.API.v1
  if api.MultiSearchAdvanced then ok = pcall(api.MultiSearchAdvanced, ADDON, terms) else ok = pcall(api.MultiSearchExact, ADDON, names) end
  if not ok then ns.Print("Auctionator couldn’t start that search. Open the auction house and try again.") end
end
local BELL = "Interface\\Icons\\INV_Misc_Bell_01"
PAGES.shop = { "Shopping list", "Interface\\Icons\\INV_Misc_Bag_10", function()
  if noData() then return end
  local plans = ns.Going()
  if #ns.Plans() == 0 then list:Note("Send a plan from the app and its shopping list shows here.", C.ink) return end
  local cost, all, groups = 0, {}, {}
  for _, plan in ipairs(plans) do
    local g = { plan = plan, cost = 0 }
    for _, r in ipairs(plan.buy) do local left = ns.LeftToBuy(r); if left > 0 then g[#g + 1] = { r, left }; all[#all + 1] = r; g.cost = g.cost + left * r.max end end
    if #g > 0 then groups[#groups + 1] = g; cost = cost + g.cost end
  end
  if #all == 0 then list:Note("Everything on the list is bought.", C.good) return end
  list:Head("Left to buy", "About " .. ns.Money(cost))
  if searchable() then
    list:Row({ icon = "Interface\\Icons\\INV_Misc_Spyglass_03", title = "Search for all of these", sub = "Opens the results in Auctionator, with these amounts" .. (#groups > 1 and " from every plan" or ""), onClick = function() search(all) end })
  else
    list:Note(Auctionator and "Open the auction house to search for these with one click." or "With Auctionator installed you can search for these with one click, and see prices from your own scans.")
  end
  local every = true; for _, r in ipairs(all) do every = every and ns.Reminded(r) end
  list:Row({ icon = BELL, title = every and "Stop all reminders" or "Remind me about all of these", sub = every and "Every item below has a reminder" or "Or press the bell next to an item. You’re told in the game when it’s time to buy.", onClick = function() ns.SetReminder(all, not every) end })
  for _, g in ipairs(groups) do
    if #plans > 1 then list:Head(g.plan.title, "About " .. ns.Money(g.cost)) end
    local p = ns.Progress(g.plan)
    for _, o in ipairs(g) do
      local r, left = o[1], o[2]; local now, scan = ns.Price(r.id)
      list:Row({ item = r.id, title = ns.Name(r.id), qty = { key = g.plan.id .. r.key, n = left, set = function(n) ns.SetLeft(r, n); ns.Changed() end },
        sub = (r.table and "Crafting table · " or "") .. (p.want[r.key] and "Plan: " .. num(r.n) .. " · " or "") .. r.when .. (r.own and r.own > 0 and (" · you already have " .. num(r.own)) or ""),
        a = "Pay up to " .. ns.Money(r.max), b = now and ((scan and "Scan: " or "Now: ") .. ns.Money(now)) or "", aColour = now and (now <= r.max and C.good or C.hi) or C.ink,
        frac = (ns.Want(r) - left) / ns.Want(r), bell = { on = ns.Reminded(r), hint = ns.Due(r) and "It’s already time to buy this, so you’re reminded each time you log in until it’s bought or ticked off." or "Tells you in the game when it’s time to buy, and each time you log in after that, until it’s bought or ticked off.", set = function(v) ns.SetReminder({ r }, v) end }, onCheck = toggleDone("b" .. r.key, r), onClick = searchable() and function() search({ r }) end or nil, hint = searchable() and "Click to search in Auctionator" or nil })
    end
  end
end }

-- crafts ---------------------------------------------------------------------
local function names(ids) local o = {}; for i, id in ipairs(ids) do o[i] = ns.Name(id) end; return table.concat(o, ", ") end
local onlyMe = false
PAGES.craft = { "Best crafts", "Interface\\Icons\\Trade_Alchemy", function()
  if noData() then return end
  local rows = {}
  for _, b in ipairs(ns.data.best) do
    local r = ns.data.recipes[b.s]
    if r then
      local who = {}
      for _, c in pairs(ns.db.chars) do if c.faction == ns.char.faction and ns.Knows(c, b.s) then who[#who + 1] = c end end
      local mine, now = ns.Knows(ns.char, b.s), ns.CraftProfit(r)
      if (not onlyMe or mine) then
        local s = {}; for i, c in ipairs(who) do s[i] = classColour(c) end
        rows[#rows + 1] = craftable({ item = r.p, title = ns.Name(r.p), sub = (#s > 0 and table.concat(s, ", ") .. " · " or "") .. "buy materials " .. b.b .. ", sell " .. b.t, a = ns.Money(b.p * b.n) .. " profit", b = ns.Money(b.p) .. " each, if you make " .. num(b.n), aColour = C.good,
          -- what it takes to make comes before today's profit, as both don't fit on one line
          more = (b.m or r.tb) and (b.m and "Make " .. names(b.m) .. " first. " or "") .. (r.tb and "Needs " .. an(r.st) or "") .. sold(b.v)
            or now and ("If you buy and sell today instead: %s %s each"):format(ns.Money(math.abs(now)), now < 0 and "loss" or "profit") .. sold(b.v) or nil }, { id = r.p, s = b.s })
      end
    end
  end
  list:Row({ icon = ns.PROFESSION_ICON.alchemy, title = onlyMe and "Showing what " .. ns.char.name .. " can make" or "Showing crafts for all your characters", sub = "Click to switch", onClick = function() onlyMe = not onlyMe; ns.Changed() end })
  list:Head("Most profit this week", "Total for the batch, after the auction cut")
  if #rows > 0 then list:Note("Profit is what you’d make by buying and selling on the days shown. The amount to make is about what you can count on selling in one day, or a week of cooldowns if that is fewer.") end
  for _, r in ipairs(rows) do list:Row(r) end
  if #rows == 0 then list:Note("Nothing to show. Open each profession window once so the addon can save your recipes, press Sync, and give the app a moment to work out your crafts.") end
end }

-- your auctions ----------------------------------------------------------------
PAGES.mine = { "My auctions", "Interface\\Icons\\INV_Misc_Coin_16", function()
  local m = ns.mine
  if not ns.On("auctionCheck") and m.state == "none" then list:Note("The auction check is off. You can turn it on in Settings, or open the auction house and check once from here.", C.ink) end
  if ns.atAuction then
    local busy = m.state == "loading" or m.state == "looking"
    list:Row({ icon = "Interface\\Icons\\INV_Misc_Spyglass_03", title = busy and "Checking your auctions…" or "Check my auctions now", sub = busy and "Looks up each item’s lowest price" or "Compares each of them with the lowest price", onClick = not busy and ns.CheckAuctions or nil })
  elseif m.state ~= "done" then list:Note("Open the auction house to see which of your auctions are undercut or have run out.", C.ink) return end
  local groups = { relist = {}, hold = {}, wait = {}, ok = {} }
  for _, r in ipairs(m.rows) do local kind, text, why = ns.Advice(r); table.insert(groups[kind], { r, text, why }) end
  for _, g in ipairs({ { "relist", "Worth changing", C.hi }, { "hold", "Ran out, keep for now", C.sand }, { "wait", "Undercut, but wait", C.sand }, { "ok", "Fine as they are", C.good } }) do
    if #groups[g[1]] > 0 then
      list:Head(g[2], g[1] == "relist" and "Lowest prices are from just now" or "")
      for _, x in ipairs(groups[g[1]]) do
        local r = x[1]
        list:Row({ item = r.id, title = num(r.n) .. " × " .. ns.Name(r.id), sub = r.expired and "Ran out" or "Yours: " .. ns.Money(r.price) .. (r.low and " · lowest from others: " .. ns.Money(r.low) or ""), more = x[3] ~= "" and x[3] or nil, a = x[2], aColour = g[3],
          b = r.left and ns.Left(r.left) .. " left" or "", hint = searchable() and "Click to search in Auctionator" or nil, onClick = searchable() and function() search({ { id = r.id, want = 1 } }) end or nil })
      end
    end
  end
  if #m.rows == 0 and m.state == "done" then list:Note("You have no auctions up, and none ran out in the last two days.", C.ink) end
  if m.at and m.state == "done" then list:Note("Checked " .. ns.When(m.at) .. ". Expired auctions are counted when you open your mailbox.") end
end }

-- what you own -----------------------------------------------------------------
PAGES.own = { "Sell or craft", "Interface\\Icons\\INV_Misc_Bag_08", function()
  if noData() then return end
  local craft, sell = {}, {}
  for _, o in ipairs(ns.data.own or {}) do
    local n = ns.Owned(o.i)
    if n > 0 then
      if o.a == "craft" and n >= o.q then
        local k = math.min(o.k, math.floor(n / o.q + 1e-6)); local used = math.min(n, math.ceil(k * o.q - 1e-6))
        if k >= 1 then craft[#craft + 1] = { (o.c - o.s) * used, { item = o.i, title = num(n) .. " × " .. ns.Name(o.i), sub = "Make " .. num(k) .. " × " .. ns.Name(o.p) .. ", using " .. num(used), more = "Worth " .. ns.Money(o.c) .. " each crafted, " .. ns.Money(o.s) .. " sold as it is", a = ns.Money((o.c - o.s) * used) .. " extra", aColour = C.good }, { id = o.p } } end
      else
        sell[#sell + 1] = { o.s * n, { item = o.i, title = num(n) .. " × " .. ns.Name(o.i), sub = (o.a == "vendor" and "Sell to any vendor" or "Auction house, " .. o.w) .. (o.a == "sell" and n > o.d and " · about " .. num(o.d) .. " a day" or ""), a = ns.Money(o.s * n), b = ns.Money(o.s) .. " each" } }
      end
    end
  end
  local function by(a, b) return a[1] > b[1] end
  table.sort(craft, by); table.sort(sell, by)
  if #craft + #sell == 0 then list:Note("Nothing to show. Visit your bank, press Sync, and give the app a moment to look through your items.", C.ink) return end
  if #craft > 0 then list:Head("Worth more crafted", "Against selling it as it is"); for _, r in ipairs(craft) do list:Row(craftable(r[2], r[3])) end end
  if #sell > 0 then list:Head("Worth more sold as it is", "After the cut and deposits"); for i = 1, math.min(60, #sell) do list:Row(sell[i][2]) end end
end }

-- recipes to learn -----------------------------------------------------------
PAGES.learn = { "Recipes to learn", "Interface\\Icons\\INV_Scroll_03", function()
  if noData() then return end
  local rows, favor, drops = {}, {}, {}
  for _, o in ipairs(ns.data.learn or {}) do
    local who, waiting = {}, #o.l == 0
    -- leave out anyone who has learned it since the app made the list
    for _, c in pairs(ns.db.chars) do for _, name in ipairs(o.l) do if c.name == name and c.faction == ns.char.faction and not ns.Knows(c, o.s) then who[#who + 1], waiting = classColour(c), true end end end
    local favorCost, copper, seller = o.f, o.g, o.w
    if o.h == "favor" then local f, g, w = ns.FavorPrice(o); if f == false then waiting = false elseif f then favorCost, copper, seller = f, g, w end end
    if waiting then
      table.sort(who)
      local group, free = o.h == "favor" and favor or o.h == "find" and drops or rows, o.h == "favor" or o.h == "find"
      local cost = o.h == "ah" and ns.Price(o.i) or o.c
      local from = o.h == "vendor" and (o.w and "from " .. o.w or "from a vendor") or o.h == "trainer" and "from a trainer" or "at the auction house"
      local find = o.h == "ah" and searchable()
      group[#group + 1] = { item = o.i, icon = not o.i and ns.data.recipes[o.s] and ns.Icon(ns.data.recipes[o.s].p) or nil, title = o.n, sub = (o.h == "favor" and "Costs " .. favorCost .. " Merchant’s Favor" .. (copper and " and " .. ns.Money(copper) or "") .. " from " .. seller or o.h == "find" and o.d .. (o.b and ". Binds when picked up" or "") or "Costs " .. ns.Money(cost) .. " " .. from) .. (o.q and ". Needs " .. o.q or ""),
        a = ns.Money(o.m) .. (free and " profit" or " gain"), aColour = C.good, b = "in a month",
        more = (#who > 0 and table.concat(who, ", ") .. " can learn it. " or "") .. "Makes " .. ns.Money(o.u) .. " a craft" .. (free and "." or ", so " .. num(o.k) .. (o.k == 1 and " craft pays" or " crafts pay") .. " for it."),
        hint = find and "Click to search in Auctionator" or nil,
        onClick = find and function() search({ { id = o.i, name = o.n, want = 1 } }) end or nil }
    end
  end
  if #rows + #favor + #drops == 0 then list:Note("Nothing worth learning right now. Open each profession window once so the addon can save your recipes, then press Sync.", C.ink) return end
  if #rows > 0 then list:Head("Buy with gold", "Gain is after paying for the recipe") end
  for _, r in ipairs(rows) do list:Row(r) end
  if #favor > 0 then list:Head("Buy with Merchant’s Favor", "Earned with Waylaid Crates") end
  for _, r in ipairs(favor) do list:Row(r) end
  if #drops > 0 then list:Head("Only from drops and quests", "Chances are from Classic") end
  for _, r in ipairs(drops) do list:Row(r) end
end }

-- cooldowns ------------------------------------------------------------------
PAGES.cd = { "Cooldowns", "Interface\\Icons\\INV_Misc_PocketWatch_01", function()
  if noData() then return end
  local chars, any = {}, false
  for _, c in pairs(ns.db.chars) do chars[#chars + 1] = c end
  table.sort(chars, function(a, b) return a.name < b.name end)
  for _, c in ipairs(chars) do
    local rows = {}
    for spell, at in pairs(c.cd or {}) do local r = ns.data.recipes[spell]; if r and r.c and r.c >= 20 then rows[#rows + 1] = { r, math.max(0, at - time()) } end end
    table.sort(rows, function(a, b) if a[2] ~= b[2] then return a[2] < b[2] end return (ns.CraftProfit(a[1]) or 0) > (ns.CraftProfit(b[1]) or 0) end)
    if #rows > 0 then
      any = true; list:Head(classColour(c), c.realm)
      for _, x in ipairs(rows) do
        local r, left = x[1], x[2]; local p = ns.CraftProfit(r)
        list:Row({ item = r.p, title = r.n, sub = p and "Makes " .. ns.Money(p * r.q) .. " a use" or (r.c .. "-hour cooldown"), a = ns.Left(left), aColour = left == 0 and C.good or C.sand,
          b = left > 0 and ns.When(time() + left) or "", frac = left > 0 and 1 - left / (r.c * 3600) or nil })
      end
    end
  end
  if not any then list:Note("No cooldown recipes saved yet. Log in to each character and open its profession window once.", C.ink) end
end }

-- items ----------------------------------------------------------------------
PAGES.items = { "Look up an item", "Interface\\Icons\\INV_Misc_Spyglass_03", function()
  if noData() then return end
  local q, found = (extra.search:GetText() or ""):lower(), {}
  if #q >= 2 then
    for id, d in pairs(ns.data.items) do local at = d.n:lower():find(q, 1, true); if at then found[#found + 1] = { id, at, d.n } end end
    table.sort(found, function(a, b) if a[2] ~= b[2] then return a[2] < b[2] end if #a[3] ~= #b[3] then return #a[3] < #b[3] end return a[3] < b[3] end)
  else for _, id in ipairs(ns.data.watch) do if ns.data.items[id] then found[#found + 1] = { id } end end end
  list:Head(#q >= 2 and "Results" or "Your watchlist", #found > 40 and "First 40 of " .. #found or "")
  for i = 1, math.min(40, #found) do
    local id = found[i][1]; local d, now, scan = ns.data.items[id], ns.Price(id)
    list:Row({ item = id, title = d.n, sub = d.b and "Buy " .. d.b .. " · sell " .. d.s or "No steady best day", a = ns.Money(now), b = scan and "your scan" or "now", aColour = d.lo and now and (now <= d.lo and C.good or now >= d.hi and C.hi) or C.ink })
  end
  if #found == 0 then list:Note(#q >= 2 and "No item matches that." or "Type an item name above, or add items to your watchlist in the app.") end
end }

-- profit ---------------------------------------------------------------------
local span = 7
PAGES.profit = { "Profit", "Interface\\Icons\\INV_Misc_Coin_02", function()
  local rows, sum = ns.Profit(time() - span * DAY)
  list:Row({ icon = "Interface\\Icons\\INV_Misc_PocketWatch_02", title = span == 1 and "Last 24 hours" or "Last " .. span .. " days", sub = "Click to change", onClick = function() span = span == 1 and 7 or span == 7 and 30 or 1; ns.Changed() end })
  if not ns.On("trackProfit") then list:Note("Profit tracking is off. You can turn it on in Settings.", C.ink) end
  if #rows == 0 then list:Note("Nothing sold in this time. Sales are counted when you open a mailbox with the auction mail in it.", C.ink) return end
  list:Row({ icon = "Interface\\Icons\\INV_Misc_Coin_01", title = "Profit on what you sold", sub = ("Sales %s, cut %s"):format(ns.Money(sum.sales), ns.Money(sum.cut)) .. ((sum.lost or 0) > 0 and ", lost deposits " .. ns.Money(sum.lost) or ""), a = ns.Money(sum.profit), aColour = sum.profit >= 0 and C.good or C.hi, b = "spent " .. ns.Money(sum.spent) })
  list:Head("By item", "You got, after the cut")
  for _, r in ipairs(rows) do
    local p = r.cost and r.net - r.cost
    list:Row({ item = r.id, title = num(r.n) .. " × " .. (r.name or "?"), sub = p and "Cost you about " .. ns.Money(r.cost) or "Cost not known", a = ns.Money(r.net), b = p and (p >= 0 and "profit " or "loss ") .. ns.Money(math.abs(p)) or "" })
  end
  list:Note("Cost is the average you paid for the item or its materials. Materials you gathered count at today’s price. Items with no known cost are left out of the profit.")
end }

-- settings -------------------------------------------------------------------
local OPTIONS = {
  { "Item tooltips" },
  { "tooltips", "Add lines to item tooltips", "Turns all of the lines below on or off" },
  { "tipDays", "Best time to buy and sell" }, { "tipPrices", "Price now and good prices" }, { "tipCraft", "Craft profit and who can make it" }, { "tipOwned", "How many you own, by character" },
  { "Auction house and mail" },
  { "auctionCheck", "Check my auctions when I open the auction house", "Shows which are undercut or ran out, and what to do about each" },
  { "openAtAuction", "Open the shopping list at the auction house", "Only when something is due to buy" }, { "trackProfit", "Track profit from auction mail", "Counts sales and purchases when you open a mailbox" },
  { "scanBags", "Save what is in your bags and bank", "So plans skip materials you already own" },
  { "Merchants" }, { "readFavor", "Save Merchant’s Favor prices", "Reads the recipes when you open a vendor that sells them for Favor" },
  { "Messages" },
  { "loginSummary", "Say what is due today when you log in" }, { "cooldownChat", "Say when a cooldown is ready" }, { "cooldownSound", "Play a sound when a cooldown is ready" },
  { "buySound", "Play a sound when it’s time to buy", "For items with the bell switched on in the shopping list" },
  { "Window" }, { "minimap", "Show the minimap button" },
}
local function buildSettings(parent)
  local s = CreateFrame("ScrollFrame", nil, parent); s:SetPoint("TOPLEFT"); s:SetPoint("BOTTOMRIGHT")
  local body = CreateFrame("Frame", nil, s); body:SetSize(560, 10); s:SetScrollChild(body)
  local y, all = 0, {}
  for _, o in ipairs(OPTIONS) do
    if #o == 1 then
      y = y + (y > 0 and 12 or 0); local t = W.Text(body, 18, C.sand, "Title"); t:SetPoint("TOPLEFT", 2, -y); t:SetText(o[1]); y = y + 30
    else
      local b = W.Switch(body, o[2], o[3], function() return ns.db.settings[o[1]] end, function(v)
        ns.db.settings[o[1]] = v; if o[1] == "minimap" then ns.MinimapButton() end
        if o[1] == "scanBags" and not v then for _, c in pairs(ns.db.chars) do c.bags, c.bank = nil, nil end; ns.db.warband = nil end
      end)
      b:SetPoint("TOPLEFT", o[1]:find("^tip%u") and 24 or 0, -y); b:SetWidth(520); all[#all + 1] = b; y = y + b:GetHeight() + 2
    end
  end
  body:SetHeight(y)
  s:EnableMouseWheel(true); s:SetScript("OnMouseWheel", function(_, d) s:SetVerticalScroll(math.min(math.max(0, y - s:GetHeight()), math.max(0, s:GetVerticalScroll() - d * 50))) end)
  s:SetScript("OnShow", function() for _, b in ipairs(all) do b:Draw() end end)
  for _, b in ipairs(all) do b:Draw() end
  return s
end
PAGES.settings = { "Settings", "Interface\\Icons\\INV_Misc_Gear_01" }

-- window ---------------------------------------------------------------------
local ORDER = { "plan", "shop", "mine", "own", "craft", "learn", "cd", "items", "profit", "settings" }
function ns.Refresh()
  ns.CraftBar()
  if not win or not win:IsShown() then return end
  for k, b in pairs(tabs) do b.back:SetAlpha(k == page and 1 or 0); b.text:SetTextColor(unpack(k == page and C.sand or C.ink)) end
  extra.box:SetShown(page == "items"); extra.settings:SetShown(page == "settings"); list:SetShown(page ~= "settings")
  list:ClearAllPoints(); list:SetPoint("TOPLEFT", win.main, "TOPLEFT", 0, page == "items" and -46 or 0); list:SetPoint("BOTTOMRIGHT")
  win.status:SetText(ns.data.made and ("Prices from %s, %s"):format(ns.When(ns.data.made), ns.data.house or "") or "No prices yet")
  if page ~= "settings" then list:Start(); PAGES[page][3](); list:Stop() end
end
function ns.Show(p) ns.Build(); page = p or page or "plan"; win:Show(); list:Top(); ns.Refresh() end
function ns.HideWindow() if win then win:Hide() end end
function ns.Toggle() ns.Build(); if win:IsShown() then win:Hide() else ns.Show() end end

function ns.Build()
  if win then return end
  win = CreateFrame("Frame", "AuctionTimingWindow", UIParent); win:Hide()
  win:SetSize(820, 580); win:SetFrameStrata("HIGH"); win:SetToplevel(true); win:SetClampedToScreen(true); win:SetMovable(true); win:EnableMouse(true)
  local pos = ns.db.pos; if pos then win:SetPoint(pos[1], UIParent, pos[2], pos[3], pos[4]) else win:SetPoint("CENTER") end
  table.insert(UISpecialFrames, "AuctionTimingWindow") -- Escape closes it
  W.Box(win, C.bg, .97); W.Box(win, C.line, 1, "BORDER", "Ring")
  local head = CreateFrame("Frame", nil, win); head:SetPoint("TOPLEFT", 3, -3); head:SetPoint("TOPRIGHT", -3, -3); head:SetHeight(62)
  W.Box(head, C.sea); local foot = W.Flat(head, C.sea, 1, "BACKGROUND"); foot:SetPoint("BOTTOMLEFT"); foot:SetPoint("BOTTOMRIGHT"); foot:SetHeight(22)
  head:EnableMouse(true); head:RegisterForDrag("LeftButton")
  head:SetScript("OnDragStart", function() win:StartMoving() end)
  head:SetScript("OnDragStop", function() win:StopMovingOrSizing(); local a, _, b, x, y = win:GetPoint(); ns.db.pos = { a, b, x, y } end)
  local logo = W.Icon(head, 38); logo:SetPoint("LEFT", 14, 0); logo:SetTexture("Interface\\Icons\\INV_Misc_PocketWatch_01"); logo.edge:SetColorTexture(unpack(C.sand))
  local title = W.Text(head, 24, C.ink, "Title"); title:SetPoint("TOPLEFT", 64, -10); title:SetText("Auction house timing")
  win.status = W.Text(head, 12, { .75, .88, .89 }); win.status:SetPoint("TOPLEFT", 65, -38)
  local close = W.Button(head, "×", 30, function() win:Hide() end); close:SetPoint("RIGHT", -14, 0); close.text:SetFont(W.MEDIA .. "Bold.ttf", 20, "")
  local sync = W.Button(head, "Sync", 74, function() ReloadUI() end); sync:SetPoint("RIGHT", close, "LEFT", -8, 0)
  W.Hint(sync, "Sync with the app", "Saves your recipes, bags, sales and Auctionator prices for the app, and loads the newest prices and plan. This reloads the interface, the same as /reload.")
  local side = CreateFrame("Frame", nil, win); side:SetPoint("TOPLEFT", 14, -80); side:SetPoint("BOTTOMLEFT", 14, 14); side:SetWidth(176)
  for i, k in ipairs(ORDER) do
    local b = CreateFrame("Button", nil, side); b:SetSize(176, 42); b:SetPoint("TOPLEFT", 0, -(i - 1) * 46)
    b.back = W.Box(b, C.pan2); b.hover = W.Box(b, C.pan, 1, "BACKGROUND"); b.hover:Hide()
    b.icon = W.Icon(b, 28); b.icon:SetPoint("LEFT", 8, 0); b.icon:SetTexture(PAGES[k][2]); b.icon:EnableMouse(false)
    b.text = W.Text(b, 14, C.ink, "Bold"); b.text:SetPoint("LEFT", 46, 0); b.text:SetText(PAGES[k][1])
    b:SetScript("OnEnter", function() if k ~= page then b.hover:Show() end end); b:SetScript("OnLeave", function() b.hover:Hide() end)
    b:SetScript("OnClick", function() b.hover:Hide(); page = k; list:Top(); ns.Refresh(); PlaySound(SOUNDKIT and SOUNDKIT.IG_CHARACTER_INFO_TAB or 841) end)
    tabs[k] = b
  end
  win.main = CreateFrame("Frame", nil, win); win.main:SetPoint("TOPLEFT", 206, -80); win.main:SetPoint("BOTTOMRIGHT", -14, 14)
  list = W.List(win.main); list:SetPoint("TOPLEFT"); list:SetPoint("BOTTOMRIGHT")
  extra.box = CreateFrame("Frame", nil, win.main); extra.box:SetPoint("TOPLEFT"); extra.box:SetPoint("TOPRIGHT", -12, 0); extra.box:SetHeight(38); W.Box(extra.box, C.pan2)
  extra.search = CreateFrame("EditBox", nil, extra.box); extra.search:SetPoint("TOPLEFT", 14, 0); extra.search:SetPoint("BOTTOMRIGHT", -14, 0); extra.search:SetAutoFocus(false)
  extra.search:SetFont(W.MEDIA .. "Body.ttf", 15, ""); extra.search:SetTextColor(unpack(C.ink))
  local ghost = W.Text(extra.box, 15, C.mut); ghost:SetPoint("LEFT", 14, 0); ghost:SetText("Search for an item, such as Black Lotus")
  extra.search:SetScript("OnTextChanged", function(s) ghost:SetShown(s:GetText() == ""); list:Top(); ns.Changed() end)
  extra.search:SetScript("OnEscapePressed", function(s) s:SetText(""); s:ClearFocus() end); extra.search:SetScript("OnEnterPressed", function(s) s:ClearFocus() end)
  extra.settings = buildSettings(win.main)
  win:SetScript("OnShow", ns.Refresh)
end

-- auction house, login and minimap ------------------------------------------
local openedForYou
function ns.AuctionOpened()
  if ns.On("openAtAuction") and not (win and win:IsShown()) then
    for _, plan in ipairs(ns.Going()) do if ns.Open(plan, true) > 0 then openedForYou = true; ns.Show("shop") return end end
  end
  ns.Changed()
end
function ns.AuctionClosed() if openedForYou and win then win:Hide() end; openedForYou = nil; ns.Changed() end

local mini
function ns.MinimapButton()
  if not ns.On("minimap") then if mini then mini:Hide() end return end
  if not mini then
    mini = CreateFrame("Button", "AuctionTimingMinimapButton", Minimap); mini:SetSize(32, 32); mini:SetFrameStrata("MEDIUM"); mini:SetFrameLevel(8)
    local i = mini:CreateTexture(nil, "BACKGROUND"); i:SetTexture("Interface\\Icons\\INV_Misc_PocketWatch_01"); i:SetSize(20, 20); i:SetPoint("CENTER"); i:SetTexCoord(.07, .93, .07, .93)
    local o = mini:CreateTexture(nil, "OVERLAY"); o:SetTexture("Interface\\Minimap\\MiniMap-TrackingBorder"); o:SetSize(54, 54); o:SetPoint("TOPLEFT")
    local function place() local a = math.rad(ns.db.angle or 200); local r = Minimap:GetWidth() / 2 + 6; mini:ClearAllPoints(); mini:SetPoint("CENTER", Minimap, "CENTER", math.cos(a) * r, math.sin(a) * r) end
    mini:RegisterForDrag("LeftButton")
    mini:SetScript("OnDragStart", function(s) s:SetScript("OnUpdate", function()
      local x, y = Minimap:GetCenter(); local cx, cy = GetCursorPosition(); local k = Minimap:GetEffectiveScale()
      ns.db.angle = math.deg(math.atan2(cy / k - y, cx / k - x)); place() end) end)
    mini:SetScript("OnDragStop", function(s) s:SetScript("OnUpdate", nil) end)
    mini:SetScript("OnClick", ns.Toggle); W.Hint(mini, "Auction Timing", "Click to open. Drag to move."); place()
  end
  mini:Show()
end

function ns.Login()
  ns.MinimapButton(); ns.StartReminders()
  C_Timer.After(6, function()
    if not ns.On("loginSummary") then return end
    local buy, sell = 0, 0
    for _, plan in ipairs(ns.Going()) do local b, _, s = ns.Open(plan, true); buy, sell = buy + b, sell + s end
    if buy + sell > 0 then ns.Print(("due now: %d to buy, %d to sell. Type /at to see them."):format(buy, sell)) end
  end)
end

-- reminders ------------------------------------------------------------------
-- In this file on purpose: the game doesn't load a new file on /reload, only after a restart.
-- Tells you in the game when it is time to buy an item on the shopping list that you switched a reminder on for.
do
local MAX, toast = 4
-- Reminders belong to the item, so they stay on when a plan changes or another plan needs the same item.
function ns.Reminded(row) return ns.db.remind[row.id] and true or false end
local function key(row) return row.plan.id .. "|" .. row.key end
-- When the row can first be bought, within the hours you play. 0: any day.
local function start(row) return row.at or row.from or 0 end
function ns.Due(row) return start(row) <= time() end
function ns.SetReminder(rows, on)
  for _, r in ipairs(rows) do
    ns.db.remind[r.id] = on or nil
    -- Already time to buy: you are looking at it, so the next reminder comes when you log in again.
    if on and ns.Due(r) then ns.db.rang[key(r)] = time() end
  end
  if toast and not on then toast:Hide() end
  ns.Changed()
end

local function build()
  local t = CreateFrame("Frame", "AuctionTimingReminder", UIParent); toast = t
  t:SetSize(380, 120); t:SetPoint("TOP", 0, -120); t:SetFrameStrata("DIALOG"); t:SetClampedToScreen(true); t:SetMovable(true); t:EnableMouse(true)
  t:RegisterForDrag("LeftButton"); t:SetScript("OnDragStart", function() t:StartMoving() end); t:SetScript("OnDragStop", function() t:StopMovingOrSizing() end)
  W.Box(t, C.bg, .97); W.Box(t, C.sand, 1, "BORDER", "Ring")
  t.title = W.Text(t, 20, C.sand, "Title"); t.title:SetPoint("TOPLEFT", 16, -12); t.title:SetText("Time to buy")
  t.lines = {}
  for i = 1, MAX do
    local l = { icon = W.Icon(t, 32), title = W.Text(t, 14, C.ink, "Bold"), sub = W.Text(t, 12, C.mut) }; t.lines[i] = l
    l.icon:SetPoint("TOPLEFT", 16, -2 - i * 40); l.title:SetPoint("TOPLEFT", 56, -4 - i * 40); l.title:SetPoint("RIGHT", -14, 0); l.sub:SetPoint("TOPLEFT", 56, -21 - i * 40); l.sub:SetPoint("RIGHT", -14, 0)
  end
  t.more = W.Text(t, 12, C.mut)
  t.open = W.Button(t, "Open shopping list", 170, function() t:Hide(); ns.Show("shop") end); t.open:SetPoint("BOTTOMLEFT", 16, 12)
  t.close = W.Button(t, "Close", 90, function() t:Hide() end, true); t.close:SetPoint("BOTTOMRIGHT", -16, 12)
  t:Hide()
end
local function show(rows)
  if not toast then build() end
  for i, l in ipairs(toast.lines) do
    local r = rows[i]; l.icon:SetShown(r ~= nil); l.title:SetShown(r ~= nil); l.sub:SetShown(r ~= nil)
    if r then
      local now, scan = ns.Price(r.id)
      l.icon:SetItem(r.id); l.title:SetText(BreakUpLargeNumbers(ns.LeftToBuy(r)) .. " × " .. ns.Name(r.id))
      l.sub:SetText((r.to and r.to <= time() and "Its best time has passed. " or "") .. "Pay up to " .. ns.Money(r.max) .. (now and (scan and " · scan: " or " · now: ") .. ns.Money(now) or ""))
      l.sub:SetTextColor(unpack(now and (now <= r.max and C.good or C.hi) or C.mut))
    end
  end
  local n, more = math.min(#rows, MAX), #rows - MAX
  toast.more:SetShown(more > 0); toast.more:SetText(more > 0 and ("and %d more on your shopping list"):format(more) or ""); toast.more:SetPoint("TOPLEFT", 16, -44 - n * 40)
  toast:SetHeight(96 + n * 40 + (more > 0 and 20 or 0)); toast:Show()
  local names = {}; for i = 1, n do names[i] = ns.Name(rows[i].id) end
  ns.Print("time to buy " .. table.concat(names, ", ") .. (more > 0 and (" and %d more"):format(more) or "") .. ". Type /at to see your shopping list.")
  if ns.On("buySound") then PlaySound(SOUNDKIT and SOUNDKIT.READY_CHECK or 8960) end
end

-- login: also bring up what you were told about before and still haven't bought.
function ns.CheckReminders(login)
  if not ns.char or not next(ns.db.remind) then return end
  local house = ns.data.house
  if house and house ~= "Neutral" and ns.char.faction and house ~= ns.char.faction then return end -- this character can't buy there
  if InCombatLockdown and InCombatLockdown() then ns.remindLate = ns.remindLate or login; return end -- the next check, a minute later, shows it
  login = login or ns.remindLate; ns.remindLate = nil
  local rows, seen = {}, {}
  for _, plan in ipairs(ns.Going()) do for _, r in ipairs(plan.buy) do
    if ns.Reminded(r) and ns.Due(r) and ns.LeftToBuy(r) > 0 and (login or not ns.db.rang[key(r)]) then
      ns.db.rang[key(r)] = time()
      if not seen[r.id] then seen[r.id] = true; rows[#rows + 1] = r end
    end
  end end
  if #rows > 0 then show(rows) end
end
function ns.StartReminders()
  for k, t in pairs(ns.db.rang) do if t < time() - 60 * 86400 then ns.db.rang[k] = nil end end
  -- A /reload is not a login: it only brings up what is new.
  C_Timer.After(5, function() ns.CheckReminders(not ns.reloaded) end)
  C_Timer.NewTicker(60, function() ns.CheckReminders() end)
end
end
